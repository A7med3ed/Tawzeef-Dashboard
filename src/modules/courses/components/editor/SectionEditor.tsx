import { ArrowDown, ArrowUp, BookOpen, Check, Trash2 } from "lucide-react";
import { LessonEditor, NewLessonForm } from "@/modules/courses/components/editor/LessonEditor";
import { coursesApi, type CourseLesson, type CourseSection } from "@/modules/courses/services/coursesApi";
import type { AskConfirmation, RunMutation } from "@/modules/courses/utils/editor/editorTypes";
import { formatDuration } from "@/modules/courses/utils/curriculum/lessonDraft";
import { sectionSchema } from "@/modules/courses/validation/courseSchemas";
import { EmptyState } from "@/shared/components/feedback/AsyncState";
import { AdminFormErrors } from "@/shared/components/forms/AdminFormFields";
import { useAdminForm } from "@/shared/hooks/forms/useAdminForm";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

type Props = { courseId: string; section: CourseSection; index: number; count: number; busy: boolean; canPublish: boolean; canDelete: boolean; run: RunMutation; moveSection: (direction: -1 | 1) => void; moveLesson: (lesson: CourseLesson, direction: -1 | 1) => void; ask: AskConfirmation };

export function SectionEditor({ courseId, section, index, count, busy, canPublish, canDelete, run, moveSection, moveLesson, ask }: Props) {
  useT();
  const form = useAdminForm({ initialValues: { title: section.title }, enableReinitialize: true, validationSchema: sectionSchema, onSubmit: ({ title }) => run(() => coursesApi.updateSection(courseId, section.id, title.trim()), tr("courses:sectionEditor.sectionSaved")) });
  const minutes = section.lessons.reduce((total, lesson) => total + lesson.duration_seconds, 0);
  const hasLessons = section.lessons.length > 0;
  return <article className="builder-section">
    <form className="builder-section__header" noValidate onSubmit={form.handleSubmit}>
      <span className="course-section__number">{section.position}</span>
      <span className="builder-section__title">
        <input aria-label={tr("courses:sectionEditor.sectionTitle")} maxLength={180} value={form.values.title} onChange={(event) => void form.setFieldValue("title", event.target.value)} />
        <small>{tr("courses:curriculumBuilder.lessonCount", { count: section.lessons.length })} · {formatDuration(minutes)}</small>
      </span>
      <div className="lesson-card__actions">
        {form.dirty ? <button className="button button--primary button--small" disabled={busy} type="submit"><Check aria-hidden="true" size={14} />{tr("courses:sectionEditor.save")}</button> : null}
        <button aria-label={tr("courses:sectionEditor.moveSectionUp")} className="icon-action" disabled={busy || index === 0} onClick={() => moveSection(-1)} type="button"><ArrowUp size={15} /></button>
        <button aria-label={tr("courses:sectionEditor.moveSectionDown")} className="icon-action" disabled={busy || index === count - 1} onClick={() => moveSection(1)} type="button"><ArrowDown size={15} /></button>
        <button aria-label={tr("courses:sectionEditor.delete", { title: section.title })} title={hasLessons ? tr("courses:sectionEditor.removeLessonsFirst") : undefined} className="icon-action icon-action--danger" disabled={busy || hasLessons} onClick={() => ask({ title: tr("courses:sectionEditor.delete_aa1687", { title: section.title }), message: tr("courses:sectionEditor.emptySectionDeleteMessage"), confirmLabel: tr("courses:sectionEditor.deleteSection"), tone: "danger" }, () => coursesApi.removeSection(courseId, section.id))} type="button"><Trash2 size={15} /></button>
      </div>
    </form>
    <AdminFormErrors form={form} />
    <div className="builder-section__body">
      {hasLessons ? section.lessons.map((lesson, lessonIndex) => <LessonEditor key={lesson.id} courseId={courseId} section={section} lesson={lesson} index={lessonIndex} count={section.lessons.length} busy={busy} canPublish={canPublish} canDelete={canDelete} run={run} move={(direction) => moveLesson(lesson, direction)} requestDelete={() => ask({ title: tr("courses:sectionEditor.delete_aa1687", { title: lesson.title }), message: tr("courses:sectionEditor.thisLessonAndItsLearnerProgress"), confirmLabel: tr("courses:sectionEditor.deleteLesson"), tone: "danger" }, () => coursesApi.removeLesson(courseId, section.id, lesson.id))} />) : <EmptyState icon={BookOpen} size="compact" message={tr("courses:sectionEditor.noLessonsHaveBeenAddedTo")} />}
      <NewLessonForm courseId={courseId} section={section} busy={busy} run={run} />
    </div>
  </article>;
}
