import { apiClient, apiEnvelope } from "@/shared/services/client";
import { listPageFromEnvelope } from "@/shared/services/pagination/listPage";
import {queryString} from "@/shared/utils/filters/queryString";
import type { ReferenceItem, ReferenceMutation, ReferenceType } from "./types";
export const referenceDataCatalogApi = {
  list: async (
    type: ReferenceType,
    filters: { search?: string; status?: string; page?: number },
    signal?: AbortSignal,
  ) => {
    const response = await apiEnvelope<{ items: ReferenceItem[] }>(
      `/admin/references/${type}${queryString({ ...filters, per_page: 20 })}`,
      { signal },
    );
    return listPageFromEnvelope(response);
  },
  labels: async (type: ReferenceType, ids: number[], signal?: AbortSignal) => {
    const params = new URLSearchParams({ per_page: "100" });
    [...new Set(ids)]
      .slice(0, 100)
      .forEach((id) => params.append("ids[]", String(id)));
    if (!ids.length) return [];
    return (
      await apiClient<{ items: ReferenceItem[] }>(
        `/admin/references/${type}?${params}`,
        { signal },
      )
    ).items;
  },
  create: (type: ReferenceType, payload: ReferenceMutation) =>
    apiClient<{ item: ReferenceItem }>(`/admin/references/${type}`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  update: (type: ReferenceType, id: number, payload: ReferenceMutation) =>
    apiClient<{ item: ReferenceItem }>(`/admin/references/${type}/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  status: (type: ReferenceType, id: number, active: boolean) =>
    apiClient<{ item: ReferenceItem }>(
      `/admin/references/${type}/${id}/${active ? "activate" : "deactivate"}`,
      { method: "POST" },
    ),
  dependencies: (type: ReferenceType, id: number) =>
    apiClient<{
      dependencies: {
        total: number;
        by_source: Record<string, number>;
        can_delete: boolean;
      };
    }>(`/admin/references/${type}/${id}/dependencies`),
  remove: (type: ReferenceType, id: number) =>
    apiClient<{ message: string }>(`/admin/references/${type}/${id}`, {
      method: "DELETE",
    }),
};
