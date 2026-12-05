export const privacyQueryKeys = {
  queueRoot: () => ["admin-privacy"] as const,
  queue: (queue: string, filters: object) => ["admin-privacy", queue, filters] as const,
} as const;
