import { placementHiresApi } from "./hires/api";
import { placementOfficesApi } from "./offices/api";

/** Public feature API; endpoint implementations are grouped by concern. */
export const placementsApi = {
  ...placementHiresApi,
  ...placementOfficesApi,
};

export type * from "./hires/types";
