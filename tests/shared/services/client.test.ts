import { afterEach, expect, it, vi } from "vitest";
import { apiClient, resetCsrfState } from "@/shared/services/client";

afterEach(() => { vi.unstubAllGlobals(); resetCsrfState(); });

it("exposes Retry-After seconds on transient API errors", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ message: "Unavailable" }), {
    status: 503,
    headers: { "Content-Type": "application/json", "Retry-After": "4" },
  })));

  await expect(apiClient("/admin/test")).rejects.toMatchObject({
    status: 503,
    retryAfterMs: 4_000,
  });
});

it("does not send an already-cancelled request", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  const controller = new AbortController();
  controller.abort();
  await expect(apiClient("/admin/test", { signal: controller.signal })).rejects.toMatchObject({ name: "AbortError" });
  expect(fetch).not.toHaveBeenCalled();
});

it("does not send a mutation cancelled while CSRF initialization is finishing", async () => {
  const controller = new AbortController();
  const fetch = vi.fn().mockImplementation(async () => {
    controller.abort();
    return new Response(null, { status: 204 });
  });
  vi.stubGlobal("fetch", fetch);
  await expect(apiClient("/admin/test", { method: "POST", signal: controller.signal })).rejects.toMatchObject({ name: "AbortError" });
  expect(fetch).toHaveBeenCalledOnce();
  expect(fetch.mock.calls[0]![0]).toContain("/sanctum/csrf-cookie");
});
