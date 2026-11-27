import { sameListPage } from "@/shared/lib/pageTransition";
import { useAdminForm, AdminFormErrors, filterSchema, backendPage } from "@/shared/forms/adminForms";
import { DetailLink } from "@/shared/components/RecordLink";
import { useQuery } from "@tanstack/react-query";
import { ArrowRightLeft, Search, Building2, ShieldCheck, ShieldQuestion } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { adminPaths } from "@/app/router/paths";
import { useAdminSession } from "@/modules/auth/context/sessionContext";
import { organizationsApi, type OrganizationFilters } from "@/modules/organizations/api/organizationsApi";
import { AdminDataTable } from "@/shared/components/AdminDataTable";
import { AdminPageHeader } from "@/shared/components/AdminPageHeader";
import { ErrorState, LoadingState } from "@/shared/components/AsyncState";
import { ResponsiveSelect } from "@/shared/components/ResponsiveSelect";
import { StatusPill } from "@/shared/components/StatusPill";
import { formatDate, humanize } from "@/shared/lib/format";

export function OrganizationsPage() {
  const { can } = useAdminSession();
  const [params, setParams] = useSearchParams();
  const initial: OrganizationFilters = { search: params.get("search") ?? "", type: params.get("type") ?? "", verification_status: params.get("verification_status") ?? "", lifecycle_status: params.get("lifecycle_status") ?? "", trusted: params.get("trusted") ?? "", page: backendPage(params.get("page")) };
  const draftForm = useAdminForm({ initialValues: initial, enableReinitialize: true, validationSchema: filterSchema(initial), onSubmit: (draft) => apply({ ...draft, page: 1 }) }); const { values: draft, setValues: setDraft } = draftForm;
  const filters = initial;
  const query = useQuery({ queryKey: ["admin-organizations", filters], placeholderData: sameListPage(["admin-organizations", filters]), queryFn: ({ signal }) => organizationsApi.list(filters, signal) });
  const apply = (next: OrganizationFilters) => setParams(Object.fromEntries(Object.entries(next).filter(([, value]) => value !== "" && value !== undefined).map(([key, value]) => [key, String(value)])));

  return <>
    <AdminPageHeader filters={filters} eyebrow="Company governance" title="Organizations" description="Verify organizations and inspect their team, hiring, and billing context." actions={can("organizations.transfer") ? <Link className="button button--secondary" to={adminPaths.ownershipTransfers}><ArrowRightLeft size={17} /> Ownership transfers</Link> : null} />
    <form className="filter-bar filter-bar--6" noValidate onSubmit={draftForm.handleSubmit}>
      <label className="filter-bar__search"><span>Search</span><input placeholder="Name or slug" value={draft.search} onChange={(event) => setDraft({ ...draft, search: event.target.value })} /></label>
      <label><span>Verification</span><ResponsiveSelect mobileTitle="Filter by verification" value={draft.verification_status} onChange={(event) => setDraft({ ...draft, verification_status: event.target.value })}><option value="">All</option><option value="pending">Pending</option><option value="verified">Verified</option><option value="rejected">Rejected</option></ResponsiveSelect></label>
      <label><span>Lifecycle</span><ResponsiveSelect mobileTitle="Filter by lifecycle" value={draft.lifecycle_status} onChange={(event) => setDraft({ ...draft, lifecycle_status: event.target.value })}><option value="">All</option><option value="active">Active</option><option value="suspended">Suspended</option><option value="archived">Archived</option></ResponsiveSelect></label>
      <label><span>Type</span><ResponsiveSelect mobileTitle="Filter by organization type" value={draft.type} onChange={(event) => setDraft({ ...draft, type: event.target.value })}><option value="">All</option><option value="company">Company</option><option value="recruitment_agency">Agency</option></ResponsiveSelect></label>
      <label><span>Trust</span><ResponsiveSelect mobileTitle="Filter by trust" value={draft.trusted} onChange={(event) => setDraft({ ...draft, trusted: event.target.value })}><option value="">All</option><option value="1">Trusted</option><option value="0">Standard</option></ResponsiveSelect></label>
      <button className="button button--primary" type="submit"><Search size={17} /> Apply</button>
    </form><AdminFormErrors form={draftForm} />
    {query.isPending ? <LoadingState label="Loading organizations…" /> : query.error ? <ErrorState error={query.error} message={query.error.message} onRetry={() => void query.refetch()} /> : <AdminDataTable emptyIcon={Building2}
      label="Organizations"
      items={query.data.items}
      rowKey={(organization) => organization.id}
      pagination={query.data.pagination} paginationBusy={query.isPlaceholderData}
      onPageChange={(page) => apply({ ...filters, page })}
      emptyTitle="No organizations found"
      emptyMessage="Try a broader search or remove a filter."
      columns={[
        { key: "organization", label: "Organization", render: (organization) => <><strong>{organization.name}</strong><small>{organization.slug}</small></> },
        { key: "type", label: "Type", render: (organization) => humanize(organization.type) },
        { key: "verification", label: "Verification", render: (organization) => <StatusPill value={organization.verification_status} icon={organization.verification_status === "verified" ? ShieldCheck : ShieldQuestion} /> },
        { key: "lifecycle", label: "Lifecycle", render: (organization) => <StatusPill value={organization.lifecycle_status} /> },
        { key: "trust", label: "Trust", render: (organization) => <StatusPill value={organization.trusted ? "trusted" : "standard"} /> },
        { key: "created", label: "Created", render: (organization) => formatDate(organization.created_at) },
        { key: "action", label: "", render: (organization) => <DetailLink  to={`/admin/organizations/${organization.id}`}>Open</DetailLink> },
      ]}
    />}
  </>;
}
