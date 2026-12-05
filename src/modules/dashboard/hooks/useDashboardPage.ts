import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { dashboardApi } from "../services/dashboardApi";
import { dashboardQueryKeys } from "../services/queryKeys";
import { latestRange, type DateRange } from "@/modules/dashboard/utils/dates/dateRange";

export function useDashboardPage() {
  const [range, setRange] = useState<DateRange>(() => latestRange(30));
  const [draftRange, setDraftRange] = useState<DateRange>(range);
  const [rangeOpen, setRangeOpen] = useState(false);
  const overview = useQuery({
    queryKey: dashboardQueryKeys.overview(range.from, range.to),
    queryFn: ({ signal }) =>
      dashboardApi.overview(range.from, range.to, signal),
  });
  const trends = useQuery({
    queryKey: dashboardQueryKeys.trends(range.from, range.to),
    queryFn: ({ signal }) => dashboardApi.trends(range.from, range.to, signal),
  });
  const attention = useQuery({
    queryKey: dashboardQueryKeys.attention(),
    queryFn: ({ signal }) => dashboardApi.attention(signal),
  });
  const openRange = () => {
    setDraftRange(range);
    setRangeOpen(true);
  };
  const applyRange = () => {
    setRange(draftRange);
    setRangeOpen(false);
  };
  return {
    range,
    draftRange,
    setDraftRange,
    rangeOpen,
    setRangeOpen,
    overview,
    trends,
    attention,
    openRange,
    applyRange,
  };
}
