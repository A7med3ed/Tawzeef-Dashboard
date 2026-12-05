import { apiEnvelope } from "@/shared/services/client";
import { listPageFromEnvelope } from "@/shared/services/pagination/listPage";
import {queryString} from "@/shared/utils/filters/queryString";
import type { PrivacyFilters, PrivacyQueue, PrivacyRecord } from "./types";
export const privacyQueuesApi = {
  list: async (
    queue: PrivacyQueue,
    filters: PrivacyFilters,
    signal?: AbortSignal,
  ) => {
    const response = await apiEnvelope<{ items: PrivacyRecord[] }>(
      `/admin/privacy/${queue}${queryString({ ...filters, ...(queue === "legal-holds" ? { active_only: 0 } : {}), per_page: 20 })}`,
      { signal },
    );
    return listPageFromEnvelope(response);
  },
};
