import { apiClient } from "@/shared/services/client";
import type { BillingPlan, BillingPlanId, BillingPlanUpdate } from "./types";

export const billingPlansApi = {
  plans: async (signal?: AbortSignal) =>
    (await apiClient<{ plans: BillingPlan[] }>("/admin/billing/plans", { signal })).plans,
  updatePlan: async (plan: BillingPlanId, input: BillingPlanUpdate) =>
    (
      await apiClient<{ plan: BillingPlan }>(`/admin/billing/plans/${plan}`, {
        method: "PUT",
        body: JSON.stringify(input),
      })
    ).plan,
};
