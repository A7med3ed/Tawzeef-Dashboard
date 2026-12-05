export const dashboardQueryKeys = {
  root: () => ["dashboard"] as const,
  overview: (from: string, to: string) => ["dashboard", "overview", from, to] as const,
  trends: (from: string, to: string) => ["dashboard", "trends", from, to] as const,
  attention: () => ["dashboard", "attention"] as const,
} as const;
