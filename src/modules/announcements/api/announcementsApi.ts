import type { AdminAnnouncement, AdminAnnouncementPreviewRequest, AnnouncementAvailability } from "@/shared/api/generated/types.gen";
import { apiClient, apiEnvelope } from "@/shared/api/client";
export type { AdminAnnouncement, AnnouncementAvailability };
export type AnnouncementControl = "pause" | "resume" | "cancel" | "prepare";
export const announcementsApi = {
  list: (page: number, signal?: AbortSignal) => apiEnvelope<{ items: AdminAnnouncement[]; availability?: AnnouncementAvailability }>(`/admin/announcements?page=${page}`, { signal }),
  preview: (input: AdminAnnouncementPreviewRequest) => apiClient<{ announcement: AdminAnnouncement }>("/admin/announcements/preview", { method: "POST", body: JSON.stringify(input) }),
  get: (id: string, signal?: AbortSignal) => apiClient<{ announcement: AdminAnnouncement }>(`/admin/announcements/${encodeURIComponent(id)}`, { signal }),
  control: (id: string, action: AnnouncementControl, reason: string) => apiClient<{ announcement: AdminAnnouncement }>(`/admin/announcements/${encodeURIComponent(id)}/control`, { method: "POST", body: JSON.stringify({ action, reason }) }),
  send: (id: string, reason: string, retry = false) => apiClient<{ announcement: AdminAnnouncement }>(`/admin/announcements/${encodeURIComponent(id)}/${retry ? "retry" : "send"}`, { method: "POST", body: JSON.stringify({ confirmed: true, reason }) }),
};
