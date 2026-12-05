import { apiEnvelope } from "@/shared/services/client";
import type { SupportActor } from "@/shared/services/generated/types.gen";
import { listPageFromEnvelope } from "@/shared/services/pagination/listPage";
import {queryString} from "@/shared/utils/filters/queryString";
export const supportAssigneesApi = {
  assignees: async (search: string, page: number, signal?: AbortSignal) => {
    const response = await apiEnvelope<{ items: SupportActor[] }>(
      `/admin/support-cases/assignees${queryString({ search, page, per_page: 20 })}`,
      { signal },
    );
    return listPageFromEnvelope(response);
  },
};
