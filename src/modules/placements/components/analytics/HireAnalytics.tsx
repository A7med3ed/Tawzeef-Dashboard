import { BadgeCheck, Building2, Clock3, MailCheck, Send, type LucideIcon } from "lucide-react";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";
import { formatNumber } from "@/i18n/format";
import { getLocale } from "@/i18n";
import { DateInput } from "@/shared/components/forms/DateInput";
import { humanize } from "@/shared/utils/text/humanize";
import type { PlacementAnalytics } from "@/modules/placements/services/placementsApi";

type Breakdown = PlacementAnalytics["by_company"];

function Metric({ icon: Icon, label, value, detail }: { icon: LucideIcon; label: string; value: string; detail: string }) {
  return (
    <div className="metric-card">
      <span className="metric-card__icon"><Icon size={21} /></span>
      <span className="metric-card__body"><span className="metric-card__label">{label}</span><strong>{value}</strong><small>{detail}</small></span>
    </div>
  );
}

function Bars({ title, items, gender = false }: { title: string; items: Breakdown; gender?: boolean }) {
  const max = Math.max(1, ...items.map((item) => item.count));
  const label = (item: Breakdown[number]) => {
    if (gender) return item.key ? humanize(item.key) : tr("placements:analytics.notSpecified");
    const text = getLocale() === "ar" ? item.label_ar : item.label_en;
    return text || tr("placements:analytics.notSpecified");
  };
  return (
    <article className="panel">
      <div className="panel__header"><div><h2>{title}</h2></div></div>
      {items.length ? (
        <ul className="mt-3 grid gap-2.5">
          {items.map((item) => (
            <li key={`${item.key}-${item.label_en}`} className="grid gap-1">
              <span className="flex items-center justify-between gap-3 text-xs"><span className="min-w-0 truncate font-semibold text-ink" dir="auto">{label(item)}</span><span className="shrink-0 tabular-nums text-ink-muted">{formatNumber(item.count)}</span></span>
              <span className="h-2 overflow-hidden rounded-full bg-brand-soft"><span className="block h-full rounded-full bg-brand" style={{ width: `${Math.round((item.count / max) * 100)}%` }} /></span>
            </li>
          ))}
        </ul>
      ) : <p className="mt-3 text-xs text-ink-muted">{tr("placements:analytics.noDataInRange")}</p>}
    </article>
  );
}

export function HireAnalytics({ data, range, onRangeChange }: { data: PlacementAnalytics; range: { from: string; to: string }; onRangeChange: (range: { from: string; to: string }) => void }) {
  useT("placements");
  const max = Math.max(1, ...data.monthly.map((month) => month.count));
  const monthLabel = (month: string) => new Intl.DateTimeFormat(getLocale() === "ar" ? "ar" : "en", { month: "short" }).format(new Date(`${month}-01T00:00:00`));
  const today = new Date().toISOString().slice(0, 10);
  return (
    <section aria-label={tr("placements:analytics.title")} className="grid gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-xs font-semibold text-ink-muted">{tr("placements:analytics.from")}<DateInput aria-label={tr("placements:analytics.from")} max={range.to} value={range.from} onChange={(event) => event.target.value && onRangeChange({ ...range, from: event.target.value })} /></label>
        <label className="grid gap-1 text-xs font-semibold text-ink-muted">{tr("placements:analytics.to")}<DateInput aria-label={tr("placements:analytics.to")} min={range.from} max={today} value={range.to} onChange={(event) => event.target.value && onRangeChange({ ...range, to: event.target.value })} /></label>
      </div>
      <div className="metric-grid">
        <Metric icon={BadgeCheck} label={tr("placements:analytics.hiresInRange")} value={formatNumber(data.totals.hires_in_range)} detail={tr("placements:analytics.betweenDates", { from: data.range.from, to: data.range.to })} />
        <Metric icon={Building2} label={tr("placements:analytics.hiresAllTime")} value={formatNumber(data.totals.hires_all_time)} detail={tr("placements:analytics.allHiredApplications")} />
        <Metric icon={Send} label={tr("placements:analytics.sharedInRange")} value={formatNumber(data.totals.shared_in_range)} detail={tr("placements:analytics.sharedDetail")} />
        <Metric icon={MailCheck} label={tr("placements:analytics.waitingToShare")} value={formatNumber(data.totals.not_shared_all_time)} detail={tr("placements:analytics.waitingDetail", { emails: formatNumber(data.totals.emails_in_range) })} />
        <Metric icon={Clock3} label={tr("placements:analytics.averageDaysToHire")} value={data.totals.average_days_to_hire === null ? "—" : formatNumber(data.totals.average_days_to_hire)} detail={tr("placements:analytics.averageDetail")} />
      </div>
      <div className="dashboard-grid">
        <article className="panel panel--wide">
          <div className="panel__header"><div><p className="eyebrow">{tr("placements:analytics.trend")}</p><h2>{tr("placements:analytics.hiresByMonth")}</h2></div></div>
          <div className="mt-4 flex h-44 items-end gap-2" role="img" aria-label={tr("placements:analytics.hiresByMonth")}>
            {data.monthly.map((month) => (
              <div key={month.month} className="flex min-w-0 flex-1 flex-col items-center gap-1">
                <span className="text-[0.65rem] tabular-nums text-ink-muted">{month.count ? formatNumber(month.count) : ""}</span>
                <span className="w-full max-w-10 rounded-t-md bg-brand" style={{ height: `${Math.max(month.count ? 6 : 2, Math.round((month.count / max) * 128))}px`, opacity: month.count ? 1 : 0.25 }} title={`${month.month}: ${month.count}`} />
                <span className="text-[0.65rem] text-ink-muted">{monthLabel(month.month)}</span>
              </div>
            ))}
          </div>
        </article>
        <Bars title={tr("placements:analytics.byCompany")} items={data.by_company} />
        <Bars title={tr("placements:analytics.byJobTitle")} items={data.by_job_title} />
        <Bars title={tr("placements:analytics.byNationality")} items={data.by_nationality} />
        <Bars title={tr("placements:analytics.byJobCountry")} items={data.by_job_country} />
        <Bars title={tr("placements:analytics.byGender")} items={data.by_gender} gender />
        <Bars title={tr("placements:analytics.byOffice")} items={data.by_office} />
      </div>
    </section>
  );
}
