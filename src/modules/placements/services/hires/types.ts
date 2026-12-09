import type {
  Pagination,
  PlacementAnalytics,
  PlacementDispatch,
  PlacementHire,
  PlacementOffice,
  PlacementOfficeInput,
} from "@/shared/services/generated/types.gen";

export type { PlacementAnalytics, PlacementDispatch, PlacementHire, PlacementOffice, PlacementOfficeInput };

export type HireFilters = {
  search: string;
  shared: "" | "yes" | "no";
  from: string;
  to: string;
  page: number;
};

export type HirePage = { items: PlacementHire[]; pagination: Pagination };
export type DispatchPage = { items: PlacementDispatch[]; pagination: Pagination };
export type SendInput = { office_id: string; application_ids: string[]; note?: string | null; confirmed: true };
