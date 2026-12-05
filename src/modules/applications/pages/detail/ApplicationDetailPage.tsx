import { LocationText } from "@/shared/components/locations/LocationText";
import { BackLink } from "@/shared/components/navigation/RecordLink";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, BriefcaseBusiness, Building2, CalendarDays, Clock3, ContactRound, Eye, FileText, GraduationCap, History, LockKeyhole, Mail, MapPin, Phone, ShieldAlert, Sparkles, UserRound, ListChecks } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { applicationsApi, applicationAvatarSource, type AdminApplication } from "@/modules/applications/services/applicationsApi";
import { useAdminSession } from "@/modules/auth/context/sessionContext";
import { AdminPageHeader } from "@/shared/components/layout/AdminPageHeader";
import { AdminDetailHero, AdminDetailMetrics } from "@/shared/components/layout/AdminDetail";
import { ErrorState, LoadingState, EmptyState } from "@/shared/components/feedback/AsyncState";
import { ConfirmDialog } from "@/shared/components/feedback/ConfirmDialog";
import {formatDate} from "@/shared/utils/dates/formatDate";
import {humanize} from "@/shared/utils/text/humanize";
import { useReferenceLabels } from "@/shared/hooks/references/useReferenceLabels";

function candidateName(application: AdminApplication) {
  return application.applicant
    ? `${application.applicant.first_name} ${application.applicant.last_name}`
    : `Candidate #${application.applicant_id}`;
}

function candidateInitials(application: AdminApplication) {
  if (!application.applicant) return String(application.applicant_id).slice(-2);
  return `${application.applicant.first_name[0] ?? ""}${application.applicant.last_name[0] ?? ""}`.toUpperCase();
}

