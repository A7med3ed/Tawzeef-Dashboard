import type { BillingRecord } from "@/modules/billing/services/billingApi";
import {formatDate} from "@/shared/utils/dates/formatDate";
import {humanize} from "@/shared/utils/text/humanize";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

export function SubscriptionAccessContext({
  record,
}: {
  record: BillingRecord;
}) {
  useT();
  if (!record.effective_plan)
    return <span className="muted">{tr("billing:subscriptionAccessContext.accessContextUnavailable")}</span>;
  return (
    <>
      <strong>
        {record.effective_plan_name ?? humanize(record.effective_plan)}
      </strong>
      <small>
        {record.paid_access_active ? tr("billing:subscriptionAccessContext.paidAccess") : tr("billing:subscriptionAccessContext.freeStarterFallback")} ·{" "}
        {record.support_level === "priority"
          ? tr("billing:subscriptionAccessContext.prioritySupport")
          : tr("billing:subscriptionAccessContext.basicSupport")}
      </small>
    </>
  );
}

export function SubscriptionAccessDetails({
  record,
}: {
  record: BillingRecord;
}) {
  useT();
  return (
    <>
      <dl className="detail-list">
        <div>
          <dt>{tr("billing:subscriptionAccessDetails.currentEffectivePlan")}</dt>
          <dd>
            <SubscriptionAccessContext record={record} />
          </dd>
        </div>
        <div>
          <dt>{tr("billing:subscriptionAccessDetails.paidAccessCutoff")}</dt>
          <dd>{formatDate(record.paid_access_ends_at, true)}</dd>
        </div>
        <div>
          <dt>{tr("billing:subscriptionAccessDetails.freePlanExpiry")}</dt>
          <dd>{tr("billing:subscriptionAccessDetails.starterNeverExpires")}</dd>
        </div>
      </dl>
      <p className="muted text-xs leading-5">{tr("billing:subscriptionAccessDetails.providerStatusAndRecordedPriceAre")}</p>
    </>
  );
}
