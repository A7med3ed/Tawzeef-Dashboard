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
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";


export function BillingDetailPage() {
  useT();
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
  if (query.isPending) return <LoadingState layout="detail" label={tr("billing:billingDetailPage.loadingBillingDetail")} />;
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
    ? (record.number ?? tr("billing:billingDetailPage.invoice"))
    : tr("billing:billingDetailPage.planSubscription", { plan: humanize(record.plan) });
  const company =
    record.organization_name ??
    (record.organization_id
      ? tr("billing:billingDetailPage.organizationNumber", { id: record.organization_id })
      : tr("billing:billingDetailPage.platformBilling"));
  const currency = record.currency ?? "USD";
  return (
    <div className="record-detail">
      <AdminPageHeader
        eyebrow={tr("billing:billingDetailPage.billingInvestigation")}
        title={title}
        description={`${company} · ${record.provider}`}
        actions={
          <>
            <BackLink to="/admin/billing">{tr("billing:billingDetailPage.backToBilling")}</BackLink>
            {can("support.view") && record.organization_id ? (
              <DetailLink
                to={`/admin/support?organization_id=${record.organization_id}&type=billing${invoice ? `&linked_type=invoice&linked_id=${encodeURIComponent(id)}` : ""}`}
              >{tr("billing:billingDetailPage.viewSupportCases")}</DetailLink>
            ) : null}
            {can("support.view") &&
            can("support.manage") &&
            record.organization_id ? (
              <DetailLink
                to={`/admin/support?create=1&organization_id=${record.organization_id}&type=billing${invoice ? `&linked_type=invoice&linked_id=${encodeURIComponent(id)}` : ""}`}
              >{tr("billing:billingDetailPage.openSupportCase")}</DetailLink>
            ) : null}
            {invoice ? (
              <a
                className="button button--primary"
                href={billingApi.invoiceDownloadUrl(id)}
              >
                <Download size={16} />{" "}{tr("billing:billingDetailPage.downloadPdf")}</a>
            ) : null}
          </>
        }
      />
      <AdminDetailHero
        icon={invoice ? ReceiptText : CreditCard}
        eyebrow={invoice ? tr("billing:billingDetailPage.invoice") : tr("billing:billingDetailPage.subscription")}
        title={title}
        description={company}
        status={record.status}
        statusDomain={invoice ? "invoice" : undefined}
        reference={record.public_id ?? tr("billing:billingDetailPage.recordNumber", { id: record.id })}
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
                  label: tr("billing:billingDetailPage.total"),
                  value: formatMoney(record.total ?? 0, currency),
                  icon: ReceiptText,
                },
                {
                  label: tr("billing:billingDetailPage.paid"),
                  value: formatMoney(invoiceRecord.amount_paid, currency),
                  icon: Wallet,
                },
                {
                  label: tr("billing:billingDetailPage.remaining"),
                  value: formatMoney(invoiceRecord.amount_remaining, currency),
                  icon: CreditCard,
                },
                {
                  label: tr("billing:billingDetailPage.issued"),
                  value: formatDate(record.created_at),
                  icon: CalendarDays,
                },
              ]
            : [
                {
                  label: tr("billing:billingDetailPage.recordedPlan"),
                  value: humanize(record.plan),
                  icon: CreditCard,
                },
                {
                  label: tr("billing:billingDetailPage.recordedPrice"),
                  value: formatMoney(record.unit_amount ?? 0, currency),
                  icon: Wallet,
                },
                {
                  label: tr("billing:billingDetailPage.providerPeriodEnd"),
                  value: formatDate(record.current_period_end),
                  icon: CalendarDays,
                },
                {
                  label: tr("billing:billingDetailPage.created"),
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
              eyebrow={tr("billing:billingDetailPage.record")}
              title={tr("billing:billingDetailPage.billingContext")}
            />
            <dl className="detail-list">
              <div>
                <dt>{tr("billing:billingDetailPage.provider")}</dt>
                <dd>{record.provider}</dd>
              </div>
              <div>
                <dt>{tr("billing:billingDetailPage.providerId")}</dt>
                <dd>
                  <code>
                    {record.provider_invoice_id ??
                      record.provider_subscription_id ??
                      "—"}
                  </code>
                </dd>
              </div>
              <div>
                <dt>{tr("billing:billingDetailPage.organization")}</dt>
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
                <dt>{tr("billing:billingDetailPage.created")}</dt>
                <dd>{formatDate(record.created_at, true)}</dd>
              </div>
            </dl>
          </article>
          <article className="panel">
            <AdminDetailPanelHeader
              icon={Building2}
              eyebrow={tr("billing:billingDetailPage.investigation")}
              title={tr("billing:billingDetailPage.readOnlyRecord")}
              description={tr("billing:billingDetailPage.billingValuesReflectThePaymentProvider")}
            />
          </article>
        </aside>
        <div className="application-detail-main">
          {invoiceRecord ? (
            <>
              <article className="panel">
                <AdminDetailPanelHeader
                  icon={Wallet}
                  eyebrow={tr("billing:billingDetailPage.invoiceBreakdown")}
                  title={tr("billing:billingDetailPage.amounts")}
                />
                <dl className="detail-list">
                  <div>
                    <dt>{tr("billing:billingDetailPage.subtotal")}</dt>
                    <dd>{formatMoney(invoiceRecord.subtotal, currency)}</dd>
                  </div>
                  <div>
                    <dt>{tr("billing:billingDetailPage.tax")}</dt>
                    <dd>{formatMoney(invoiceRecord.tax, currency)}</dd>
                  </div>
                  <div>
                    <dt>{tr("billing:billingDetailPage.total")}</dt>
                    <dd>{formatMoney(record.total ?? 0, currency)}</dd>
                  </div>
                  <div>
                    <dt>{tr("billing:billingDetailPage.paid")}</dt>
                    <dd>{formatMoney(invoiceRecord.amount_paid, currency)}</dd>
                  </div>
                  <div>
                    <dt>{tr("billing:billingDetailPage.remaining")}</dt>
                    <dd>
                      {formatMoney(invoiceRecord.amount_remaining, currency)}
                    </dd>
                  </div>
                  <div>
                    <dt>{tr("billing:billingDetailPage.paidAt")}</dt>
                    <dd>{formatDate(invoiceRecord.paid_at, true)}</dd>
                  </div>
                </dl>
              </article>
              <article className="panel">
                <AdminDetailPanelHeader
                  icon={ReceiptText}
                  eyebrow={tr("billing:billingDetailPage.itemizedCharges")}
                  title={tr("billing:billingDetailPage.invoiceLines")}
                />
                <AdminDataTable
                  emptyIcon={ReceiptText}
                  label={tr("billing:billingDetailPage.invoiceLines")}
                  items={invoiceRecord.lines}
                  rowKey={(line) => line.id}
                  emptyTitle={tr("billing:billingDetailPage.noInvoiceLines")}
                  columns={[
                    {
                      key: "description",
                      label: tr("billing:billingDetailPage.description"),
                      render: (line) => <strong>{line.description}</strong>,
                    },
                    {
                      key: "quantity",
                      label: tr("billing:billingDetailPage.quantity"),
                      render: (line) => line.quantity,
                    },
                    {
                      key: "unit",
                      label: tr("billing:billingDetailPage.unitPrice"),
                      render: (line) =>
                        formatMoney(line.unit_amount, line.currency),
                    },
                    {
                      key: "amount",
                      label: tr("billing:billingDetailPage.amount"),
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
                eyebrow={tr("billing:billingDetailPage.currentCompanyPlan")}
                title={tr("billing:billingDetailPage.effectiveAccessAndProviderHistory")}
              />
              <SubscriptionAccessDetails record={record} />
              <dl className="detail-list">
                <div>
                  <dt>{tr("billing:billingDetailPage.recordedPlan")}</dt>
                  <dd>{humanize(record.plan)}</dd>
                </div>
                <div>
                  <dt>{tr("billing:billingDetailPage.recordedPrice")}</dt>
                  <dd>{formatMoney(record.unit_amount ?? 0, currency)}</dd>
                </div>
                <div>
                  <dt>{tr("billing:billingDetailPage.providerPeriodEnd")}</dt>
                  <dd>{formatDate(record.current_period_end, true)}</dd>
                </div>
                <div>
                  <dt>{tr("billing:billingDetailPage.recordedBillingCycle")}</dt>
                  <dd>
                    {record.billing_interval === "30_days"
                      ? tr("billing:billingDetailPage.30Days")
                      : record.billing_interval === "month"
                        ? tr("billing:billingDetailPage.calendarMonthHistorical")
                        : humanize(record.billing_interval)}
                  </dd>
                </div>
                <div>
                  <dt>{tr("billing:billingDetailPage.cancelAtEnd")}</dt>
                  <dd>{record.cancel_at_period_end ? tr("billing:billingDetailPage.yes") : tr("billing:billingDetailPage.no")}</dd>
                </div>
              </dl>
            </article>
          )}
        </div>
      </div>
    </div>
  );
}
