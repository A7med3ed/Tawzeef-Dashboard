import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/shared/services/client";
import type { ReferenceItem, ReferenceType } from "@/shared/services/generated/types.gen";
import { tr } from "@/i18n";
import { localizedName } from "@/shared/utils/text/localizedName";

export async function loadReferenceLabels(type: ReferenceType, ids: readonly number[], signal?: AbortSignal) {
  const unique = [...new Set(ids)].filter((id) => Number.isSafeInteger(id) && id > 0).sort((a, b) => a - b);
  const items: ReferenceItem[] = [];
  for (let offset = 0; offset < unique.length; offset += 100) {
    const params = new URLSearchParams({ per_page: "100" });
    unique.slice(offset, offset + 100).forEach((id) => params.append("ids[]", String(id)));
    items.push(...(await apiClient<{ items: ReferenceItem[] }>(`/references/${type}?${params}`, { signal })).items);
  }
  return items;
}

/** Labels are safe public reference data; reading a job must not require catalog-management permission. */
export function useReferenceLabels(type: ReferenceType, ids: readonly number[]) {
  const unique = [...new Set(ids)].filter((id) => Number.isSafeInteger(id) && id > 0).sort((a, b) => a - b);
  const query = useQuery({ queryKey: ["reference-labels", type, unique], queryFn: ({ signal }) => loadReferenceLabels(type, unique, signal), enabled: unique.length > 0, staleTime: 5 * 60_000 });
  const names = new Map(query.data?.map((item) => [item.id, localizedName(item)]) ?? []);
  return { ...query, names, label: (id: number) => names.get(id) ?? (query.isFetching ? tr("ui:referenceLabels.loading") : tr("ui:referenceLabels.unavailable", { type: type.replaceAll("-", " "), id })) };
}
