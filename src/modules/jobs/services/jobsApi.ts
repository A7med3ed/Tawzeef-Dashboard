import { jobsListingsApi } from "./listings/api";
import { jobsModerationApi } from "./moderation/api";

/** Public feature API; endpoint implementations are grouped by concern. */
export const jobsApi = {
  ...jobsListingsApi,
  ...jobsModerationApi,
};

export type * from "./listings/types";
