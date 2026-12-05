import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, BookOpen, Check, ImagePlus, Layers, Pencil, Play, Plus, Save, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAdminSession } from "@/modules/auth/context/sessionContext";
import { coursesApi, type CourseCategory, type LessonMutation } from "@/modules/courses/services/coursesApi";
import { AdminDetailPanelHeader } from "@/shared/components/layout/AdminDetail";
import { AdminPageHeader } from "@/shared/components/layout/AdminPageHeader";
import { ErrorState, LoadingState } from "@/shared/components/feedback/AsyncState";
import { BackLink, DetailLink } from "@/shared/components/navigation/RecordLink";
import { ResponsiveSelect } from "@/shared/components/forms/ResponsiveSelect";

import * as yup from "yup";
import {useAdminForm} from "@/shared/hooks/forms/useAdminForm";
import {AdminFormErrors, RequiredMark} from "@/shared/components/forms/AdminFormFields";
import { metadataSchema, coursePriceAmount, useCourseLessonSchema, sectionSchema, thumbnailSchema } from "@/modules/courses/validation/courseSchemas";

const allSteps = [
  { id: "details", title: "Course details", description: "The category, title and learning summary shown in the catalog.", icon: BookOpen },
  { id: "thumbnail", title: "Course thumbnail", description: "Optional artwork. You can add or replace it later in the editor.", icon: ImagePlus },
  { id: "section", title: "First section", description: "Name this section, then add its lesson on the next step.", icon: Layers },
  { id: "lesson", title: "First lesson", description: "Add the video, duration and required rights information for this section.", icon: Play },
  { id: "review", title: "Review and create", description: "Check everything before creating your draft course.", icon: Check },
];

function flatten(items: CourseCategory[], depth = 0): Array<CourseCategory & { depth: number }> {
  return items.flatMap((item) => [{ ...item, depth }, ...flatten(item.children ?? [], depth + 1)]);
}

const emptyLesson = () => ({ title: "", description: "", video_url: "", duration_seconds: "", rights_basis: "owned", rights_reference: "" });

