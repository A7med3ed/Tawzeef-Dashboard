import type { AuditLog, Pagination } from "@/shared/api/generated/types.gen";
import { apiClient, apiEnvelope } from "@/shared/api/client";
import { queryString } from "@/shared/lib/format";

export type AuditFilters = {
  action?: string;
  actor_id?: string;
  subject_type?: string;
  subject_id?: string;
  request_id?: string;
  date_from?: string;
  date_to?: string;
  sort?: "created_at" | "action";
  direction?: "asc" | "desc";
  page?: number;
};

export const auditApi = {
  list: async (filters: AuditFilters, signal?: AbortSignal) => {
    const response = await apiEnvelope<{ items: AuditLog[] }>(`/admin/audit-logs${queryString({ ...filters, per_page: 20 })}`, { signal });
    return { items: response.data.items, pagination: response.meta?.pagination as Pagination | undefined };
  },
  detail: (id: string, signal?: AbortSignal) => apiClient<{ audit_log: AuditLog }>(`/admin/audit-logs/${encodeURIComponent(id)}`, { signal }),
};
