import { visibleFallbackInterval } from "@/shared/realtime/runtime/invalidation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supportApi, type SupportHistorySection } from "../services/supportApi";
import { useAdminRealtime } from "@/shared/realtime/adminRealtimeContext";
import { supportQueryKeys } from "../services/queryKeys";

export function useSupportCaseHistory<Section extends SupportHistorySection>(
  id: string,
  section: Section,
  page: number,
  setPage: (value: number) => void,
) {
  const client = useQueryClient();
  const realtime = useAdminRealtime("support");
  const query = useQuery({
    queryKey: supportQueryKeys.history(id, section, page),
    queryFn: ({ signal }) => supportApi.history(id, section, page, signal),
    enabled: Boolean(id) && Boolean(client.getQueryData(supportQueryKeys.case(id))),
    staleTime: 30_000,
    placeholderData: (data, previous) =>
      previous?.queryKey[1] === id && previous.queryKey[2] === section
        ? data
        : undefined,
    refetchInterval: current => visibleFallbackInterval(current, realtime !== "connected"),
    refetchIntervalInBackground: false,
  });
  const lastPage = query.data?.pagination?.last_page;
  if (lastPage && !query.isPlaceholderData && page > lastPage)
    setPage(lastPage);
  return {
    data: query.data,
    error: query.error,
    refetch: query.refetch,
    busy:
      query.isFetching && (!query.data || query.isPlaceholderData),
  };
}
