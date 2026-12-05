import { afterEach, expect, it, vi } from "vitest";
import { apiFile } from "@/shared/services/client";

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
it("streams authorized support files with cookies and no private URL persistence", async () => {
  const fetch = vi.fn().mockResolvedValue(new Response("%PDF-1.4", { status: 200, headers: { "Content-Type": "application/pdf" } }));
  vi.stubGlobal("fetch", fetch);
  const blob = await apiFile("/admin/support-cases/case-id/attachments/attachment-id/download");
  expect(blob.type).toBe("application/pdf");
  expect(fetch).toHaveBeenCalledWith(expect.stringContaining("/admin/support-cases/case-id/attachments/attachment-id/download"), expect.objectContaining({ credentials: "include", cache: "no-store", signal: expect.any(AbortSignal) }));
});

it("rejects successful HTML responses and preserves server inspection errors", async () => {
  const fetch = vi.fn().mockResolvedValueOnce(new Response("<html>Login</html>", { status: 200, headers: { "Content-Type": "text/html" } })).mockResolvedValueOnce(new Response(JSON.stringify({ message: "Inspection has not succeeded", code: "FILE_NOT_AVAILABLE" }), { status: 409, headers: { "Content-Type": "application/json" } }));
  vi.stubGlobal("fetch", fetch);
  await expect(apiFile("/admin/support-cases/case-id/attachments/file-id/download")).rejects.toMatchObject({ code: "INVALID_API_RESPONSE" });
  await expect(apiFile("/admin/support-cases/case-id/attachments/file-id/download")).rejects.toMatchObject({ status: 409, code: "FILE_NOT_AVAILABLE", message: "Inspection has not succeeded" });
});

it("signals an expired session instead of treating its response as a file", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ message: "Sign in again" }), { status: 401, headers: { "Content-Type": "application/json" } })));
  const unauthorized = vi.fn(); window.addEventListener("landaskab-admin:unauthorized", unauthorized, { once: true });
  await expect(apiFile("/admin/support-cases/case-id/attachments/file-id/download")).rejects.toMatchObject({ status: 401 });
  expect(unauthorized).toHaveBeenCalledTimes(1);
});
