import { apiClient, apiEnvelope } from "@/shared/services/client";
import type {
  AdminOrganization,
  OrganizationMutation,
} from "@/shared/services/generated/types.gen";
import { listPageFromEnvelope } from "@/shared/services/pagination/listPage";
import {queryString} from "@/shared/utils/filters/queryString";
import type { OrganizationFilters } from "./types";
export const organizationsDirectoryApi = {
  list: async (filters: OrganizationFilters, signal?: AbortSignal) => {
    const response = await apiEnvelope<{ items: AdminOrganization[] }>(
      `/admin/organizations${queryString({ ...filters, per_page: 20 })}`,
      { signal },
    );
    return listPageFromEnvelope(response);
  },
  detail: (id: string, signal?: AbortSignal) =>
    apiClient<{ organization: AdminOrganization }>(
      `/admin/organizations/${id}`,
      { signal },
    ),
  update: (id: string, organization: OrganizationMutation) =>
    apiClient<{ organization: AdminOrganization }>(
      `/admin/organizations/${id}`,
      { method: "PUT", body: JSON.stringify(organization) },
    ),
};
