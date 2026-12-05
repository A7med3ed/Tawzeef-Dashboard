import type {
  CreateAdminSupportCaseData,
  SupportAttachment,
  SupportCase,
  SupportPriority,
  SupportReport,
  SupportStatus,
} from "@/shared/services/generated/types.gen";
export type { SupportAttachment, SupportCase, SupportReport };

export type SupportHistorySection = "messages" | "attachments" | "events";

export type SupportFilters = {
  search?: string;
  status?: string;
  scope?: string;
  priority?: string;
  type?: string;
  sla?: string;
  assignee_id?: string;
  assignment?: string;
  requester_type?: string;
  requester_id?: string;
  organization_id?: string;
  linked_type?: string;
  linked_id?: string;
  page?: number;
};

export type SupportLinkType = NonNullable<SupportCase["linked_type"]>;

export type SupportUpdate = {
  status?: SupportStatus;
  priority?: SupportPriority;
  assignee_id?: number | null;
  linked_type?: SupportLinkType | null;
  linked_id?: string | null;
  retention_blocked?: boolean;
  retention_until?: string;
  reason: string;
};

export type SupportCreateInput = CreateAdminSupportCaseData["body"];
