import { AdminDataTable } from "@/shared/components/data/AdminDataTable";
import { AdminPageHeader } from "@/shared/components/layout/AdminPageHeader";
import { ErrorState,LoadingState } from "@/shared/components/feedback/AsyncState";
import { CountrySelect,RegionSelect } from "@/shared/components/locations/LocationSelect";
import { LocationText } from "@/shared/components/locations/LocationText";
import { DetailLink } from "@/shared/components/navigation/RecordLink";
import { ResponsiveSelect } from "@/shared/components/forms/ResponsiveSelect";
import { StatusPill } from "@/shared/components/records/StatusPill";
import {AdminFormErrors} from "@/shared/components/forms/AdminFormFields";
import {formatDate} from "@/shared/utils/dates/formatDate";
import {humanize} from "@/shared/utils/text/humanize";
import { BriefcaseBusiness,Search } from "lucide-react";
import { useJobsPage } from '../../hooks/useJobsPage';

export function JobsPage() {
  const {filters, draftForm, draft, setDraft, query, apply} = useJobsPage();
  return <>
    <AdminPageHeader filters={filters} eyebrow="Marketplace trust" title="Jobs" description="Search every vacancy state, inspect company context, and apply governed moderation actions." />
    
    <form className="filter-bar filter-bar--6" noValidate onSubmit={draftForm.handleSubmit}>
      <label className="filter-bar__search"><span>Search</span><input placeholder="Title or vacancy ID" value={draft.search} onChange={(event) => setDraft({ ...draft, search: event.target.value })} /></label>
      <label><span>Status</span><ResponsiveSelect mobileTitle="Filter by job status" value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value })}><option value="">All</option>{["draft", "published", "paused", "closed", "expired"].map((value) => <option key={value} value={value}>{humanize(value)}</option>)}</ResponsiveSelect></label>
      <label><span>Workplace</span><ResponsiveSelect mobileTitle="Filter by workplace" value={draft.workplace_type} onChange={(event) => setDraft({ ...draft, workplace_type: event.target.value })}><option value="">All</option>{["on_site", "hybrid", "remote"].map((value) => <option key={value} value={value}>{humanize(value)}</option>)}</ResponsiveSelect></label>
      <label><span>Country</span><CountrySelect value={draft.country_id ?? ""} onChange={(value) => { if (value !== draft.country_id) void setDraft({ ...draft, country_id: value, city: "" }); }} /></label>
      <label><span>Governorate / region</span><RegionSelect countryId={draft.country_id} value={draft.city ?? ""} onChange={(value) => void setDraft({ ...draft, city: value })} /></label>
      <button className="button button--primary" type="submit"><Search size={17} /> Apply</button>
    </form><AdminFormErrors form={draftForm} />
    {query.isPending ? <LoadingState label="Loading jobs…" /> : query.error ? <ErrorState error={query.error} message={query.error.message} onRetry={() => void query.refetch()} /> : <AdminDataTable emptyIcon={BriefcaseBusiness} label="Jobs" items={query.data.items} rowKey={(job) => job.id} pagination={query.data.pagination} paginationBusy={query.isPlaceholderData} onPageChange={(page) => apply({ ...filters, page })} emptyTitle="No jobs found" columns={[
      { key: "job", label: "Vacancy", render: (job) => <><strong>{job.title}</strong><small>{job.organization.name}</small></> },
      { key: "location", label: "Location", render: (job) => <LocationText countryId={job.country_id} value={job.city} fallback={humanize(job.workplace_type)} /> },
      { key: "status", label: "Status", render: (job) => <StatusPill value={job.deleted_at ? "deleted" : job.status} /> },
      { key: "workplace", label: "Workplace", render: (job) => humanize(job.workplace_type) },
      { key: "deadline", label: "Deadline", render: (job) => formatDate(job.application_deadline, true) },
      { key: "company", label: "Company", render: (job) => job.organization.verified ? "Verified" : "Unverified" },
      { key: "action", label: "", render: (job) => <DetailLink  to={`/admin/jobs/${job.id}`}>Review</DetailLink> },
    ]} />}
  </>;
}
