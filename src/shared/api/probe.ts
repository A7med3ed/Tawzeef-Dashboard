import { appConfig } from "@/shared/config/env";

export type ApiProbe = {
  reachable: boolean;
  status: number;
  authenticated: boolean;
};

export async function probeApi(signal?: AbortSignal): Promise<ApiProbe> {
  const response = await fetch(`${appConfig.apiBaseUrl}/me`, {
    credentials: "include",
    headers: {
      Accept: "application/json",
      "X-Request-ID": crypto.randomUUID(),
    },
    signal,
  });

  return {
    reachable: true,
    status: response.status,
    authenticated: response.ok,
  };
}
