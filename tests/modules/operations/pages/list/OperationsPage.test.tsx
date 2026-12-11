import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { operationsApi, type OperationsData } from "@/modules/operations/services/operationsApi";
import { OperationsPage } from "@/modules/operations/pages/list/OperationsPage";
const access = vi.hoisted(() => ({ allowed: true }));
vi.mock("@/modules/auth/context/sessionContext", () => ({ useAdminSession: () => ({ can: (permission: string) => access.allowed && permission === "settings.manage" }) }));
vi.mock("@/modules/operations/services/operationsApi", async original => ({ ...await original<typeof import("@/modules/operations/services/operationsApi")>(), operationsApi: { snapshot: vi.fn(), failedJobs: vi.fn(), actOnFailedJob: vi.fn(), clearResolvedFailedJobs: vi.fn() } }));
const sample: OperationsData = { horizon_path: null, snapshot: { checked_at: "2026-10-12T12:00:00Z", status: "degraded", checks: [{ name: "api", status: "healthy" }, { name: "clamav", status: "unavailable" }, { name: "scheduler", status: "stale" }], queues: { available: true, driver: "redis", pending_count: 3, failed_count: 2, oldest_pending_age_seconds: null, items: [{ name: "notifications", ready: 1, delayed: 1, reserved: 1 }] }, scheduler: { last_seen_at: null, age_seconds: null, threshold_seconds: 300 }, storage: { used_percent: 50.5 }, webhooks: { available: true, received: 0, processing: 1, processed: 4, failed: 2, ignored: 0 }, release: { environment: "local", version: null, deployed_at: null } } };
const clients: QueryClient[] = [];
beforeEach(() => { access.allowed = true; vi.mocked(operationsApi.snapshot).mockResolvedValue(sample); vi.mocked(operationsApi.failedJobs).mockResolvedValue({ items: [], total: 0, affecting: 0, isolated: 0, resolved: 0 }); });
afterEach(() => { cleanup(); clients.forEach(client => client.clear()); clients.length = 0; vi.resetAllMocks(); });
function mount() { const client = new QueryClient({ defaultOptions: { queries: { retry: false } } }); clients.push(client); render(<QueryClientProvider client={client}><MemoryRouter><OperationsPage /></MemoryRouter></QueryClientProvider>); }
it("shows service states, bounded metadata and unknown values without invented zeros", async () => {
  mount(); await screen.findByRole("heading", { name: "Operations" });
  expect(operationsApi.snapshot).toHaveBeenCalledWith(expect.any(AbortSignal));
  const queues = screen.getByRole("region", { name: "Queues" });
  expect(within(queues).getByText("Oldest pending age").parentElement).toHaveTextContent("Unknown");
  expect(within(queues).getByText("Pending jobs").parentElement).toHaveTextContent("3");
  expect(screen.getByRole("table", { name: "Configured queue counts" })).toHaveTextContent("notifications");
  expect(screen.getByText("Unavailable")).toHaveClass("status-pill--negative");
  expect(screen.getByText("Stale")).toHaveClass("status-pill--warning");
  expect(screen.queryByRole("link", { name: "Open Horizon" })).not.toBeInTheDocument();
  expect(screen.getByText(/No servers have been registered/)).toBeInTheDocument();
  expect(within(queues).getByText(/The waiting time is not known/)).toBeInTheDocument();
  const automatic = screen.getByRole("checkbox", { name: "Refresh every 30 seconds" });
  expect(automatic).not.toBeChecked(); fireEvent.click(automatic); expect(automatic).toBeChecked();
});
it("retries initial failure and only renders a server-authorized Horizon link", async () => {
  vi.mocked(operationsApi.snapshot).mockRejectedValueOnce(new Error("Snapshot unavailable"));
  mount(); expect(await screen.findByRole("alert")).toHaveTextContent("Snapshot unavailable");
  vi.mocked(operationsApi.snapshot).mockResolvedValue({ ...sample, horizon_path: "/horizon" });
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  const link = await screen.findByRole("link", { name: "Open Horizon" });
  expect(new URL(link.getAttribute("href")!).pathname).toBe("/horizon");
  expect(link).toHaveAttribute("rel", "noopener noreferrer");
});
it("retains the last snapshot on refresh failure and disables duplicate refresh clicks", async () => {
  mount(); await screen.findByRole("heading", { name: "Operations" });
  let reject!: (error: Error) => void;
  vi.mocked(operationsApi.snapshot).mockImplementation(() => new Promise((_, rejectPromise) => { reject = rejectPromise; }));
  fireEvent.click(screen.getByRole("button", { name: "Refresh snapshot" }));
  expect(screen.getByRole("button", { name: "Refreshing…" })).toBeDisabled();
  await waitFor(() => expect(operationsApi.snapshot).toHaveBeenCalledTimes(2));
  await act(async () => reject(new Error("Connection failed")));
  expect(await screen.findByRole("alert")).toHaveTextContent("Showing the last successful snapshot");
  expect(screen.getByRole("table", { name: "Configured queue counts" })).toBeInTheDocument();
});
it("does not request operational data for an unauthorized account", () => {
  access.allowed = false; mount(); expect(screen.getByRole("alert")).toHaveTextContent("settings authority"); expect(operationsApi.snapshot).not.toHaveBeenCalled();
});
it("shows configured fleet health, empty work and the authorized external Horizon destination", async () => {
  vi.mocked(operationsApi.snapshot).mockResolvedValue({ ...sample, horizon_url: "https://monitor.example.invalid/horizon", snapshot: { ...sample.snapshot, fleet: [{ id: "worker-a", status: "healthy", last_seen_at: "2026-10-12T12:00:00Z", age_seconds: 30 }], queues: { ...sample.snapshot.queues, pending_count: 0, oldest_pending_age_seconds: null, age_tracking_complete: true, items: [] } } });
  mount();
  expect(await screen.findByRole("link", { name: "Open Horizon" })).toHaveAttribute("href", "https://monitor.example.invalid/horizon");
  expect(screen.getByText("worker-a").parentElement).toHaveTextContent("Healthy 30 s");
  expect(within(screen.getByRole("region", { name: "Queues" })).getByText("No pending work")).toBeInTheDocument();
  expect(screen.queryByText(/The waiting time is not known/)).not.toBeInTheDocument();
});

