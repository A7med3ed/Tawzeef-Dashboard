import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { Link, MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { supportApi, type SupportCase, type SupportReport } from "@/modules/support/services/supportApi";
import { SupportInboxPage } from "@/modules/support/pages/inbox/SupportInboxPage";
import { SupportCaseDetailPage } from "@/modules/support/pages/detail/SupportCaseDetailPage";

const access = vi.hoisted(() => ({ manage: true, assign: true, entities: true }));
vi.mock("@/modules/auth/context/sessionContext", () => ({ useAdminSession: () => ({ user: { id: 1 }, can: (permission: string) => permission === "support.manage" ? access.manage : permission === "support.assign" ? access.assign : access.entities || permission === "support.view" }) }));
vi.mock("@/modules/support/services/supportApi", async (original) => { const actual = await original<typeof import("@/modules/support/services/supportApi")>(); return { ...actual, supportApi: { list: vi.fn(), detail: vi.fn(), history: vi.fn(), report: vi.fn(), assignees: vi.fn(), update: vi.fn(), message: vi.fn(), attach: vi.fn(), download: vi.fn(), create: vi.fn() } }; });
const clients: QueryClient[] = [];
it("sends preservation controls with an audited reason without changing case workflow", async () => {
  mount(); await screen.findByLabelText(/Change reason/);
  fireEvent.change(screen.getByLabelText("Investigation / appeal preservation", { selector: "select" }), { target: { value: "yes" } });
  const year = new Date().getFullYear() + 3;
  const until = within(screen.getByRole("group", { name: /Extend preservation until/ }));
  for (const [name, value] of [["Year", String(year)], ["Month", "01"], ["Day", "01"], ["Hour", "10"], ["Minute", "00"]]) {
    fireEvent.change(until.getByRole("combobox", { name }), { target: { value } });
  }
  fireEvent.change(screen.getByLabelText(/Change reason/), { target: { value: "Preserve pending investigation evidence" } });
  fireEvent.click(screen.getByRole("button", { name: "Save workflow" }));
  await waitFor(() => expect(supportApi.update).toHaveBeenCalledWith("case-a", { retention_blocked: true, retention_until: new Date(`${year}-01-01T10:00`).toISOString(), reason: "Preserve pending investigation evidence" }));
});
const page = { current_page: 1, per_page: 20, total: 1, last_page: 1 };
const base: SupportCase = { public_id: "case-a", requester_id: 7, organization_id: 9, assignee_id: 2, subject: "Account request", type: "account", priority: "high", status: "open", created_at: "2026-10-01T12:00:00Z", first_response_due_at: "2026-10-01T20:00:00Z", resolution_due_at: "2026-10-04T12:00:00Z", requester: { id: 7, first_name: "Alex", last_name: "Brown", email: "alex@example.invalid" }, assignee: { id: 2, first_name: "Support", last_name: "Officer" }, organization: { id: 9, name: "Example organization" }, messages: [], attachments: [], events: [], messages_pagination: page, attachments_pagination: page, events_pagination: page, linked_type: "user", linked_id: "7", linked_context: { type: "user", record: { id: 7, first_name: "Alex", status: "active" } } };
const report: SupportReport = { total_cases: 4, total_open: 3, breached: 1, due_soon: 1, unassigned: 2, avg_first_response_hours: 1.5, avg_resolution_hours: 8, reopened_cases: 1, reopen_rate: 25, by_status: { open: 3, resolved: 1 }, by_priority: { urgent: 1, high: 2 } };
let current: SupportCase;
beforeEach(() => {
  access.manage = true; access.assign = true; access.entities = true; current = { ...base };
  vi.mocked(supportApi.list).mockResolvedValue({ items: [base], pagination: page });
  vi.mocked(supportApi.detail).mockImplementation(async (id) => ({ case: { ...current, public_id: id, subject: id === "case-b" ? "Other request" : current.subject } }));
  vi.mocked(supportApi.report).mockResolvedValue({ report });
  vi.mocked(supportApi.assignees).mockResolvedValue({ items: [{ id: 2, first_name: "Support", last_name: "Officer" }], pagination: page });
  vi.mocked(supportApi.update).mockImplementation(async (_, payload) => { current = { ...current, ...payload }; if (payload.linked_type !== undefined) current.linked_context = payload.linked_type && payload.linked_id ? { type: payload.linked_type, record: ["user", "organization"].includes(payload.linked_type) ? { id: Number(payload.linked_id) } : { public_id: payload.linked_id } } : null; return { case: current }; });
  vi.mocked(supportApi.message).mockResolvedValue({ case: base });
  vi.mocked(supportApi.create).mockResolvedValue({ case: { ...base, public_id: "case-created" } });
});
afterEach(() => { cleanup(); clients.forEach((client) => client.clear()); clients.length = 0; vi.resetAllMocks(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });
function Location() { const location = useLocation(); return <output data-testid="location">{location.pathname}{location.search}</output>; }
function mount(url = "/admin/support/case-a") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } }); clients.push(client);
  render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[url]}><Routes><Route path="/admin/support" element={<SupportInboxPage />} /><Route path="/admin/support/:supportId" element={<SupportCaseDetailPage />} /></Routes><Link to="/admin/support/case-b">Other case</Link><Location /></MemoryRouter></QueryClientProvider>);
  return client;
}

