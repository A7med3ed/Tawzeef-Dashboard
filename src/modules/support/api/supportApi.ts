import { apiClient, apiEnvelope, apiFile } from "@/shared/api/client";
import type { Pagination, SupportCase, SupportAttachment, SupportActor, SupportReport, SupportStatus, SupportPriority, SupportTopic, CreateAdminSupportCaseData } from "@/shared/api/generated/types.gen";
import { queryString } from "@/shared/lib/format";

export type { SupportCase, SupportAttachment, SupportReport };
export type SupportHistorySection = "messages" | "attachments" | "events";
export type SupportFilters = { search?: string; status?: string; scope?: string; priority?: string; type?: string; sla?: string; assignee_id?: string; assignment?: string; requester_type?: string; requester_id?: string; organization_id?: string; linked_type?: string; linked_id?: string; page?: number };
export const supportStatuses: SupportStatus[] = ["open", "in_progress", "waiting_on_customer", "waiting_on_internal", "resolved", "closed"];
export const supportPriorities: SupportPriority[] = ["low", "normal", "high", "urgent"];
export const supportTopics: SupportTopic[] = ["account", "organization", "job", "application", "billing", "privacy", "learning", "technical", "other"];
export type SupportLinkType = NonNullable<SupportCase["linked_type"]>;
export const supportLinkPermissions: Record<SupportLinkType, string> = { user: "users.view", organization: "organizations.view", job: "jobs.view", application: "applications.view", invoice: "billing.view", privacy_request: "privacy.view" };
export type SupportUpdate = { status?: SupportStatus; priority?: SupportPriority; assignee_id?: number | null; linked_type?: SupportLinkType | null; linked_id?: string | null; retention_blocked?: boolean; retention_until?: string; reason: string };
export type SupportCreateInput = CreateAdminSupportCaseData["body"];
const endpoint = (id: string) => `/admin/support-cases/${encodeURIComponent(id)}`;

export function supportLinkedHref(type: string, record: Record<string, unknown>): string | null {
  const id = String(record.public_id ?? record.id ?? "");
  switch (type) {
    case "user": return id ? `/admin/users/${encodeURIComponent(id)}` : null;
    case "organization": return id ? `/admin/organizations/${encodeURIComponent(id)}` : null;
    case "job": return id ? `/admin/jobs/${encodeURIComponent(id)}` : null;
    case "application": return id ? `/admin/applications/${encodeURIComponent(id)}` : null;
    case "invoice": return id ? `/admin/billing/invoices/${encodeURIComponent(id)}` : null;
    case "privacy_request": return record.user_id ? `/admin/privacy?view=deletion-requests&user_id=${encodeURIComponent(String(record.user_id))}` : null;
    default: return null;
  }
}

export const supportApi = {
  create: (payload: SupportCreateInput) => apiClient<{ case: SupportCase }>("/admin/support-cases", { method: "POST", body: JSON.stringify(payload) }),
  list: async (filters: SupportFilters, signal?: AbortSignal) => {
    const response = await apiEnvelope<{ items: SupportCase[] }>(`/admin/support-cases${queryString({ ...filters, per_page: 20 })}`, { signal });
    return { items: response.data.items, pagination: response.meta?.pagination as Pagination | undefined };
  },
  assignees: async (search: string, page: number, signal?: AbortSignal) => {
    const response = await apiEnvelope<{ items: SupportActor[] }>(`/admin/support-cases/assignees${queryString({ search, page, per_page: 20 })}`, { signal });
    return { items: response.data.items, pagination: response.meta?.pagination as Pagination | undefined };
  },
  detail: (id: string, pages: { message_page: number; event_page: number; attachment_page: number }, signal?: AbortSignal) =>
    apiClient<{ case: SupportCase }>(`${endpoint(id)}${queryString(pages)}`, { signal }),
  history: async <Section extends SupportHistorySection>(id: string, section: Section, page: number, signal?: AbortSignal) => {
    const response = await apiEnvelope<{ items: NonNullable<SupportCase[Section]> }>(
      `${endpoint(id)}/history/${section}${queryString({ page })}`, { signal },
    );
    return { items: response.data.items, pagination: response.meta?.pagination as Pagination | undefined };
  },
  update: (id: string, payload: SupportUpdate) =>
    apiClient<{ case: SupportCase }>(endpoint(id), { method: "PUT", body: JSON.stringify(payload) }),
  message: (id: string, body: string, visibility: "customer" | "internal") =>
    apiClient<{ case: SupportCase }>(`${endpoint(id)}/messages`, { method: "POST", body: JSON.stringify({ body, visibility }) }),
  attach: (id: string, file: File) => {
    const form = new FormData(); form.append("file", file);
    return apiClient<{ attachment: SupportAttachment }>(`${endpoint(id)}/attachments`, { method: "POST", body: form });
  },
  download: (id: string, attachmentId: string) => apiFile(`${endpoint(id)}/attachments/${encodeURIComponent(attachmentId)}/download`),
  report: (signal?: AbortSignal) => apiClient<{ report: SupportReport }>("/admin/support-cases/report", { signal }),
};
