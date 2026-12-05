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

type PendingAction = { dialog: ConfirmDialogState; run: () => Promise<unknown> } | null;
const value = (record: AdminRelatedRecord, key: string) => record[key];
const text = (record: AdminRelatedRecord, key: string, fallback = "—") => { const item = value(record, key); return typeof item === "string" || typeof item === "number" ? String(item) : fallback; };

export function UserDetailPage() {
  const { userId = "" } = useParams();
  return <UserDetailView key={userId} userId={userId} />;
}

function UserDetailView({ userId }: { userId: string }) {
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
  const mutation = useMutation({ mutationFn: async (run: () => Promise<unknown>) => run(), onSuccess: async () => { setFeedback("Change saved and added to the audit trail."); setPending(null); await invalidateUserMutation(client, userId); }, onError: (error) => setFeedback(error instanceof ApiError ? error.message : "The change could not be saved.") });

  if (detail.isPending || (supportNeeded && support.isPending)) return <LoadingState label="Loading account context…" />;
  if (detail.error || (supportNeeded && support.error)) return <ErrorState message={(detail.error ?? support.error)?.message ?? "Account request failed."} onRetry={() => { void detail.refetch(); if (supportNeeded) void support.refetch(); }} />;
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
    <AdminPageHeader eyebrow={`User #${account.id}`} title={`${account.first_name} ${account.last_name}`} description={`${account.email} · ${accountLabel} account`} actions={<><BackLink to="/admin/users">All users</BackLink>{can("support.view") ? <DetailLink to={`/admin/support?requester_id=${account.id}`}>View support cases</DetailLink> : null}{can("support.view") && can("support.manage") ? <DetailLink to={`/admin/support?create=1&requester_id=${account.id}`}>Open support case</DetailLink> : null}</>} />
    <AdminDetailHero icon={UserRound} imageSource={context?.profile?.avatar?.status === "clean" ? `/admin/users/${account.id}/avatar?v=${context.profile.avatar.id}` : undefined} avatar={`${account.first_name[0] ?? ""}${account.last_name[0] ?? ""}`.toUpperCase()} eyebrow="Account" title={`${account.first_name} ${account.last_name}`} description={accountLabel} status={account.status} reference={`User #${account.id}`} meta={<><span><Mail size={14} />{account.email}</span>{account.phone ? <span><Phone size={14} />{account.phone}</span> : null}</>} />
    <AdminDetailMetrics items={[
      { label: "Joined", value: formatDate(account.created_at), icon: CalendarDays },
      { label: "Last sign in", value: formatDate(account.last_login_at, true), icon: Clock3 },
      { label: "Applications", value: context?.applications.total ?? "—", icon: Send },
      { label: "Enrollments", value: context?.learning.total ?? "—", icon: GraduationCap },
    ]} />
    {feedback ? <div className="notice" role="status">{feedback}</div> : null}
    <DetailTabs tabs={tabs} active={activeTab} onChange={setTab} />

    {activeTab === "account" ? <section className="application-detail-layout">
      <aside className="application-detail-side"><article className="panel"><div className="panel__header"><h2>Account</h2><StatusPill value={account.status} /></div><dl className="detail-list"><div><dt>Phone</dt><dd>{account.phone}</dd></div><div><dt>Email verified</dt><dd>{formatDate(account.email_verified_at, true)}</dd></div><div><dt>Last sign in</dt><dd>{formatDate(account.last_login_at, true)}</dd></div><div><dt>Created</dt><dd>{formatDate(account.created_at, true)}</dd></div></dl>
        {can("users.suspend") ? <div className="button-row button-row--wrap"><button className="button button--secondary" disabled={self || account.status === "active"} onClick={() => ask({ title: "Activate account?", message: "The user will regain access immediately.", confirmLabel: "Activate" }, () => usersApi.status(userId, "active"))} type="button">Activate</button><button className="button button--warning" disabled={self || account.status === "suspended"} onClick={() => ask({ title: "Suspend account?", message: "The user will lose access until an administrator restores it.", confirmLabel: "Suspend" }, () => usersApi.status(userId, "suspended"))} type="button">Suspend</button><button className="button button--danger" disabled={self || account.status === "blocked"} onClick={() => ask({ title: "Block account?", message: "This immediately blocks all account access.", confirmLabel: "Block", tone: "danger" }, () => usersApi.status(userId, "blocked"))} type="button">Block</button></div> : null}
      </article>
<UserRoleEditor account={account} membership={context?.memberships[0]} self={self} busy={mutation.isPending} ask={ask} /></aside>
      <div className="application-detail-main"><UserPermissionsEditor account={account} self={self} busy={mutation.isPending} ask={ask} /></div>
    </section> : null}

    {activeTab === "profile" && context ? <article className="panel">{context.profile ? <><AdminDetailPanelHeader icon={UserRound} eyebrow="Professional context" title="Job seeker profile" /><dl className="detail-list detail-list--columns"><div><dt>Headline</dt><dd>{context.profile.headline ?? "—"}</dd></div><div><dt>Governorate / region</dt><dd><LocationText countryId={context.profile.country_id} value={context.profile.city} fallback="—" /></dd></div><div><dt>Open to work</dt><dd>{context.profile.open_to_work ? "Yes" : "No"}</dd></div><div><dt>Skills</dt><dd>{context.profile.skills.length}</dd></div><div><dt>Experience entries</dt><dd>{context.profile.experiences.length}</dd></div><div><dt>Education entries</dt><dd>{context.profile.education.length}</dd></div><div><dt>Certifications</dt><dd>{context.profile.certifications.length}</dd></div><div><dt>CV on file</dt><dd>{context.profile.cv ? "Yes" : "No"}</dd></div></dl></> : <EmptyState icon={UserRound} size="compact" message="No job-seeker profile has been created." />}</article> : null}

    {activeTab === "organizations" && context ? <article className="panel"><AdminDetailPanelHeader icon={UserRound} eyebrow="Linked records" title="Organization memberships" />{context.memberships.length ? <div className="stack-list">{context.memberships.map((membership) => <Link key={membership.organization_id} to={`/admin/organizations/${membership.organization_id}`}><span><strong>{membership.organization_name}</strong><small>{organizationRoleLabel(membership.role)} · {humanize(membership.lifecycle_status)}</small></span><ArrowRight size={16} /></Link>)}</div> : <EmptyState icon={Building2} size="compact" message="No organization memberships." />}</article> : null}

    {activeTab === "applications" ? <UserRecords userId={userId} resource="applications" page={page} onPageChange={setPage} /> : null}
    {activeTab === "learning" ? <UserRecords userId={userId} resource="enrollments" page={page} onPageChange={setPage} /> : null}
    {activeTab === "activity" ? <UserRecords userId={userId} resource="activity" page={page} onPageChange={setPage} /> : null}
    {activeTab === "saved" ? <section className="related-grid"><div><h2>Saved jobs</h2><UserRecords userId={userId} resource="saved-jobs" page={page} onPageChange={setPage} /></div><div><h2>Recommended matches</h2><UserRecords userId={userId} resource="matches" page={matchPage} onPageChange={(next) => setPage(next, "match_page")} /></div></section> : null}

    {activeTab === "privacy" && context ? <section className="detail-grid"><article className="panel"><AdminDetailPanelHeader icon={ShieldCheck} eyebrow="Privacy governance" title="Privacy operations" /><dl className="detail-list"><div><dt>Active legal holds</dt><dd>{context.privacy.active_legal_holds}</dd></div><div><dt>Latest deletion request</dt><dd>{context.privacy.latest_deletion_request ? formatDate(context.privacy.latest_deletion_request.requested_at, true) : "None"}</dd></div><div><dt>Scheduled execution</dt><dd>{context.privacy.latest_deletion_request ? formatDate(context.privacy.latest_deletion_request.execute_after, true) : "—"}</dd></div></dl></article><article className="panel"><AdminDetailPanelHeader icon={ShieldCheck} eyebrow="Data requests" title="Personal data exports" />{Object.keys(context.privacy.exports_by_status).length ? <div className="breakdown-list">{Object.entries(context.privacy.exports_by_status).map(([status, count]) => <div key={status}><span>{humanize(status)}</span><strong>{count}</strong></div>)}</div> : <EmptyState icon={Download} size="compact" message="No export requests." />}</article></section> : null}
    {activeTab === "privacy" && context && can("privacy.view") ? <Link className="button button--secondary" to={`/admin/privacy?view=deletion-requests&user_id=${userId}`}>Open privacy queues for this user</Link> : null}

    <ConfirmDialog state={pending?.dialog ?? null} reason="" onReasonChange={() => undefined} busy={mutation.isPending} onCancel={() => setPending(null)} onConfirm={() => { if (pending) mutation.mutate(pending.run); }} />
  </div>;
}