it("wires topic/requester/assignee/link filters, chips, and active saved queues", async () => {
  mount("/admin/support?requester_id=7&organization_id=9&type=billing&linked_type=invoice&linked_id=invoice-uuid&page=2");
  await screen.findByRole("table");
  expect(supportApi.list).toHaveBeenCalledWith(expect.objectContaining({ requester_id: "7", organization_id: "9", type: "billing", linked_id: "invoice-uuid", page: 2 }), expect.any(AbortSignal));
  expect(screen.getByRole("button", { name: "Remove Requester filter" })).toBeInTheDocument();
  expect(screen.getByLabelText("Topic", { selector: "select" })).toHaveValue("billing");
  fireEvent.click(screen.getByRole("button", { name: "Unassigned" }));
  await waitFor(() => expect(supportApi.list).toHaveBeenLastCalledWith(expect.objectContaining({ scope: "active", assignment: "unassigned", assignee_id: "", page: 1 }), expect.any(AbortSignal)));
  expect(screen.getByRole("button", { name: "Unassigned" })).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(screen.getByRole("button", { name: "Assigned to me" }));
  await waitFor(() => expect(supportApi.list).toHaveBeenLastCalledWith(expect.objectContaining({ scope: "active", assignee_id: "1", requester_id: "7" }), expect.any(AbortSignal)));
  fireEvent.click(screen.getByRole("button", { name: "Remove Requester filter" }));
  await waitFor(() => expect(supportApi.list).toHaveBeenLastCalledWith(expect.objectContaining({ requester_id: "", organization_id: "9" }), expect.any(AbortSignal)));
});

it("shows all priority/report metrics and a retryable report failure without hiding the inbox", async () => {
  vi.mocked(supportApi.report).mockRejectedValueOnce(new Error("Report unavailable"));
  mount("/admin/support");
  await screen.findByRole("table");
  expect(await screen.findByText("Report unavailable")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /Try again/ }));
  expect(await screen.findByText("Average first response")).toBeInTheDocument();
  expect(screen.getByText("Recorded reopen rate")).toBeInTheDocument();
  expect(screen.getByText("Low", { selector: "span" })).toBeInTheDocument();
  expect(screen.getByText("Urgent", { selector: "span" })).toBeInTheDocument();
});

it("separates public/internal drafts, applies safe templates, and refreshes reports after one reply", async () => {
  let finish!: (value: { case: SupportCase }) => void;
  vi.mocked(supportApi.message).mockImplementation(() => new Promise((resolve) => { finish = resolve; }));
  const client = mount(); const invalidate = vi.spyOn(client, "invalidateQueries");
  const publicInput = await screen.findByLabelText("Public reply message");
  fireEvent.change(publicInput, { target: { value: "Public draft" } });
  fireEvent.click(screen.getByRole("button", { name: "Internal note" }));
  expect(screen.getByLabelText("Internal note message")).toHaveValue("");
  fireEvent.change(screen.getByLabelText("Internal note message"), { target: { value: "Private investigation" } });
  fireEvent.click(screen.getByRole("button", { name: "Public reply" }));
  expect(screen.getByLabelText("Public reply message")).toHaveValue("Public draft");
  fireEvent.change(screen.getByLabelText("Reply template", { selector: "select" }), { target: { value: "details" } });
  await waitFor(() => expect(screen.getByLabelText("Public reply message")).toHaveDisplayValue(/Do not send passwords/));
  const send = screen.getByRole("button", { name: "Send reply" }); fireEvent.click(send); fireEvent.click(send);
  await waitFor(() => expect(supportApi.message).toHaveBeenCalledTimes(1));
  expect(supportApi.message).toHaveBeenCalledWith("case-a", expect.not.stringContaining("Private investigation"), "customer");
  await act(async () => finish({ case: base }));
  await waitFor(() => expect(invalidate).toHaveBeenCalledWith({ queryKey: ["admin-support-report"] }));
  fireEvent.click(screen.getByRole("button", { name: "Internal note" }));
  expect(screen.getByLabelText("Internal note message")).toHaveValue("Private investigation");
});

