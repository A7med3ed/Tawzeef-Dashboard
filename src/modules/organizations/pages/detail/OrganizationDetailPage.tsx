import { CompanyPlanDetails } from "@/modules/organizations/components/plans/CompanyPlanDetails";
import { OrganizationEditForm } from "@/modules/organizations/components/editor/OrganizationEditForm";
import {
  AdminDetailHero,
  AdminDetailMetrics,
  AdminDetailPanelHeader,
} from "@/shared/components/layout/AdminDetail";
import { AdminPageHeader } from "@/shared/components/layout/AdminPageHeader";
import { ErrorState, LoadingState } from "@/shared/components/feedback/AsyncState";
import { ConfirmDialog } from "@/shared/components/feedback/ConfirmDialog";
import { DetailTabs } from "@/shared/components/navigation/DetailTabs";
import { LocationText } from "@/shared/components/locations/LocationText";
import { BackLink, DetailLink } from "@/shared/components/navigation/RecordLink";
import { StatusPill } from "@/shared/components/records/StatusPill";
import {backendPage} from "@/shared/utils/pagination/backendPage";
import {formatDate} from "@/shared/utils/dates/formatDate";
import {humanize} from "@/shared/utils/text/humanize";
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
import { OrganizationRecords } from "@/modules/organizations/components/records/OrganizationRecords";
import useOrganizationDetailPage from "../../hooks/useOrganizationDetailPage";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

