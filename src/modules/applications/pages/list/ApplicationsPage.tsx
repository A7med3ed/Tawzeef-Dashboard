import { formatNumber } from "@/i18n/format";
import { type AdminApplication } from "@/modules/applications/services/applicationsApi";
import { AdminDataTable } from "@/shared/components/data/AdminDataTable";
import { AdminPageHeader } from "@/shared/components/layout/AdminPageHeader";
import { ErrorState,LoadingState } from "@/shared/components/feedback/AsyncState";
import { DateInput } from "@/shared/components/forms/DateInput";
import { DetailLink } from "@/shared/components/navigation/RecordLink";
import { ResponsiveSelect } from "@/shared/components/forms/ResponsiveSelect";
import { StatusPill } from "@/shared/components/records/StatusPill";
import {AdminFormErrors} from "@/shared/components/forms/AdminFormFields";
import {formatDate} from "@/shared/utils/dates/formatDate";
import {humanize} from "@/shared/utils/text/humanize";
import { ClipboardList,FileUser,FilterX,Search } from "lucide-react";
import { Link } from "react-router-dom";
import { ApplicationAvatarBatchProvider,ApplicationListAvatar } from "@/modules/applications/components/avatars/ApplicationAvatarBatch";
import { useApplicationsPage } from '../../hooks/useApplicationsPage';
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

const statuses = ["submitted", "viewed", "in_consideration", "hired", "rejected", "withdrawn"] as const;



function candidateName(application: AdminApplication) {
  return application.applicant ? `${application.applicant.first_name} ${application.applicant.last_name}` : tr("applications:applicationsPage.candidateId", { applicant_id: application.applicant_id });
}

export function ApplicationsPage() {
  useT();
  const {filters, draftForm, draft, setDraft, query, apply, clearFilters, hasFilters, total, today} = useApplicationsPage();
  return <>
    <AdminPageHeader filters={filters} eyebrow={tr("applications:applicationsPage.candidateOversight")} title={tr("applications:applicationsPage.applications")} description={tr("applications:applicationsPage.reviewCandidateActivityAcrossEveryOrganization")} />
    

    <section className="applications-overview" aria-label={tr("applications:applicationsPage.applicationPipelineSummary")}>
      <div className="applications-overview__intro"><span><FileUser size={22} /></span><div><h2>{tr("applications:applicationsPage.applicationPipeline")}</h2><p>{tr("applications:applicationsPage.findACandidateJobOrOrganization")}</p></div></div>
      <div className="applications-overview__total"><strong>{query.isPending ? "—" : formatNumber(total)}</strong><span>{hasFilters ? tr("applications:applicationsPage.matchingApplications") : tr("applications:applicationsPage.totalApplications")}</span></div>
    </section>

    <form className="application-filters" noValidate onSubmit={draftForm.handleSubmit}>
      <div className="application-filters__grid">
        <label className="application-filters__search"><span>{tr("applications:applicationsPage.search")}</span><span className="search-input"><Search size={17} /><input placeholder={tr("applications:applicationsPage.candidateCompanyJobOrApplicationId")} value={draft.search} onChange={(event) => setDraft({ ...draft, search: event.target.value })} /></span></label>
        <label><span>{tr("applications:applicationsPage.status")}</span><ResponsiveSelect mobileTitle={tr("applications:applicationsPage.filterByApplicationStatus")} value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value })}><option value="">{tr("applications:applicationsPage.allStatuses")}</option>{statuses.map((status) => <option key={status} value={status}>{humanize(status)}</option>)}</ResponsiveSelect></label>
        <label><span>{tr("applications:applicationsPage.appliedFrom")}</span><DateInput aria-label={tr("applications:applicationsPage.appliedFrom")} placeholder={tr("applications:applicationsPage.startDate")} max={draft.applied_to || today} value={draft.applied_from ?? ""} onChange={(event) => setDraft({ ...draft, applied_from: event.target.value })} /></label>
        <label><span>{tr("applications:applicationsPage.appliedTo")}</span><DateInput aria-label={tr("applications:applicationsPage.appliedTo")} placeholder={tr("applications:applicationsPage.endDate")} max={today} min={draft.applied_from} value={draft.applied_to ?? ""} onChange={(event) => setDraft({ ...draft, applied_to: event.target.value })} /></label>
        <div className="application-filters__actions">
          <button className="button button--primary application-filters__apply" type="submit"><Search size={17} />{" "}{tr("applications:applicationsPage.applyFilters")}</button>
        </div>
        {hasFilters ? <button className="application-filters__clear" onClick={clearFilters} type="button"><FilterX size={15} />{" "}{tr("applications:applicationsPage.clearFilters")}</button> : null}
      </div>
    </form><AdminFormErrors form={draftForm} />

    {query.isPending ? <LoadingState label={tr("applications:applicationsPage.loadingApplications")} /> : query.error ? <ErrorState error={query.error} message={query.error.message} onRetry={() => void query.refetch()} /> : <div className="applications-table"><ApplicationAvatarBatchProvider key={query.dataUpdatedAt}><AdminDataTable emptyIcon={ClipboardList} label={tr("applications:applicationsPage.applications")} items={query.data.items} rowKey={(application) => application.id} pagination={query.data.pagination} paginationBusy={query.isPlaceholderData} onPageChange={(page) => apply({ ...filters, page })} emptyTitle={tr("applications:applicationsPage.noApplicationsFound")} emptyMessage={tr("applications:applicationsPage.changeTheStatusDateRangeOr")} columns={[
      { key: "candidate", label: tr("applications:applicationsPage.candidate"), render: (application) => <div className="application-person"><span className="application-person__avatar"><ApplicationListAvatar application={application} /></span><span><strong>{candidateName(application)}</strong><small>{application.applicant?.email ?? tr("applications:applicationsPage.candidateId", { applicant_id: application.applicant_id })}</small></span></div> },
      { key: "job", label: tr("applications:applicationsPage.job"), render: (application) => <span className="application-job"><Link to={`/admin/jobs/${application.job.id}`}>{application.job.title}</Link><small>{tr("applications:applicationsPage.job_9b1859", { id: application.job.id })}</small></span> },
      { key: "organization", label: tr("applications:applicationsPage.organization"), render: (application) => <Link className="application-organization" to={`/admin/organizations/${application.organization_id}`}><strong>{tr("applications:applicationsPage.organization_070b02", { organization_id: application.organization_id })}</strong><small>{tr("applications:applicationsPage.openOrganization")}</small></Link> },
      { key: "status", label: tr("applications:applicationsPage.status"), render: (application) => <StatusPill value={application.status} /> },
      { key: "applied", label: tr("applications:applicationsPage.applied"), render: (application) => <span className="application-date"><strong>{formatDate(application.applied_at)}</strong><small>{formatDate(application.applied_at, true)}</small></span> },
      { key: "action", label: "", className: "application-action-cell", render: (application) => <DetailLink aria-label={tr("applications:applicationsPage.inspectApplicationFrom", { value: candidateName(application) })} to={`/admin/applications/${application.id}`}>{tr("applications:applicationsPage.inspect")}</DetailLink> },
    ]} /></ApplicationAvatarBatchProvider></div>}
  </>;
}
