import { apiEnvelope } from "@/shared/services/client";
import type { SupportCase } from "@/shared/services/generated/types.gen";
import { listPageFromEnvelope } from "@/shared/services/pagination/listPage";
import {queryString} from "@/shared/utils/filters/queryString";
import { endpoint } from "../cases/paths";
import type { SupportHistorySection } from "../cases/types";
export const supportHistoryApi = {
  history: async <Section extends SupportHistorySection>(
    id: string,
    section: Section,
    page: number,
    signal?: AbortSignal,
  ) => {
    const response = await apiEnvelope<{
      items: NonNullable<SupportCase[Section]>;
    }>(`${endpoint(id)}/history/${section}${queryString({ page })}`, {
      signal,
    });
    return listPageFromEnvelope(response);
  },
};