export function OrganizationDetailPage() {
  useT();
  const {
    detail,
    supportNeeded,
    support,
    can,
    requestedTab,
    params,
    setParams,
    setOverviewContextRequested,
    feedback,
    ask,
    actions,
    organizationId,
    pending,
    reason,
    setReason,
    mutation,
    setPending,
  } = useOrganizationDetailPage();

  if (detail.isPending || (supportNeeded && support.isPending))
    return <LoadingState layout="detail" label={tr("organizations:organizationDetailPage.loadingOrganizationContext")} />;
  if (detail.error || (supportNeeded && support.error))
    return (
      <ErrorState
        message={
          (detail.error ?? (supportNeeded ? support.error : null))?.message ??
          tr("organizations:organizationDetailPage.organizationRequestFailed")
        }
        onRetry={() => {
          void detail.refetch();
          if (supportNeeded) void support.refetch();
        }}
      />
    );
  const organization = detail.data.organization;
  const context = support.data?.context;
  const tabs = [
    { id: "overview", label: tr("organizations:organizationDetailPage.overview") },
    ...(can("organizations.override")
      ? [{ id: "profile", label: tr("organizations:organizationDetailPage.profile") }]
      : []),
    { id: "team", label: tr("organizations:organizationDetailPage.team"), count: context?.team.member_count },
    { id: "vacancies", label: tr("organizations:organizationDetailPage.vacancies"), count: context?.jobs.total },
    {
      id: "applications",
      label: tr("organizations:organizationDetailPage.applications"),
      count: context?.applications.total,
    },
    { id: "billing", label: tr("organizations:organizationDetailPage.billing") },
    { id: "activity", label: tr("organizations:organizationDetailPage.activity") },
  ];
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
    setOverviewContextRequested(false);
  };
  const setPage = (nextPage: number, key = "tab_page") => {
    const next = new URLSearchParams(params);
    next.set(key, String(nextPage));
    setParams(next);
  };

  return (
    <div className="record-detail">
      <AdminPageHeader
        eyebrow={tr("organizations:organizationDetailPage.organization", { id: organization.id })}
        title={organization.name}
        description={`${humanize(organization.type)} · ${organization.slug}`}
        actions={
          <>
            <BackLink to="/admin/organizations">{tr("organizations:organizationDetailPage.allOrganizations")}</BackLink>
            {can("support.view") ? (
              <DetailLink
                to={`/admin/support?organization_id=${organization.id}`}
              >{tr("organizations:organizationDetailPage.viewSupportCases")}</DetailLink>
            ) : null}
            {can("support.view") && can("support.manage") ? (
              <DetailLink
                to={`/admin/support?create=1&organization_id=${organization.id}&requester_id=${organization.owner_id ?? ""}`}
              >{tr("organizations:organizationDetailPage.openSupportCase")}</DetailLink>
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
        eyebrow={tr("organizations:organizationDetailPage.organization_519255")}
        title={organization.name}
        description={`${humanize(organization.type)} · ${organization.slug}`}
        status={organization.lifecycle_status}
        reference={tr("organizations:organizationDetailPage.organization", { id: organization.id })}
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
              {organization.verification_status === "verified" ? (
                <ShieldCheck size={14} aria-hidden="true" />
              ) : (
                <ShieldQuestion size={14} aria-hidden="true" />
              )}
              {humanize(organization.verification_status)}
            </span>
            {organization.trusted ? (
              <span>
                <BadgeCheck size={14} aria-hidden="true" />{tr("organizations:organizationDetailPage.trustedOrganization")}</span>
            ) : null}
          </>
        }
      />
      <AdminDetailMetrics
        items={[
          {
            label: tr("organizations:organizationDetailPage.teamMembers"),
            value: context?.team.member_count ?? "—",
            icon: Users,
          },
          {
            label: tr("organizations:organizationDetailPage.vacancies"),
            value: context?.jobs.total ?? "—",
            icon: BriefcaseBusiness,
          },
          {
            label: tr("organizations:organizationDetailPage.applications"),
            value: context?.applications.total ?? "—",
            icon: Send,
          },
          {
            label: tr("organizations:organizationDetailPage.subscription"),
            value: context?.billing.subscription.name ?? "—",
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
        context ? (
          <section className="application-detail-layout">
            <aside className="application-detail-side">
              <article className="panel">
                <div className="panel__header">
                  <h2>{tr("organizations:organizationDetailPage.governanceState")}</h2>
                  <ShieldCheck aria-hidden="true" />
                </div>
                <div className="pill-row">
                  <StatusPill
                    value={organization.verification_status}
                    icon={
                      organization.verification_status === "verified"
                        ? ShieldCheck
                        : ShieldQuestion
                    }
                  />
                  <StatusPill value={organization.lifecycle_status} />
                  {organization.trusted ? <StatusPill value="trusted" /> : null}
                </div>
                <dl className="detail-list">
                  <div>
                    <dt>{tr("organizations:organizationDetailPage.verifiedAt")}</dt>
                    <dd>{formatDate(organization.verified_at, true)}</dd>
                  </div>
                  <div>
                    <dt>{tr("organizations:organizationDetailPage.verificationNote")}</dt>
                    <dd>{organization.verification_reason ?? "—"}</dd>
                  </div>
                  <div>
                    <dt>{tr("organizations:organizationDetailPage.lifecycleNote")}</dt>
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
                            title: tr("organizations:organizationDetailPage.verifyOrganization"),
                            message:
                              tr("organizations:organizationDetailPage.thisMarksTheOrganizationIdentityAs"),
                            confirmLabel: tr("organizations:organizationDetailPage.verify"),
                          },
                          () => actions.verify(),
                        )
                      }
                      type="button"
                    >{tr("organizations:organizationDetailPage.verify")}</button>
                  ) : null}
                  {can("organizations.verify") &&
                  organization.verification_status !== "rejected" ? (
                    <button
                      className="button button--warning"
                      onClick={() =>
                        ask(
                          {
                            title: tr("organizations:organizationDetailPage.rejectVerification"),
                            message:
                              tr("organizations:organizationDetailPage.recordWhyThisOrganizationCouldNot"),
                            confirmLabel: tr("organizations:organizationDetailPage.reject"),
                            requireReason: true,
                          },
                          (nextReason) => actions.reject(nextReason),
                        )
                      }
                      type="button"
                    >{tr("organizations:organizationDetailPage.reject")}</button>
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
                              ? tr("organizations:organizationDetailPage.removeTrustedStatus")
                              : tr("organizations:organizationDetailPage.markTrusted"),
                            message:
                              tr("organizations:organizationDetailPage.trustedStatusControlsTheCompanyTrust"),
                            confirmLabel: organization.trusted
                              ? tr("organizations:organizationDetailPage.removeTrust")
                              : tr("organizations:organizationDetailPage.trustOrganization"),
                          },
                          () => actions.trust(!organization.trusted),
                        )
                      }
                      type="button"
                    >
                      {organization.trusted ? tr("organizations:organizationDetailPage.removeTrust") : tr("organizations:organizationDetailPage.trust")}
                    </button>
                  ) : null}
                </div>
              </article>
              <article className="panel panel--wide">
                <div className="panel__header">
                  <div>
                    <h2>{tr("organizations:organizationDetailPage.lifecycleActions")}</h2>
                    <p>{tr("organizations:organizationDetailPage.suspensionRemovesTrustArchivedOrganizationsMust")}</p>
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
                            title: tr("organizations:organizationDetailPage.suspendOrganization"),
                            message:
                              tr("organizations:organizationDetailPage.operationsAndTrustedStatusWillBe"),
                            confirmLabel: tr("organizations:organizationDetailPage.suspend"),
                            requireReason: true,
                          },
                          (nextReason) => actions.suspend(nextReason),
                        )
                      }
                      type="button"
                    >{tr("organizations:organizationDetailPage.suspend")}</button>
                  ) : null}
                  {can("organizations.archive") &&
                  organization.lifecycle_status !== "archived" ? (
                    <button
                      className="button button--danger"
                      onClick={() =>
                        ask(
                          {
                            title: tr("organizations:organizationDetailPage.archiveOrganization"),
                            message:
                              tr("organizations:organizationDetailPage.theOrganizationWillBeRemovedFrom"),
                            confirmLabel: tr("organizations:organizationDetailPage.archive"),
                            tone: "danger",
                            requireReason: true,
                          },
                          (nextReason) => actions.archive(nextReason),
                        )
                      }
                      type="button"
                    >{tr("organizations:organizationDetailPage.archive")}</button>
                  ) : null}
                  {can("organizations.archive") &&
                  organization.lifecycle_status !== "active" ? (
                    <button
                      className="button button--primary"
                      onClick={() =>
                        ask(
                          {
                            title: tr("organizations:organizationDetailPage.restoreOrganization"),
                            message:
                              tr("organizations:organizationDetailPage.thisReturnsTheOrganizationToActive"),
                            confirmLabel: tr("organizations:organizationDetailPage.restore"),
                          },
                          () => actions.restore(),
                        )
                      }
                      type="button"
                    >{tr("organizations:organizationDetailPage.restore")}</button>
                  ) : null}
                  {can("organizations.archive") &&
                  organization.lifecycle_status === "archived" ? (
                    <button
                      className="button button--danger"
                      onClick={() =>
                        ask(
                          {
                            title: tr("organizations:organizationDetailPage.permanentlyDeleteOrganization"),
                            message:
                              tr("organizations:organizationDetailPage.thisCannotBeUndoneOwnershipConstraints"),
                            confirmLabel: tr("organizations:organizationDetailPage.permanentlyDelete"),
                            tone: "danger",
                          },
                          () => actions.remove(),
                          true,
                        )
                      }
                      type="button"
                    >{tr("organizations:organizationDetailPage.permanentlyDelete")}</button>
                  ) : null}
                </div>
              </article>
            </aside>
            <div className="application-detail-main">
              <article className="panel">
                <AdminDetailPanelHeader
                  icon={UserRound}
                  eyebrow={tr("organizations:organizationDetailPage.accountContext")}
                  title={tr("organizations:organizationDetailPage.owner")}
                />
                <strong className="large-label">
                  {context.owner.first_name} {context.owner.last_name}
                </strong>
                <p>{context.owner.email}</p>
                <dl className="detail-list">
                  <div>
                    <dt>{tr("organizations:organizationDetailPage.status")}</dt>
                    <dd>
                      <StatusPill value={context.owner.status} />
                    </dd>
                  </div>
                  <div>
                    <dt>{tr("organizations:organizationDetailPage.phone")}</dt>
                    <dd>{context.owner.phone}</dd>
                  </div>
                </dl>
                <DetailLink
                  className="owner-account-link"
                  to={`/admin/users/${context.owner.id}`}
                >{tr("organizations:organizationDetailPage.openOwnerAccount")}</DetailLink>
              </article>
              <article className="panel">
                <AdminDetailPanelHeader
                  icon={BriefcaseBusiness}
                  eyebrow={tr("organizations:organizationDetailPage.marketplaceActivity")}
                  title={tr("organizations:organizationDetailPage.hiringSnapshot")}
                />
                <dl className="detail-list">
                  <div>
                    <dt>{tr("organizations:organizationDetailPage.vacancies")}</dt>
                    <dd>{context.jobs.total}</dd>
                  </div>
                  <div>
                    <dt>{tr("organizations:organizationDetailPage.applications")}</dt>
                    <dd>{context.applications.total}</dd>
                  </div>
                </dl>
                <div className="breakdown-list">
                  {Object.entries(context.jobs.by_status).map(
                    ([status, count]) => (
                      <div key={status}>
                        <span>{tr("organizations:organizationDetailPage.jobs", { value: humanize(status) })}</span>
                        <strong>{count}</strong>
                      </div>
                    ),
                  )}
                </div>
              </article>
              <article className="panel">
                <AdminDetailPanelHeader
                  icon={CreditCard}
                  eyebrow={tr("organizations:organizationDetailPage.subscriptionContext")}
                  title={tr("organizations:organizationDetailPage.currentCompanyPlan")}
                />
                <CompanyPlanDetails
                  subscription={context.billing.subscription}
                />
              </article>
            </div>
          </section>
        ) : (
          <article className="panel">
            <h2>{tr("organizations:organizationDetailPage.accountAndOperationalContext")}</h2>
            <p>{tr("organizations:organizationDetailPage.loadOwnerMarketplaceActivityAndSubscription")}</p>
            <button
              className="button button--secondary"
              onClick={() => setOverviewContextRequested(true)}
              type="button"
            >{tr("organizations:organizationDetailPage.loadAccountAndActivityContext")}</button>
          </article>
        )
      ) : null}

      {activeTab === "profile" ? (
        <article className="panel">
          <div className="panel__header">
            <div>
              <h2>{tr("organizations:organizationDetailPage.editOrganizationProfile")}</h2>
              <p>{tr("organizations:organizationDetailPage.administrativeChangesUseTheSameDomain")}</p>
            </div>
          </div>
          <OrganizationEditForm
            organization={organization}
            onSaved={async () => {
              await detail.refetch();
            }}
          />
        </article>
      ) : null}

      {activeTab === "team" ? (
        <section className="related-grid">
          <p className="muted col-span-full text-xs leading-5">{tr("organizations:organizationDetailPage.memberAndInvitationRolesBelowAre")}</p>
          <div>
            <h2>{tr("organizations:organizationDetailPage.members")}</h2>
            <OrganizationRecords
              organizationId={organizationId}
              resource="members"
              page={page}
              onPageChange={setPage}
            />
          </div>
          <div>
            <h2>{tr("organizations:organizationDetailPage.pendingInvitations")}</h2>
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

      {activeTab === "billing" && context ? (
        <>
          <article className="panel billing-overview">
            <div className="panel__header">
              <div>
                <h2>{tr("organizations:organizationDetailPage.subscription")}</h2>
                <p>{tr("organizations:organizationDetailPage.currentPlanAccessProviderRecordsBelow")}</p>
              </div>
              <CreditCard />
            </div>
            <CompanyPlanDetails subscription={context.billing.subscription} />
          </article>
          <section className="related-grid">
            <div>
              <h2>{tr("organizations:organizationDetailPage.invoices")}</h2>
              <OrganizationRecords
                organizationId={organizationId}
                resource="invoices"
                page={page}
                onPageChange={setPage}
              />
            </div>
            <div>
              <h2>{tr("organizations:organizationDetailPage.cardPayments")}</h2>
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
