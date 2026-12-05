import { operationsHealthApi } from "./health/api";

/** Public feature API; endpoint implementations are grouped by concern. */
export const operationsApi = {
  ...operationsHealthApi,
};

export * from "./health/mappers";
export type * from "./health/types";
