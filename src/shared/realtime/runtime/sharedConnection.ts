import type Pusher from "pusher-js";
import { Emitter, type Authorize, type SocketConfiguration, type WireResponse } from "./protocol";
import { channelNeeded, onInterestChange } from "./interests";

type Pending = { resolve: (response: Response) => void; reject: (error: unknown) => void; cleanup: () => void };
let current: SharedConnection | undefined;
function registerCurrent(connection: SharedConnection) { current = connection; }

export class SharedConnection {
  readonly connection = Object.assign(new Emitter(), { state: "connecting", socket_id: "" });
  private worker: SharedWorker;
  private channels = new Map<string, Emitter>();
  private pending = new Map<string, Pending>();
  private authorization = new AbortController();
  private alive = true;
  private fallback?: Pusher;
  private actor: string;
  private config: SocketConfiguration;
  private authorize: Authorize;
  private fallbackFactory: () => Pusher;
  private stopInterests: () => void;
  private heartbeat: ReturnType<typeof setInterval>;
  private readyTimeout: ReturnType<typeof setTimeout>;
  private visibility = () => { if (document.visibilityState !== "hidden") this.initialize(); this.send({ type: "visibility", visible: document.visibilityState !== "hidden" }); };
  private pageHide = (event: PageTransitionEvent) => { if (!event.persisted) this.disconnect(); else this.send({ type: "visibility", visible: false }); };

  constructor(app: string, actor: string, config: SocketConfiguration, authorize: Authorize, fallbackFactory: () => Pusher) {
    this.actor = actor; this.config = config; this.authorize = authorize; this.fallbackFactory = fallbackFactory;
    this.worker = new SharedWorker(new URL("./socket.worker.ts", import.meta.url), { type: "module", name: `landaskab-${app}-realtime-v1` });
    this.stopInterests = onInterestChange(() => {
      for (const [name, emitter] of this.channels) {
        const needed = channelNeeded(name);
        if (!needed) emitter.emit("pusher:subscription_error", {status: 0, reason: "inactive"});
        this.send({ type: needed ? "subscribe" : "unsubscribe", channel: name });
      }
    });
    this.worker.port.onmessage = event => this.receive(event.data as Record<string, unknown>);
    this.worker.onerror = () => this.fail();
    this.worker.port.start();
    this.initialize();
    this.readyTimeout = setTimeout(() => this.fail(), 5_000);
    this.heartbeat = setInterval(() => this.send({ type: "heartbeat" }), 20_000);
    document.addEventListener("visibilitychange", this.visibility);
    window.addEventListener("pagehide", this.pageHide);
    window.addEventListener("pageshow", this.visibility);
    registerCurrent(this);
  }

  private initialize() { this.send({ type: "init", actor: this.actor, config: this.config, apiOrigin: this.config.apiOrigin, visible: document.visibilityState !== "hidden" }); }

  private send(message: Record<string, unknown>) { if (this.alive && !this.fallback) { try { this.worker.port.postMessage(message); } catch { queueMicrotask(() => this.fail()); } } }
  private receive(message: Record<string, unknown>) {
    if (!this.alive) return;
    if (message.type === "ready") clearTimeout(this.readyTimeout);
    else if (message.type === "state") {
      this.connection.state = String(message.state);
      this.connection.socket_id = String(message.socket ?? "");
      this.connection.emit("state_change", { current: this.connection.state });
      this.connection.emit(this.connection.state);
    } else if (message.type === "event") this.channels.get(String(message.channel))?.emit(String(message.event), message.data);
    else if (message.type === "authorize") {
      void this.authorize(String(message.socket), message.channels as string[], this.authorization.signal).then(
        result => this.send({ type: "authorized", id: message.id, result }),
        error => this.send({ type: "authorized", id: message.id, error: { message: error instanceof Error ? error.message : "Authorization failed", status: (error as { status?: number })?.status ?? 0, retryAfterMs: (error as { retryAfterMs?: number; retryAfter?: number })?.retryAfterMs ?? ((error as { retryAfter?: number })?.retryAfter ?? 1) * 1_000 } }),
      );
    } else if (message.type === "response" || message.type === "error") {
      const request = this.pending.get(String(message.id));
      if (!request) return;
      this.pending.delete(String(message.id)); request.cleanup();
      if (message.type === "error") request.reject(new TypeError(String(message.error)));
      else { const response = message.response as WireResponse; request.resolve(new Response(response.body, { status: response.status, headers: response.headers })); }
    } else if (message.type === "reconcile") window.dispatchEvent(new CustomEvent("landaskab:realtime-reconcile", { detail: message.channels }));
    else if (message.type === "cooldown") window.dispatchEvent(new CustomEvent("landaskab:request-cooldown", { detail: message }));
    else if (message.type === "reset" || message.type === "session-check") { window.dispatchEvent(new Event("landaskab:session-check")); window.dispatchEvent(new Event("landaskab-admin:session-check")); if (message.type === "reset") this.disconnect(); }
  }

