import { Check, X } from "lucide-react";
import type { KeyboardEvent } from "react";
import { LessonFields } from "@/modules/courses/components/curriculum/LessonFields";
import type { LessonDraft } from "@/modules/courses/utils/curriculum/lessonDraft";
import { useCourseLessonSchema } from "@/modules/courses/validation/courseSchemas";
import { useAdminForm } from "@/shared/hooks/forms/useAdminForm";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

/** Inline lesson editor for unsaved drafts; it is a group, not a nested form. */
export function LessonDraftEditor({ initial, label, isNew, onSave, onCancel }: { initial: LessonDraft; label: string; isNew: boolean; onSave: (lesson: LessonDraft) => void; onCancel: () => void }) {
  useT();
  const schema = useCourseLessonSchema();
  const form = useAdminForm<LessonDraft>({ initialValues: initial, validationSchema: schema, onSubmit: (values) => onSave(values) });
  const submitOnEnter = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Enter" && event.target instanceof HTMLInputElement) { event.preventDefault(); void form.submitForm(); }
  };
  return <div className="lesson-draft-editor" role="group" aria-label={label} onKeyDown={submitOnEnter}>
    <h4>{label}</h4>
    <LessonFields form={form} />
    <div className="button-row">
      <button className="button button--primary button--small" type="button" onClick={() => void form.submitForm()}><Check aria-hidden="true" size={15} />{isNew ? tr("courses:curriculumBuilder.addLesson") : tr("courses:curriculumBuilder.saveLesson")}</button>
      <button className="button button--secondary button--small" type="button" onClick={onCancel}><X aria-hidden="true" size={15} />{tr("courses:curriculumBuilder.cancel")}</button>
    </div>
  </div>;
}
