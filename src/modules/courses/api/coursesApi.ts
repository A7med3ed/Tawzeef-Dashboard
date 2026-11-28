import { apiClient, apiEnvelope } from "@/shared/api/client";
import type { Pagination } from "@/shared/api/generated/types.gen";
import { queryString } from "@/shared/lib/format";

export type CourseCategory = { id: number; parent_id: number | null; name: string; slug: string; is_active: boolean; children: CourseCategory[] };
export type CourseLesson = { id: string; title: string; description: string | null; position: number; duration_seconds: number; status: string; video: { provider: string; video_id: string; embed_url: string; sdk_url: string | null; hostname?: string; mode?: "embed" | "mp4" }; normalized_video_url?: string; rights_basis: string; rights_reference: string | null };
export type CourseSection = { id: string; title: string; position: number; lessons: CourseLesson[] };
export type AdminCourse = { id: string; category: { id: number; name: string; slug: string }; category_id?: number; title: string; slug: string; description: string; status: string; total_duration_seconds: number; price_amount?: number; price_currency?: string; thumbnail_url: string | null; published_at: string | null; archived_at?: string | null; deleted_at?: string | null; sections: CourseSection[]; enrollment_summary?: { total: number; in_progress: number; completed: number; completion_rate: number; average_progress: number }; created_at: string | null; updated_at: string | null };
export type CourseFilters = { search?: string; category_id?: string; status?: string; page?: number };
export type CourseMutation = { category_id: number; title: string; description: string; price_amount?: number };
export type CourseVideoHost = { id: number; name: string; hostname: string; mode: "embed" | "mp4"; is_active: boolean };
export type LessonMutation = { title: string; description: string | null; video_url: string; duration_seconds: number; rights_basis: string; rights_reference: string | null };

const course = (path: string, method: string, body?: unknown) => apiClient<{ course: AdminCourse }>(path, { method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });

export const coursesApi = {
  videoHosts: (signal?: AbortSignal) => apiClient<{ items: CourseVideoHost[]; currency: string }>("/admin/course-video-hosts", { signal }),
  addVideoHost: (payload: Omit<CourseVideoHost, "id">) => apiClient<{ host: CourseVideoHost }>("/admin/course-video-hosts", { method: "POST", body: JSON.stringify(payload) }),
  updateVideoHost: (id: number, payload: Pick<CourseVideoHost, "name" | "is_active">) =>
    apiClient<{ host: CourseVideoHost }>(`/admin/course-video-hosts/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
  list: async (filters: CourseFilters, signal?: AbortSignal) => { const response = await apiEnvelope<{ items: AdminCourse[] }>(`/admin/courses${queryString({ ...filters, per_page: 20 })}`, { signal }); return { items: response.data.items, pagination: response.meta?.pagination as Pagination | undefined }; },
  detail: (id: string, signal?: AbortSignal) => apiClient<{ course: AdminCourse }>(`/admin/courses/${id}`, { signal }),
  create: (payload: CourseMutation) => course("/admin/courses", "POST", payload),
  update: (id: string, payload: CourseMutation) => course(`/admin/courses/${id}`, "PUT", payload),
  publish: (id: string) => course(`/admin/courses/${id}/publish`, "POST"),
  archive: (id: string) => course(`/admin/courses/${id}/archive`, "POST"),
  remove: (id: string) => apiClient<{ message: string }>(`/admin/courses/${id}`, { method: "DELETE" }),
  thumbnail: (id: string, file: File) => { const body = new FormData(); body.append("file", file); return apiClient<{ course: AdminCourse }>(`/admin/courses/${id}/thumbnail`, { method: "POST", body }); },
  removeThumbnail: (id: string) => course(`/admin/courses/${id}/thumbnail`, "DELETE"),
  addSection: (id: string, title: string) => course(`/admin/courses/${id}/sections`, "POST", { title }),
  updateSection: (id: string, section: string, title: string) => course(`/admin/courses/${id}/sections/${section}`, "PUT", { title }),
  removeSection: (id: string, section: string) => course(`/admin/courses/${id}/sections/${section}`, "DELETE"),
  reorderSections: (id: string, ids: string[]) => course(`/admin/courses/${id}/sections-order`, "PUT", { ids }),
  addLesson: (id: string, section: string, payload: LessonMutation) => course(`/admin/courses/${id}/sections/${section}/lessons`, "POST", payload),
  updateLesson: (id: string, section: string, lesson: string, payload: LessonMutation) => course(`/admin/courses/${id}/sections/${section}/lessons/${lesson}`, "PUT", payload),
  removeLesson: (id: string, section: string, lesson: string) => course(`/admin/courses/${id}/sections/${section}/lessons/${lesson}`, "DELETE"),
  lessonStatus: (id: string, section: string, lesson: string, action: "publish" | "archive") => course(`/admin/courses/${id}/sections/${section}/lessons/${lesson}/${action}`, "POST"),
  reorderLessons: (id: string, section: string, ids: string[]) => course(`/admin/courses/${id}/sections/${section}/lessons-order`, "PUT", { ids }),
  categories: (signal?: AbortSignal) => apiClient<{ items: CourseCategory[] }>("/admin/course-categories", { signal }),
  createCategory: (payload: { name: string; parent_id: number | null; is_active: boolean }) => apiClient<{ category: CourseCategory }>("/admin/course-categories", { method: "POST", body: JSON.stringify(payload) }),
  updateCategory: (id: number, payload: { name: string; parent_id: number | null; is_active: boolean }) => apiClient<{ category: CourseCategory }>(`/admin/course-categories/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
  categoryDependencies: (id: number) => apiClient<{ dependencies: { child_categories: number; courses: number; can_delete: boolean } }>(`/admin/course-categories/${id}/dependencies`),
  removeCategory: (id: number) => apiClient<{ message: string }>(`/admin/course-categories/${id}`, { method: "DELETE" }),
};
