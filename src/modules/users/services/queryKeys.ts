export const usersQueryKeys = {
  listRoot: () => ["admin-users"] as const,
  list: (filters: object) => ["admin-users", filters] as const,
  records: (id: string, resource: string, page: number) =>
    ["admin-user-records", id, resource, page] as const,
  detailRoot: () => ["admin-user"] as const,
  detail: (id: string) => ["admin-user", id] as const,
  supportRoot: () => ["admin-user-support"] as const,
  support: (id: string) => ["admin-user-support", id] as const,
} as const;
