import { dashboardReportingApi } from "./reporting/api";

/** Public feature API; endpoint implementations are grouped by concern. */
export const dashboardApi = {
  ...dashboardReportingApi,
};
