import { privacyDeletionRequestsApi } from "./deletionRequests/api";
import { privacyExportsApi } from "./exports/api";
import { privacyLegalHoldsApi } from "./legalHolds/api";
import { privacyQueuesApi } from "./queues/api";

/** Public feature API; endpoint implementations are grouped by concern. */
export const privacyApi = {
  ...privacyQueuesApi,
  ...privacyExportsApi,
  ...privacyDeletionRequestsApi,
  ...privacyLegalHoldsApi,
};

export type * from "./queues/types";
