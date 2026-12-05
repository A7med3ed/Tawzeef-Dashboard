import { course } from "../catalog/request";
import type { LessonMutation } from "../catalog/types";
export const coursesCurriculumApi = {
  addSection: (id: string, title: string) =>
    course(`/admin/courses/${id}/sections`, "POST", { title }),
  updateSection: (id: string, section: string, title: string) =>
    course(`/admin/courses/${id}/sections/${section}`, "PUT", { title }),
  removeSection: (id: string, section: string) =>
    course(`/admin/courses/${id}/sections/${section}`, "DELETE"),
  reorderSections: (id: string, ids: string[]) =>
    course(`/admin/courses/${id}/sections-order`, "PUT", { ids }),
  addLesson: (id: string, section: string, payload: LessonMutation) =>
    course(`/admin/courses/${id}/sections/${section}/lessons`, "POST", payload),
  updateLesson: (
    id: string,
    section: string,
    lesson: string,
    payload: LessonMutation,
  ) =>
    course(
      `/admin/courses/${id}/sections/${section}/lessons/${lesson}`,
      "PUT",
      payload,
    ),
  removeLesson: (id: string, section: string, lesson: string) =>
    course(
      `/admin/courses/${id}/sections/${section}/lessons/${lesson}`,
      "DELETE",
    ),
  lessonStatus: (
    id: string,
    section: string,
    lesson: string,
    action: "publish" | "archive",
  ) =>
    course(
      `/admin/courses/${id}/sections/${section}/lessons/${lesson}/${action}`,
      "POST",
    ),
  reorderLessons: (id: string, section: string, ids: string[]) =>
    course(`/admin/courses/${id}/sections/${section}/lessons-order`, "PUT", {
      ids,
    }),
};
