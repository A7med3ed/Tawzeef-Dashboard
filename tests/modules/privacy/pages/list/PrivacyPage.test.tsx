import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { privacyApi, type PrivacyRecord } from "@/modules/privacy/services/privacyApi";
import { PrivacyPage } from "@/modules/privacy/pages/list/PrivacyPage";
import { PrivacyHistoryButton } from "@/modules/privacy/components/history/PrivacyHistoryButton";

const access = vi.hoisted(() => ({ manage: true, users: true }));
vi.mock("@/modules/auth/context/sessionContext", () => ({ useAdminSession: () => ({ can: (permission: string) => permission === "privacy.manage" ? access.manage : permission === "users.view" ? access.users : true }) }));
vi.mock("@/modules/privacy/services/privacyApi", () => ({ privacyApi: { list: vi.fn(), retryExport: vi.fn(), cancelDeletion: vi.fn(), createHold: vi.fn(), releaseHold: vi.fn(), extendEvidence: vi.fn() } }));
const clients: QueryClient[] = [];
const record: PrivacyRecord = { id: "operation-1", user_id: 7, user: { id: 7, first_name: "Alex", last_name: "Brown", email: "alex@example.invalid" }, status: "failed", can_retry: true, can_cancel: true, attempts: 2, failure_class: "ExampleFailure", failed_at: "2026-10-01T12:00:00Z", last_attempted_at: "2026-10-01T12:00:00Z", requested_at: "2026-09-01T12:00:00Z", execute_after: "2026-10-01T12:00:00Z", expires_at: "2026-10-01T12:00:00Z", completed_at: null, cancelled_at: null, reference: "CASE-7", reason: "Preserve disputed account records.", scope: "account", created_at: "2026-09-01T12:00:00Z", review_at: "2026-12-01T12:00:00Z", creator: { id: 1, first_name: "Privacy", last_name: "Officer", email: "officer@example.invalid" }, released_at: null };
beforeEach(() => {
  access.manage = true; access.users = true;
  vi.mocked(privacyApi.list).mockResolvedValue({ items: [record], pagination: { current_page: 1, per_page: 20, total: 1, last_page: 1 } });
});
afterEach(() => { cleanup(); clients.forEach((client) => client.clear()); clients.length = 0; vi.resetAllMocks(); });
function pickDateTime(group: HTMLElement, year: number, month: string, day: string, hour: string, minute: string) {
  for (const [name, value] of [["Year", String(year)], ["Month", month], ["Day", day], ["Hour", hour], ["Minute", minute]]) {
    fireEvent.change(within(group).getByRole("combobox", { name }), { target: { value } });
  }
}
function Location() {
  const location = useLocation();
  return <><output data-testid="location">{location.pathname}{location.search}</output><output data-testid="return-to">{(location.state as { returnTo?: string } | null)?.returnTo}</output></>;
}
function mount(search = "?view=exports") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } }); clients.push(client);
  render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[`/admin/privacy${search}`]}><PrivacyPage /><Location /></MemoryRouter></QueryClientProvider>);
  return client;
}

