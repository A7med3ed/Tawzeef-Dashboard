import { beforeEach, expect, it, vi } from "vitest";
import { apiClient, apiEnvelope } from "@/shared/services/client";
import { privacyApi } from "@/modules/privacy/services/privacyApi";

vi.mock("@/shared/services/client", () => ({ apiClient: vi.fn(), apiEnvelope: vi.fn() }));
beforeEach(() => { vi.clearAllMocks(); vi.mocked(apiEnvelope).mockResolvedValue({ data: { items: [] }, meta: { pagination: { current_page: 1, per_page: 20, total: 0, last_page: 1 } } }); });
it("encodes legal-hold booleans and forwards user/status filters", async () => {
  await privacyApi.list("legal-holds", { user_id: "7", status: "released", page: 2 });
  const url = new URL(String(vi.mocked(apiEnvelope).mock.calls[0]?.[0]), "https://admin.test");
  expect(url.searchParams.get("active_only")).toBe("0");
  expect(url.searchParams.get("user_id")).toBe("7");
  expect(url.searchParams.get("status")).toBe("released");
  expect(url.searchParams.get("page")).toBe("2");
});
it("uses the privacy mutation endpoints and reason payloads", () => {
  privacyApi.retryExport("export-id");
  privacyApi.cancelDeletion("deletion-id", "Withdrawn.");
  privacyApi.releaseHold("hold-id", "Resolved.");
  privacyApi.extendEvidence("hold-id", "2099-10-01T12:00:00Z", "Dispute proof.");
  expect(apiClient).toHaveBeenCalledWith("/admin/privacy/exports/export-id/retry", { method: "POST" });
  expect(apiClient).toHaveBeenCalledWith("/admin/privacy/deletion-requests/deletion-id/cancel", { method: "POST", body: JSON.stringify({ reason: "Withdrawn." }) });
  expect(apiClient).toHaveBeenCalledWith("/admin/privacy/legal-holds/hold-id/release", { method: "POST", body: JSON.stringify({ reason: "Resolved." }) });
  expect(apiClient).toHaveBeenCalledWith("/admin/privacy/legal-holds/hold-id/evidence-retention", { method: "PATCH", body: JSON.stringify({ retain_until: "2099-10-01T12:00:00Z", reason: "Dispute proof." }) });
});
