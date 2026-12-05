import { apiClient } from "@/shared/services/client";
import type { AdminUser } from "@/shared/services/generated/types.gen";
export const usersAccessApi = {
  status: (id: string, status: AdminUser["status"]) =>
    apiClient<{ user: AdminUser }>(`/admin/users/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),
  role: (id: string, role: NonNullable<AdminUser["role"]>) =>
    apiClient<{ user: AdminUser }>(`/admin/users/${id}/role`, {
      method: "PATCH",
      body: JSON.stringify({ role }),
    }),
  organizationRole: (
    organizationId: number,
    membershipId: number,
    role: string,
  ) =>
    apiClient(
      `/admin/organizations/${organizationId}/members/${membershipId}/role`,
      { method: "PATCH", body: JSON.stringify({ role }) },
    ),
  permissions: (id: string, permissions: string[]) =>
    apiClient<{ user: AdminUser }>(`/admin/users/${id}/permissions`, {
      method: "PUT",
      body: JSON.stringify({ permissions }),
    }),
};
