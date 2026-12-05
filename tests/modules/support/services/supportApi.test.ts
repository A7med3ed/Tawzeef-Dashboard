import { beforeEach, expect, it, vi } from "vitest";
import { apiClient, apiEnvelope, apiFile } from "@/shared/services/client";
import { supportApi, supportLinkedHref } from "@/modules/support/services/supportApi";

vi.mock("@/shared/services/client", () => ({ apiClient: vi.fn(), apiEnvelope: vi.fn(), apiFile: vi.fn() }));
beforeEach(() => { vi.clearAllMocks(); vi.mocked(apiEnvelope).mockResolvedValue({ data: { items: [] }, meta: { pagination: { current_page: 1, per_page: 20, total: 0, last_page: 1 } } }); });

it("forwards every support queue filter without mistaking UUID links for numeric IDs", async () => {
  const signal = new AbortController().signal;
  await supportApi.list({ search: "subject", scope: "active", type: "billing", priority: "urgent", sla: "breached", assignment: "assigned", assignee_id: "4", requester_id: "7", requester_type: "employer", organization_id: "9", linked_type: "invoice", linked_id: "invoice-uuid", page: 2 }, signal);
  const url = new URL(String(vi.mocked(apiEnvelope).mock.calls[0]?.[0]), "https://admin.test");
  expect(url.searchParams.get("linked_id")).toBe("invoice-uuid");
  expect(url.searchParams.get("requester_type")).toBe("employer");
  expect(url.searchParams.get("assignment")).toBe("assigned");
  expect(url.searchParams.get("scope")).toBe("active");
  expect(url.searchParams.get("assignee_id")).toBe("4");
  expect(url.searchParams.get("page")).toBe("2");
  expect(apiEnvelope).toHaveBeenCalledWith(expect.any(String), { signal });
});

it("uses the paginated support staff directory and explicit nulls for unassignment/unlinking", async () => {
  await supportApi.assignees("Officer", 3);
  expect(apiEnvelope).toHaveBeenCalledWith("/admin/support-cases/assignees?search=Officer&page=3&per_page=20", { signal: undefined });
  supportApi.update("case-id", { reason: "Release", assignee_id: null, linked_type: null, linked_id: null });
  expect(apiClient).toHaveBeenCalledWith("/admin/support-cases/case-id", { method: "PUT", body: JSON.stringify({ reason: "Release", assignee_id: null, linked_type: null, linked_id: null }) });
});

it("sends multipart attachments, private downloads, and staff creation through their endpoints", () => {
  const file = new File(["pdf"], "evidence.pdf", { type: "application/pdf" });
  supportApi.attach("case/id", file);
  const options = vi.mocked(apiClient).mock.calls[0]?.[1];
  expect(options?.body).toBeInstanceOf(FormData);
  expect((options?.body as FormData).get("file")).toBe(file);
  expect(apiClient).toHaveBeenCalledWith("/admin/support-cases/case%2Fid/attachments", expect.objectContaining({ method: "POST" }));
  supportApi.download("case-id", "attachment/id");
  expect(apiFile).toHaveBeenCalledWith("/admin/support-cases/case-id/attachments/attachment%2Fid/download");
  const payload = { requester_id: 7, type: "account" as const, subject: "Support", body: "Public opening message", reason: "Internal reason" };
  supportApi.create(payload);
  expect(apiClient).toHaveBeenCalledWith("/admin/support-cases", { method: "POST", body: JSON.stringify(payload) });
});

it.each([
  ["user", { id: 7 }, "/admin/users/7"], ["organization", { id: 9 }, "/admin/organizations/9"],
  ["job", { public_id: "job-id" }, "/admin/jobs/job-id"], ["application", { public_id: "application-id" }, "/admin/applications/application-id"],
  ["invoice", { public_id: "invoice-id" }, "/admin/billing/invoices/invoice-id"],
  ["privacy_request", { user_id: 7 }, "/admin/privacy?view=deletion-requests&user_id=7"],
])("wires linked %s to its correct admin detail", (type, record, href) => {
  expect(supportLinkedHref(String(type), record as Record<string, unknown>)).toBe(href);
});

it("does not invent links for missing or unsupported context", () => {
  expect(supportLinkedHref("job", {})).toBeNull();
  expect(supportLinkedHref("unsupported", { id: 7 })).toBeNull();
});