function UserRecords({ userId, resource, page, onPageChange }: { userId: string; resource: UserRelatedResource; page: number; onPageChange: (page: number) => void }) {
  const query = useQuery({ queryKey: usersQueryKeys.records(userId, resource, page), queryFn: ({ signal }) => usersApi.records(userId, resource, page, signal) });
  if (query.isPending) return <SectionLoadingState label={`Loading ${humanize(resource)}…`} />;
  if (query.error) return <ErrorState error={query.error} message={query.error.message} onRetry={() => void query.refetch()} />;
  return <AdminDataTable emptyIcon={({ applications: ClipboardList, enrollments: GraduationCap, "saved-jobs": Bookmark, matches: Sparkles, activity: Activity })[resource]} label={humanize(resource)} items={query.data.items} rowKey={(record) => text(record, "id") + text(record, "created_at")} columns={recordColumns(resource)} pagination={query.data.pagination} paginationBusy={query.isPlaceholderData} onPageChange={onPageChange} emptyTitle={`No ${humanize(resource)}`} emptyMessage="No linked records are available for this account." />;
}

function recordColumns(resource: UserRelatedResource): AdminDataColumn<AdminRelatedRecord>[] {
  if (resource === "applications") return [
    { key: "job", label: "Job", render: (record) => <><strong>{text(record, "job_title")}</strong><small>{text(record, "organization_name")}</small></> },
    { key: "status", label: "Status", render: (record) => <StatusPill value={text(record, "status")} /> },
    { key: "applied", label: "Applied", render: (record) => formatDate(text(record, "applied_at"), true) },
  ];
  if (resource === "enrollments") return [
    { key: "course", label: "Course", render: (record) => <strong>{text(record, "course_title")}</strong> },
    { key: "status", label: "Status", render: (record) => <StatusPill value={text(record, "status")} /> },
    { key: "progress", label: "Progress", render: (record) => `${text(record, "progress_percentage", "0")}%` },
    { key: "enrolled", label: "Enrolled", render: (record) => formatDate(text(record, "enrolled_at"), true) },
  ];
  if (resource === "activity") return [
    { key: "action", label: "Action", render: (record) => <strong>{humanize(text(record, "action"))}</strong> },
    { key: "actor", label: "Actor", render: (record) => text(record, "actor_id") },
    { key: "request", label: "Request ID", render: (record) => <code>{text(record, "request_id")}</code> },
    { key: "created", label: "Date", render: (record) => formatDate(text(record, "created_at"), true) },
  ];
  if (resource === "matches") return [
    { key: "job", label: "Matched job", render: (record) => { const job = value(record, "job") as Record<string, unknown> | undefined; return <><strong>{String(job?.title ?? "—")}</strong><small>{String((job?.organization as Record<string, unknown> | undefined)?.name ?? "")}</small></>; } },
    { key: "score", label: "Match", render: (record) => { const match = value(record, "match") as Record<string, unknown> | undefined; return `${String(match?.score ?? 0)}%`; } },
  ];
  return [
    { key: "job", label: "Saved job", render: (record) => <><strong>{text(record, "title")}</strong><small>{text(record, "organization_name")}</small></> },
    { key: "status", label: "Status", render: (record) => <StatusPill value={text(record, "status")} /> },
    { key: "deadline", label: "Deadline", render: (record) => formatDate(text(record, "application_deadline"), true) },
    { key: "saved", label: "Saved", render: (record) => formatDate(text(record, "saved_at"), true) },
  ];
}
