import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { announcementsApi, type AdminAnnouncement, type AnnouncementAvailability } from "@/modules/announcements/services/announcementsApi";
import { AnnouncementsPage } from "@/modules/announcements/pages/list/AnnouncementsPage";
import { ApiError } from "@/shared/services/client";
const access = vi.hoisted(() => ({ allowed: true }));
vi.mock("@/modules/auth/context/sessionContext", () => ({ useAdminSession: () => ({ can: () => access.allowed }) }));
vi.mock("@/modules/announcements/services/announcementsApi", () => ({ announcementsApi: { list: vi.fn(), preview: vi.fn(), send: vi.fn(), get: vi.fn(), control: vi.fn() } }));
const item: AdminAnnouncement = { id: "11111111-1111-4111-8111-111111111111", title: "Maintenance", body: "A planned operational notice.", audience: { mode: "explicit" }, status: "preview", recipient_count: 2, pending: 2, delivered: 0, skipped: 0, failed: 0, preview_expires_at: "2099-01-01T12:00:00Z", queued_at: null, completed_at: null, created_at: "2026-10-12T12:00:00Z" };
const clients: QueryClient[] = [];
const ready: AnnouncementAvailability = { blocked: false, reason: null, available_at: null, retry_after_seconds: 0, cooldown_seconds: 300, server_time: "2026-10-14T01:00:00Z" };
beforeEach(() => { access.allowed = true; vi.mocked(announcementsApi.list).mockResolvedValue({ data: { items: [], availability: ready } }); vi.mocked(announcementsApi.preview).mockResolvedValue({ announcement: item }); vi.mocked(announcementsApi.send).mockResolvedValue({ announcement: { ...item, status: "queued" } }); });
afterEach(() => { cleanup(); clients.forEach(client => client.clear()); clients.length = 0; vi.resetAllMocks(); });
function mount() { const client = new QueryClient({ defaultOptions: { queries: { retry: false } } }); clients.push(client); return render(<QueryClientProvider client={client}><MemoryRouter><AnnouncementsPage /></MemoryRouter></QueryClientProvider>); }
async function preview() {
  fireEvent.change(screen.getByLabelText("Announcement title"), { target: { value: "Maintenance" } });
  fireEvent.change(screen.getByLabelText("Announcement message"), { target: { value: "A planned operational notice." } });
  fireEvent.change(screen.getByLabelText("Recipient user IDs"), { target: { value: "12, 34" } });
  fireEvent.click(screen.getByRole("button", { name: "Preview recipients and content" }));
  await screen.findByRole("region", { name: "Announcement preview" });
}

it("labels retained summaries without offering expired delivery retries", async () => {
  vi.mocked(announcementsApi.list).mockResolvedValue({ data: { items: [{ ...item, status: "partial_failed", delivered: 1, failed: 1, pending: 0, delivery_details_retained: false, retryable: false }], availability: ready } });
  mount();
  expect(await screen.findByText("Summary retained; detailed delivery records have expired.")).toBeInTheDocument();
  expect(screen.getByText(/1 delivered · 0 pending/)).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Retry failed deliveries" })).not.toBeInTheDocument();
});

