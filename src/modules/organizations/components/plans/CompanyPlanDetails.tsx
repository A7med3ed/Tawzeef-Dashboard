import type { AdminOrganizationSupportContext } from "@/shared/services/generated/types.gen";
import { StatusPill } from "@/shared/components/records/StatusPill";
import {formatDate} from "@/shared/utils/dates/formatDate";
import {formatMoney} from "@/shared/utils/money/formatMoney";

export function CompanyPlanDetails({
  subscription,
}: {
  subscription: AdminOrganizationSupportContext["billing"]["subscription"];
}) {
  const free = subscription.plan === "starter";
  const limit = (key: string) => {
    const value = subscription.limits[key];
    return value === null
      ? "Unlimited"
      : typeof value === "number"
        ? value.toLocaleString("en")
        : "—";
  };
  return (
    <>
      <dl className="detail-list">
        <div>
          <dt>Current effective plan</dt>
          <dd>{subscription.name}</dd>
        </div>
        <div>
          <dt>Access</dt>
          <dd>
            <StatusPill value={subscription.status} />
          </dd>
        </div>
        <div>
          <dt>{free ? "Price" : "Price / 30 days"}</dt>
          <dd>
            {free ? "Free" : formatMoney(subscription.monthly_price * 100)}
          </dd>
        </div>
        <div>
          <dt>Paid access ends</dt>
          <dd>
            {free
              ? "No expiry — free Starter"
              : formatDate(subscription.current_period_end, true)}
          </dd>
        </div>
        <div>
          <dt>Support benefit</dt>
          <dd>
            {subscription.limits.support === "priority"
              ? "Priority — new tickets start High"
              : "Basic — new tickets start Normal"}
          </dd>
        </div>
        <div>
          <dt>Active vacancy allowance</dt>
          <dd>{limit("active_vacancies")}</dd>
        </div>
        <div>
          <dt>Team seats (owner excluded)</dt>
          <dd>{limit("team_members")}</dd>
        </div>
        <div>
          <dt>Applications per vacancy</dt>
          <dd>{limit("applications_per_vacancy")}</dd>
        </div>
        <div>
          <dt>Team role selection</dt>
          <dd>
            {subscription.limits.team_roles === true
              ? "Business roles available"
              : "Recruiter only"}
          </dd>
        </div>
      </dl>
      <p className="muted text-xs leading-5">
        Current access follows the free Starter / 30-day paid policy. Historical
        provider records and invoices remain unchanged. Pending invitations
        reserve seats. Existing above-limit records are retained after
        downgrade; new actions are limited by the current plan.
      </p>
    </>
  );
}
