import type { AdminBillingSubscription } from "@/shared/services/generated/types.gen";

export type BillingKind =
  | "subscriptions"
  | "invoices"
  | "payments"
  | "checkout-sessions"
  | "webhook-events"
  | "customers";

export type BillingReviewResource =
  "subscription" | "invoice" | "payment" | "checkout" | "webhook" | "customer";

export type BillingRecord = Partial<
  Pick<
    AdminBillingSubscription,
    | "effective_plan"
    | "effective_plan_name"
    | "paid_access_active"
    | "paid_access_ends_at"
    | "support_level"
    | "billing_interval"
    | "current_period_start"
  >
> & {
  id: number;
  public_id?: string;
  organization_id?: number;
  organization_name?: string;
  owner_email?: string;
  provider: string;
  status: string;
  plan?: string;
  currency?: string;
  unit_amount?: number;
  amount?: number;
  amount_total?: number;
  total?: number;
  number?: string | null;
  provider_subscription_id?: string | null;
  provider_invoice_id?: string | null;
  provider_payment_id?: string | null;
  provider_checkout_session_id?: string | null;
  provider_event_id?: string;
  event_type?: string;
  kind?: string;
  failure_code?: string | null;
  failure_message?: string | null;
  last_error?: string | null;
  attempts?: number;
  current_period_end?: string | null;
  cancel_at_period_end?: boolean;
  created_at?: string | null;
  name?: string;
  provider_customer_id?: string | null;
  retention_reviewed_at?: string | null;
  payload_minimized_at?: string | null;
};

export type BillingInvoiceDetail = BillingRecord & {
  subtotal: number;
  tax: number;
  discount: number;
  amount_due: number;
  amount_paid: number;
  amount_remaining: number;
  period_start: string | null;
  period_end: string | null;
  paid_at: string | null;
  lines: Array<{
    id: number;
    description: string;
    quantity: number;
    unit_amount: number;
    amount: number;
    currency: string;
  }>;
  payments: BillingRecord[];
};
