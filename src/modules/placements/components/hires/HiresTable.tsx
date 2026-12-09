import { useState, type FormEvent } from "react";
import { BadgeCheck, FilterX, Search, Send } from "lucide-react";
import { Link } from "react-router-dom";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";
import { AdminDataTable } from "@/shared/components/data/AdminDataTable";
import { DateInput } from "@/shared/components/forms/DateInput";
import { ResponsiveSelect } from "@/shared/components/forms/ResponsiveSelect";
import { StatusPill } from "@/shared/components/records/StatusPill";
import { formatDate } from "@/shared/utils/dates/formatDate";
import { humanize } from "@/shared/utils/text/humanize";
import { localizedName } from "@/shared/utils/text/localizedName";
import type { HireFilters, HirePage, PlacementHire } from "@/modules/placements/services/placementsApi";

function place(city: string | null, country: { name_en: string; name_ar: string } | null) {
  return [city, country ? localizedName(country) : null].filter(Boolean).join(", ") || "—";
}

export function HiresTable({
  page, busy, filters, onFilters, selected, onToggle, onTogglePage, canManage, onSend,
}: {
  page: HirePage;
  busy: boolean;
  filters: HireFilters;
  onFilters: (filters: HireFilters) => void;
  selected: Map<string, PlacementHire>;
  onToggle: (hire: PlacementHire) => void;
  onTogglePage: (items: PlacementHire[], checked: boolean) => void;
  canManage: boolean;
  onSend: () => void;
}) {
  useT("placements");
  const [draft, setDraft] = useState(filters);
  const today = new Date().toISOString().slice(0, 10);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onFilters({ ...draft, page: 1 });
  };
  const hasFilters = Boolean(filters.search || filters.shared || filters.from || filters.to);
  const allOnPage = page.items.length > 0 && page.items.every((hire) => selected.has(hire.application_id));
  return (
    <section className="grid gap-3" aria-label={tr("placements:hires.title")}>
      <div className="panel__header"><div><p className="eyebrow">{tr("placements:hires.eyebrow")}</p><h2>{tr("placements:hires.title")}</h2><p>{tr("placements:hires.description")}</p></div>
        {canManage ? <button className="button button--primary" type="button" disabled={!selected.size} onClick={onSend}><Send size={16} />{" "}{tr("placements:hires.sendSelected", { count: selected.size })}</button> : null}
      </div>
      <form className="application-filters" noValidate onSubmit={submit}>
        <div className="application-filters__grid">
          <label className="application-filters__search"><span>{tr("placements:hires.search")}</span><span className="search-input"><Search size={17} /><input placeholder={tr("placements:hires.searchPlaceholder")} value={draft.search} onChange={(event) => setDraft({ ...draft, search: event.target.value })} /></span></label>
          <label><span>{tr("placements:hires.sharedFilter")}</span><ResponsiveSelect mobileTitle={tr("placements:hires.sharedFilter")} value={draft.shared} onChange={(event) => setDraft({ ...draft, shared: event.target.value as HireFilters["shared"] })}><option value="">{tr("placements:hires.allHires")}</option><option value="no">{tr("placements:hires.notShared")}</option><option value="yes">{tr("placements:hires.shared")}</option></ResponsiveSelect></label>
          <label><span>{tr("placements:hires.hiredFrom")}</span><DateInput aria-label={tr("placements:hires.hiredFrom")} max={draft.to || today} value={draft.from} onChange={(event) => setDraft({ ...draft, from: event.target.value })} /></label>
          <label><span>{tr("placements:hires.hiredTo")}</span><DateInput aria-label={tr("placements:hires.hiredTo")} min={draft.from} max={today} value={draft.to} onChange={(event) => setDraft({ ...draft, to: event.target.value })} /></label>
          <div className="application-filters__actions"><button className="button button--primary application-filters__apply" type="submit"><Search size={17} />{" "}{tr("placements:hires.applyFilters")}</button></div>
          {hasFilters ? <button className="application-filters__clear" type="button" onClick={() => { const cleared: HireFilters = { search: "", shared: "", from: "", to: "", page: 1 }; setDraft(cleared); onFilters(cleared); }}><FilterX size={15} />{" "}{tr("placements:hires.clearFilters")}</button> : null}
        </div>
      </form>
      {selected.size ? <p className="text-xs text-ink-muted" role="status">{tr("placements:hires.selectedCount", { count: selected.size })}</p> : null}
      <div className="applications-table">
        <AdminDataTable
          emptyIcon={BadgeCheck}
          label={tr("placements:hires.title")}
          items={page.items}
          rowKey={(hire) => hire.application_id}
          pagination={page.pagination}
          paginationBusy={busy}
          onPageChange={(next) => onFilters({ ...filters, page: next })}
          emptyTitle={tr("placements:hires.emptyTitle")}
          emptyMessage={tr("placements:hires.emptyMessage")}
          columns={[
            ...(canManage ? [{
              key: "select",
              label: tr("placements:hires.select"),
              className: "w-10",
              render: (hire: PlacementHire) => <input type="checkbox" className="size-4 accent-brand" aria-label={tr("placements:hires.selectHire", { name: hire.candidate.name })} checked={selected.has(hire.application_id)} onChange={() => onToggle(hire)} />,
            }] : []),
            { key: "candidate", label: tr("placements:hires.candidate"), render: (hire) => <span className="application-job"><strong>{hire.candidate.name}</strong><small dir="ltr">{hire.candidate.email}</small><small dir="ltr">{hire.candidate.phone}</small></span> },
            { key: "profile", label: tr("placements:hires.profile"), render: (hire) => <span className="application-job"><span>{hire.candidate.nationality ? localizedName(hire.candidate.nationality) : "—"}</span><small>{[hire.candidate.age === null ? null : tr("placements:hires.age", { age: hire.candidate.age }), hire.candidate.gender ? humanize(hire.candidate.gender) : null].filter(Boolean).join(" · ") || "—"}</small></span> },
            { key: "job", label: tr("placements:hires.job"), render: (hire) => <span className="application-job"><Link to={`/admin/jobs/${hire.job.id}`}>{hire.job.title}</Link><small>{place(hire.job.city, hire.job.country)}</small></span> },
            { key: "company", label: tr("placements:hires.company"), render: (hire) => <span className="application-job"><Link to={`/admin/organizations/${hire.company.id}`}>{hire.company.name}</Link><small dir="ltr">{hire.company.email ?? hire.company.phone ?? ""}</small></span> },
            { key: "hired", label: tr("placements:hires.hiredOn"), render: (hire) => <span className="application-date"><strong>{formatDate(hire.hired_at)}</strong><small><Link to={`/admin/applications/${hire.application_id}`}>{tr("placements:hires.openApplication")}</Link></small></span> },
            { key: "shared", label: tr("placements:hires.sharedColumn"), render: (hire) => hire.last_shared ? <span className="application-job"><StatusPill value="sent" /><small>{tr("placements:hires.lastShared", { office: hire.last_shared.office_name, date: formatDate(hire.last_shared.sent_at), count: hire.shared_count })}</small></span> : <StatusPill value="not_shared" /> },
          ]}
        />
      </div>
      {canManage && page.items.length ? <label className="flex items-center gap-2 text-xs font-semibold text-ink-muted"><input type="checkbox" className="size-4 accent-brand" checked={allOnPage} onChange={(event) => onTogglePage(page.items, event.target.checked)} />{tr("placements:hires.selectPage")}</label> : null}
    </section>
  );
}
