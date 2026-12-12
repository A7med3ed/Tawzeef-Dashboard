import { Archive, ArrowDown, ArrowUp, Lock, Pencil, Play, PlayCircle, Plus, Save, Trash2, X } from "lucide-react";
import { useState } from "react";
import { LessonFields } from "@/modules/courses/components/curriculum/LessonFields";
import { coursesApi, type CourseLesson, type CourseSection } from "@/modules/courses/services/coursesApi";
import type { RunMutation } from "@/modules/courses/utils/editor/editorTypes";
import { emptyLessonDraft, formatDuration, lessonDraftFrom, lessonPayload, providerLabel, type LessonDraft } from "@/modules/courses/utils/curriculum/lessonDraft";
import { useCourseLessonSchema } from "@/modules/courses/validation/courseSchemas";
import { AdminFormErrors } from "@/shared/components/forms/AdminFormFields";
import { StatusPill } from "@/shared/components/records/StatusPill";
import { useAdminForm } from "@/shared/hooks/forms/useAdminForm";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

type LessonEditorProps = { courseId: string; section: CourseSection; lesson: CourseLesson; index: number; count: number; busy: boolean; canPublish: boolean; canDelete: boolean; run: RunMutation; requestDelete: () => void; move: (direction: -1 | 1) => void };

export function LessonEditor({ courseId, section, lesson, index, count, busy, canPublish, canDelete, run, requestDelete, move }: LessonEditorProps) {
  useT();
  const [open, setOpen] = useState(false);
  const schema = useCourseLessonSchema();
  const published = lesson.status === "published";
  const form = useAdminForm<LessonDraft>({ initialValues: lessonDraftFrom(lesson), enableReinitialize: true, validationSchema: schema, onSubmit: (values) => run(() => coursesApi.updateLesson(courseId, section.id, lesson.id, lessonPayload(values)), tr("courses:lessonEditor.lessonSaved")) });
  return <article className={`lesson-card${open ? " is-open" : ""}`}>
    <div className="lesson-card__summary">
      <span className="lesson-card__position">{section.position}.{lesson.position}</span>
      <span className="lesson-card__text"><strong>{lesson.title}</strong><small><PlayCircle aria-hidden="true" size={12} />{providerLabel(lesson.video.provider)} · {formatDuration(lesson.duration_seconds)}</small></span>
      <StatusPill value={lesson.status} />
      <div className="lesson-card__actions">
        <button aria-label={tr("courses:lessonEditor.moveLessonUp")} className="icon-action" disabled={busy || index === 0} onClick={() => move(-1)} type="button"><ArrowUp size={15} /></button>
        <button aria-label={tr("courses:lessonEditor.moveLessonDown")} className="icon-action" disabled={busy || index === count - 1} onClick={() => move(1)} type="button"><ArrowDown size={15} /></button>
        <button aria-expanded={open} className="button button--secondary button--small" onClick={() => setOpen((value) => !value)} type="button">{open ? <X aria-hidden="true" size={14} /> : <Pencil aria-hidden="true" size={14} />}{open ? tr("courses:lessonEditor.close") : tr("courses:lessonEditor.edit")}</button>
      </div>
    </div>
    {open ? <form noValidate onSubmit={form.handleSubmit} className="lesson-card__editor">
      {published ? <p className="notice course-lock-notice"><Lock aria-hidden="true" size={15} />{tr("courses:lessonEditor.archiveToEdit")}</p> : null}
      <LessonFields form={form} disabled={published || busy} />
      <div className="button-row button-row--wrap">
        {!published ? <button className="button button--primary button--small" disabled={busy || !form.dirty} type="submit"><Save aria-hidden="true" size={14} />{tr("courses:lessonEditor.saveLesson")}</button> : null}
        {canPublish ? published
          ? <button className="button button--secondary button--small" disabled={busy} onClick={() => run(() => coursesApi.lessonStatus(courseId, section.id, lesson.id, "archive"), tr("courses:lessonEditor.lessonArchived"))} type="button"><Archive aria-hidden="true" size={14} />{tr("courses:lessonEditor.archive")}</button>
          : <button className="button button--secondary button--small" disabled={busy || form.dirty} onClick={() => run(() => coursesApi.lessonStatus(courseId, section.id, lesson.id, "publish"), tr("courses:lessonEditor.lessonPublished"))} type="button"><Play aria-hidden="true" size={14} />{tr("courses:lessonEditor.publish")}</button> : null}
        {canDelete && lesson.status === "draft" ? <button className="button button--danger button--small" disabled={busy} onClick={requestDelete} type="button"><Trash2 aria-hidden="true" size={14} />{tr("courses:lessonEditor.delete")}</button> : null}
      </div>
      <AdminFormErrors form={form} />
    </form> : null}
  </article>;
}

export function NewLessonForm({ courseId, section, busy, run }: { courseId: string; section: CourseSection; busy: boolean; run: RunMutation }) {
  useT();
  const [open, setOpen] = useState(false);
  const schema = useCourseLessonSchema();
  const form = useAdminForm<LessonDraft>({ initialValues: emptyLessonDraft(), validationSchema: schema, onSubmit: (values) => run(() => coursesApi.addLesson(courseId, section.id, lessonPayload(values)).then((value) => { setOpen(false); form.resetForm(); return value; }), tr("courses:newLessonForm.lessonAdded")) });
  if (!open) return <button className="button button--secondary button--small builder-section__add" disabled={busy} onClick={() => setOpen(true)} type="button"><Plus aria-hidden="true" size={15} />{tr("courses:newLessonForm.addLesson")}</button>;
  return <form className="lesson-create" noValidate onSubmit={form.handleSubmit} aria-label={tr("courses:curriculumBuilder.newLessonInSection", { number: section.position })}>
    <h4>{tr("courses:newLessonForm.newLesson")}</h4>
    <LessonFields form={form} disabled={busy} />
    <div className="button-row"><button className="button button--primary button--small" disabled={busy} type="submit"><Plus aria-hidden="true" size={14} />{tr("courses:newLessonForm.addLesson")}</button><button className="button button--secondary button--small" onClick={() => { setOpen(false); form.resetForm(); }} type="button">{tr("courses:newLessonForm.cancel")}</button></div>
    <AdminFormErrors form={form} />
  </form>;
}
