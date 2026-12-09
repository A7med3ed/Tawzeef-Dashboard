import { apiClient, apiEnvelope } from "@/shared/services/client";
import type { Pagination } from "@/shared/services/generated/types.gen";
import type { DispatchPage, HireFilters, HirePage, PlacementAnalytics, PlacementDispatch, PlacementHire, SendInput } from "./types";

function query(values: Record<string, string | number | undefined>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) if (value !== undefined && value !== "") params.set(key, String(value));
  const text = params.toString();
  return text ? `?${text}` : "";
}

export const placementHiresApi = {
  hires: async (filters: HireFilters, signal?: AbortSignal): Promise<HirePage> => {
    const envelope = await apiEnvelope<{ items: PlacementHire[] }>(`/admin/placements/hires${query({ ...filters, per_page: 20 })}`, { signal });
    return { items: envelope.data.items, pagination: envelope.meta?.pagination as Pagination };
  },
  analytics: async (range: { from: string; to: string }, signal?: AbortSignal) =>
    (await apiClient<{ analytics: PlacementAnalytics }>(`/admin/placements/analytics${query(range)}`, { signal })).analytics,
  dispatches: async (page: number, signal?: AbortSignal): Promise<DispatchPage> => {
    const envelope = await apiEnvelope<{ items: PlacementDispatch[] }>(`/admin/placements/dispatches${query({ page, per_page: 10 })}`, { signal });
    return { items: envelope.data.items, pagination: envelope.meta?.pagination as Pagination };
  },
  send: async (input: SendInput) =>
    (await apiClient<{ dispatch: { id: string; application_count: number; recipient_email: string } }>("/admin/placements/dispatches", {
      method: "POST",
      body: JSON.stringify(input),
    })).dispatch,
};
