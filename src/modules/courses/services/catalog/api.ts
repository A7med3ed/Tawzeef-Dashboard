import { apiClient, apiEnvelope } from "@/shared/services/client";
import { listPageFromEnvelope } from "@/shared/services/pagination/listPage";
import {queryString} from "@/shared/utils/filters/queryString";
import { course } from "./request";
import type { AdminCourse, CourseFilters, CourseMutation } from "./types";
export const coursesCatalogApi = {
  list: async (filters: CourseFilters, signal?: AbortSignal) => {
    const response = await apiEnvelope<{ items: AdminCourse[] }>(
      `/admin/courses${queryString({ ...filters, per_page: 20 })}`,
      { signal },
    );
    return listPageFromEnvelope(response);
  },
  detail: (id: string, signal?: AbortSignal) =>
    apiClient<{ course: AdminCourse }>(`/admin/courses/${id}`, { signal }),
  create: (payload: CourseMutation) =>
    course("/admin/courses", "POST", payload),
  update: (id: string, payload: CourseMutation) =>
    course(`/admin/courses/${id}`, "PUT", payload),
  publish: (id: string) => course(`/admin/courses/${id}/publish`, "POST"),
  archive: (id: string) => course(`/admin/courses/${id}/archive`, "POST"),
  remove: (id: string) =>
    apiClient<{ message: string }>(`/admin/courses/${id}`, {
      method: "DELETE",
    }),
  thumbnail: (id: string, file: File) => {
    const body = new FormData();
    body.append("file", file);
    return apiClient<{ course: AdminCourse }>(
      `/admin/courses/${id}/thumbnail`,
      { method: "POST", body },
    );
  },
  removeThumbnail: (id: string) =>
    course(`/admin/courses/${id}/thumbnail`, "DELETE"),
};
