import { apiClient } from "@/shared/services/client";
import type { PrivacyRecord } from "../queues/types";
export const privacyExportsApi = {
  retryExport: (id: string) =>
    apiClient<{ export: PrivacyRecord }>(`/admin/privacy/exports/${id}/retry`, {
      method: "POST",
    }),
};
