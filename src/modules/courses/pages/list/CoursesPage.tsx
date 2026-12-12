import { useAdminSession } from "@/modules/auth/context/sessionContext";
import { coursesApi,type CourseCategory,type CourseFilters } from "@/modules/courses/services/coursesApi";
import { categorySchema } from "@/modules/courses/validation/courseSchemas";
import { AdminDataTable } from "@/shared/components/data/AdminDataTable";
import { AdminPageHeader } from "@/shared/components/layout/AdminPageHeader";
import { ErrorState,LoadingState } from "@/shared/components/feedback/AsyncState";
import { ConfirmDialog,type ConfirmDialogState } from "@/shared/components/feedback/ConfirmDialog";
import { HorizontalSelectionRow } from "@/shared/components/navigation/HorizontalSelectionRow";
import { DetailLink } from "@/shared/components/navigation/RecordLink";
import { ResponsiveSelect } from "@/shared/components/forms/ResponsiveSelect";
import { StatusPill } from "@/shared/components/records/StatusPill";
import {AdminFormErrors, RequiredMark} from "@/shared/components/forms/AdminFormFields";
import {backendPage} from "@/shared/utils/pagination/backendPage";
import {filterSchema} from "@/shared/validation/filters/filterSchema";
import {useAdminForm} from "@/shared/hooks/forms/useAdminForm";
import { filterSearchParams } from "@/shared/utils/filters/filterSearchParams";
import {formatDate} from "@/shared/utils/dates/formatDate";
import {humanize} from "@/shared/utils/text/humanize";
import { formatMoney } from "@/shared/utils/money/formatMoney";
import { formatDuration } from "@/modules/courses/utils/curriculum/lessonDraft";
import { sameListPage } from "@/shared/utils/pagination/pageTransition";
import { useMutation,useQuery,useQueryClient } from "@tanstack/react-query";
import { BookOpen,FolderTree,Globe2,Plus,Search,Trash2 } from "lucide-react";
import { useState } from "react";
import { Link,useSearchParams } from "react-router-dom";
import { CourseVideoHosts } from "@/modules/courses/components/videoHosts/CourseVideoHosts";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

function flattenCategories(items: CourseCategory[], depth = 0): Array<CourseCategory & { depth: number }> {
  return items.flatMap((item) => [{ ...item, depth }, ...flattenCategories(item.children ?? [], depth + 1)]);
}

function CategoryEditor({ category, categories, busy, canUpdate, canDelete, onSave, onDelete }: { category: CourseCategory; categories: Array<CourseCategory & { depth: number }>; busy: boolean; canUpdate: boolean; canDelete: boolean; onSave: (payload: { name: string; parent_id: number | null; is_active: boolean }) => void; onDelete: () => void }) {
  useT();
  const editorForm = useAdminForm({ initialValues: { name: category.name, parent_id: category.parent_id ? String(category.parent_id) : "", is_active: category.is_active }, enableReinitialize: true, validationSchema: categorySchema, onSubmit: (values) => onSave({ name: values.name.trim(), parent_id: values.parent_id ? Number(values.parent_id) : null, is_active: values.is_active }) });
  const { name, parent_id: parentId, is_active: active } = editorForm.values;
  const setName = (value: string) => void editorForm.setFieldValue("name", value);
  const setParentId = (value: string) => void editorForm.setFieldValue("parent_id", value);
  const setActive = (value: boolean) => void editorForm.setFieldValue("is_active", value);
  return <form className="collection-editor" noValidate onSubmit={editorForm.handleSubmit}>
    <div className="collection-editor__title"><span><strong>{category.name}</strong><small>{category.slug}</small></span><StatusPill value={category.is_active ? "active" : "inactive"} /></div>
    <div className="form-grid">
      <label className="field"><span>{tr("courses:categoryEditor.name")}{" "}<RequiredMark /></span><input disabled={!canUpdate} maxLength={180} onChange={(event) => setName(event.target.value)} value={name} /></label>
      <label className="field"><span>{tr("courses:categoryEditor.parentCategory")}</span><ResponsiveSelect mobileTitle={tr("courses:categoryEditor.selectParentCategory")} disabled={!canUpdate} onChange={(event) => setParentId(event.target.value)} value={parentId}><option value="">{tr("courses:categoryEditor.topLevel")}</option>{categories.filter((option) => option.id !== category.id).map((option) => <option key={option.id} value={option.id}>{"— ".repeat(option.depth)}{option.name}</option>)}</ResponsiveSelect></label>
    </div>
    <label className="checkbox-field"><input checked={active} disabled={!canUpdate} onChange={(event) => setActive(event.target.checked)} type="checkbox" />{" "}{tr("courses:categoryEditor.availableForCourseAssignment")}</label>
    {canUpdate || canDelete ? <div className="button-row">{canUpdate ? <button className="button button--primary button--small" disabled={busy} type="submit">{tr("courses:categoryEditor.save")}</button> : null}{canDelete ? <button aria-label={tr("courses:categoryEditor.delete_4545b2", { name: category.name })} className="button button--secondary button--small" disabled={busy} onClick={onDelete} type="button"><Trash2 size={15} />{" "}{tr("courses:categoryEditor.delete")}</button> : null}</div> : null}
  <AdminFormErrors form={editorForm} /></form>;
}

