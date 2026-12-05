import type { Authorize, Authorization } from "./protocol";

type Api = <T>(path: string, options: RequestInit) => Promise<T>;

export function batchAuthorizer(api: Api): Authorize {
  return (socket, channels, signal) => api("/broadcasting/auth/batch", { method: "POST", signal, body: JSON.stringify({ socket_id: socket, channel_names: channels }) });
}

/** The non-worker fallback uses the same bounded batch endpoint. */
export function channelAuthorizer(authorize: Authorize, signal: AbortSignal) {
  const pending = new Map<string, { channel: string; callback: (error: Error | null, data: Authorization | null) => void }[]>();
  const request = async (socket: string, channels: string[]) => {
    for (let attempt = 0; ; attempt++) {
      try { return await authorize(socket, channels, signal); }
      catch (error) {
        const failure = error as { status?: number; retryAfter?: number; retryAfterMs?: number };
        if ((failure?.status !== 429 && failure?.status !== 503) || attempt >= 2 || signal.aborted) throw error;
        const retryAfter = failure.retryAfterMs ?? (failure.retryAfter ?? 1) * 1_000;
        const wait = Math.max(1_000, retryAfter) * (1 + Math.random() * 0.2);
        await new Promise<void>((resolve, reject) => {
          const timer = setTimeout(() => { signal.removeEventListener("abort", aborted); resolve(); }, wait);
          const aborted = () => { clearTimeout(timer); reject(signal.reason); };
          signal.addEventListener("abort", aborted, { once: true });
        });
      }
    }
  };
  return (params: { socketId: string; channelName: string }, callback: (error: Error | null, data: Authorization | null) => void) => {
    if (signal.aborted) return;
    const requests = pending.get(params.socketId);
    const item = { channel: params.channelName, callback };
    if (requests) { requests.push(item); return; }
    pending.set(params.socketId, [item]);
    setTimeout(() => {
      const batch = pending.get(params.socketId) ?? []; pending.delete(params.socketId);
      for (let offset = 0; offset < batch.length; offset += 16) {
        const items = batch.slice(offset, offset + 16);
        void request(params.socketId, [...new Set(items.map(item => item.channel))]).then(result => {
          if (signal.aborted) return;
          for (const item of items) { const auth = result.authorizations[item.channel]; item.callback(auth ? null : Object.assign(new Error("Channel authorization denied"), { status: result.errors[item.channel]?.status ?? 403 }), auth ?? null); }
        }, error => { if (!signal.aborted) items.forEach(item => item.callback(error instanceof Error ? error : new Error("Authorization failed"), null)); });
      }
    }, 20);
  };
}
