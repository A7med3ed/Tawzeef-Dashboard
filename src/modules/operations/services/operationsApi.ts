import { operationsHealthApi } from "./health/api";
import { operationsFailedJobsApi } from "./failedJobs/api";

/** Public feature API; endpoint implementations are grouped by concern. */
export const operationsApi = {
  ...operationsHealthApi,
  ...operationsFailedJobsApi,
};

export * from "./health/mappers";
export type * from "./health/types";
export type * from "./failedJobs/types";
