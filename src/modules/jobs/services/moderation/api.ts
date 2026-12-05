import { apiClient } from "@/shared/services/client";
import type { AdminJob } from "../listings/types";
export const jobsModerationApi = {
  moderationOptions: (signal?: AbortSignal) =>
    apiClient<{ items: Array<{ value: string; label: string }> }>(
      "/admin/jobs/moderation-options",
      { signal },
    ),
  pause: (id: string, reason_code: string, reason: string) =>
    apiClient<{ job: AdminJob }>(`/admin/jobs/${id}/pause`, {
      method: "POST",
      body: JSON.stringify({ reason_code, reason }),
    }),
  close: (id: string, reason_code: string, reason: string) =>
    apiClient<{ job: AdminJob }>(`/admin/jobs/${id}/close`, {
      method: "POST",
      body: JSON.stringify({ reason_code, reason }),
    }),
  remove: (id: string) =>
    apiClient<{ message: string }>(`/admin/jobs/${id}`, { method: "DELETE" }),
};
