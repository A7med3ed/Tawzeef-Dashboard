import { usersApi } from "./services/usersApi";
export { usersQueryKeys } from "./services/queryKeys";

export const usersIntegrationApi = {
  supportContext: usersApi.support,
} as const;