it("groups the collapsible status breakdown with all states and explicit zero counts", async () => {
  mount("/admin/support");
  const summary = await screen.findByText("Support status and priority breakdown");
  const disclosure = summary.closest("details")!;
  expect(disclosure).toHaveClass("support-breakdown");
  expect(disclosure).not.toHaveAttribute("open");
  fireEvent.click(summary);
  expect(disclosure).toHaveAttribute("open");
  const statuses = screen.getByRole("region", { name: "Case status" });
  expect(within(statuses).getByRole("group", { name: "Open cases" })).toHaveTextContent("3");
  expect(within(statuses).getByRole("group", { name: "Waiting On Internal cases" })).toHaveTextContent("0");
  expect(within(statuses).getByRole("group", { name: "Closed cases" })).toHaveTextContent("0");
  expect(within(statuses).getByText("Closed")).toHaveClass("status-pill--positive");
  expect(within(screen.getByRole("region", { name: "Active priority" })).getByRole("group", { name: "Low active cases" })).toHaveTextContent("0");
  fireEvent.click(summary);
  expect(disclosure).not.toHaveAttribute("open");
  expect(supportApi.update).not.toHaveBeenCalled();
});

it("previews status selection separately from saved status without applying it", async () => {
  mount(); await screen.findByLabelText("Public reply message");
  const currentStatus = within(screen.getByText("Current priority").closest(".support-workflow__current")! as HTMLElement).getByText("Current status").parentElement!;
  expect(within(currentStatus).getByText("Open")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Status", { selector: "select" }), { target: { value: "closed" } });
  const preview = screen.getByText(/Selected status/);
  expect(preview).toHaveAttribute("role", "status");
  expect(preview).toHaveClass("support-workflow__preview");
  expect(within(preview).getByText("Closed")).toHaveClass("status-pill--positive");
  expect(within(currentStatus).getByText("Open")).toBeInTheDocument();
  expect(supportApi.update).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Status", { selector: "select" }), { target: { value: "open" } });
  expect(screen.queryByText(/Selected status/)).not.toBeInTheDocument();
});

it("requires a reason and confirmation before closure and keeps closed public controls disabled", async () => {
  mount(); await screen.findByLabelText("Public reply message");
  fireEvent.change(screen.getByLabelText("Status", { selector: "select" }), { target: { value: "closed" } });
  fireEvent.click(screen.getByRole("button", { name: "Save workflow" }));
  expect(supportApi.update).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText(/Change reason/), { target: { value: "Resolved with requester" } });
  fireEvent.click(screen.getByRole("button", { name: "Save workflow" }));
  const dialog = await screen.findByRole("dialog", { name: "Close this support case?" });
  expect(supportApi.update).not.toHaveBeenCalled();
  const confirm = within(dialog).getByRole("button", { name: "Confirm closure" }); fireEvent.click(confirm); fireEvent.click(confirm);
  await waitFor(() => expect(supportApi.update).toHaveBeenCalledTimes(1));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(screen.getByRole("button", { name: "Send reply" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Internal note" }));
  expect(screen.getByLabelText("Internal note message")).toBeEnabled();
});

it("uses named eligible assignees and sends an explicit null to unassign", async () => {
  mount(); await screen.findByRole("button", { name: "Assignee: Support Officer" });
  fireEvent.click(screen.getByRole("button", { name: "Assignee: Support Officer" }));
  const dialog = screen.getByRole("dialog", { name: "Select support assignee" });
  fireEvent.click(await within(dialog).findByRole("option", { name: "Unassigned" }));
  fireEvent.change(screen.getByLabelText(/Change reason/), { target: { value: "Return to triage" } });
  fireEvent.click(screen.getByRole("button", { name: "Save workflow" }));
  await waitFor(() => expect(supportApi.update).toHaveBeenCalledWith("case-a", { assignee_id: null, reason: "Return to triage" }));
});

it("accepts a selected staff ID and does not require users.view for assignment", async () => {
  access.entities = false;
  vi.mocked(supportApi.assignees).mockResolvedValue({ items: [{ id: 3, first_name: "Kai", last_name: "Stone" }], pagination: page });
  mount(); fireEvent.click(await screen.findByRole("button", { name: "Assignee: Support Officer" }));
  expect(screen.queryByRole("link", { name: "View linked record" })).not.toBeInTheDocument();
  fireEvent.click(await screen.findByRole("option", { name: "Kai Stone" }));
  fireEvent.change(screen.getByLabelText(/Change reason/), { target: { value: "Move to support staff" } });
  fireEvent.click(screen.getByRole("button", { name: "Save workflow" }));
  await waitFor(() => expect(supportApi.update).toHaveBeenCalledWith("case-a", { assignee_id: 3, reason: "Move to support staff" }));
});

it("updates linked record references through the governed workflow", async () => {
  mount(); await screen.findByLabelText(/Change reason/);
  fireEvent.change(screen.getByLabelText("Linked type", { selector: "select" }), { target: { value: "job" } });
  fireEvent.change(screen.getByLabelText("Linked record ID"), { target: { value: "job-id" } });
  fireEvent.change(screen.getByLabelText(/Change reason/), { target: { value: "Related vacancy" } });
  fireEvent.click(screen.getByRole("button", { name: "Save workflow" }));
  await waitFor(() => expect(supportApi.update).toHaveBeenCalledWith("case-a", { linked_type: "job", linked_id: "job-id", reason: "Related vacancy" }));
  await waitFor(() => expect(screen.getByRole("link", { name: "View linked record" })).toHaveAttribute("href", "/admin/jobs/job-id"));
});

it("wires linked records and respects read-only/domain permissions", async () => {
  access.manage = false; access.entities = false;
  current = { ...base, linked_context: null };
  mount(); await screen.findByText("Linked record unavailable or access restricted.");
  expect(screen.queryByRole("button", { name: "Save workflow" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Send reply" })).not.toBeInTheDocument();
  expect(screen.queryByLabelText("Attachment file")).not.toBeInTheDocument();
  expect(screen.queryByRole("link", { name: /View requester/ })).not.toBeInTheDocument();
});

it("does not display a Support-prefixed mutation error as success or lose the reply draft", async () => {
  vi.mocked(supportApi.message).mockRejectedValueOnce(new Error("Support queue unavailable"));
  mount(); fireEvent.change(await screen.findByLabelText("Public reply message"), { target: { value: "Keep this draft" } });
  fireEvent.click(screen.getByRole("button", { name: "Send reply" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Support queue unavailable");
  expect(screen.getByLabelText("Public reply message")).toHaveValue("Keep this draft");
  expect(screen.queryByText("Support message saved and audited.")).not.toBeInTheDocument();
});

it("loads the requested history section without repeating the case detail", async () => {
  const pagination = { current_page: 1, per_page: 25, total: 30, last_page: 2 };
  vi.mocked(supportApi.detail).mockResolvedValue({ case: { ...base, messages_pagination: pagination } });
  vi.mocked(supportApi.history).mockResolvedValue({
    items: [{ public_id: "older-message", body: "An older customer reply", visibility: "customer", created_at: base.created_at }],
    pagination: { ...pagination, current_page: 2 },
  });
  mount();
  fireEvent.click(await screen.findByRole("button", { name: "Next page" }));
  expect(await screen.findByText("An older customer reply")).toBeInTheDocument();
  expect(supportApi.history).toHaveBeenCalledExactlyOnceWith("case-a", "messages", 2, expect.any(AbortSignal));
  expect(supportApi.detail).toHaveBeenCalledTimes(1);
});

it("resets case-specific drafts and history pages when navigating to a different case", async () => {
  mount(); fireEvent.change(await screen.findByLabelText("Public reply message"), { target: { value: "Only for case A" } });
  fireEvent.click(screen.getByRole("link", { name: "Other case" }));
  await screen.findAllByText("Other request");
  expect(screen.getByLabelText("Public reply message")).toHaveValue("");
  expect(supportApi.detail).toHaveBeenCalledWith("case-b", { message_page: 1, event_page: 1, attachment_page: 1 }, expect.any(AbortSignal));
});

it("opens an audited staff case with scoped defaults and navigates to the new case", async () => {
  mount("/admin/support?create=1&requester_id=7&organization_id=9&type=billing");
  const form = screen.getByRole("heading", { name: "Open a support case" }).closest("section")!;
  expect(within(form).getByLabelText(/Requester ID/)).toHaveValue(7);
  fireEvent.change(within(form).getByLabelText(/Subject/), { target: { value: "Billing review" } });
  fireEvent.change(within(form).getByLabelText(/Initial public message/), { target: { value: "We are reviewing your request" } });
  fireEvent.change(within(form).getByLabelText(/Creation reason/), { target: { value: "Authorized support" } });
  const create = within(form).getByRole("button", { name: "Create case and notify" }); fireEvent.click(create); fireEvent.click(create);
  await waitFor(() => expect(supportApi.create).toHaveBeenCalledTimes(1));
  expect(supportApi.create).toHaveBeenCalledWith({ requester_id: 7, organization_id: 9, type: "billing", subject: "Billing review", body: "We are reviewing your request", reason: "Authorized support" });
  await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("/admin/support/case-created"));
});
