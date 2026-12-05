import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { BillingRetentionReview } from "@/modules/billing/components/retention/BillingRetentionReview";
import { billingApi, type BillingKind, type BillingRecord } from "@/modules/billing/services/billingApi";

const access = vi.hoisted(() => ({ manage: true }));
vi.mock("@/modules/auth/context/sessionContext", () => ({ useAdminSession: () => ({ can: () => access.manage }) }));
vi.mock("@/modules/billing/services/billingApi", () => ({ billingApi: { reviewRetention: vi.fn() } }));
const clients: QueryClient[] = [];
const item: BillingRecord = { id: 17, provider: "local", status: "paid" };
function mount(record = item, kind: BillingKind = "invoices") {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } }); clients.push(client);
  render(<QueryClientProvider client={client}><BillingRetentionReview kind={kind} item={record} /></QueryClientProvider>);
  return client;
}
beforeEach(() => { access.manage = true; });
afterEach(() => { cleanup(); clients.forEach((c) => c.clear()); clients.length = 0; vi.resetAllMocks(); });
it("keeps the review write unavailable to read-only staff and protects active records", () => {
  access.manage = false; mount();
  expect(screen.getByText("Not reviewed")).toBeInTheDocument();
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
  cleanup(); access.manage = true; mount({ ...item, status: "active" }, "subscriptions");
  expect(screen.getByRole("button", { name: "Review details" })).toBeDisabled();
});
it("requires a reason and explicit confirmation before reviewing and refreshes billing", async () => {
  vi.mocked(billingApi.reviewRetention).mockResolvedValue({ review: { reviewed_at: "2026-10-16T00:00:00Z", earliest_minimization_at: "2027-01-14T00:00:00Z" } });
  const client = mount(); const refresh = vi.spyOn(client, "invalidateQueries");
  fireEvent.click(screen.getByRole("button", { name: "Review details" }));
  expect(screen.getByRole("dialog")).toHaveTextContent("Nothing is deleted now");
  const submit = screen.getByRole("button", { name: "Record review" });
  expect(submit).toBeDisabled(); expect(billingApi.reviewRetention).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: "  Reconciled without outstanding dispute  " } });
  fireEvent.click(submit);
  await waitFor(() => expect(billingApi.reviewRetention).toHaveBeenCalledExactlyOnceWith("invoice", 17, "Reconciled without outstanding dispute"));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(refresh).toHaveBeenCalledWith({ queryKey: ["admin-billing"] });
});
it("preserves the review reason and shows the server refusal", async () => {
  vi.mocked(billingApi.reviewRetention).mockRejectedValue(new Error("Evidence is still protected"));
  mount(); fireEvent.click(screen.getByRole("button", { name: "Review details" }));
  fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: "Reconciled facts" } });
  fireEvent.click(screen.getByRole("button", { name: "Record review" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Evidence is still protected");
  expect(screen.getByLabelText(/Reason/)).toHaveValue("Reconciled facts");
});
it("shows the retained review or minimization receipt without offering a duplicate review", () => {
  mount({ ...item, retention_reviewed_at: "2026-10-16T00:00:00Z" });
  expect(screen.getByText(/90-day minimum wait/)).toBeInTheDocument();
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
  cleanup(); mount({ ...item, payload_minimized_at: "2026-10-16T00:00:00Z" });
  expect(screen.getByText(/Extra details removed/)).toBeInTheDocument();
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});
