import { apiClient } from "@/shared/services/client";
import type { PlacementOffice, PlacementOfficeInput } from "../hires/types";

export const placementOfficesApi = {
  offices: async (includeInactive: boolean, signal?: AbortSignal) =>
    (await apiClient<{ items: PlacementOffice[] }>(`/admin/placements/offices${includeInactive ? "?include_inactive=1" : ""}`, { signal })).items,
  createOffice: async (input: PlacementOfficeInput) =>
    (await apiClient<{ office: PlacementOffice }>("/admin/placements/offices", { method: "POST", body: JSON.stringify(input) })).office,
  updateOffice: async (id: string, input: PlacementOfficeInput) =>
    (await apiClient<{ office: PlacementOffice }>(`/admin/placements/offices/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify(input) })).office,
  deleteOffice: async (id: string) =>
    apiClient<{ deleted: boolean }>(`/admin/placements/offices/${encodeURIComponent(id)}`, { method: "DELETE" }),
};
