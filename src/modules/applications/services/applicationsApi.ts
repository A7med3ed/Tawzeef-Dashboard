import { applicationsAvatarsApi } from "./avatars/api";
import { applicationsRecordsApi } from "./records/api";

/** Public feature API; endpoint implementations are grouped by concern. */
export const applicationsApi = {
  ...applicationsRecordsApi,
  ...applicationsAvatarsApi,
};

export * from "./avatars/mappers";
export type * from "./records/types";
