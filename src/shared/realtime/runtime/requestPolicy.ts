import { sharedReadConnection } from "./sharedConnection";
import { tr } from "@/i18n";

const cooldowns = new Map<string, number>(), scopes = new Map<string, string>();
const queue: { run: () => void; reject: (reason: unknown) => void; signal?: AbortSignal | null }[] = [];
let active = 0;
if (typeof window !== "undefined" && typeof window.addEventListener === "function") window.addEventListener("landaskab:request-cooldown", event => { const value = (event as CustomEvent<{key: string; scope: string; until: number}>).detail; if (value && typeof value.key === "string" && typeof value.scope === "string" && Number.isFinite(value.until)) { scopes.set(value.key, value.scope); cooldowns.set(value.scope, Math.max(value.until, cooldowns.get(value.scope) ?? 0)); } });
function drain() { while (active < 4 && queue.length) { const task = queue.shift()!; if (task.signal?.aborted) { task.reject(task.signal.reason); continue; } active++; task.run(); } }
function limitedFetch(url: string, init: RequestInit): Promise<Response> {
  init.signal?.throwIfAborted();
  if (queue.length >= 64) return Promise.resolve(throttled(1000, "client-queue"));
  return new Promise((resolve, reject) => {
    const task = { signal: init.signal, reject, run: () => { init.signal?.removeEventListener("abort", abort); void fetch(url, init).then(resolve, reject).finally(() => { active--; drain(); }); } };
    const abort = () => { const index = queue.indexOf(task); if (index >= 0) { queue.splice(index, 1); reject(init.signal?.reason); } };
    init.signal?.addEventListener("abort", abort, { once: true }); queue.push(task); drain();
  });
}
function throttled(wait: number, scope: string, status = 429) { return new Response(JSON.stringify({ message: status === 503 ? tr("common:error.busy") : tr("common:error.rateLimit"), code: status === 503 ? "CAPACITY_UNAVAILABLE" : "TOO_MANY_REQUESTS" }), { status, headers: { "Content-Type": "application/json", "Retry-After": String(Math.max(1, Math.ceil(wait / 1000))), "X-RateLimit-Scope": scope } }); }
export function resetRequestPolicy() { cooldowns.clear(); scopes.clear(); sharedReadConnection()?.invalidate(); }
export async function policyFetch(url: string, init: RequestInit): Promise<Response> {
  const method = (init.method ?? "GET").toUpperCase(); const path = new URL(url).pathname;
  const key = `${method} ${path}`; const common = method === "GET" || method === "HEAD" ? "read" : "write";
  const scope = scopes.get(key) ?? common;
  const capacityWait = (cooldowns.get("capacity") ?? 0) - Date.now();
  if (capacityWait > 0) return throttled(capacityWait, "capacity", 503);
  const wait = (cooldowns.get(scope) ?? 0) - Date.now();
  if (wait > 0) return throttled(wait, scope);
  const shared = sharedReadConnection();
  const shareable = method === "GET" && !new URL(url).searchParams.has("signature") && !/\/(?:auth|files|broadcasting)(?:\/|$)|\/(?:download|download-url|photo|avatar|logo|cover)(?:\/|$)/.test(path) && !/\/me$/.test(path);
  if (method !== "GET" && method !== "HEAD" && method !== "OPTIONS") shared?.invalidate();
  let response: Response;
  try { response = shareable && shared ? await shared.fetch(url, init) : method === "GET" || method === "HEAD" ? await limitedFetch(url, init) : await fetch(url, init); }
  finally { if (method !== "GET" && method !== "HEAD" && method !== "OPTIONS") shared?.invalidate(); }
  if (response.status === 429 || (response.status === 503 && response.headers.get("X-RateLimit-Scope") === "capacity")) {
    const header = response.headers.get("Retry-After"); const seconds = header === null ? 30 : Number(header);
    const deadline = Number.isFinite(seconds) ? Date.now() + Math.max(1, seconds) * 1000 : Math.max(Date.now() + 1000, Date.parse(header!) || Date.now() + 30_000);
    const limit = response.headers.get("X-RateLimit-Scope") ?? key; if (limit !== "capacity") scopes.set(key, limit); cooldowns.set(limit, Math.max(deadline, cooldowns.get(limit) ?? 0));
    shared?.cooldown(key, limit, deadline);
  }
  return response;
}
