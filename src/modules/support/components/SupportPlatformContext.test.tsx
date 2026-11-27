import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { SupportPlatformContext } from "./SupportPlatformContext";
import { usersApi } from "@/modules/users/api/usersApi";
import { organizationsApi } from "@/modules/organizations/api/organizationsApi";
const access = vi.hoisted(() => ({ account: true, related: true }));
vi.mock("@/modules/auth/context/sessionContext", () => ({ useAdminSession: () => ({ can: (permission: string) => ["users.view", "organizations.view"].includes(permission) ? access.account : access.related }) }));
vi.mock("@/modules/users/api/usersApi", () => ({ usersApi: { support: vi.fn() } }));
vi.mock("@/modules/organizations/api/organizationsApi", () => ({ organizationsApi: { support: vi.fn() } }));
const clients: QueryClient[] = [];
beforeEach(() => { access.account = true; access.related = true; });
afterEach(() => { cleanup(); clients.forEach(client => client.clear()); clients.length = 0; vi.resetAllMocks(); });
function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } }); clients.push(client);
  render(<QueryClientProvider client={client}><MemoryRouter><SupportPlatformContext requesterId={7} organizationId={9} /></MemoryRouter></QueryClientProvider>);
}
it("loads only scoped context on demand and preserves scoped navigation", async () => {
  vi.mocked(usersApi.support).mockResolvedValue({ context: { memberships: [], applications: { total: 3, by_status: {}, recent: [] }, profile: null, learning: { total: 0, by_status: {}, recent: [] }, privacy: { exports_by_status: {}, active_legal_holds: 0, latest_deletion_request: null } } });
  vi.mocked(organizationsApi.support).mockRejectedValue(new Error("Company context unavailable"));
  mount(); expect(usersApi.support).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Load platform context" }));
  expect(await screen.findByRole("link", { name: "View requester applications" })).toHaveAttribute("href", "/admin/applications?candidate_id=7");
  expect(usersApi.support).toHaveBeenCalledWith("7", expect.any(AbortSignal));
  expect(organizationsApi.support).toHaveBeenCalledWith("9", expect.any(AbortSignal));
  expect(await screen.findByText("Company context unavailable")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /Try again/ }));
  await waitFor(() => expect(organizationsApi.support).toHaveBeenCalledTimes(2));
  const toggle = screen.getByRole("button", { name: "Hide platform context" });
  const body = document.getElementById(toggle.getAttribute("aria-controls")!);
  expect(toggle).toHaveAttribute("aria-expanded", "true");
  expect(body).not.toHaveAttribute("hidden");
  fireEvent.click(toggle);
  expect(screen.getByRole("button", { name: "Load platform context" })).toHaveAttribute("aria-expanded", "false");
  expect(body).toHaveAttribute("hidden");
  expect(screen.queryByRole("link", { name: "View requester applications" })).not.toBeInTheDocument();
});
it("never requests restricted account/company context", () => { access.account = false; mount(); expect(screen.queryByText("Platform context")).not.toBeInTheDocument(); expect(usersApi.support).not.toHaveBeenCalled(); expect(organizationsApi.support).not.toHaveBeenCalled(); });
