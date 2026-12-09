import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { HiresPage } from "@/modules/placements/pages/list/HiresPage";
import { placementsApi, type PlacementAnalytics, type PlacementHire, type PlacementOffice } from "@/modules/placements/services/placementsApi";

const access = vi.hoisted(() => ({ manage: true }));
vi.mock("@/modules/auth/context/sessionContext", () => ({ useAdminSession: () => ({ can: (permission: string) => permission !== "placements.manage" || access.manage }) }));
vi.mock("@/modules/placements/services/placementsApi", () => ({
  placementsApi: { hires: vi.fn(), analytics: vi.fn(), offices: vi.fn(), dispatches: vi.fn(), send: vi.fn(), createOffice: vi.fn(), updateOffice: vi.fn(), deleteOffice: vi.fn() },
}));

const country = { code: "EG", name_en: "Egypt", name_ar: "مصر" };
const hire: PlacementHire = {
  application_id: "11111111-1111-4111-8111-111111111111", applied_at: "2026-11-01T00:00:00Z", hired_at: "2026-11-20T00:00:00Z",
  candidate: { name: "Mona Ali", email: "mona@example.com", phone: "+201001234567", gender: "female", age: 30, nationality: country, country, city: "Cairo" },
  job: { id: "22222222-2222-4222-8222-222222222222", title: "Nurse", city: "Riyadh", country: { code: "SA", name_en: "Saudi Arabia", name_ar: "السعودية" }, employment_type: "full_time", workplace_type: "on_site", salary_min: "1000", salary_max: "2000", currency: "SAR" },
  company: { id: 4, name: "Care Co", email: "hr@care.test", phone: null, city: "Riyadh", country: null },
  shared_count: 0, last_shared: null,
};
const office: PlacementOffice = { id: "33333333-3333-4333-8333-333333333333", name: "Nile Travel", email: "visa@nile.test", phone: null, notes: null, status: "active", created_at: null, updated_at: null };
const analytics: PlacementAnalytics = {
  range: { from: "2026-09-01", to: "2026-11-29" },
  totals: { hires_all_time: 3, hires_in_range: 2, shared_in_range: 1, not_shared_all_time: 1, emails_in_range: 1, average_days_to_hire: 12.5 },
  monthly: Array.from({ length: 12 }, (_, index) => ({ month: `2026-${String(index + 1).padStart(2, "0")}`, count: index === 10 ? 2 : 0 })),
  by_company: [{ key: "4", label_en: "Care Co", label_ar: "Care Co", count: 2 }], by_job_title: [], by_nationality: [{ key: "EG", label_en: "Egypt", label_ar: "مصر", count: 2 }],
  by_job_country: [], by_gender: [{ key: "female", label_en: "female", label_ar: "female", count: 2 }], by_office: [],
};
const pagination = { current_page: 1, per_page: 20, total: 1, last_page: 1 };
const clients: QueryClient[] = [];
function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } }); clients.push(client);
  render(<QueryClientProvider client={client}><MemoryRouter initialEntries={["/admin/hires"]}><HiresPage /></MemoryRouter></QueryClientProvider>);
}
beforeEach(() => {
  access.manage = true;
  vi.mocked(placementsApi.hires).mockResolvedValue({ items: [hire], pagination });
  vi.mocked(placementsApi.analytics).mockResolvedValue(analytics);
  vi.mocked(placementsApi.offices).mockResolvedValue([office]);
  vi.mocked(placementsApi.dispatches).mockResolvedValue({ items: [], pagination: { ...pagination, total: 0 } });
});
afterEach(() => { cleanup(); clients.forEach((c) => c.clear()); clients.length = 0; vi.resetAllMocks(); });

it("shows hire analytics, hired candidates and offices", async () => {
  mount();
  expect(await screen.findByText("Mona Ali")).toBeInTheDocument();
  expect(screen.getByText("Hires in range")).toBeInTheDocument();
  expect(screen.getByText("12.5")).toBeInTheDocument();
  expect(screen.getByText("Nile Travel")).toBeInTheDocument();
  expect(screen.getByText("Not shared")).toBeInTheDocument();
});

it("sends only the selected hires to the chosen office after confirmation", async () => {
  vi.mocked(placementsApi.send).mockResolvedValue({ id: "d1", application_count: 1, recipient_email: "visa@nile.test" });
  mount();
  const sendButton = await screen.findByRole("button", { name: /Send selected \(0\)/ });
  expect(sendButton).toBeDisabled();
  fireEvent.click(screen.getByRole("checkbox", { name: "Select Mona Ali" }));
  fireEvent.click(screen.getByRole("button", { name: /Send selected \(1\)/ }));
  const dialog = await screen.findByRole("dialog");
  expect(within(dialog).getByText(/No CV is attached/)).toBeInTheDocument();
  const submit = within(dialog).getByRole("button", { name: /Send email/ });
  expect(submit).toBeDisabled();
  fireEvent.change(within(dialog).getByLabelText(/Note to the office/), { target: { value: "Batch 1" } });
  fireEvent.click(within(dialog).getByRole("checkbox"));
  fireEvent.click(submit);
  await waitFor(() => expect(placementsApi.send).toHaveBeenCalledWith({ office_id: office.id, application_ids: [hire.application_id], note: "Batch 1", confirmed: true }));
  expect(await screen.findByText(/queued to visa@nile.test/)).toBeInTheDocument();
});

it("adds an office with a validated email", async () => {
  vi.mocked(placementsApi.createOffice).mockResolvedValue({ ...office, id: "44444444-4444-4444-8444-444444444444", name: "Gulf Contracts" });
  mount();
  fireEvent.click(await screen.findByRole("button", { name: /Add office/ }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.change(within(dialog).getByLabelText("Office name"), { target: { value: "Gulf Contracts" } });
  fireEvent.change(within(dialog).getByLabelText("Email"), { target: { value: "not-an-email" } });
  fireEvent.click(within(dialog).getByRole("button", { name: "Save office" }));
  expect(await within(dialog).findByText("Enter a valid email address.")).toBeInTheDocument();
  expect(placementsApi.createOffice).not.toHaveBeenCalled();
  fireEvent.change(within(dialog).getByLabelText("Email"), { target: { value: "ops@gulf.test" } });
  fireEvent.click(within(dialog).getByRole("button", { name: "Save office" }));
  await waitFor(() => expect(placementsApi.createOffice).toHaveBeenCalledWith({ name: "Gulf Contracts", email: "ops@gulf.test", phone: null, notes: null }));
});

it("is read-only without the placements.manage permission", async () => {
  access.manage = false;
  mount();
  expect(await screen.findByText("Mona Ali")).toBeInTheDocument();
  expect(screen.queryByRole("checkbox", { name: "Select Mona Ali" })).toBeNull();
  expect(screen.queryByRole("button", { name: /Add office/ })).toBeNull();
  expect(screen.queryByRole("button", { name: /Send selected/ })).toBeNull();
});
