import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { billingApi, type BillingKind, type BillingRecord, type BillingReviewResource } from "@/modules/billing/services/billingApi";
import { useAdminSession } from "@/modules/auth/context/sessionContext";
import { ConfirmDialog } from "@/shared/components/feedback/ConfirmDialog";
import {formatDate} from "@/shared/utils/dates/formatDate";

const resources: Record<BillingKind, BillingReviewResource> = { subscriptions: "subscription", invoices: "invoice", payments: "payment", "checkout-sessions": "checkout", "webhook-events": "webhook", customers: "customer" };

export function BillingRetentionReview({ kind, item }: { kind: BillingKind; item: BillingRecord }) {
  const { can } = useAdminSession();
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const mutation = useMutation({ mutationFn: () => billingApi.reviewRetention(resources[kind], item.id, reason.trim()), onSuccess: async () => { setOpen(false); setReason(""); await client.invalidateQueries({ queryKey: ["admin-billing"] }); } });
  if (item.payload_minimized_at) return <small>Extra details removed {formatDate(item.payload_minimized_at)}</small>;
  if (item.retention_reviewed_at) return <small>Reviewed {formatDate(item.retention_reviewed_at)}; 90-day minimum wait</small>;
  if (!can("billing.manage")) return <small>Not reviewed</small>;
  const terminal = kind === "customers" || (kind === "subscriptions" ? item.status === "canceled" : kind === "invoices" ? ["paid", "void"].includes(item.status) : kind === "payments" ? item.status === "succeeded" && item.kind !== "refund" : kind === "webhook-events" ? ["processed", "ignored"].includes(item.status) : ["completed", "expired", "failed", "cancelled"].includes(item.status));
  return <>
    <button className="button button--secondary button--small" type="button" disabled={!terminal} title={terminal ? "Confirm payment records are complete before approving removal of extra details" : "Active work is protected"} onClick={() => { setOpen(true); mutation.reset(); }}>Review details</button>
    <ConfirmDialog state={open ? { title: "Review extra payment details?", message: "Confirm that payment records are complete and these extra details are not needed for a dispute, refund, payment retry or legal requirement. Nothing is deleted now. Extra details may be removed after at least 90 days; financial records and payment confirmations remain. The review may be refused if the details are still needed.", confirmLabel: "Record review", requireReason: true } : null} reason={reason} onReasonChange={setReason} busy={mutation.isPending} onCancel={() => { if (!mutation.isPending) setOpen(false); }} onConfirm={() => mutation.mutate()} confirmDisabled={reason.trim().length < 5} error={mutation.error?.message} />
  </>;
}
