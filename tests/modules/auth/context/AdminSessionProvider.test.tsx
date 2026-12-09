import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { AdminLayout } from "@/layouts/AdminLayout";
import { authApi, type AdminUser } from "@/modules/auth/services/authApi";
import { AdminRouteGuard, PermissionGuard } from "@/modules/auth/components/access/AdminRouteGuard";
import { AdminSessionProvider } from "@/modules/auth/context/AdminSessionProvider";
import { AccessDeniedPage } from "@/modules/auth/pages/access/AccessDeniedPage";
import { LoginPage } from "@/modules/auth/pages/session/LoginPage";
import { ApiError } from "@/shared/services/client";

vi.mock("@/modules/auth/services/authApi", () => ({ authApi: { me: vi.fn(), login: vi.fn(), logout: vi.fn() } }));
const clients: QueryClient[] = [];
afterEach(() => { cleanup(); clients.forEach((client) => client.clear()); clients.length = 0; vi.resetAllMocks(); });
const user: AdminUser = { id: 1, first_name: "Admin", last_name: "Tester", email: "admin@example.invalid", phone: "+201000000000", status: "active", role: "admin", account_type: "employer", effective_permissions: ["reports.view"], email_verified_at: null, last_login_at: null, created_at: null, updated_at: null };
function mount(path = "/admin/dashboard", initialUser: AdminUser | null = user) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  clients.push(client);
  client.setQueryData(["auth", "me"], initialUser ? { user: initialUser } : null);
  client.setQueryData(["admin-users"], { confidential: "previous administrator's data" });
  render(<QueryClientProvider client={client}><AdminSessionProvider><MemoryRouter initialEntries={[path]}><Routes><Route path="/admin" element={<AdminRouteGuard><AdminLayout /></AdminRouteGuard>}><Route path="dashboard" element={<h1>Protected dashboard</h1>} /><Route path="users" element={<PermissionGuard permission="users.view"><h1>User directory</h1></PermissionGuard>} /></Route><Route path="/access-denied" element={<AccessDeniedPage />} /><Route path="/login" element={<><h1>Admin login</h1><LoginPage /></>} /></Routes></MemoryRouter></AdminSessionProvider></QueryClientProvider>);
  const account = screen.queryByRole("button", { name: /Admin Tester/ });
  if (path.startsWith("/admin/") && account) fireEvent.click(account);
  return client;
}

it("shows the account card and closes on Escape with focus returned to its trigger", () => {
  mount();
  const trigger = screen.getByRole("button", { name: "Admin Tester account" });
  expect(trigger).toHaveAttribute("aria-expanded", "true");
  expect(screen.getByRole("region", { name: "Administrator account" })).toHaveTextContent(user.email);
  screen.getByRole("button", { name: "Sign out" }).focus();
  fireEvent.keyDown(document, { key: "Escape" });
  expect(screen.queryByRole("region", { name: "Administrator account" })).not.toBeInTheDocument();
  expect(trigger).toHaveAttribute("aria-expanded", "false");
  expect(trigger).toHaveFocus();
  expect(authApi.logout).not.toHaveBeenCalled();
});

