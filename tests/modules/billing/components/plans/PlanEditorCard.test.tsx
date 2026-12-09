import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PlanEditorCard } from "@/modules/billing/components/plans/PlanEditorCard";
import { billingApi, type BillingPlan } from "@/modules/billing/services/billingApi";

const access = vi.hoisted(() => ({ manage: true }));
vi.mock("@/modules/auth/context/sessionContext", () => ({ useAdminSession: () => ({ can: () => access.manage }) }));
vi.mock("@/modules/billing/services/billingApi", () => ({ billingApi: { updatePlan: vi.fn() } }));

const professional: BillingPlan = {
  id: "professional", name: "Professional", description: "For growing teams", name_ar: "الاحترافية", description_ar: "للفرق النامية", monthly_price: 99, recommended: true, enabled: true,
  active_vacancies: 12, team_members: 10, applications_per_vacancy: null, vacancy_duration_days: null, support: "priority",
  team_roles: false, cv_ranking: true, cv_explanations: false, free: false, customized: false, paid_subscribers: 3,
  price_rows: [{ provider: "local", currency: "egp", unit_amount: 9900, provider_price_id: null }],
};
const starter: BillingPlan = { ...professional, id: "starter", name: "Starter", monthly_price: 0, recommended: false, free: true, cv_ranking: false, price_rows: [] };
const clients: QueryClient[] = [];
function mount(plan: BillingPlan) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } }); clients.push(client);
  render(<QueryClientProvider client={client}><PlanEditorCard plan={plan} /></QueryClientProvider>);
  return client;
}
beforeEach(() => { access.manage = true; });
afterEach(() => { cleanup(); clients.forEach((c) => c.clear()); clients.length = 0; vi.resetAllMocks(); });

it("saves edited price, limits and AI features as the whole plan payload", async () => {
  vi.mocked(billingApi.updatePlan).mockResolvedValue({ ...professional, monthly_price: 129, cv_explanations: true });
  const client = mount(professional); const refresh = vi.spyOn(client, "invalidateQueries");
  expect(screen.getByRole("button", { name: "Save plan" })).toBeDisabled();
  fireEvent.change(screen.getByLabelText(/Price per 30 days/), { target: { value: "129" } });
  fireEvent.click(screen.getByLabelText(/^AI ranking explanations/));
  fireEvent.click(screen.getByRole("button", { name: "Save plan" }));
  await waitFor(() => expect(billingApi.updatePlan).toHaveBeenCalledTimes(1));
  expect(billingApi.updatePlan).toHaveBeenCalledWith("professional", expect.objectContaining({
    name_ar: "الاحترافية", description_ar: "للفرق النامية", monthly_price: 129, cv_ranking: true, cv_explanations: true, applications_per_vacancy: null, vacancy_duration_days: null, support: "priority", active_vacancies: 12,
  }));
  await waitFor(() => expect(refresh).toHaveBeenCalledWith({ queryKey: ["admin-billing-plans"] }));
});

it("refuses an invalid paid price and keeps AI explanations tied to AI ranking", async () => {
  mount(professional);
  fireEvent.change(screen.getByLabelText(/Price per 30 days/), { target: { value: "0" } });
  fireEvent.click(screen.getByRole("button", { name: "Save plan" }));
  expect(await screen.findByText("Price must be at least 1.")).toBeInTheDocument();
  expect(billingApi.updatePlan).not.toHaveBeenCalled();
  fireEvent.click(screen.getByLabelText(/^AI CV ranking/));
  expect(screen.getByLabelText(/^AI ranking explanations/)).toBeDisabled();
});

it("keeps the free plan free, available and without team roles", () => {
  mount(starter);
  expect(screen.getByLabelText(/Price per 30 days/)).toBeDisabled();
  expect(screen.getByLabelText(/Team roles/)).toBeDisabled();
  expect(screen.getByLabelText(/Available for purchase/)).toBeDisabled();
});

it("shows the server refusal and is read-only without billing manage permission", async () => {
  vi.mocked(billingApi.updatePlan).mockRejectedValue(new Error("Only one plan can be recommended"));
  mount(professional);
  fireEvent.change(screen.getByLabelText(/^Name$/), { target: { value: "Pro" } });
  fireEvent.click(screen.getByRole("button", { name: "Save plan" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Only one plan can be recommended");
  cleanup(); access.manage = false; mount(professional);
  expect(screen.queryByRole("button", { name: "Save plan" })).not.toBeInTheDocument();
  expect(screen.getByLabelText(/Price per 30 days/)).toBeDisabled();
});
