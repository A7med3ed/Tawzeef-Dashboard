import * as yup from "yup";
import { useAdminForm, AdminFormErrors, RequiredMark } from "@/shared/forms/adminForms";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, BriefcaseBusiness, Building2, CalendarDays, CreditCard, GraduationCap, Hourglass, ReceiptText, Send, ShieldAlert, UserRoundX, Users, X, UsersRound, ChartNoAxesCombined, ShieldQuestion } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { adminPaths } from "@/app/router/paths";
import { dashboardApi } from "@/modules/dashboard/api/dashboardApi";
import { dailyTrendPoints, type TrendPoint } from "@/modules/dashboard/lib/dailyTrendPoints";
import { AdminPageHeader } from "@/shared/components/AdminPageHeader";
import { ErrorState, SectionLoadingState, EmptyState } from "@/shared/components/AsyncState";
import { DateInput } from "@/shared/components/DateInput";
import { humanize } from "@/shared/lib/format";
import { useAdminSession } from "@/modules/auth/context/sessionContext";

type DateRange = { from: string; to: string };

function isoDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function latestRange(days: number): DateRange {
  const toDate = new Date();
  const fromDate = new Date();
  fromDate.setDate(fromDate.getDate() - (days - 1));
  return { from: isoDate(fromDate), to: isoDate(toDate) };
}

function shortDate(value: string, withYear = false) {
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", ...(withYear ? { year: "numeric" } : {}) }).format(new Date(`${value}T12:00:00`));
}

function rangeLabel(range: DateRange) {
  const sameYear = range.from.slice(0, 4) === range.to.slice(0, 4);
  return sameYear ? `${shortDate(range.from)} – ${shortDate(range.to, true)}` : `${shortDate(range.from, true)} – ${shortDate(range.to, true)}`;
}

const formatCount = (count: number) => count.toLocaleString("en-US");

