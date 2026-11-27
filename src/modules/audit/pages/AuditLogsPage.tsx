import { sameListPage } from "@/shared/lib/pageTransition";
import { DateInput } from "@/shared/components/DateInput";
import { useAdminForm, AdminFormErrors, filterSchema, backendPage } from "@/shared/forms/adminForms";
import * as yup from "yup";
import { positiveId } from "@/shared/forms/adminForms";
import { ResponsiveSelect } from "@/shared/components/ResponsiveSelect";
import { DetailLink } from "@/shared/components/RecordLink";
import { useQuery } from "@tanstack/react-query";
import { Search, ScrollText } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { auditApi, type AuditFilters } from "@/modules/audit/api/auditApi";
import { AdminPageHeader } from "@/shared/components/AdminPageHeader";
import { EmptyState, ErrorState, LoadingState } from "@/shared/components/AsyncState";
import { Pagination } from "@/shared/components/Pagination";
import { formatDate, humanize } from "@/shared/lib/format";

const auditDate = yup.string().test("date", "Choose a valid filter date.", value => { if (!value) return true; const parsed = new Date(`${value}T00:00:00Z`); return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value; });

export function AuditLogsPage() {
  const [params, setParams] = useSearchParams();
  const initial: AuditFilters = { action: params.get("action") ?? "", actor_id: params.get("actor_id") ?? "", subject_type: params.get("subject_type") ?? "", subject_id: params.get("subject_id") ?? "", request_id: params.get("request_id") ?? "", date_from: params.get("date_from") ?? "", date_to: params.get("date_to") ?? "", sort: (params.get("sort") ?? "created_at") as AuditFilters["sort"], direction: (params.get("direction") ?? "desc") as AuditFilters["direction"], page: backendPage(params.get("page")) };
  const validation = filterSchema(initial).shape({ action: yup.string().max(100), subject_id: positiveId("Subject ID"), request_id: yup.string().max(128), date_from: auditDate, date_to: auditDate, sort: yup.string().oneOf(["created_at", "action"]), direction: yup.string().oneOf(["asc", "desc"]) }).test("dates", "The end date must be on or after the start date.", function (value) { const dates = value as AuditFilters; return !dates.date_from || !dates.date_to || dates.date_from <= dates.date_to || this.createError({ path: "date_to", message: "The end date must be on or after the start date." }); });
  const draftForm = useAdminForm({ initialValues: initial, enableReinitialize: true, validationSchema: validation, onSubmit: (draft) => apply({ ...draft, action: draft.action?.trim(), subject_type: draft.subject_type?.trim(), request_id: draft.request_id?.trim(), page: 1 }) }); const { values: draft, setValues: setDraft } = draftForm;
  const filters = initial;
  const apply = (next: AuditFilters) => setParams(Object.fromEntries(Object.entries(next).filter(([, value]) => value !== "" && value !== undefined).map(([key, value]) => [key, String(value)])));
  const logs = useQuery({ queryKey: ["audit-logs", filters], placeholderData: sameListPage(["audit-logs", filters]), queryFn: ({ signal }) => auditApi.list(filters, signal) });

  return (
    <>
      <AdminPageHeader filters={filters} eyebrow="Accountability" title="Audit logs" description="Search privileged actions and security events." />
      
      <form className="filter-bar filter-bar--6" noValidate onSubmit={draftForm.handleSubmit}>
        <label><span>Action</span><input value={draft.action} onChange={(event) => setDraft({ ...draft, action: event.target.value })} placeholder="e.g. user.status_changed" /></label>
        <label><span>Actor ID</span><input placeholder="Enter actor ID" inputMode="numeric" value={draft.actor_id} onChange={(event) => setDraft({ ...draft, actor_id: event.target.value })} /></label>
        <label><span>Subject type</span><input placeholder="Enter subject type" value={draft.subject_type} onChange={(event) => setDraft({ ...draft, subject_type: event.target.value })} /></label>
        <label><span>Subject ID</span><input placeholder="Enter subject ID" inputMode="numeric" value={draft.subject_id} onChange={(event) => setDraft({ ...draft, subject_id: event.target.value })} /></label>
        <label><span>Request ID</span><input placeholder="Request identifier" value={draft.request_id} onChange={(event) => setDraft({ ...draft, request_id: event.target.value })} /></label>
        <label><span>From date</span><DateInput type="date" value={draft.date_from} onChange={event => setDraft({ ...draft, date_from: event.target.value })} /></label>
        <label><span>To date</span><DateInput type="date" value={draft.date_to} onChange={event => setDraft({ ...draft, date_to: event.target.value })} /></label>
        <label><span>Sort by</span><ResponsiveSelect mobileTitle="Sort audit logs" value={draft.sort} onChange={event => setDraft({ ...draft, sort: event.target.value as AuditFilters["sort"] })}><option value="created_at">Recorded date</option><option value="action">Action</option></ResponsiveSelect></label>
        <label><span>Direction</span><ResponsiveSelect mobileTitle="Audit sort direction" value={draft.direction} onChange={event => setDraft({ ...draft, direction: event.target.value as AuditFilters["direction"] })}><option value="desc">Descending</option><option value="asc">Ascending</option></ResponsiveSelect></label>
        <button className="button button--primary" type="submit"><Search size={17} /> Search</button>
      </form><AdminFormErrors form={draftForm} />
      {logs.isPending ? <LoadingState label="Loading audit records…" /> : logs.error ? <ErrorState error={logs.error} message={logs.error.message} onRetry={() => void logs.refetch()} /> : (
        <section className="table-panel">
          {logs.data.items.length ? <div className="table-scroll"><table><thead><tr><th>Action</th><th>Actor</th><th>Subject</th><th>Request</th><th>Recorded</th><th /></tr></thead><tbody>
            {logs.data.items.map((log) => <tr key={log.id}><td><strong>{humanize(log.action)}</strong><small>#{log.id}</small></td><td>{log.actor_id ?? "System"}</td><td>{log.subject_type ? `${humanize(log.subject_type)} #${log.subject_id ?? "—"}` : "—"}</td><td><code>{log.request_id ?? "—"}</code></td><td>{formatDate(log.created_at, true)}</td><td><DetailLink  to={`/admin/audit-logs/${log.id}`}>Inspect</DetailLink></td></tr>)}
          </tbody></table></div> : <EmptyState icon={ScrollText} title="No audit records found" message="Change the filters or check again after new activity." />}
          <Pagination value={logs.data.pagination} busy={logs.isPlaceholderData} onChange={(page) => apply({ ...filters, page })} />
        </section>
      )}
    </>
  );
}
