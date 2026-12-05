import { apiClient, apiEnvelope } from "@/shared/services/client";
import { listPageFromEnvelope } from "@/shared/services/pagination/listPage";
import {queryString} from "@/shared/utils/filters/queryString";
import type { AdminJob, JobFilters } from "./types";
export const jobsListingsApi = {
  list: async (filters: JobFilters, signal?: AbortSignal) => {
    const response = await apiEnvelope<{ items: AdminJob[] }>(
      `/admin/jobs${queryString({ ...filters, per_page: 20, sort: "review_priority" })}`,
      { signal },
    );
    return listPageFromEnvelope(response);
  },
  detail: (id: string, signal?: AbortSignal) =>
    apiClient<{ job: AdminJob }>(`/admin/jobs/${id}`, { signal }),
};
