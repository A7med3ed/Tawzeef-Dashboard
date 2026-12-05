// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const instances: FakePusher[] = [];
class FakePusher {
  connection = { state: "connected", socket_id: "1.2", bind: vi.fn() };
  channels = new Map<string, { callback?: (event: string, value: unknown) => void; bind_global: (callback: (event: string, value: unknown) => void) => void }>();
  key: string;
  options: unknown;
  constructor(key: string, options: unknown) { this.key = key; this.options = options; instances.push(this); }
  channel(name: string) { return this.channels.get(name); }
  subscribe(name: string) { const channel = { callback: undefined as ((event: string, value: unknown) => void) | undefined, bind_global(callback: (event: string, value: unknown) => void) { this.callback = callback; } }; this.channels.set(name, channel); return channel; }
  unsubscribe(name: string) { this.channels.delete(name); }
  disconnect = vi.fn();
}
vi.mock("pusher-js/worker", () => ({default: FakePusher}));
type Message = {type: string; [key: string]: unknown};
class Port {
  messages: Message[] = [];
  onmessage?: (event: {data: Message}) => void;
  start() {}
  postMessage(message: Message) { this.messages.push(message); }
  send(message: Message) { this.onmessage?.({data: message}); }
}
function tab(actor = "42") {
  const port = new Port();
  (globalThis as unknown as {onconnect: (event: {ports: Port[]}) => void}).onconnect({ports: [port]});
  port.send({type: "init", actor, apiOrigin: "http://api.test", config: {key: "key", wsHost: "localhost", wsPort: 8080, wssPort: 443, forceTLS: false, apiOrigin: "http://api.test"}, visible: true});
  return port;
}
const read = (port: Port, id: string, path = "/api/v1/jobs") => port.send({type: "fetch", id, url: `http://api.test${path}`, headers: [["Accept", "application/json"]]});
beforeEach(async () => { vi.resetModules(); vi.useFakeTimers(); instances.length = 0; await import("@/shared/realtime/runtime/socket.worker"); });
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); vi.unstubAllGlobals(); });

it("shares one physical socket, subscription and identical read across five tabs", async () => {
  let resolve!: (response: Response) => void;
  const fetch = vi.fn(() => new Promise<Response>(done => { resolve = done; })); vi.stubGlobal("fetch", fetch);
  const tabs = Array.from({length: 5}, () => tab());
  tabs.forEach((port, index) => { port.send({type: "subscribe", channel: "private-users.42.notifications"}); read(port, String(index)); });
  expect(instances).toHaveLength(1); expect(instances[0]!.channels.size).toBe(1); expect(fetch).toHaveBeenCalledOnce();
  resolve(Response.json({data: {items: [1]}})); await vi.advanceTimersByTimeAsync(0);
  tabs.forEach(port => expect(port.messages.filter(message => message.type === "response")).toHaveLength(1));
  read(tabs[0]!, "cached"); expect(fetch).toHaveBeenCalledOnce();
});

it("cancels only the departing consumer and lets a replacement read survive an aborted flight", async () => {
  const pending: {resolve: (response: Response) => void; signal: AbortSignal}[] = [];
  vi.stubGlobal("fetch", vi.fn((_url, init) => new Promise<Response>((resolve, reject) => { pending.push({resolve, signal: init.signal}); init.signal.addEventListener("abort", () => reject(init.signal.reason)); })));
  const a = tab(), b = tab(); read(a, "a"); read(b, "b"); a.send({type: "cancel", id: "a"}); expect(pending[0]!.signal.aborted).toBe(false);
  b.send({type: "cancel", id: "b"}); expect(pending[0]!.signal.aborted).toBe(true);
  read(a, "replacement"); await vi.advanceTimersByTimeAsync(0); read(b, "joined"); expect(pending).toHaveLength(2);
  pending[1]!.resolve(Response.json({ok: true})); await vi.advanceTimersByTimeAsync(0);
  expect(a.messages.some(message => message.type === "response" && message.id === "replacement")).toBe(true);
  expect(b.messages.some(message => message.type === "response" && message.id === "joined")).toBe(true);
});

it("bounds concurrent reads and pending work and refuses signed or authentication URLs", () => {
  const fetch = vi.fn(() => new Promise<Response>(() => {})); vi.stubGlobal("fetch", fetch); const a = tab();
  for (let id = 0; id < 70; id++) read(a, String(id), `/api/v1/jobs?page=${id}`);
  expect(fetch).toHaveBeenCalledTimes(4);
  expect(a.messages.filter(message => message.type === "response" && (message.response as {status: number}).status === 429)).toHaveLength(2);
  read(a, "signed", "/api/v1/jobs?signature=secret"); read(a, "auth", "/api/v1/auth/me");
  expect(a.messages.filter(message => message.type === "error")).toHaveLength(2);
});

it("withholds hidden business events and reconciles once on visibility recovery", () => {
  const a = tab(); a.send({type: "subscribe", channel: "private-users.42.notifications"}); a.send({type: "visibility", visible: false});
  const emit = instances[0]!.channels.get("private-users.42.notifications")!.callback!;
  emit("notifications.changed", {event_id: "one"}); emit("notifications.changed", {event_id: "two"});
  expect(a.messages.filter(message => message.type === "event")).toHaveLength(0);
  a.send({type: "visibility", visible: true}); a.send({type: "visibility", visible: true});
  expect(a.messages.filter(message => message.type === "reconcile")).toHaveLength(1);
});

it("isolates account changes and stops the shared connection after the last tab leaves", async () => {
  const a = tab(); const b = tab("43");
  expect(a.messages.some(message => message.type === "reset")).toBe(true); expect(instances[0]!.disconnect).toHaveBeenCalled();
  b.send({type: "detach"}); await vi.advanceTimersByTimeAsync(2_000);
  expect(instances[1]!.disconnect).toHaveBeenCalledOnce();
});
