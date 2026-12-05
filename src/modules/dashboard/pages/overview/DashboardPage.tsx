import { useAdminSession } from "@/modules/auth/context/sessionContext";
import { dailyTrendPoints,type TrendPoint } from "@/modules/dashboard/utils/charts/dailyTrendPoints";
import { AdminPageHeader } from "@/shared/components/layout/AdminPageHeader";
import { EmptyState,ErrorState,SectionLoadingState } from "@/shared/components/feedback/AsyncState";
import {humanize} from "@/shared/utils/text/humanize";
import { adminPaths } from "@/shared/utils/navigation/adminPaths";
import { ArrowRight,BriefcaseBusiness,Building2,CalendarDays,ChartNoAxesCombined,CreditCard,GraduationCap,Hourglass,ReceiptText,Send,ShieldAlert,ShieldQuestion,UserRoundX,Users,UsersRound } from "lucide-react";
import { useId } from "react";
import { Link } from "react-router-dom";
import { RangeDialog } from "@/modules/dashboard/components/filters/DashboardRangeDialog";
import { useDashboardPage } from "../../hooks/useDashboardPage";
import { rangeLabel,shortDate } from "@/modules/dashboard/utils/dates/dateRange";

const formatCount = (count: number) => count.toLocaleString("en-US");

export function DashboardPage() {
  const { can } = useAdminSession();
  const {range, draftRange, setDraftRange, rangeOpen, setRangeOpen, overview, trends, attention, openRange, applyRange} = useDashboardPage();

  const report = overview.data?.report;
  const trend = trends.data?.report;
  const queues = attention.data?.counts;
  const selectedRange = rangeLabel(range);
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
    {rangeOpen ? <RangeDialog draft={draftRange} onChange={setDraftRange} onClose={() => setRangeOpen(false)} onApply={applyRange} /> : null}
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
