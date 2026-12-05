import { usersAccessApi } from "./access/api";
import { usersDirectoryApi } from "./directory/api";
import { usersRecordsApi } from "./records/api";
import { usersSupportContextApi } from "./supportContext/api";

/** Public feature API; endpoint implementations are grouped by concern. */
export const usersApi = {
  ...usersDirectoryApi,
  ...usersSupportContextApi,
  ...usersRecordsApi,
  ...usersAccessApi,
};

export type * from "./directory/types";
