import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { SupportPlatformContext } from "@/modules/support/components/context/SupportPlatformContext";
import { usersIntegrationApi } from "@/modules/users/publicApi";
import { organizationsIntegrationApi } from "@/modules/organizations/publicApi";
const access = vi.hoisted(() => ({ account: true, related: true }));
vi.mock("@/modules/auth/context/sessionContext", () => ({ useAdminSession: () => ({ can: (permission: string) => ["users.view", "organizations.view"].includes(permission) ? access.account : access.related }) }));
vi.mock("@/modules/users/publicApi", () => ({ usersIntegrationApi: { supportContext: vi.fn() }, usersQueryKeys: { support: (id: string) => ["admin-user-support", id] } }));
vi.mock("@/modules/organizations/publicApi", () => ({ organizationsIntegrationApi: { supportContext: vi.fn() }, organizationsQueryKeys: { support: (id: string) => ["admin-organization-support", id] } }));
const clients: QueryClient[] = [];
beforeEach(() => { access.account = true; access.related = true; });
afterEach(() => { cleanup(); clients.forEach(client => client.clear()); clients.length = 0; vi.resetAllMocks(); });
function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } }); clients.push(client);
  render(<QueryClientProvider client={client}><MemoryRouter><SupportPlatformContext requesterId={7} organizationId={9} /></MemoryRouter></QueryClientProvider>);
}
it("loads only scoped context on demand and preserves scoped navigation", async () => {
  vi.mocked(usersIntegrationApi.supportContext).mockResolvedValue({ context: { memberships: [], applications: { total: 3, by_status: {}, recent: [] }, profile: null, learning: { total: 0, by_status: {}, recent: [] }, privacy: { exports_by_status: {}, active_legal_holds: 0, latest_deletion_request: null } } });
  vi.mocked(organizationsIntegrationApi.supportContext).mockRejectedValue(new Error("Company context unavailable"));
  mount(); expect(usersIntegrationApi.supportContext).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Load platform context" }));
  expect(await screen.findByRole("link", { name: "View requester applications" })).toHaveAttribute("href", "/admin/applications?candidate_id=7");
  expect(usersIntegrationApi.supportContext).toHaveBeenCalledWith("7", expect.any(AbortSignal));
  expect(organizationsIntegrationApi.supportContext).toHaveBeenCalledWith("9", expect.any(AbortSignal));
  expect(await screen.findByText("Company context unavailable")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /Try again/ }));
  await waitFor(() => expect(organizationsIntegrationApi.supportContext).toHaveBeenCalledTimes(2));
  const toggle = screen.getByRole("button", { name: "Hide platform context" });
  const body = document.getElementById(toggle.getAttribute("aria-controls")!);
  expect(toggle).toHaveAttribute("aria-expanded", "true");
  expect(body).not.toHaveAttribute("hidden");
  fireEvent.click(toggle);
  expect(screen.getByRole("button", { name: "Load platform context" })).toHaveAttribute("aria-expanded", "false");
  expect(body).toHaveAttribute("hidden");
  expect(screen.queryByRole("link", { name: "View requester applications" })).not.toBeInTheDocument();
});
it("never requests restricted account/company context", () => { access.account = false; mount(); expect(screen.queryByText("Platform context")).not.toBeInTheDocument(); expect(usersIntegrationApi.supportContext).not.toHaveBeenCalled(); expect(organizationsIntegrationApi.supportContext).not.toHaveBeenCalled(); });