it("requires retry confirmation, blocks repeated requests, and refreshes related context", async () => {
  let finish!: (value: { export: PrivacyRecord }) => void;
  vi.mocked(privacyApi.retryExport).mockImplementation(() => new Promise((resolve) => { finish = resolve; }));
  const client = mount(); const invalidate = vi.spyOn(client, "invalidateQueries");
  fireEvent.click(await screen.findByRole("button", { name: "Retry" }));
  expect(privacyApi.retryExport).not.toHaveBeenCalled();
  const dialog = screen.getByRole("dialog", { name: "Retry this personal-data export?" });
  const submit = within(dialog).getByRole("button", { name: "Queue retry" });
  fireEvent.click(submit); fireEvent.click(submit);
  await waitFor(() => expect(privacyApi.retryExport).toHaveBeenCalledTimes(1));
  expect(screen.getByRole("button", { name: "Working…" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Retry" })).toBeDisabled();
  await act(async () => finish({ export: record }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ["admin-user-support"] });
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ["dashboard"] });
});

it("shows a retry error inside the confirmation and permits another confirmed attempt", async () => {
  vi.mocked(privacyApi.retryExport).mockRejectedValueOnce(new Error("Queue unavailable."));
  mount(); fireEvent.click(await screen.findByRole("button", { name: "Retry" }));
  fireEvent.click(screen.getByRole("button", { name: "Queue retry" }));
  const dialog = screen.getByRole("dialog");
  expect(await within(dialog).findByRole("alert")).toHaveTextContent("Queue unavailable.");
  expect(within(dialog).getByRole("button", { name: "Queue retry" })).toBeEnabled();
  vi.mocked(privacyApi.retryExport).mockResolvedValueOnce({ export: record });
  fireEvent.click(within(dialog).getByRole("button", { name: "Queue retry" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(privacyApi.retryExport).toHaveBeenCalledTimes(2);
});

it("preserves user and search filters across queues, resets status, and shows applied filters", async () => {
  mount("?view=exports&user_id=7&search=alex&status=failed&page=2");
  await screen.findByRole("button", { name: "Retry" });
  expect(privacyApi.list).toHaveBeenCalledWith("exports", { user_id: "7", search: "alex", status: "failed", page: 2 }, expect.any(AbortSignal));
  fireEvent.click(screen.getByRole("button", { name: /Legal holds/i }));
  await waitFor(() => expect(privacyApi.list).toHaveBeenCalledWith("legal-holds", { user_id: "7", search: "alex", status: "", page: 1 }, expect.any(AbortSignal)));
  expect(screen.getByTestId("location")).toHaveTextContent("user_id=7");
  expect(screen.getByRole("button", { name: "Remove User filter" })).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Status", { selector: "select" }), { target: { value: "released" } });
  fireEvent.click(screen.getByRole("button", { name: "Apply" }));
  await waitFor(() => expect(privacyApi.list).toHaveBeenLastCalledWith("legal-holds", { user_id: "7", search: "alex", status: "released", page: 1 }, expect.any(AbortSignal)));
  fireEvent.click(screen.getByRole("button", { name: "Remove User filter" }));
  await waitFor(() => expect(privacyApi.list).toHaveBeenLastCalledWith("legal-holds", { user_id: "", search: "alex", status: "released", page: 1 }, expect.any(AbortSignal)));
});

it("displays hold reason, account-wide scope and actor history without exposing mutation controls to viewers", async () => {
  access.manage = false; access.users = false;
  mount("?view=legal-holds");
  expect(await screen.findByText(record.reason!)).toBeInTheDocument();
  expect(screen.getByText("Scope: entire account")).toBeInTheDocument();
  fireEvent.click(screen.getByText("View history"));
  expect(screen.getByText("Privacy Officer")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Create hold" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Release" })).not.toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "View user" })).not.toBeInTheDocument();
});

it("uses server cancellation eligibility and renders failure and lifecycle context", async () => {
  vi.mocked(privacyApi.list).mockResolvedValue({ items: [{ ...record, can_cancel: false, active_legal_hold: true }], pagination: undefined });
  mount("?view=deletion-requests");
  await screen.findByText("Legal hold blocks deletion");
  expect(screen.queryByRole("button", { name: "Cancel request" })).not.toBeInTheDocument();
  fireEvent.click(screen.getByText("View history"));
  expect(screen.getByText("Processing attempts")).toBeInTheDocument();
  expect(screen.getByText("Last failure")).toBeInTheDocument();
  expect(within(screen.getByRole("dialog")).getByText(/The request could not be completed/)).toBeInTheDocument();
  expect(screen.queryByText("ExampleFailure")).not.toBeInTheDocument();
});

it("creates a scoped hold and requires a recorded reason before releasing it", async () => {
  vi.mocked(privacyApi.createHold).mockResolvedValue({ legal_hold: record });
  vi.mocked(privacyApi.releaseHold).mockResolvedValue({ legal_hold: record });
  mount("?view=legal-holds&user_id=7");
  fireEvent.click(await screen.findByRole("button", { name: "Create hold" }));
  const form = screen.getByRole("heading", { name: "Create legal hold" }).closest("section")!;
  expect(within(form).getByLabelText(/User ID/)).toHaveValue(7);
  fireEvent.change(within(form).getByLabelText(/Reference/), { target: { value: "NEW-CASE" } });
  pickDateTime(within(form).getByRole("group", { name: /Review date/ }), new Date().getFullYear() + 1, "03", "15", "10", "30");
  fireEvent.change(within(form).getByLabelText(/Reason/), { target: { value: "Preserve required records." } });
  fireEvent.click(within(form).getByRole("button", { name: "Create hold" }));
  await waitFor(() => expect(privacyApi.createHold).toHaveBeenCalledWith(expect.objectContaining({ user_id: 7, reference: "NEW-CASE", reason: "Preserve required records." })));
  fireEvent.click(screen.getByRole("button", { name: "Release" }));
  fireEvent.click(screen.getByRole("button", { name: "Release hold" }));
  expect(privacyApi.releaseHold).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: "Approved release basis." } });
  fireEvent.click(screen.getByRole("button", { name: "Release hold" }));
  await waitFor(() => expect(privacyApi.releaseHold).toHaveBeenCalledWith(record.id, "Approved release basis."));
});

