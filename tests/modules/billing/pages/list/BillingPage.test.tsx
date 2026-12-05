import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { BillingPage } from "@/modules/billing/pages/list/BillingPage";
import { billingApi } from "@/modules/billing/services/billingApi";
vi.mock("@/modules/billing/services/billingApi", () => ({ billingApi: { list: vi.fn() } }));
afterEach(() => { cleanup(); vi.resetAllMocks(); });
it("keeps company scope when opening invoices, switching collections, and removing the filter", async () => {
  vi.mocked(billingApi.list).mockResolvedValue({ items: [], pagination: undefined });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><MemoryRouter initialEntries={["/admin/billing?view=invoices&organization_id=9"]}><BillingPage /></MemoryRouter></QueryClientProvider>);
  await waitFor(() => expect(billingApi.list).toHaveBeenCalledWith("invoices", expect.objectContaining({ organization_id: "9" }), expect.any(AbortSignal)));
  fireEvent.click(screen.getByRole("button", { name: "Payments" }));
  await waitFor(() => expect(billingApi.list).toHaveBeenCalledWith("payments", expect.objectContaining({ organization_id: "9", page: 1 }), expect.any(AbortSignal)));
  fireEvent.click(screen.getByRole("button", { name: "Remove Organization filter" }));
  await waitFor(() => expect(billingApi.list).toHaveBeenCalledWith("payments", expect.objectContaining({ organization_id: "" }), expect.any(AbortSignal)));
  client.clear();
});
