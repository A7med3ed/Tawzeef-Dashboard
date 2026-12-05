import { auditLogsApi } from "./logs/api";

/** Public feature API; endpoint implementations are grouped by concern. */
export const auditApi = {
  ...auditLogsApi,
};

export type * from "./logs/types";