it("keeps the account card open for inside clicks and dismisses it for outside clicks", () => {
  mount();
  fireEvent.pointerDown(screen.getByText(user.email));
  expect(screen.getByRole("region", { name: "Administrator account" })).toBeInTheDocument();
  fireEvent.pointerDown(screen.getByRole("heading", { name: "Protected dashboard" }));
  expect(screen.queryByRole("region", { name: "Administrator account" })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Admin Tester account" }));
  expect(screen.getByRole("button", { name: "Sign out" })).toBeEnabled();
  expect(authApi.logout).not.toHaveBeenCalled();
});

it("signs out from the real account menu and clears protected data without disconnecting the session observer", async () => {
  vi.mocked(authApi.logout).mockResolvedValue({ message: "Signed out." });
  const client = mount();
  fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
  expect(await screen.findByRole("heading", { name: "Admin login" })).toBeInTheDocument();
  expect(authApi.logout).toHaveBeenCalledTimes(1);
  expect(authApi.me).not.toHaveBeenCalled();
  expect(client.getQueryData(["auth", "me"])).toBeNull();
  expect(client.getQueryData(["admin-users"])).toBeUndefined();
});

it("disables duplicate sign-out attempts while the server request is pending", async () => {
  let finish!: (result: { message: string }) => void;
  vi.mocked(authApi.logout).mockImplementation(() => new Promise((resolve) => { finish = resolve; }));
  mount();
  fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
  const pending = screen.getByRole("button", { name: "Signing out…" });
  expect(pending).toBeDisabled();
  fireEvent.click(pending);
  expect(authApi.logout).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("heading", { name: "Protected dashboard" })).toBeInTheDocument();
  await act(async () => finish({ message: "Signed out." }));
  expect(await screen.findByRole("heading", { name: "Admin login" })).toBeInTheDocument();
});

it("shows a retryable error without claiming the server session ended on a network failure", async () => {
  vi.mocked(authApi.logout).mockRejectedValueOnce(new ApiError(0, "Unable to reach the Landaskab API.", "NETWORK_ERROR"));
  const client = mount();
  fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Sign out failed. Unable to reach the Landaskab API.");
  expect(client.getQueryData(["auth", "me"])).toEqual({ user });
  expect(client.getQueryData(["admin-users"])).toBeDefined();
  expect(screen.getByRole("button", { name: "Sign out" })).toBeEnabled();
  vi.mocked(authApi.logout).mockResolvedValueOnce({ message: "Signed out." });
  fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
  expect(await screen.findByRole("heading", { name: "Admin login" })).toBeInTheDocument();
});

it("also returns to login when signing out from access-denied", async () => {
  vi.mocked(authApi.logout).mockResolvedValue({ message: "Signed out." });
  const client = mount("/access-denied");
  fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
  expect(await screen.findByRole("heading", { name: "Admin login" })).toBeInTheDocument();
  expect(client.getQueryData(["auth", "me"])).toBeNull();
});

it("purges sensitive cached data when another tab ends the shared session", async () => {
  const client = mount();
  act(() => window.dispatchEvent(new CustomEvent("landaskab-admin:unauthorized")));
  expect(await screen.findByRole("heading", { name: "Admin login" })).toBeInTheDocument();
  expect(client.getQueryData(["admin-users"])).toBeUndefined();
});

