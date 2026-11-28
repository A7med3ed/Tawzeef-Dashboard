import type { AdminOrganization, AdminOrganizationSupportContext, AdminRelatedRecord, OrganizationMutation, OwnershipTransfer, Pagination } from "@/shared/api/generated/types.gen";
import { apiClient, apiEnvelope } from "@/shared/api/client";
import { queryString } from "@/shared/lib/format";

export type OrganizationFilters = { search?: string; type?: string; verification_status?: string; lifecycle_status?: string; trusted?: string; page?: number };
export type OrganizationRelatedResource = "members" | "invitations" | "jobs" | "applications" | "invoices" | "payments" | "activity";

export const organizationsApi = {
  list: async (filters: OrganizationFilters, signal?: AbortSignal) => {
    const response = await apiEnvelope<{ items: AdminOrganization[] }>(`/admin/organizations${queryString({ ...filters, per_page: 20 })}`, { signal });
    return { items: response.data.items, pagination: response.meta?.pagination as Pagination | undefined };
  },
  detail: (id: string, signal?: AbortSignal) => apiClient<{ organization: AdminOrganization }>(`/admin/organizations/${id}`, { signal }),
  support: (id: string, signal?: AbortSignal) => apiClient<{ context: AdminOrganizationSupportContext }>(`/admin/organizations/${id}/support-context`, { signal }),
  records: async (id: string, resource: OrganizationRelatedResource, page: number, search?: string, signal?: AbortSignal) => {
    const response = await apiEnvelope<{ items: AdminRelatedRecord[] }>(`/admin/organizations/${id}/records/${resource}${queryString({ page, per_page: 10, search })}`, { signal });
    return { items: response.data.items, pagination: response.meta?.pagination as Pagination | undefined };
  },
  update: (id: string, organization: OrganizationMutation) => apiClient<{ organization: AdminOrganization }>(`/admin/organizations/${id}`, { method: "PUT", body: JSON.stringify(organization) }),
  verify: (id: string) => apiClient<{ organization: AdminOrganization }>(`/admin/organizations/${id}/verify`, { method: "POST" }),
  reject: (id: string, reason: string) => apiClient<{ organization: AdminOrganization }>(`/admin/organizations/${id}/reject`, { method: "POST", body: JSON.stringify({ reason }) }),
  suspend: (id: string, reason: string) => apiClient<{ organization: AdminOrganization }>(`/admin/organizations/${id}/suspend`, { method: "POST", body: JSON.stringify({ reason }) }),
  archive: (id: string, reason: string) => apiClient<{ organization: AdminOrganization }>(`/admin/organizations/${id}/archive`, { method: "POST", body: JSON.stringify({ reason }) }),
  restore: (id: string) => apiClient<{ organization: AdminOrganization }>(`/admin/organizations/${id}/restore`, { method: "POST" }),
  trust: (id: string, trusted: boolean) => apiClient<{ organization: AdminOrganization }>(`/admin/organizations/${id}/trust`, { method: "PATCH", body: JSON.stringify({ trusted }) }),
  remove: (id: string) => apiClient<{ message: string }>(`/admin/organizations/${id}`, { method: "DELETE" }),
  transfers: async (page = 1, signal?: AbortSignal) => {
    const response = await apiEnvelope<{ items: OwnershipTransfer[] }>(`/admin/organizations/ownership-transfers${queryString({ page, per_page: 20 })}`, { signal });
    return { items: response.data.items, pagination: response.meta?.pagination as Pagination | undefined };
  },
  confirmTransfer: (id: number) => apiClient<{ transfer: OwnershipTransfer }>(`/admin/organizations/ownership-transfers/${id}/confirm`, { method: "POST" }),
};
