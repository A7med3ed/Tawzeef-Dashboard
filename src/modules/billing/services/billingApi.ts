import { billingRecordsApi } from "./records/api";
import { billingRetentionApi } from "./retention/api";

/** Public feature API; endpoint implementations are grouped by concern. */
export const billingApi = {
  ...billingRecordsApi,
  ...billingRetentionApi,
};

export type * from "./records/types";
