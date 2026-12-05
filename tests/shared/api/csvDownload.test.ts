import { afterEach, expect, it, vi } from "vitest";
import { apiCsv } from "@/shared/services/client";
afterEach(() => vi.unstubAllGlobals());
it("downloads credentialed CSV with cancellation and no browser caching", async () => {
  const fetch = vi.fn().mockResolvedValue(new Response("kind,key\nmetric,count", { headers: { "Content-Type": "text/csv; charset=UTF-8" } }));
  vi.stubGlobal("fetch", fetch);
  const blob = await apiCsv("/admin/reports/exports/export-id/download", new AbortController().signal);
  expect(blob.type).toContain("text/csv");
  expect(fetch).toHaveBeenCalledWith(expect.stringContaining("/admin/reports/exports/export-id/download"), expect.objectContaining({ credentials: "include", cache: "no-store", signal: expect.any(AbortSignal) }));
});
it("rejects HTML/login responses instead of saving them as CSV", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("<html>Login</html>", { headers: { "Content-Type": "text/html" } })));
  await expect(apiCsv("/admin/reports/exports/export-id/download")).rejects.toThrow("invalid CSV");
});
