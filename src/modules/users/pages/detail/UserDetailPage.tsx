import { LocationText } from "@/shared/components/locations/LocationText";
import { UserPermissionsEditor } from "@/modules/users/components/editor/UserPermissionsEditor";
import { UserRoleEditor } from "@/modules/users/components/editor/UserRoleEditor";
import { organizationRoleLabel, userRoleLabel } from "@/modules/users/utils/presentation/employerLabel";
import {backendPage} from "@/shared/utils/pagination/backendPage";
import { BackLink, DetailLink } from "@/shared/components/navigation/RecordLink";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, Clock3, ArrowRight, GraduationCap, Mail, Phone, Send, ShieldCheck, UserRound, ClipboardList, Bookmark, Sparkles, Activity, Building2, Download } from "lucide-react";
import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useAdminSession } from "@/modules/auth/context/sessionContext";
import { usersApi, type UserRelatedResource } from "@/modules/users/services/usersApi";
import { usersQueryKeys } from "../../services/queryKeys";
import { invalidateUserMutation } from "../../services/queryInvalidation";
import { tabsForAccount } from "@/modules/users/utils/presentation/userPresentation";
import { ApiError } from "@/shared/services/client";
import type { AdminRelatedRecord } from "@/shared/services/generated/types.gen";
import { AdminDataTable, type AdminDataColumn } from "@/shared/components/data/AdminDataTable";
import { AdminPageHeader } from "@/shared/components/layout/AdminPageHeader";
import { AdminDetailHero, AdminDetailMetrics, AdminDetailPanelHeader } from "@/shared/components/layout/AdminDetail";
import { ErrorState, LoadingState, SectionLoadingState, EmptyState } from "@/shared/components/feedback/AsyncState";
import { ConfirmDialog, type ConfirmDialogState } from "@/shared/components/feedback/ConfirmDialog";
import { DetailTabs } from "@/shared/components/navigation/DetailTabs";
import { StatusPill } from "@/shared/components/records/StatusPill";
import {formatDate} from "@/shared/utils/dates/formatDate";
import {humanize} from "@/shared/utils/text/humanize";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";


type PendingAction = { dialog: ConfirmDialogState; run: () => Promise<unknown> } | null;
const value = (record: AdminRelatedRecord, key: string) => record[key];
const text = (record: AdminRelatedRecord, key: string, fallback = "—") => { const item = value(record, key); return typeof item === "string" || typeof item === "number" ? String(item) : fallback; };

export function UserDetailPage() {
  const { userId = "" } = useParams();
  return <UserDetailView key={userId} userId={userId} />;
}

