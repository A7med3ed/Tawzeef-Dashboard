import { apiClient, apiEnvelope } from "@/shared/services/client";
import { listPageFromEnvelope } from "@/shared/services/pagination/listPage";
import {queryString} from "@/shared/utils/filters/queryString";
import type { AdminApplication, ApplicationFilters } from "./types";
export const applicationsRecordsApi = {
  list: async (filters: ApplicationFilters, signal?: AbortSignal) => {
    const response = await apiEnvelope<{ items: AdminApplication[] }>(
      `/admin/applications${queryString({ ...filters, per_page: 20 })}`,
      { signal },
    );
    return listPageFromEnvelope(response);
  },
  detail: (id: string, signal?: AbortSignal) =>
    apiClient<{ application: AdminApplication }>(`/admin/applications/${id}`, {
      signal,
    }),
  transition: (id: string, status: string, note: string) =>
    apiClient<{ application: AdminApplication }>(
      `/admin/applications/${id}/transition`,
      { method: "POST", body: JSON.stringify({ status, note }) },
    ),
};
