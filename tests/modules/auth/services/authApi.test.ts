import { afterEach, expect, it, vi } from "vitest";
import { authApi } from "@/modules/auth/services/authApi";
import { appConfig } from "@/shared/config/env";
import { apiClient, resetCsrfState } from "@/shared/services/client";

afterEach(() => { vi.unstubAllGlobals(); resetCsrfState(); });

it("uses the administrator-only endpoint with a credentialed web session", async () => {
  const result = { user: { id: 1, role: "admin" }, access_token: null, token_type: null };
  const fetch = vi.fn().mockResolvedValueOnce(new Response(null, { status: 204 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ data: result }), { headers: { "Content-Type": "application/json" } }));
  vi.stubGlobal("fetch", fetch);
  await expect(authApi.login("admin@example.com", "password", true)).resolves.toEqual(result);
  expect(fetch).toHaveBeenLastCalledWith(`${appConfig.apiBaseUrl}/auth/admin/login`, expect.objectContaining({
    method: "POST", credentials: "include",
    body: JSON.stringify({ email: "admin@example.com", password: "password", client_type: "web", remember: true }),
  }));
});

it("surfaces a backend rejection without retrying the public login endpoint", async () => {
  const fetch = vi.fn().mockResolvedValueOnce(new Response(null, { status: 204 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ message: "The provided credentials are incorrect.", code: "INVALID_CREDENTIALS" }), { status: 422, headers: { "Content-Type": "application/json" } }));
  vi.stubGlobal("fetch", fetch);
  await expect(authApi.login("employer@example.com", "password")).rejects.toMatchObject({ status: 422, code: "INVALID_CREDENTIALS" });
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(fetch.mock.calls.some(([url]) => String(url).endsWith("/auth/login"))).toBe(false);
});

it("posts a credentialed logout and resets CSRF before a later login", async () => {
  const fetch = vi.fn().mockResolvedValueOnce(new Response(null, { status: 204 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ data: { message: "Signed out." } }), { headers: { "Content-Type": "application/json" } }))
    .mockResolvedValueOnce(new Response(null, { status: 204 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ data: { user: { id: 1, role: "admin" } } }), { headers: { "Content-Type": "application/json" } }));
  vi.stubGlobal("fetch", fetch);
  await expect(authApi.logout()).resolves.toEqual({ message: "Signed out." });
  expect(fetch).toHaveBeenLastCalledWith(`${appConfig.apiBaseUrl}/auth/logout`, expect.objectContaining({ method: "POST", credentials: "include" }));
  await authApi.login("admin@example.com", "password");
  expect(fetch.mock.calls.filter(([url]) => String(url).endsWith("/sanctum/csrf-cookie"))).toHaveLength(2);
});

it("allows local cleanup when the server session has already expired", async () => {
  const fetch = vi.fn().mockResolvedValueOnce(new Response(null, { status: 204 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ message: "Unauthenticated." }), { status: 401, headers: { "Content-Type": "application/json" } }));
  vi.stubGlobal("fetch", fetch);
  await expect(authApi.logout()).resolves.toEqual({ message: "Signed out." });
});

it("surfaces a failed logout request instead of falsely confirming server logout", async () => {
  const fetch = vi.fn().mockResolvedValueOnce(new Response(null, { status: 204 })).mockRejectedValueOnce(new TypeError("Offline"));
  vi.stubGlobal("fetch", fetch);
  await expect(authApi.logout()).rejects.toMatchObject({ code: "NETWORK_ERROR" });
});
it("requests a session recheck for forbidden protected reads without broadcasting logout", async () => {
  const recheck = vi.fn();
  const expired = vi.fn();
  window.addEventListener("landaskab-admin:session-check", recheck);
  window.addEventListener("landaskab-admin:unauthorized", expired);
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ message: "Permission denied" }), { status: 403, headers: { "Content-Type": "application/json" } })));
  try {
    await expect(apiClient("/admin/users")).rejects.toMatchObject({ status: 403 });
    expect(recheck).toHaveBeenCalledTimes(1);
    expect(expired).not.toHaveBeenCalled();
  } finally {
    window.removeEventListener("landaskab-admin:session-check", recheck);
    window.removeEventListener("landaskab-admin:unauthorized", expired);
  }
});
it("does not turn a forbidden current-user response into guest state or a session-check loop", async () => {
  const recheck = vi.fn();
  window.addEventListener("landaskab-admin:session-check", recheck);
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ message: "Account unavailable" }), { status: 403, headers: { "Content-Type": "application/json" } })));
  try {
    await expect(authApi.me()).rejects.toMatchObject({ status: 403 });
    expect(recheck).not.toHaveBeenCalled();
  } finally { window.removeEventListener("landaskab-admin:session-check", recheck); }
});