it("requires a reason before cancelling a deletion request", async () => {
  vi.mocked(privacyApi.cancelDeletion).mockResolvedValue({ deletion_request: record });
  mount("?view=deletion-requests");
  fireEvent.click(await screen.findByRole("button", { name: "Cancel request" }));
  fireEvent.click(screen.getByRole("button", { name: "Cancel deletion" }));
  expect(privacyApi.cancelDeletion).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: "Requester withdrew deletion." } });
  fireEvent.click(screen.getByRole("button", { name: "Cancel deletion" }));
  await waitFor(() => expect(privacyApi.cancelDeletion).toHaveBeenCalledWith(record.id, "Requester withdrew deletion."));
});

it.each(["deletion-requests", "exports", "legal-holds"])("keeps %s rows compact and displays complete history in a modal", async (queue) => {
  const name = "LongAccountName".repeat(8);
  const email = `${"longaddress".repeat(12)}@example.invalid`;
  const reason = "Preserve records including an unbroken reference: " + "REFERENCE".repeat(60);
  vi.mocked(privacyApi.list).mockResolvedValue({ items: [{ ...record, user: { ...record.user!, first_name: name, email }, reason }], pagination: undefined });
  mount(`?view=${queue}`);
  const link = await screen.findByRole("link", { name: "View user" });
  const table = screen.getByRole("table");
  expect(table.closest("section")).toHaveClass("privacy-queue-table");
  expect(screen.getByText(`${name} Brown`).closest("td")).toHaveClass("privacy-queue-table__user");
  expect(link.closest("td")).toHaveClass("privacy-queue-table__actions");
  expect(link).toHaveAttribute("href", "/admin/users/7");
  expect(screen.getByText(email)).toBeInTheDocument();
  expect(within(table).getAllByRole("columnheader").map((header) => header.className)).toEqual([
    "privacy-queue-table__user", "privacy-queue-table__state", "privacy-queue-table__context",
    "privacy-queue-table__due", "privacy-queue-table__history", "privacy-queue-table__actions",
  ]);
  if (queue === "legal-holds") expect(screen.getByText(reason)).toBeInTheDocument();
  const trigger = screen.getByRole("button", { name: "View history" });
  expect(trigger).toHaveClass("application-open-link", "privacy-history-trigger");
  expect(link).toHaveClass("application-open-link");
  expect(trigger).not.toHaveClass("button");
  expect(trigger.querySelector("svg")).toHaveClass("lucide-history");
  expect(trigger.closest("td")).toHaveClass("privacy-queue-table__history");
  expect(within(link.closest("td")!).queryByRole("button", { name: "View history" })).not.toBeInTheDocument();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  trigger.focus();
  fireEvent.click(trigger);
  const dialog = screen.getByRole("dialog", { name: "Privacy operation history" });
  expect(dialog).toHaveAttribute("aria-modal", "true");
  expect(dialog.closest("table")).toBeNull();
  expect(within(table).getAllByRole("row")).toHaveLength(2);
  const history = within(dialog).getByRole("region", { name: "History details" });
  expect(history).toHaveAttribute("tabindex", "0");
  expect(history.querySelectorAll("dt")).toHaveLength(queue === "exports" ? 4 : queue === "legal-holds" ? 7 : 11);
  if (queue === "legal-holds") expect(within(dialog).getByText(reason)).toBeInTheDocument();
  history.focus();
  expect(history).toHaveFocus();
  fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(trigger).toHaveFocus();
  fireEvent.click(link);
  expect(screen.getByTestId("location")).toHaveTextContent("/admin/users/7");
  expect(screen.getByTestId("return-to")).toHaveTextContent(`/admin/privacy?view=${queue}`);
});

it("traps history focus, closes on Escape or backdrop, and restores page state", async () => {
  mount();
  const trigger = await screen.findByRole("button", { name: "View history" });
  document.body.style.overflow = "auto";
  trigger.focus(); fireEvent.click(trigger);
  const dialog = screen.getByRole("dialog");
  const closeIcon = within(dialog).getByRole("button", { name: "Close history" });
  const close = within(dialog).getByRole("button", { name: "Close" });
  expect(closeIcon).toHaveFocus();
  expect(document.body.style.overflow).toBe("hidden");
  fireEvent.keyDown(window, { key: "Tab", shiftKey: true });
  expect(close).toHaveFocus();
  fireEvent.keyDown(window, { key: "Tab" });
  expect(closeIcon).toHaveFocus();
  fireEvent.mouseDown(dialog);
  expect(dialog).toBeInTheDocument();
  fireEvent.keyDown(window, { key: "Escape" });
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(trigger).toHaveFocus();
  expect(document.body.style.overflow).toBe("auto");
  fireEvent.click(trigger);
  fireEvent.mouseDown(screen.getByRole("dialog").parentElement!);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(trigger).toHaveFocus();
  document.body.style.overflow = "";
});

