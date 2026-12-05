import type { QueryClient } from "@tanstack/react-query";
import { announcementQueryKeys } from "./queryKeys";

export function invalidateAnnouncementHistory(client: QueryClient) {
  return client.invalidateQueries({ queryKey: announcementQueryKeys.historyRoot() });
}
