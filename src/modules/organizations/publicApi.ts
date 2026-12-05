import { organizationsApi } from "./services/organizationsApi";
export { organizationsQueryKeys } from "./services/queryKeys";

export const organizationsIntegrationApi = {
  supportContext: organizationsApi.support,
} as const;
