import { apiClient, apiEnvelope } from "@/shared/services/client";
import type { AdminUser } from "@/shared/services/generated/types.gen";
import { listPageFromEnvelope } from "@/shared/services/pagination/listPage";
import {queryString} from "@/shared/utils/filters/queryString";
import type { UserFilters } from "./types";
export const usersDirectoryApi = {
  list: async (filters: UserFilters, signal?: AbortSignal) => {
    const response = await apiEnvelope<{ items: AdminUser[] }>(
      `/admin/users${queryString({ ...filters, per_page: 20 })}`,
      { signal },
    );
    return listPageFromEnvelope(response);
  },
  detail: (id: string, signal?: AbortSignal) =>
    apiClient<{ user: AdminUser }>(`/admin/users/${id}`, { signal }),
};
