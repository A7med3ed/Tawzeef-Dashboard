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

const statuses = ["submitted", "viewed", "in_consideration", "rejected", "withdrawn"] as const;



function candidateName(application: AdminApplication) {
  return application.applicant ? `${application.applicant.first_name} ${application.applicant.last_name}` : `Candidate #${application.applicant_id}`;
}

export function ApplicationsPage() {
  const {filters, draftForm, draft, setDraft, query, apply, clearFilters, hasFilters, total, today} = useApplicationsPage();
  return <>
    <AdminPageHeader filters={filters} eyebrow="Candidate oversight" title="Applications" description="Review candidate activity across every organization and inspect governed status changes." />
    

    <section className="applications-overview" aria-label="Application pipeline summary">
      <div className="applications-overview__intro"><span><FileUser size={22} /></span><div><h2>Application pipeline</h2><p>Find a candidate, job, or organization and move directly into its review history.</p></div></div>
      <div className="applications-overview__total"><strong>{query.isPending ? "—" : total.toLocaleString("en-US")}</strong><span>{hasFilters ? "matching applications" : "total applications"}</span></div>
    </section>

    <form className="application-filters" noValidate onSubmit={draftForm.handleSubmit}>
      <div className="application-filters__grid">
        <label className="application-filters__search"><span>Search</span><span className="search-input"><Search size={17} /><input placeholder="Candidate, company, job, or application ID" value={draft.search} onChange={(event) => setDraft({ ...draft, search: event.target.value })} /></span></label>
        <label><span>Status</span><ResponsiveSelect mobileTitle="Filter by application status" value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value })}><option value="">All statuses</option>{statuses.map((status) => <option key={status} value={status}>{humanize(status)}</option>)}</ResponsiveSelect></label>
        <label><span>Applied from</span><DateInput aria-label="Applied from" placeholder="Start date" max={draft.applied_to || today} value={draft.applied_from ?? ""} onChange={(event) => setDraft({ ...draft, applied_from: event.target.value })} /></label>
        <label><span>Applied to</span><DateInput aria-label="Applied to" placeholder="End date" max={today} min={draft.applied_from} value={draft.applied_to ?? ""} onChange={(event) => setDraft({ ...draft, applied_to: event.target.value })} /></label>
        <div className="application-filters__actions">
          <button className="button button--primary application-filters__apply" type="submit"><Search size={17} /> Apply filters</button>
        </div>
        {hasFilters ? <button className="application-filters__clear" onClick={clearFilters} type="button"><FilterX size={15} /> Clear filters</button> : null}
      </div>
    </form><AdminFormErrors form={draftForm} />

    {query.isPending ? <LoadingState label="Loading applications…" /> : query.error ? <ErrorState error={query.error} message={query.error.message} onRetry={() => void query.refetch()} /> : <div className="applications-table"><ApplicationAvatarBatchProvider key={query.dataUpdatedAt}><AdminDataTable emptyIcon={ClipboardList} label="Applications" items={query.data.items} rowKey={(application) => application.id} pagination={query.data.pagination} paginationBusy={query.isPlaceholderData} onPageChange={(page) => apply({ ...filters, page })} emptyTitle="No applications found" emptyMessage="Change the status, date range, or search text to broaden the results." columns={[
      { key: "candidate", label: "Candidate", render: (application) => <div className="application-person"><span className="application-person__avatar"><ApplicationListAvatar application={application} /></span><span><strong>{candidateName(application)}</strong><small>{application.applicant?.email ?? `Candidate ID #${application.applicant_id}`}</small></span></div> },
      { key: "job", label: "Job", render: (application) => <span className="application-job"><Link to={`/admin/jobs/${application.job.id}`}>{application.job.title}</Link><small>Job #{application.job.id}</small></span> },
      { key: "organization", label: "Organization", render: (application) => <Link className="application-organization" to={`/admin/organizations/${application.organization_id}`}><strong>Organization #{application.organization_id}</strong><small>Open organization</small></Link> },
      { key: "status", label: "Status", render: (application) => <StatusPill value={application.status} /> },
      { key: "applied", label: "Applied", render: (application) => <span className="application-date"><strong>{formatDate(application.applied_at)}</strong><small>{formatDate(application.applied_at, true)}</small></span> },
      { key: "action", label: "", className: "application-action-cell", render: (application) => <DetailLink aria-label={`Inspect application from ${candidateName(application)}`} to={`/admin/applications/${application.id}`}>Inspect</DetailLink> },
    ]} /></ApplicationAvatarBatchProvider></div>}
  </>;
}
