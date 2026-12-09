import type {
  AdminBillingPlan,
  AdminBillingPlanUpdate,
} from "@/shared/services/generated/types.gen";

export type BillingPlan = AdminBillingPlan;
export type BillingPlanUpdate = AdminBillingPlanUpdate;
export type BillingPlanId = BillingPlan["id"];