function UserDetailView({ userId }: { userId: string }) {
  useT();
  const [params, setParams] = useSearchParams();
  const { user: actor, can } = useAdminSession();
  const client = useQueryClient();
  const detail = useQuery({ queryKey: usersQueryKeys.detail(userId), queryFn: ({ signal }) => usersApi.detail(userId, signal), enabled: Boolean(userId) });
  const requestedTab = params.get("tab") ?? "account";
  const supportNeeded = Boolean(
    detail.data && ["profile", "organizations", "privacy"].includes(requestedTab) &&
      tabsForAccount(detail.data.user.account_type).some(tab => tab.id === requestedTab),
  );
  const support = useQuery({ queryKey: usersQueryKeys.support(userId), queryFn: ({ signal }) => usersApi.support(userId, signal), enabled: Boolean(userId) && supportNeeded });
  const [pending, setPending] = useState<PendingAction>(null);
  const [feedback, setFeedback] = useState("");
  const mutation = useMutation({ mutationFn: async (run: () => Promise<unknown>) => run(), onSuccess: async () => { setFeedback(tr("users:userDetailView.changeSavedAndAddedToThe")); setPending(null); await invalidateUserMutation(client, userId); }, onError: (error) => setFeedback(error instanceof ApiError ? error.message : tr("users:userDetailView.theChangeCouldNotBeSaved")) });

  if (detail.isPending || (supportNeeded && support.isPending)) return <LoadingState layout="detail" label={tr("users:userDetailView.loadingAccountContext")} />;
  if (detail.error || (supportNeeded && support.error)) return <ErrorState message={(detail.error ?? support.error)?.message ?? tr("users:userDetailView.accountRequestFailed")} onRetry={() => { void detail.refetch(); if (supportNeeded) void support.refetch(); }} />;
  const account = detail.data.user;
  const context = support.data?.context;
  const tabs = tabsForAccount(account.account_type, context?.memberships.length, context?.applications.total, context?.learning.total);
  const activeTab = tabs.some((tab) => tab.id === requestedTab) ? requestedTab : "account";
  const page = backendPage(params.get("tab_page"));
  const matchPage = backendPage(params.get("match_page"));
  const setTab = (tab: string) => { const next = new URLSearchParams(params); next.set("tab", tab); next.delete("tab_page"); next.delete("match_page"); setParams(next); };
  const setPage = (nextPage: number, key = "tab_page") => { const next = new URLSearchParams(params); next.set(key, String(nextPage)); setParams(next); };
  const accountLabel = userRoleLabel(account, context?.memberships[0]?.role);
  const self = actor?.id === account.id;
  const ask = (dialog: ConfirmDialogState, run: () => Promise<unknown>) => { setFeedback(""); setPending({ dialog, run }); };

  return <div className="record-detail">
    <AdminPageHeader eyebrow={tr("users:userDetailView.user", { id: account.id })} title={`${account.first_name} ${account.last_name}`} description={tr("users:userDetailView.account", { email: account.email, accountLabel: accountLabel })} actions={<><BackLink to="/admin/users">{tr("users:userDetailView.allUsers")}</BackLink>{can("support.view") ? <DetailLink to={`/admin/support?requester_id=${account.id}`}>{tr("users:userDetailView.viewSupportCases")}</DetailLink> : null}{can("support.view") && can("support.manage") ? <DetailLink to={`/admin/support?create=1&requester_id=${account.id}`}>{tr("users:userDetailView.openSupportCase")}</DetailLink> : null}</>} />
    <AdminDetailHero icon={UserRound} imageSource={context?.profile?.avatar?.status === "clean" ? `/admin/users/${account.id}/avatar?v=${context.profile.avatar.id}` : undefined} avatar={`${account.first_name[0] ?? ""}${account.last_name[0] ?? ""}`.toUpperCase()} eyebrow={tr("users:userDetailView.account_85dfa3")} title={`${account.first_name} ${account.last_name}`} description={accountLabel} status={account.status} reference={tr("users:userDetailView.user", { id: account.id })} meta={<><span><Mail size={14} />{account.email}</span>{account.phone ? <span><Phone size={14} />{account.phone}</span> : null}</>} />
    <AdminDetailMetrics items={[
      { label: tr("users:userDetailView.joined"), value: formatDate(account.created_at), icon: CalendarDays },
      { label: tr("users:userDetailView.lastSignIn"), value: formatDate(account.last_login_at, true), icon: Clock3 },
      { label: tr("users:userDetailView.applications"), value: context?.applications.total ?? "—", icon: Send },
      { label: tr("users:userDetailView.enrollments"), value: context?.learning.total ?? "—", icon: GraduationCap },
    ]} />
    {feedback ? <div className="notice" role="status">{feedback}</div> : null}
    <DetailTabs tabs={tabs} active={activeTab} onChange={setTab} />

    {activeTab === "account" ? <section className="application-detail-layout">
      <aside className="application-detail-side"><article className="panel"><div className="panel__header"><h2>{tr("users:userDetailView.account_85dfa3")}</h2><StatusPill value={account.status} /></div><dl className="detail-list"><div><dt>{tr("users:userDetailView.phone")}</dt><dd>{account.phone}</dd></div><div><dt>{tr("users:userDetailView.emailVerified")}</dt><dd>{formatDate(account.email_verified_at, true)}</dd></div><div><dt>{tr("users:userDetailView.lastSignIn")}</dt><dd>{formatDate(account.last_login_at, true)}</dd></div><div><dt>{tr("users:userDetailView.signInMethods")}</dt><dd className="sign-in-methods">{(account.sign_in_methods ?? ["password"]).map((method) => <span key={method} className="status-pill">{method === "google" ? tr("users:userDetailView.signInGoogle") : tr("users:userDetailView.signInPassword")}</span>)}{account.google_email ? <small dir="ltr">{account.google_email}</small> : null}</dd></div><div><dt>{tr("users:userDetailView.created")}</dt><dd>{formatDate(account.created_at, true)}</dd></div></dl>
        {can("users.suspend") ? <div className="button-row button-row--wrap"><button className="button button--secondary" disabled={self || account.status === "active"} onClick={() => ask({ title: tr("users:userDetailView.activateAccount"), message: tr("users:userDetailView.theUserWillRegainAccessImmediately"), confirmLabel: tr("users:userDetailView.activate") }, () => usersApi.status(userId, "active"))} type="button">{tr("users:userDetailView.activate")}</button><button className="button button--warning" disabled={self || account.status === "suspended"} onClick={() => ask({ title: tr("users:userDetailView.suspendAccount"), message: tr("users:userDetailView.theUserWillLoseAccessUntil"), confirmLabel: tr("users:userDetailView.suspend") }, () => usersApi.status(userId, "suspended"))} type="button">{tr("users:userDetailView.suspend")}</button><button className="button button--danger" disabled={self || account.status === "blocked"} onClick={() => ask({ title: tr("users:userDetailView.blockAccount"), message: tr("users:userDetailView.thisImmediatelyBlocksAllAccountAccess"), confirmLabel: tr("users:userDetailView.block"), tone: "danger" }, () => usersApi.status(userId, "blocked"))} type="button">{tr("users:userDetailView.block")}</button></div> : null}
      </article>
<UserRoleEditor account={account} membership={context?.memberships[0]} self={self} busy={mutation.isPending} ask={ask} /></aside>
      <div className="application-detail-main"><UserPermissionsEditor account={account} self={self} busy={mutation.isPending} ask={ask} /></div>
    </section> : null}

    {activeTab === "profile" && context ? <article className="panel">{context.profile ? <><AdminDetailPanelHeader icon={UserRound} eyebrow={tr("users:userDetailView.professionalContext")} title={tr("users:userDetailView.jobSeekerProfile")} /><dl className="detail-list detail-list--columns"><div><dt>{tr("users:userDetailView.headline")}</dt><dd>{context.profile.headline ?? "—"}</dd></div><div><dt>{tr("users:userDetailView.governorateRegion")}</dt><dd><LocationText countryId={context.profile.country_id} value={context.profile.city} fallback="—" /></dd></div><div><dt>{tr("users:userDetailView.openToWork")}</dt><dd>{context.profile.open_to_work ? tr("users:userDetailView.yes") : tr("users:userDetailView.no")}</dd></div><div><dt>{tr("users:userDetailView.skills")}</dt><dd>{context.profile.skills.length}</dd></div><div><dt>{tr("users:userDetailView.experienceEntries")}</dt><dd>{context.profile.experiences.length}</dd></div><div><dt>{tr("users:userDetailView.educationEntries")}</dt><dd>{context.profile.education.length}</dd></div><div><dt>{tr("users:userDetailView.certifications")}</dt><dd>{context.profile.certifications.length}</dd></div><div><dt>{tr("users:userDetailView.cvOnFile")}</dt><dd>{context.profile.cv ? tr("users:userDetailView.yes") : tr("users:userDetailView.no")}</dd></div></dl></> : <EmptyState icon={UserRound} size="compact" message={tr("users:userDetailView.noJobSeekerProfileHasBeen")} />}</article> : null}

    {activeTab === "organizations" && context ? <article className="panel"><AdminDetailPanelHeader icon={UserRound} eyebrow={tr("users:userDetailView.linkedRecords")} title={tr("users:userDetailView.organizationMemberships")} />{context.memberships.length ? <div className="stack-list">{context.memberships.map((membership) => <Link key={membership.organization_id} to={`/admin/organizations/${membership.organization_id}`}><span><strong>{membership.organization_name}</strong><small>{organizationRoleLabel(membership.role)} · {humanize(membership.lifecycle_status)}</small></span><ArrowRight size={16} /></Link>)}</div> : <EmptyState icon={Building2} size="compact" message={tr("users:userDetailView.noOrganizationMemberships")} />}</article> : null}

    {activeTab === "applications" ? <UserRecords userId={userId} resource="applications" page={page} onPageChange={setPage} /> : null}
    {activeTab === "learning" ? <UserRecords userId={userId} resource="enrollments" page={page} onPageChange={setPage} /> : null}
    {activeTab === "activity" ? <UserRecords userId={userId} resource="activity" page={page} onPageChange={setPage} /> : null}
    {activeTab === "saved" ? <section className="related-grid"><div><h2>{tr("users:userDetailView.savedJobs")}</h2><UserRecords userId={userId} resource="saved-jobs" page={page} onPageChange={setPage} /></div><div><h2>{tr("users:userDetailView.recommendedMatches")}</h2><UserRecords userId={userId} resource="matches" page={matchPage} onPageChange={(next) => setPage(next, "match_page")} /></div></section> : null}

    {activeTab === "privacy" && context ? <section className="detail-grid"><article className="panel"><AdminDetailPanelHeader icon={ShieldCheck} eyebrow={tr("users:userDetailView.privacyGovernance")} title={tr("users:userDetailView.privacyOperations")} /><dl className="detail-list"><div><dt>{tr("users:userDetailView.activeLegalHolds")}</dt><dd>{context.privacy.active_legal_holds}</dd></div><div><dt>{tr("users:userDetailView.latestDeletionRequest")}</dt><dd>{context.privacy.latest_deletion_request ? formatDate(context.privacy.latest_deletion_request.requested_at, true) : tr("users:userDetailView.none")}</dd></div><div><dt>{tr("users:userDetailView.scheduledExecution")}</dt><dd>{context.privacy.latest_deletion_request ? formatDate(context.privacy.latest_deletion_request.execute_after, true) : "—"}</dd></div></dl></article><article className="panel"><AdminDetailPanelHeader icon={ShieldCheck} eyebrow={tr("users:userDetailView.dataRequests")} title={tr("users:userDetailView.personalDataExports")} />{Object.keys(context.privacy.exports_by_status).length ? <div className="breakdown-list">{Object.entries(context.privacy.exports_by_status).map(([status, count]) => <div key={status}><span>{humanize(status)}</span><strong>{count}</strong></div>)}</div> : <EmptyState icon={Download} size="compact" message={tr("users:userDetailView.noExportRequests")} />}</article></section> : null}
    {activeTab === "privacy" && context && can("privacy.view") ? <div className="mt-5 flex flex-wrap"><Link className="button button--secondary" to={`/admin/privacy?view=deletion-requests&user_id=${userId}`}>{tr("users:userDetailView.openPrivacyQueuesForThisUser")}</Link></div> : null}

    <ConfirmDialog state={pending?.dialog ?? null} reason="" onReasonChange={() => undefined} busy={mutation.isPending} onCancel={() => setPending(null)} onConfirm={() => { if (pending) mutation.mutate(pending.run); }} />
  </div>;
}

