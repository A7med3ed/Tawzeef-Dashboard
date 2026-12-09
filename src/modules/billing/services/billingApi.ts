import { billingRecordsApi } from "./records/api";
import { billingPlansApi } from "./plans/api";
import { billingRetentionApi } from "./retention/api";

/** Public feature API; endpoint implementations are grouped by concern. */
export const billingApi = {
  ...billingRecordsApi,
  ...billingRetentionApi,
  ...billingPlansApi,
};

export type * from "./records/types";
export type * from "./plans/types";
