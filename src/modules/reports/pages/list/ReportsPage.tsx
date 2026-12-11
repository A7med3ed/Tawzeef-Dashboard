import { formatNumber } from "@/i18n/format";
import { RefreshButton } from "@/shared/components/feedback/RefreshButton";
import { DateInput } from "@/shared/components/forms/DateInput";
import { HorizontalSelectionRow } from "@/shared/components/navigation/HorizontalSelectionRow";
import { useState } from "react";
import { ReportWorkspace } from "@/modules/reports/components/workspace/ReportWorkspace";
import * as yup from "yup";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { BarChart3, Search, ChartNoAxesCombined } from "lucide-react";
import { useAdminSession } from "@/modules/auth/context/sessionContext";
import { reportsApi, reportSections, reportPermissions, type AdvancedReport } from "@/modules/reports/services/reportsApi";
import { AdminPageHeader } from "@/shared/components/layout/AdminPageHeader";
import { LoadingState, ErrorState, EmptyState } from "@/shared/components/feedback/AsyncState";
import { StatusPill } from "@/shared/components/records/StatusPill";
import {useAdminForm} from "@/shared/hooks/forms/useAdminForm";
import {AdminFormErrors} from "@/shared/components/forms/AdminFormFields";
import {formatDate} from "@/shared/utils/dates/formatDate";
import {humanize} from "@/shared/utils/text/humanize";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

const date = yup.string().required(() => tr("reports:reportsPage.chooseADate")).test("date", () => tr("reports:reportsPage.chooseAValidDate"), value => { if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false; const parsed = new Date(`${value}T00:00:00Z`); return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value; });
export function ReportsPage() {
  useT();
  const { can } = useAdminSession();
  const [params, setParams] = useSearchParams();
  const [defaults] = useState(() => { const to = new Date(); const from = new Date(to); from.setUTCDate(from.getUTCDate() - 29); return { from: from.toISOString().slice(0, 10), to: to.toISOString().slice(0, 10) }; });
  const allowed = reportSections.filter(section => reportPermissions[section].every(can));
  const section = (params.get("section") ?? allowed[0] ?? "marketplace") as AdvancedReport["section"];
  const valid = allowed.includes(section) && can("reports.view");
  const filters = { section, from: params.get("from") ?? defaults.from, to: params.get("to") ?? defaults.to };
  const apply = (values: typeof filters) => setParams(values);
  const form = useAdminForm({ initialValues: filters, enableReinitialize: true, validationSchema: yup.object({ section: yup.string().oneOf(allowed).required(), from: date, to: date }).test("range", () => tr("reports:reportsPage.selectAnOrderedDateRangeOf"), function (values) { const difference = (Date.parse(values.to) - Date.parse(values.from)) / 86400000; return Number.isFinite(difference) && difference >= 0 && difference < 366 || this.createError({ path: "to", message: tr("reports:reportsPage.selectAnOrderedDateRangeOf") }); }), onSubmit: apply });
  const query = useQuery({ queryKey: ["admin-advanced-report", "plan-policy-v3", filters], queryFn: ({ signal }) => reportsApi.advanced(section, filters.from, filters.to, signal), enabled: valid, staleTime: 30_000 });
  if (!valid) return <ErrorState message={tr("reports:reportsPage.thisReportRequiresReportAndDomain")} />;
  const report = query.data?.report;
  return <div className="support-page reports-page">
    <AdminPageHeader title={tr("reports:reportsPage.advancedReports")} eyebrow={tr("reports:reportsPage.platformAnalytics")} description={tr("reports:reportsPage.viewActivityForYourSelectedDates")} actions={<RefreshButton busy={query.isFetching} label={tr("reports:reportsPage.refreshReport")} onClick={() => void query.refetch({ cancelRefetch: false })} />} />
    <HorizontalSelectionRow as="nav" selection={section} className="detail-tabs" aria-label={tr("reports:reportsPage.reportSections")}>{allowed.map(item => <button type="button" className={`detail-tab ${section === item ? "detail-tab--active" : ""}`} aria-current={section === item ? "page" : undefined} key={item} onClick={() => apply({ ...filters, section: item })}><BarChart3 size={15} />{humanize(item)}</button>)}</HorizontalSelectionRow>
    <form noValidate className="filter-bar" onSubmit={form.handleSubmit}><label><span>{tr("reports:reportsPage.fromDateUtc")}</span><DateInput type="date" aria-label={tr("reports:reportsPage.fromDateUtc")} value={form.values.from} onChange={event => void form.setFieldValue("from", event.target.value)} /></label><label><span>{tr("reports:reportsPage.toDateUtc")}</span><DateInput type="date" aria-label={tr("reports:reportsPage.toDateUtc")} value={form.values.to} onChange={event => void form.setFieldValue("to", event.target.value)} /></label><button type="submit" className="button button--primary"><Search size={16} />{tr("reports:reportsPage.applyRange")}</button></form><AdminFormErrors form={form} />
    <p className="muted">{tr("reports:reportsPage.reportsMayTakeUpTo30")}</p>
    <ReportWorkspace filters={filters} onApply={apply} />
    {query.isPending ? <LoadingState layout="metrics" label={tr("reports:reportsPage.loadingAdvancedReport")} /> : query.error ? <ErrorState error={query.error} message={query.error.message} onRetry={() => void query.refetch()} /> : report ? <>
      <p className="muted">{tr("reports:reportsPage.generated", { value: humanize(report.section), from: report.from, to: report.to, timezone: report.timezone, value2: formatDate(report.generated_at, true) })}</p>
      <div className="operations-checks">{report.metrics.map(metric => <article key={metric.key}><div><strong>{metric.label}</strong><p className="report-value">{metric.value === null ? tr("reports:reportsPage.unknown") : formatNumber(metric.value, { maximumFractionDigits: 2 })}{metric.unit === "hours" ? ` ${tr("reports:reportsPage.h")}` : metric.unit === "percent" ? "%" : metric.unit === "minor_units" ? ` ${tr("reports:reportsPage.minorUnits", { currency: metric.currency })}` : ""}</p><details className="report-definition"><summary>{tr("reports:reportsPage.metricDefinition")}</summary><p className="muted">{metric.definition}</p></details></div></article>)}</div>
      <div className="operations-panels">{report.breakdowns.map((group, index) => <section className="panel" key={`${group.key}-${index}`} aria-labelledby={`report-group-${index}`}><h2 id={`report-group-${index}`}>{group.label}</h2>{group.truncated ? <p className="muted">{tr("reports:reportsPage.upTo100GroupsAreShown")}</p> : null}{group.items.length ? <div className="table-scroll"><table><thead><tr><th>{tr("reports:reportsPage.group")}</th><th>{tr("reports:reportsPage.count")}</th></tr></thead><tbody>{group.items.map(item => <tr key={item.label}><td><StatusPill value={item.label} domain={report.section === "support" && group.key === "status" ? "support" : report.section === "billing" && group.key === "status" ? "invoice" : undefined} /></td><td>{item.count}</td></tr>)}</tbody></table></div> : <EmptyState icon={ChartNoAxesCombined} size="compact" message={tr("reports:reportsPage.noRecordsMatchThisSelection")} />}</section>)}</div>
    </> : null}
  </div>;
}
