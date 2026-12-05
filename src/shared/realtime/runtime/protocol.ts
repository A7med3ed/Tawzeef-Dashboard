export type Authorization = { auth: string; channel_data?: string; shared_secret?: string };
export type Authorize = (socket: string, channels: string[], signal: AbortSignal) => Promise<{ authorizations: Record<string, Authorization>; errors: Record<string, { status: number; code: string }> }>;
export type SocketConfiguration = { key: string; wsHost: string; wsPort: number; wssPort: number; forceTLS: boolean; apiOrigin: string };
export type WireResponse = { status: number; headers: [string, string][]; body: ArrayBuffer };
export type Callback = (...args: unknown[]) => void;

export class Emitter {
  private events = new Map<string, Set<Callback>>();
  private globals = new Set<Callback>();
  bind(name: string, callback: Callback) { const callbacks = this.events.get(name) ?? new Set(); callbacks.add(callback); this.events.set(name, callbacks); return this; }
  unbind(name: string, callback?: Callback) { if (callback) this.events.get(name)?.delete(callback); else this.events.delete(name); return this; }
  bind_global(callback: Callback) { this.globals.add(callback); return this; }
  unbind_global(callback?: Callback) { if (callback) this.globals.delete(callback); else this.globals.clear(); return this; }
  emit(name: string, data?: unknown) { this.events.get(name)?.forEach(callback => callback(data)); this.globals.forEach(callback => callback(name, data)); }
}
