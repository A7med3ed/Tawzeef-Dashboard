import { apiClient } from "@/shared/services/client";
import type { AdminOrganizationSupportContext } from "@/shared/services/generated/types.gen";
export const organizationsSupportContextApi = {
  support: (id: string, signal?: AbortSignal) =>
    apiClient<{ context: AdminOrganizationSupportContext }>(
      `/admin/organizations/${id}/support-context`,
      { signal },
    ),
};
