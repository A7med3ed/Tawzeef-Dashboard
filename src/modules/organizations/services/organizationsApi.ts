import { organizationsDirectoryApi } from "./directory/api";
import { organizationsModerationApi } from "./moderation/api";
import { organizationsOwnershipApi } from "./ownership/api";
import { organizationsRecordsApi } from "./records/api";
import { organizationsSupportContextApi } from "./supportContext/api";

/** Public feature API; endpoint implementations are grouped by concern. */
export const organizationsApi = {
  ...organizationsDirectoryApi,
  ...organizationsSupportContextApi,
  ...organizationsRecordsApi,
  ...organizationsModerationApi,
  ...organizationsOwnershipApi,
};

export type * from "./directory/types";