  subscribe(name: string) {
    let channel = this.channels.get(name);
    if (!channel) { channel = new Emitter(); this.channels.set(name, channel); if (this.fallback) this.fallback.subscribe(name).bind_global((event: string, data: unknown) => channel!.emit(event, data)); else if (channelNeeded(name)) this.send({ type: "subscribe", channel: name }); }
    return channel;
  }
  unsubscribe(name: string) { this.channels.delete(name); if (this.fallback) this.fallback.unsubscribe(name); else this.send({ type: "unsubscribe", channel: name }); }
  signin() { /* Private channel authorization carries signed identity. */ }
  invalidate() { this.send({ type: "invalidate" }); }
  cooldown(key: string, scope: string, until: number) { this.send({ type: "cooldown", key, scope, until }); }
  async fetch(url: string, init: RequestInit): Promise<Response> {
    init.signal?.throwIfAborted();
    const id = crypto.randomUUID();
    return new Promise((resolve, reject) => {
      const abort = () => { this.send({ type: "cancel", id }); const request = this.pending.get(id); if (request) { this.pending.delete(id); request.cleanup(); reject(init.signal?.reason); } };
      const timeout = setTimeout(() => { this.send({ type: "cancel", id }); this.pending.delete(id); cleanup(); reject(new DOMException("Request timed out", "TimeoutError")); }, 30_000);
      const cleanup = () => { clearTimeout(timeout); init.signal?.removeEventListener("abort", abort); };
      this.pending.set(id, { resolve, reject, cleanup });
      init.signal?.addEventListener("abort", abort, { once: true });
      this.send({ type: "fetch", id, url, headers: [...new Headers(init.headers).entries()] });
    });
  }
  private fail() {
    if (!this.alive || this.fallback) return;
    this.send({ type: "detach" }); this.worker.port.close(); clearTimeout(this.readyTimeout); clearInterval(this.heartbeat);
    if (current === this) current = undefined;
    for (const request of this.pending.values()) { request.cleanup(); request.reject(new TypeError("Shared worker unavailable")); } this.pending.clear();
    this.fallback = this.fallbackFactory();
    const update = () => { this.connection.state = this.fallback!.connection.state; this.connection.socket_id = this.fallback!.connection.socket_id ?? ""; this.connection.emit("state_change"); this.connection.emit(this.connection.state); };
    this.fallback.connection.bind("state_change", update); update();
    for (const [name, emitter] of this.channels) this.fallback.subscribe(name).bind_global((event: string, data: unknown) => emitter.emit(event, data));
  }
  disconnect() {
    if (!this.alive) return;
    this.send({ type: "detach" }); this.alive = false;
    this.authorization.abort(); clearTimeout(this.readyTimeout); clearInterval(this.heartbeat); this.stopInterests();
    document.removeEventListener("visibilitychange", this.visibility); window.removeEventListener("pagehide", this.pageHide);
    this.worker.port.close(); this.fallback?.disconnect();
    window.removeEventListener("pageshow", this.visibility);
    for (const request of this.pending.values()) { request.cleanup(); request.reject(new DOMException("Session changed", "AbortError")); }
    this.pending.clear(); this.channels.clear();
    if (current === this) current = undefined;
  }
}

export function sharedPusher(app: string, actor: string, config: SocketConfiguration, authorize: Authorize, fallback: () => Pusher): Pusher {
  if (typeof SharedWorker === "undefined" || !actor || import.meta.env.VITE_SHARED_REALTIME_ENABLED === "false") return fallback();
  try {
    const client = new SharedConnection(app, actor, config, authorize, fallback);
    return client as unknown as Pusher;
  } catch { return fallback(); }
}

export function sharedReadConnection() { return current; }
