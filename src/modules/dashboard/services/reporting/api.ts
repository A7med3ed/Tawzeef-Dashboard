import { apiClient } from "@/shared/services/client";
import type {
  AdminAttentionCounts,
  AdminReportOverview,
  AdminReportTrends,
} from "@/shared/services/generated/types.gen";
import {queryString} from "@/shared/utils/filters/queryString";

export const dashboardReportingApi = {
  overview: (from: string, to: string, signal?: AbortSignal) =>
    apiClient<{ report: AdminReportOverview }>(
      `/admin/reports/overview${queryString({ from, to, granularity: "day" })}`,
      { signal },
    ),
  trends: (from: string, to: string, signal?: AbortSignal) =>
    apiClient<{ report: AdminReportTrends }>(
      `/admin/reports/trends${queryString({ from, to, granularity: "day" })}`,
      { signal },
    ),
  attention: (signal?: AbortSignal) =>
    apiClient<{ counts: AdminAttentionCounts }>("/admin/reports/attention", {
      signal,
    }),
};
