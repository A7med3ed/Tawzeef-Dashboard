import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { billingApi, type BillingKind, type BillingRecord, type BillingReviewResource } from "@/modules/billing/services/billingApi";
import { useAdminSession } from "@/modules/auth/context/sessionContext";
import { ConfirmDialog } from "@/shared/components/feedback/ConfirmDialog";
import {formatDate} from "@/shared/utils/dates/formatDate";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

const resources: Record<BillingKind, BillingReviewResource> = { subscriptions: "subscription", invoices: "invoice", payments: "payment", "checkout-sessions": "checkout", "webhook-events": "webhook", customers: "customer" };

export function BillingRetentionReview({ kind, item }: { kind: BillingKind; item: BillingRecord }) {
  useT();
  const { can } = useAdminSession();
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const mutation = useMutation({ mutationFn: () => billingApi.reviewRetention(resources[kind], item.id, reason.trim()), onSuccess: async () => { setOpen(false); setReason(""); await client.invalidateQueries({ queryKey: ["admin-billing"] }); } });
  if (item.payload_minimized_at) return <small>{tr("billing:billingRetentionReview.extraDetailsRemoved", { value: formatDate(item.payload_minimized_at) })}</small>;
  if (item.retention_reviewed_at) return <small>{tr("billing:billingRetentionReview.reviewed90DayMinimumWait", { value: formatDate(item.retention_reviewed_at) })}</small>;
  if (!can("billing.manage")) return <small>{tr("billing:billingRetentionReview.notReviewed")}</small>;
  const terminal = kind === "customers" || (kind === "subscriptions" ? item.status === "canceled" : kind === "invoices" ? ["paid", "void"].includes(item.status) : kind === "payments" ? item.status === "succeeded" && item.kind !== "refund" : kind === "webhook-events" ? ["processed", "ignored"].includes(item.status) : ["completed", "expired", "failed", "cancelled"].includes(item.status));
  return <>
    <button className="button button--secondary button--small" type="button" disabled={!terminal} title={terminal ? tr("billing:billingRetentionReview.confirmPaymentRecordsAreCompleteBefore") : tr("billing:billingRetentionReview.activeWorkIsProtected")} onClick={() => { setOpen(true); mutation.reset(); }}>{tr("billing:billingRetentionReview.reviewDetails")}</button>
    <ConfirmDialog state={open ? { title: tr("billing:billingRetentionReview.reviewExtraPaymentDetails"), message: tr("billing:billingRetentionReview.confirmThatPaymentRecordsAreComplete"), confirmLabel: tr("billing:billingRetentionReview.recordReview"), requireReason: true } : null} reason={reason} onReasonChange={setReason} busy={mutation.isPending} onCancel={() => { if (!mutation.isPending) setOpen(false); }} onConfirm={() => mutation.mutate()} confirmDisabled={reason.trim().length < 5} error={mutation.error?.message} />
  </>;
}
