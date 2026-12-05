import { apiClient } from "@/shared/services/client";
import {queryString} from "@/shared/utils/filters/queryString";
import type { AdvancedReport } from "./types";
export const reportsAnalyticsApi = {
  advanced: (
    section: AdvancedReport["section"],
    from: string,
    to: string,
    signal?: AbortSignal,
  ) =>
    apiClient<{ report: AdvancedReport }>(
      `/admin/reports/advanced/${section}${queryString({ from, to })}`,
      { signal },
    ),
};
