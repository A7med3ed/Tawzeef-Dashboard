import { type AuditFilters } from "@/modules/audit/services/auditApi";
import { AdminPageHeader } from "@/shared/components/layout/AdminPageHeader";
import { EmptyState,ErrorState,LoadingState } from "@/shared/components/feedback/AsyncState";
import { DateInput } from "@/shared/components/forms/DateInput";
import { Pagination } from "@/shared/components/data/Pagination";
import { DetailLink } from "@/shared/components/navigation/RecordLink";
import { ResponsiveSelect } from "@/shared/components/forms/ResponsiveSelect";
import {AdminFormErrors} from "@/shared/components/forms/AdminFormFields";
import {formatDate} from "@/shared/utils/dates/formatDate";
import { humanize, recordTypeLabel } from "@/shared/utils/text/humanize";
import { ScrollText,Search } from "lucide-react";
import { useAuditLogsPage } from '../../hooks/useAuditLogsPage';
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";



export function AuditLogsPage() {
  useT();
  const {draftForm, draft, setDraft, filters, apply, logs} = useAuditLogsPage();
  return (
    <>
      <AdminPageHeader filters={filters} eyebrow={tr("audit:auditLogsPage.accountability")} title={tr("audit:auditLogsPage.auditLogs")} description={tr("audit:auditLogsPage.searchPrivilegedActionsAndSecurityEvents")} />
      
      <form className="filter-bar filter-bar--6" noValidate onSubmit={draftForm.handleSubmit}>
        <label><span>{tr("audit:auditLogsPage.action")}</span><input value={draft.action} onChange={(event) => setDraft({ ...draft, action: event.target.value })} placeholder={tr("audit:auditLogsPage.eGUserStatusChanged")} /></label>
        <label><span>{tr("audit:auditLogsPage.actorId")}</span><input placeholder={tr("audit:auditLogsPage.enterActorId")} inputMode="numeric" value={draft.actor_id} onChange={(event) => setDraft({ ...draft, actor_id: event.target.value })} /></label>
        <label><span>{tr("audit:auditLogsPage.subjectType")}</span><input placeholder={tr("audit:auditLogsPage.enterSubjectType")} value={draft.subject_type} onChange={(event) => setDraft({ ...draft, subject_type: event.target.value })} /></label>
        <label><span>{tr("audit:auditLogsPage.subjectId")}</span><input placeholder={tr("audit:auditLogsPage.enterSubjectId")} inputMode="numeric" value={draft.subject_id} onChange={(event) => setDraft({ ...draft, subject_id: event.target.value })} /></label>
        <label><span>{tr("audit:auditLogsPage.requestId")}</span><input placeholder={tr("audit:auditLogsPage.requestIdentifier")} value={draft.request_id} onChange={(event) => setDraft({ ...draft, request_id: event.target.value })} /></label>
        <label><span>{tr("audit:auditLogsPage.fromDate")}</span><DateInput type="date" aria-label={tr("audit:auditLogsPage.fromDate")} value={draft.date_from} onChange={event => setDraft({ ...draft, date_from: event.target.value })} /></label>
        <label><span>{tr("audit:auditLogsPage.toDate")}</span><DateInput type="date" aria-label={tr("audit:auditLogsPage.toDate")} value={draft.date_to} onChange={event => setDraft({ ...draft, date_to: event.target.value })} /></label>
        <label><span>{tr("audit:auditLogsPage.sortBy")}</span><ResponsiveSelect mobileTitle={tr("audit:auditLogsPage.sortAuditLogs")} value={draft.sort} onChange={event => setDraft({ ...draft, sort: event.target.value as AuditFilters["sort"] })}><option value="created_at">{tr("audit:auditLogsPage.recordedDate")}</option><option value="action">{tr("audit:auditLogsPage.action")}</option></ResponsiveSelect></label>
        <label><span>{tr("audit:auditLogsPage.direction")}</span><ResponsiveSelect mobileTitle={tr("audit:auditLogsPage.auditSortDirection")} value={draft.direction} onChange={event => setDraft({ ...draft, direction: event.target.value as AuditFilters["direction"] })}><option value="desc">{tr("audit:auditLogsPage.descending")}</option><option value="asc">{tr("audit:auditLogsPage.ascending")}</option></ResponsiveSelect></label>
        <button className="button button--primary" type="submit"><Search size={17} />{" "}{tr("audit:auditLogsPage.search")}</button>
      </form><AdminFormErrors form={draftForm} />
      {logs.isPending ? <LoadingState label={tr("audit:auditLogsPage.loadingAuditRecords")} /> : logs.error ? <ErrorState error={logs.error} message={logs.error.message} onRetry={() => void logs.refetch()} /> : (
        <section className="table-panel">
          {logs.data.items.length ? <div className="table-scroll"><table><thead><tr><th>{tr("audit:auditLogsPage.action")}</th><th>{tr("audit:auditLogsPage.actor")}</th><th>{tr("audit:auditLogsPage.subject")}</th><th>{tr("audit:auditLogsPage.request")}</th><th>{tr("audit:auditLogsPage.recorded")}</th><th /></tr></thead><tbody>
            {logs.data.items.map((log) => <tr key={log.id}><td><strong>{humanize(log.action)}</strong><small>#{log.id}</small></td><td>{log.actor_id ?? tr("audit:auditLogsPage.system")}</td><td>{log.subject_type ? `${recordTypeLabel(log.subject_type)} #${log.subject_id ?? "—"}` : "—"}</td><td><code>{log.request_id ?? "—"}</code></td><td>{formatDate(log.created_at, true)}</td><td><DetailLink  to={`/admin/audit-logs/${log.id}`}>{tr("audit:auditLogsPage.inspect")}</DetailLink></td></tr>)}
          </tbody></table></div> : <EmptyState icon={ScrollText} title={tr("audit:auditLogsPage.noAuditRecordsFound")} message={tr("audit:auditLogsPage.changeTheFiltersOrCheckAgain")} />}
          <Pagination value={logs.data.pagination} busy={logs.isPlaceholderData} onChange={(page) => apply({ ...filters, page })} />
        </section>
      )}
    </>
  );
}
