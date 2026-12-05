import { apiClient, apiFile } from "@/shared/services/client";
import type { SupportAttachment } from "@/shared/services/generated/types.gen";
import { endpoint } from "../cases/paths";
export const supportAttachmentsApi = {
  attach: (id: string, file: File) => {
    const form = new FormData();
    form.append("file", file);
    return apiClient<{ attachment: SupportAttachment }>(
      `${endpoint(id)}/attachments`,
      { method: "POST", body: form },
    );
  },
  download: (id: string, attachmentId: string) =>
    apiFile(
      `${endpoint(id)}/attachments/${encodeURIComponent(attachmentId)}/download`,
    ),
};
