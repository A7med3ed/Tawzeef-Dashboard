import { LocationText } from "@/shared/components/locations/LocationText";
import { DetailLink, BackLink } from "@/shared/components/navigation/RecordLink";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, BriefcaseBusiness, Building2, CalendarDays, Clock3, MapPin, Pause, Send, ShieldCheck, Trash2, Users, XCircle, ListChecks } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAdminSession } from "@/modules/auth/context/sessionContext";
import { jobsApi } from "@/modules/jobs/services/jobsApi";
import { AdminPageHeader } from "@/shared/components/layout/AdminPageHeader";
import { AdminDetailHero, AdminDetailMetrics, AdminDetailPanelHeader } from "@/shared/components/layout/AdminDetail";
import { ErrorState, LoadingState, EmptyState } from "@/shared/components/feedback/AsyncState";
import { ConfirmDialog, type ConfirmDialogState } from "@/shared/components/feedback/ConfirmDialog";
import { StatusPill } from "@/shared/components/records/StatusPill";
import {formatDate} from "@/shared/utils/dates/formatDate";
import {humanize} from "@/shared/utils/text/humanize";
import { useReferenceLabels } from "@/shared/hooks/references/useReferenceLabels";

type Pending = { dialog: ConfirmDialogState; run: (code: string, reason: string) => Promise<unknown>; remove?: boolean } | null;

