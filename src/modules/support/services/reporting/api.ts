import { apiClient } from "@/shared/services/client";
import type { SupportReport } from "@/shared/services/generated/types.gen";
export const supportReportingApi = {
  report: (signal?: AbortSignal) =>
    apiClient<{ report: SupportReport }>("/admin/support-cases/report", {
      signal,
    }),
};
