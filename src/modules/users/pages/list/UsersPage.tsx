import { usersApi,type UserFilters } from "@/modules/users/services/usersApi";
import { employerLabel,platformRoleLabel,userRoleLabel } from "@/modules/users/utils/presentation/employerLabel";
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
import { useQuery } from "@tanstack/react-query";
import { Search,UsersRound } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { usersQueryKeys } from "../../services/queryKeys";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

export function UsersPage() {
  useT();
  const [params, setParams] = useSearchParams();
  const initial: UserFilters = { search: params.get("search") ?? "", status: params.get("status") ?? "", role: params.get("role") ?? "", page: backendPage(params.get("page")) };
  const draftForm = useAdminForm({ initialValues: initial, enableReinitialize: true, validationSchema: filterSchema(initial), onSubmit: (draft) => apply({ ...draft, page: 1 }) }); const { values: draft, setValues: setDraft } = draftForm;
  const filters: UserFilters = { ...initial, page: backendPage(params.get("page")) };
  const query = useQuery({ queryKey: usersQueryKeys.list(filters), placeholderData: sameListPage(usersQueryKeys.list(filters)), queryFn: ({ signal }) => usersApi.list(filters, signal) });
  const apply = (next: UserFilters) => setParams(filterSearchParams(next));

  return <>
    <AdminPageHeader filters={filters} eyebrow={tr("users:usersPage.identityAndAccess")} title={tr("users:usersPage.users")} description={tr("users:usersPage.findAccountsReviewSupportContextAnd")} />
    <form className="filter-bar filter-bar--4" noValidate onSubmit={draftForm.handleSubmit}>
      <label className="filter-bar__search"><span>{tr("users:usersPage.search")}</span><input placeholder={tr("users:usersPage.nameEmailOrPhone")} value={draft.search} onChange={(event) => setDraft({ ...draft, search: event.target.value })} /></label>
      <label><span>{tr("users:usersPage.status")}</span><ResponsiveSelect mobileTitle={tr("users:usersPage.filterByAccountStatus")} value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value })}><option value="">{tr("users:usersPage.allStatuses")}</option><option value="restricted">{tr("users:usersPage.restrictedSuspendedBlocked")}</option><option value="pending">{tr("users:usersPage.pending")}</option><option value="active">{tr("users:usersPage.active")}</option><option value="suspended">{tr("users:usersPage.suspended")}</option><option value="blocked">{tr("users:usersPage.blocked")}</option></ResponsiveSelect></label>
      <label><span>{tr("users:usersPage.role")}</span><ResponsiveSelect mobileTitle={tr("users:usersPage.filterByAccountRole")} value={draft.role} onChange={(event) => setDraft({ ...draft, role: event.target.value })}><option value="">{tr("users:usersPage.allRoles")}</option><option value="admin">{tr("users:usersPage.platformAdministrator")}</option><optgroup label={tr("users:usersPage.employer")}><option value="employer">{tr("users:usersPage.employerAllOrganizationRoles")}</option>{["owner", "admin", "recruiter", "reviewer"].map((role) => <option key={role} value={"employer_" + role}>{employerLabel(role)}</option>)}</optgroup><option value="job_seeker">{tr("users:usersPage.jobSeeker")}</option></ResponsiveSelect></label>
      <button className="button button--primary" type="submit"><Search size={17} />{" "}{tr("users:usersPage.apply")}</button>
    </form><AdminFormErrors form={draftForm} />
    {query.isPending ? <LoadingState label={tr("users:usersPage.loadingUsers")} /> : query.error ? <ErrorState error={query.error} message={query.error.message} onRetry={() => void query.refetch()} /> : <AdminDataTable emptyIcon={UsersRound}
      label={tr("users:usersPage.users")}
      items={query.data.items}
      rowKey={(user) => user.id}
      pagination={query.data.pagination} paginationBusy={query.isPlaceholderData}
      onPageChange={(page) => apply({ ...filters, page })}
      emptyTitle={tr("users:usersPage.noUsersFound")}
      emptyMessage={tr("users:usersPage.tryABroaderSearchOrRemove")}
      columns={[
        { key: "user", label: tr("users:usersPage.user"), render: (user) => <><strong>{user.first_name} {user.last_name}</strong><small>{user.email}</small></> },
        { key: "account", label: tr("users:usersPage.role"), render: (user) => <><strong>{userRoleLabel(user, user.employer_context?.role)}</strong>{user.role === "admin" ? <small>{tr("users:usersPage.registeredType", { value: platformRoleLabel(user.account_type) })}</small> : user.employer_context ? <small>{humanize(user.employer_context.organization_type)}</small> : null}</> },
        { key: "status", label: tr("users:usersPage.status"), render: (user) => <StatusPill value={user.status} /> },
        { key: "last_sign_in", label: tr("users:usersPage.lastSignIn"), render: (user) => formatDate(user.last_login_at, true) },
        { key: "created", label: tr("users:usersPage.created"), render: (user) => formatDate(user.created_at) },
        { key: "action", label: "", render: (user) => <DetailLink  to={`/admin/users/${user.id}`}>{tr("users:usersPage.open")}</DetailLink> },
      ]}
    />}
  </>;
}
