import Pusher from "pusher-js/worker";
import type { Authorization, SocketConfiguration, WireResponse } from "./protocol";

type Peer = { port: MessagePort; channels: Set<string>; visible: boolean; seen: number; dirty: Set<string> };
type AuthItem = { name: string; callback: (error: Error | null, data: Authorization | null) => void };
type Consumer = { peer: Peer; id: string };
type ReadTask = { key: string; url: string; headers: [string, string][]; consumers: Consumer[]; controller: AbortController; epoch: number };
const peers = new Set<Peer>(), subscribed = new Set<string>();
const authorization = new Map<string, { items: AuthItem[]; timer: ReturnType<typeof setTimeout> }>();
const authRequests = new Map<string, { peer: Peer; items: AuthItem[]; timer: ReturnType<typeof setTimeout> }>();
const reads = new Map<string, ReadTask>(), queue: ReadTask[] = [];
const cache = new Map<string, { response: WireResponse; until: number; bytes: number }>();
let pusher: Pusher | undefined, actor = "", apiOrigin = "", active = 0, epoch = 0, cacheBytes = 0;
let closeTimer: ReturnType<typeof setTimeout> | undefined;
const cooldowns = new Map<string, number>();
const authorizationRetries = new Map<string, ReturnType<typeof setTimeout>>();
let sessionCheckedAt = 0;
function retryAuthorization(name: string, delay: number) {
  if (authorizationRetries.has(name)) return;
  authorizationRetries.set(name, setTimeout(() => {
    authorizationRetries.delete(name);
    const peer = [...peers].find(peer => peer.channels.has(name));
    if (peer && pusher?.connection.state === "connected") { pusher.unsubscribe(name); subscribed.delete(name); subscribe(peer, name); }
  }, Math.max(1_000, delay)));
}
function send(peer: Peer, message: Record<string, unknown>) { try { peer.port.postMessage(message); } catch { detach(peer); } }
function clearCache() { cache.clear(); cacheBytes = 0; epoch++; }
function state(peer: Peer) { send(peer, { type: "state", state: pusher?.connection.state ?? "disconnected", socket: pusher?.connection.socket_id ?? "" }); }
function wanted(channel: string) { return [...peers].some(peer => peer.channels.has(channel)); }
function detach(peer: Peer) {
  peers.delete(peer);
  for (const channel of peer.channels) if (!wanted(channel)) { pusher?.unsubscribe(channel); subscribed.delete(channel); }
  for (const task of reads.values()) { task.consumers = task.consumers.filter(item => item.peer !== peer); if (!task.consumers.length) task.controller.abort(); }
  for (const [id, request] of authRequests) if (request.peer === peer) {
    clearTimeout(request.timer); authRequests.delete(id);
    request.items.forEach(item => { item.callback(new Error("Authorization tab closed"), null); if (wanted(item.name)) retryAuthorization(item.name, 1_000); });
  }
  if (!peers.size) closeTimer = setTimeout(() => { if (!peers.size) { pusher?.disconnect(); pusher = undefined; actor = ""; subscribed.clear(); clearCache(); cooldowns.clear(); } }, 2_000);
}
function authorize(socket: string, item: AuthItem) {
  let batch = authorization.get(socket);
  if (!batch) {
    batch = { items: [], timer: setTimeout(() => flushAuthorization(socket), 20) };
    authorization.set(socket, batch);
  }
  batch.items.push(item);
}
function flushAuthorization(socket: string) {
  const batch = authorization.get(socket); if (!batch) return; authorization.delete(socket);
  for (let offset = 0; offset < batch.items.length; offset += 16) {
    const items = batch.items.slice(offset, offset + 16);
    const peer = [...peers].find(peer => peer.visible) ?? [...peers][0];
    if (!peer) { items.forEach(item => item.callback(new Error("No authorization tab"), null)); continue; }
    const id = crypto.randomUUID();
    const timer = setTimeout(() => { authRequests.delete(id); items.forEach(item => { item.callback(new Error("Authorization timed out"), null); retryAuthorization(item.name, 30_000); }); }, 15_000);
    authRequests.set(id, { peer, items, timer }); send(peer, { type: "authorize", id, socket, channels: items.map(item => item.name) });
  }
}
function start(config: SocketConfiguration) {
  pusher = new Pusher(config.key, { ...config, cluster: "local", enabledTransports: ["ws", "wss"], disableStats: true,
    channelAuthorization: { customHandler: (params, callback) => authorize(params.socketId, { name: params.channelName, callback }) } });
  pusher.connection.bind("state_change", () => { if (pusher?.connection.state !== "connected") { subscribed.clear(); clearCache(); } peers.forEach(state); });
}
function subscribe(peer: Peer, name: string) {
  if (!peer.channels.has(name) && peer.channels.size >= 16) return;
  if (!/^private-(?:users\.[1-9]\d*\.(?:notifications|cv-intelligence)|organizations\.[1-9]\d*\.(?:cv-intelligence|status)|ads\.(?:employer|job_seeker)|admin\.(?:ads|announcements|support|billing)|admins\.[1-9]\d*\.reports)$/.test(name)) return;
  peer.channels.add(name);
  if (pusher?.channel(name)) { if (subscribed.has(name)) send(peer, { type: "event", channel: name, event: "pusher:subscription_succeeded", data: {} }); return; }
  const channel = pusher?.subscribe(name);
  channel?.bind_global((event: string, data: unknown) => {
    if (event === "pusher:subscription_succeeded") subscribed.add(name);
    if (event === "pusher:subscription_error") subscribed.delete(name);
    for (const target of peers) if (target.channels.has(name)) {
      if (event.startsWith("pusher:") || target.visible) send(target, { type: "event", channel: name, event, data });
      else target.dirty.add(name);
    }
    if (!event.startsWith("pusher:")) clearCache();
  });
}
function response(peer: Peer, id: string, result: WireResponse) { send(peer, { type: "response", id, response: result }); }
async function drain() {
  while (active < 4 && queue.length) {
    const task = queue.shift()!;
    if (!task.consumers.length || task.controller.signal.aborted) { if (reads.get(task.key) === task) reads.delete(task.key); continue; }
    active++;
    void (async () => {
      try {
        const capacityWait = (cooldowns.get("capacity") ?? 0) - Date.now();
        const wait = Math.max(cooldowns.get("read") ?? 0, cooldowns.get(new URL(task.url).pathname) ?? 0) - Date.now();
        const result = capacityWait > 0 ? new Response(JSON.stringify({ message: "The API is busy. Please retry shortly.", code: "CAPACITY_UNAVAILABLE" }), { status: 503, headers: { "Content-Type": "application/json", "Retry-After": String(Math.ceil(capacityWait / 1000)), "X-RateLimit-Scope": "capacity" } }) : wait > 0 ? new Response(JSON.stringify({ message: "Too many requests.", code: "TOO_MANY_REQUESTS" }), { status: 429, headers: { "Content-Type": "application/json", "Retry-After": String(Math.ceil(wait / 1000)), "X-RateLimit-Scope": "read" } })
          : await fetch(task.url, { credentials: "include", headers: task.headers, signal: AbortSignal.any([task.controller.signal, AbortSignal.timeout(15_000)]) });
        if (result.status === 429 || (result.status === 503 && result.headers.get("X-RateLimit-Scope") === "capacity")) {
          const value = result.headers.get("Retry-After"); const seconds = value === null ? 30 : Number(value);
          const until = Number.isFinite(seconds) ? Date.now() + Math.max(1, seconds) * 1000 : Math.max(Date.now() + 1000, Date.parse(value!) || Date.now() + 30_000);
          const scope = result.headers.get("X-RateLimit-Scope"); cooldowns.set(scope === "capacity" ? "capacity" : scope === "read" ? "read" : new URL(task.url).pathname, until);
        }
        const wire: WireResponse = { status: result.status, headers: [...result.headers.entries()], body: await result.arrayBuffer() };
        if (wire.body.byteLength <= 256 * 1024 && result.ok && task.epoch === epoch) {
          for (const [key, item] of cache) if (item.until <= Date.now()) { cacheBytes -= item.bytes; cache.delete(key); }
          while (cacheBytes + wire.body.byteLength > 2 * 1024 * 1024 && cache.size) { const key = cache.keys().next().value!; cacheBytes -= cache.get(key)!.bytes; cache.delete(key); }
          cache.set(task.key, { response: wire, until: Date.now() + 1000, bytes: wire.body.byteLength }); cacheBytes += wire.body.byteLength;
        }
        task.consumers.forEach(item => response(item.peer, item.id, wire));
      } catch (error) { task.consumers.forEach(item => send(item.peer, { type: "error", id: item.id, error: error instanceof Error ? error.message : "Network error" })); }
      finally { if (reads.get(task.key) === task) reads.delete(task.key); active--; void drain(); }
    })();
  }
}
const worker = globalThis as unknown as { onconnect: (event: MessageEvent & { ports: MessagePort[] }) => void };
worker.onconnect = event => {
  const port = event.ports[0]; if (!port) return;
  const peer: Peer = { port, channels: new Set(), visible: true, seen: Date.now(), dirty: new Set() };
  peer.port.onmessage = event => {
    const message = event.data as Record<string, unknown>; peer.seen = Date.now();
    if (message.type === "init") {
      const identity = String(message.actor) + ":" + JSON.stringify(message.config);
      if (actor && actor !== identity) { peers.forEach(target => { send(target, { type: "reset" }); detach(target); }); pusher?.disconnect(); pusher = undefined; clearCache(); cooldowns.clear(); authorizationRetries.forEach(clearTimeout); authorizationRetries.clear(); }
      if (!peers.has(peer) && peers.size >= 64) { send(peer, {type: "reset"}); return; }
      actor = identity; peers.add(peer); clearTimeout(closeTimer); peer.visible = Boolean(message.visible);
      apiOrigin = String(message.apiOrigin ?? "");
      if (!pusher) start(message.config as SocketConfiguration);
      for (const name of peer.channels) subscribe(peer, name);
      send(peer, { type: "ready" }); state(peer);
    } else if (message.type === "subscribe") subscribe(peer, String(message.channel));
    else if (message.type === "unsubscribe") { const name = String(message.channel); peer.channels.delete(name); if (!wanted(name)) { pusher?.unsubscribe(name); subscribed.delete(name); } }
    else if (message.type === "detach") detach(peer);
    else if (message.type === "visibility") {
      peer.visible = Boolean(message.visible);
      if (peer.visible && peer.dirty.size) { send(peer, { type: "reconcile", channels: [...peer.dirty] }); peer.dirty.clear(); }
    } else if (message.type === "invalidate") clearCache();
    else if (message.type === "cooldown") {
      const scope = String(message.scope), key = String(message.key), until = Number(message.until);
      if (Number.isFinite(until)) { cooldowns.set(scope === "capacity" ? "capacity" : scope === "read" ? "read" : key.replace(/^\S+ /, ""), until); for (const target of peers) if (target !== peer) send(target, { type: "cooldown", key, scope, until }); }
    }
    else if (message.type === "authorized") {
      const request = authRequests.get(String(message.id)); if (!request || request.peer !== peer) return;
      clearTimeout(request.timer); authRequests.delete(String(message.id));
      const result = message.result as { authorizations: Record<string, Authorization>; errors: Record<string, { status: number }> } | undefined;
      for (const item of request.items) {
        const auth = result?.authorizations[item.name];
        const error = message.error as { status?: number; retryAfterMs?: number } | undefined;
        const status = result?.errors[item.name]?.status ?? error?.status ?? 0;
        item.callback(auth ? null : Object.assign(new Error("Channel authorization failed"), { status }), auth ?? null);
        if (!auth && status !== 401 && status !== 403) retryAuthorization(item.name, status === 429 || status === 503 ? error?.retryAfterMs ?? 30_000 : 30_000);
        if (!auth && (status === 401 || status === 403) && Date.now() - sessionCheckedAt > 30_000) {
          sessionCheckedAt = Date.now(); peers.forEach(target => send(target, { type: "session-check" }));
        }
      }
    } else if (message.type === "fetch") {
      const url = new URL(String(message.url));
      // The origin is pinned by the first trusted app configuration, never by a read request.
      if (!peers.has(peer) || !apiOrigin || url.origin !== apiOrigin || url.username || url.password || url.searchParams.has("signature") || /\/(?:auth|files|broadcasting)(?:\/|$)|\/(?:download|download-url|photo|avatar|logo|cover)(?:\/|$)/.test(url.pathname) || /\/me$/.test(url.pathname)) { send(peer, { type: "error", id: message.id, error: "Unshareable API read" }); return; }
      const headers = message.headers as [string, string][];
      const key = actor + ":" + url.href + ":" + JSON.stringify(headers.filter(([key]) => key.toLowerCase() !== "x-request-id").sort());
      const found = cache.get(key); if (found && found.until > Date.now()) { response(peer, String(message.id), found.response); return; }
      const existing = reads.get(key); if (existing && !existing.controller.signal.aborted) {
        if (existing.consumers.length >= 64) { send(peer, {type: "error", id: message.id, error: "Too many shared read consumers"}); return; }
        existing.consumers.push({ peer, id: String(message.id) }); return;
      }
      if (queue.length >= 64) { response(peer, String(message.id), { status: 429, headers: [["Content-Type", "application/json"], ["Retry-After", "1"], ["X-RateLimit-Scope", "client-queue"]], body: new TextEncoder().encode(JSON.stringify({ message: "Request queue is busy.", code: "TOO_MANY_REQUESTS" })).buffer }); return; }
      const task: ReadTask = { key, url: url.href, headers, consumers: [{ peer, id: String(message.id) }], controller: new AbortController(), epoch };
      reads.set(key, task); queue.push(task); void drain();
    } else if (message.type === "cancel") {
      for (const task of reads.values()) { task.consumers = task.consumers.filter(item => item.peer !== peer || item.id !== message.id); if (!task.consumers.length) task.controller.abort(); }
    }
  };
  peer.port.start();
};
setInterval(() => { for (const peer of peers) if (Date.now() - peer.seen > 90_000) detach(peer); }, 30_000);
