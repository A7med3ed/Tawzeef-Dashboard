import { apiClient } from "@/shared/services/client";
import type { CourseCategory } from "../catalog/types";
export const coursesCategoriesApi = {
  categories: (signal?: AbortSignal) =>
    apiClient<{ items: CourseCategory[] }>("/admin/course-categories", {
      signal,
    }),
  createCategory: (payload: {
    name: string;
    parent_id: number | null;
    is_active: boolean;
  }) =>
    apiClient<{ category: CourseCategory }>("/admin/course-categories", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateCategory: (
    id: number,
    payload: { name: string; parent_id: number | null; is_active: boolean },
  ) =>
    apiClient<{ category: CourseCategory }>(`/admin/course-categories/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  categoryDependencies: (id: number) =>
    apiClient<{
      dependencies: {
        child_categories: number;
        courses: number;
        can_delete: boolean;
      };
    }>(`/admin/course-categories/${id}/dependencies`),
  removeCategory: (id: number) =>
    apiClient<{ message: string }>(`/admin/course-categories/${id}`, {
      method: "DELETE",
    }),
};
