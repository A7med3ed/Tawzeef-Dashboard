import { workspaceExportsApi } from "./workspace/exports/api";
import { workspaceViewsApi } from "./workspace/views/api";

/** Public feature API; endpoint implementations are grouped by concern. */
export const workspaceApi = {
  ...workspaceViewsApi,
  ...workspaceExportsApi,
};

export type * from "./workspace/types";
