import type {
  AdminAnnouncement,
  AnnouncementAvailability,
} from "@/shared/services/generated/types.gen";

export type { AdminAnnouncement, AnnouncementAvailability };

export type AnnouncementControl = "pause" | "resume" | "cancel" | "prepare";
