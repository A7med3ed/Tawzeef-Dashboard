import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, BookOpen, CheckCheck, Clock3, Eye, GraduationCap, Layers, PencilRuler, Play, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useAdminSession } from "@/modules/auth/context/sessionContext";
import { CoursePreview } from "@/modules/courses/components/editor/CoursePreview";
import { MetadataEditor } from "@/modules/courses/components/editor/MetadataEditor";
import { SectionEditor } from "@/modules/courses/components/editor/SectionEditor";
import { ThumbnailEditor } from "@/modules/courses/components/editor/ThumbnailEditor";
import { coursesApi, type CourseCategory } from "@/modules/courses/services/coursesApi";
import { formatDuration } from "@/modules/courses/utils/curriculum/lessonDraft";
import type { AskConfirmation, RunMutation } from "@/modules/courses/utils/editor/editorTypes";
import { sectionSchema } from "@/modules/courses/validation/courseSchemas";
import { EmptyState, ErrorState, LoadingState } from "@/shared/components/feedback/AsyncState";
import { ConfirmDialog, type ConfirmDialogState } from "@/shared/components/feedback/ConfirmDialog";
import { AdminFormErrors } from "@/shared/components/forms/AdminFormFields";
import { AdminDetailHero, AdminDetailMetrics, AdminDetailPanelHeader } from "@/shared/components/layout/AdminDetail";
import { AdminPageHeader } from "@/shared/components/layout/AdminPageHeader";
import { HorizontalSelectionRow } from "@/shared/components/navigation/HorizontalSelectionRow";
import { BackLink } from "@/shared/components/navigation/RecordLink";
import { StatusPill } from "@/shared/components/records/StatusPill";
import { useAdminForm } from "@/shared/hooks/forms/useAdminForm";
import { humanize } from "@/shared/utils/text/humanize";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

function flattenCategories(items: CourseCategory[], depth = 0): Array<CourseCategory & { depth: number }> {
  return items.flatMap((item) => [{ ...item, depth }, ...flattenCategories(item.children ?? [], depth + 1)]);
}

