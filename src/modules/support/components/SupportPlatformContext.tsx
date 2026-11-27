import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useAdminSession } from "@/modules/auth/context/sessionContext";
import { usersApi } from "@/modules/users/api/usersApi";
import { organizationsApi } from "@/modules/organizations/api/organizationsApi";
import { ErrorState, SectionLoadingState } from "@/shared/components/AsyncState";
import { DetailLink } from "@/shared/components/RecordLink";
import { StatusPill } from "@/shared/components/StatusPill";

export function SupportPlatformContext({
  requesterId,
  organizationId,
}: {
  requesterId: number;
  organizationId: number | null;
}) {
  const { can } = useAdminSession();
  const [expanded, setExpanded] = useState(false);
  const contentId = useId();
  const userAllowed = can("users.view");
  const organizationAllowed =
    organizationId !== null && can("organizations.view");
  const user = useQuery({
    queryKey: ["admin-user-support", String(requesterId)],
    queryFn: ({ signal }) => usersApi.support(String(requesterId), signal),
    enabled: expanded && userAllowed,
  });
  const organization = useQuery({
    queryKey: ["admin-organization-support", String(organizationId)],
    queryFn: ({ signal }) =>
      organizationsApi.support(String(organizationId), signal),
    enabled: expanded && organizationAllowed,
    refetchInterval: expanded && organizationAllowed ? 60_000 : false,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: "always",
  });
  if (!userAllowed && !organizationAllowed) return null;
  return (
    <section className="panel support-context">
      <div className="support-context__header">
        <h2>Platform context</h2>
        <button
          type="button"
          className="application-open-link support-context__toggle"
          aria-expanded={expanded}
          aria-controls={contentId}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? "Hide platform context" : "Load platform context"}
          <ChevronDown aria-hidden="true" size={15} />
        </button>
      </div>
      <div id={contentId} className="support-context__body" hidden={!expanded}>
        {expanded ? (
          <>
            {(userAllowed && user.isPending) ||
            (organizationAllowed && organization.isPending) ? (
              <SectionLoadingState label="Loading platform context…" />
            ) : null}
            {userAllowed && user.error ? (
              <ErrorState error={user.error}
                message={user.error.message}
                onRetry={() => void user.refetch()}
              />
            ) : null}
            {organizationAllowed && organization.error ? (
              <ErrorState error={organization.error}
                message={organization.error.message}
                onRetry={() => void organization.refetch()}
              />
            ) : null}
            {userAllowed && user.data ? (
              <dl className="detail-list">
                <div>
                  <dt>Account memberships</dt>
                  <dd>{user.data.context.memberships.length}</dd>
                </div>
                {can("applications.view") ? (
                  <div>
                    <dt>Requester applications</dt>
                    <dd>
                      {user.data.context.applications.total}{" "}
                      <DetailLink
                        to={`/admin/applications?candidate_id=${requesterId}`}
                      >
                        View requester applications
                      </DetailLink>
                    </dd>
                  </div>
                ) : null}
                {user.data.context.profile ? (
                  <div>
                    <dt>Profile headline</dt>
                    <dd>
                      {user.data.context.profile.headline || "Not provided"}
                    </dd>
                  </div>
                ) : null}
              </dl>
            ) : null}
            {organizationAllowed && organization.data ? (
              <dl className="detail-list">
                <div>
                  <dt>Company members</dt>
                  <dd>{organization.data.context.team.member_count}</dd>
                </div>
                {can("jobs.view") ? (
                  <div>
                    <dt>Company vacancies</dt>
                    <dd>
                      {organization.data.context.jobs.total}{" "}
                      <DetailLink
                        to={`/admin/jobs?organization_id=${organizationId}`}
                      >
                        View company vacancies
                      </DetailLink>
                    </dd>
                  </div>
                ) : null}
                {can("applications.view") ? (
                  <div>
                    <dt>Company applications</dt>
                    <dd>
                      {organization.data.context.applications.total}{" "}
                      <DetailLink
                        to={`/admin/applications?organization_id=${organizationId}`}
                      >
                        View company applications
                      </DetailLink>
                    </dd>
                  </div>
                ) : null}
                {can("billing.view") ? (
                  <>
                    <div>
                      <dt>Current effective plan</dt>
                      <dd>
                        {organization.data.context.billing.subscription.name}{" "}
                        <StatusPill
                          value={
                            organization.data.context.billing.subscription
                              .status
                          }
                        />
                      </dd>
                    </div>
                    <div>
                      <dt>Support benefit</dt>
                      <dd>
                        {organization.data.context.billing.subscription.limits
                          .support === "priority"
                          ? "Priority — new tickets start High"
                          : "Basic — new tickets start Normal"}
                      </dd>
                    </div>
                    <div>
                      <dt>Invoices by state</dt>
                      <dd>
                        {Object.entries(
                          organization.data.context.billing.invoices_by_status,
                        ).map(([status, count]) => (
                          <span key={status}>
                            <StatusPill value={status} domain="invoice" />{" "}
                            {count}{" "}
                          </span>
                        ))}{" "}
                        <DetailLink
                          to={`/admin/billing?view=invoices&organization_id=${organizationId}`}
                        >
                          View company invoices
                        </DetailLink>
                      </dd>
                    </div>
                  </>
                ) : null}
              </dl>
            ) : null}
          </>
        ) : null}
      </div>
    </section>
  );
}
