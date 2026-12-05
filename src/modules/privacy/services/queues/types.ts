import type { AdminPrivacyOperation } from "@/shared/services/generated/types.gen";

export type PrivacyQueue = "deletion-requests" | "exports" | "legal-holds";

export type PrivacyRecord = AdminPrivacyOperation;

export type PrivacyFilters = {
  search?: string;
  status?: string;
  user_id?: string;
  page?: number;
};
