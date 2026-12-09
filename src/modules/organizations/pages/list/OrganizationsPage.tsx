import { useAdminSession } from "@/modules/auth/context/sessionContext";
import { organizationsApi,type OrganizationFilters } from "@/modules/organizations/services/organizationsApi";
import { AdminDataTable } from "@/shared/components/data/AdminDataTable";
import { AdminPageHeader } from "@/shared/components/layout/AdminPageHeader";
import { ErrorState,LoadingState } from "@/shared/components/feedback/AsyncState";
import { DetailLink } from "@/shared/components/navigation/RecordLink";
import { ResponsiveSelect } from "@/shared/components/forms/ResponsiveSelect";
import { StatusPill } from "@/shared/components/records/StatusPill";
import {AdminFormErrors} from "@/shared/components/forms/AdminFormFields";
import {backendPage} from "@/shared/utils/pagination/backendPage";
import {filterSchema} from "@/shared/validation/filters/filterSchema";
import {useAdminForm} from "@/shared/hooks/forms/useAdminForm";
import { filterSearchParams } from "@/shared/utils/filters/filterSearchParams";
import {formatDate} from "@/shared/utils/dates/formatDate";
import {humanize} from "@/shared/utils/text/humanize";
import { sameListPage } from "@/shared/utils/pagination/pageTransition";
import { adminPaths } from "@/shared/utils/navigation/adminPaths";
import { useQuery } from "@tanstack/react-query";
import { ArrowRightLeft,Building2,Search,ShieldCheck,ShieldQuestion } from "lucide-react";
import { Link,useSearchParams } from "react-router-dom";
import { organizationsQueryKeys } from "../../services/queryKeys";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