export function CourseDetailPage() {
  useT();
  const { courseId = "" } = useParams();
  const navigate = useNavigate();
  const client = useQueryClient();
  const [params, setParams] = useSearchParams();
  const { can } = useAdminSession();
  const tab = params.get("tab") === "preview" ? "preview" : "editor";
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; message: string } | null>(null);
  const [pending, setPending] = useState<{ dialog: ConfirmDialogState; run: () => Promise<unknown>; leave?: boolean } | null>(null);
  const query = useQuery({ queryKey: ["admin-course", courseId], queryFn: ({ signal }) => coursesApi.detail(courseId, signal), enabled: Boolean(courseId) });
  const categoryQuery = useQuery({ queryKey: ["course-categories"], queryFn: ({ signal }) => coursesApi.categories(signal) });
  const mutation = useMutation({
    mutationFn: ({ run }: { run: () => Promise<unknown>; success: string; leave?: boolean }) => run(),
    onSuccess: async (_value, { success, leave }) => { setPending(null); setFeedback({ tone: "success", message: success }); await client.invalidateQueries({ queryKey: ["admin-course", courseId] }); await client.invalidateQueries({ queryKey: ["admin-courses"] }); if (leave) navigate("/admin/courses"); },
    onError: (error: Error) => { setPending(null); setFeedback({ tone: "error", message: error.message }); void client.invalidateQueries({ queryKey: ["admin-course", courseId] }); },
  });
  const run: RunMutation = (operation, success = tr("courses:courseDetailPage.changesSaved")) => { setFeedback(null); mutation.mutate({ run: operation, success }); };
  const ask: AskConfirmation = (dialog, operation) => setPending({ dialog, run: operation });
  const sectionForm = useAdminForm({ initialValues: { title: "" }, validationSchema: sectionSchema, onSubmit: ({ title }, helpers) => run(() => coursesApi.addSection(courseId, title.trim()).then((value) => { helpers.resetForm(); return value; }), tr("courses:courseDetailPage.sectionAdded")) });

  if (query.isPending || categoryQuery.isPending) return <LoadingState layout="detail" label={tr("courses:courseDetailPage.loadingCourseEditor")} />;
  if (query.error) return <ErrorState error={query.error} message={query.error.message} onRetry={() => void query.refetch()} />;
  if (categoryQuery.error) return <ErrorState error={categoryQuery.error} message={categoryQuery.error.message} onRetry={() => void categoryQuery.refetch()} />;

  const course = query.data.course;
  const categories = flattenCategories(categoryQuery.data.items);
  const deleted = Boolean(course.deleted_at);
  const canEdit = can("courses.update") && !deleted;
  const canPublish = can("courses.publish") && !deleted;
  const lessons = course.sections.flatMap((section) => section.lessons.map((lesson) => ({ section, lesson })));
  const publishedLessons = lessons.filter(({ lesson }) => lesson.status === "published").length;
  const draftLessons = lessons.filter(({ lesson }) => lesson.status === "draft");
  const move = (ids: string[], id: string, direction: -1 | 1, operation: (ordered: string[]) => Promise<unknown>) => {
    const index = ids.indexOf(id); const target = index + direction;
    if (index < 0 || target < 0 || target >= ids.length) return;
    const ordered = [...ids]; [ordered[index], ordered[target]] = [ordered[target]!, ordered[index]!];
    run(() => operation(ordered), tr("courses:courseDetailPage.orderSaved"));
  };
  const publishDrafts = () => run(async () => { for (const { section, lesson } of draftLessons) await coursesApi.lessonStatus(course.id, section.id, lesson.id, "publish"); }, tr("courses:courseDetailPage.draftLessonsPublished"));

  return <div className="record-detail course-editor">
    <AdminPageHeader eyebrow={tr("courses:courseDetailPage.courseEditor")} title={course.title} description={`${course.category.name} · ${humanize(course.status)}`} actions={<BackLink to="/admin/courses">{tr("courses:courseDetailPage.backToCatalog")}</BackLink>} />
    <AdminDetailHero icon={GraduationCap} imageSource={course.thumbnail_url ?? undefined} eyebrow={tr("courses:courseDetailPage.learningCatalog")} title={course.title} description={course.category.name} status={deleted ? "deleted" : course.status} reference={tr("courses:courseDetailPage.courseNumber", { id: course.id })} />
    <AdminDetailMetrics items={[
      { label: tr("courses:courseDetailPage.sections"), value: course.sections.length, icon: Layers },
      { label: tr("courses:courseDetailPage.lessons"), value: tr("courses:courseDetailPage.publishedOfTotal", { published: publishedLessons, total: lessons.length }), icon: BookOpen },
      { label: tr("courses:courseDetailPage.learningTime"), value: formatDuration(course.total_duration_seconds), icon: Clock3 },
      { label: tr("courses:courseDetailPage.enrollments"), value: course.enrollment_summary?.total ?? 0, icon: GraduationCap },
    ]} />
    <HorizontalSelectionRow selection={tab} className="detail-tabs" role="tablist">
      <button className={`detail-tab ${tab === "editor" ? "detail-tab--active" : ""}`} onClick={() => setParams({})} type="button"><PencilRuler aria-hidden="true" size={16} />{tr("courses:courseDetailPage.editor")}</button>
      <button className={`detail-tab ${tab === "preview" ? "detail-tab--active" : ""}`} onClick={() => setParams({ tab: "preview" })} type="button"><Eye aria-hidden="true" size={16} />{tr("courses:courseDetailPage.learnerPreview")}</button>
    </HorizontalSelectionRow>
    {feedback ? <p className={feedback.tone === "success" ? "notice" : "form-error"} role={feedback.tone === "error" ? "alert" : "status"}>{feedback.message}</p> : null}
    {deleted ? <p className="notice">{tr("courses:courseDetailPage.deletedCourseReadOnly")}</p> : null}

    {tab === "preview" ? <CoursePreview course={course} /> : <div className="application-detail-layout">
      <aside className="application-detail-side">
        <section className="panel">
          <div className="panel__header"><div><h2>{tr("courses:courseDetailPage.publicationAndUsage")}</h2><p>{tr("courses:courseDetailPage.enrollmentContextProtectsActiveLearningRecords")}</p></div><StatusPill value={deleted ? "deleted" : course.status} /></div>
          <ul className="publish-checklist">
            <li className={course.sections.length ? "is-done" : ""}>{tr("courses:courseDetailPage.checkHasSections")}</li>
            <li className={publishedLessons ? "is-done" : ""}>{tr("courses:courseDetailPage.checkHasPublishedLesson")}</li>
            <li className={course.description.trim() ? "is-done" : ""}>{tr("courses:courseDetailPage.checkHasSummary")}</li>
            <li className={course.thumbnail_url ? "is-done" : "is-optional"}>{tr("courses:courseDetailPage.checkHasImage")}</li>
          </ul>
          <div className="billing-summary"><div><span>{tr("courses:courseDetailPage.enrollments")}</span><strong>{course.enrollment_summary?.total ?? 0}</strong></div><div><span>{tr("courses:courseDetailPage.inProgress")}</span><strong>{course.enrollment_summary?.in_progress ?? 0}</strong></div><div><span>{tr("courses:courseDetailPage.completed")}</span><strong>{course.enrollment_summary?.completed ?? 0}</strong></div><div><span>{tr("courses:courseDetailPage.completion")}</span><strong>{course.enrollment_summary?.completion_rate ?? 0}%</strong></div></div>
          <div className="button-row button-row--wrap">
            {canPublish && draftLessons.length ? <button className="button button--secondary" disabled={mutation.isPending} onClick={publishDrafts} type="button"><CheckCheck aria-hidden="true" size={16} />{tr("courses:courseDetailPage.publishDraftLessons", { count: draftLessons.length })}</button> : null}
            {canPublish && course.status !== "published" ? <button className="button button--primary" disabled={mutation.isPending || !publishedLessons} title={!publishedLessons ? tr("courses:courseDetailPage.publishALessonFirst") : undefined} onClick={() => run(() => coursesApi.publish(course.id), tr("courses:courseDetailPage.coursePublished"))} type="button"><Play aria-hidden="true" size={16} />{tr("courses:courseDetailPage.publish")}</button> : null}
            {canPublish && course.status === "published" ? <button className="button button--warning" disabled={mutation.isPending} onClick={() => run(() => coursesApi.archive(course.id), tr("courses:courseDetailPage.courseArchived"))} type="button"><Archive aria-hidden="true" size={16} />{tr("courses:courseDetailPage.archive")}</button> : null}
            {can("courses.delete") && !deleted && course.status !== "published" ? <button className="button button--danger" disabled={mutation.isPending} onClick={() => setPending({ dialog: { title: tr("courses:courseDetailPage.deleteThisCourse"), message: tr("courses:courseDetailPage.deletionIsBlockedWhileEnrollmentsDepend"), confirmLabel: tr("courses:courseDetailPage.deleteCourse"), tone: "danger" }, run: () => coursesApi.remove(course.id), leave: true })} type="button"><Trash2 aria-hidden="true" size={16} />{tr("courses:courseDetailPage.delete")}</button> : null}
          </div>
        </section>
        {canEdit ? <ThumbnailEditor course={course} busy={mutation.isPending} run={run} onError={(message) => setFeedback({ tone: "error", message })} /> : null}
      </aside>
      <div className="application-detail-main">
        {canEdit ? <MetadataEditor key={`${course.id}-${course.updated_at}`} course={course} categories={categories} busy={mutation.isPending} run={run} /> : <section className="panel"><AdminDetailPanelHeader icon={BookOpen} eyebrow={tr("courses:courseDetailPage.learningContent")} title={tr("courses:courseDetailPage.courseInformation")} /><dl className="detail-list"><div><dt>{tr("courses:courseDetailPage.category")}</dt><dd>{course.category.name}</dd></div><div><dt>{tr("courses:courseDetailPage.description")}</dt><dd className="pre-wrap">{course.description}</dd></div></dl></section>}
        {canEdit ? <section className="panel panel--wide">
          <AdminDetailPanelHeader icon={Layers} title={tr("courses:courseDetailPage.sectionsAndLessons")} description={tr("courses:courseDetailPage.curriculumEditorHint")} />
          <div className="curriculum-builder">
            {course.sections.length ? <div className="builder-sections">{course.sections.map((section, index) => <SectionEditor key={section.id} courseId={course.id} section={section} index={index} count={course.sections.length} busy={mutation.isPending} canPublish={canPublish} canDelete={can("courses.delete")} run={run} ask={ask} moveSection={(direction) => move(course.sections.map((item) => item.id), section.id, direction, (ids) => coursesApi.reorderSections(course.id, ids))} moveLesson={(lesson, direction) => move(section.lessons.map((item) => item.id), lesson.id, direction, (ids) => coursesApi.reorderLessons(course.id, section.id, ids))} />)}</div> : <EmptyState icon={Layers} size="compact" message={tr("courses:courseDetailPage.noCourseSectionsHaveBeenAdded")} />}
            <form className="builder-add-section" noValidate onSubmit={sectionForm.handleSubmit}>
              <input aria-label={tr("courses:courseDetailPage.newSectionTitle")} maxLength={180} placeholder={tr("courses:curriculumBuilder.newSectionPlaceholder")} value={sectionForm.values.title} onChange={(event) => void sectionForm.setFieldValue("title", event.target.value)} />
              <button className="button button--primary" disabled={mutation.isPending} type="submit"><Plus aria-hidden="true" size={16} />{tr("courses:courseDetailPage.addSection")}</button>
            </form>
            <AdminFormErrors form={sectionForm} />
          </div>
        </section> : null}
      </div>
    </div>}
    <ConfirmDialog state={pending?.dialog ?? null} reason="" onReasonChange={() => undefined} busy={mutation.isPending} onCancel={() => setPending(null)} onConfirm={() => { if (pending) mutation.mutate({ run: pending.run, success: tr("courses:courseDetailPage.changesSaved"), leave: pending.leave }); }} />
  </div>;
}
