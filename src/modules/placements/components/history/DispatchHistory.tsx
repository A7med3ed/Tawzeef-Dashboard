import { MailCheck } from "lucide-react";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";
import { Pagination } from "@/shared/components/data/Pagination";
import { formatDate } from "@/shared/utils/dates/formatDate";
import type { DispatchPage } from "@/modules/placements/services/placementsApi";

export function DispatchHistory({ page, busy, onPage }: { page: DispatchPage; busy: boolean; onPage: (page: number) => void }) {
  useT("placements");
  return (
    <article className="panel">
      <div className="panel__header"><div><p className="eyebrow">{tr("placements:history.eyebrow")}</p><h2>{tr("placements:history.title")}</h2><p>{tr("placements:history.description")}</p></div></div>
      {page.items.length ? (
        <ul className="mt-3 grid gap-2">
          {page.items.map((item) => (
            <li key={item.id} className="flex items-start gap-3 rounded-xl border border-line p-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-success/10 text-success"><MailCheck size={17} aria-hidden="true" /></span>
              <span className="min-w-0 flex-1 text-xs">
                <strong className="block text-sm">{item.office.name}</strong>
                <span className="block text-ink-muted" dir="ltr">{item.recipient_email}</span>
                <span className="block text-ink-muted">{tr("placements:history.summary", { count: item.application_count, date: formatDate(item.sent_at, true), by: item.sent_by ?? "—" })}</span>
                {item.applications.length ? <span className="block text-ink">{item.applications.map((application) => application.name).join(", ")}</span> : null}
                {item.note ? <span className="mt-1 block italic text-ink-muted">{item.note}</span> : null}
              </span>
            </li>
          ))}
        </ul>
      ) : <p className="mt-3 text-xs text-ink-muted">{tr("placements:history.empty")}</p>}
      <Pagination value={page.pagination} busy={busy} onChange={onPage} />
    </article>
  );
}
