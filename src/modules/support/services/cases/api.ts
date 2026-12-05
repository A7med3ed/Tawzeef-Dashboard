import { apiClient, apiEnvelope } from "@/shared/services/client";
import type { SupportCase } from "@/shared/services/generated/types.gen";
import { listPageFromEnvelope } from "@/shared/services/pagination/listPage";
import {queryString} from "@/shared/utils/filters/queryString";
import { endpoint } from "./paths";
import type {
  SupportCreateInput,
  SupportFilters,
  SupportUpdate,
} from "./types";
export const supportCasesApi = {
  create: (payload: SupportCreateInput) =>
    apiClient<{ case: SupportCase }>("/admin/support-cases", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  list: async (filters: SupportFilters, signal?: AbortSignal) => {
    const response = await apiEnvelope<{ items: SupportCase[] }>(
      `/admin/support-cases${queryString({ ...filters, per_page: 20 })}`,
      { signal },
    );
    return listPageFromEnvelope(response);
  },
  detail: (
    id: string,
    pages: {
      message_page: number;
      event_page: number;
      attachment_page: number;
      sections?: string;
    },
    signal?: AbortSignal,
  ) =>
    apiClient<{ case: SupportCase }>(`${endpoint(id)}${queryString(pages)}`, {
      signal,
    }),
  update: (id: string, payload: SupportUpdate) =>
    apiClient<{ case: SupportCase }>(endpoint(id), {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
};
