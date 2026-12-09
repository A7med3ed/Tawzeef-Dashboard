import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { EmptyState } from "@/shared/components/feedback/AsyncState";
import { Pagination } from "@/shared/components/data/Pagination";
import type { Pagination as PaginationData } from "@/shared/services/generated/types.gen";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

export type AdminDataColumn<T> = {
  key: string;
  label: string;
  render: (item: T) => ReactNode;
  className?: string;
};

export function AdminDataTable<T>({
  items,
  columns,
  rowKey,
  pagination,
  paginationBusy,
  onPageChange,
  emptyTitle = tr("ui:adminDataTable.noRecordsFound"),
  emptyMessage = tr("ui:adminDataTable.noRecordsToShow"),
  emptyIcon,
  label,
  className = "",
}: {
  items: T[];
  columns: AdminDataColumn<T>[];
  rowKey: (item: T) => string | number;
  pagination?: PaginationData;
  paginationBusy?: boolean;
  onPageChange?: (page: number) => void;
  emptyTitle?: string;
  emptyMessage?: string;
  emptyIcon: LucideIcon;
  label?: string;
  className?: string;
}) {
  useT();
  return (
    <section className={`table-panel admin-data-table-panel ${className}`.trim()} aria-label={label}>
      {items.length ? (
        <div className="table-scroll">
          <table className="admin-data-table">
            <thead><tr>{columns.map((column) => <th className={column.className} key={column.key}>{column.label}</th>)}</tr></thead>
            <tbody>{items.map((item) => <tr key={rowKey(item)}>{columns.map((column) => <td className={column.className} key={column.key}>{column.render(item)}</td>)}</tr>)}</tbody>
          </table>
        </div>
      ) : <EmptyState icon={emptyIcon} title={emptyTitle} message={emptyMessage} />}
      {onPageChange ? <Pagination value={pagination} busy={paginationBusy} onChange={onPageChange} /> : null}
    </section>
  );
}
