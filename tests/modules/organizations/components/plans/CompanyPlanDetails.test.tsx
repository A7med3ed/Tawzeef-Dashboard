import type { ComponentProps } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { CompanyPlanDetails } from "@/modules/organizations/components/plans/CompanyPlanDetails";
import { SubscriptionAccessDetails } from "@/modules/billing/components/subscriptions/SubscriptionAccessContext";
import type { BillingRecord } from "@/modules/billing/services/billingApi";

afterEach(cleanup);
const free: ComponentProps<typeof CompanyPlanDetails>["subscription"] = {
  plan: "starter", name: "Starter", monthly_price: 0, status: "active", provider: "free", entitlements_active: true,
  started_at: null, current_period_start: null, current_period_end: null, cancel_at_period_end: false, canceled_at: null,
  limits: { active_vacancies: 5, team_members: 2, applications_per_vacancy: 50, support: "basic", team_roles: false },
};
it("shows free access with no expiry and Recruiter-only team roles", () => {
  render(<CompanyPlanDetails subscription={free} />);
  expect(screen.getByText("Free")).toBeInTheDocument();
  expect(screen.getByText(/No expiry/)).toBeInTheDocument();
  expect(screen.getByText("Recruiter only")).toBeInTheDocument();
  expect(screen.getByText("Team seats (owner excluded)")).toBeInTheDocument();
});
it("shows active Business price in dollars and the paid access cutoff", () => {
  render(<CompanyPlanDetails subscription={{...free, plan:"business",name:"Business",monthly_price:199, provider:"local",
    current_period_end:"2026-12-19T12:00:00Z", limits:{...free.limits,team_roles:true,support:"priority"}}} />);
  expect(screen.getByText("$199.00")).toBeInTheDocument();
  expect(screen.getByText("Business roles available")).toBeInTheDocument();
  expect(screen.queryByText(/No expiry/)).not.toBeInTheDocument();
});
it("keeps historical provider subscription state separate from free effective access", () => {
  const record = {effective_plan:"starter",effective_plan_name:"Starter",paid_access_active:false,
    paid_access_ends_at:"2026-10-31T12:00:00Z",support_level:"basic"} as BillingRecord;
  render(<SubscriptionAccessDetails record={record} />);
  expect(screen.getByText("Starter")).toBeInTheDocument();
  expect(screen.getByText(/Free Starter fallback/)).toBeInTheDocument();
  expect(screen.getByText("Starter never expires")).toBeInTheDocument();
});
