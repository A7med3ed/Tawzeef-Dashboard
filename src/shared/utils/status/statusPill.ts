export type StatusPillTone = "positive" | "negative" | "warning" | "info" | "purple" | "teal" | "neutral";
export type StatusPillDomain = "support" | "invoice";

// Shared user-facing states keep their color families. Admin-only states are
// assigned deliberately; neutral also represents known inactive/terminal states.
export const statusPillTones = {
  active: "positive", verified: "positive", paid: "positive", completed: "positive",
  published: "positive", clean: "positive", in_consideration: "positive", sent: "positive",
  ready: "positive", succeeded: "positive", processed: "positive", resolved: "positive",
  ok: "positive", healthy: "positive", approved: "positive", signed_in: "positive",
  blocked: "negative", suspended: "negative", rejected: "negative", failed: "negative",
  unpaid: "negative", closed: "negative", deleted: "negative", uncollectible: "negative",
  urgent: "negative", breached: "negative", unavailable: "negative",
  pending: "warning", pending_admin: "warning", pending_target: "warning",
  past_due: "warning", incomplete: "warning", paused: "warning", invited: "warning",
  due: "warning", high: "warning", due_soon: "warning", waiting_on_customer: "warning", degraded: "warning", stale: "warning",
  partially_refunded: "warning", open: "warning",
  partial_failed: "warning", not_shared: "warning",
  submitted: "info", trusted: "info", scheduled: "info", processing: "info",
  received: "info", in_progress: "info", normal: "info", signup_required: "info",
  queued: "info", preparing: "info", running: "info", collecting: "info", preparation_failed: "negative",
  viewed: "purple", waiting_on_internal: "purple",
  preview: "purple",
  released: "teal", refunded: "teal", applied: "teal", hired: "teal",
  draft: "neutral", inactive: "neutral", expired: "neutral", withdrawn: "neutral",
  cancelled: "neutral", canceled: "neutral", archived: "neutral", void: "neutral",
  ignored: "neutral", low: "neutral", standard: "neutral", not_verified: "neutral",
  unverified: "neutral", disabled: "neutral", unknown: "neutral", ended: "neutral",
} as const satisfies Record<string, StatusPillTone>;

const domainTones: Record<StatusPillDomain, Readonly<Record<string, StatusPillTone>>> = {
  // Closing a support case is completion, unlike closing a vacancy.
  support: { open: "info", closed: "positive" },
  // Matches the customer invoice badge's paid/open/void/other mapping.
  invoice: { draft: "negative" },
};

export function resolveStatusPill(value: string | null | undefined, domain?: StatusPillDomain) {
  const normalized = value?.trim().toLowerCase().replace(/[\s-]+/g, "_") || "unknown";
  const overrides = domain ? domainTones[domain] : undefined;
  const tone: StatusPillTone = overrides && Object.hasOwn(overrides, normalized)
    ? overrides[normalized] ?? "neutral"
    : Object.hasOwn(statusPillTones, normalized)
      ? statusPillTones[normalized as keyof typeof statusPillTones]
      : "neutral";
  return { normalized, tone };
}
