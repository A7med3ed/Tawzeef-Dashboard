import { sameListPage } from "@/shared/lib/pageTransition";
import { useAdminForm, AdminFormErrors, filterSchema, backendPage } from "@/shared/forms/adminForms";
import { DetailLink } from "@/shared/components/RecordLink";
import { useQuery } from "@tanstack/react-query";
import { FileUser, FilterX, Search, ClipboardList } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { applicationsApi, applicationAvatarSource, type AdminApplication, type ApplicationFilters } from "@/modules/applications/api/applicationsApi";
import { AdminDataTable } from "@/shared/components/AdminDataTable";
import { AdminPageHeader } from "@/shared/components/AdminPageHeader";
import { DateInput } from "@/shared/components/DateInput";
import { ErrorState, LoadingState } from "@/shared/components/AsyncState";
import { ResponsiveSelect } from "@/shared/components/ResponsiveSelect";
import { StatusPill } from "@/shared/components/StatusPill";
import { formatDate, humanize } from "@/shared/lib/format";
import { DetailAvatar } from "@/shared/components/DetailAvatar";

const statuses = ["submitted", "viewed", "in_consideration", "rejected", "withdrawn"] as const;

function emptyFilters(): ApplicationFilters {
  return { search: "", status: "", job_id: "", organization_id: "", candidate_id: "", applied_from: "", applied_to: "", page: 1 };
}

function candidateName(application: AdminApplication) {
  return application.applicant ? `${application.applicant.first_name} ${application.applicant.last_name}` : `Candidate #${application.applicant_id}`;
}

function initials(application: AdminApplication) {
  if (!application.applicant) return String(application.applicant_id).slice(-2);
  return `${application.applicant.first_name[0] ?? ""}${application.applicant.last_name[0] ?? ""}`.toUpperCase();
}

export function ApplicationsPage() {
  const [params, setParams] = useSearchParams();
  const filters: ApplicationFilters = { search: params.get("search") ?? "", status: params.get("status") ?? "", job_id: params.get("job_id") ?? "", organization_id: params.get("organization_id") ?? "", candidate_id: params.get("candidate_id") ?? "", applied_from: params.get("applied_from") ?? "", applied_to: params.get("applied_to") ?? "", page: backendPage(params.get("page")) };
  const draftForm = useAdminForm({ initialValues: filters, enableReinitialize: true, validationSchema: filterSchema(filters), onSubmit: (draft) => apply({ ...draft, page: 1 }) }); const { values: draft, setValues: setDraft } = draftForm;
  const query = useQuery({ queryKey: ["admin-applications", filters], placeholderData: sameListPage(["admin-applications", filters]), queryFn: ({ signal }) => applicationsApi.list(filters, signal) });
  const apply = (next: ApplicationFilters) => setParams(Object.fromEntries(Object.entries(next).filter(([, value]) => value !== "" && value !== undefined).map(([key, value]) => [key, String(value)])));
  const clearFilters = () => { const next = emptyFilters(); setDraft(next); apply(next); };
  const hasFilters = Boolean(filters.search || filters.status || filters.job_id || filters.organization_id || filters.candidate_id || filters.applied_from || filters.applied_to);
  const total = query.data?.pagination?.total ?? query.data?.items.length ?? 0;
  const today = new Date().toISOString().slice(0, 10);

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

    {query.isPending ? <LoadingState label="Loading applications…" /> : query.error ? <ErrorState error={query.error} message={query.error.message} onRetry={() => void query.refetch()} /> : <div className="applications-table"><AdminDataTable emptyIcon={ClipboardList} label="Applications" items={query.data.items} rowKey={(application) => application.id} pagination={query.data.pagination} paginationBusy={query.isPlaceholderData} onPageChange={(page) => apply({ ...filters, page })} emptyTitle="No applications found" emptyMessage="Change the status, date range, or search text to broaden the results." columns={[
      { key: "candidate", label: "Candidate", render: (application) => <div className="application-person"><span className="application-person__avatar"><DetailAvatar source={applicationAvatarSource(application)} fallback={initials(application)} /></span><span><strong>{candidateName(application)}</strong><small>{application.applicant?.email ?? `Candidate ID #${application.applicant_id}`}</small></span></div> },
      { key: "job", label: "Job", render: (application) => <span className="application-job"><Link to={`/admin/jobs/${application.job.id}`}>{application.job.title}</Link><small>Job #{application.job.id}</small></span> },
      { key: "organization", label: "Organization", render: (application) => <Link className="application-organization" to={`/admin/organizations/${application.organization_id}`}><strong>Organization #{application.organization_id}</strong><small>Open organization</small></Link> },
      { key: "status", label: "Status", render: (application) => <StatusPill value={application.status} /> },
      { key: "applied", label: "Applied", render: (application) => <span className="application-date"><strong>{formatDate(application.applied_at)}</strong><small>{formatDate(application.applied_at, true)}</small></span> },
      { key: "action", label: "", className: "application-action-cell", render: (application) => <DetailLink aria-label={`Inspect application from ${candidateName(application)}`} to={`/admin/applications/${application.id}`}>Inspect</DetailLink> },
    ]} /></div>}
  </>;
}
