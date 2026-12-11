import type { AdminFailedJob, AdminFailedJobsResponse } from "@/shared/services/generated/types.gen";
export type FailedJob = AdminFailedJob;
export type FailedJobsData = AdminFailedJobsResponse["data"];
export type FailedJobAction = "retry" | "delete";
