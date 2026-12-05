import { apiEnvelope } from "@/shared/services/client";
import type { AdminRelatedRecord } from "@/shared/services/generated/types.gen";
import { listPageFromEnvelope } from "@/shared/services/pagination/listPage";
import {queryString} from "@/shared/utils/filters/queryString";
import type { OrganizationRelatedResource } from "../directory/types";
export const organizationsRecordsApi = {
  records: async (
    id: string,
    resource: OrganizationRelatedResource,
    page: number,
    search?: string,
    signal?: AbortSignal,
  ) => {
    const response = await apiEnvelope<{ items: AdminRelatedRecord[] }>(
      `/admin/organizations/${id}/records/${resource}${queryString({ page, per_page: 10, search })}`,
      { signal },
    );
    return listPageFromEnvelope(response);
  },
};
