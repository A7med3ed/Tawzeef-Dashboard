import { createContext, useContext } from "react";

export type RealtimeState = "connecting" | "connected" | "unavailable";

export const AdminRealtimeContext = createContext<RealtimeState>("unavailable");

export const AdminRealtimeDomainsContext = createContext<Record<string, RealtimeState> | null>(null);

export function useAdminRealtime(domain?: string): RealtimeState {
  const state = useContext(AdminRealtimeContext);
  const domains = useContext(AdminRealtimeDomainsContext);
  return domain && domains ? domains[domain] ?? "unavailable" : state;
}
