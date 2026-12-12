import { apiClient } from "@/shared/services/client";
import type { CourseVideoHost } from "../catalog/types";
export const coursesVideoHostsApi = {
  videoHosts: (signal?: AbortSignal) =>
    apiClient<{ items: CourseVideoHost[]; currency: string }>(
      "/admin/course-video-hosts",
      { signal },
    ),
  addVideoHost: (payload: Omit<CourseVideoHost, "id" | "lesson_count">) =>
    apiClient<{ host: CourseVideoHost }>("/admin/course-video-hosts", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateVideoHost: (
    id: number,
    payload: Pick<CourseVideoHost, "name" | "is_active"> &
      Partial<Pick<CourseVideoHost, "hostname" | "mode">>,
  ) =>
    apiClient<{ host: CourseVideoHost }>(`/admin/course-video-hosts/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  deleteVideoHost: (id: number) =>
    apiClient<{ message: string }>(`/admin/course-video-hosts/${id}`, {
      method: "DELETE",
    }),
};
