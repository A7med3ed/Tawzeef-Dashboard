import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiEnvelope } from "@/shared/services/client";
import { usersApi } from "@/modules/users/services/usersApi";
import { organizationsApi } from "@/modules/organizations/services/organizationsApi";
import { jobsApi } from "@/modules/jobs/services/jobsApi";
import { applicationsApi } from "@/modules/applications/services/applicationsApi";
import { coursesApi } from "@/modules/courses/services/coursesApi";
import { billingApi, type BillingKind } from "@/modules/billing/services/billingApi";
import { auditApi } from "@/modules/audit/services/auditApi";
import { supportApi } from "@/modules/support/services/supportApi";
import { privacyApi, type PrivacyQueue } from "@/modules/privacy/services/privacyApi";
import { referenceDataApi, referenceTypes } from "@/modules/referenceData/services/referenceDataApi";

vi.mock("@/shared/services/client", () => ({ apiClient: vi.fn(), apiEnvelope: vi.fn(), apiUrl: vi.fn() }));
const pagination = { current_page: 2, per_page: 20, total: 45, last_page: 3 };
const items = [{ id: "server-page-two-only" }];
beforeEach(() => { vi.clearAllMocks(); vi.mocked(apiEnvelope).mockResolvedValue({ data: { items }, meta: { pagination } }); });

const cases: Array<[string, () => Promise<{ items: unknown[]; pagination?: unknown }>, string, number]> = [
  ["users", () => usersApi.list({ page: 2, search: "Cairo", role: "employer_reviewer" }), "/admin/users", 20],
  ["organizations", () => organizationsApi.list({ page: 2, search: "Cairo" }), "/admin/organizations", 20],
  ["jobs", () => jobsApi.list({ page: 2, search: "Cairo" }), "/admin/jobs", 20],
  ["applications", () => applicationsApi.list({ page: 2, search: "Cairo", applied_from: "2026-01-01" }), "/admin/applications", 20],
  ["courses", () => coursesApi.list({ page: 2, search: "Cairo" }), "/admin/courses", 20],
  ["support", () => supportApi.list({ page: 2, search: "Cairo" }), "/admin/support-cases", 20],
  ["audit", () => auditApi.list({ page: 2, request_id: "req-a7" }), "/admin/audit-logs", 20],
  ["ownership transfers", () => organizationsApi.transfers(2), "/admin/organizations/ownership-transfers", 20],
  ...(["subscriptions", "invoices", "payments", "checkout-sessions", "webhook-events"] as BillingKind[]).map((kind): typeof cases[number] => ["billing " + kind, () => billingApi.list(kind, { page: 2, search: "Cairo" }), "/admin/billing/" + kind, 20]),
  ...(["deletion-requests", "exports", "legal-holds"] as PrivacyQueue[]).map((queue): typeof cases[number] => ["privacy " + queue, () => privacyApi.list(queue, { page: 2, search: "Cairo" }), "/admin/privacy/" + queue, 20]),
  ...referenceTypes.map((type): typeof cases[number] => ["reference " + type, () => referenceDataApi.list(type, { page: 2, search: "Cairo" }), "/admin/references/" + type, 20]),
  ...(["applications", "enrollments", "saved-jobs", "matches", "activity"] as const).map((resource): typeof cases[number] => ["user " + resource, () => usersApi.records("7", resource, 2), "/admin/users/7/records/" + resource, 10]),
  ...(["members", "invitations", "jobs", "applications", "invoices", "payments", "activity"] as const).map((resource): typeof cases[number] => ["organization " + resource, () => organizationsApi.records("9", resource, 2), "/admin/organizations/9/records/" + resource, 10]),
];

describe("admin server pagination", () => {
  it.each(cases)("%s requests the selected backend page without client slicing", async (_name, request, pathname, size) => {
    const result = await request();
    const url = new URL(String(vi.mocked(apiEnvelope).mock.calls[0]?.[0]), "https://admin.test");
    expect(url.pathname).toBe(pathname);
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("per_page")).toBe(String(size));
    expect(result.items).toBe(items);
    expect(result.pagination).toEqual(pagination);
    if (url.searchParams.has("search")) expect(url.searchParams.get("search")).toBe("Cairo");
  });
});
