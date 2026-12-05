import { apiClient, apiCsv, apiEnvelope } from "@/shared/services/client";
import type {
  AdminReportExport,
  AdminReportExportRequest,
} from "@/shared/services/generated/types.gen";

export const workspaceExportsApi = {
  exports: (page: number, signal?: AbortSignal) =>
    apiEnvelope<{ items: AdminReportExport[] }>(
      `/admin/reports/exports?page=${page}`,
      { signal },
    ),
  requestExport: (input: AdminReportExportRequest) =>
    apiClient<{ export: AdminReportExport }>("/admin/reports/exports", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  retryExport: (id: string, reason: string) =>
    apiClient<{ export: AdminReportExport }>(
      `/admin/reports/exports/${encodeURIComponent(id)}/retry`,
      { method: "POST", body: JSON.stringify({ reason }) },
    ),
  download: (id: string, signal?: AbortSignal) =>
    apiCsv(`/admin/reports/exports/${encodeURIComponent(id)}/download`, signal),
};
