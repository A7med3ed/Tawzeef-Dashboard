import { apiClient } from "@/shared/services/client";
import type { PrivacyRecord } from "../queues/types";
export const privacyLegalHoldsApi = {
  createHold: (payload: {
    user_id: number;
    reference: string;
    reason: string;
    review_at: string;
  }) =>
    apiClient<{ legal_hold: PrivacyRecord }>("/admin/privacy/legal-holds", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  releaseHold: (id: string, reason: string) =>
    apiClient<{ legal_hold: PrivacyRecord }>(
      `/admin/privacy/legal-holds/${id}/release`,
      { method: "POST", body: JSON.stringify({ reason }) },
    ),
  extendEvidence: (id: string, retain_until: string, reason: string) =>
    apiClient<{ legal_hold: PrivacyRecord }>(
      `/admin/privacy/legal-holds/${id}/evidence-retention`,
      { method: "PATCH", body: JSON.stringify({ retain_until, reason }) },
    ),
};