export function ApplicationDetailPage() {
  const { applicationId = "" } = useParams();
  const { can } = useAdminSession();
  const client = useQueryClient();
  const [target, setTarget] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [feedback, setFeedback] = useState("");
  const query = useQuery({ queryKey: ["admin-application", applicationId], queryFn: ({ signal }) => applicationsApi.detail(applicationId, signal), enabled: Boolean(applicationId) });
  const skills = useReferenceLabels("skills", query.data?.application.applicant?.profile?.skills.map((skill) => skill.skill_id) ?? []);
  const mutation = useMutation({
    mutationFn: () => applicationsApi.transition(applicationId, target ?? "", note),
    onSuccess: async () => {
      setTarget(null);
      setNote("");
      setFeedback("Administrative transition completed and the candidate notification was queued.");
      await client.invalidateQueries({ queryKey: ["admin-application", applicationId] });
    },
    onError: (error: Error) => setFeedback(error.message),
  });

  if (query.isPending) return <LoadingState label="Loading application…" />;
  if (query.error) return <ErrorState error={query.error} message={query.error.message} onRetry={() => void query.refetch()} />;

  const application = query.data.application;
  const applicant = application.applicant;
  const profile = applicant?.profile;
  const allowedTransitions = application.allowed_transitions ?? [];
  const milestones = [
    { label: "Applied", value: application.applied_at, icon: CalendarDays },
    { label: "Viewed", value: application.viewed_at, icon: Eye },
    { label: "Contact accessed", value: application.contacts_accessed_at, icon: ContactRound },
    { label: "Last updated", value: application.updated_at, icon: Clock3 },
  ];

  return <div className="record-detail">
    <AdminPageHeader
      eyebrow="Application oversight"
      title={application.job.title}
      description={`${candidateName(application)} · Application ${application.id}`}
      actions={<BackLink  to="/admin/applications">Back to applications</BackLink>}
    />

    <AdminDetailHero imageSource={applicationAvatarSource(application)} icon={UserRound} avatar={candidateInitials(application)} eyebrow="Candidate" title={candidateName(application)} description={profile?.headline || "Applicant profile attached to this vacancy"} status={application.status} reference={`Application #${application.id}`} meta={<>
      {applicant?.email ? <span><Mail size={14} />{applicant.email}</span> : null}
      {applicant?.phone ? <span><Phone size={14} />{applicant.phone}</span> : null}
      {profile?.city ? <span><MapPin size={14} /><LocationText countryId={profile.country_id} value={profile.city} /></span> : null}
    </>} />
    <AdminDetailMetrics items={milestones.map(({ label, value, icon }) => ({ label, icon, value: value ? formatDate(value, true) : "Not yet" }))} />

    <p className="privacy-notice application-privacy-notice"><LockKeyhole size={18} /><span><strong>Restricted candidate information</strong>{application.privacy_notice || "Use candidate information only for authorized application review and support work."}</span></p>
    {feedback ? <p aria-live="polite" className={feedback.startsWith("Administrative") ? "notice" : "form-error"}>{feedback}</p> : null}

    <div className="application-detail-layout">
      <aside className="application-detail-side">
        <article className="panel application-action-panel">
          <div className="panel__header"><div><p className="eyebrow">Governed action</p><h2>Update application status</h2><p>Every change records the administrator, reason, and candidate notification.</p></div><span className="application-panel-icon application-panel-icon--warning"><ShieldAlert size={20} /></span></div>
          {can("applications.change_status") ? allowedTransitions.length ? <div className="application-transition-list">
            {allowedTransitions.map((status) => <button className={status === "rejected" ? "button button--danger" : "button button--secondary"} key={status} onClick={() => { setTarget(status); setNote(""); setFeedback(""); }} type="button">Mark {humanize(status)}</button>)}
          </div> : <p className="application-panel-empty">No further status changes are available.</p> : <p className="application-panel-empty">You have read-only access to this application.</p>}
        </article>

        <article className="panel application-record-panel">
          <div className="panel__header"><div><p className="eyebrow">Record</p><h2>Application links</h2></div><span className="application-panel-icon"><FileText size={20} /></span></div>
          <nav className="application-record-links" aria-label="Related application records">
            <Link to={`/admin/users/${application.applicant_id}`}><span><UserRound size={17} /><span><strong>{candidateName(application)}</strong><small>Candidate account</small></span></span><span>Open <ArrowRight aria-hidden="true" size={15} /></span></Link>
            <Link to={`/admin/jobs/${application.job_id}`}><span><BriefcaseBusiness size={17} /><span><strong>{application.job.title}</strong><small>Job #{application.job_id}</small></span></span><span>Open <ArrowRight aria-hidden="true" size={15} /></span></Link>
            <Link to={`/admin/organizations/${application.organization_id}`}><span><Building2 size={17} /><span><strong>Organization #{application.organization_id}</strong><small>Hiring organization</small></span></span><span>Open <ArrowRight aria-hidden="true" size={15} /></span></Link>
          </nav>
          <dl className="application-record-meta">
            <div><dt>CV snapshot</dt><dd>File #{application.cv_file_id}</dd></div>
            <div><dt>Created</dt><dd>{formatDate(application.created_at, true)}</dd></div>
          </dl>
        </article>
      </aside>

      <div className="application-detail-main">
        <article className="panel application-profile-panel">
          <div className="panel__header"><div><p className="eyebrow">Candidate context</p><h2>Professional profile</h2></div><span className="application-panel-icon"><Sparkles size={20} /></span></div>
          {profile ? <>
            <div className="application-profile-summary">
              <div><span>Headline</span><strong>{profile.headline || "Not provided"}</strong></div>
              <div><span>Location</span><strong><LocationText countryId={profile.country_id} value={profile.city} /></strong></div>
              <div><span>Availability</span><strong>{profile.open_to_work ? "Open to work" : "Not marked open"}</strong></div>
            </div>
            {profile.professional_summary ? <p className="application-professional-summary">{profile.professional_summary}</p> : null}
            {profile.skills.length ? <div className="application-profile-section"><h3>Skills</h3><div className="application-skill-list">{profile.skills.map((skill) => <span key={skill.id}>{skills.label(skill.skill_id)}{skill.proficiency ? ` · ${humanize(skill.proficiency)}` : ""}{skill.years_experience !== null ? ` · ${skill.years_experience}y` : ""}</span>)}</div>{skills.isError ? <p className="caption">Skill names could not be loaded. <button className="text-link" type="button" onClick={() => void skills.refetch()}>Retry labels</button></p> : null}</div> : null}
            {profile.experiences.length ? <div className="application-profile-section"><h3><BriefcaseBusiness size={16} /> Experience</h3><div className="application-profile-entries">{profile.experiences.map((experience) => <div key={experience.id}><strong>{experience.title}</strong><span>{experience.company}{experience.city || experience.country_id ? <> · <LocationText countryId={experience.country_id} value={experience.city} /></> : null}</span><small>{formatDate(experience.start_date)} – {experience.is_current ? "Present" : formatDate(experience.end_date)}</small></div>)}</div></div> : null}
            {profile.education.length ? <div className="application-profile-section"><h3><GraduationCap size={16} /> Education</h3><div className="application-profile-entries">{profile.education.map((education) => <div key={education.id}><strong>{education.degree}</strong><span>{education.institution}{education.field_of_study ? ` · ${education.field_of_study}` : ""}</span>{education.city || education.country_id ? <span><LocationText countryId={education.country_id} value={education.city} /></span> : null}<small>{formatDate(education.start_date)} – {education.is_current ? "Present" : formatDate(education.end_date)}</small></div>)}</div></div> : null}
          </> : <EmptyState icon={UserRound} size="compact" message="No professional profile snapshot is available." />}
        </article>

        <article className="panel application-copy-panel">
          <div className="panel__header"><div><p className="eyebrow">Candidate statement</p><h2>Cover letter</h2></div><span className="application-panel-icon"><FileText size={20} /></span></div>
          {application.cover_letter ? <p className="content-copy">{application.cover_letter}</p> : <EmptyState icon={FileText} size="compact" message="No cover letter supplied." />}
        </article>

        <article className="panel application-answers-panel">
          <div className="panel__header"><div><p className="eyebrow">Job questions</p><h2>Screening answers</h2></div><span className="application-panel-icon"><BriefcaseBusiness size={20} /></span></div>
          {application.answers?.length ? <div className="answer-grid application-answer-grid">{application.answers.map((answer, index) => <div key={answer.question_id}><span>Question {index + 1}{answer.required ? " · Required" : ""}</span><strong>{answer.prompt}</strong><p>{answer.answer || "No answer"}</p></div>)}</div> : <EmptyState icon={ListChecks} size="compact" message="No screening questions were attached to this application." />}
        </article>

        <article className="panel application-history-panel">
          <div className="panel__header"><div><p className="eyebrow">Audit trail</p><h2>Status history</h2></div><span className="application-panel-icon"><History size={20} /></span></div>
          {application.history?.length ? <div className="timeline application-timeline">{application.history.map((entry) => <div className="timeline__item" key={entry.id}><span className={entry.admin_override ? "timeline__marker--admin" : ""} /><div><strong>{humanize(entry.from_status)} → {humanize(entry.to_status)}</strong>{entry.admin_override ? <b>Administrator intervention</b> : null}<p>{entry.note ?? "No note recorded"}</p><small>{formatDate(entry.occurred_at, true)}{entry.actor_id ? ` · Actor #${entry.actor_id}` : " · System"}</small></div></div>)}</div> : <EmptyState icon={History} size="compact" message="No status history has been recorded." />}
        </article>
      </div>
    </div>

    <ConfirmDialog state={target ? { title: `Mark application ${humanize(target)}?`, message: "This creates a distinct administrator history entry, an audit event, and the normal candidate notification.", confirmLabel: `Mark ${humanize(target)}`, tone: target === "rejected" ? "danger" : "primary", requireReason: true } : null} reason={note} onReasonChange={setNote} busy={mutation.isPending} onCancel={() => setTarget(null)} onConfirm={() => mutation.mutate()} />
  </div>;
}
