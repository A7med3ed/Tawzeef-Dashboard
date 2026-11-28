import { useAdminSession } from "@/modules/auth/context/sessionContext";
import { organizationsApi } from "@/modules/organizations/api/organizationsApi";
import { CompanyPlanDetails } from "@/modules/organizations/components/CompanyPlanDetails";
import { OrganizationEditForm } from "@/modules/organizations/pages/OrganizationEditForm";
import { ApiError } from "@/shared/api/client";
import {
  AdminDetailHero,
  AdminDetailMetrics,
  AdminDetailPanelHeader,
} from "@/shared/components/AdminDetail";
import { AdminPageHeader } from "@/shared/components/AdminPageHeader";
import { ErrorState, LoadingState } from "@/shared/components/AsyncState";
import {
  ConfirmDialog,
  type ConfirmDialogState,
} from "@/shared/components/ConfirmDialog";
import { DetailTabs } from "@/shared/components/DetailTabs";
import { LocationText } from "@/shared/components/LocationText";
import { BackLink, DetailLink } from "@/shared/components/RecordLink";
import { StatusPill } from "@/shared/components/StatusPill";
import { backendPage } from "@/shared/forms/adminForms";
import { formatDate, humanize } from "@/shared/lib/format";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BadgeCheck,
  BriefcaseBusiness,
  Building2,
  CreditCard,
  Send,
  ShieldCheck,
  ShieldQuestion,
  UserRound,
  Users,
} from "lucide-react";
import { useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { OrganizationRecords } from "../components/OrganizationRecords";

type PendingAction = {
  dialog: ConfirmDialogState;
  run: (reason: string) => Promise<unknown>;
  remove?: boolean;
} | null;

export function OrganizationDetailPage() {
  const { organizationId = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const { can } = useAdminSession();
  const client = useQueryClient();
  const navigate = useNavigate();
  const detail = useQuery({
    queryKey: ["admin-organization", organizationId],
    queryFn: ({ signal }) => organizationsApi.detail(organizationId, signal),
    enabled: Boolean(organizationId),
  });
  const support = useQuery({
    queryKey: ["admin-organization-support", organizationId],
    queryFn: ({ signal }) => organizationsApi.support(organizationId, signal),
    enabled: Boolean(organizationId),
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: "always",
  });
  const [pending, setPending] = useState<PendingAction>(null);
  const [reason, setReason] = useState("");
  const [feedback, setFeedback] = useState("");
  const mutation = useMutation({
    mutationFn: ({
      run,
      reason: nextReason,
    }: {
      run: (reason: string) => Promise<unknown>;
      reason: string;
    }) => run(nextReason),
    onSuccess: async () => {
      const removed = pending?.remove;
      setPending(null);
      setReason("");
      if (removed) {
        navigate("/admin/organizations", { replace: true });
        return;
      }
      setFeedback("Organization updated and the action was audited.");
      await Promise.all([
        client.invalidateQueries({
          queryKey: ["admin-organization", organizationId],
        }),
        client.invalidateQueries({
          queryKey: ["admin-organization-support", organizationId],
        }),
      ]);
    },
    onError: (error) =>
      setFeedback(
        error instanceof ApiError
          ? error.message
          : "The action could not be completed.",
      ),
  });
  const ask = (
    dialog: ConfirmDialogState,
    run: (nextReason: string) => Promise<unknown>,
    remove = false,
  ) => {
    setFeedback("");
    setReason("");
    setPending({ dialog, run, remove });
  };

  if (detail.isPending || support.isPending)
    return <LoadingState label="Loading organization context…" />;
  if (detail.error || support.error)
    return (
      <ErrorState
        message={
          (detail.error ?? support.error)?.message ??
          "Organization request failed."
        }
        onRetry={() => {
          void detail.refetch();
          void support.refetch();
        }}
      />
    );
  const organization = detail.data.organization;
  const context = support.data.context;
  const tabs = [
    { id: "overview", label: "Overview" },
    ...(can("organizations.override")
      ? [{ id: "profile", label: "Profile" }]
      : []),
    { id: "team", label: "Team", count: context.team.member_count },
    { id: "vacancies", label: "Vacancies", count: context.jobs.total },
    {
      id: "applications",
      label: "Applications",
      count: context.applications.total,
    },
    { id: "billing", label: "Billing" },
    { id: "activity", label: "Activity" },
  ];
  const requestedTab = params.get("tab") ?? "overview";
  const activeTab = tabs.some((tab) => tab.id === requestedTab)
    ? requestedTab
    : "overview";
  const page = backendPage(params.get("tab_page"));
  const secondPage = backendPage(params.get("second_page"));
  const setTab = (tab: string) => {
    const next = new URLSearchParams(params);
    next.set("tab", tab);
    next.delete("tab_page");
    next.delete("second_page");
    setParams(next);
  };
  const setPage = (nextPage: number, key = "tab_page") => {
    const next = new URLSearchParams(params);
    next.set(key, String(nextPage));
    setParams(next);
  };

  return (
    <div className="record-detail">
      <AdminPageHeader
        eyebrow={`Organization #${organization.id}`}
        title={organization.name}
        description={`${humanize(organization.type)} · ${organization.slug}`}
        actions={
          <>
            <BackLink to="/admin/organizations">All organizations</BackLink>
            {can("support.view") ? (
              <DetailLink
                to={`/admin/support?organization_id=${organization.id}`}
              >
                View support cases
              </DetailLink>
            ) : null}
            {can("support.view") && can("support.manage") ? (
              <DetailLink
                to={`/admin/support?create=1&organization_id=${organization.id}&requester_id=${organization.owner_id ?? ""}`}
              >
                Open support case
              </DetailLink>
            ) : null}
          </>
        }
      />
      <AdminDetailHero
        imageFit="contain"
        imageSource={
          organization.logo?.status === "clean"
            ? `/admin/organizations/${organization.id}/logo?v=${organization.logo.id}`
            : undefined
        }
        icon={Building2}
        eyebrow="Organization"
        title={organization.name}
        description={`${humanize(organization.type)} · ${organization.slug}`}
        status={organization.lifecycle_status}
        reference={`Organization #${organization.id}`}
        meta={
          <>
            {organization.city || organization.country_id ? (
              <span>
                <LocationText
                  countryId={organization.country_id}
                  value={organization.city}
                />
              </span>
            ) : null}
            <span>
              {organization.verification_status === "verified" ? <ShieldCheck size={14} aria-hidden="true" /> : <ShieldQuestion size={14} aria-hidden="true" />}
              {humanize(organization.verification_status)}
            </span>
            {organization.trusted ? (
              <span>
                <BadgeCheck size={14} aria-hidden="true" />
                Trusted organization
              </span>
            ) : null}
          </>
        }
      />
      <AdminDetailMetrics
        items={[
          {
            label: "Team members",
            value: context.team.member_count,
            icon: Users,
          },
          {
            label: "Vacancies",
            value: context.jobs.total,
            icon: BriefcaseBusiness,
          },
          {
            label: "Applications",
            value: context.applications.total,
            icon: Send,
          },
          {
            label: "Subscription",
            value: context.billing.subscription.name,
            icon: CreditCard,
          },
        ]}
      />
      {feedback ? (
        <div className="notice" role="status">
          {feedback}
        </div>
      ) : null}
      <DetailTabs tabs={tabs} active={activeTab} onChange={setTab} />

      {activeTab === "overview" ? (
        <section className="application-detail-layout">
          <aside className="application-detail-side">
            <article className="panel">
              <div className="panel__header">
                <h2>Governance state</h2>
                <ShieldCheck aria-hidden="true" />
              </div>
              <div className="pill-row">
                <StatusPill value={organization.verification_status} icon={organization.verification_status === "verified" ? ShieldCheck : ShieldQuestion} />
                <StatusPill value={organization.lifecycle_status} />
                {organization.trusted ? <StatusPill value="trusted" /> : null}
              </div>
              <dl className="detail-list">
                <div>
                  <dt>Verified at</dt>
                  <dd>{formatDate(organization.verified_at, true)}</dd>
                </div>
                <div>
                  <dt>Verification note</dt>
                  <dd>{organization.verification_reason ?? "—"}</dd>
                </div>
                <div>
                  <dt>Lifecycle note</dt>
                  <dd>{organization.lifecycle_reason ?? "—"}</dd>
                </div>
              </dl>
              <div className="button-row button-row--wrap">
                {can("organizations.verify") &&
                organization.verification_status !== "verified" ? (
                  <button
                    className="button button--primary"
                    onClick={() =>
                      ask(
                        {
                          title: "Verify organization?",
                          message:
                            "This marks the organization identity as verified.",
                          confirmLabel: "Verify",
                        },
                        () => organizationsApi.verify(organizationId),
                      )
                    }
                    type="button"
                  >
                    Verify
                  </button>
                ) : null}
                {can("organizations.verify") &&
                organization.verification_status !== "rejected" ? (
                  <button
                    className="button button--warning"
                    onClick={() =>
                      ask(
                        {
                          title: "Reject verification?",
                          message:
                            "Record why this organization could not be verified.",
                          confirmLabel: "Reject",
                          requireReason: true,
                        },
                        (nextReason) =>
                          organizationsApi.reject(organizationId, nextReason),
                      )
                    }
                    type="button"
                  >
                    Reject
                  </button>
                ) : null}
                {can("organizations.trust") &&
                organization.verification_status === "verified" &&
                organization.lifecycle_status === "active" ? (
                  <button
                    className="button button--secondary"
                    onClick={() =>
                      ask(
                        {
                          title: organization.trusted
                            ? "Remove trusted status?"
                            : "Mark organization trusted?",
                          message:
                            "Trusted status controls the company trust badge. Changing it does not grant or revoke permission to publish jobs, change verification, or reactivate the organization.",
                          confirmLabel: organization.trusted
                            ? "Remove trust"
                            : "Trust organization",
                        },
                        () =>
                          organizationsApi.trust(
                            organizationId,
                            !organization.trusted,
                          ),
                      )
                    }
                    type="button"
                  >
                    {organization.trusted ? "Remove trust" : "Trust"}
                  </button>
                ) : null}
              </div>
            </article>
            <article className="panel panel--wide">
              <div className="panel__header">
                <div>
                  <h2>Lifecycle actions</h2>
                  <p>
                    Suspension removes trust. Archived organizations must be
                    restored before other changes.
                  </p>
                </div>
              </div>
              <div className="button-row button-row--wrap">
                {can("organizations.suspend") &&
                organization.lifecycle_status === "active" ? (
                  <button
                    className="button button--warning"
                    onClick={() =>
                      ask(
                        {
                          title: "Suspend organization?",
                          message:
                            "Operations and trusted status will be suspended.",
                          confirmLabel: "Suspend",
                          requireReason: true,
                        },
                        (nextReason) =>
                          organizationsApi.suspend(organizationId, nextReason),
                      )
                    }
                    type="button"
                  >
                    Suspend
                  </button>
                ) : null}
                {can("organizations.archive") &&
                organization.lifecycle_status !== "archived" ? (
                  <button
                    className="button button--danger"
                    onClick={() =>
                      ask(
                        {
                          title: "Archive organization?",
                          message:
                            "The organization will be removed from active operations.",
                          confirmLabel: "Archive",
                          tone: "danger",
                          requireReason: true,
                        },
                        (nextReason) =>
                          organizationsApi.archive(organizationId, nextReason),
                      )
                    }
                    type="button"
                  >
                    Archive
                  </button>
                ) : null}
                {can("organizations.archive") &&
                organization.lifecycle_status !== "active" ? (
                  <button
                    className="button button--primary"
                    onClick={() =>
                      ask(
                        {
                          title: "Restore organization?",
                          message:
                            "This returns the organization to active state without restoring trust.",
                          confirmLabel: "Restore",
                        },
                        () => organizationsApi.restore(organizationId),
                      )
                    }
                    type="button"
                  >
                    Restore
                  </button>
                ) : null}
                {can("organizations.archive") &&
                organization.lifecycle_status === "archived" ? (
                  <button
                    className="button button--danger"
                    onClick={() =>
                      ask(
                        {
                          title: "Permanently delete organization?",
                          message:
                            "This cannot be undone. Ownership constraints are enforced by the server.",
                          confirmLabel: "Permanently delete",
                          tone: "danger",
                        },
                        () => organizationsApi.remove(organizationId),
                        true,
                      )
                    }
                    type="button"
                  >
                    Permanently delete
                  </button>
                ) : null}
              </div>
            </article>
          </aside>
          <div className="application-detail-main">
            <article className="panel">
              <AdminDetailPanelHeader
                icon={UserRound}
                eyebrow="Account context"
                title="Owner"
              />
              <strong className="large-label">
                {context.owner.first_name} {context.owner.last_name}
              </strong>
              <p>{context.owner.email}</p>
              <dl className="detail-list">
                <div>
                  <dt>Status</dt>
                  <dd>
                    <StatusPill value={context.owner.status} />
                  </dd>
                </div>
                <div>
                  <dt>Phone</dt>
                  <dd>{context.owner.phone}</dd>
                </div>
              </dl>
              <DetailLink
                className="owner-account-link"
                to={`/admin/users/${context.owner.id}`}
              >
                Open owner account
              </DetailLink>
            </article>
            <article className="panel">
              <AdminDetailPanelHeader
                icon={BriefcaseBusiness}
                eyebrow="Marketplace activity"
                title="Hiring snapshot"
              />
              <dl className="detail-list">
                <div>
                  <dt>Vacancies</dt>
                  <dd>{context.jobs.total}</dd>
                </div>
                <div>
                  <dt>Applications</dt>
                  <dd>{context.applications.total}</dd>
                </div>
              </dl>
              <div className="breakdown-list">
                {Object.entries(context.jobs.by_status).map(
                  ([status, count]) => (
                    <div key={status}>
                      <span>{humanize(status)} jobs</span>
                      <strong>{count}</strong>
                    </div>
                  ),
                )}
              </div>
            </article>
            <article className="panel">
              <AdminDetailPanelHeader
                icon={CreditCard}
                eyebrow="Subscription context"
                title="Current company plan"
              />
              <CompanyPlanDetails subscription={context.billing.subscription} />
            </article>
          </div>
        </section>
      ) : null}

      {activeTab === "profile" ? (
        <article className="panel">
          <div className="panel__header">
            <div>
              <h2>Edit organization profile</h2>
              <p>
                Administrative changes use the same domain validation and audit
                trail.
              </p>
            </div>
          </div>
          <OrganizationEditForm
            organization={organization}
            onSaved={async () => {
              await Promise.all([detail.refetch(), support.refetch()]);
            }}
          />
        </article>
      ) : null}

      {activeTab === "team" ? (
        <section className="related-grid">
          <p className="muted col-span-full text-xs leading-5">
            Member and invitation roles below are stored records. Outside active
            Business, new invitations use Recruiter and elevated non-owner
            permissions are capped; more restrictive existing roles are not
            promoted. Old nonstandard invitations require Business or reissue as
            Recruiter. Owners retain control on every plan.
          </p>
          <div>
            <h2>Members</h2>
            <OrganizationRecords
              organizationId={organizationId}
              resource="members"
              page={page}
              onPageChange={setPage}
            />
          </div>
          <div>
            <h2>Pending invitations</h2>
            <OrganizationRecords
              organizationId={organizationId}
              resource="invitations"
              page={secondPage}
              onPageChange={(next) => setPage(next, "second_page")}
            />
          </div>
        </section>
      ) : null}
      {activeTab === "vacancies" ? (
        <OrganizationRecords
          organizationId={organizationId}
          resource="jobs"
          page={page}
          onPageChange={setPage}
        />
      ) : null}
      {activeTab === "applications" ? (
        <OrganizationRecords
          organizationId={organizationId}
          resource="applications"
          page={page}
          onPageChange={setPage}
        />
      ) : null}
      {activeTab === "activity" ? (
        <OrganizationRecords
          organizationId={organizationId}
          resource="activity"
          page={page}
          onPageChange={setPage}
        />
      ) : null}

      {activeTab === "billing" ? (
        <>
          <article className="panel billing-overview">
            <div className="panel__header">
              <div>
                <h2>Subscription</h2>
                <p>
                  Current plan access; provider records below preserve financial
                  history.
                </p>
              </div>
              <CreditCard />
            </div>
            <CompanyPlanDetails subscription={context.billing.subscription} />
          </article>
          <section className="related-grid">
            <div>
              <h2>Invoices</h2>
              <OrganizationRecords
                organizationId={organizationId}
                resource="invoices"
                page={page}
                onPageChange={setPage}
              />
            </div>
            <div>
              <h2>Card payments</h2>
              <OrganizationRecords
                organizationId={organizationId}
                resource="payments"
                page={secondPage}
                onPageChange={(next) => setPage(next, "second_page")}
              />
            </div>
          </section>
        </>
      ) : null}

      <ConfirmDialog
        state={pending?.dialog ?? null}
        reason={reason}
        onReasonChange={setReason}
        busy={mutation.isPending}
        onCancel={() => setPending(null)}
        onConfirm={() => {
          if (pending) mutation.mutate({ run: pending.run, reason });
        }}
      />
    </div>
  );
}
