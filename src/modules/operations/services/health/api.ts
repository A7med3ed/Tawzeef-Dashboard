import { apiClient } from "@/shared/services/client";
import type { OperationsData } from "./types";
export const operationsHealthApi = {
  snapshot: (signal?: AbortSignal) =>
    apiClient<OperationsData>("/admin/operations/health", { signal }),
};
