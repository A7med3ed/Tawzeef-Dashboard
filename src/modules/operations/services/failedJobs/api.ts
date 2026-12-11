import { apiClient } from "@/shared/services/client";
import type { FailedJob, FailedJobAction, FailedJobsData } from "./types";

export const operationsFailedJobsApi = {
  failedJobs: (signal?: AbortSignal) =>
    apiClient<FailedJobsData>("/admin/operations/failed-jobs", { signal }),
  actOnFailedJob: (id: string, action: FailedJobAction, reason: string) =>
    apiClient<{ job: FailedJob; action: FailedJobAction }>(
      "/admin/operations/failed-jobs/" + encodeURIComponent(id) + "/" + action,
      { method: "POST", body: JSON.stringify({ reason }) },
    ),
  clearResolvedFailedJobs: (reason: string) =>
    apiClient<{ deleted: number }>("/admin/operations/failed-jobs/clear-resolved", {
      method: "POST",
      body: JSON.stringify({ reason }),
    }),
};
