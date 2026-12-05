import { type AuditFilters } from "@/modules/audit/services/auditApi";
import { AdminPageHeader } from "@/shared/components/layout/AdminPageHeader";
import { EmptyState,ErrorState,LoadingState } from "@/shared/components/feedback/AsyncState";
import { DateInput } from "@/shared/components/forms/DateInput";
import { Pagination } from "@/shared/components/data/Pagination";
import { DetailLink } from "@/shared/components/navigation/RecordLink";
import { ResponsiveSelect } from "@/shared/components/forms/ResponsiveSelect";
import {AdminFormErrors} from "@/shared/components/forms/AdminFormFields";
import {formatDate} from "@/shared/utils/dates/formatDate";
import {humanize} from "@/shared/utils/text/humanize";
import { ScrollText,Search } from "lucide-react";
import { useAuditLogsPage } from '../../hooks/useAuditLogsPage';



export function AuditLogsPage() {
  const {draftForm, draft, setDraft, filters, apply, logs} = useAuditLogsPage();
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
