import { formatNumber } from "@/i18n/format";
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
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

const formatCount = (count: number) => formatNumber(count);

export function DashboardPage() {
  useT();
  const { can } = useAdminSession();
  const {range, draftRange, setDraftRange, rangeOpen, setRangeOpen, overview, trends, attention, openRange, applyRange} = useDashboardPage();

  const report = overview.data?.report;
  const trend = trends.data?.report;
  const queues = attention.data?.counts;
  const selectedRange = rangeLabel(range);
  const updating = overview.isFetching || trends.isFetching;
  const accountTypes = Object.entries(report?.accounts.by_type ?? {});
  const reviewQueues = queues ? [
    { label: tr("dashboard:dashboardPage.organizationVerification"), helper: tr("dashboard:dashboardPage.companiesWaitingForIdentityReview"), count: queues.pending_organizations, icon: ShieldQuestion, tone: "brand", to: `${adminPaths.organizations}?verification_status=pending` },
    { label: tr("dashboard:dashboardPage.restrictedAccounts"), helper: tr("dashboard:dashboardPage.suspendedAndBlockedAccounts"), count: queues.restricted_accounts, icon: UserRoundX, tone: "danger", to: `${adminPaths.users}?status=restricted` },
    { label: tr("dashboard:dashboardPage.ownershipTransfers"), helper: tr("dashboard:dashboardPage.openControlChangeRequests"), count: queues.pending_ownership_transfers, icon: Hourglass, tone: "warning", to: adminPaths.ownershipTransfers },
    { label: tr("dashboard:dashboardPage.pastDueBillingRecords"), helper: tr("dashboard:dashboardPage.providerPaymentIssuesCurrentAccessFalls"), count: queues.past_due_subscriptions, icon: ReceiptText, tone: "warning", to: `${adminPaths.billing}?view=subscriptions&status=past_due` },
    { label: tr("dashboard:dashboardPage.failedCardPayments"), helper: tr("dashboard:dashboardPage.paymentsThatNeedFollowUp"), count: queues.failed_payments, icon: CreditCard, tone: "danger", to: `${adminPaths.billing}?view=payments&status=failed` },
    { label: tr("dashboard:dashboardPage.pendingDeletionRequests"), helper: tr("dashboard:dashboardPage.privacyRequestsAwaitingAction"), count: queues.pending_deletions, icon: ShieldAlert, tone: "brand", to: `${adminPaths.privacy}?view=deletion-requests&status=pending` },
  ] : [];
  const reviewTotal = reviewQueues.reduce((total, item) => total + item.count, 0);

  return <>
    <AdminPageHeader
      eyebrow={tr("dashboard:dashboardPage.operationsOverview")}
      title={tr("dashboard:dashboardPage.dashboard")}
      description={tr("dashboard:dashboardPage.activityFrom", { selectedRange: selectedRange, value: updating ? tr("dashboard:dashboardPage.updatingAnalytics") : "" })}
      actions={<button className="button button--secondary" onClick={openRange} type="button"><CalendarDays size={17} />{" "}{tr("dashboard:dashboardPage.changeDateRange")}</button>}
    />
    {overview.error ? <ErrorState message={overview.error.message} onRetry={() => { void overview.refetch(); }} /> : null}
    {!report ? (overview.error ? null : <SectionLoadingState layout="metrics" label={tr("dashboard:dashboardPage.loadingDashboardMetrics")} />) : <section className="metric-grid" aria-label={tr("dashboard:dashboardPage.analyticsFor", { selectedRange: selectedRange })}>
      <Metric icon={Users} label={tr("dashboard:dashboardPage.newAccounts")} value={report.accounts.total} detail={tr("dashboard:dashboardPage.active", { value: report.accounts.by_status.active ?? 0 })} range={selectedRange} onClick={openRange} />
      <Metric icon={Building2} label={tr("dashboard:dashboardPage.organizations")} value={report.organizations.total} detail={tr("dashboard:dashboardPage.awaitingReview", { value: report.organizations.by_verification.pending ?? 0 })} range={selectedRange} onClick={openRange} />
      <Metric icon={BriefcaseBusiness} label={tr("dashboard:dashboardPage.newJobs")} value={report.jobs.total} detail={tr("dashboard:dashboardPage.published", { value: report.jobs.by_status.published ?? 0 })} range={selectedRange} onClick={openRange} />
      <Metric icon={Send} label={tr("dashboard:dashboardPage.applications")} value={report.applications.total} detail={tr("dashboard:dashboardPage.submitted", { value: report.applications.by_status.submitted ?? 0 })} range={selectedRange} onClick={openRange} />
      <Metric icon={GraduationCap} label={tr("dashboard:dashboardPage.enrollments")} value={report.courses.enrollments} detail={tr("dashboard:dashboardPage.coursesCreated", { created: report.courses.created })} range={selectedRange} onClick={openRange} />
    </section>}
    <section className="dashboard-grid">
      <article className="panel panel--wide analytics-panel">
        <div className="panel__header analytics-panel__header"><div><p className="eyebrow">{selectedRange}</p><h2>{tr("dashboard:dashboardPage.applicationActivity")}</h2><p>{tr("dashboard:dashboardPage.dailyApplicationVolumeAcrossTheSelected")}</p></div><span className="panel__legend"><i />{" "}{tr("dashboard:dashboardPage.applications")}</span></div>
        {trends.error ? <ErrorState message={trends.error.message} onRetry={() => { void trends.refetch(); }} /> : null}
        {!trend ? (trends.error ? null : <SectionLoadingState layout="chart" label={tr("dashboard:dashboardPage.loadingApplicationActivity")} />) : <AnalyticsChart ariaLabel={tr("dashboard:dashboardPage.applicationActivityByDate")} color="#1d5ecc" empty={tr("dashboard:dashboardPage.noApplicationActivityInThisRange")} points={dailyTrendPoints(trend.applications, range.from, range.to)} />}
      </article>
      <article className="panel accounts-panel">
        {!report ? (overview.error ? <ErrorState message={tr("dashboard:dashboardPage.accountMetricsAreUnavailable")} onRetry={() => { void overview.refetch(); }} /> : <SectionLoadingState label={tr("dashboard:dashboardPage.loadingAccountMetrics")} />) : <>
        <div className="panel__header"><div><p className="eyebrow">{tr("dashboard:dashboardPage.accountHealth")}</p><h2>{tr("dashboard:dashboardPage.newAccounts")}</h2><p>{tr("dashboard:dashboardPage.registrationsInThisRange", { value: formatCount(report.accounts.total) })}</p></div><span className="panel-value">{formatCount(report.accounts.total)}</span></div>
        {!trend ? (trends.error ? <ErrorState message={tr("dashboard:dashboardPage.accountActivityIsUnavailable")} onRetry={() => { void trends.refetch(); }} /> : <SectionLoadingState label={tr("dashboard:dashboardPage.loadingAccountActivity")} />) : <AnalyticsChart ariaLabel={tr("dashboard:dashboardPage.newAccountsByDate")} color="#0f9f8f" compact variant="bar" empty={tr("dashboard:dashboardPage.noNewAccountsInThisRange")} points={dailyTrendPoints(trend.accounts, range.from, range.to)} />}
        <div className="account-breakdown" aria-label={tr("dashboard:dashboardPage.newAccountsByType")}>
          {accountTypes.length ? (accountTypes.map(([label, value], index) => {
            const percentage = report.accounts.total ? Math.round((value / report.accounts.total) * 100) : 0;
            return <Link key={label} to={`${adminPaths.users}?role=${encodeURIComponent(label)}`}><span className={`account-breakdown__dot account-breakdown__dot--${index % 3}`} /><span><strong>{humanize(label)}</strong><small>{tr("dashboard:dashboardPage.ofNewAccountsViewAccounts", { percentage: percentage })}</small></span><b>{formatCount(value)}</b><ArrowRight size={16} /></Link>;
          })) : <EmptyState icon={UsersRound} size="compact" message={tr("dashboard:dashboardPage.noAccountRegistrationsInThisRange")} />}
        </div>
        </>}
      </article>
      <article className="panel review-panel">
        {attention.error ? <ErrorState message={attention.error.message} onRetry={() => { void attention.refetch(); }} /> : null}
        {!queues ? (attention.error ? null : <SectionLoadingState label={tr("dashboard:dashboardPage.loadingReviewQueues")} />) : <>
        <div className="panel__header"><div><p className="eyebrow">{tr("dashboard:dashboardPage.needsAttention")}</p><h2>{tr("dashboard:dashboardPage.reviewQueues")}</h2><p>{tr("dashboard:dashboardPage.prioritizedOperationalWorkAcrossThePlatform")}</p></div><span className="review-total"><strong>{reviewTotal}</strong><small>{tr("dashboard:dashboardPage.open")}</small></span></div>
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
            return can(permission) ? <Link className={`review-item review-item--${item.tone}`} key={item.label} to={item.to}>{content}</Link> : <div className={`review-item review-item--${item.tone}`} key={item.label} aria-disabled="true" title={tr("dashboard:dashboardPage.yourAccountDoesNotHaveAccess")}>{content}</div>;
          })}
        </div>
        </>}
      </article>
    </section>
    {rangeOpen ? <RangeDialog draft={draftRange} onChange={setDraftRange} onClose={() => setRangeOpen(false)} onApply={applyRange} /> : null}
  </>;
}

function Metric({ icon: Icon, label, value, detail, range, onClick }: { icon: typeof Users; label: string; value: number; detail: string; range: string; onClick: () => void }) {
  useT();
  return <button aria-label={tr("dashboard:metric.changeReportingRange", { label: label, value: formatCount(value), range: range })} className="metric-card" onClick={onClick} type="button">
    <span className="metric-card__top"><span className="metric-card__icon"><Icon size={21} /></span><CalendarDays className="metric-card__calendar" size={16} /></span>
    <span className="metric-card__body"><span className="metric-card__label">{label}</span><strong>{formatCount(value)}</strong><small>{detail}</small></span>
    <span className="metric-card__range">{range}</span>
  </button>;
}

function AnalyticsChart({ points, color, ariaLabel, empty, compact = false, variant = "line" }: { points: TrendPoint[]; color: string; ariaLabel: string; empty: string; compact?: boolean; variant?: "line" | "bar" }) {
  useT();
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
    <p className="analytics-chart__hint">{tr("dashboard:analyticsChart.swipeTheChartToSeeAll")}</p>
  </div>;
}
