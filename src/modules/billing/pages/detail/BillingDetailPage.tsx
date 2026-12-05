import { BackLink, DetailLink } from "@/shared/components/navigation/RecordLink";
import { useAdminSession } from "@/modules/auth/context/sessionContext";
import { useQuery } from "@tanstack/react-query";
import { useAdminRealtime } from "@/shared/realtime/adminRealtimeContext";
import {
  Building2,
  CalendarDays,
  CreditCard,
  Download,
  ReceiptText,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { Link, useParams } from "react-router-dom";
import {
  billingApi,
  type BillingInvoiceDetail,
  type BillingRecord,
} from "@/modules/billing/services/billingApi";
import { AdminDataTable } from "@/shared/components/data/AdminDataTable";
import {
  AdminDetailHero,
  AdminDetailMetrics,
  AdminDetailPanelHeader,
} from "@/shared/components/layout/AdminDetail";
import { AdminPageHeader } from "@/shared/components/layout/AdminPageHeader";
import { ErrorState, LoadingState } from "@/shared/components/feedback/AsyncState";
import {formatDate} from "@/shared/utils/dates/formatDate";
import {formatMoney} from "@/shared/utils/money/formatMoney";
import {humanize} from "@/shared/utils/text/humanize";
import { SubscriptionAccessDetails } from "@/modules/billing/components/subscriptions/SubscriptionAccessContext";

export function BillingDetailPage() {
  const { can } = useAdminSession();
  const realtime = useAdminRealtime("billing");
  const { invoiceId, subscriptionId } = useParams();
  const id = invoiceId ?? subscriptionId ?? "";
  const invoice = Boolean(invoiceId);
  const query = useQuery<BillingRecord | BillingInvoiceDetail>({
    queryKey: [
      "admin-billing-detail",
      invoice ? "invoice" : "subscription",
      id,
    ],
    queryFn: async ({ signal }) =>
      invoice
        ? (await billingApi.invoice(id, signal)).invoice
        : (await billingApi.subscription(id, signal)).subscription,
    enabled: Boolean(id),
    refetchInterval: !invoice && realtime !== "connected" ? 60_000 : false,
    refetchIntervalInBackground: false,
  });
  if (query.isPending) return <LoadingState label="Loading billing detail…" />;
  if (query.error)
    return (
      <ErrorState
        error={query.error}
        message={query.error.message}
        onRetry={() => void query.refetch()}
      />
    );
  const record = query.data;
  const invoiceRecord = invoice && "lines" in record ? record : null;
  const title = invoice
    ? (record.number ?? "Invoice")
    : `${humanize(record.plan)} subscription`;
  const company =
    record.organization_name ??
    (record.organization_id
      ? `Organization #${record.organization_id}`
      : "Platform billing");
  const currency = record.currency ?? "USD";
  return (
    <div className="record-detail">
      <AdminPageHeader
        eyebrow="Billing investigation"
        title={title}
        description={`${company} · ${record.provider}`}
        actions={
          <>
            <BackLink to="/admin/billing">Back to billing</BackLink>
            {can("support.view") && record.organization_id ? (
              <DetailLink
                to={`/admin/support?organization_id=${record.organization_id}&type=billing${invoice ? `&linked_type=invoice&linked_id=${encodeURIComponent(id)}` : ""}`}
              >
                View support cases
              </DetailLink>
            ) : null}
            {can("support.view") &&
            can("support.manage") &&
            record.organization_id ? (
              <DetailLink
                to={`/admin/support?create=1&organization_id=${record.organization_id}&type=billing${invoice ? `&linked_type=invoice&linked_id=${encodeURIComponent(id)}` : ""}`}
              >
                Open support case
              </DetailLink>
            ) : null}
            {invoice ? (
              <a
                className="button button--primary"
                href={billingApi.invoiceDownloadUrl(id)}
              >
                <Download size={16} /> Download PDF
              </a>
            ) : null}
          </>
        }
      />
      <AdminDetailHero
        icon={invoice ? ReceiptText : CreditCard}
        eyebrow={invoice ? "Invoice" : "Subscription"}
        title={title}
        description={company}
        status={record.status}
        statusDomain={invoice ? "invoice" : undefined}
        reference={record.public_id ?? `Record #${record.id}`}
        meta={
          <span>
            <CreditCard size={14} />
            {humanize(record.provider)}
          </span>
        }
      />
      <AdminDetailMetrics
        items={
          invoiceRecord
            ? [
                {
                  label: "Total",
                  value: formatMoney(record.total ?? 0, currency),
                  icon: ReceiptText,
                },
                {
                  label: "Paid",
                  value: formatMoney(invoiceRecord.amount_paid, currency),
                  icon: Wallet,
                },
                {
                  label: "Remaining",
                  value: formatMoney(invoiceRecord.amount_remaining, currency),
                  icon: CreditCard,
                },
                {
                  label: "Issued",
                  value: formatDate(record.created_at),
                  icon: CalendarDays,
                },
              ]
            : [
                {
                  label: "Recorded plan",
                  value: humanize(record.plan),
                  icon: CreditCard,
                },
                {
                  label: "Recorded price",
                  value: formatMoney(record.unit_amount ?? 0, currency),
                  icon: Wallet,
                },
                {
                  label: "Provider period end",
                  value: formatDate(record.current_period_end),
                  icon: CalendarDays,
                },
                {
                  label: "Created",
                  value: formatDate(record.created_at),
                  icon: ReceiptText,
                },
              ]
        }
      />
      <div className="application-detail-layout">
        <aside className="application-detail-side">
          <article className="panel">
            <AdminDetailPanelHeader
              icon={ShieldCheck}
              eyebrow="Record"
              title="Billing context"
            />
            <dl className="detail-list">
              <div>
                <dt>Provider</dt>
                <dd>{record.provider}</dd>
              </div>
              <div>
                <dt>Provider ID</dt>
                <dd>
                  <code>
                    {record.provider_invoice_id ??
                      record.provider_subscription_id ??
                      "—"}
                  </code>
                </dd>
              </div>
              <div>
                <dt>Organization</dt>
                <dd>
                  {record.organization_id ? (
                    <Link
                      className="text-link"
                      to={`/admin/organizations/${record.organization_id}`}
                    >
                      {company}
                    </Link>
                  ) : (
                    company
                  )}
                </dd>
              </div>
              <div>
                <dt>Created</dt>
                <dd>{formatDate(record.created_at, true)}</dd>
              </div>
            </dl>
          </article>
          <article className="panel">
            <AdminDetailPanelHeader
              icon={Building2}
              eyebrow="Investigation"
              title="Read-only record"
              description="Billing values reflect the payment provider. Use the organization record for related account context."
            />
          </article>
        </aside>
        <div className="application-detail-main">
          {invoiceRecord ? (
            <>
              <article className="panel">
                <AdminDetailPanelHeader
                  icon={Wallet}
                  eyebrow="Invoice breakdown"
                  title="Amounts"
                />
                <dl className="detail-list">
                  <div>
                    <dt>Subtotal</dt>
                    <dd>{formatMoney(invoiceRecord.subtotal, currency)}</dd>
                  </div>
                  <div>
                    <dt>Tax</dt>
                    <dd>{formatMoney(invoiceRecord.tax, currency)}</dd>
                  </div>
                  <div>
                    <dt>Total</dt>
                    <dd>{formatMoney(record.total ?? 0, currency)}</dd>
                  </div>
                  <div>
                    <dt>Paid</dt>
                    <dd>{formatMoney(invoiceRecord.amount_paid, currency)}</dd>
                  </div>
                  <div>
                    <dt>Remaining</dt>
                    <dd>
                      {formatMoney(invoiceRecord.amount_remaining, currency)}
                    </dd>
                  </div>
                  <div>
                    <dt>Paid at</dt>
                    <dd>{formatDate(invoiceRecord.paid_at, true)}</dd>
                  </div>
                </dl>
              </article>
              <article className="panel">
                <AdminDetailPanelHeader
                  icon={ReceiptText}
                  eyebrow="Itemized charges"
                  title="Invoice lines"
                />
                <AdminDataTable
                  emptyIcon={ReceiptText}
                  label="Invoice lines"
                  items={invoiceRecord.lines}
                  rowKey={(line) => line.id}
                  emptyTitle="No invoice lines"
                  columns={[
                    {
                      key: "description",
                      label: "Description",
                      render: (line) => <strong>{line.description}</strong>,
                    },
                    {
                      key: "quantity",
                      label: "Quantity",
                      render: (line) => line.quantity,
                    },
                    {
                      key: "unit",
                      label: "Unit price",
                      render: (line) =>
                        formatMoney(line.unit_amount, line.currency),
                    },
                    {
                      key: "amount",
                      label: "Amount",
                      render: (line) => formatMoney(line.amount, line.currency),
                    },
                  ]}
                />
              </article>
            </>
          ) : (
            <article className="panel">
              <AdminDetailPanelHeader
                icon={CalendarDays}
                eyebrow="Current company plan"
                title="Effective access and provider history"
              />
              <SubscriptionAccessDetails record={record} />
              <dl className="detail-list">
                <div>
                  <dt>Recorded plan</dt>
                  <dd>{humanize(record.plan)}</dd>
                </div>
                <div>
                  <dt>Recorded price</dt>
                  <dd>{formatMoney(record.unit_amount ?? 0, currency)}</dd>
                </div>
                <div>
                  <dt>Provider period end</dt>
                  <dd>{formatDate(record.current_period_end, true)}</dd>
                </div>
                <div>
                  <dt>Recorded billing cycle</dt>
                  <dd>
                    {record.billing_interval === "30_days"
                      ? "30 days"
                      : record.billing_interval === "month"
                        ? "Calendar month (historical)"
                        : humanize(record.billing_interval)}
                  </dd>
                </div>
                <div>
                  <dt>Cancel at end</dt>
                  <dd>{record.cancel_at_period_end ? "Yes" : "No"}</dd>
                </div>
              </dl>
            </article>
          )}
        </div>
      </div>
    </div>
  );
}
