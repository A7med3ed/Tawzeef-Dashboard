import { formatNumber } from "@/i18n/format";
import type { AdminOrganizationSupportContext } from "@/shared/services/generated/types.gen";
import { StatusPill } from "@/shared/components/records/StatusPill";
import {formatDate} from "@/shared/utils/dates/formatDate";
import {formatWholeMoney} from "@/shared/utils/money/formatMoney";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

export function CompanyPlanDetails({
  subscription,
}: {
  subscription: AdminOrganizationSupportContext["billing"]["subscription"];
}) {
  useT();
  const free = subscription.plan === "starter";
  const limit = (key: string) => {
    const value = subscription.limits[key];
    return value === null
      ? tr("billing:planEditorCard.unlimited")
      : typeof value === "number"
        ? formatNumber(value)
        : "—";
  };
  return (
    <>
      <dl className="detail-list">
        <div>
          <dt>{tr("organizations:companyPlanDetails.currentEffectivePlan")}</dt>
          <dd>{subscription.name}</dd>
        </div>
        <div>
          <dt>{tr("organizations:companyPlanDetails.access")}</dt>
          <dd>
            <StatusPill value={subscription.status} />
          </dd>
        </div>
        <div>
          <dt>{free ? tr("organizations:companyPlanDetails.price") : tr("organizations:companyPlanDetails.price30Days")}</dt>
          <dd>
            {free ? tr("organizations:companyPlanDetails.free") : formatWholeMoney(subscription.monthly_price, subscription.currency)}
          </dd>
        </div>
        <div>
          <dt>{tr("organizations:companyPlanDetails.paidAccessEnds")}</dt>
          <dd>
            {free
              ? tr("organizations:companyPlanDetails.noExpiryFreeStarter")
              : formatDate(subscription.current_period_end, true)}
          </dd>
        </div>
        <div>
          <dt>{tr("organizations:companyPlanDetails.supportBenefit")}</dt>
          <dd>
            {subscription.limits.support === "priority"
              ? tr("organizations:companyPlanDetails.priorityNewTicketsStartHigh")
              : tr("organizations:companyPlanDetails.basicNewTicketsStartNormal")}
          </dd>
        </div>
        <div>
          <dt>{tr("organizations:companyPlanDetails.activeVacancyAllowance")}</dt>
          <dd>{limit("active_vacancies")}</dd>
        </div>
        <div>
          <dt>{tr("organizations:companyPlanDetails.teamSeatsOwnerExcluded")}</dt>
          <dd>{limit("team_members")}</dd>
        </div>
        <div>
          <dt>{tr("organizations:companyPlanDetails.applicationsPerVacancy")}</dt>
          <dd>{limit("applications_per_vacancy")}</dd>
        </div>
        <div>
          <dt>{tr("organizations:companyPlanDetails.teamRoleSelection")}</dt>
          <dd>
            {subscription.limits.team_roles === true
              ? tr("organizations:companyPlanDetails.businessRolesAvailable")
              : tr("organizations:companyPlanDetails.recruiterOnly")}
          </dd>
        </div>
      </dl>
      <p className="muted text-xs leading-5">{tr("organizations:companyPlanDetails.currentAccessFollowsTheFreeStarter")}</p>
    </>
  );
}