export function OrganizationsPage() {
  useT();
  const { can } = useAdminSession();
  const [params, setParams] = useSearchParams();
  const initial: OrganizationFilters = { search: params.get("search") ?? "", type: params.get("type") ?? "", verification_status: params.get("verification_status") ?? "", lifecycle_status: params.get("lifecycle_status") ?? "", trusted: params.get("trusted") ?? "", page: backendPage(params.get("page")) };
  const draftForm = useAdminForm({ initialValues: initial, enableReinitialize: true, validationSchema: filterSchema(initial), onSubmit: (draft) => apply({ ...draft, page: 1 }) }); const { values: draft, setValues: setDraft } = draftForm;
  const filters = initial;
  const query = useQuery({ queryKey: organizationsQueryKeys.list(filters), placeholderData: sameListPage(organizationsQueryKeys.list(filters)), queryFn: ({ signal }) => organizationsApi.list(filters, signal) });
  const apply = (next: OrganizationFilters) => setParams(filterSearchParams(next));

  return <>
    <AdminPageHeader filters={filters} eyebrow={tr("organizations:organizationsPage.companyGovernance")} title={tr("organizations:organizationsPage.organizations")} description={tr("organizations:organizationsPage.verifyOrganizationsAndInspectTheirTeam")} actions={can("organizations.transfer") ? <Link className="button button--secondary" to={adminPaths.ownershipTransfers}><ArrowRightLeft size={17} />{" "}{tr("organizations:organizationsPage.ownershipTransfers")}</Link> : null} />
    <form className="filter-bar filter-bar--6" noValidate onSubmit={draftForm.handleSubmit}>
      <label className="filter-bar__search"><span>{tr("organizations:organizationsPage.search")}</span><input placeholder={tr("organizations:organizationsPage.nameOrSlug")} value={draft.search} onChange={(event) => setDraft({ ...draft, search: event.target.value })} /></label>
      <label><span>{tr("organizations:organizationsPage.verification")}</span><ResponsiveSelect mobileTitle={tr("organizations:organizationsPage.filterByVerification")} value={draft.verification_status} onChange={(event) => setDraft({ ...draft, verification_status: event.target.value })}><option value="">{tr("organizations:organizationsPage.all")}</option><option value="pending">{tr("organizations:organizationsPage.pending")}</option><option value="verified">{tr("organizations:organizationsPage.verified")}</option><option value="rejected">{tr("organizations:organizationsPage.rejected")}</option></ResponsiveSelect></label>
      <label><span>{tr("organizations:organizationsPage.lifecycle")}</span><ResponsiveSelect mobileTitle={tr("organizations:organizationsPage.filterByLifecycle")} value={draft.lifecycle_status} onChange={(event) => setDraft({ ...draft, lifecycle_status: event.target.value })}><option value="">{tr("organizations:organizationsPage.all")}</option><option value="active">{tr("organizations:organizationsPage.active")}</option><option value="suspended">{tr("organizations:organizationsPage.suspended")}</option><option value="archived">{tr("organizations:organizationsPage.archived")}</option></ResponsiveSelect></label>
      <label><span>{tr("organizations:organizationsPage.type")}</span><ResponsiveSelect mobileTitle={tr("organizations:organizationsPage.filterByOrganizationType")} value={draft.type} onChange={(event) => setDraft({ ...draft, type: event.target.value })}><option value="">{tr("organizations:organizationsPage.all")}</option><option value="company">{tr("organizations:organizationsPage.company")}</option><option value="recruitment_agency">{tr("organizations:organizationsPage.agency")}</option></ResponsiveSelect></label>
      <label><span>{tr("organizations:organizationsPage.trust")}</span><ResponsiveSelect mobileTitle={tr("organizations:organizationsPage.filterByTrust")} value={draft.trusted} onChange={(event) => setDraft({ ...draft, trusted: event.target.value })}><option value="">{tr("organizations:organizationsPage.all")}</option><option value="1">{tr("organizations:organizationsPage.trusted")}</option><option value="0">{tr("organizations:organizationsPage.standard")}</option></ResponsiveSelect></label>
      <button className="button button--primary" type="submit"><Search size={17} />{" "}{tr("organizations:organizationsPage.apply")}</button>
    </form><AdminFormErrors form={draftForm} />
    {query.isPending ? <LoadingState label={tr("organizations:organizationsPage.loadingOrganizations")} /> : query.error ? <ErrorState error={query.error} message={query.error.message} onRetry={() => void query.refetch()} /> : <AdminDataTable emptyIcon={Building2}
      label={tr("organizations:organizationsPage.organizations")}
      items={query.data.items}
      rowKey={(organization) => organization.id}
      pagination={query.data.pagination} paginationBusy={query.isPlaceholderData}
      onPageChange={(page) => apply({ ...filters, page })}
      emptyTitle={tr("organizations:organizationsPage.noOrganizationsFound")}
      emptyMessage={tr("organizations:organizationsPage.tryABroaderSearchOrRemove")}
      columns={[
        { key: "organization", label: tr("organizations:organizationsPage.organization"), render: (organization) => <><strong>{organization.name}</strong><small>{organization.slug}</small></> },
        { key: "type", label: tr("organizations:organizationsPage.type"), render: (organization) => humanize(organization.type) },
        { key: "verification", label: tr("organizations:organizationsPage.verification"), render: (organization) => <StatusPill value={organization.verification_status} icon={organization.verification_status === "verified" ? ShieldCheck : ShieldQuestion} /> },
        { key: "lifecycle", label: tr("organizations:organizationsPage.lifecycle"), render: (organization) => <StatusPill value={organization.lifecycle_status} /> },
        { key: "trust", label: tr("organizations:organizationsPage.trust"), render: (organization) => <StatusPill value={organization.trusted ? "trusted" : "standard"} /> },
        { key: "created", label: tr("organizations:organizationsPage.created"), render: (organization) => formatDate(organization.created_at) },
        { key: "action", label: "", render: (organization) => <DetailLink  to={`/admin/organizations/${organization.id}`}>{tr("organizations:organizationsPage.open")}</DetailLink> },
      ]}
    />}
  </>;
}
