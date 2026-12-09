import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect } from "react";
import type { Pagination as PaginationData } from "@/shared/services/generated/types.gen";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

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
  useT();
  const currentPage = value?.current_page;
  const lastPage = value?.last_page;
  useEffect(() => {
    if (!busy && currentPage && lastPage && currentPage > lastPage) onChange(lastPage);
  }, [busy, currentPage, lastPage, onChange]);
  if (!value || value.last_page <= 1) return null;
  const page = requestedPage ?? value.current_page;
  return (
    <nav className="pagination" aria-label={tr("ui:pagination.pagination")} aria-busy={busy}>
      <button
        className="button button--secondary button--icon"
        disabled={busy || page <= 1}
        onClick={() => onChange(page - 1)}
        type="button"
        aria-label={tr("ui:pagination.previousPage")}
      >
        <ChevronLeft size={18} />
      </button>
      <span>
        {tr("ui:pagination.summary", { page, lastPage: value.last_page, total: value.total })}
      </span>
      <button
        className="button button--secondary button--icon"
        disabled={busy || page >= value.last_page}
        onClick={() => onChange(page + 1)}
        type="button"
        aria-label={tr("ui:pagination.nextPage")}
      >
        <ChevronRight size={18} />
      </button>
    </nav>
  );
}
