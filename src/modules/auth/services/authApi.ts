import { authSessionApi } from "./session/api";

/** Public feature API; endpoint implementations are grouped by concern. */
export const authApi = {
  ...authSessionApi,
};

export type * from "./session/types";
