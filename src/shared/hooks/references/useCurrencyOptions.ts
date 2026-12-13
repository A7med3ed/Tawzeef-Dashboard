import { useQuery } from "@tanstack/react-query";
import { apiEnvelope } from "@/shared/services/client";
import type { ReferenceItem } from "@/shared/services/generated/types.gen";
import { localizedName } from "@/shared/utils/text/localizedName";

export type CurrencyOption = { code: string; label: string };

/** Every active currency (public reference data), loaded page by page and cached; used by price editors. */
export async function loadCurrencyOptions(signal?: AbortSignal): Promise<CurrencyOption[]> {
  const options: CurrencyOption[] = [];
  for (let page = 1; page <= 10; page += 1) {
    const response = await apiEnvelope<{ items: ReferenceItem[] }>(`/references/currencies?${new URLSearchParams({ per_page: "100", page: String(page) })}`, { signal });
    for (const item of response.data.items) {
      if (item.code) options.push({ code: item.code.toUpperCase(), label: `${item.code.toUpperCase()} · ${localizedName(item)}` });
    }
    const lastPage = response.meta?.pagination?.last_page ?? 1;
    if (page >= lastPage) break;
  }
  return options.sort((a, b) => a.code.localeCompare(b.code));
}

export function useCurrencyOptions() {
  return useQuery({ queryKey: ["currency-options"], queryFn: ({ signal }) => loadCurrencyOptions(signal), staleTime: 30 * 60_000 });
}
