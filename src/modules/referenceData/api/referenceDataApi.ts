import { apiClient, apiEnvelope } from "@/shared/api/client";
import type { Pagination } from "@/shared/api/generated/types.gen";
import { queryString } from "@/shared/lib/format";

export const referenceTypes = [
  "industries",
  "job-titles",
  "skills",
  "countries",
  "currencies",
  "salary-options",
] as const;
export type ReferenceType = (typeof referenceTypes)[number];
export type ReferenceItem = {
  id: number;
  name_en: string;
  name_ar: string;
  slug: string;
  status: string;
  code: string | null;
  parent_id: number | null;
  sort_order: number | null;
  created_at: string | null;
};
export type ReferenceMutation = {
  name_en: string;
  name_ar: string;
  slug?: string;
  status: string;
  parent_id?: number | null;
  code?: string;
  sort_order?: number;
};

export const referenceDataApi = {
  list: async (
    type: ReferenceType,
    filters: { search?: string; status?: string; page?: number },
    signal?: AbortSignal,
  ) => {
    const response = await apiEnvelope<{ items: ReferenceItem[] }>(
      `/admin/references/${type}${queryString({ ...filters, per_page: 20 })}`,
      { signal },
    );
    return {
      items: response.data.items,
      pagination: response.meta?.pagination as Pagination | undefined,
    };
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
