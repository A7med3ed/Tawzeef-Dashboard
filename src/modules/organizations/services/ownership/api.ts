import { apiClient, apiEnvelope } from "@/shared/services/client";
import type { OwnershipTransfer } from "@/shared/services/generated/types.gen";
import { listPageFromEnvelope } from "@/shared/services/pagination/listPage";
import {queryString} from "@/shared/utils/filters/queryString";
export const organizationsOwnershipApi = {
  transfers: async (page = 1, signal?: AbortSignal) => {
    const response = await apiEnvelope<{ items: OwnershipTransfer[] }>(
      `/admin/organizations/ownership-transfers${queryString({ page, per_page: 20 })}`,
      { signal },
    );
    return listPageFromEnvelope(response);
  },
  confirmTransfer: (id: number) =>
    apiClient<{ transfer: OwnershipTransfer }>(
      `/admin/organizations/ownership-transfers/${id}/confirm`,
      { method: "POST" },
    ),
};