it("cancels in-flight reads so late responses cannot restore protected cache entries", async () => {
  const client = mount();
  let finish!: (value: { confidential: string }) => void;
  const read = client.fetchQuery({ queryKey: ["admin-applications"], queryFn: () => new Promise<{ confidential: string }>((resolve) => { finish = resolve; }) }).catch(() => undefined);
  await waitFor(() => expect(finish).toBeDefined());
  vi.mocked(authApi.logout).mockResolvedValue({ message: "Signed out." });
  fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
  await screen.findByRole("heading", { name: "Admin login" });
  await act(async () => { finish({ confidential: "late applicant data" }); await read; });
  expect(client.getQueryData(["admin-applications"])).toBeUndefined();
  expect(client.getQueryData(["auth", "me"])).toBeNull();
});
const customer: AdminUser = { ...user, id: 2, role: "employer", effective_permissions: [], first_name: "Customer" };
it("keeps the internal-workspace label grouped with the logo independently of the stretched brand message", () => {
  mount("/login", null);
  const label = screen.getByText("Internal workspace");
  const header = label.closest("header");
  expect(header).toHaveClass("flex", "flex-col", "shrink-0", "items-start", "gap-3");
  expect(header).toContainElement(screen.getByRole("img", { name: "Landaskab" }));
  expect(header).toContainElement(label);
  expect(label).toHaveClass("mb-0");
  expect(header).not.toContainElement(screen.getByRole("heading", { name: "Run support and governance from one accountable view." }));
  expect(screen.getAllByText("Internal workspace")).toHaveLength(1);
  expect(authApi.login).not.toHaveBeenCalled();
  expect(authApi.logout).not.toHaveBeenCalled();
});
it("shows admin login rather than access-denied for a customer shared session without signing it out", () => {
  const client = mount("/admin/dashboard?range=month#reviews", customer);
  expect(screen.getByRole("heading", { name: "Admin login" })).toBeInTheDocument();
  expect(screen.getByRole("status", { name: "Shared browser session" })).toHaveTextContent("signed in to a customer account");
  const notice = screen.getByRole("status", { name: "Shared browser session" });
  expect(notice).toHaveClass("rounded-xl", "border-brand/20", "bg-brand-soft/60", "gap-3", "sm:p-4");
  expect(notice.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  expect(notice).toHaveTextContent("use separate browser profiles");
  expect(notice.querySelector(".min-w-0.flex-1")).toHaveClass("[overflow-wrap:anywhere]");
  expect(screen.queryByText("You don’t have permission to open this view.")).not.toBeInTheDocument();
  expect(client.getQueryData(["auth", "me"])).toEqual({ user: customer });
  expect(authApi.logout).not.toHaveBeenCalled();
});
it("does not show the shared-browser notice to a guest and keeps the login form usable", () => {
  mount("/login", null);
  expect(screen.queryByRole("status", { name: "Shared browser session" })).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Sign in to operations" })).toBeEnabled();
  expect(screen.getByLabelText(/Email address/)).toBeInTheDocument();
  expect(authApi.login).not.toHaveBeenCalled();
  expect(authApi.logout).not.toHaveBeenCalled();
});
it("coalesces simultaneous focus, visibility, and explicit session checks", async () => {
  vi.mocked(authApi.me).mockResolvedValue({ user });
  mount();
  act(() => {
    window.dispatchEvent(new Event("focus"));
    document.dispatchEvent(new Event("visibilitychange"));
    window.dispatchEvent(new CustomEvent("landaskab-admin:session-check"));
  });
  await waitFor(() => expect(authApi.me).toHaveBeenCalledTimes(1));
});

it("rechecks on tab focus, routes an account switch to login and cancels old protected reads", async () => {
  vi.mocked(authApi.me).mockResolvedValue({ user: customer });
  const client = mount();
  let finish!: (value: { confidential: string }) => void;
  const read = client.fetchQuery({ queryKey: ["admin-jobs"], queryFn: () => new Promise<{ confidential: string }>(resolve => { finish = resolve; }) }).catch(() => undefined);
  await waitFor(() => expect(finish).toBeDefined());
  act(() => window.dispatchEvent(new Event("focus")));
  await screen.findByRole("heading", { name: "Admin login" });
  expect(client.getQueryData(["auth", "me"])).toEqual({ user: customer });
  expect(client.getQueryData(["admin-users"])).toBeUndefined();
  await act(async () => { finish({ confidential: "old administrator" }); await read; });
  expect(client.getQueryData(["admin-jobs"])).toBeUndefined();
  expect(authApi.logout).not.toHaveBeenCalled();
});
it("discards paginated admin cache when permissions change for the same account", async () => {
  const updated = { ...user, effective_permissions: [] };
  vi.mocked(authApi.me).mockResolvedValue({ user: updated });
  const client = mount();
  expect(client.getQueryData(["admin-users"])).toBeDefined();
  act(() => window.dispatchEvent(new Event("focus")));
  await waitFor(() => expect(client.getQueryData(["auth", "me"])).toEqual({ user: updated }));
  expect(client.getQueryData(["admin-users"])).toBeUndefined();
});
it("rechecks a forbidden response without treating a real administrator permission denial as logout", async () => {
  vi.mocked(authApi.me).mockResolvedValue({ user });
  const client = mount("/admin/users");
  expect(screen.getByText("You don’t have permission to open this view.")).toBeInTheDocument();
  act(() => window.dispatchEvent(new CustomEvent("landaskab-admin:session-check")));
  await waitFor(() => expect(authApi.me).toHaveBeenCalledTimes(1));
  await waitFor(() => expect(client.isFetching()).toBe(0));
  expect(screen.getByText("You don’t have permission to open this view.")).toBeInTheDocument();
  expect(client.getQueryData(["auth", "me"])).toEqual({ user });
  expect(authApi.logout).not.toHaveBeenCalled();
});
it("recovers an already-open access-denied screen after the shared account changes", async () => {
  vi.mocked(authApi.me).mockResolvedValue({ user: customer });
  const client = mount("/access-denied");
  act(() => window.dispatchEvent(new CustomEvent("landaskab-admin:session-check")));
  await screen.findByRole("heading", { name: "Admin login" });
  expect(client.getQueryData(["auth", "me"])).toEqual({ user: customer });
  expect(authApi.logout).not.toHaveBeenCalled();
});
it("does not erase a valid session or cached reads when session revalidation is offline", async () => {
  vi.mocked(authApi.me).mockRejectedValue(new ApiError(0, "Offline", "NETWORK_ERROR"));
  const client = mount();
  act(() => window.dispatchEvent(new Event("focus")));
  await waitFor(() => expect(client.getQueryState(["auth", "me"])?.error).toBeInstanceOf(ApiError));
  expect(screen.getByRole("heading", { name: "Protected dashboard" })).toBeInTheDocument();
  expect(client.getQueryData(["auth", "me"])).toEqual({ user });
  expect(client.getQueryData(["admin-users"])).toBeDefined();
  expect(authApi.logout).not.toHaveBeenCalled();
});
it("does not restore a late current-user result after the user explicitly signs out", async () => {
  let finish!: (result: { user: AdminUser }) => void;
  vi.mocked(authApi.me).mockImplementation(() => new Promise(resolve => { finish = resolve; }));
  vi.mocked(authApi.logout).mockResolvedValue({ message: "Signed out." });
  const client = mount();
  act(() => window.dispatchEvent(new Event("focus")));
  await waitFor(() => expect(finish).toBeDefined());
  fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
  await screen.findByRole("heading", { name: "Admin login" });
  await act(async () => finish({ user }));
  expect(client.getQueryData(["auth", "me"])).toBeNull();
  expect(screen.getByRole("heading", { name: "Admin login" })).toBeInTheDocument();
});
it("does not let a pending shared-session read overwrite a newer explicit administrator login", async () => {
  let finish!: (result: { user: AdminUser }) => void;
  const nextAdmin = { ...user, id: 5 };
  vi.mocked(authApi.me).mockImplementation(() => new Promise(resolve => { finish = resolve; }));
  vi.mocked(authApi.login).mockResolvedValue({ user: nextAdmin, access_token: null, token_type: null });
  const client = mount("/login", customer);
  act(() => window.dispatchEvent(new Event("focus")));
  await waitFor(() => expect(finish).toBeDefined());
  fireEvent.change(screen.getByLabelText(/Email address/), { target: { value: nextAdmin.email } });
  fireEvent.change(screen.getByLabelText(/Password/), { target: { value: "password" } });
  fireEvent.click(screen.getByRole("button", { name: "Sign in to operations" }));
  await screen.findByRole("heading", { name: "Protected dashboard" });
  await act(async () => finish({ user: customer }));
  expect(client.getQueryData<{ user: AdminUser }>(["auth", "me"])?.user.id).toBe(nextAdmin.id);
  expect(screen.getByRole("heading", { name: "Protected dashboard" })).toBeInTheDocument();
  expect(authApi.logout).not.toHaveBeenCalled();
});
