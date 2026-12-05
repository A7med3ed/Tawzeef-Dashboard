/// <reference types="node" />
import { readFileSync } from "node:fs";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { workspaceApi, type AdminReportExport, type AdminReportView } from "@/modules/reports/services/workspaceApi";
import { ReportWorkspace } from "@/modules/reports/components/workspace/ReportWorkspace";
const access = vi.hoisted(() => ({ export: true, billing: true }));
vi.mock("@/modules/auth/context/sessionContext", () => ({ useAdminSession: () => ({ can: (permission: string) => permission === "reports.export" ? access.export : permission === "billing.view" ? access.billing : true }) }));
vi.mock("@/modules/reports/services/workspaceApi", () => ({ workspaceApi: { views: vi.fn(), saveView: vi.fn(), deleteView: vi.fn(), exports: vi.fn(), requestExport: vi.fn(), retryExport: vi.fn(), download: vi.fn() } }));
const filters = { section: "learning" as const, from: "2026-10-01", to: "2026-10-12" };
const view: AdminReportView = { id: "view-a", name: "Learning October", ...filters };
const clients: QueryClient[] = [];
beforeEach(() => { access.export = true; access.billing = true; vi.mocked(workspaceApi.views).mockResolvedValue({ items: [view] }); vi.mocked(workspaceApi.exports).mockResolvedValue({ data: { items: [] } }); vi.mocked(workspaceApi.saveView).mockResolvedValue({ view }); vi.mocked(workspaceApi.deleteView).mockResolvedValue({ deleted: true }); });
afterEach(() => { cleanup(); clients.forEach(client => client.clear()); clients.length = 0; vi.resetAllMocks(); });
function mount(onApply = vi.fn(), expanded = true) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } }); clients.push(client);
  render(<QueryClientProvider client={client}><MemoryRouter><ReportWorkspace filters={filters} onApply={onApply} /></MemoryRouter></QueryClientProvider>);
  for (const detail of document.querySelectorAll("details")) detail.open = expanded;
  return onApply;
}
it("saves only applied filters, applies views and requires delete confirmation", async () => {
  const apply = mount(); await screen.findByText("Learning October");
  fireEvent.click(screen.getByRole("button", { name: "Apply view" }));
  expect(apply).toHaveBeenCalledWith(filters);
  fireEvent.change(screen.getByLabelText("View name"), { target: { value: "Learning summary" } });
  fireEvent.click(screen.getByRole("button", { name: "Save current view" }));
  await waitFor(() => expect(workspaceApi.saveView).toHaveBeenCalledWith({ name: "Learning summary", ...filters }, undefined));
  fireEvent.click(screen.getByRole("button", { name: "Delete view" }));
  expect(workspaceApi.deleteView).not.toHaveBeenCalled();
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete view" }));
  await waitFor(() => expect(workspaceApi.deleteView).toHaveBeenCalledWith(view.id));
});
it("updates a selected view and keeps failed saves visible", async () => {
  mount(); await screen.findByText("Learning October");
  fireEvent.click(screen.getByRole("button", { name: "Edit view" }));
  fireEvent.change(screen.getByLabelText("View name"), { target: { value: "Renamed view" } });
  vi.mocked(workspaceApi.saveView).mockRejectedValueOnce(new Error("View name already exists"));
  fireEvent.click(screen.getByRole("button", { name: "Update selected view" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("View name already exists");
  expect(workspaceApi.saveView).toHaveBeenCalledWith({ name: "Renamed view", ...filters }, view.id);
});
it("keeps an idempotency key for export retries and requires a reason", async () => {
  mount(); await screen.findByText("Learning October");
  fireEvent.click(screen.getByRole("button", { name: "Queue aggregate CSV" }));
  fireEvent.click(screen.getByRole("button", { name: "Queue export" }));
  expect(await screen.findByText("Reason is required.")).toBeInTheDocument();
  expect(workspaceApi.requestExport).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: "Aggregate review" } });
  vi.mocked(workspaceApi.requestExport).mockRejectedValue(new Error("Queue unavailable"));
  fireEvent.click(screen.getByRole("button", { name: "Queue export" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Queue unavailable");
  fireEvent.click(screen.getByRole("button", { name: "Queue export" }));
  await waitFor(() => expect(workspaceApi.requestExport).toHaveBeenCalledTimes(2));
  const inputs = vi.mocked(workspaceApi.requestExport).mock.calls;
  const [first, second] = inputs;
  if (!first || !second) throw new Error("Expected two export requests.");
  expect(first[0]).toEqual(second[0]);
  expect(first[0]).toMatchObject({ ...filters, reason: "Aggregate review", idempotency_key: expect.any(String) });
});
it("does not fetch exports without export permission or apply a newly denied domain view", async () => {
  access.export = false; access.billing = false; vi.mocked(workspaceApi.views).mockResolvedValue({ items: [{ ...view, section: "billing" }] });
  mount(); await screen.findByText("Learning October");
  expect(workspaceApi.exports).not.toHaveBeenCalled();
  expect(screen.queryByRole("button", { name: "Queue aggregate CSV" })).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Apply view" })).toBeDisabled();
});
it("keeps native collapsible headers, counts, filter context and styled empty states", async () => {
  mount(vi.fn(), false);
  await screen.findByText("1 / 25");
  const savedSummary = screen.getByText("Saved report views").closest("summary")!;
  const exportSummary = screen.getByText("Queued report exports").closest("summary")!;
  expect(savedSummary).toHaveAccessibleName("Saved report views");
  expect(exportSummary).toHaveAccessibleName("Queued report exports");
  expect(savedSummary.closest("details")).not.toHaveAttribute("open");
  fireEvent.click(savedSummary);
  expect(savedSummary.closest("details")).toHaveAttribute("open");
  expect(screen.getByText("Learning October")).toBeVisible();
  fireEvent.click(savedSummary);
  expect(screen.getByText("Learning October")).not.toBeVisible();
  fireEvent.click(exportSummary);
  expect(screen.getByText("No report exports yet.")).toBeVisible();
  expect(screen.getByText("No report exports yet.").closest(".empty-state--compact")).not.toBeNull();
  expect(within(exportSummary).getByText("0 exports")).toBeInTheDocument();
  for (const context of screen.getAllByLabelText("Applied report filters")) {
    expect(context).toHaveTextContent("Learning");
    expect(context).toHaveTextContent("2026-10-01 – 2026-10-12 UTC");
  }
});
it("highlights the edited view without truncating its name and clears the highlight on cancel", async () => {
  const name = "Long saved learning report view for reviewing October completion and enrollment";
  vi.mocked(workspaceApi.views).mockResolvedValue({ items: [{ ...view, name }] });
  mount();
  const title = await screen.findByText(name);
  const card = title.closest("li")!;
  expect(card).toHaveClass("report-view-card");
  fireEvent.click(within(card).getByRole("button", { name: "Edit view" }));
  expect(card).toHaveClass("report-view-card--editing");
  expect(within(card).getByText("Editing")).toBeInTheDocument();
  expect(screen.getByLabelText("View name")).toHaveValue(name);
  fireEvent.click(screen.getByRole("button", { name: "Cancel edit" }));
  expect(card).not.toHaveClass("report-view-card--editing");
  expect(within(card).queryByText("Editing")).not.toBeInTheDocument();
  expect(workspaceApi.saveView).not.toHaveBeenCalled();
});
it("shows accurate export totals and preserves history actions, retry confirmation and pagination", async () => {
  const ready: AdminReportExport = { id: "export-ready", ...filters, status: "ready", bytes: 100, error_code: null, created_at: "2026-10-12T12:00:00Z", completed_at: "2026-10-12T12:01:00Z", expires_at: "2099-01-01T12:00:00Z", downloadable: true, retryable: false };
  const failed: AdminReportExport = { ...ready, id: "export-failed", status: "failed", error_code: "export_failed", downloadable: false, retryable: true };
  vi.mocked(workspaceApi.exports).mockResolvedValue({ data: { items: [ready, failed] }, meta: { pagination: { current_page: 1, per_page: 20, total: 25, last_page: 2 } } });
  vi.mocked(workspaceApi.retryExport).mockResolvedValue({ export: { ...failed, status: "queued" } });
  mount();
  const table = await screen.findByRole("table", { name: "Owned report exports" });
  expect(table).toHaveClass("report-export-table");
  expect(screen.getByText("25 exports")).toBeInTheDocument();
  expect(within(table).getAllByRole("columnheader")).toHaveLength(4);
  expect(within(table).getByRole("button", { name: "Download CSV" })).toBeEnabled();
  fireEvent.click(within(table).getByRole("button", { name: "Retry export" }));
  const dialog = screen.getByRole("dialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Retry export" }));
  expect(await within(dialog).findByText("Reason is required.")).toBeInTheDocument();
  expect(workspaceApi.retryExport).not.toHaveBeenCalled();
  fireEvent.change(within(dialog).getByLabelText(/Reason/), { target: { value: "Recover aggregate review" } });
  fireEvent.click(within(dialog).getByRole("button", { name: "Retry export" }));
  await waitFor(() => expect(workspaceApi.retryExport).toHaveBeenCalledWith(failed.id, "Recover aggregate review"));
  await screen.findByRole("status");
  fireEvent.click(screen.getByRole("button", { name: "Next page" }));
  await waitFor(() => expect(workspaceApi.exports).toHaveBeenCalledWith(2, expect.any(AbortSignal)));
});
it("keeps responsive controls, bounded export columns and summary focus styling scoped to report tools", () => {
  // Stylesheet guards do not establish rendered desktop/mobile geometry.
  const css = readFileSync("src/shared/styles/index.css", "utf8");
  expect(css).toContain(".report-tools__summary:focus-visible");
  expect(css).toContain(".report-tools[open] > .report-tools__summary .report-tools__chevron");
  expect(css).toContain(".report-view-card__identity > strong");
  expect(css).toContain(".report-tools .report-export-table { min-width: 42rem; table-layout: fixed; }");
  expect(css).toContain(".report-tools__form, .report-tools__toolbar { align-items: stretch; flex-direction: column; }");
  expect(css).toContain(".report-tools .button, .report-tools .button--small { flex: 1 1 auto; min-height: 2.75rem; }");
  expect(css).toContain(".announcements-page table { min-width: 48rem; }");
});
