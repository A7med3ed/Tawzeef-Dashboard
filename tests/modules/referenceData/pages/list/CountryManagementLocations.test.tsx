import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ReferenceDataPage } from "@/modules/referenceData/pages/list/ReferenceDataPage";
import { referenceDataApi } from "@/modules/referenceData/services/referenceDataApi";
import { locationCatalogKey } from "@/shared/services/locations/locationCatalog";
vi.mock("@/modules/auth/context/sessionContext", () => ({ useAdminSession: () => ({ can: () => true }) }));
vi.mock("@/modules/referenceData/services/referenceDataApi", () => ({ referenceTypes: ["industries", "job-titles", "skills", "countries", "currencies", "salary-options"], referenceDataApi: { list: vi.fn(), create: vi.fn(), labels: vi.fn() } }));
beforeEach(() => {
  vi.mocked(referenceDataApi.list).mockResolvedValue({ items: [], pagination: { current_page: 1, per_page: 20, total: 0, last_page: 1 } });
  vi.mocked(referenceDataApi.create).mockResolvedValue({ item: {} } as never);
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });
function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const invalidate = vi.spyOn(client, "invalidateQueries");
  render(<QueryClientProvider client={client}><MemoryRouter initialEntries={["/admin/reference-data?type=countries"]}><ReferenceDataPage /></MemoryRouter></QueryClientProvider>);
  return invalidate;
}
async function create(code: string) {
  fireEvent.click(await screen.findByRole("button", { name: "Add item" }));
  fireEvent.change(screen.getByLabelText(/^English name/), { target: { value: "Example country" } });
  fireEvent.change(screen.getByLabelText(/^Arabic name/), { target: { value: "دولة تجريبية" } });
  fireEvent.change(screen.getByLabelText(/^ISO country code/), { target: { value: code } });
  fireEvent.click(screen.getByRole("button", { name: "Create item" }));
}
it("rejects codes that are not countries before sending an administration write", async () => {
  mount();
  await create("QQ");
  expect((await screen.findAllByText("Use a valid ISO 3166-1 country code.")).length).toBeGreaterThan(0);
  expect(referenceDataApi.create).not.toHaveBeenCalled();
});
it("accepts countries outside the Arab region", async () => {
  mount();
  await create("US");
  await waitFor(() => expect(referenceDataApi.create).toHaveBeenCalledWith("countries", expect.objectContaining({ code: "US" })));
});
it("invalidates the shared region snapshot after a successful country mutation", async () => {
  const invalidate = mount();
  await create("EG");
  await waitFor(() => expect(referenceDataApi.create).toHaveBeenCalledWith("countries", expect.objectContaining({ code: "EG" })));
  await waitFor(() => expect(invalidate).toHaveBeenCalledWith({ queryKey: locationCatalogKey }));
});
