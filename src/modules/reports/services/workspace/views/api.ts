import { apiClient } from "@/shared/services/client";
import type {
  AdminReportView,
  AdminReportViewRequest,
} from "@/shared/services/generated/types.gen";

export const workspaceViewsApi = {
  views: (signal?: AbortSignal) =>
    apiClient<{ items: AdminReportView[] }>("/admin/reports/saved-views", {
      signal,
    }),
  saveView: (input: AdminReportViewRequest, id?: string) =>
    apiClient<{ view: AdminReportView }>(
      `/admin/reports/saved-views${id ? `/${encodeURIComponent(id)}` : ""}`,
      { method: id ? "PUT" : "POST", body: JSON.stringify(input) },
    ),
  deleteView: (id: string) =>
    apiClient<{ deleted: boolean }>(
      `/admin/reports/saved-views/${encodeURIComponent(id)}`,
      { method: "DELETE" },
    ),
};
