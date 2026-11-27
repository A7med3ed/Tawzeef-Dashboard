import type { AdminReportExport, AdminReportExportRequest, AdminReportView, AdminReportViewRequest } from "@/shared/api/generated/types.gen";
import { apiClient, apiEnvelope, apiCsv } from "@/shared/api/client";
export type { AdminReportExport, AdminReportView };
export const workspaceApi = {
  views: (signal?: AbortSignal) => apiClient<{ items: AdminReportView[] }>("/admin/reports/saved-views", { signal }),
  saveView: (input: AdminReportViewRequest, id?: string) => apiClient<{ view: AdminReportView }>(`/admin/reports/saved-views${id ? `/${encodeURIComponent(id)}` : ""}`, { method: id ? "PUT" : "POST", body: JSON.stringify(input) }),
  deleteView: (id: string) => apiClient<{ deleted: boolean }>(`/admin/reports/saved-views/${encodeURIComponent(id)}`, { method: "DELETE" }),
  exports: (page: number, signal?: AbortSignal) => apiEnvelope<{ items: AdminReportExport[] }>(`/admin/reports/exports?page=${page}`, { signal }),
  requestExport: (input: AdminReportExportRequest) => apiClient<{ export: AdminReportExport }>("/admin/reports/exports", { method: "POST", body: JSON.stringify(input) }),
  retryExport: (id: string, reason: string) => apiClient<{ export: AdminReportExport }>(`/admin/reports/exports/${encodeURIComponent(id)}/retry`, { method: "POST", body: JSON.stringify({ reason }) }),
  download: (id: string, signal?: AbortSignal) => apiCsv(`/admin/reports/exports/${encodeURIComponent(id)}/download`, signal),
};
