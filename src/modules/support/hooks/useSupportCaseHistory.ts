import { useQuery } from "@tanstack/react-query";
import { supportApi, type SupportHistorySection } from "../api/supportApi";

export function useSupportCaseHistory<Section extends SupportHistorySection>(
  id: string,
  section: Section,
  page: number,
  setPage: (value: number) => void,
) {
  const query = useQuery({
    queryKey: ["admin-support-history", id, section, page],
    queryFn: ({ signal }) => supportApi.history(id, section, page, signal),
    enabled: Boolean(id) && page > 1,
    placeholderData: (data, previous) =>
      previous?.queryKey[1] === id && previous.queryKey[2] === section
        ? data
        : undefined,
    refetchInterval: (current) =>
      section === "attachments" &&
      current.state.data?.items.some(
        (entry) => "status" in entry && entry.status === "pending",
      )
        ? 5000
        : false,
    refetchIntervalInBackground: false,
  });
  const lastPage = query.data?.pagination?.last_page;
  if (lastPage && !query.isPlaceholderData && page > lastPage)
    setPage(lastPage);
  return {
    data: page > 1 ? query.data : undefined,
    error: page > 1 ? query.error : null,
    refetch: query.refetch,
    busy:
      page > 1 && query.isFetching && (!query.data || query.isPlaceholderData),
  };
}
