import { apiClient } from "@/shared/services/client";
import type { PrivacyRecord } from "../queues/types";
export const privacyDeletionRequestsApi = {
  cancelDeletion: (id: string, reason: string) =>
    apiClient<{ deletion_request: PrivacyRecord }>(
      `/admin/privacy/deletion-requests/${id}/cancel`,
      { method: "POST", body: JSON.stringify({ reason }) },
    ),
};
