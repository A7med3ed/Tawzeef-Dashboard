import { apiClient } from "@/shared/services/client";
import type { AdminCourse } from "./types";
export const course = (path: string, method: string, body?: unknown) =>
  apiClient<{ course: AdminCourse }>(path, {
    method,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
