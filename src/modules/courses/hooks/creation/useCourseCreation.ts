import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { coursesApi, type AdminCourse } from "@/modules/courses/services/coursesApi";
import type { DraftSection } from "@/modules/courses/utils/curriculum/draftCurriculum";
import { lessonPayload } from "@/modules/courses/utils/curriculum/lessonDraft";
import { coursePriceAmount } from "@/modules/courses/validation/courseSchemas";
import { tr } from "@/i18n";

export type CourseDetailsDraft = { category_id: string; title: string; description: string; price: string; currency: string };
export type CourseCreationInput = { details: CourseDetailsDraft; thumbnail: File | null; sections: DraftSection[]; publish: boolean };
type Saved = { courseId?: string; thumbnailDone?: boolean; sectionIds: Record<string, string>; lessonIds: Record<string, string | null>; published: Record<string, true>; coursePublished?: boolean };

class MissingIdentifier extends Error {}

/**
 * Saves a new course step by step. Every acknowledged write is remembered, so a retry
 * continues where it stopped and never creates the course, a section or a lesson twice.
 */
export function useCourseCreation(canBuildContent: boolean) {
  const navigate = useNavigate();
  const client = useQueryClient();
  const saved = useRef<Saved>({ sectionIds: {}, lessonIds: {}, published: {} });
  const [savedCourseId, setSavedCourseId] = useState<string | null>(null);
  const [requiresEditor, setRequiresEditor] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0, label: "" });

  const mutation = useMutation({
    mutationFn: async ({ details, thumbnail, sections, publish }: CourseCreationInput) => {
      const state = saved.current;
      const lessons = sections.flatMap((section) => section.lessons);
      const total = 1 + (canBuildContent ? (thumbnail ? 1 : 0) + sections.length + lessons.length + (publish ? lessons.length + 1 : 0) : 0);
      let done = 0;
      const step = (label: string) => setProgress({ done, total, label });
      const finish = () => { done += 1; setProgress((current) => ({ ...current, done })); };

      step(tr("courses:courseCreation.creatingCourse"));
      if (!state.courseId) {
        const { course } = await coursesApi.create({ category_id: Number(details.category_id), title: details.title.trim(), description: details.description.trim(), ...(details.price ? { price_amount: coursePriceAmount(details.price, details.currency) } : {}), ...(details.currency ? { price_currency: details.currency } : {}) });
        state.courseId = course.id;
        setSavedCourseId(course.id);
      }
      finish();
      const id = state.courseId;
      if (!canBuildContent) return id;

      if (thumbnail) {
        step(tr("courses:courseCreation.uploadingImage"));
        if (!state.thumbnailDone) { await coursesApi.thumbnail(id, thumbnail); state.thumbnailDone = true; }
        finish();
      }
      for (const section of sections) {
        step(tr("courses:courseCreation.savingSection", { title: section.title }));
        if (!state.sectionIds[section.key]) {
          const known = Object.values(state.sectionIds);
          const { course } = await coursesApi.addSection(id, section.title.trim());
          const created = course.sections.filter((item) => item.title === section.title.trim() && !known.includes(item.id)).at(-1);
          if (!created) throw new MissingIdentifier(tr("courses:courseCreatePage.sectionIdMissing"));
          state.sectionIds[section.key] = created.id;
        }
        finish();
        const sectionId = state.sectionIds[section.key]!;
        for (const lesson of section.lessons) {
          step(tr("courses:courseCreation.savingLesson", { title: lesson.title }));
          if (!(lesson.key in state.lessonIds)) {
            const known = Object.values(state.lessonIds);
            const { course } = await coursesApi.addLesson(id, sectionId, lessonPayload(lesson));
            state.lessonIds[lesson.key] = findLessonId(course, sectionId, lesson.title.trim(), known);
          }
          finish();
        }
      }
      if (publish) {
        for (const lesson of lessons) {
          step(tr("courses:courseCreation.publishingLesson", { title: lesson.title }));
          if (!state.published[lesson.key]) {
            const lessonId = state.lessonIds[lesson.key];
            const sectionId = state.sectionIds[sections.find((section) => section.lessons.includes(lesson))!.key]!;
            if (!lessonId) throw new MissingIdentifier(tr("courses:courseCreation.lessonIdMissing"));
            await coursesApi.lessonStatus(id, sectionId, lessonId, "publish");
            state.published[lesson.key] = true;
          }
          finish();
        }
        step(tr("courses:courseCreation.publishingCourse"));
        if (!state.coursePublished) { await coursesApi.publish(id); state.coursePublished = true; }
        finish();
      }
      return id;
    },
    onSuccess: async (id) => {
      await client.invalidateQueries({ queryKey: ["admin-courses"] });
      navigate(`/admin/courses/${id}`, { replace: true });
    },
    onError: (error: Error) => { if (error instanceof MissingIdentifier) setRequiresEditor(true); },
  });

  return { create: mutation.mutateAsync, pending: mutation.isPending, error: mutation.error, savedCourseId, requiresEditor, progress };
}

function findLessonId(course: AdminCourse, sectionId: string, title: string, known: Array<string | null>) {
  return course.sections.find((section) => section.id === sectionId)?.lessons.filter((lesson) => lesson.title === title && !known.includes(lesson.id)).at(-1)?.id ?? null;
}
