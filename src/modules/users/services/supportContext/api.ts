import { apiClient } from "@/shared/services/client";
import type { AdminUserSupportContext } from "@/shared/services/generated/types.gen";
export const usersSupportContextApi = {
  support: (id: string, signal?: AbortSignal) =>
    apiClient<{ context: AdminUserSupportContext }>(
      `/admin/users/${id}/support-context`,
      { signal },
    ),
};
