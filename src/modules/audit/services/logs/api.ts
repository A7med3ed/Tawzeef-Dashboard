import { apiClient, apiEnvelope } from "@/shared/services/client";
import type { AuditLog } from "@/shared/services/generated/types.gen";
import { listPageFromEnvelope } from "@/shared/services/pagination/listPage";
import {queryString} from "@/shared/utils/filters/queryString";
import type { AuditFilters } from "./types";
export const auditLogsApi = {
  list: async (filters: AuditFilters, signal?: AbortSignal) => {
    const response = await apiEnvelope<{ items: AuditLog[] }>(
      `/admin/audit-logs${queryString({ ...filters, per_page: 20 })}`,
      { signal },
    );
    return listPageFromEnvelope(response);
  },
  detail: (id: string, signal?: AbortSignal) =>
    apiClient<{ audit_log: AuditLog }>(
      `/admin/audit-logs/${encodeURIComponent(id)}`,
      { signal },
    ),
};
