export const organizationsQueryKeys = {
  list: (filters: object) => ["admin-organizations", filters] as const,
  detailRoot: () => ["admin-organization"] as const,
  detail: (id: string) => ["admin-organization", id] as const,
  supportRoot: () => ["admin-organization-support"] as const,
  support: (id: string) => ["admin-organization-support", id] as const,
  recordsRoot: () => ["admin-organization-records"] as const,
  records: (id: string, resource: string, page: number, search: string) =>
    ["admin-organization-records", id, resource, page, search] as const,
  transfers: () => ["ownership-transfers"] as const,
  transferList: (page: number) => ["ownership-transfers", { page }] as const,
} as const;
