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
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";


type Pending = { dialog: ConfirmDialogState; run: (code: string, reason: string) => Promise<unknown>; remove?: boolean } | null;

export function JobDetailPage() {
  useT();
  const { jobId = "" } = useParams(); const navigate = useNavigate(); const client = useQueryClient(); const { can } = useAdminSession();
  const [pending, setPending] = useState<Pending>(null); const [reason, setReason] = useState(""); const [reasonCode, setReasonCode] = useState("other"); const [feedback, setFeedback] = useState("");
  const query = useQuery({ queryKey: ["admin-job", jobId], queryFn: ({ signal }) => jobsApi.detail(jobId, signal), enabled: Boolean(jobId) });
  const skills = useReferenceLabels("skills", query.data?.job.skill_ids ?? []);
  const options = useQuery({ queryKey: ["job-moderation-options"], queryFn: ({ signal }) => jobsApi.moderationOptions(signal), enabled: can("jobs.override") });
  const mutation = useMutation({ mutationFn: ({ run }: { run: (code: string, note: string) => Promise<unknown> }) => run(reasonCode, reason), onSuccess: async () => { const remove = pending?.remove; setPending(null); setReason(""); setFeedback(tr("jobs:jobDetailPage.actionCompletedAndRecordedInThe")); await client.invalidateQueries({ queryKey: ["admin-job", jobId] }); if (remove) navigate("/admin/jobs"); }, onError: (error: Error) => setFeedback(error.message) });
  if (query.isPending) return <LoadingState layout="detail" label={tr("jobs:jobDetailPage.loadingJob")} />; if (query.error) return <ErrorState error={query.error} message={query.error.message} onRetry={() => void query.refetch()} />;
  const job = query.data.job; const reasonOptions = options.data?.items ?? [{ value: "other", label: tr("jobs:jobDetailPage.other") }];
  const ask = (dialog: ConfirmDialogState, run: (code: string, note: string) => Promise<unknown>, remove = false) => { setFeedback(""); setReason(""); setReasonCode("other"); setPending({ dialog: { ...dialog, reasonOptions }, run, remove }); };
  return <div className="record-detail">
    <AdminPageHeader eyebrow={tr("jobs:jobDetailPage.jobModeration")} title={job.title} description={`${job.organization.name} · ${humanize(job.status)}`} actions={<BackLink  to="/admin/jobs">{tr("jobs:jobDetailPage.backToJobs")}</BackLink>} />
    <AdminDetailHero icon={BriefcaseBusiness} eyebrow={tr("jobs:jobDetailPage.vacancy")} title={job.title} description={job.organization.name} status={job.deleted_at ? "deleted" : job.status} reference={tr("jobs:jobDetailPage.reference", { id: job.id })} meta={<><span><MapPin size={14} /><LocationText countryId={job.country_id} value={job.city} fallback={humanize(job.workplace_type)} /></span><span><BriefcaseBusiness size={14} />{humanize(job.employment_type)}</span></>} />
    <AdminDetailMetrics items={[
      { label: tr("jobs:jobDetailPage.applications"), value: job.application_summary?.total ?? 0, icon: Send },
      { label: tr("jobs:jobDetailPage.openings"), value: job.vacancy_count, icon: Users },
      { label: tr("jobs:jobDetailPage.deadline"), value: formatDate(job.application_deadline), icon: CalendarDays },
      { label: tr("jobs:jobDetailPage.lastUpdated"), value: formatDate(job.updated_at, true), icon: Clock3 },
    ]} />
    {feedback ? <p className={feedback.startsWith("Action") ? "notice" : "form-error"}>{feedback}</p> : null}
    <div className="application-detail-layout">
      <aside className="application-detail-side">
      <article className="panel"><AdminDetailPanelHeader icon={ShieldCheck} eyebrow={tr("jobs:jobDetailPage.governedAction")} title={tr("jobs:jobDetailPage.moderationControls")} description={tr("jobs:jobDetailPage.permanentlyClosedJobsCannotBeReopened")} warning /><div className="button-row button-row--wrap">
        {can("jobs.override") && job.allowed_actions?.pause ? <button className="button button--warning" onClick={() => ask({ title: tr("jobs:jobDetailPage.pauseThisVacancy"), message: tr("jobs:jobDetailPage.theVacancyStopsAcceptingNewApplications"), confirmLabel: tr("jobs:jobDetailPage.pauseVacancy"), requireReason: true }, (code, note) => jobsApi.pause(job.id, code, note))} type="button"><Pause size={17} />{" "}{tr("jobs:jobDetailPage.pause")}</button> : null}
        {can("jobs.override") && job.allowed_actions?.close ? <button className="button button--danger" onClick={() => ask({ title: tr("jobs:jobDetailPage.closeThisVacancyPermanently"), message: tr("jobs:jobDetailPage.thisJobCannotBeReopenedAfter"), confirmLabel: tr("jobs:jobDetailPage.closeVacancy"), tone: "danger", requireReason: true }, (code, note) => jobsApi.close(job.id, code, note))} type="button"><XCircle size={17} />{" "}{tr("jobs:jobDetailPage.close")}</button> : null}
        {can("jobs.override") && job.allowed_actions?.permanent_delete ? <button className="button button--danger" onClick={() => ask({ title: tr("jobs:jobDetailPage.permanentlyDeleteThisVacancy"), message: tr("jobs:jobDetailPage.thisSoftDeletedVacancyHasNo"), confirmLabel: tr("jobs:jobDetailPage.deletePermanently"), tone: "danger" }, () => jobsApi.remove(job.id), true)} type="button"><Trash2 size={17} />{" "}{tr("jobs:jobDetailPage.deletePermanently")}</button> : null}
      </div></article>
      <article className="panel"><div className="panel__header"><h2>{tr("jobs:jobDetailPage.vacancy")}</h2><StatusPill value={job.deleted_at ? "deleted" : job.status} /></div><dl className="detail-list"><div><dt>{tr("jobs:jobDetailPage.id")}</dt><dd><code>{job.id}</code></dd></div><div><dt>{tr("jobs:jobDetailPage.employment")}</dt><dd>{humanize(job.employment_type)}</dd></div><div><dt>{tr("jobs:jobDetailPage.workplace")}</dt><dd>{humanize(job.workplace_type)}</dd></div><div><dt>{tr("jobs:jobDetailPage.experience")}</dt><dd>{tr("jobs:jobDetailPage.years", { value: humanize(job.experience_level), experience_years: job.experience_years, value2: job.experience_years_max ? `–${job.experience_years_max}` : "+" })}</dd></div><div><dt>{tr("jobs:jobDetailPage.deadline")}</dt><dd>{formatDate(job.application_deadline, true)}</dd></div><div><dt>{tr("jobs:jobDetailPage.openings")}</dt><dd>{job.vacancy_count}</dd></div></dl></article>
      <article className="panel"><div className="panel__header"><h2>{tr("jobs:jobDetailPage.companyContext")}</h2><Building2 /></div><dl className="detail-list"><div><dt>{tr("jobs:jobDetailPage.organization")}</dt><dd><Link className="text-link" to={`/admin/organizations/${job.organization.id}`}>{job.organization.name}</Link></dd></div><div><dt>{tr("jobs:jobDetailPage.verification")}</dt><dd>{job.organization.verified ? tr("jobs:jobDetailPage.verified") : tr("jobs:jobDetailPage.notVerified")}</dd></div><div><dt>{tr("jobs:jobDetailPage.trust")}</dt><dd>{job.organization.trusted ? tr("jobs:jobDetailPage.trusted") : tr("jobs:jobDetailPage.standard")}</dd></div><div><dt>{tr("jobs:jobDetailPage.lifecycle")}</dt><dd>{job.organization.active ? tr("jobs:jobDetailPage.active") : tr("jobs:jobDetailPage.restricted")}</dd></div></dl></article>
      </aside><div className="application-detail-main">
      <article className="panel"><AdminDetailPanelHeader icon={BriefcaseBusiness} eyebrow={tr("jobs:jobDetailPage.vacancyContext")} title={tr("jobs:jobDetailPage.content")} /><p className="content-copy">{job.description}</p>{job.requirements ? <><h3>{tr("jobs:jobDetailPage.requirements")}</h3><p className="content-copy">{job.requirements}</p></> : null}<div className="application-skill-list">{job.skill_ids.map((id) => <span key={id}>{skills.label(id)}</span>)}</div>{skills.isError ? <p className="caption" role="status">{tr("jobs:jobDetailPage.skillNamesCouldNotBeLoaded")}{" "}<button className="text-link" type="button" onClick={() => void skills.refetch()}>{tr("jobs:jobDetailPage.retryLabels")}</button></p> : null}</article>
      <article className="panel"><AdminDetailPanelHeader icon={Send} eyebrow={tr("jobs:jobDetailPage.candidateActivity")} title={tr("jobs:jobDetailPage.applications")} /><div className="billing-summary">{Object.entries(job.application_summary?.by_status ?? {}).map(([status, count]) => <div key={status}><span>{humanize(status)}</span><strong>{count}</strong></div>)}</div><DetailLink  to={`/admin/applications?job_id=${job.id}`}>{tr("jobs:jobDetailPage.openApplications")}</DetailLink></article>
      <article className="panel"><AdminDetailPanelHeader icon={BriefcaseBusiness} eyebrow={tr("jobs:jobDetailPage.jobQuestions")} title={tr("jobs:jobDetailPage.screeningQuestions")} />{job.questions.length ? <div className="stack-list">{job.questions.map((question) => <div className="queue-item" key={question.id}><span><strong>{question.prompt}</strong><small>{humanize(question.type)}{question.required ? tr("jobs:jobDetailPage.required") : ""}</small></span></div>)}</div> : <EmptyState icon={ListChecks} size="compact" message={tr("jobs:jobDetailPage.noScreeningQuestions")} />}</article>
      <article className="panel panel--wide"><div className="panel__header"><div><h2>{tr("jobs:jobDetailPage.statusHistory")}</h2><p>{tr("jobs:jobDetailPage.administrativeReasonsRemainDistinctFromEmployer")}</p></div><AlertTriangle /></div><div className="timeline">{job.history?.map((entry) => <div className="timeline__item" key={entry.id}><span /><div><strong>{humanize(entry.from_status)} → {humanize(entry.to_status)}</strong><p>{entry.reason ?? tr("jobs:jobDetailPage.noReasonRecorded")}</p><small>{entry.reason_code ? humanize(entry.reason_code) + " · " : ""}{formatDate(entry.occurred_at, true)}{entry.actor_id ? tr("jobs:jobDetailPage.actor", { actor_id: entry.actor_id }) : tr("jobs:jobDetailPage.system")}</small></div></div>)}</div></article>
      </div>
    </div>
    <ConfirmDialog state={pending?.dialog ?? null} reason={reason} onReasonChange={setReason} reasonCode={reasonCode} onReasonCodeChange={setReasonCode} busy={mutation.isPending} onCancel={() => setPending(null)} onConfirm={() => { if (pending) mutation.mutate({ run: pending.run }); }} />
  </div>;
}
