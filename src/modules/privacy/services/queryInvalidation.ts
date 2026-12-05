import type { QueryClient } from "@tanstack/react-query";
import { dashboardQueryKeys } from "@/modules/dashboard/publicApi";
import { usersQueryKeys } from "@/modules/users/publicApi";
import { privacyQueryKeys } from "./queryKeys";

export function invalidatePrivacyMutation(client: QueryClient) {
  return Promise.all([
    client.invalidateQueries({ queryKey: privacyQueryKeys.queueRoot() }),
    client.invalidateQueries({ queryKey: usersQueryKeys.detailRoot() }),
    client.invalidateQueries({ queryKey: usersQueryKeys.supportRoot() }),
    client.invalidateQueries({ queryKey: usersQueryKeys.listRoot() }),
    client.invalidateQueries({ queryKey: dashboardQueryKeys.root() }),
  ]);
}
