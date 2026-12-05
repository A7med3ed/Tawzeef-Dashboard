import { apiEnvelope } from "@/shared/services/client";
import type { ApplicationAvatarBatch } from "../records/types";
export const applicationsAvatarsApi = {
  avatars: async (applicationIds: string[], signal?: AbortSignal) => {
    const response = await apiEnvelope<ApplicationAvatarBatch>(
      "/admin/applications/avatars/batch",
      {
        method: "POST",
        body: JSON.stringify({ application_ids: applicationIds }),
        signal,
      },
    );
    return response.data;
  },
};
