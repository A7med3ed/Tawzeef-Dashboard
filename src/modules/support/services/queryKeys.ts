export const supportQueryKeys = {
  inboxRoot: () => ["admin-support"] as const,
  inbox: (filters: object) => ["admin-support", filters] as const,
  report: () => ["admin-support-report"] as const,
  caseRoot: () => ["admin-support-case"] as const,
  case: (id: string) => ["admin-support-case", id] as const,
  historyRoot: () => ["admin-support-history"] as const,
  history: (id: string, section: string, page: number) =>
    ["admin-support-history", id, section, page] as const,
  historySection: (id: string, section: string) =>
    ["admin-support-history", id, section] as const,
  assigneesRoot: () => ["support-assignees"] as const,
  assignees: (search: string, page: number) => ["support-assignees", search, page] as const,
} as const;