export function CoursesPage() {
  useT();
  const { can } = useAdminSession();
  const client = useQueryClient();
  const [params, setParams] = useSearchParams();
  const view = params.get("view") === "hosts" ? "hosts" : params.get("view") === "categories" ? "categories" : "courses";
  const filters: CourseFilters = { search: params.get("search") ?? "", status: params.get("status") ?? "", category_id: params.get("category_id") ?? "", page: backendPage(params.get("page")) };
  const draftForm = useAdminForm({ initialValues: filters, enableReinitialize: true, validationSchema: filterSchema(filters), onSubmit: (draft) => apply({ ...draft, page: 1 }) }); const { values: draft, setValues: setDraft } = draftForm;
  const categoryFormik = useAdminForm({ initialValues: { name: "", parent_id: "", is_active: true }, validationSchema: categorySchema, onSubmit: (): void => { createCategory(); } }); const { values: categoryForm, setValues: setCategoryForm } = categoryFormik;
  const [pending, setPending] = useState<{ category: CourseCategory; dialog: ConfirmDialogState } | null>(null);
  const [feedback, setFeedback] = useState("");
  const courses = useQuery({ queryKey: ["admin-courses", filters], placeholderData: sameListPage(["admin-courses", filters]), queryFn: ({ signal }) => coursesApi.list(filters, signal), enabled: view === "courses" });
  const categoryQuery = useQuery({ queryKey: ["course-categories"], queryFn: ({ signal }) => coursesApi.categories(signal), enabled: view !== "hosts" });
  const categories = flattenCategories(categoryQuery.data?.items ?? []);
  const mutation = useMutation({ mutationFn: (run: () => Promise<unknown>) => run(), onSuccess: async () => { setFeedback(tr("courses:coursesPage.changesSaved")); setPending(null); await Promise.all([client.invalidateQueries({ queryKey: ["admin-courses"] }), client.invalidateQueries({ queryKey: ["course-categories"] })]); }, onError: (error: Error) => setFeedback(error.message) });
  const changeView = (next: string) => setParams(next === "courses" ? {} : { view: next });
  const apply = (next: CourseFilters) => setParams(filterSearchParams(next));
  const createCategory = (): void => mutation.mutate(() => coursesApi.createCategory({ name: categoryForm.name.trim(), parent_id: categoryForm.parent_id ? Number(categoryForm.parent_id) : null, is_active: categoryForm.is_active }).then((response) => { setCategoryForm({ name: "", parent_id: "", is_active: true }); return response; }));
  const inspectDelete = async (category: CourseCategory) => {
    setFeedback("");
    try {
      const { dependencies } = await coursesApi.categoryDependencies(category.id);
      if (!dependencies.can_delete) { setFeedback(tr("courses:coursesPage.cannotDeleteItHasChildCategories", { name: category.name, child_categories: dependencies.child_categories, courses: dependencies.courses })); return; }
      setPending({ category, dialog: { title: tr("courses:coursesPage.delete", { name: category.name }), message: tr("courses:coursesPage.theCategoryHasNoDependenciesThis"), confirmLabel: tr("courses:coursesPage.deleteCategory"), tone: "danger" } });
    } catch (error) { setFeedback(error instanceof Error ? error.message : tr("courses:coursesPage.unableToInspectDependencies")); }
  };

  return <>
    <AdminPageHeader filters={view === "courses" ? filters : undefined} eyebrow={tr("courses:coursesPage.learningCatalog")} title={tr("courses:coursesPage.courses")} description={tr("courses:coursesPage.manageCourseContentPublishingAndCategories")} actions={view === "courses" && can("courses.create") ? <Link className="button button--primary" to="/admin/courses/new"><Plus size={17} />{" "}{tr("courses:coursesPage.newCourse")}</Link> : undefined} />
    
    <HorizontalSelectionRow as="nav" selection={view} className="detail-tabs" aria-label={tr("courses:coursesPage.learningCollections")}><button aria-current={view === "courses" ? "page" : undefined} className={`detail-tab ${view === "courses" ? "detail-tab--active" : ""}`} onClick={() => changeView("courses")} type="button"><BookOpen size={16} />{" "}{tr("courses:coursesPage.courses")}</button><button aria-current={view === "categories" ? "page" : undefined} className={`detail-tab ${view === "categories" ? "detail-tab--active" : ""}`} onClick={() => changeView("categories")} type="button"><FolderTree size={16} />{" "}{tr("courses:coursesPage.categories")}</button><button aria-current={view === "hosts" ? "page" : undefined} className={`detail-tab ${view === "hosts" ? "detail-tab--active" : ""}`} onClick={() => changeView("hosts")} type="button"><Globe2 size={16} />{" "}{tr("courses:coursesPage.videoHosts")}</button></HorizontalSelectionRow>
    {feedback ? <p className={feedback === tr("courses:coursesPage.changesSaved") ? "notice" : "form-error"}>{feedback}</p> : null}
    {view === "hosts" ? <CourseVideoHosts canUpdate={can("courses.update")} canDelete={can("courses.delete")} /> : view === "courses" ? <>
      <form className="filter-bar filter-bar--4" noValidate onSubmit={draftForm.handleSubmit}><label className="filter-bar__search"><span>{tr("courses:coursesPage.search")}</span><input placeholder={tr("courses:coursesPage.courseTitle")} value={draft.search} onChange={(event) => setDraft({ ...draft, search: event.target.value })} /></label><label><span>{tr("courses:coursesPage.status")}</span><ResponsiveSelect mobileTitle={tr("courses:coursesPage.filterByCourseStatus")} value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value })}><option value="">{tr("courses:coursesPage.all")}</option>{["draft", "published", "archived"].map((item) => <option key={item} value={item}>{humanize(item)}</option>)}</ResponsiveSelect></label><label><span>{tr("courses:coursesPage.category")}</span><ResponsiveSelect mobileTitle={tr("courses:coursesPage.filterByCourseCategory")} value={draft.category_id} onChange={(event) => setDraft({ ...draft, category_id: event.target.value })}><option value="">{tr("courses:coursesPage.all")}</option>{categories.map((item) => <option key={item.id} value={item.id}>{"— ".repeat(item.depth)}{item.name}</option>)}</ResponsiveSelect></label><button className="button button--primary" type="submit"><Search size={17} />{" "}{tr("courses:coursesPage.apply")}</button></form><AdminFormErrors form={draftForm} />
      {courses.isPending ? <LoadingState label={tr("courses:coursesPage.loadingCourses")} /> : courses.error ? <ErrorState error={courses.error} message={courses.error.message} onRetry={() => void courses.refetch()} /> : <AdminDataTable emptyIcon={BookOpen} label={tr("courses:coursesPage.courses")} items={courses.data.items} rowKey={(course) => course.id} pagination={courses.data.pagination} paginationBusy={courses.isPlaceholderData} onPageChange={(page) => apply({ ...filters, page })} emptyTitle={tr("courses:coursesPage.noCoursesFound")} columns={[{ key: "course", label: tr("courses:coursesPage.course"), render: (course) => <span className="course-list-cell">{course.thumbnail_url ? <img alt="" src={course.thumbnail_url} loading="lazy" decoding="async" /> : <span className="course-list-cell__placeholder"><BookOpen aria-hidden="true" size={18} /></span>}<span><strong>{course.title}</strong><small>{course.category.name}</small></span></span> }, { key: "status", label: tr("courses:coursesPage.status"), render: (course) => <StatusPill value={course.deleted_at ? "deleted" : course.status} /> }, { key: "price", label: tr("courses:coursesPage.price"), render: (course) => course.price_amount ? formatMoney(course.price_amount, course.price_currency) : <span className="status-pill">{tr("courses:courseCreatePage.free")}</span> }, { key: "duration", label: tr("courses:coursesPage.duration"), render: (course) => formatDuration(course.total_duration_seconds) }, { key: "updated", label: tr("courses:coursesPage.updated"), render: (course) => formatDate(course.updated_at, true) }, { key: "action", label: "", render: (course) => <DetailLink  to={`/admin/courses/${course.id}`}>{tr("courses:coursesPage.openEditor")}</DetailLink> }]} />}
    </> : <>
      {categoryQuery.isPending ? <LoadingState label={tr("courses:coursesPage.loadingCategories")} /> : categoryQuery.error ? <ErrorState error={categoryQuery.error} message={categoryQuery.error.message} onRetry={() => void categoryQuery.refetch()} /> : <div className="catalog-layout">{can("courses.create") ? <section className="panel"><h2>{tr("courses:coursesPage.createCategory")}</h2><form className="form-stack" noValidate onSubmit={categoryFormik.handleSubmit}><label className="field"><span>{tr("courses:coursesPage.name")}{" "}<RequiredMark /></span><input maxLength={180} value={categoryForm.name} onChange={(event) => setCategoryForm({ ...categoryForm, name: event.target.value })} /></label><label className="field"><span>{tr("courses:coursesPage.parentCategory")}</span><ResponsiveSelect mobileTitle={tr("courses:coursesPage.selectParentCategory")} value={categoryForm.parent_id} onChange={(event) => setCategoryForm({ ...categoryForm, parent_id: event.target.value })}><option value="">{tr("courses:coursesPage.topLevel")}</option>{categories.map((item) => <option key={item.id} value={item.id}>{"— ".repeat(item.depth)}{item.name}</option>)}</ResponsiveSelect></label><label className="checkbox-field"><input checked={categoryForm.is_active} onChange={(event) => setCategoryForm({ ...categoryForm, is_active: event.target.checked })} type="checkbox" />{" "}{tr("courses:coursesPage.active")}</label><button className="button button--primary" disabled={mutation.isPending} type="submit"><Plus size={16} />{" "}{tr("courses:coursesPage.addCategory")}</button><AdminFormErrors form={categoryFormik} /></form></section> : <section className="panel"><h2>{tr("courses:coursesPage.readOnlyTaxonomy")}</h2><p className="muted">{tr("courses:coursesPage.youCanInspectCourseCategoriesBut")}</p></section>}<section className="collection-grid">{categories.map((category) => <CategoryEditor key={category.id} category={category} categories={categories} busy={mutation.isPending} canUpdate={can("courses.update")} canDelete={can("courses.delete")} onSave={(payload) => mutation.mutate(() => coursesApi.updateCategory(category.id, payload))} onDelete={() => void inspectDelete(category)} />)}</section></div>}
    </>}
    <ConfirmDialog state={pending?.dialog ?? null} reason="" onReasonChange={() => undefined} busy={mutation.isPending} onCancel={() => setPending(null)} onConfirm={() => { if (pending) mutation.mutate(() => coursesApi.removeCategory(pending.category.id)); }} />
  </>;
}