export function DashboardPage() {
  const { can } = useAdminSession();
  const [range, setRange] = useState<DateRange>(() => latestRange(30));
  const [draftRange, setDraftRange] = useState<DateRange>(range);
  const [rangeOpen, setRangeOpen] = useState(false);
  const overview = useQuery({
    queryKey: ["dashboard", "overview", range.from, range.to],
    queryFn: ({ signal }) => dashboardApi.overview(range.from, range.to, signal),
  });
  const trends = useQuery({
    queryKey: ["dashboard", "trends", range.from, range.to],
    queryFn: ({ signal }) => dashboardApi.trends(range.from, range.to, signal),
  });
  const attention = useQuery({ queryKey: ["dashboard", "attention"], queryFn: ({ signal }) => dashboardApi.attention(signal) });

  const report = overview.data?.report;
  const trend = trends.data?.report;
  const queues = attention.data?.counts;
  const selectedRange = rangeLabel(range);
  const openRange = () => { setDraftRange(range); setRangeOpen(true); };
  const updating = overview.isFetching || trends.isFetching;
  const accountTypes = Object.entries(report?.accounts.by_type ?? {});
  const reviewQueues = queues ? [
    { label: "Organization verification", helper: "Companies waiting for identity review", count: queues.pending_organizations, icon: ShieldQuestion, tone: "brand", to: `${adminPaths.organizations}?verification_status=pending` },
    { label: "Restricted accounts", helper: "Suspended and blocked accounts", count: queues.restricted_accounts, icon: UserRoundX, tone: "danger", to: `${adminPaths.users}?status=restricted` },
    { label: "Ownership transfers", helper: "Open control-change requests", count: queues.pending_ownership_transfers, icon: Hourglass, tone: "warning", to: adminPaths.ownershipTransfers },
    { label: "Past-due billing records", helper: "Provider payment issues; current access falls back to free Starter", count: queues.past_due_subscriptions, icon: ReceiptText, tone: "warning", to: `${adminPaths.billing}?view=subscriptions&status=past_due` },
    { label: "Failed card payments", helper: "Payments that need follow-up", count: queues.failed_payments, icon: CreditCard, tone: "danger", to: `${adminPaths.billing}?view=payments&status=failed` },
    { label: "Pending deletion requests", helper: "Privacy requests awaiting action", count: queues.pending_deletions, icon: ShieldAlert, tone: "brand", to: `${adminPaths.privacy}?view=deletion-requests&status=pending` },
  ] : [];
  const reviewTotal = reviewQueues.reduce((total, item) => total + item.count, 0);

  return <>
    <AdminPageHeader
      eyebrow="Operations overview"
      title="Dashboard"
      description={`Activity from ${selectedRange}.${updating ? " Updating analytics…" : ""}`}
      actions={<button className="button button--secondary" onClick={openRange} type="button"><CalendarDays size={17} /> Change date range</button>}
    />
    {overview.error ? <ErrorState message={overview.error.message} onRetry={() => { void overview.refetch(); }} /> : null}
    {!report ? (overview.error ? null : <SectionLoadingState label="Loading dashboard metrics..." />) : <section className="metric-grid" aria-label={`Analytics for ${selectedRange}`}>
      <Metric icon={Users} label="New accounts" value={report.accounts.total} detail={`${report.accounts.by_status.active ?? 0} active`} range={selectedRange} onClick={openRange} />
      <Metric icon={Building2} label="Organizations" value={report.organizations.total} detail={`${report.organizations.by_verification.pending ?? 0} awaiting review`} range={selectedRange} onClick={openRange} />
      <Metric icon={BriefcaseBusiness} label="New jobs" value={report.jobs.total} detail={`${report.jobs.by_status.published ?? 0} published`} range={selectedRange} onClick={openRange} />
      <Metric icon={Send} label="Applications" value={report.applications.total} detail={`${report.applications.by_status.submitted ?? 0} submitted`} range={selectedRange} onClick={openRange} />
      <Metric icon={GraduationCap} label="Enrollments" value={report.courses.enrollments} detail={`${report.courses.created} courses created`} range={selectedRange} onClick={openRange} />
    </section>}
    <section className="dashboard-grid">
      <article className="panel panel--wide analytics-panel">
        <div className="panel__header analytics-panel__header"><div><p className="eyebrow">{selectedRange}</p><h2>Application activity</h2><p>Daily application volume across the selected reporting window.</p></div><span className="panel__legend"><i /> Applications</span></div>
        {trends.error ? <ErrorState message={trends.error.message} onRetry={() => { void trends.refetch(); }} /> : null}
        {!trend ? (trends.error ? null : <SectionLoadingState label="Loading application activity..." />) : <AnalyticsChart ariaLabel="Application activity by date" color="#1d5ecc" empty="No application activity in this range." points={dailyTrendPoints(trend.applications, range.from, range.to)} />}
      </article>
      <article className="panel accounts-panel">
        {!report ? (overview.error ? <ErrorState message="Account metrics are unavailable." onRetry={() => { void overview.refetch(); }} /> : <SectionLoadingState label="Loading account metrics..." />) : <>
        <div className="panel__header"><div><p className="eyebrow">Account health</p><h2>New accounts</h2><p>{formatCount(report.accounts.total)} registrations in this range</p></div><span className="panel-value">{formatCount(report.accounts.total)}</span></div>
        {!trend ? (trends.error ? <ErrorState message="Account activity is unavailable." onRetry={() => { void trends.refetch(); }} /> : <SectionLoadingState label="Loading account activity..." />) : <AnalyticsChart ariaLabel="New accounts by date" color="#0f9f8f" compact variant="bar" empty="No new accounts in this range." points={dailyTrendPoints(trend.accounts, range.from, range.to)} />}
        <div className="account-breakdown" aria-label="New accounts by type">
          {accountTypes.length ? (accountTypes.map(([label, value], index) => {
            const percentage = report.accounts.total ? Math.round((value / report.accounts.total) * 100) : 0;
            return <Link key={label} to={`${adminPaths.users}?role=${encodeURIComponent(label)}`}><span className={`account-breakdown__dot account-breakdown__dot--${index % 3}`} /><span><strong>{humanize(label)}</strong><small>{percentage}% of new accounts · view accounts</small></span><b>{formatCount(value)}</b><ArrowRight size={16} /></Link>;
          })) : <EmptyState icon={UsersRound} size="compact" message="No account registrations in this range." />}
        </div>
        </>}
      </article>
      <article className="panel review-panel">
        {attention.error ? <ErrorState message={attention.error.message} onRetry={() => { void attention.refetch(); }} /> : null}
        {!queues ? (attention.error ? null : <SectionLoadingState label="Loading review queues..." />) : <>
        <div className="panel__header"><div><p className="eyebrow">Needs attention</p><h2>Review queues</h2><p>Prioritized operational work across the platform.</p></div><span className="review-total"><strong>{reviewTotal}</strong><small>open</small></span></div>
        <div className="review-list">
          {reviewQueues.map((item) => {
            const Icon = item.icon;
            const permission = item.to.startsWith(adminPaths.users) ? "users.view" : item.to.startsWith(adminPaths.ownershipTransfers) ? "organizations.transfer" : item.to.startsWith(adminPaths.organizations) ? "organizations.view" : item.to.startsWith(adminPaths.billing) ? "billing.view" : "privacy.view";
            const content = <>
              <span className="review-item__icon"><Icon size={18} /></span>
              <span className="review-item__copy"><strong>{item.label}</strong><small>{item.helper}</small></span>
              <span className="review-item__count">{item.count}</span>
              <ArrowRight className="review-item__arrow" size={17} />
            </>;
            return can(permission) ? <Link className={`review-item review-item--${item.tone}`} key={item.label} to={item.to}>{content}</Link> : <div className={`review-item review-item--${item.tone}`} key={item.label} aria-disabled="true" title="Your account does not have access to this queue.">{content}</div>;
          })}
        </div>
        </>}
      </article>
    </section>
    {rangeOpen ? <RangeDialog draft={draftRange} onChange={setDraftRange} onClose={() => setRangeOpen(false)} onApply={() => { setRange(draftRange); setRangeOpen(false); }} /> : null}
  </>;
}

