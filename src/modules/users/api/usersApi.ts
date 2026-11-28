import type { AdminRelatedRecord, AdminUser, AdminUserSupportContext, Pagination } from "@/shared/api/generated/types.gen";
import { apiClient, apiEnvelope } from "@/shared/api/client";
import { queryString } from "@/shared/lib/format";

export type UserFilters = { search?: string; status?: string; role?: string; page?: number };
export type UserRelatedResource = "applications" | "enrollments" | "saved-jobs" | "matches" | "activity";

export const usersApi = {
  list: async (filters: UserFilters, signal?: AbortSignal) => {
    const response = await apiEnvelope<{ items: AdminUser[] }>(`/admin/users${queryString({ ...filters, per_page: 20 })}`, { signal });
    return { items: response.data.items, pagination: response.meta?.pagination as Pagination | undefined };
  },
  detail: (id: string, signal?: AbortSignal) => apiClient<{ user: AdminUser }>(`/admin/users/${id}`, { signal }),
  support: (id: string, signal?: AbortSignal) => apiClient<{ context: AdminUserSupportContext }>(`/admin/users/${id}/support-context`, { signal }),
  records: async (id: string, resource: UserRelatedResource, page: number, signal?: AbortSignal) => {
    const response = await apiEnvelope<{ items: AdminRelatedRecord[] }>(`/admin/users/${id}/records/${resource}${queryString({ page, per_page: 10 })}`, { signal });
    return { items: response.data.items, pagination: response.meta?.pagination as Pagination | undefined };
  },
  status: (id: string, status: AdminUser["status"]) => apiClient<{ user: AdminUser }>(`/admin/users/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) }),
  role: (id: string, role: NonNullable<AdminUser["role"]>) => apiClient<{ user: AdminUser }>(`/admin/users/${id}/role`, { method: "PATCH", body: JSON.stringify({ role }) }),
  organizationRole: (organizationId: number, membershipId: number, role: string) => apiClient(`/admin/organizations/${organizationId}/members/${membershipId}/role`, { method: "PATCH", body: JSON.stringify({ role }) }),
  permissions: (id: string, permissions: string[]) => apiClient<{ user: AdminUser }>(`/admin/users/${id}/permissions`, { method: "PUT", body: JSON.stringify({ permissions }) }),
};
