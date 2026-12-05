import { adsCampaignsApi } from "./campaigns/api";

/** Public feature API; endpoint implementations are grouped by concern. */
export const adsApi = {
  ...adsCampaignsApi,
};

export * from "./campaigns/constants";
export * from "./campaigns/mappers";
export type * from "./campaigns/types";
