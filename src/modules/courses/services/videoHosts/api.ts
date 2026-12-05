import { apiClient } from "@/shared/services/client";
import type { CourseVideoHost } from "../catalog/types";
export const coursesVideoHostsApi = {
  videoHosts: (signal?: AbortSignal) =>
    apiClient<{ items: CourseVideoHost[]; currency: string }>(
      "/admin/course-video-hosts",
      { signal },
    ),
  addVideoHost: (payload: Omit<CourseVideoHost, "id">) =>
    apiClient<{ host: CourseVideoHost }>("/admin/course-video-hosts", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateVideoHost: (
    id: number,
    payload: Pick<CourseVideoHost, "name" | "is_active">,
  ) =>
    apiClient<{ host: CourseVideoHost }>(`/admin/course-video-hosts/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
};
