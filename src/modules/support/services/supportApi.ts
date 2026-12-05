import { supportAssigneesApi } from "./assignees/api";
import { supportAttachmentsApi } from "./attachments/api";
import { supportCasesApi } from "./cases/api";
import { supportHistoryApi } from "./history/api";
import { supportMessagesApi } from "./messages/api";
import { supportReportingApi } from "./reporting/api";

/** Public feature API; endpoint implementations are grouped by concern. */
export const supportApi = {
  ...supportCasesApi,
  ...supportAssigneesApi,
  ...supportHistoryApi,
  ...supportMessagesApi,
  ...supportAttachmentsApi,
  ...supportReportingApi,
};

export * from "./cases/constants";
export * from "./cases/mappers";
export type * from "./cases/types";