it("locks all new work for another admin's background campaign without exposing their content", async () => {
  vi.mocked(announcementsApi.list).mockResolvedValue({ data: { items: [], availability: { ...ready, blocked: true, reason: "working" } } });
  mount();
  expect(await screen.findByText(/New announcements are locked for every administrator/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Preview recipients and content" })).toBeDisabled();
  expect(screen.queryByText("Maintenance")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Preview recipients and content" }));
  expect(announcementsApi.preview).not.toHaveBeenCalled();
  expect(screen.getByText(/Once queued, you can leave or close this page/)).toBeInTheDocument();
});

it("shows the shared server-timed recovery and only unlocks after a fresh server availability response", async () => {
  vi.mocked(announcementsApi.list).mockResolvedValue({ data: { items: [], availability: { ...ready, blocked: true, reason: "recovery", available_at: "2026-10-14T01:05:00Z", retry_after_seconds: 300 } } });
  mount();
  expect(await screen.findByText(/System recovery: 5:00 remaining/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Preview recipients and content" })).toBeDisabled();
  vi.mocked(announcementsApi.list).mockResolvedValue({ data: { items: [], availability: ready } });
  fireEvent.click(screen.getByRole("button", { name: "Refresh delivery history" }));
  await screen.findByText("Ready for the next announcement.");
  expect(screen.getByRole("button", { name: "Preview recipients and content" })).toBeEnabled();
});

it("restores persisted background progress after leaving and reopening without sending or cancelling", async () => {
  const processing: AdminAnnouncement = { ...item, status: "processing", background_running: true, delivered: 1, pending: 1, live_pending: 1, live_sent: 0 };
  vi.mocked(announcementsApi.list).mockResolvedValue({ data: { items: [processing], availability: { ...ready, blocked: true, reason: "working" } } });
  const first = mount();
  expect(await screen.findByRole("progressbar", { name: "Delivery progress for Maintenance" })).toHaveAttribute("value", "1");
  first.unmount();
  vi.mocked(announcementsApi.list).mockResolvedValue({ data: { items: [{ ...processing, status: "completed", delivered: 2, pending: 0, live_pending: 1, live_sent: 1 }], availability: { ...ready, blocked: true, reason: "working" } } });
  mount();
  expect(await screen.findByRole("progressbar", { name: "Delivery progress for Maintenance" })).toHaveAttribute("value", "2");
  expect(screen.getByText("100% processed")).toBeInTheDocument();
  expect(screen.getByText(/1 acknowledged · 1 pending/)).toBeInTheDocument();
  expect(announcementsApi.send).not.toHaveBeenCalled();
  expect(announcementsApi.control).not.toHaveBeenCalled();
});

it("disables an already-open confirmation when the shared lock changes", async () => {
  mount(); await preview();
  fireEvent.click(screen.getByRole("button", { name: "Confirm announcement" }));
  fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: "Reason" } });
  vi.mocked(announcementsApi.list).mockResolvedValue({ data: { items: [], availability: { ...ready, blocked: true, reason: "working" } } });
  fireEvent.click(screen.getByRole("button", { name: "Refresh delivery history" }));
  await screen.findByText(/Shared announcement work or recovery is active/);
  const queue = within(screen.getByRole("dialog")).getByRole("button", { name: "Queue announcement" });
  expect(queue).toBeDisabled();
  fireEvent.click(queue);
  expect(announcementsApi.send).not.toHaveBeenCalled();
});
it("previews recipients and escaped content without sending, then requires a reason and confirmation", async () => {
  mount(); await preview();
  expect(screen.getByText(/Active eligible recipients receive announcements automatically/)).toBeInTheDocument();
  expect(screen.queryByText(/opt-outs are checked/)).not.toBeInTheDocument();
  expect(announcementsApi.preview).toHaveBeenCalledWith({ title: "Maintenance", body: "A planned operational notice.", mode: "explicit", user_ids: [12, 34] });
  expect(announcementsApi.send).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Confirm announcement" }));
  const dialog = screen.getByRole("dialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Queue announcement" }));
  expect(await within(dialog).findByText("Reason is required.")).toBeInTheDocument();
  expect(announcementsApi.send).not.toHaveBeenCalled();
  fireEvent.change(within(dialog).getByLabelText(/Reason/), { target: { value: "Maintenance notice" } });
  fireEvent.click(within(dialog).getByRole("button", { name: "Queue announcement" }));
  await waitFor(() => expect(announcementsApi.send).toHaveBeenCalledWith(item.id, "Maintenance notice", false));
  expect(await screen.findByRole("status")).toHaveTextContent("Announcement scheduled");
});
it("invalidates an approved preview when draft fields change", async () => {
  mount(); await preview();
  fireEvent.change(screen.getByLabelText("Announcement message"), { target: { value: "Changed message" } });
  expect(screen.queryByRole("region", { name: "Announcement preview" })).not.toBeInTheDocument();
  expect(announcementsApi.send).not.toHaveBeenCalled();
});
it("does not restore an outdated preview when the draft changes during its request", async () => {
  let resolve!: (value: { announcement: AdminAnnouncement }) => void;
  vi.mocked(announcementsApi.preview).mockImplementationOnce(() => new Promise(done => { resolve = done; }));
  mount();
  fireEvent.change(screen.getByLabelText("Announcement title"), { target: { value: "Maintenance" } });
  fireEvent.change(screen.getByLabelText("Announcement message"), { target: { value: "A planned operational notice." } });
  fireEvent.change(screen.getByLabelText("Recipient user IDs"), { target: { value: "12, 34" } });
  fireEvent.click(screen.getByRole("button", { name: "Preview recipients and content" }));
  await waitFor(() => expect(announcementsApi.preview).toHaveBeenCalledTimes(1));
  fireEvent.change(screen.getByLabelText("Announcement message"), { target: { value: "Changed while loading" } });
  await act(async () => resolve({ announcement: item }));
  await waitFor(() => expect(screen.getByRole("button", { name: "Preview recipients and content" })).toBeEnabled());
  expect(screen.queryByRole("region", { name: "Announcement preview" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Confirm announcement" })).not.toBeInTheDocument();
  expect(announcementsApi.send).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Preview recipients and content" }));
  await screen.findByRole("region", { name: "Announcement preview" });
  expect(announcementsApi.preview).toHaveBeenLastCalledWith(expect.objectContaining({ body: "Changed while loading" }));
});
it("rejects organization IDs that cannot be represented without precision loss", async () => {
  mount();
  fireEvent.change(screen.getByLabelText("Announcement title"), { target: { value: "Maintenance" } });
  fireEvent.change(screen.getByLabelText("Announcement message"), { target: { value: "Notice" } });
  fireEvent.change(screen.getByLabelText("Audience"), { target: { value: "organization" } });
  fireEvent.change(screen.getByLabelText("Organization ID"), { target: { value: "9007199254740993" } });
  fireEvent.click(screen.getByRole("button", { name: "Preview recipients and content" }));
  expect(await screen.findByText("Use a positive, safe organization ID.")).toBeInTheDocument();
  expect(announcementsApi.preview).not.toHaveBeenCalled();
});
it("rejects HTML and duplicate IDs before preview requests", async () => {
  mount();
  fireEvent.change(screen.getByLabelText("Announcement title"), { target: { value: "<script>" } });
  fireEvent.change(screen.getByLabelText("Announcement message"), { target: { value: "Notice" } });
  fireEvent.change(screen.getByLabelText("Recipient user IDs"), { target: { value: "12,12" } });
  fireEvent.click(screen.getByRole("button", { name: "Preview recipients and content" }));
  expect(await screen.findByText("Use plain text, not HTML.")).toBeInTheDocument();
  expect(screen.getByText(/Enter 1–1000 unique/)).toBeInTheDocument();
  expect(announcementsApi.preview).not.toHaveBeenCalled();
});
it("keeps send errors inside confirmation and prevents duplicate submissions", async () => {
  mount(); await preview();
  fireEvent.click(screen.getByRole("button", { name: "Confirm announcement" }));
  fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: "Maintenance" } });
  let reject!: (error: Error) => void;
  vi.mocked(announcementsApi.send).mockImplementation(() => new Promise((_resolve, fail) => { reject = fail; }));
  const button = screen.getByRole("button", { name: "Queue announcement" });
  fireEvent.click(button); fireEvent.click(button);
  await waitFor(() => expect(announcementsApi.send).toHaveBeenCalledTimes(1));
  await act(async () => reject(new Error("Delivery queue unavailable")));
  expect(await within(screen.getByRole("dialog")).findByRole("alert")).toHaveTextContent("Delivery queue unavailable");
});
it("does not fetch or expose sending controls without authority", () => {
  access.allowed = false; mount(); expect(screen.getByRole("alert")).toHaveTextContent("You do not have permission to send announcements"); expect(announcementsApi.list).not.toHaveBeenCalled();
});