export function CourseCreatePage() {
  const { can } = useAdminSession();
  const navigate = useNavigate();
  const client = useQueryClient();
  const canBuildContent = can("courses.update");
  const lessonSchema = useCourseLessonSchema(canBuildContent);
  const steps = canBuildContent ? allSteps : allSteps.filter((item) => item.id === "details" || item.id === "review");
  const [step, setStep] = useState(0);
  const [activeSection, setActiveSection] = useState(0);
  const [editingFromReview, setEditingFromReview] = useState(false);
  const [fileError, setFileError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [savedCourseId, setSavedCourseId] = useState<string | null>(null);
  const [requiresEditor, setRequiresEditor] = useState(false);
  // Confirmed stages are retained on retry; never recreate an acknowledged draft.
  const saved = useRef<{ courseId?: string; thumbnailDone?: boolean; sectionIds?: string[]; lessonCount?: number }>({});
  const categoriesQuery = useQuery({ queryKey: ["course-categories"], queryFn: ({ signal }) => coursesApi.categories(signal) });
  const categories = flatten(categoriesQuery.data?.items ?? []).filter((item) => item.is_active);
  const current = steps[step] ?? allSteps[0]!;
  const completeSchema = yup.object({ details: metadataSchema.shape({ category_id: yup.string().oneOf(categories.map((item) => String(item.id)), "Choose an active category.").required("Category is required.") }), thumbnail: thumbnailSchema, sections: yup.array().of(yup.string().trim().required().max(180)).min(1, "Add at least one section."), lessons: yup.array().of(lessonSchema).min(1, "Add a lesson for each section.") }).test("paired", "Add a lesson for each section.", (value) => value.sections?.length === value.lessons?.length);
  const form = useAdminForm({
    initialValues: { details: { category_id: "", title: "", description: "", price: "" }, thumbnail: null as File | null, sectionTitle: "", sections: [] as string[], lesson: emptyLesson(), lessons: [] as ReturnType<typeof emptyLesson>[] },
    validationSchema: () => current.id === "details" ? yup.object({ details: completeSchema.fields.details }) : current.id === "thumbnail" ? yup.object({ thumbnail: thumbnailSchema }) : current.id === "section" ? yup.object({ sectionTitle: sectionSchema.fields.title }) : current.id === "lesson" ? yup.object({ lesson: lessonSchema }) : canBuildContent ? completeSchema : yup.object({ details: completeSchema.fields.details }),
    onSubmit: async (values) => {
      if (mutation.isPending || requiresEditor || current.id === "thumbnail" && fileError) return;
      setFeedback("");
      if (current.id === "review") { await mutation.mutateAsync().catch(() => undefined); return; }
      if (current.id === "section") {
        const next = [...values.sections]; next[activeSection] = values.sectionTitle.trim();
        await form.setFieldValue("sections", next, false);
      }
      if (current.id === "lesson") {
        const next = [...values.lessons]; next[activeSection] = values.lesson;
        await form.setFieldValue("lessons", next, false);
        setEditingFromReview(false);
      }
      form.setFormikState((state) => ({ ...state, submitCount: 0, errors: {}, touched: {} }));
      setStep((value) => value + 1);
    },
  });
  const { details, thumbnail, sectionTitle, sections, lesson, lessons } = form.values;
  const setDetails = (value: typeof details) => void form.setFieldValue("details", value);
  const setThumbnail = (value: File | null) => void form.setFieldValue("thumbnail", value);
  const setSectionTitle = (value: string) => void form.setFieldValue("sectionTitle", value);
  const setLesson = (value: typeof lesson) => void form.setFieldValue("lesson", value);
  const showStep = (next: number) => { setFeedback(""); form.setFormikState((state) => ({ ...state, submitCount: 0, errors: {}, touched: {} })); setStep(next); };
  const addAnotherSection = () => { setActiveSection(sections.length); setEditingFromReview(false); setSectionTitle(""); setLesson(emptyLesson()); showStep(2); };
  const editSection = (index: number) => { setActiveSection(index); setEditingFromReview(true); setSectionTitle(sections[index]!); setLesson(lessons[index]!); showStep(2); };
  const removeSection = (index: number) => { if (sections.length <= 1) return; void form.setFieldValue("sections", sections.filter((_, i) => i !== index), false); void form.setFieldValue("lessons", lessons.filter((_, i) => i !== index), false); setActiveSection(Math.max(0, sections.length - 2)); };
  const mutation = useMutation({
    mutationFn: async () => {
      if (!saved.current.courseId) {
        const { course } = await coursesApi.create({ category_id: Number(details.category_id), title: details.title.trim(), description: details.description.trim(), ...(details.price ? { price_amount: coursePriceAmount(details.price) } : {}) });
        saved.current.courseId = course.id;
        setSavedCourseId(course.id);
      }
      const id = saved.current.courseId;
      if (canBuildContent) {
        if (thumbnail && !saved.current.thumbnailDone) {
          await coursesApi.thumbnail(id, thumbnail);
          saved.current.thumbnailDone = true;
        }
        saved.current.sectionIds ??= [];
        for (let index = 0; index < sections.length; index++) {
          const title = sections[index]!;
          if (!saved.current.sectionIds[index]) {
            const { course } = await coursesApi.addSection(id, title);
            const section = course.sections.filter((item) => item.title === title && !saved.current.sectionIds?.includes(item.id)).at(-1);
            if (!section) {
              setRequiresEditor(true);
              throw new Error("The section was saved but its identifier was missing. Open the saved draft to continue safely.");
            }
            saved.current.sectionIds[index] = section.id;
          }
          if (index >= (saved.current.lessonCount ?? 0)) {
            const entry = lessons[index]!;
            const payload: LessonMutation = {
              title: entry.title.trim(), description: entry.description.trim() || null,
              video_url: entry.video_url.trim(), duration_seconds: Number(entry.duration_seconds),
              rights_basis: entry.rights_basis, rights_reference: entry.rights_basis === "owned" ? null : entry.rights_reference.trim(),
            };
            await coursesApi.addLesson(id, saved.current.sectionIds[index]!, payload);
            saved.current.lessonCount = index + 1;
          }
        }
      }
      return id;
    },
    onSuccess: async (id) => {
      await client.invalidateQueries({ queryKey: ["admin-courses"] });
      navigate(`/admin/courses/${id}`, { replace: true });
    },
    onError: (error: Error) => setFeedback(error.message),
  });

  if (categoriesQuery.isPending) return <LoadingState label="Loading course categories…" />;
  if (categoriesQuery.error) return <ErrorState error={categoriesQuery.error} message={categoriesQuery.error.message} onRetry={() => void categoriesQuery.refetch()} />;

  const stepTitle = current.id === "section" && activeSection > 0 ? `Section ${activeSection + 1}` : current.id === "lesson" && activeSection > 0 ? `Lesson for section ${activeSection + 1}` : current.title;

  return <div className="record-detail course-wizard">
    <AdminPageHeader eyebrow="Learning catalog" title="Create course" description="Build a course one form at a time. Nothing is published automatically." actions={<BackLink to="/admin/courses">Back to catalog</BackLink>} />
    <ol className="course-wizard__steps" aria-label="Course creation progress">{steps.map((item, index) => <li key={item.id} className={index === step ? "is-current" : index < step ? "is-complete" : ""} aria-current={index === step ? "step" : undefined}><span>{index < step ? <Check aria-hidden="true" size={16} /> : index + 1}</span><strong>{item.id === "section" && activeSection > 0 ? `Section ${activeSection + 1}` : item.id === "lesson" && activeSection > 0 ? `Lesson ${activeSection + 1}` : item.title}</strong></li>)}</ol>
    <div className="application-detail-layout">
      <section className="panel application-detail-main">
        <AdminDetailPanelHeader icon={current.icon} eyebrow={`Step ${step + 1} of ${steps.length}`} title={stepTitle} description={current.description} />
        <form noValidate onSubmit={form.handleSubmit} className="form-stack" aria-label={stepTitle}>
          <fieldset className="course-wizard__fields" disabled={mutation.isPending || Boolean(savedCourseId)}>
            {current.id === "details" ? <div className="form-stack">
              <label className="field"><span>Category <RequiredMark /></span><ResponsiveSelect required mobileTitle="Select course category" value={details.category_id} onChange={(event) => setDetails({ ...details, category_id: event.target.value })}><option value="">Select category</option>{categories.map((item) => <option key={item.id} value={item.id}>{"— ".repeat(item.depth)}{item.name}</option>)}</ResponsiveSelect></label>
              <label className="field"><span>Title <RequiredMark /></span><input required maxLength={180} placeholder="e.g. Introduction to product design" value={details.title} onChange={(event) => setDetails({ ...details, title: event.target.value })} /></label>
              <label className="field"><span>Description <RequiredMark /></span><textarea required rows={6} maxLength={10000} placeholder="What will learners achieve in this course?" value={details.description} onChange={(event) => setDetails({ ...details, description: event.target.value })} /></label>
              <label className="field"><span>Price in billing currency</span><input inputMode="decimal" placeholder="0.00 for a free course" value={details.price} onChange={(event) => setDetails({ ...details, price: event.target.value })} /></label>
              {!categories.length ? <p className="notice">Create an active category in the catalog before creating a course.</p> : null}
            </div> : null}
            {current.id === "thumbnail" ? <div className="form-stack"><label className="field course-wizard__upload"><ImagePlus aria-hidden="true" size={32} /><span>Upload thumbnail <small>Optional · JPG, PNG or WebP · up to 2 MB</small></span><input aria-label="Course thumbnail" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => {
              const file = event.target.files?.[0] ?? null;
              try { thumbnailSchema.validateSync(file); setFileError(""); setThumbnail(file); } catch (error) { setFileError(error instanceof Error ? error.message : "Invalid thumbnail."); setThumbnail(null); }
            }} /></label>{thumbnail ? <p className="notice">Selected: {thumbnail.name} <button className="text-link" type="button" onClick={() => { setThumbnail(null); setFileError(""); }}>Remove</button></p> : <p className="muted">No artwork selected. Select Next to skip this step.</p>}{fileError ? <ErrorState variant="inline" message={<>{fileError} </>} onRetry={() => { setThumbnail(null); setFileError(""); }} retryLabel={<>Clear selection</>} className="form-error" /> : null}</div> : null}
            {current.id === "section" ? <div className="form-stack"><label className="field"><span>Section title <RequiredMark /></span><input aria-required="true" maxLength={180} placeholder="e.g. Getting started" value={sectionTitle} onChange={(event) => setSectionTitle(event.target.value)} /></label><p className="muted">Next, add the lesson for this section. You can add another section and lesson from the review step.</p></div> : null}
            {current.id === "lesson" ? <div className="form-grid"><p className="notice form-grid__wide">Lesson for section {activeSection + 1}: <strong>{sections[activeSection]}</strong></p>
              <label className="field"><span>Lesson title <RequiredMark /></span><input required maxLength={180} value={lesson.title} onChange={(event) => setLesson({ ...lesson, title: event.target.value })} /></label>
              <label className="field"><span>Duration in seconds <RequiredMark /></span><input type="number" required min={1} max={86400} step={1} placeholder="e.g. 600" value={lesson.duration_seconds} onChange={(event) => setLesson({ ...lesson, duration_seconds: event.target.value })} /></label>
              <label className="field form-grid__wide"><span>Video URL <RequiredMark /><small>YouTube, Vimeo, or an enabled custom host</small></span><input type="url" required maxLength={500} placeholder="https://www.youtube.com/watch?v=…" value={lesson.video_url} onChange={(event) => setLesson({ ...lesson, video_url: event.target.value })} /></label>
              <label className="field"><span>Rights basis <RequiredMark /></span><ResponsiveSelect mobileTitle="Select video rights" value={lesson.rights_basis} onChange={(event) => setLesson({ ...lesson, rights_basis: event.target.value })}><option value="owned">Owned</option><option value="licensed">Licensed</option><option value="creative_commons">Creative Commons</option></ResponsiveSelect></label>
              <label className="field"><span>Rights reference {lesson.rights_basis !== "owned" ? <RequiredMark /> : <small>Not required for owned videos</small>}</span><input disabled={lesson.rights_basis === "owned"} required={lesson.rights_basis !== "owned"} maxLength={500} value={lesson.rights_reference} onChange={(event) => setLesson({ ...lesson, rights_reference: event.target.value })} placeholder="License or attribution reference" /></label>
              <label className="field form-grid__wide"><span>Lesson description <small>Optional</small></span><textarea rows={4} maxLength={10000} value={lesson.description} onChange={(event) => setLesson({ ...lesson, description: event.target.value })} /></label>
            </div> : null}
            {current.id === "review" ? <div className="form-stack">
              <dl className="detail-list course-wizard__review"><div><dt>Course</dt><dd>{details.title}</dd></div><div><dt>Category</dt><dd>{categories.find((item) => String(item.id) === details.category_id)?.name}</dd></div><div><dt>Description</dt><dd className="pre-wrap">{details.description}</dd></div>{canBuildContent ? <div><dt>Thumbnail</dt><dd>{thumbnail?.name ?? "No thumbnail"}</dd></div> : null}<div><dt>Price</dt><dd>{coursePriceAmount(details.price) > 0 ? (coursePriceAmount(details.price) / 100).toFixed(2) : "Free"}</dd></div><div><dt>Initial status</dt><dd>Draft — unpublished</dd></div></dl>
              {canBuildContent ? <><div className="course-sections" aria-label="Draft sections and lessons">{sections.map((title, index) => <article className="course-section" key={index}>
                <header><span className="course-section__number">{index + 1}</span><strong>{title}</strong><div className="lesson-card__actions"><button aria-label={"Edit section " + (index + 1)} className="icon-action" onClick={() => editSection(index)} type="button"><Pencil size={16} /></button><button aria-label={"Remove section " + (index + 1)} className="icon-action icon-action--danger" disabled={sections.length <= 1} onClick={() => removeSection(index)} type="button"><Trash2 size={16} /></button></div></header>
                <div className="course-section__lessons"><strong>{lessons[index]?.title}</strong><span className="muted">{lessons[index]?.duration_seconds} seconds · {lessons[index]?.rights_basis.replaceAll("_", " ")}</span>{lessons[index]?.rights_reference ? <span className="muted">Rights reference: {lessons[index]?.rights_reference}</span> : null}<span className="muted">{lessons[index]?.video_url}</span></div>
              </article>)}</div><button className="button button--secondary course-wizard__add-section" onClick={addAnotherSection} type="button"><Plus size={16} /> Add another section and lesson</button></> : null}
            </div> : null}
          </fieldset>
          <AdminFormErrors form={form} />
          {feedback ? <ErrorState variant="inline" message={<>{feedback}</>}  className="form-error" /> : null}
          {savedCourseId && feedback ? <p className="notice">Your draft has been saved. {requiresEditor ? "Continue in the editor: " : "Retry the remaining steps or "}<DetailLink to={`/admin/courses/${savedCourseId}`}>Open saved draft</DetailLink></p> : null}
          <div className="course-wizard__actions">
            <button className="button button--secondary" disabled={step === 0 || mutation.isPending || Boolean(savedCourseId)} type="button" onClick={() => {
              if (current.id === "section" && (editingFromReview || activeSection > 0)) { showStep(steps.findIndex((item) => item.id === "review")); return; }
              if (current.id === "lesson") { setSectionTitle(sections[activeSection] ?? ""); showStep(steps.findIndex((item) => item.id === "section")); return; }
              if (current.id === "review" && canBuildContent) { const index = sections.length - 1; setActiveSection(index); setLesson(lessons[index]!); showStep(steps.findIndex((item) => item.id === "lesson")); return; }
              showStep(step - 1);
            }}><ArrowLeft aria-hidden="true" size={16} /> Previous</button>
            <button className="button button--primary" disabled={mutation.isPending || form.isSubmitting || requiresEditor || (current.id === "thumbnail" && Boolean(fileError)) || !categories.length} type="submit">{current.id === "review" ? <><Save aria-hidden="true" size={16} />{mutation.isPending ? "Creating…" : savedCourseId ? "Retry remaining steps" : "Create draft course"}</> : <>Next <ArrowRight aria-hidden="true" size={16} /></>}</button>
          </div>
        </form>
      </section>
      <aside className="application-detail-side"><section className="panel"><AdminDetailPanelHeader icon={BookOpen} title="Your course" description="You can return to earlier steps to make changes." /><dl className="detail-list"><div><dt>Title</dt><dd>{details.title || "Not set yet"}</dd></div><div><dt>Category</dt><dd>{categories.find((item) => String(item.id) === details.category_id)?.name ?? "Not selected"}</dd></div><div><dt>Sections</dt><dd>{sections.length}</dd></div><div><dt>Status</dt><dd>Draft</dd></div></dl><p className="caption">{canBuildContent ? "Review your sections and lessons, then create a draft. You can keep editing before publishing." : "Create a draft with the course details. A content editor can add lessons and publish it later."}</p>{!canBuildContent ? <p className="notice">Adding lessons and artwork requires course editing permission.</p> : null}</section></aside>
    </div>
  </div>;
}
