export const announcementQueryKeys = {
  historyRoot: () => ["admin-announcements"] as const,
  history: (page: number) => ["admin-announcements", page] as const,
  preparation: (id: string | undefined) => ["announcement-preparation", id] as const,
} as const;