it("lists failed tasks with cause and effect and deletes one only with a reason", async () => {
  const resolved = { id: "11111111-1111-4111-8111-111111111111", job: "UploadCvDocument", queue: "cv-intelligence", failed_at: "2026-11-29T22:15:11Z", cause: { type: "remote_http_error" as const, status: 500, exception: "RequestException" }, impact: "resolved" as const, impact_reason: "record_removed" as const, retryable: false };
  const oneOff = { ...resolved, id: "22222222-2222-4222-8222-222222222222", impact: "isolated" as const, impact_reason: "cv_not_analysed" as const, retryable: true };
  const system = { ...resolved, id: "33333333-3333-4333-8333-333333333333", impact: "affected" as const, impact_reason: "repeated_failures" as const, retryable: true };
  vi.mocked(operationsApi.failedJobs).mockResolvedValue({ items: [resolved, oneOff, system], total: 3, affecting: 1, isolated: 1, resolved: 1 });
  vi.mocked(operationsApi.actOnFailedJob).mockResolvedValue({ job: resolved, action: "delete" });
  mount();
  const panel = within(await screen.findByRole("region", { name: "Failed background tasks" }));
  expect(await panel.findByText("3 failed: 1 system problems, 1 one-off issues.")).toBeInTheDocument();
  expect(panel.getAllByText("The external service returned an error (500).")).toHaveLength(3);
  expect(panel.getByText("No effect now")).toBeInTheDocument();
  expect(panel.getByText("One-off issue")).toBeInTheDocument();
  expect(panel.getByText("System problem")).toBeInTheDocument();
  expect(panel.getByText(/a service it depends on is likely down/)).toBeInTheDocument();
  expect(panel.getAllByRole("button", { name: "Retry" })).toHaveLength(2);
  fireEvent.click(panel.getAllByRole("button", { name: "Delete" })[0]!);
  const dialog = within(screen.getByRole("dialog"));
  const confirm = dialog.getByRole("button", { name: "Delete" });
  expect(confirm).toBeDisabled();
  fireEvent.change(dialog.getByRole("textbox", { name: /Reason/ }), { target: { value: "CV was deleted." } });
  fireEvent.click(confirm);
  await waitFor(() => expect(operationsApi.actOnFailedJob).toHaveBeenCalledWith(resolved.id, "delete", "CV was deleted."));
  expect(await panel.findByText("The failed task was deleted.")).toBeInTheDocument();
});