it("cleans up history on queue navigation and shows only the selected row", async () => {
  vi.mocked(privacyApi.list).mockResolvedValue({ items: [record, { ...record, id: "operation-2", user_id: 9, user: null }], pagination: undefined });
  mount();
  const triggers = await screen.findAllByRole("button", { name: "View history" });
  expect(triggers).toHaveLength(2);
  fireEvent.click(triggers[1]!);
  expect(within(screen.getByRole("dialog")).getByText("Operation operation-2")).toBeInTheDocument();
  expect(within(screen.getByRole("dialog")).getByText("User #9")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Close history" }));
  fireEvent.click(triggers[0]!);
  // Programmatic navigation also unmounts the modal; real background controls are inert.
  fireEvent.click(screen.getByRole("button", { name: /Legal holds/i }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  await waitFor(() => expect(document.querySelector('[data-page-loading="true"]')).not.toBeInTheDocument());
  expect(document.body.style.overflow).toBe("");
});

it("renders outside the inert app root and restores pre-existing state on unmount", () => {
  const view = render(<div id="root"><PrivacyHistoryButton item={record} queue="exports" /></div>);
  const root = document.getElementById("root")!;
  const trigger = screen.getByRole("button", { name: "View history" });
  trigger.focus(); fireEvent.click(trigger);
  expect(root).toHaveAttribute("inert");
  expect(root.contains(screen.getByRole("dialog"))).toBe(false);
  fireEvent.click(screen.getByRole("button", { name: "Close history" }));
  expect(root).not.toHaveAttribute("inert");
  expect(trigger).toHaveFocus();
  root.setAttribute("inert", "");
  document.body.style.overflow = "auto";
  fireEvent.click(trigger);
  view.unmount();
  expect(root).toHaveAttribute("inert");
  expect(document.body.style.overflow).toBe("auto");
  document.body.style.overflow = "";
});

it("allows user navigation in Actions for read-only privacy viewers", async () => {
  access.manage = false;
  mount("?view=exports&user_id=7&status=failed&page=2");
  const link = await screen.findByRole("link", { name: "View user" });
  expect(link.closest("td")).toHaveClass("privacy-queue-table__actions");
  expect(screen.queryByRole("button", { name: "Retry" })).not.toBeInTheDocument();
  fireEvent.click(link);
  expect(screen.getByTestId("return-to")).toHaveTextContent("/admin/privacy?view=exports&user_id=7&status=failed&page=2");
});

it("keeps privacy actions when user navigation permission is unavailable", async () => {
  access.users = false;
  mount();
  const retry = await screen.findByRole("button", { name: "Retry" });
  expect(retry.closest("td")).toHaveClass("privacy-queue-table__actions");
  expect(screen.queryByRole("link", { name: "View user" })).not.toBeInTheDocument();
});

it("requires a later deadline and reason before extending only the selected released hold", async () => {
  const released = { ...record, released_at: "2026-10-01T12:00:00Z", evidence_retain_until: "2028-10-01T12:00:00Z" };
  vi.mocked(privacyApi.list).mockResolvedValue({ items: [released], pagination: undefined });
  vi.mocked(privacyApi.extendEvidence).mockRejectedValueOnce(new Error("Extension unavailable."));
  mount("?view=legal-holds");
  fireEvent.click(await screen.findByRole("button", { name: "Extend retention" }));
  expect(privacyApi.extendEvidence).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Save evidence extension" }));
  expect(await screen.findByText("Retention date is required.")).toBeInTheDocument();
  const year = new Date().getFullYear() + 5;
  pickDateTime(screen.getByRole("group", { name: /Retain evidence until/ }), year, "10", "01", "12", "00");
  fireEvent.change(screen.getByLabelText(/Extension reason/), { target: { value: "  Preserve dispute proof.  " } });
  fireEvent.click(screen.getByRole("button", { name: "Save evidence extension" }));
  await waitFor(() => expect(privacyApi.extendEvidence).toHaveBeenCalledWith(record.id, new Date(`${year}-10-01T12:00`).toISOString(), "Preserve dispute proof."));
  expect(await screen.findByRole("alert")).toHaveTextContent("Extension unavailable.");
  expect(screen.getByLabelText(/Extension reason/)).toHaveValue("  Preserve dispute proof.  ");
  fireEvent.click(screen.getByRole("button", { name: "Cancel extension" }));
  expect(screen.queryByRole("button", { name: "Save evidence extension" })).not.toBeInTheDocument();
  expect(privacyApi.extendEvidence).toHaveBeenCalledTimes(1);
});

it("does not show extension controls to read-only viewers", async () => {
  access.manage = false;
  vi.mocked(privacyApi.list).mockResolvedValue({ items: [{ ...record, released_at: "2026-10-01T12:00:00Z" }], pagination: undefined });
  mount("?view=legal-holds");
  await screen.findByText(record.reason!);
  expect(screen.queryByRole("button", { name: "Extend retention" })).not.toBeInTheDocument();
});
