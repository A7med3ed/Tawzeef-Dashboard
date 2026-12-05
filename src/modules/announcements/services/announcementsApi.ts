import { announcementsCampaignsApi } from "./campaigns/api";

/** Public feature API; endpoint implementations are grouped by concern. */
export const announcementsApi = {
  ...announcementsCampaignsApi,
};

export type * from "./campaigns/types";
