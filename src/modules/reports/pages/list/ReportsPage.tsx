import { DateInput } from "@/shared/components/forms/DateInput";
import { HorizontalSelectionRow } from "@/shared/components/navigation/HorizontalSelectionRow";
import { useState } from "react";
import { ReportWorkspace } from "@/modules/reports/components/workspace/ReportWorkspace";
import * as yup from "yup";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { BarChart3, RefreshCw, Search, ChartNoAxesCombined } from "lucide-react";
import { useAdminSession } from "@/modules/auth/context/sessionContext";
import { reportsApi, reportSections, reportPermissions, type AdvancedReport } from "@/modules/reports/services/reportsApi";
import { AdminPageHeader } from "@/shared/components/layout/AdminPageHeader";
import { LoadingState, ErrorState, EmptyState } from "@/shared/components/feedback/AsyncState";
import { StatusPill } from "@/shared/components/records/StatusPill";
import {useAdminForm} from "@/shared/hooks/forms/useAdminForm";
import {AdminFormErrors} from "@/shared/components/forms/AdminFormFields";
import {formatDate} from "@/shared/utils/dates/formatDate";
import {humanize} from "@/shared/utils/text/humanize";

const date = yup.string().required("Choose a date.").test("date", "Choose a valid date.", value => { if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false; const parsed = new Date(`${value}T00:00:00Z`); return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value; });
export function ReportsPage() {
  const { can } = useAdminSession();
  const [params, setParams] = useSearchParams();
  const [defaults] = useState(() => { const to = new Date(); const from = new Date(to); from.setUTCDate(from.getUTCDate() - 29); return { from: from.toISOString().slice(0, 10), to: to.toISOString().slice(0, 10) }; });
  const allowed = reportSections.filter(section => reportPermissions[section].every(can));
  const section = (params.get("section") ?? allowed[0] ?? "marketplace") as AdvancedReport["section"];
  const valid = allowed.includes(section) && can("reports.view");
  const filters = { section, from: params.get("from") ?? defaults.from, to: params.get("to") ?? defaults.to };
  const apply = (values: typeof filters) => setParams(values);
  const form = useAdminForm({ initialValues: filters, enableReinitialize: true, validationSchema: yup.object({ section: yup.string().oneOf(allowed).required(), from: date, to: date }).test("range", "Select an ordered date range of at most 366 days.", function (values) { const difference = (Date.parse(values.to) - Date.parse(values.from)) / 86400000; return Number.isFinite(difference) && difference >= 0 && difference < 366 || this.createError({ path: "to", message: "Select an ordered date range of at most 366 days." }); }), onSubmit: apply });
  const query = useQuery({ queryKey: ["admin-advanced-report", "plan-policy-v3", filters], queryFn: ({ signal }) => reportsApi.advanced(section, filters.from, filters.to, signal), enabled: valid, staleTime: 30_000 });
  if (!valid) return <ErrorState message="This report requires report and domain read permissions. Select an authorized report from navigation or change the report section." />;
  const report = query.data?.report;
  return <div className="support-page reports-page">
    <AdminPageHeader title="Advanced reports" eyebrow="Platform analytics" description="View activity for your selected dates, using UTC time. Financial totals are separated by currency; amounts shown in minor units use the smallest currency unit, such as cents." actions={<button type="button" className="button button--secondary" disabled={query.isFetching} onClick={() => void query.refetch({ cancelRefetch: false })}><RefreshCw size={16} />Refresh report</button>} />
    <HorizontalSelectionRow as="nav" selection={section} className="detail-tabs" aria-label="Report sections">{allowed.map(item => <button type="button" className={`detail-tab ${section === item ? "detail-tab--active" : ""}`} aria-current={section === item ? "page" : undefined} key={item} onClick={() => apply({ ...filters, section: item })}><BarChart3 size={15} />{humanize(item)}</button>)}</HorizontalSelectionRow>
    <form noValidate className="filter-bar" onSubmit={form.handleSubmit}><label><span>From date (UTC)</span><DateInput type="date" value={form.values.from} onChange={event => void form.setFieldValue("from", event.target.value)} /></label><label><span>To date (UTC)</span><DateInput type="date" value={form.values.to} onChange={event => void form.setFieldValue("to", event.target.value)} /></label><button type="submit" className="button button--primary"><Search size={16} />Apply range</button></form><AdminFormErrors form={form} />
    <p className="muted">Reports may take up to 30 seconds to reflect changes. Downloaded reports are calculated again using the latest available information.</p>
    <ReportWorkspace filters={filters} onApply={apply} />
    {query.isPending ? <LoadingState label="Loading advanced report…" /> : query.error ? <ErrorState error={query.error} message={query.error.message} onRetry={() => void query.refetch()} /> : report ? <>
      <p className="muted">{humanize(report.section)} · {report.from} – {report.to} ({report.timezone}) · Generated {formatDate(report.generated_at, true)}</p>
      <div className="operations-checks">{report.metrics.map(metric => <article key={metric.key}><div><strong>{metric.label}</strong><p className="report-value">{metric.value === null ? "Unknown" : metric.value.toLocaleString("en", { maximumFractionDigits: 2 })}{metric.unit === "hours" ? " h" : metric.unit === "percent" ? "%" : metric.unit === "minor_units" ? ` ${metric.currency} minor units` : ""}</p><details className="report-definition"><summary>Metric definition</summary><p className="muted">{metric.definition}</p></details></div></article>)}</div>
      <div className="operations-panels">{report.breakdowns.map((group, index) => <section className="panel" key={`${group.key}-${index}`} aria-labelledby={`report-group-${index}`}><h2 id={`report-group-${index}`}>{group.label}</h2>{group.truncated ? <p className="muted">Up to 100 groups are shown. Overall totals still include all groups.</p> : null}{group.items.length ? <div className="table-scroll"><table><thead><tr><th>Group</th><th>Count</th></tr></thead><tbody>{group.items.map(item => <tr key={item.label}><td><StatusPill value={item.label} domain={report.section === "support" && group.key === "status" ? "support" : report.section === "billing" && group.key === "status" ? "invoice" : undefined} /></td><td>{item.count}</td></tr>)}</tbody></table></div> : <EmptyState icon={ChartNoAxesCombined} size="compact" message="No records match this selection." />}</section>)}</div>
    </> : null}
  </div>;
}
