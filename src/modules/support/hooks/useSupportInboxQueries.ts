import { useAdminRealtime } from "@/shared/realtime/adminRealtimeContext";
import { visibleFallbackInterval } from "@/shared/realtime/runtime/invalidation";
import { useQuery } from "@tanstack/react-query";
import { sameListPage } from "@/shared/utils/pagination/pageTransition";
import { supportApi } from "../services/supportApi";
import { supportQueryKeys } from "../services/queryKeys";

export function useSupportInboxQueries(filters: Parameters<typeof supportApi.list>[0]) {
  const realtime = useAdminRealtime("support");
  const query = useQuery<Awaited<ReturnType<typeof supportApi.list>>>({
    queryKey: supportQueryKeys.inbox(filters),
    placeholderData: sameListPage(supportQueryKeys.inbox(filters)),
    refetchInterval: query => visibleFallbackInterval(query, realtime !== "connected"),
    refetchIntervalInBackground: false,
    queryFn: ({ signal }) => supportApi.list(filters, signal),
  });
  const report = useQuery<Awaited<ReturnType<typeof supportApi.report>>>({
    queryKey: supportQueryKeys.report(),
    refetchInterval: query => visibleFallbackInterval(query, realtime !== "connected"),
    refetchIntervalInBackground: false,
    queryFn: ({ signal }) => supportApi.report(signal),
  });
  return { query, report };
}
