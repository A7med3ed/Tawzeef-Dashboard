import type { QueryClient } from "@tanstack/react-query";
import { usersQueryKeys } from "./queryKeys";

export function invalidateUserMutation(client: QueryClient, id: string) {
  return Promise.all([
    client.invalidateQueries({ queryKey: usersQueryKeys.detail(id) }),
    client.invalidateQueries({ queryKey: usersQueryKeys.support(id) }),
    client.invalidateQueries({ queryKey: usersQueryKeys.listRoot() }),
  ]);
}
