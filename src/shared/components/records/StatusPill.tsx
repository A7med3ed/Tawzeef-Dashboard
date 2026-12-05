import {humanize} from "@/shared/utils/text/humanize";
import { BadgeCheck, ShieldCheck, ShieldQuestion, type LucideIcon } from "lucide-react";
import { resolveStatusPill, type StatusPillDomain } from "@/shared/utils/status/statusPill";

export function StatusPill({ value, domain, icon }: { value: string | null | undefined; domain?: StatusPillDomain; icon?: LucideIcon }) {
  const { normalized, tone } = resolveStatusPill(value, domain);
  const Icon = icon ?? (normalized === "verified" ? ShieldCheck : normalized === "not_verified" ? ShieldQuestion : normalized === "trusted" || normalized === "standard" ? BadgeCheck : undefined);
  return <span className={`status-pill status-pill--${tone}`}>{Icon ? <Icon size={14} aria-hidden="true" /> : null}{humanize(normalized)}</span>;
}
