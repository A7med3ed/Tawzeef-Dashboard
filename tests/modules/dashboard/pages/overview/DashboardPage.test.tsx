import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { dashboardApi } from "@/modules/dashboard/services/dashboardApi";
import { DashboardPage } from "@/modules/dashboard/pages/overview/DashboardPage";
const access = vi.hoisted(() => ({ can: vi.fn(() => true) }));

vi.mock("@/modules/dashboard/services/dashboardApi", () => ({
  dashboardApi: { overview: vi.fn(), trends: vi.fn(), attention: vi.fn() },
}));
vi.mock("@/modules/auth/context/sessionContext", () => ({ useAdminSession: () => access }));

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("dashboard reporting range", () => {
  it("updates all analytics when a metric card selects a new range", async () => {
    vi.mocked(dashboardApi.overview).mockImplementation(async (from, to) => ({ report: {
      range: { from, to },
      accounts: { total: from === sevenDaysAgo() ? 7 : 30, by_status: { active: 5 }, by_type: { job_seeker: 4, employer: 3 } },
      organizations: { total: 2, by_verification: { pending: 1 }, by_lifecycle: {} },
      jobs: { total: 3, by_status: { published: 2 } },
      applications: { total: 4, by_status: { submitted: 3 } },
      courses: { created: 1, by_status: {}, enrollments: 5, enrollments_by_status: {} },
    } }));
    vi.mocked(dashboardApi.trends).mockImplementation(async (from, to) => ({ report: {
      range: { from, to, granularity: "day" },
      accounts: [{ period: to, count: 2 }],
      organizations: [], jobs: [], applications: [{ period: to, count: 4 }],
      courses: [], course_enrollments: [],
    } }));
    vi.mocked(dashboardApi.attention).mockResolvedValue({ counts: {
      pending_organizations: 1, restricted_accounts: 0, pending_ownership_transfers: 0,
      past_due_subscriptions: 0, failed_payments: 0, pending_deletions: 0,
    } });

    const { unmount } = render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter><DashboardPage /></MemoryRouter></QueryClientProvider>);
    const card = await screen.findByRole("button", { name: /New accounts: 30.*Change reporting range/ });
    const destinations = [
      ["Organization verification", "/admin/organizations?verification_status=pending"],
      ["Restricted accounts", "/admin/users?status=restricted"],
      ["Ownership transfers", "/admin/organizations/ownership-transfers"],
      ["Past-due billing records", "/admin/billing?view=subscriptions&status=past_due"],
      ["Failed card payments", "/admin/billing?view=payments&status=failed"],
      ["Pending deletion requests", "/admin/privacy?view=deletion-requests&status=pending"],
    ];
    for (const [name, href] of destinations) expect(screen.getByRole("link", { name: new RegExp(name!) })).toHaveAttribute("href", href);
    const chart = screen.getByRole("img", { name: "New accounts by date" });
    expect(chart.querySelectorAll("rect.analytics-chart__bar")).toHaveLength(30);
    expect(Array.from(chart.querySelectorAll("rect")).filter((bar) => Number(bar.getAttribute("height")) > 0)).toHaveLength(1);
    expect(chart.querySelectorAll("circle")).toHaveLength(0);
    fireEvent.click(card);
    const dialog = screen.getByRole("dialog", { name: "Choose reporting range" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Latest 7 days" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Apply range" }));

    await waitFor(() => expect(dashboardApi.overview).toHaveBeenLastCalledWith(sevenDaysAgo(), today(), expect.any(AbortSignal)));
    await waitFor(() => expect(screen.getByRole("button", { name: /New accounts: 7.*Change reporting range/ })).toBeInTheDocument());
    expect(dashboardApi.trends).toHaveBeenLastCalledWith(sevenDaysAgo(), today(), expect.any(AbortSignal));
    unmount();
    access.can.mockReturnValue(false);
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter><DashboardPage /></MemoryRouter></QueryClientProvider>);
    await screen.findByText("Review queues");
    for (const [name] of destinations) expect(screen.queryByRole("link", { name: new RegExp(name!) })).toBeNull();
    expect(document.querySelectorAll('.review-item[aria-disabled="true"]')).toHaveLength(6);
  });
  it("keeps review queues usable while analytics are pending or fail", async () => {
    access.can.mockReturnValue(true);
    vi.mocked(dashboardApi.overview).mockImplementation(() => new Promise(() => {}));
    vi.mocked(dashboardApi.trends).mockRejectedValue(new Error("Analytics unavailable"));
    vi.mocked(dashboardApi.attention).mockResolvedValue({ counts: {
      pending_organizations: 4, restricted_accounts: 0, pending_ownership_transfers: 0,
      past_due_subscriptions: 0, failed_payments: 0, pending_deletions: 0,
    } });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><MemoryRouter><DashboardPage /></MemoryRouter></QueryClientProvider>);
    expect(await screen.findByRole("link", { name: /Organization verification/ })).toHaveAttribute("href", "/admin/organizations?verification_status=pending");
    expect(await screen.findByText("Analytics unavailable")).toBeInTheDocument();
    expect(screen.getByRole("status", { name: "Loading dashboard metrics..." })).toBeInTheDocument();
    expect(dashboardApi.attention).toHaveBeenCalledTimes(1);
    cleanup();
    client.clear();
  });

  it("replaces failed sections with retryable errors and releases their loaders", async () => {
    vi.mocked(dashboardApi.overview).mockRejectedValue(new Error("Overview failed"));
    vi.mocked(dashboardApi.trends).mockRejectedValue(new Error("Trends failed"));
    vi.mocked(dashboardApi.attention).mockRejectedValue(new Error("Queues failed"));
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><MemoryRouter><DashboardPage /></MemoryRouter></QueryClientProvider>);
    await screen.findByText("Overview failed");
    await screen.findByText("Trends failed");
    await screen.findByText("Queues failed");
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.getAllByRole("button", { name: /Try again/i }).length).toBeGreaterThan(0);
    cleanup(); client.clear();
  });

});

function today() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function sevenDaysAgo() {
  const date = new Date();
  date.setDate(date.getDate() - 6);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
