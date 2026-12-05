import {
type BillingRecord
} from "@/modules/billing/services/billingApi";
import { AdminDataTable } from "@/shared/components/data/AdminDataTable";
import { AdminPageHeader } from "@/shared/components/layout/AdminPageHeader";
import { ErrorState,LoadingState } from "@/shared/components/feedback/AsyncState";
import { HorizontalSelectionRow } from "@/shared/components/navigation/HorizontalSelectionRow";
import { DetailLink } from "@/shared/components/navigation/RecordLink";
import { StatusPill } from "@/shared/components/records/StatusPill";
import {AdminFormErrors} from "@/shared/components/forms/AdminFormFields";
import {formatDate} from "@/shared/utils/dates/formatDate";
import {formatMoney} from "@/shared/utils/money/formatMoney";
import {humanize} from "@/shared/utils/text/humanize";
import {
BadgeCheck,
CreditCard,
ReceiptText,
Search,
ShoppingCart,
UsersRound,
Webhook,
} from "lucide-react";
import { Link } from "react-router-dom";
import { kinds,useBillingPage } from '../../hooks/useBillingPage';

import { BillingRetentionReview } from "@/modules/billing/components/retention/BillingRetentionReview";
import { SubscriptionAccessContext } from "@/modules/billing/components/subscriptions/SubscriptionAccessContext";



export function BillingPage() {
  const {kind, filters, draftForm, draft, setDraft, query, apply} = useBillingPage();
  return (
    <>
      <AdminPageHeader
        filters={filters}
        eyebrow="Financial operations"
        title="Billing"
        description="Review subscriptions, invoices, payments and payment updates."
      />

      {kind === "subscriptions" ? (
        <p className="muted text-xs leading-5" role="note">
          Provider status and price describe the stored billing record. Current
          access is shown separately. Free Starter companies with no billing
          history appear in Organizations, not as artificial paid subscriptions.
        </p>
      ) : null}
      <HorizontalSelectionRow
        as="nav"
        selection={kind}
        className="detail-tabs"
        aria-label="Billing collections"
      >
        {kinds.map((item) => (
          <button
            aria-current={item === kind ? "page" : undefined}
            className={`detail-tab ${item === kind ? "detail-tab--active" : ""}`}
            key={item}
            onClick={() =>
              apply({ view: item, ...filters, status: "", page: 1 })
            }
            type="button"
          >
            <CreditCard size={15} /> {humanize(item)}
          </button>
        ))}
      </HorizontalSelectionRow>
      <form
        className="filter-bar filter-bar--4"
        noValidate
        onSubmit={draftForm.handleSubmit}
      >
        <label className="filter-bar__search">
          <span>Search</span>
          <input
            placeholder="Company, owner, number, or provider ID"
            value={draft.search}
            onChange={(event) =>
              setDraft({ ...draft, search: event.target.value })
            }
          />
        </label>
        <label>
          <span>Status</span>
          <input
            placeholder={
              kind === "customers" ? "Not applicable" : "Filter by status"
            }
            disabled={kind === "customers"}
            value={draft.status}
            onChange={(event) =>
              setDraft({ ...draft, status: event.target.value })
            }
          />
        </label>
        <label>
          <span>Provider</span>
          <input
            placeholder="Provider name"
            value={draft.provider}
            onChange={(event) =>
              setDraft({ ...draft, provider: event.target.value })
            }
          />
        </label>
        <button className="button button--primary" type="submit">
          <Search size={16} /> Apply
        </button>
      </form>
      <AdminFormErrors form={draftForm} />
      {query.isPending ? (
        <LoadingState label="Loading billing records…" />
      ) : query.error ? (
        <ErrorState
          error={query.error}
          message={query.error.message}
          onRetry={() => void query.refetch()}
        />
      ) : (
        <AdminDataTable
          emptyTitle={`No ${humanize(kind)} found`}
          emptyMessage="Try another search, status, or date range."
          emptyIcon={
            {
              subscriptions: BadgeCheck,
              invoices: ReceiptText,
              payments: CreditCard,
              "checkout-sessions": ShoppingCart,
              "webhook-events": Webhook,
              customers: UsersRound,
            }[kind]
          }
          label={humanize(kind)}
          items={query.data.items}
          rowKey={(item) => item.public_id ?? item.id}
          pagination={query.data.pagination}
          paginationBusy={query.isPlaceholderData}
          onPageChange={(page) => apply({ view: kind, ...filters, page })}
          columns={[
            {
              key: "record",
              label: humanize(kind),
              render: (item) => (
                <>
                  <strong>
                    {item.name ??
                      item.provider_customer_id ??
                      item.number ??
                      item.provider_subscription_id ??
                      item.provider_payment_id ??
                      item.provider_checkout_session_id ??
                      item.provider_event_id ??
                      item.public_id ??
                      `#${item.id}`}
                  </strong>
                  <small>
                    {item.event_type ?? item.plan ?? item.kind ?? item.provider}
                  </small>
                </>
              ),
            },
            {
              key: "company",
              label: "Organization",
              render: (item) =>
                item.organization_id ? (
                  <Link
                    className="text-link"
                    to={`/admin/organizations/${item.organization_id}`}
                  >
                    {item.organization_name ?? `#${item.organization_id}`}
                  </Link>
                ) : (
                  "Platform"
                ),
            },
            {
              key: "status",
              label: kind === "subscriptions" ? "Provider status" : "Status",
              render: (item) => (
                <StatusPill
                  value={item.status}
                  domain={kind === "invoices" ? "invoice" : undefined}
                />
              ),
            },
            ...(kind === "subscriptions"
              ? [
                  {
                    key: "access",
                    label: "Current access",
                    render: (item: BillingRecord) => (
                      <SubscriptionAccessContext record={item} />
                    ),
                  },
                ]
              : []),
            {
              key: "amount",
              label: "Amount",
              render: (item) =>
                item.currency &&
                (item.total ??
                  item.amount ??
                  item.amount_total ??
                  item.unit_amount) !== undefined
                  ? formatMoney(
                      item.total ??
                        item.amount ??
                        item.amount_total ??
                        item.unit_amount ??
                        0,
                      item.currency,
                    )
                  : "—",
            },
            {
              key: "created",
              label: "Created",
              render: (item) => formatDate(item.created_at, true),
            },
            {
              key: "retention",
              label: "Data retention",
              render: (item) => (
                <BillingRetentionReview kind={kind} item={item} />
              ),
            },
            {
              key: "action",
              label: "",
              render: (item) =>
                kind === "invoices" && item.public_id ? (
                  <DetailLink to={`/admin/billing/invoices/${item.public_id}`}>
                    Inspect
                  </DetailLink>
                ) : kind === "subscriptions" && item.public_id ? (
                  <DetailLink
                    to={`/admin/billing/subscriptions/${item.public_id}`}
                  >
                    Inspect
                  </DetailLink>
                ) : null,
            },
          ]}
        />
      )}
    </>
  );
}
