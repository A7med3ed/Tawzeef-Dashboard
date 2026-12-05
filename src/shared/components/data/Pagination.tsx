import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect } from "react";
import type { Pagination as PaginationData } from "@/shared/services/generated/types.gen";

export function Pagination({
  value,
  onChange,
  currentPage: requestedPage,
  busy = false,
}: {
  value?: PaginationData;
  onChange: (page: number) => void;
  busy?: boolean;
  currentPage?: number;
}) {
  const currentPage = value?.current_page;
  const lastPage = value?.last_page;
  useEffect(() => {
    if (!busy && currentPage && lastPage && currentPage > lastPage) onChange(lastPage);
  }, [busy, currentPage, lastPage, onChange]);
  if (!value || value.last_page <= 1) return null;
  const page = requestedPage ?? value.current_page;
  return (
    <nav className="pagination" aria-label="Pagination" aria-busy={busy}>
      <button
        className="button button--secondary button--icon"
        disabled={busy || page <= 1}
        onClick={() => onChange(page - 1)}
        type="button"
        aria-label="Previous page"
      >
        <ChevronLeft size={18} />
      </button>
      <span>
        Page <strong>{page}</strong> of {value.last_page} · {value.total} records
      </span>
      <button
        className="button button--secondary button--icon"
        disabled={busy || page >= value.last_page}
        onClick={() => onChange(page + 1)}
        type="button"
        aria-label="Next page"
      >
        <ChevronRight size={18} />
      </button>
    </nav>
  );
}
