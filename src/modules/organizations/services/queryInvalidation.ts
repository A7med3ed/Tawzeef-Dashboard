import type { QueryClient } from "@tanstack/react-query";
import { organizationsQueryKeys } from "./queryKeys";

export function invalidateOrganizationMutation(client: QueryClient, id: string) {
  return Promise.all([
    client.invalidateQueries({ queryKey: organizationsQueryKeys.detail(id) }),
    client.invalidateQueries({ queryKey: organizationsQueryKeys.support(id) }),
  ]);
}

export function invalidateOwnershipTransferMutation(client: QueryClient) {
  return client.invalidateQueries({ queryKey: organizationsQueryKeys.transfers() });
}
