import type { BillingRecord } from "@/modules/billing/services/billingApi";
import {formatDate} from "@/shared/utils/dates/formatDate";
import {humanize} from "@/shared/utils/text/humanize";

export function SubscriptionAccessContext({
  record,
}: {
  record: BillingRecord;
}) {
  if (!record.effective_plan)
    return <span className="muted">Access context unavailable</span>;
  return (
    <>
      <strong>
        {record.effective_plan_name ?? humanize(record.effective_plan)}
      </strong>
      <small>
        {record.paid_access_active ? "Paid access" : "Free Starter fallback"} ·{" "}
        {record.support_level === "priority"
          ? "Priority support"
          : "Basic support"}
      </small>
    </>
  );
}

export function SubscriptionAccessDetails({
  record,
}: {
  record: BillingRecord;
}) {
  return (
    <>
      <dl className="detail-list">
        <div>
          <dt>Current effective plan</dt>
          <dd>
            <SubscriptionAccessContext record={record} />
          </dd>
        </div>
        <div>
          <dt>Paid access cutoff</dt>
          <dd>{formatDate(record.paid_access_ends_at, true)}</dd>
        </div>
        <div>
          <dt>Free plan expiry</dt>
          <dd>Starter never expires</dd>
        </div>
      </dl>
      <p className="muted text-xs leading-5">
        Provider status and recorded price are historical billing facts, not
        proof of current access. Expired, canceled or inactive paid plans fall
        back to free Starter immediately. Existing ticket priorities and staff
        overrides are preserved.
      </p>
    </>
  );
}
