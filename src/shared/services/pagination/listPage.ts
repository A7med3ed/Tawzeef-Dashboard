import type { ApiEnvelope } from "@/shared/services/client";

/** Keep the common paginated-list mapping identical across feature services. */
export function listPageFromEnvelope<Items extends readonly unknown[]>(
  response: ApiEnvelope<{ items: Items }>,
) {
  return { items: response.data.items, pagination: response.meta?.pagination };
}