it("refreshes failed kickoff history, discards the stale preview and retries with the retry endpoint", async () => {
  mount(); await preview();
  vi.mocked(announcementsApi.list).mockResolvedValue({ data: { items: [{ ...item, status: "failed", failed: 2, pending: 0 }], availability: ready } });
  vi.mocked(announcementsApi.send).mockRejectedValueOnce(new ApiError(503, "Delivery queue unavailable. Retry from delivery history.", "ANNOUNCEMENT_QUEUE_UNAVAILABLE"));
  fireEvent.click(screen.getByRole("button", { name: "Confirm announcement" }));
  fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: "Maintenance notice" } });
  fireEvent.click(screen.getByRole("button", { name: "Queue announcement" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Delivery queue unavailable");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.queryByRole("region", { name: "Announcement preview" })).not.toBeInTheDocument();
  fireEvent.click(await screen.findByRole("button", { name: "Retry failed deliveries" }));
  fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: "Queue recovered" } });
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Retry failed deliveries" }));
  await waitFor(() => expect(announcementsApi.send).toHaveBeenLastCalledWith(item.id, "Queue recovered", true));
  expect(await screen.findByRole("status")).toHaveTextContent("Announcement scheduled");
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

it("waits for background preparation and reviews the exact 500,000 count before confirmation", async () => {
  const preparing: AdminAnnouncement = { ...item, bulk: true, status: "preparing", recipient_count: 0, prepared: 1000 };
  vi.mocked(announcementsApi.preview).mockResolvedValueOnce({ announcement: preparing });
  let resolve!: (value: { announcement: AdminAnnouncement }) => void;
  vi.mocked(announcementsApi.get).mockImplementationOnce(() => new Promise(done => { resolve = done; }));
  mount(); await preview();
  expect(screen.getByText(/Preparing audience: 1,000/)).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Confirm announcement" })).not.toBeInTheDocument();
  expect(announcementsApi.send).not.toHaveBeenCalled();
  await waitFor(() => expect(announcementsApi.get).toHaveBeenCalled());
  await act(async () => resolve({ announcement: { ...preparing, status: "preview", recipient_count: 500000, prepared: 500000 } }));
  fireEvent.click(await screen.findByRole("button", { name: "Confirm announcement" }));
  expect(screen.getByRole("dialog")).toHaveTextContent("500,000 selected recipients");
  expect(announcementsApi.send).not.toHaveBeenCalled();
});

