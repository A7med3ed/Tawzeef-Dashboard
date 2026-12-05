import Echo from "laravel-echo";
import Pusher from "pusher-js";
import { apiClient } from "@/shared/services/client";
import { batchAuthorizer, channelAuthorizer } from "./runtime/authorization";
import { sharedPusher } from "./runtime/sharedConnection";
import { appConfig } from "@/shared/config/env";
const apiBaseUrl = new URL(appConfig.apiBaseUrl, window.location.origin);
const configuredKey = (import.meta.env.VITE_REVERB_admin_KEY ?? (import.meta.env.DEV ? appConfig.reverb.key : "")).trim();
const scheme = (import.meta.env.VITE_REVERB_SCHEME ?? apiBaseUrl.protocol.replace(":", "")).toLowerCase();
const port = Number(import.meta.env.VITE_REVERB_PORT || apiBaseUrl.port || (scheme === "https" ? 443 : 80));
export const realtimeConfigured = configuredKey.length > 0;

export function createAdminRealtimeClient(signal: AbortSignal, actor = "") {
  if (!realtimeConfigured || signal?.aborted) return null;
  const controller = signal ?? new AbortController().signal;
  const authorize = batchAuthorizer(apiClient);
  const config = { key: configuredKey, wsHost: import.meta.env.VITE_REVERB_HOST || apiBaseUrl.hostname,
    wsPort: port, wssPort: port, forceTLS: scheme === "https", apiOrigin: apiBaseUrl.origin };
  const client = sharedPusher("admin", actor, config, authorize, () => new Pusher(configuredKey, {
    ...config, cluster: "local", enabledTransports: ["ws", "wss"], disableStats: true,
    channelAuthorization: { customHandler: channelAuthorizer(authorize, controller) },
  }));
  const echo = new Echo<"reverb">({ broadcaster: "reverb", key: configuredKey, client });
  return echo;
}