function UserRecords({ userId, resource, page, onPageChange }: { userId: string; resource: UserRelatedResource; page: number; onPageChange: (page: number) => void }) {
  useT();
  const query = useQuery({ queryKey: usersQueryKeys.records(userId, resource, page), queryFn: ({ signal }) => usersApi.records(userId, resource, page, signal) });
  if (query.isPending) return <SectionLoadingState layout="table" label={tr("users:userRecords.loading", { value: humanize(resource) })} />;
  if (query.error) return <ErrorState error={query.error} message={query.error.message} onRetry={() => void query.refetch()} />;
  return <AdminDataTable emptyIcon={({ applications: ClipboardList, enrollments: GraduationCap, "saved-jobs": Bookmark, matches: Sparkles, activity: Activity })[resource]} label={humanize(resource)} items={query.data.items} rowKey={(record) => text(record, "id") + text(record, "created_at")} columns={recordColumns(resource)} pagination={query.data.pagination} paginationBusy={query.isPlaceholderData} onPageChange={onPageChange} emptyTitle={tr("users:userRecords.no", { value: humanize(resource) })} emptyMessage={tr("users:userRecords.noLinkedRecordsAreAvailableFor")} />;
}

function recordColumns(resource: UserRelatedResource): AdminDataColumn<AdminRelatedRecord>[] {
  if (resource === "applications") return [
    { key: "job", label: tr("users:recordColumns.job"), render: (record) => <><strong>{text(record, "job_title")}</strong><small>{text(record, "organization_name")}</small></> },
    { key: "status", label: tr("users:recordColumns.status"), render: (record) => <StatusPill value={text(record, "status")} /> },
    { key: "applied", label: tr("users:recordColumns.applied"), render: (record) => formatDate(text(record, "applied_at"), true) },
  ];
  if (resource === "enrollments") return [
    { key: "course", label: tr("users:recordColumns.course"), render: (record) => <strong>{text(record, "course_title")}</strong> },
    { key: "status", label: tr("users:recordColumns.status"), render: (record) => <StatusPill value={text(record, "status")} /> },
    { key: "progress", label: tr("users:recordColumns.progress"), render: (record) => `${text(record, "progress_percentage", "0")}%` },
    { key: "enrolled", label: tr("users:recordColumns.enrolled"), render: (record) => formatDate(text(record, "enrolled_at"), true) },
  ];
  if (resource === "activity") return [
    { key: "action", label: tr("users:recordColumns.action"), render: (record) => <strong>{humanize(text(record, "action"))}</strong> },
    { key: "actor", label: tr("users:recordColumns.actor"), render: (record) => text(record, "actor_id") },
    { key: "request", label: tr("users:recordColumns.requestId"), render: (record) => <code>{text(record, "request_id")}</code> },
    { key: "created", label: tr("users:recordColumns.date"), render: (record) => formatDate(text(record, "created_at"), true) },
  ];
  if (resource === "matches") return [
    { key: "job", label: tr("users:recordColumns.matchedJob"), render: (record) => { const job = value(record, "job") as Record<string, unknown> | undefined; return <><strong>{String(job?.title ?? "—")}</strong><small>{String((job?.organization as Record<string, unknown> | undefined)?.name ?? "")}</small></>; } },
    { key: "score", label: tr("users:recordColumns.match"), render: (record) => { const match = value(record, "match") as Record<string, unknown> | undefined; return `${String(match?.score ?? 0)}%`; } },
  ];
  return [
    { key: "job", label: tr("users:recordColumns.savedJob"), render: (record) => <><strong>{text(record, "title")}</strong><small>{text(record, "organization_name")}</small></> },
    { key: "status", label: tr("users:recordColumns.status"), render: (record) => <StatusPill value={text(record, "status")} /> },
    { key: "deadline", label: tr("users:recordColumns.deadline"), render: (record) => formatDate(text(record, "application_deadline"), true) },
    { key: "saved", label: tr("users:recordColumns.saved"), render: (record) => formatDate(text(record, "saved_at"), true) },
  ];
}
