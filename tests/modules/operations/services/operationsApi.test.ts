import { afterEach, expect, it, vi } from "vitest";
import { apiClient } from "@/shared/services/client";
import { horizonHref, operationsApi } from "@/modules/operations/services/operationsApi";
vi.mock("@/shared/services/client", () => ({ apiClient: vi.fn(), apiUrl: (path: string) => `http://localhost:8080/api/v1${path}` }));
afterEach(() => vi.resetAllMocks());
it("uses the credentialed API client and forwards cancellation", async () => {
  const signal = new AbortController().signal;
  await operationsApi.snapshot(signal);
  expect(apiClient).toHaveBeenCalledWith("/admin/operations/health", { signal });
});
it("opens only an authorized path on the backend origin", () => {
  expect(horizonHref("/horizon")).toBe("http://localhost:8080/horizon");
  for (const path of [null, "//evil.invalid", "https://evil.invalid", "/../private", "/horizon?token=secret", "/horizon#secret", "javascript:alert(1)"]) expect(horizonHref(path)).toBeNull();
});
it("accepts server-authorized HTTPS Horizon URLs without embedded credentials or tokens", () => {
  expect(horizonHref(null, "https://monitor.example.invalid/horizon")).toBe("https://monitor.example.invalid/horizon");
  for (const url of ["http://monitor.example.invalid/horizon", "https://user:secret@monitor.example.invalid/horizon", "https://monitor.example.invalid/horizon?token=secret", "https://monitor.example.invalid/horizon#secret", "javascript:alert(1)", "not a URL"]) expect(horizonHref(null, url)).toBeNull();
});
