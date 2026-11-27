import { apiClient, apiEnvelope } from "@/shared/api/client";
import type { AdminPrivacyOperation, Pagination } from "@/shared/api/generated/types.gen";
import { queryString } from "@/shared/lib/format";

export type PrivacyQueue = "deletion-requests" | "exports" | "legal-holds";
export type PrivacyRecord = AdminPrivacyOperation;
export type PrivacyFilters = { search?: string; status?: string; user_id?: string; page?: number };

export const privacyApi = {
  list: async (queue: PrivacyQueue, filters: PrivacyFilters, signal?: AbortSignal) => { const response = await apiEnvelope<{ items: PrivacyRecord[] }>(`/admin/privacy/${queue}${queryString({ ...filters, ...(queue === "legal-holds" ? { active_only: 0 } : {}), per_page: 20 })}`, { signal }); return { items: response.data.items, pagination: response.meta?.pagination as Pagination | undefined }; },
  retryExport: (id: string) => apiClient<{ export: PrivacyRecord }>(`/admin/privacy/exports/${id}/retry`, { method: "POST" }),
  cancelDeletion: (id: string, reason: string) => apiClient<{ deletion_request: PrivacyRecord }>(`/admin/privacy/deletion-requests/${id}/cancel`, { method: "POST", body: JSON.stringify({ reason }) }),
  createHold: (payload: { user_id: number; reference: string; reason: string; review_at: string }) => apiClient<{ legal_hold: PrivacyRecord }>("/admin/privacy/legal-holds", { method: "POST", body: JSON.stringify(payload) }),
  releaseHold: (id: string, reason: string) => apiClient<{ legal_hold: PrivacyRecord }>(`/admin/privacy/legal-holds/${id}/release`, { method: "POST", body: JSON.stringify({ reason }) }),
  extendEvidence: (id: string, retain_until: string, reason: string) => apiClient<{ legal_hold: PrivacyRecord }>(`/admin/privacy/legal-holds/${id}/evidence-retention`, { method: "PATCH", body: JSON.stringify({ retain_until, reason }) }),
};