function Metric({ icon: Icon, label, value, detail, range, onClick }: { icon: typeof Users; label: string; value: number; detail: string; range: string; onClick: () => void }) {
  return <button aria-label={`${label}: ${formatCount(value)}. ${range}. Change reporting range.`} className="metric-card" onClick={onClick} type="button">
    <span className="metric-card__top"><span className="metric-card__icon"><Icon size={21} /></span><CalendarDays className="metric-card__calendar" size={16} /></span>
    <span className="metric-card__body"><span className="metric-card__label">{label}</span><strong>{formatCount(value)}</strong><small>{detail}</small></span>
    <span className="metric-card__range">{range}</span>
  </button>;
}

function AnalyticsChart({ points, color, ariaLabel, empty, compact = false, variant = "line" }: { points: TrendPoint[]; color: string; ariaLabel: string; empty: string; compact?: boolean; variant?: "line" | "bar" }) {
  const gradientId = useId().replaceAll(":", "");
  if (!points.length) return <EmptyState icon={variant === "bar" ? UsersRound : ChartNoAxesCombined} size="compact" message={empty} className="analytics-chart-empty" />;
  const width = compact ? 720 : 1000;
  const height = compact ? 300 : 320;
  const padding = { top: 22, right: 22, bottom: 48, left: 58 };
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;
  const rawMax = Math.max(...points.map((point) => point.count), 1);
  const targetStep = rawMax / 4;
  const magnitude = 10 ** Math.floor(Math.log10(targetStep));
  const normalizedStep = targetStep / magnitude;
  const step = Math.max(1, Math.ceil((normalizedStep <= 1 ? 1 : normalizedStep <= 2 ? 2 : normalizedStep <= 5 ? 5 : 10) * magnitude));
  const max = Math.max(step, Math.ceil(rawMax / step) * step);
  const bars = variant === "bar" || points.length === 1;
  const slotWidth = plotWidth / points.length;
  const barWidth = Math.min(48, slotWidth * .65);
  const x = (index: number) => padding.left + (bars ? (index + .5) * slotWidth : (index / (points.length - 1)) * plotWidth);
  const y = (count: number) => padding.top + plotHeight - (count / max) * plotHeight;
  const line = points.map((point, index) => `${index ? "L" : "M"}${x(index).toFixed(2)},${y(point.count).toFixed(2)}`).join(" ");
  const area = `${line} L${x(points.length - 1)},${padding.top + plotHeight} L${x(0)},${padding.top + plotHeight} Z`;
  const xTickCount = Math.min(compact ? 4 : 6, points.length);
  const xTicks = Array.from(new Set(Array.from({ length: xTickCount }, (_, index) => Math.round((index / Math.max(xTickCount - 1, 1)) * (points.length - 1)))));
  const tickCount = Math.round(max / step);
  const yTicks = Array.from({ length: tickCount + 1 }, (_, index) => ({ y: padding.top + (index / tickCount) * plotHeight, value: max - index * step }));

  return <div className={`analytics-chart ${compact ? "analytics-chart--compact" : ""}`}>
    <svg aria-label={ariaLabel} role="img" viewBox={`0 0 ${width} ${height}`}>
      <defs><linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={color} stopOpacity=".3" /><stop offset="1" stopColor={color} stopOpacity=".025" /></linearGradient></defs>
      {yTicks.map((tick) => <g key={tick.y}><line className="analytics-chart__grid" x1={padding.left} x2={width - padding.right} y1={tick.y} y2={tick.y} /><text className="analytics-chart__axis-label" textAnchor="end" x={padding.left - 13} y={tick.y + 4}>{tick.value}</text></g>)}
      {bars ? points.map((point, index) => <rect className="analytics-chart__bar" key={point.period} x={x(index) - barWidth / 2} y={y(point.count)} width={barWidth} height={Math.max(0, padding.top + plotHeight - y(point.count))} rx={Math.min(4, barWidth / 3)} fill={color}><title>{shortDate(point.period, true)}: {formatCount(point.count)}</title></rect>) : <>
        <path d={area} fill={`url(#${gradientId})`} />
        <path className="analytics-chart__line" d={line} stroke={color} />
        {points.map((point, index) => <circle className="analytics-chart__point" cx={x(index)} cy={y(point.count)} fill={color} key={`${point.period}-${index}`} r={points.length > 45 ? 2.2 : 3.5}><title>{shortDate(point.period, true)}: {formatCount(point.count)}</title></circle>)}
      </>}
      {xTicks.map((index) => { const point = points[index]; return point ? <text className="analytics-chart__axis-label analytics-chart__axis-label--x" key={point.period} textAnchor={index === 0 ? "start" : index === points.length - 1 ? "end" : "middle"} x={x(index)} y={height - 14}>{shortDate(point.period)}</text> : null; })}
    </svg>
    <p className="analytics-chart__hint">Swipe the chart to see all dates</p>
  </div>;
}

