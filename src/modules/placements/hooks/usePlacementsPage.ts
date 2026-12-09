import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { placementsApi, type HireFilters, type PlacementHire, type PlacementOfficeInput, type SendInput } from "@/modules/placements/services/placementsApi";
import { useAdminSession } from "@/modules/auth/context/sessionContext";
import { backendPage } from "@/shared/utils/pagination/backendPage";

const isoDay = (date: Date) => date.toISOString().slice(0, 10);

export function defaultAnalyticsRange() {
  const to = new Date();
  const from = new Date(to);
  from.setDate(from.getDate() - 89);
  return { from: isoDay(from), to: isoDay(to) };
}

/** Owns the hires screen's requests, selection and office/email mutations. */
export function usePlacementsPage() {
  const client = useQueryClient();
  const { can } = useAdminSession();
  const canManage = can("placements.manage");
  const [params, setParams] = useSearchParams();
  const shared = params.get("shared");
  const filters: HireFilters = {
    search: params.get("search") ?? "",
    shared: shared === "yes" || shared === "no" ? shared : "",
    from: params.get("from") ?? "",
    to: params.get("to") ?? "",
    page: backendPage(params.get("page")),
  };
  const [range, setRange] = useState(defaultAnalyticsRange);
  const [dispatchPage, setDispatchPage] = useState(1);
  const [selected, setSelected] = useState<Map<string, PlacementHire>>(() => new Map());

  const hires = useQuery({
    queryKey: ["admin-placements", "hires", filters],
    queryFn: ({ signal }) => placementsApi.hires(filters, signal),
    placeholderData: keepPreviousData,
  });
  const analytics = useQuery({
    queryKey: ["admin-placements", "analytics", range],
    queryFn: ({ signal }) => placementsApi.analytics(range, signal),
  });
  const offices = useQuery({
    queryKey: ["admin-placements", "offices", canManage],
    queryFn: ({ signal }) => placementsApi.offices(canManage, signal),
  });
  const dispatches = useQuery({
    queryKey: ["admin-placements", "dispatches", dispatchPage],
    queryFn: ({ signal }) => placementsApi.dispatches(dispatchPage, signal),
    placeholderData: keepPreviousData,
  });
  const refresh = () => client.invalidateQueries({ queryKey: ["admin-placements"] });

  const saveOffice = useMutation({
    mutationFn: ({ id, input }: { id?: string; input: PlacementOfficeInput }) =>
      id ? placementsApi.updateOffice(id, input) : placementsApi.createOffice(input),
    onSuccess: refresh,
  });
  const deleteOffice = useMutation({ mutationFn: (id: string) => placementsApi.deleteOffice(id), onSuccess: refresh });
  const send = useMutation({
    mutationFn: (input: SendInput) => placementsApi.send(input),
    onSuccess: async () => {
      setSelected(new Map());
      await refresh();
    },
  });

  const applyFilters = (next: HireFilters) => {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(next)) {
      if (value !== "" && !(key === "page" && value === 1)) search.set(key, String(value));
    }
    setParams(search, { replace: true });
  };
  const toggle = (hire: PlacementHire) => setSelected((current) => {
    const next = new Map(current);
    if (next.has(hire.application_id)) next.delete(hire.application_id);
    else if (next.size < 50) next.set(hire.application_id, hire);
    return next;
  });
  const togglePage = (items: PlacementHire[], checked: boolean) => setSelected((current) => {
    const next = new Map(current);
    for (const hire of items) {
      if (!checked) next.delete(hire.application_id);
      else if (next.size < 50) next.set(hire.application_id, hire);
    }
    return next;
  });

  return {
    canManage, filters, applyFilters, range, setRange, hires, analytics, offices, dispatches, dispatchPage, setDispatchPage,
    selected, toggle, togglePage, clearSelection: () => setSelected(new Map()), saveOffice, deleteOffice, send,
  };
}
