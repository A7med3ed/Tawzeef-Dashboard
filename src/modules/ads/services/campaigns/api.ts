import { apiClient, apiEnvelope } from "@/shared/services/client";
import type {
  AdminSponsoredAd,
  SponsoredAdControl,
} from "@/shared/services/generated/types.gen";
import type { AdAction, AdFields } from "./types";
export const adsCampaignsApi = {
  list: (page: number, signal?: AbortSignal) =>
    apiEnvelope<{ items: AdminSponsoredAd[] }>("/admin/ads?page=" + page, {
      signal,
    }),
  save: (
    fields: AdFields,
    existing: AdminSponsoredAd | null,
    image: File | null,
    removeImage: boolean,
  ) => {
    const payload = new FormData();
    for (const [field, value] of Object.entries(fields))
      payload.set(field, value.trim());
    if (image) payload.set("image", image);
    if (removeImage) payload.set("remove_image", "1");
    if (existing) payload.set("revision", String(existing.revision));
    const path = existing
      ? "/admin/ads/" + encodeURIComponent(existing.id)
      : "/admin/ads";
    return apiClient<{ ad: AdminSponsoredAd }>(path, {
      method: "POST",
      body: payload,
    });
  },
  control: (ad: AdminSponsoredAd, action: AdAction, reason: string) =>
    apiClient<{ ad: AdminSponsoredAd }>(
      "/admin/ads/" + encodeURIComponent(ad.id) + "/status",
      {
        method: "POST",
        body: JSON.stringify({
          action,
          reason,
          revision: ad.revision,
        } satisfies SponsoredAdControl),
      },
    ),
};
