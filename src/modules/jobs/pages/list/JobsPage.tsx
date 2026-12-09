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
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

export function JobsPage() {
  useT();
  const {filters, draftForm, draft, setDraft, query, apply} = useJobsPage();
  return <>
    <AdminPageHeader filters={filters} eyebrow={tr("jobs:jobsPage.marketplaceTrust")} title={tr("jobs:jobsPage.jobs")} description={tr("jobs:jobsPage.searchEveryVacancyStateInspectCompany")} />
    
    <form className="filter-bar filter-bar--6" noValidate onSubmit={draftForm.handleSubmit}>
      <label className="filter-bar__search"><span>{tr("jobs:jobsPage.search")}</span><input placeholder={tr("jobs:jobsPage.titleOrVacancyId")} value={draft.search} onChange={(event) => setDraft({ ...draft, search: event.target.value })} /></label>
      <label><span>{tr("jobs:jobsPage.status")}</span><ResponsiveSelect mobileTitle={tr("jobs:jobsPage.filterByJobStatus")} value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value })}><option value="">{tr("jobs:jobsPage.all")}</option>{["draft", "published", "paused", "closed", "expired"].map((value) => <option key={value} value={value}>{humanize(value)}</option>)}</ResponsiveSelect></label>
      <label><span>{tr("jobs:jobsPage.workplace")}</span><ResponsiveSelect mobileTitle={tr("jobs:jobsPage.filterByWorkplace")} value={draft.workplace_type} onChange={(event) => setDraft({ ...draft, workplace_type: event.target.value })}><option value="">{tr("jobs:jobsPage.all")}</option>{["on_site", "hybrid", "remote"].map((value) => <option key={value} value={value}>{humanize(value)}</option>)}</ResponsiveSelect></label>
      <label><span>{tr("jobs:jobsPage.country")}</span><CountrySelect value={draft.country_id ?? ""} onChange={(value) => { if (value !== draft.country_id) void setDraft({ ...draft, country_id: value, city: "" }); }} /></label>
      <label><span>{tr("jobs:jobsPage.governorateRegion")}</span><RegionSelect countryId={draft.country_id} value={draft.city ?? ""} onChange={(value) => void setDraft({ ...draft, city: value })} /></label>
      <button className="button button--primary" type="submit"><Search size={17} />{" "}{tr("jobs:jobsPage.apply")}</button>
    </form><AdminFormErrors form={draftForm} />
    {query.isPending ? <LoadingState label={tr("jobs:jobsPage.loadingJobs")} /> : query.error ? <ErrorState error={query.error} message={query.error.message} onRetry={() => void query.refetch()} /> : <AdminDataTable emptyIcon={BriefcaseBusiness} label={tr("jobs:jobsPage.jobs")} items={query.data.items} rowKey={(job) => job.id} pagination={query.data.pagination} paginationBusy={query.isPlaceholderData} onPageChange={(page) => apply({ ...filters, page })} emptyTitle={tr("jobs:jobsPage.noJobsFound")} columns={[
      { key: "job", label: tr("jobs:jobsPage.vacancy"), render: (job) => <><strong>{job.title}</strong><small>{job.organization.name}</small></> },
      { key: "location", label: tr("jobs:jobsPage.location"), render: (job) => <LocationText countryId={job.country_id} value={job.city} fallback={humanize(job.workplace_type)} /> },
      { key: "status", label: tr("jobs:jobsPage.status"), render: (job) => <StatusPill value={job.deleted_at ? "deleted" : job.status} /> },
      { key: "workplace", label: tr("jobs:jobsPage.workplace"), render: (job) => humanize(job.workplace_type) },
      { key: "deadline", label: tr("jobs:jobsPage.deadline"), render: (job) => formatDate(job.application_deadline, true) },
      { key: "company", label: tr("jobs:jobsPage.company"), render: (job) => job.organization.verified ? tr("jobs:jobDetailPage.verified") : tr("jobs:jobsPage.unverified") },
      { key: "action", label: "", render: (job) => <DetailLink  to={`/admin/jobs/${job.id}`}>{tr("jobs:jobsPage.review")}</DetailLink> },
    ]} />}
  </>;
}