function RangeDialog({ draft, onChange, onApply, onClose }: { draft: DateRange; onChange: (range: DateRange) => void; onApply: () => void; onClose: () => void }) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const today = isoDate(new Date());
  const invalid = !draft.from || !draft.to || draft.from > draft.to || draft.to > today;
  const presets = [{ label: "Latest 7 days", days: 7 }, { label: "Latest 30 days", days: 30 }, { label: "Latest 90 days", days: 90 }];
  useEffect(() => { onCloseRef.current = onClose; }, [onClose]);
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    document.body.style.overflow = "hidden";
    dialogRef.current?.querySelector<HTMLElement>("button, input")?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") { onCloseRef.current(); return; }
      if (event.key !== "Tab") return;
      const focusable = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled])') ?? []);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && last && (document.activeElement === first || !dialogRef.current?.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && first && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => { document.body.style.overflow = previousOverflow; window.removeEventListener("keydown", onKeyDown); previousFocus?.focus(); };
  }, []);
  const form = useAdminForm({ initialValues: draft, enableReinitialize: true, validationSchema: yup.object({ from: yup.string().required("Start date is required."), to: yup.string().required("End date is required.") }).test("range", "Choose a valid reporting range ending no later than today.", (value) => value.from <= value.to && value.to <= today && Number.isFinite(Date.parse(value.from)) && Number.isFinite(Date.parse(value.to))), onSubmit: () => onApply() });

  return createPortal(<div className="range-dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <div aria-labelledby={titleId} aria-modal="true" className="range-dialog" ref={dialogRef} role="dialog">
      <header><div><p className="eyebrow">Dashboard analytics</p><h2 id={titleId}>Choose reporting range</h2><p>All metric cards and charts will use this date range.</p></div><button aria-label="Close date range" className="selection-modal__close" onClick={onClose} type="button"><X size={20} /></button></header>
      <form noValidate onSubmit={form.handleSubmit}>
        <div className="range-presets">{presets.map((preset) => { const candidate = latestRange(preset.days); const active = candidate.from === draft.from && candidate.to === draft.to; return <button className={active ? "range-preset range-preset--active" : "range-preset"} key={preset.days} onClick={() => onChange(candidate)} type="button">{preset.label}</button>; })}</div>
        <div className="range-fields"><label className="field"><span>From <RequiredMark /></span><DateInput placeholder="Start date" max={draft.to || today} onChange={(event) => onChange({ ...draft, from: event.target.value })} value={draft.from} /></label><label className="field"><span>To <RequiredMark /></span><DateInput placeholder="End date" max={today} min={draft.from} onChange={(event) => onChange({ ...draft, to: event.target.value })} value={draft.to} /></label></div>
        {invalid ? <ErrorState variant="inline" message={<>Choose a valid start date that is before the end date.</>}   /> : <p className="range-preview"><CalendarDays size={16} /> {rangeLabel(draft)}</p>}
        <AdminFormErrors form={form} />
        <footer><button className="button button--secondary" onClick={onClose} type="button">Cancel</button><button className="button button--primary" disabled={invalid} type="submit">Apply range</button></footer>
      </form>
    </div>
  </div>, document.body);
}
