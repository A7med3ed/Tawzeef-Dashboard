import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { reportsApi, type AdvancedReport } from "@/modules/reports/services/reportsApi";
import { ReportsPage } from "@/modules/reports/pages/list/ReportsPage";
const access = vi.hoisted(() => ({ billing: true }));
vi.mock("@/modules/auth/context/sessionContext", () => ({ useAdminSession: () => ({ can: (permission: string) => permission !== "billing.view" || access.billing }) }));
vi.mock("@/modules/reports/services/reportsApi", async original => ({ ...await original<typeof import("@/modules/reports/services/reportsApi")>(), reportsApi: { advanced: vi.fn() } }));
vi.mock("@/modules/reports/services/workspaceApi", () => ({ workspaceApi: { views: async () => ({ items: [] }), exports: async () => ({ data: { items: [] } }) } }));
const report: AdvancedReport = { section: "billing", from: "2026-10-01", to: "2026-10-12", timezone: "UTC", generated_at: "2026-10-12T12:00:00Z", metrics: [{ key: "payment_USD", label: "USD charges", value: 1200, unit: "minor_units", currency: "USD", definition: "Recorded transactions, not recognized revenue." }, { key: "payment_EUR", label: "EUR charges", value: 3400, unit: "minor_units", currency: "EUR", definition: "Separated currency." }, { key: "average", label: "No samples", value: null, unit: "hours", currency: null, definition: "Empty cohort." }], breakdowns: [] };
const clients: QueryClient[] = [];
beforeEach(() => { access.billing = true; vi.mocked(reportsApi.advanced).mockResolvedValue({ report }); });
afterEach(() => { cleanup(); clients.forEach(client => client.clear()); clients.length = 0; vi.resetAllMocks(); });
function mount(url = "/admin/reports?section=billing&from=2026-10-01&to=2026-10-12") { const client = new QueryClient({ defaultOptions: { queries: { retry: false } } }); clients.push(client); render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[url]}><ReportsPage /></MemoryRouter></QueryClientProvider>); }
function pickDay(group: string, day: string) {
  fireEvent.change(within(screen.getByRole("group", { name: group })).getByRole("combobox", { name: "Day" }), { target: { value: day } });
}
it("wires UTC deep links and renders separate currency values with metric definitions", async () => {
  mount(); expect(await screen.findByText("USD charges")).toBeInTheDocument();
  expect(reportsApi.advanced).toHaveBeenCalledWith("billing", "2026-10-01", "2026-10-12", expect.any(AbortSignal));
  expect(screen.getByText("1,200 USD minor units")).toBeInTheDocument();
  expect(screen.getByText("3,400 EUR minor units")).toBeInTheDocument();
  expect(screen.getByText("Unknown h")).toBeInTheDocument();
  expect(screen.getByText("Recorded transactions, not recognized revenue.")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Learning" }));
  await waitFor(() => expect(reportsApi.advanced).toHaveBeenLastCalledWith("learning", "2026-10-01", "2026-10-12", expect.any(AbortSignal)));
  expect(screen.getByRole("button", { name: "Learning" })).toHaveAttribute("aria-current", "page");
});
it("applies valid ranges and rejects reversed or oversized dates before refetching", async () => {
  mount(); await screen.findByText("USD charges");
  pickDay("From date (UTC)", "11");
  pickDay("To date (UTC)", "01");
  fireEvent.click(screen.getByRole("button", { name: "Apply range" }));
  expect(await screen.findByText("Select an ordered date range of at most 366 days.")).toBeInTheDocument();
  expect(reportsApi.advanced).toHaveBeenCalledTimes(1);
  pickDay("To date (UTC)", "12");
  fireEvent.click(screen.getByRole("button", { name: "Apply range" }));
  await waitFor(() => expect(reportsApi.advanced).toHaveBeenLastCalledWith("billing", "2026-10-11", "2026-10-12", expect.any(AbortSignal)));
});
it("does not fetch denied financial reports", () => { access.billing = false; mount(); expect(screen.getByRole("alert")).toHaveTextContent("domain read permissions"); expect(reportsApi.advanced).not.toHaveBeenCalled(); });
it("retries report errors without losing range scope", async () => { vi.mocked(reportsApi.advanced).mockRejectedValueOnce(new Error("Report unavailable")); mount(); expect(await screen.findByRole("alert")).toHaveTextContent("Report unavailable"); fireEvent.click(screen.getByRole("button", { name: "Try again" })); expect(await screen.findByText("USD charges")).toBeInTheDocument(); expect(reportsApi.advanced).toHaveBeenLastCalledWith("billing", "2026-10-01", "2026-10-12", expect.any(AbortSignal)); });
