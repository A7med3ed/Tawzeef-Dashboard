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
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

function candidateName(application: AdminApplication) {
  return application.applicant
    ? `${application.applicant.first_name} ${application.applicant.last_name}`
    : tr("applications:applicationsPage.candidateId", { applicant_id: application.applicant_id });
}

function candidateInitials(application: AdminApplication) {
  if (!application.applicant) return String(application.applicant_id).slice(-2);
  return `${application.applicant.first_name[0] ?? ""}${application.applicant.last_name[0] ?? ""}`.toUpperCase();
}

export function ApplicationDetailPage() {
  useT();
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
      setFeedback(tr("applications:applicationDetailPage.administrativeTransitionCompletedAndTheCandidate"));
      await client.invalidateQueries({ queryKey: ["admin-application", applicationId] });
    },
    onError: (error: Error) => setFeedback(error.message),
  });

  if (query.isPending) return <LoadingState layout="detail" label={tr("applications:applicationDetailPage.loadingApplication")} />;
  if (query.error) return <ErrorState error={query.error} message={query.error.message} onRetry={() => void query.refetch()} />;

  const application = query.data.application;
  const applicant = application.applicant;
  const profile = applicant?.profile;
  const allowedTransitions = application.allowed_transitions ?? [];
  const milestones = [
    { label: tr("applications:applicationDetailPage.applied"), value: application.applied_at, icon: CalendarDays },
    { label: tr("applications:applicationDetailPage.viewed"), value: application.viewed_at, icon: Eye },
    { label: tr("applications:applicationDetailPage.contactAccessed"), value: application.contacts_accessed_at, icon: ContactRound },
    { label: tr("applications:applicationDetailPage.lastUpdated"), value: application.updated_at, icon: Clock3 },
  ];

  return <div className="record-detail">
    <AdminPageHeader
      eyebrow={tr("applications:applicationDetailPage.applicationOversight")}
      title={application.job.title}
      description={tr("applications:applicationDetailPage.application", { value: candidateName(application), id: application.id })}
      actions={<BackLink  to="/admin/applications">{tr("applications:applicationDetailPage.backToApplications")}</BackLink>}
    />

    <AdminDetailHero imageSource={applicationAvatarSource(application)} icon={UserRound} avatar={candidateInitials(application)} eyebrow={tr("applications:applicationDetailPage.candidate")} title={candidateName(application)} description={profile?.headline || tr("applications:applicationDetailPage.applicantProfileAttachedToThisVacancy")} status={application.status} reference={tr("applications:applicationDetailPage.reference", { id: application.id })} meta={<>
      {applicant?.email ? <span><Mail size={14} />{applicant.email}</span> : null}
      {applicant?.phone ? <span><Phone size={14} />{applicant.phone}</span> : null}
      {profile?.city ? <span><MapPin size={14} /><LocationText countryId={profile.country_id} value={profile.city} /></span> : null}
    </>} />
    <AdminDetailMetrics items={milestones.map(({ label, value, icon }) => ({ label, icon, value: value ? formatDate(value, true) : tr("applications:applicationDetailPage.notYet") }))} />

    <p className="privacy-notice application-privacy-notice"><LockKeyhole size={18} /><span><strong>{tr("applications:applicationDetailPage.restrictedCandidateInformation")}</strong>{application.privacy_notice || tr("applications:applicationDetailPage.useCandidateInformationOnlyForAuthorized")}</span></p>
    {feedback ? <p aria-live="polite" className={feedback.startsWith("Administrative") ? "notice" : "form-error"}>{feedback}</p> : null}

    <div className="application-detail-layout">
      <aside className="application-detail-side">
        <article className="panel application-action-panel">
          <div className="panel__header"><div><p className="eyebrow">{tr("applications:applicationDetailPage.governedAction")}</p><h2>{tr("applications:applicationDetailPage.updateApplicationStatus")}</h2><p>{tr("applications:applicationDetailPage.everyChangeRecordsTheAdministratorReason")}</p></div><span className="application-panel-icon application-panel-icon--warning"><ShieldAlert size={20} /></span></div>
          {can("applications.change_status") ? allowedTransitions.length ? <div className="application-transition-list">
            {allowedTransitions.map((status) => <button className={status === "rejected" ? "button button--danger" : "button button--secondary"} key={status} onClick={() => { setTarget(status); setNote(""); setFeedback(""); }} type="button">{tr("applications:applicationDetailPage.mark", { value: humanize(status) })}</button>)}
          </div> : <p className="application-panel-empty">{tr("applications:applicationDetailPage.noFurtherStatusChangesAreAvailable")}</p> : <p className="application-panel-empty">{tr("applications:applicationDetailPage.youHaveReadOnlyAccessTo")}</p>}
        </article>

        <article className="panel application-record-panel">
          <div className="panel__header"><div><p className="eyebrow">{tr("applications:applicationDetailPage.record")}</p><h2>{tr("applications:applicationDetailPage.applicationLinks")}</h2></div><span className="application-panel-icon"><FileText size={20} /></span></div>
          <nav className="application-record-links" aria-label={tr("applications:applicationDetailPage.relatedApplicationRecords")}>
            <Link to={`/admin/users/${application.applicant_id}`}><span><UserRound size={17} /><span><strong>{candidateName(application)}</strong><small>{tr("applications:applicationDetailPage.candidateAccount")}</small></span></span><span>{tr("applications:applicationDetailPage.open")}{" "}<ArrowRight aria-hidden="true" size={15} /></span></Link>
            <Link to={`/admin/jobs/${application.job_id}`}><span><BriefcaseBusiness size={17} /><span><strong>{application.job.title}</strong><small>{tr("applications:applicationDetailPage.job", { job_id: application.job_id })}</small></span></span><span>{tr("applications:applicationDetailPage.open")}{" "}<ArrowRight aria-hidden="true" size={15} /></span></Link>
            <Link to={`/admin/organizations/${application.organization_id}`}><span><Building2 size={17} /><span><strong>{tr("applications:applicationDetailPage.organization", { organization_id: application.organization_id })}</strong><small>{tr("applications:applicationDetailPage.hiringOrganization")}</small></span></span><span>{tr("applications:applicationDetailPage.open")}{" "}<ArrowRight aria-hidden="true" size={15} /></span></Link>
          </nav>
          <dl className="application-record-meta">
            <div><dt>{tr("applications:applicationDetailPage.cvSnapshot")}</dt><dd>{tr("applications:applicationDetailPage.file", { cv_file_id: application.cv_file_id })}</dd></div>
            <div><dt>{tr("applications:applicationDetailPage.created")}</dt><dd>{formatDate(application.created_at, true)}</dd></div>
          </dl>
        </article>
      </aside>

      <div className="application-detail-main">
        <article className="panel application-profile-panel">
          <div className="panel__header"><div><p className="eyebrow">{tr("applications:applicationDetailPage.candidateContext")}</p><h2>{tr("applications:applicationDetailPage.professionalProfile")}</h2></div><span className="application-panel-icon"><Sparkles size={20} /></span></div>
          {profile ? <>
            <div className="application-profile-summary">
              <div><span>{tr("applications:applicationDetailPage.headline")}</span><strong>{profile.headline || tr("applications:applicationDetailPage.notProvided")}</strong></div>
              <div><span>{tr("applications:applicationDetailPage.location")}</span><strong><LocationText countryId={profile.country_id} value={profile.city} /></strong></div>
              <div><span>{tr("applications:applicationDetailPage.availability")}</span><strong>{profile.open_to_work ? tr("applications:applicationDetailPage.openToWork") : tr("applications:applicationDetailPage.notMarkedOpen")}</strong></div>
            </div>
            {profile.professional_summary ? <p className="application-professional-summary">{profile.professional_summary}</p> : null}
            {profile.skills.length ? <div className="application-profile-section"><h3>{tr("applications:applicationDetailPage.skills")}</h3><div className="application-skill-list">{profile.skills.map((skill) => <span key={skill.id}>{skills.label(skill.skill_id)}{skill.proficiency ? ` · ${humanize(skill.proficiency)}` : ""}{skill.years_experience !== null ? tr("applications:applicationDetailPage.y", { years_experience: skill.years_experience }) : ""}</span>)}</div>{skills.isError ? <p className="caption">{tr("applications:applicationDetailPage.skillNamesCouldNotBeLoaded")}{" "}<button className="text-link" type="button" onClick={() => void skills.refetch()}>{tr("applications:applicationDetailPage.retryLabels")}</button></p> : null}</div> : null}
            {profile.experiences.length ? <div className="application-profile-section"><h3><BriefcaseBusiness size={16} />{" "}{tr("applications:applicationDetailPage.experience")}</h3><div className="application-profile-entries">{profile.experiences.map((experience) => <div key={experience.id}><strong>{experience.title}</strong><span>{experience.company}{experience.city || experience.country_id ? <> · <LocationText countryId={experience.country_id} value={experience.city} /></> : null}</span><small>{formatDate(experience.start_date)} – {experience.is_current ? tr("applications:applicationDetailPage.present") : formatDate(experience.end_date)}</small></div>)}</div></div> : null}
            {profile.education.length ? <div className="application-profile-section"><h3><GraduationCap size={16} />{" "}{tr("applications:applicationDetailPage.education")}</h3><div className="application-profile-entries">{profile.education.map((education) => <div key={education.id}><strong>{education.degree}</strong><span>{education.institution}{education.field_of_study ? ` · ${education.field_of_study}` : ""}</span>{education.city || education.country_id ? <span><LocationText countryId={education.country_id} value={education.city} /></span> : null}<small>{formatDate(education.start_date)} – {education.is_current ? tr("applications:applicationDetailPage.present") : formatDate(education.end_date)}</small></div>)}</div></div> : null}
          </> : <EmptyState icon={UserRound} size="compact" message={tr("applications:applicationDetailPage.noProfessionalProfileSnapshotIsAvailable")} />}
        </article>

        <article className="panel application-copy-panel">
          <div className="panel__header"><div><p className="eyebrow">{tr("applications:applicationDetailPage.candidateStatement")}</p><h2>{tr("applications:applicationDetailPage.coverLetter")}</h2></div><span className="application-panel-icon"><FileText size={20} /></span></div>
          {application.cover_letter ? <p className="content-copy">{application.cover_letter}</p> : <EmptyState icon={FileText} size="compact" message={tr("applications:applicationDetailPage.noCoverLetterSupplied")} />}
        </article>

        <article className="panel application-answers-panel">
          <div className="panel__header"><div><p className="eyebrow">{tr("applications:applicationDetailPage.jobQuestions")}</p><h2>{tr("applications:applicationDetailPage.screeningAnswers")}</h2></div><span className="application-panel-icon"><BriefcaseBusiness size={20} /></span></div>
          {application.answers?.length ? <div className="answer-grid application-answer-grid">{application.answers.map((answer, index) => <div key={answer.question_id}><span>{tr("applications:applicationDetailPage.question", { value: index + 1, value2: answer.required ? tr("applications:applicationDetailPage.required") : "" })}</span><strong>{answer.prompt}</strong><p>{answer.answer || tr("applications:applicationDetailPage.noAnswer")}</p></div>)}</div> : <EmptyState icon={ListChecks} size="compact" message={tr("applications:applicationDetailPage.noScreeningQuestionsWereAttachedTo")} />}
        </article>

        <article className="panel application-history-panel">
          <div className="panel__header"><div><p className="eyebrow">{tr("applications:applicationDetailPage.auditTrail")}</p><h2>{tr("applications:applicationDetailPage.statusHistory")}</h2></div><span className="application-panel-icon"><History size={20} /></span></div>
          {application.history?.length ? <div className="timeline application-timeline">{application.history.map((entry) => <div className="timeline__item" key={entry.id}><span className={entry.admin_override ? "timeline__marker--admin" : ""} /><div><strong>{humanize(entry.from_status)} → {humanize(entry.to_status)}</strong>{entry.admin_override ? <b>{tr("applications:applicationDetailPage.administratorIntervention")}</b> : null}<p>{entry.note ?? tr("applications:applicationDetailPage.noNoteRecorded")}</p><small>{formatDate(entry.occurred_at, true)}{entry.actor_id ? tr("applications:applicationDetailPage.actor", { actor_id: entry.actor_id }) : tr("applications:applicationDetailPage.system")}</small></div></div>)}</div> : <EmptyState icon={History} size="compact" message={tr("applications:applicationDetailPage.noStatusHistoryHasBeenRecorded")} />}
        </article>
      </div>
    </div>

    <ConfirmDialog state={target ? { title: tr("applications:applicationDetailPage.markApplication", { value: humanize(target) }), message: tr("applications:applicationDetailPage.thisCreatesADistinctAdministratorHistory"), confirmLabel: tr("applications:applicationDetailPage.mark", { value: humanize(target) }), tone: target === "rejected" ? "danger" : "primary", requireReason: true } : null} reason={note} onReasonChange={setNote} busy={mutation.isPending} onCancel={() => setTarget(null)} onConfirm={() => mutation.mutate()} />
  </div>;
}
