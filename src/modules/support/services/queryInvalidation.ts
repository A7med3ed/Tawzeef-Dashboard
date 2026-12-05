import type { QueryClient } from "@tanstack/react-query";
import { dashboardQueryKeys } from "@/modules/dashboard/publicApi";
import { organizationsQueryKeys } from "@/modules/organizations/publicApi";
import { usersQueryKeys } from "@/modules/users/publicApi";
import { supportQueryKeys } from "./queryKeys";
import type { SupportHistorySection } from "./supportApi";

export function invalidateSupportCaseMutation(
  client: QueryClient,
  id: string,
  sections: readonly SupportHistorySection[],
) {
  return Promise.all([
    client.invalidateQueries({ queryKey: supportQueryKeys.case(id) }),
    client.invalidateQueries({ queryKey: supportQueryKeys.inboxRoot() }),
    client.invalidateQueries({ queryKey: supportQueryKeys.report() }),
    client.invalidateQueries({ queryKey: dashboardQueryKeys.root() }),
    client.invalidateQueries({ queryKey: usersQueryKeys.detailRoot() }),
    client.invalidateQueries({ queryKey: organizationsQueryKeys.detailRoot() }),
    client.invalidateQueries({ queryKey: usersQueryKeys.supportRoot() }),
    client.invalidateQueries({ queryKey: organizationsQueryKeys.supportRoot() }),
    ...sections.map((section) =>
      client.invalidateQueries({ queryKey: supportQueryKeys.historySection(id, section) }),
    ),
  ]);
}

export function invalidateSupportCreation(client: QueryClient) {
  return Promise.all([
    client.invalidateQueries({ queryKey: supportQueryKeys.inboxRoot() }),
    client.invalidateQueries({ queryKey: supportQueryKeys.report() }),
    client.invalidateQueries({ queryKey: dashboardQueryKeys.root() }),
    client.invalidateQueries({ queryKey: usersQueryKeys.supportRoot() }),
    client.invalidateQueries({ queryKey: organizationsQueryKeys.supportRoot() }),
  ]);
}
