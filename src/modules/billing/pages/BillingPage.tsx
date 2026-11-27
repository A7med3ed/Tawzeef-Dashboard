import { sameListPage } from "@/shared/lib/pageTransition";
import { HorizontalSelectionRow } from "@/shared/components/HorizontalSelectionRow";
import {
  useAdminForm,
  AdminFormErrors,
  filterSchema,
  backendPage,
} from "@/shared/forms/adminForms";
import { DetailLink } from "@/shared/components/RecordLink";
import { useQuery } from "@tanstack/react-query";
import { CreditCard, Search, BadgeCheck, ReceiptText, ShoppingCart, Webhook, UsersRound } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import {
  billingApi,
  type BillingKind,
  type BillingRecord,
} from "@/modules/billing/api/billingApi";
import { AdminDataTable } from "@/shared/components/AdminDataTable";
import { AdminPageHeader } from "@/shared/components/AdminPageHeader";
import { ErrorState, LoadingState } from "@/shared/components/AsyncState";
import { StatusPill } from "@/shared/components/StatusPill";
import { formatDate, formatMoney, humanize } from "@/shared/lib/format";

import { BillingRetentionReview } from "../components/BillingRetentionReview";
import { SubscriptionAccessContext } from "../components/SubscriptionAccessContext";

const kinds: BillingKind[] = [
  "subscriptions",
  "invoices",
  "payments",
  "checkout-sessions",
  "webhook-events",
  "customers",
];

export function BillingPage() {
  const [params, setParams] = useSearchParams();
  const requested = params.get("view") as BillingKind | null;
  const kind =
    requested && kinds.includes(requested) ? requested : "subscriptions";
  const filters = {
    search: params.get("search") ?? "",
    status: params.get("status") ?? "",
    provider: params.get("provider") ?? "",
    organization_id: params.get("organization_id") ?? "",
    page: backendPage(params.get("page")),
  };
  const draftForm = useAdminForm({
    initialValues: filters,
    enableReinitialize: true,
    validationSchema: filterSchema(filters),
    onSubmit: (draft) => apply({ view: kind, ...draft, page: 1 }),
  });
  const { values: draft, setValues: setDraft } = draftForm;
  const query = useQuery({
    queryKey: ["admin-billing", kind, filters], placeholderData: sameListPage(["admin-billing", kind, filters]),
    queryFn: ({ signal }) => billingApi.list(kind, filters, signal),
    refetchInterval: kind === "subscriptions" ? 60_000 : false,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: "always",
  });
  const apply = (next: Record<string, string | number>) =>
    setParams(
      Object.fromEntries(
        Object.entries(next)
          .filter(([, value]) => value !== "")
          .map(([key, value]) => [key, String(value)]),
      ),
    );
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
      <HorizontalSelectionRow as="nav" selection={kind} className="detail-tabs" aria-label="Billing collections">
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
        <ErrorState error={query.error}
          message={query.error.message}
          onRetry={() => void query.refetch()}
        />
      ) : (
        <AdminDataTable emptyTitle={`No ${humanize(kind)} found`} emptyMessage="Try another search, status, or date range." emptyIcon={({ subscriptions: BadgeCheck, invoices: ReceiptText, payments: CreditCard, "checkout-sessions": ShoppingCart, "webhook-events": Webhook, customers: UsersRound })[kind]}
          label={humanize(kind)}
          items={query.data.items}
          rowKey={(item) => item.public_id ?? item.id}
          pagination={query.data.pagination} paginationBusy={query.isPlaceholderData}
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
