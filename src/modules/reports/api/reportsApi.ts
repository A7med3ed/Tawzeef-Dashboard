import type { AdminAdvancedReportResponse } from "@/shared/api/generated/types.gen";
import { apiClient } from "@/shared/api/client";
import { queryString } from "@/shared/lib/format";
export type AdvancedReport = AdminAdvancedReportResponse["data"]["report"];
export const reportSections = ["marketplace", "learning", "trust", "billing", "support"] as const;
export const reportPermissions = { marketplace: ["jobs.view", "applications.view"], learning: ["courses.view"], trust: ["organizations.view", "users.view"], billing: ["billing.view"], support: ["support.view"] };
export const reportsApi = { advanced: (section: AdvancedReport["section"], from: string, to: string, signal?: AbortSignal) => apiClient<{ report: AdvancedReport }>(`/admin/reports/advanced/${section}${queryString({ from, to })}`, { signal }) };
