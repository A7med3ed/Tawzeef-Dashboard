import { hashKey, type QueryClient, type QueryKey } from "@tanstack/react-query";

export function createInvalidationScheduler(client: QueryClient) {
  const queued = new Map<string, QueryKey>(), followup = new Map<string, QueryKey>();
  let timer: number | undefined, disposed = false;
  const available = () => navigator.onLine !== false && document.visibilityState !== "hidden";
  function enqueue(key: QueryKey) {
    if (disposed) return;
    queued.set(hashKey(key), key);
    // Queries beyond the bounded refresh queue still become stale for their next read.
    if (queued.size > 128) { const oldest = queued.keys().next().value!; void client.invalidateQueries({ queryKey: queued.get(oldest)!, refetchType: "none" }); queued.delete(oldest); }
    if (!timer) timer = window.setTimeout(flush, 250);
  }
  function flush() {
    timer = undefined;
    if (disposed) return;
    const visited = new Set<string>();
    for (const [hash, key] of queued) {
      void client.invalidateQueries({ queryKey: key, refetchType: "none" });
      if (!available()) continue;
      queued.delete(hash);
      for (const query of client.getQueryCache().findAll({ queryKey: key })) {
        if (!query.isActive() || visited.has(query.queryHash)) continue;
        visited.add(query.queryHash);
        if (query.state.fetchStatus === "fetching") followup.set(query.queryHash, query.queryKey);
        else void client.refetchQueries({ queryKey: query.queryKey, exact: true, type: "active" }, { cancelRefetch: false });
      }
    }
  }
  const unsubscribe = client.getQueryCache().subscribe(event => {
    if (event.type === "updated" && (event.action.type === "success" || event.action.type === "error") && event.query.state.fetchStatus === "idle") { const key = followup.get(event.query.queryHash); if (key) { followup.delete(event.query.queryHash); enqueue(key); } }
  });
  const visible = () => { if (available() && queued.size && !timer) timer = window.setTimeout(flush, 250); };
  document.addEventListener("visibilitychange", visible); window.addEventListener("online", visible);
  return { enqueue, dispose: () => { disposed = true; window.clearTimeout(timer); unsubscribe(); queued.clear(); followup.clear(); document.removeEventListener("visibilitychange", visible); window.removeEventListener("online", visible); } };
}

export function nextFallbackDelay(attempt: number, random = Math.random()) { return Math.round(Math.min(120_000, 30_000 * 2 ** Math.min(attempt, 2)) * (0.8 + 0.4 * random)); }
const fallbackStarts = new WeakMap<object, number>();
export function visibleFallbackInterval(query: {state: {dataUpdateCount?: number; errorUpdateCount?: number}}, enabled: boolean): number | false {
  if (!enabled) { fallbackStarts.delete(query); return false; }
  const revision = (query.state.dataUpdateCount ?? 0) + (query.state.errorUpdateCount ?? 0);
  if (!fallbackStarts.has(query)) fallbackStarts.set(query, revision);
  return nextFallbackDelay(Math.max(0, revision - fallbackStarts.get(query)! - 1));
}
