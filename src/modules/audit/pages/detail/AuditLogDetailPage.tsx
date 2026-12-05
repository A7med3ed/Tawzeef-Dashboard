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
import {humanize} from "@/shared/utils/text/humanize";

export function AuditLogDetailPage() {
  const { auditId = "" } = useParams();
  const { can } = useAdminSession();
  const query = useQuery({ queryKey: ["audit-log", auditId], queryFn: ({ signal }) => auditApi.detail(auditId, signal), enabled: /^[1-9]\d*$/.test(auditId) });
  if (!/^[1-9]\d*$/.test(auditId)) return <ErrorState message="Invalid audit record ID." />;
  if (query.isPending) return <LoadingState label="Loading audit detail…" />;
  if (query.error) return <ErrorState error={query.error} message={query.error.message} onRetry={() => void query.refetch()} />;
  const log = query.data.audit_log;
  const subject = log.subject_type ? `${humanize(log.subject_type)} #${log.subject_id ?? "—"}` : "Platform";
  return <div className="record-detail">
    <AdminPageHeader eyebrow="Audit record" title={humanize(log.action)} description={`Record #${log.id} · ${formatDate(log.created_at, true)}`} actions={<BackLink to="/admin/audit-logs">All records</BackLink>} />
    <AdminDetailHero icon={History} eyebrow="Audit trail" title={humanize(log.action)} description={subject} statusLabel="Record integrity" reference="Immutable audit record" />
    <AdminDetailMetrics items={[
      { label: "Recorded", value: formatDate(log.created_at, true), icon: CalendarDays },
      { label: "Actor", value: log.actor_id ? `User #${log.actor_id}` : "System", icon: UserRound },
      { label: "Subject", value: subject, icon: ShieldCheck },
      { label: "Source IP", value: log.ip_address ?? "Not recorded", icon: Monitor },
    ]} />
    <div className="application-detail-layout">
      <aside className="application-detail-side">
        <article className="panel">
          <AdminDetailPanelHeader icon={ShieldCheck} eyebrow="Request" title="Request context" />
          <dl className="detail-list">
            <div><dt>Actor</dt><dd>{log.actor_id ?? "System"}</dd></div>
            <div><dt>Subject</dt><dd>{subject}</dd></div>
            <div><dt>Request ID</dt><dd><code>{log.request_id ?? "—"}</code></dd></div>
            <div><dt>IP address</dt><dd>{log.ip_address ?? "—"}</dd></div>
            <div><dt>User agent</dt><dd>{log.user_agent ?? "—"}</dd></div>
          </dl>
          <div className="button-row button-row--wrap">{log.links?.actor && can("users.view") ? <DetailLink to={log.links.actor}>View actor</DetailLink> : null}{log.links?.subject && (() => { const permission = { users: "users.view", organizations: "organizations.view", jobs: "jobs.view", applications: "applications.view", courses: "courses.view", billing: "billing.view", support: "support.view" }[log.links.subject.split("/")[2] as "users"]; return permission && can(permission); })() ? <DetailLink to={log.links.subject}>View subject</DetailLink> : null}{log.links?.support && can("support.view") ? <DetailLink to={log.links.support}>View support case</DetailLink> : null}</div>
          {typeof log.metadata.reason === "string" ? <p className="muted">Reason: {log.metadata.reason}</p> : null}
        </article>
      </aside>
      <div className="application-detail-main">
        <article className="panel">
          <AdminDetailPanelHeader icon={History} eyebrow="Change history" title="Recorded changes" description="Compare the values captured before and after this action." />
          <AuditChanges before={log.old_values} after={log.new_values} />
        </article>
        <article className="panel">
          <AdminDetailPanelHeader icon={FileJson} eyebrow="Additional context" title="Metadata" />
          <pre>{JSON.stringify(log.metadata, null, 2) ?? "No metadata recorded."}</pre>
        </article>
      </div>
    </div>
  </div>;
}
