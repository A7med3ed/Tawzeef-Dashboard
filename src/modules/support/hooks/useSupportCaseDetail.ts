import { visibleFallbackInterval } from "@/shared/realtime/runtime/invalidation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supportApi } from "../services/supportApi";
import { useAdminRealtime } from "@/shared/realtime/adminRealtimeContext";
import { supportQueryKeys } from "../services/queryKeys";

export function useSupportCaseDetail(id: string) {
  const client = useQueryClient();
  const realtime = useAdminRealtime("support");
  return useQuery({
    queryKey: supportQueryKeys.case(id),
    queryFn: async ({signal}) => {
      const previous = client.getQueryData<{case: import("../services/supportApi").SupportCase}>(supportQueryKeys.case(id));
      const result = await supportApi.detail(id, {message_page: 1, event_page: 1, attachment_page: 1, ...(previous ? {sections: "none"} : {})}, signal);
      for (const section of ["messages", "attachments", "events"] as const) if (result.case[section]) client.setQueryData(supportQueryKeys.history(id, section, 1), {items: result.case[section], pagination: result.case[`${section}_pagination`]});
      return {case: {...previous?.case, ...result.case}};
    },
    enabled: Boolean(id),
    refetchInterval: query => visibleFallbackInterval(query, realtime !== "connected"),
    refetchIntervalInBackground: false,
  });
}
