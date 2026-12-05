import type {
  SupportPriority,
  SupportStatus,
  SupportTopic,
} from "@/shared/services/generated/types.gen";
import type { SupportLinkType } from "./types";
export const supportStatuses: SupportStatus[] = [
  "open",
  "in_progress",
  "waiting_on_customer",
  "waiting_on_internal",
  "resolved",
  "closed",
];

export const supportPriorities: SupportPriority[] = [
  "low",
  "normal",
  "high",
  "urgent",
];

export const supportTopics: SupportTopic[] = [
  "account",
  "organization",
  "job",
  "application",
  "billing",
  "privacy",
  "learning",
  "technical",
  "other",
];

export const supportLinkPermissions: Record<SupportLinkType, string> = {
  user: "users.view",
  organization: "organizations.view",
  job: "jobs.view",
  application: "applications.view",
  invoice: "billing.view",
  privacy_request: "privacy.view",
};
