import { useQuery } from "@tanstack/react-query";
import { CalendarDays, FileJson, History, Monitor, ShieldCheck, UserRound } from "lucide-react";
import { useParams } from "react-router-dom";
import { BackLink, DetailLink } from "@/shared/components/navigation/RecordLink";
import { AuditChanges } from "@/modules/audit/components/changes/AuditChanges";
import { useAdminSession } from "@/modules/auth/context/sessionContext";
import { auditApi } from "@/modules/audit/services/auditApi";
import { AdminDetailHero, AdminDetailMetrics, AdminDetailPanelHeader } from "@/shared/components/layout/AdminDetail";
import { AdminPageHeader } from "@/shared/components/layout/AdminPageHeader";
import { ErrorState, LoadingState } from "@/shared/components/feedback/AsyncState";
import {formatDate} from "@/shared/utils/dates/formatDate";
import { humanize, recordTypeLabel } from "@/shared/utils/text/humanize";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

export function AuditLogDetailPage() {
  useT();
  const { auditId = "" } = useParams();
  const { can } = useAdminSession();
  const query = useQuery({ queryKey: ["audit-log", auditId], queryFn: ({ signal }) => auditApi.detail(auditId, signal), enabled: /^[1-9]\d*$/.test(auditId) });
  if (!/^[1-9]\d*$/.test(auditId)) return <ErrorState message={tr("audit:auditLogDetailPage.invalidAuditRecordId")} />;
  if (query.isPending) return <LoadingState layout="detail" label={tr("audit:auditLogDetailPage.loadingAuditDetail")} />;
  if (query.error) return <ErrorState error={query.error} message={query.error.message} onRetry={() => void query.refetch()} />;
  const log = query.data.audit_log;
  const subject = log.subject_type ? `${recordTypeLabel(log.subject_type)} #${log.subject_id ?? "—"}` : tr("audit:auditLogDetailPage.platform");
  return <div className="record-detail">
    <AdminPageHeader eyebrow={tr("audit:auditLogDetailPage.auditRecord")} title={humanize(log.action)} description={tr("audit:auditLogDetailPage.record", { id: log.id, value: formatDate(log.created_at, true) })} actions={<BackLink to="/admin/audit-logs">{tr("audit:auditLogDetailPage.allRecords")}</BackLink>} />
    <AdminDetailHero icon={History} eyebrow={tr("audit:auditLogDetailPage.auditTrail")} title={humanize(log.action)} description={subject} statusLabel={tr("audit:auditLogDetailPage.recordIntegrity")} reference={tr("audit:auditLogDetailPage.immutableRecord")} />
    <AdminDetailMetrics items={[
      { label: tr("audit:auditLogDetailPage.recorded"), value: formatDate(log.created_at, true), icon: CalendarDays },
      { label: tr("audit:auditLogDetailPage.actor"), value: log.actor_id ? tr("audit:auditLogDetailPage.userNumber", { id: log.actor_id }) : tr("audit:auditLogDetailPage.system"), icon: UserRound },
      { label: tr("audit:auditLogDetailPage.subject"), value: subject, icon: ShieldCheck },
      { label: tr("audit:auditLogDetailPage.sourceIp"), value: log.ip_address ?? tr("audit:auditLogDetailPage.notRecorded"), icon: Monitor },
    ]} />
    <div className="application-detail-layout">
      <aside className="application-detail-side">
        <article className="panel">
          <AdminDetailPanelHeader icon={ShieldCheck} eyebrow={tr("audit:auditLogDetailPage.request")} title={tr("audit:auditLogDetailPage.requestContext")} />
          <dl className="detail-list">
            <div><dt>{tr("audit:auditLogDetailPage.actor")}</dt><dd>{log.actor_id ?? tr("audit:auditLogDetailPage.system")}</dd></div>
            <div><dt>{tr("audit:auditLogDetailPage.subject")}</dt><dd>{subject}</dd></div>
            <div><dt>{tr("audit:auditLogDetailPage.requestId")}</dt><dd><code>{log.request_id ?? "—"}</code></dd></div>
            <div><dt>{tr("audit:auditLogDetailPage.ipAddress")}</dt><dd>{log.ip_address ?? "—"}</dd></div>
            <div><dt>{tr("audit:auditLogDetailPage.userAgent")}</dt><dd>{log.user_agent ?? "—"}</dd></div>
          </dl>
          <div className="button-row button-row--wrap">{log.links?.actor && can("users.view") ? <DetailLink to={log.links.actor}>{tr("audit:auditLogDetailPage.viewActor")}</DetailLink> : null}{log.links?.subject && (() => { const permission = { users: "users.view", organizations: "organizations.view", jobs: "jobs.view", applications: "applications.view", courses: "courses.view", billing: "billing.view", support: "support.view" }[log.links.subject.split("/")[2] as "users"]; return permission && can(permission); })() ? <DetailLink to={log.links.subject}>{tr("audit:auditLogDetailPage.viewSubject")}</DetailLink> : null}{log.links?.support && can("support.view") ? <DetailLink to={log.links.support}>{tr("audit:auditLogDetailPage.viewSupportCase")}</DetailLink> : null}</div>
          {typeof log.metadata.reason === "string" ? <p className="muted">{tr("audit:auditLogDetailPage.reason", { reason: log.metadata.reason })}</p> : null}
        </article>
      </aside>
      <div className="application-detail-main">
        <article className="panel">
          <AdminDetailPanelHeader icon={History} eyebrow={tr("audit:auditLogDetailPage.changeHistory")} title={tr("audit:auditLogDetailPage.recordedChanges")} description={tr("audit:auditLogDetailPage.compareTheValuesCapturedBeforeAnd")} />
          <AuditChanges before={log.old_values} after={log.new_values} />
        </article>
        <article className="panel">
          <AdminDetailPanelHeader icon={FileJson} eyebrow={tr("audit:auditLogDetailPage.additionalContext")} title={tr("audit:auditLogDetailPage.metadata")} />
          <pre>{JSON.stringify(log.metadata, null, 2) ?? tr("audit:auditLogDetailPage.noMetadataRecorded")}</pre>
        </article>
      </div>
    </div>
  </div>;
}