export function JobDetailPage() {
  const { jobId = "" } = useParams(); const navigate = useNavigate(); const client = useQueryClient(); const { can } = useAdminSession();
  const [pending, setPending] = useState<Pending>(null); const [reason, setReason] = useState(""); const [reasonCode, setReasonCode] = useState("other"); const [feedback, setFeedback] = useState("");
  const query = useQuery({ queryKey: ["admin-job", jobId], queryFn: ({ signal }) => jobsApi.detail(jobId, signal), enabled: Boolean(jobId) });
  const skills = useReferenceLabels("skills", query.data?.job.skill_ids ?? []);
  const options = useQuery({ queryKey: ["job-moderation-options"], queryFn: ({ signal }) => jobsApi.moderationOptions(signal), enabled: can("jobs.override") });
  const mutation = useMutation({ mutationFn: ({ run }: { run: (code: string, note: string) => Promise<unknown> }) => run(reasonCode, reason), onSuccess: async () => { const remove = pending?.remove; setPending(null); setReason(""); setFeedback("Action completed and recorded in the audit trail."); await client.invalidateQueries({ queryKey: ["admin-job", jobId] }); if (remove) navigate("/admin/jobs"); }, onError: (error: Error) => setFeedback(error.message) });
  if (query.isPending) return <LoadingState label="Loading job…" />; if (query.error) return <ErrorState error={query.error} message={query.error.message} onRetry={() => void query.refetch()} />;
  const job = query.data.job; const reasonOptions = options.data?.items ?? [{ value: "other", label: "Other" }];
  const ask = (dialog: ConfirmDialogState, run: (code: string, note: string) => Promise<unknown>, remove = false) => { setFeedback(""); setReason(""); setReasonCode("other"); setPending({ dialog: { ...dialog, reasonOptions }, run, remove }); };
  return <div className="record-detail">
    <AdminPageHeader eyebrow="Job moderation" title={job.title} description={`${job.organization.name} · ${humanize(job.status)}`} actions={<BackLink  to="/admin/jobs">Back to jobs</BackLink>} />
    <AdminDetailHero icon={BriefcaseBusiness} eyebrow="Vacancy" title={job.title} description={job.organization.name} status={job.deleted_at ? "deleted" : job.status} reference={`Job ${job.id}`} meta={<><span><MapPin size={14} /><LocationText countryId={job.country_id} value={job.city} fallback={humanize(job.workplace_type)} /></span><span><BriefcaseBusiness size={14} />{humanize(job.employment_type)}</span></>} />
    <AdminDetailMetrics items={[
      { label: "Applications", value: job.application_summary?.total ?? 0, icon: Send },
      { label: "Openings", value: job.vacancy_count, icon: Users },
      { label: "Deadline", value: formatDate(job.application_deadline), icon: CalendarDays },
      { label: "Last updated", value: formatDate(job.updated_at, true), icon: Clock3 },
    ]} />
    {feedback ? <p className={feedback.startsWith("Action") ? "notice" : "form-error"}>{feedback}</p> : null}
    <div className="application-detail-layout">
      <aside className="application-detail-side">
      <article className="panel"><AdminDetailPanelHeader icon={ShieldCheck} eyebrow="Governed action" title="Moderation controls" description="Permanently closed jobs cannot be reopened. Record a reason for each change." warning /><div className="button-row button-row--wrap">
        {can("jobs.override") && job.allowed_actions?.pause ? <button className="button button--warning" onClick={() => ask({ title: "Pause this vacancy?", message: "The vacancy stops accepting new applications until the employer republishes it.", confirmLabel: "Pause vacancy", requireReason: true }, (code, note) => jobsApi.pause(job.id, code, note))} type="button"><Pause size={17} /> Pause</button> : null}
        {can("jobs.override") && job.allowed_actions?.close ? <button className="button button--danger" onClick={() => ask({ title: "Close this vacancy permanently?", message: "This job cannot be reopened after closing. Existing applications remain available for review.", confirmLabel: "Close vacancy", tone: "danger", requireReason: true }, (code, note) => jobsApi.close(job.id, code, note))} type="button"><XCircle size={17} /> Close</button> : null}
        {can("jobs.override") && job.allowed_actions?.permanent_delete ? <button className="button button--danger" onClick={() => ask({ title: "Permanently delete this vacancy?", message: "This soft-deleted vacancy has no applications. This operation cannot be undone.", confirmLabel: "Delete permanently", tone: "danger" }, () => jobsApi.remove(job.id), true)} type="button"><Trash2 size={17} /> Delete permanently</button> : null}
      </div></article>
      <article className="panel"><div className="panel__header"><h2>Vacancy</h2><StatusPill value={job.deleted_at ? "deleted" : job.status} /></div><dl className="detail-list"><div><dt>ID</dt><dd><code>{job.id}</code></dd></div><div><dt>Employment</dt><dd>{humanize(job.employment_type)}</dd></div><div><dt>Workplace</dt><dd>{humanize(job.workplace_type)}</dd></div><div><dt>Experience</dt><dd>{humanize(job.experience_level)} · {job.experience_years}{job.experience_years_max ? `–${job.experience_years_max}` : "+"} years</dd></div><div><dt>Deadline</dt><dd>{formatDate(job.application_deadline, true)}</dd></div><div><dt>Openings</dt><dd>{job.vacancy_count}</dd></div></dl></article>
      <article className="panel"><div className="panel__header"><h2>Company context</h2><Building2 /></div><dl className="detail-list"><div><dt>Organization</dt><dd><Link className="text-link" to={`/admin/organizations/${job.organization.id}`}>{job.organization.name}</Link></dd></div><div><dt>Verification</dt><dd>{job.organization.verified ? "Verified" : "Not verified"}</dd></div><div><dt>Trust</dt><dd>{job.organization.trusted ? "Trusted" : "Standard"}</dd></div><div><dt>Lifecycle</dt><dd>{job.organization.active ? "Active" : "Restricted"}</dd></div></dl></article>
      </aside><div className="application-detail-main">
      <article className="panel"><AdminDetailPanelHeader icon={BriefcaseBusiness} eyebrow="Vacancy context" title="Content" /><p className="content-copy">{job.description}</p>{job.requirements ? <><h3>Requirements</h3><p className="content-copy">{job.requirements}</p></> : null}<div className="application-skill-list">{job.skill_ids.map((id) => <span key={id}>{skills.label(id)}</span>)}</div>{skills.isError ? <p className="caption" role="status">Skill names could not be loaded. <button className="text-link" type="button" onClick={() => void skills.refetch()}>Retry labels</button></p> : null}</article>
      <article className="panel"><AdminDetailPanelHeader icon={Send} eyebrow="Candidate activity" title="Applications" /><div className="billing-summary">{Object.entries(job.application_summary?.by_status ?? {}).map(([status, count]) => <div key={status}><span>{humanize(status)}</span><strong>{count}</strong></div>)}</div><DetailLink  to={`/admin/applications?job_id=${job.id}`}>Open applications</DetailLink></article>
      <article className="panel"><AdminDetailPanelHeader icon={BriefcaseBusiness} eyebrow="Job questions" title="Screening questions" />{job.questions.length ? <div className="stack-list">{job.questions.map((question) => <div className="queue-item" key={question.id}><span><strong>{question.prompt}</strong><small>{humanize(question.type)}{question.required ? " · Required" : ""}</small></span></div>)}</div> : <EmptyState icon={ListChecks} size="compact" message="No screening questions." />}</article>
      <article className="panel panel--wide"><div className="panel__header"><div><h2>Status history</h2><p>Administrative reasons remain distinct from employer lifecycle changes.</p></div><AlertTriangle /></div><div className="timeline">{job.history?.map((entry) => <div className="timeline__item" key={entry.id}><span /><div><strong>{humanize(entry.from_status)} → {humanize(entry.to_status)}</strong><p>{entry.reason ?? "No reason recorded"}</p><small>{entry.reason_code ? humanize(entry.reason_code) + " · " : ""}{formatDate(entry.occurred_at, true)}{entry.actor_id ? ` · Actor #${entry.actor_id}` : " · System"}</small></div></div>)}</div></article>
      </div>
    </div>
    <ConfirmDialog state={pending?.dialog ?? null} reason={reason} onReasonChange={setReason} reasonCode={reasonCode} onReasonCodeChange={setReasonCode} busy={mutation.isPending} onCancel={() => setPending(null)} onConfirm={() => { if (pending) mutation.mutate({ run: pending.run }); }} />
  </div>;
}
