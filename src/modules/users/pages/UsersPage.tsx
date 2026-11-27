import { sameListPage } from "@/shared/lib/pageTransition";
import { employerLabel, platformRoleLabel, userRoleLabel } from "@/modules/users/pages/employerLabel";
import { useAdminForm, AdminFormErrors, filterSchema, backendPage } from "@/shared/forms/adminForms";
import { DetailLink } from "@/shared/components/RecordLink";
import { useQuery } from "@tanstack/react-query";
import { Search, UsersRound } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { usersApi, type UserFilters } from "@/modules/users/api/usersApi";
import { AdminDataTable } from "@/shared/components/AdminDataTable";
import { AdminPageHeader } from "@/shared/components/AdminPageHeader";
import { ErrorState, LoadingState } from "@/shared/components/AsyncState";
import { ResponsiveSelect } from "@/shared/components/ResponsiveSelect";
import { StatusPill } from "@/shared/components/StatusPill";
import { formatDate, humanize } from "@/shared/lib/format";

export function UsersPage() {
  const [params, setParams] = useSearchParams();
  const initial: UserFilters = { search: params.get("search") ?? "", status: params.get("status") ?? "", role: params.get("role") ?? "", page: backendPage(params.get("page")) };
  const draftForm = useAdminForm({ initialValues: initial, enableReinitialize: true, validationSchema: filterSchema(initial), onSubmit: (draft) => apply({ ...draft, page: 1 }) }); const { values: draft, setValues: setDraft } = draftForm;
  const filters: UserFilters = { ...initial, page: backendPage(params.get("page")) };
  const query = useQuery({ queryKey: ["admin-users", filters], placeholderData: sameListPage(["admin-users", filters]), queryFn: ({ signal }) => usersApi.list(filters, signal) });
  const apply = (next: UserFilters) => setParams(Object.fromEntries(Object.entries(next).filter(([, value]) => value !== "" && value !== undefined).map(([key, value]) => [key, String(value)])));

  return <>
    <AdminPageHeader filters={filters} eyebrow="Identity and access" title="Users" description="Find accounts, review support context, and govern account access." />
    <form className="filter-bar filter-bar--4" noValidate onSubmit={draftForm.handleSubmit}>
      <label className="filter-bar__search"><span>Search</span><input placeholder="Name, email, or phone" value={draft.search} onChange={(event) => setDraft({ ...draft, search: event.target.value })} /></label>
      <label><span>Status</span><ResponsiveSelect mobileTitle="Filter by account status" value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value })}><option value="">All statuses</option><option value="restricted">Restricted (suspended / blocked)</option><option value="pending">Pending</option><option value="active">Active</option><option value="suspended">Suspended</option><option value="blocked">Blocked</option></ResponsiveSelect></label>
      <label><span>Role</span><ResponsiveSelect mobileTitle="Filter by account role" value={draft.role} onChange={(event) => setDraft({ ...draft, role: event.target.value })}><option value="">All roles</option><option value="admin">Platform Administrator</option><optgroup label="Employer"><option value="employer">Employer (all organization roles)</option>{["owner", "admin", "recruiter", "reviewer"].map((role) => <option key={role} value={"employer_" + role}>{employerLabel(role)}</option>)}</optgroup><option value="job_seeker">Job seeker</option></ResponsiveSelect></label>
      <button className="button button--primary" type="submit"><Search size={17} /> Apply</button>
    </form><AdminFormErrors form={draftForm} />
    {query.isPending ? <LoadingState label="Loading users…" /> : query.error ? <ErrorState error={query.error} message={query.error.message} onRetry={() => void query.refetch()} /> : <AdminDataTable emptyIcon={UsersRound}
      label="Users"
      items={query.data.items}
      rowKey={(user) => user.id}
      pagination={query.data.pagination} paginationBusy={query.isPlaceholderData}
      onPageChange={(page) => apply({ ...filters, page })}
      emptyTitle="No users found"
      emptyMessage="Try a broader search or remove a filter."
      columns={[
        { key: "user", label: "User", render: (user) => <><strong>{user.first_name} {user.last_name}</strong><small>{user.email}</small></> },
        { key: "account", label: "Role", render: (user) => <><strong>{userRoleLabel(user, user.employer_context?.role)}</strong>{user.role === "admin" ? <small>Registered type: {platformRoleLabel(user.account_type)}</small> : user.employer_context ? <small>{humanize(user.employer_context.organization_type)}</small> : null}</> },
        { key: "status", label: "Status", render: (user) => <StatusPill value={user.status} /> },
        { key: "last_sign_in", label: "Last sign in", render: (user) => formatDate(user.last_login_at, true) },
        { key: "created", label: "Created", render: (user) => formatDate(user.created_at) },
        { key: "action", label: "", render: (user) => <DetailLink  to={`/admin/users/${user.id}`}>Open</DetailLink> },
      ]}
    />}
  </>;
}