it("does not restore a prepared preview after the draft changes", async () => {
  vi.mocked(announcementsApi.preview).mockResolvedValueOnce({ announcement: { ...item, bulk: true, status: "preparing" } });
  let resolve!: (value: { announcement: AdminAnnouncement }) => void;
  vi.mocked(announcementsApi.get).mockImplementationOnce(() => new Promise(done => { resolve = done; }));
  mount(); await preview();
  await waitFor(() => expect(announcementsApi.get).toHaveBeenCalled());
  fireEvent.change(screen.getByLabelText("Announcement title"), { target: { value: "Changed draft" } });
  await act(async () => resolve({ announcement: { ...item, bulk: true, recipient_count: 500000 } }));
  expect(screen.queryByRole("region", { name: "Announcement preview" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Confirm announcement" })).not.toBeInTheDocument();
});

it.each(["pause", "resume", "cancel"] as const)("requires a reason and wires bulk %s through campaign control", async action => {
  const label = action === "pause" ? "Pause delivery" : action === "resume" ? "Resume delivery" : "Cancel announcement";
  vi.mocked(announcementsApi.list).mockResolvedValue({ data: { items: [{ ...item, bulk: true, status: action === "resume" ? "paused" : "processing", recipient_count: 500000 }], availability: { ...ready, blocked: true, reason: "working" } } });
  vi.mocked(announcementsApi.control).mockResolvedValue({ announcement: { ...item, bulk: true, status: action === "pause" ? "paused" : action === "resume" ? "queued" : "cancelled" } });
  mount(); fireEvent.click(await screen.findByRole("button", { name: label }));
  const dialog = screen.getByRole("dialog");
  fireEvent.click(within(dialog).getByRole("button", { name: label }));
  expect(await within(dialog).findByText("Reason is required.")).toBeInTheDocument();
  expect(announcementsApi.control).not.toHaveBeenCalled();
  fireEvent.change(within(dialog).getByLabelText(/Reason/), { target: { value: "Local review" } });
  fireEvent.click(within(dialog).getByRole("button", { name: label }));
  await waitFor(() => expect(announcementsApi.control).toHaveBeenCalledWith(item.id, action, "Local review"));
  expect(announcementsApi.send).not.toHaveBeenCalled();
});

it.each(["recipient_limit", "no_recipients"])("does not offer preparation retry for %s", async error_code => {
  vi.mocked(announcementsApi.list).mockResolvedValue({ data: { items: [{ ...item, bulk: true, status: "preparation_failed", error_code }], availability: ready } });
  mount(); expect(await screen.findByRole("button", { name: "Cancel announcement" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Retry preparation" })).not.toBeInTheDocument();
  expect(announcementsApi.send).not.toHaveBeenCalled();
});

it("wires all customers without adding unrelated audience fields", async () => {
  mount();
  fireEvent.change(screen.getByLabelText("Announcement title"), { target: { value: "All customers" } });
  fireEvent.change(screen.getByLabelText("Announcement message"), { target: { value: "Operational notice" } });
  fireEvent.change(screen.getByLabelText("Audience"), { target: { value: "all" } });
  expect(screen.queryByLabelText("Account type")).not.toBeInTheDocument();
  expect(screen.queryByLabelText("Recipient user IDs")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Preview recipients and content" }));
  await waitFor(() => expect(announcementsApi.preview).toHaveBeenCalledWith({ title: "All customers", body: "Operational notice", mode: "all" }));
  expect(announcementsApi.send).not.toHaveBeenCalled();
});

it("hides retries after the server reports exhausted recipient attempts", async () => {
  vi.mocked(announcementsApi.list).mockResolvedValue({ data: { items: [{ ...item, bulk: true, status: "partial_failed", failed: 2, pending: 0, retryable: false }], availability: ready } });
  mount(); expect(await screen.findByText("Partial Failed")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Retry failed deliveries" })).not.toBeInTheDocument();
});

it("refreshes history after failed preparation kickoff and wires its reasoned recovery", async () => {
  mount();
  const failed: AdminAnnouncement = { ...item, bulk: true, status: "preparation_failed", error_code: "queue_unavailable" };
  vi.mocked(announcementsApi.list).mockResolvedValue({ data: { items: [failed], availability: ready } });
  vi.mocked(announcementsApi.preview).mockRejectedValueOnce(new ApiError(503, "Queue unavailable; retry preparation from history.", "ANNOUNCEMENT_QUEUE_UNAVAILABLE"));
  vi.mocked(announcementsApi.control).mockResolvedValueOnce({ announcement: { ...failed, status: "preparing" } });
  vi.mocked(announcementsApi.get).mockResolvedValue({ announcement: { ...failed, status: "preparing" } });
  fireEvent.change(screen.getByLabelText("Announcement title"), { target: { value: "Maintenance" } });
  fireEvent.change(screen.getByLabelText("Announcement message"), { target: { value: "Operational notice" } });
  fireEvent.change(screen.getByLabelText("Audience"), { target: { value: "all" } });
  fireEvent.click(screen.getByRole("button", { name: "Preview recipients and content" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Queue unavailable");
  fireEvent.click(await screen.findByRole("button", { name: "Retry preparation" }));
  const dialog = screen.getByRole("dialog");
  fireEvent.change(within(dialog).getByLabelText(/Reason/), { target: { value: "Queue recovered" } });
  fireEvent.click(within(dialog).getByRole("button", { name: "Retry preparation" }));
  await waitFor(() => expect(announcementsApi.control).toHaveBeenCalledWith(item.id, "prepare", "Queue recovered"));
  expect(announcementsApi.send).not.toHaveBeenCalled();
  expect(screen.queryByRole("button", { name: "Confirm announcement" })).not.toBeInTheDocument();
});
