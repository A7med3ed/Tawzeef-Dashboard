import { apiEnvelope } from "@/shared/services/client";
import type { AdminRelatedRecord } from "@/shared/services/generated/types.gen";
import { listPageFromEnvelope } from "@/shared/services/pagination/listPage";
import {queryString} from "@/shared/utils/filters/queryString";
import type { UserRelatedResource } from "../directory/types";
export const usersRecordsApi = {
  records: async (
    id: string,
    resource: UserRelatedResource,
    page: number,
    signal?: AbortSignal,
  ) => {
    const response = await apiEnvelope<{ items: AdminRelatedRecord[] }>(
      `/admin/users/${id}/records/${resource}${queryString({ page, per_page: 10 })}`,
      { signal },
    );
    return listPageFromEnvelope(response);
  },
};
