import { apiClient } from "@/shared/api/client";
import type { AdminAttentionCounts, AdminReportOverview, AdminReportTrends } from "@/shared/api/generated/types.gen";
import { queryString } from "@/shared/lib/format";

export const dashboardApi = {
  overview: (from: string, to: string) =>
    apiClient<{ report: AdminReportOverview }>(`/admin/reports/overview${queryString({ from, to, granularity: "day" })}`),
  trends: (from: string, to: string) =>
    apiClient<{ report: AdminReportTrends }>(`/admin/reports/trends${queryString({ from, to, granularity: "day" })}`),
  attention: () => apiClient<{ counts: AdminAttentionCounts }>("/admin/reports/attention"),
};
