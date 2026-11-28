import { apiClient } from "@/shared/api/client";
import type { AdminAttentionCounts, AdminReportOverview, AdminReportTrends } from "@/shared/api/generated/types.gen";
import { queryString } from "@/shared/lib/format";

export const dashboardApi = {
  overview: (from: string, to: string, signal?: AbortSignal) =>
    apiClient<{ report: AdminReportOverview }>(`/admin/reports/overview${queryString({ from, to, granularity: "day" })}`, { signal }),
  trends: (from: string, to: string, signal?: AbortSignal) =>
    apiClient<{ report: AdminReportTrends }>(`/admin/reports/trends${queryString({ from, to, granularity: "day" })}`, { signal }),
  attention: (signal?: AbortSignal) => apiClient<{ counts: AdminAttentionCounts }>("/admin/reports/attention", { signal }),
};
