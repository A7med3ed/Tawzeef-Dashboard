import { apiClient } from "@/shared/services/client";
import type { BillingReviewResource } from "../records/types";
export const billingRetentionApi = {
  reviewRetention: (
    resource: BillingReviewResource,
    id: number,
    reason: string,
  ) =>
    apiClient<{
      review: { reviewed_at: string; earliest_minimization_at: string };
    }>("/admin/billing/retention-reviews", {
      method: "POST",
      body: JSON.stringify({ resource, id, reason }),
    }),
};
