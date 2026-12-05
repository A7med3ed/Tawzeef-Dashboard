import { apiClient } from "@/shared/services/client";
import type { AdminOrganization } from "@/shared/services/generated/types.gen";
export const organizationsModerationApi = {
  verify: (id: string) =>
    apiClient<{ organization: AdminOrganization }>(
      `/admin/organizations/${id}/verify`,
      { method: "POST" },
    ),
  reject: (id: string, reason: string) =>
    apiClient<{ organization: AdminOrganization }>(
      `/admin/organizations/${id}/reject`,
      { method: "POST", body: JSON.stringify({ reason }) },
    ),
  suspend: (id: string, reason: string) =>
    apiClient<{ organization: AdminOrganization }>(
      `/admin/organizations/${id}/suspend`,
      { method: "POST", body: JSON.stringify({ reason }) },
    ),
  archive: (id: string, reason: string) =>
    apiClient<{ organization: AdminOrganization }>(
      `/admin/organizations/${id}/archive`,
      { method: "POST", body: JSON.stringify({ reason }) },
    ),
  restore: (id: string) =>
    apiClient<{ organization: AdminOrganization }>(
      `/admin/organizations/${id}/restore`,
      { method: "POST" },
    ),
  trust: (id: string, trusted: boolean) =>
    apiClient<{ organization: AdminOrganization }>(
      `/admin/organizations/${id}/trust`,
      { method: "PATCH", body: JSON.stringify({ trusted }) },
    ),
  remove: (id: string) =>
    apiClient<{ message: string }>(`/admin/organizations/${id}`, {
      method: "DELETE",
    }),
};
