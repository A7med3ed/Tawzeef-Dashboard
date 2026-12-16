import { CurrencySelect } from "@/shared/components/forms/CurrencySelect";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, BookOpen, Check, Clock3, Image, Layers, ListChecks, Rocket, Save } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import * as yup from "yup";
import { useAdminSession } from "@/modules/auth/context/sessionContext";
import { CurriculumBuilder, type BuilderEditing } from "@/modules/courses/components/builder/CurriculumBuilder";
import { ThumbnailPicker } from "@/modules/courses/components/builder/ThumbnailPicker";
import { useCourseCreation, type CourseDetailsDraft } from "@/modules/courses/hooks/creation/useCourseCreation";
import { coursesApi, type CourseCategory } from "@/modules/courses/services/coursesApi";
import { curriculumIssues, lessonCount, totalDuration, type DraftSection } from "@/modules/courses/utils/curriculum/draftCurriculum";
import { formatDuration } from "@/modules/courses/utils/curriculum/lessonDraft";
import { coursePriceAmount, metadataSchemaFor } from "@/modules/courses/validation/courseSchemas";
import { ErrorState, LoadingState } from "@/shared/components/feedback/AsyncState";
import { AdminFormField } from "@/shared/components/forms/AdminFormFields";
import { ResponsiveSelect } from "@/shared/components/forms/ResponsiveSelect";
import { AdminDetailPanelHeader } from "@/shared/components/layout/AdminDetail";
import { AdminPageHeader } from "@/shared/components/layout/AdminPageHeader";
import { BackLink, DetailLink } from "@/shared/components/navigation/RecordLink";
import { useAdminForm } from "@/shared/hooks/forms/useAdminForm";
import { formatMoney } from "@/shared/utils/money/formatMoney";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

type StepId = "details" | "curriculum" | "review";

function flatten(items: CourseCategory[], depth = 0): Array<CourseCategory & { depth: number }> {
  return items.flatMap((item) => [{ ...item, depth }, ...flatten(item.children ?? [], depth + 1)]);
}

const stepCopy = (id: StepId) => id === "details"
  ? { title: tr("courses:courseCreatePage.courseDetails"), description: tr("courses:courseCreatePage.detailsStepDescription"), icon: BookOpen }
  : id === "curriculum"
    ? { title: tr("courses:courseCreatePage.curriculum"), description: tr("courses:courseCreatePage.curriculumStepDescription"), icon: Layers }
    : { title: tr("courses:courseCreatePage.reviewAndCreate"), description: tr("courses:courseCreatePage.checkEverythingBeforeCreatingYourDraft"), icon: ListChecks };

export function CourseCreatePage() {
  useT();
  const { can } = useAdminSession();
  const canBuildContent = can("courses.update");
  const canPublish = canBuildContent && can("courses.publish");
  const steps: StepId[] = canBuildContent ? ["details", "curriculum", "review"] : ["details", "review"];
  const [stepIndex, setStepIndex] = useState(0);
  const [thumbnail, setThumbnail] = useState<File | null>(null);
  const [fileError, setFileError] = useState("");
  const [sections, setSections] = useState<DraftSection[]>([]);
  const [editing, setEditing] = useState<BuilderEditing>(null);
  const [issues, setIssues] = useState<string[]>([]);
  const [publish, setPublish] = useState(false);
  const creation = useCourseCreation(canBuildContent);
  const categoriesQuery = useQuery({ queryKey: ["course-categories"], queryFn: ({ signal }) => coursesApi.categories(signal) });
  const hostsQuery = useQuery({ queryKey: ["course-video-hosts"], queryFn: ({ signal }) => coursesApi.videoHosts(signal), staleTime: 30_000, enabled: canBuildContent });
  const categories = flatten(categoriesQuery.data?.items ?? []).filter((item) => item.is_active);
  const currency = hostsQuery.data?.currency;
  const step = steps[stepIndex] ?? "details";
  const copy = stepCopy(step);
  const locked = creation.pending || Boolean(creation.savedCourseId);

  const detailsSchema = metadataSchemaFor(currency ?? "").shape({ category_id: yup.string().required(() => tr("courses:courseCreatePage.categoryIsRequired")).oneOf(categories.map((item) => String(item.id)), () => tr("courses:courseCreatePage.chooseAnActiveCategory")) });
  const detailsForm = useAdminForm<CourseDetailsDraft>({
    initialValues: { category_id: "", title: "", description: "", price: "", currency: "" },
    validationSchema: detailsSchema,
    onSubmit: () => go(stepIndex + 1),
  });
  const details = detailsForm.values;
  const category = categories.find((item) => String(item.id) === details.category_id);
  const priceCurrency = details.currency || currency;
  const price = coursePriceAmount(details.price || "0", priceCurrency ?? "");
  const priceText = price > 0 ? formatMoney(price, priceCurrency) : tr("courses:courseCreatePage.free");

  function go(next: number) { setIssues([]); setStepIndex(Math.max(0, Math.min(steps.length - 1, next))); }
  const continueFromCurriculum = () => {
    const problems = curriculumIssues(sections, Boolean(editing));
    setIssues(problems);
    if (!problems.length) go(stepIndex + 1);
  };
  const create = () => {
    if (locked && !creation.savedCourseId) return;
    if (creation.requiresEditor) return;
    void creation.create({ details: { ...details, currency: details.price.trim() ? details.currency || currency || "" : details.currency }, thumbnail: canBuildContent ? thumbnail : null, sections: canBuildContent ? sections : [], publish: canPublish && publish }).catch(() => undefined);
  };

  if (categoriesQuery.isPending) return <LoadingState layout="form" label={tr("courses:courseCreatePage.loadingCourseCategories")} />;
  if (categoriesQuery.error) return <ErrorState error={categoriesQuery.error} message={categoriesQuery.error.message} onRetry={() => void categoriesQuery.refetch()} />;

  const progressPercent = creation.progress.total ? Math.round((creation.progress.done / creation.progress.total) * 100) : 0;

  return <div className="record-detail course-wizard">
    <AdminPageHeader eyebrow={tr("courses:courseCreatePage.learningCatalog")} title={tr("courses:courseCreatePage.createCourse")} description={tr("courses:courseCreatePage.createCourseDescription")} actions={<BackLink to="/admin/courses">{tr("courses:courseCreatePage.backToCatalog")}</BackLink>} />
    <ol className="course-wizard__steps" style={{ ["--wizard-steps" as string]: steps.length }} aria-label={tr("courses:courseCreatePage.courseCreationProgress")}>{steps.map((id, index) => {
      const item = stepCopy(id);
      return <li key={id} className={index === stepIndex ? "is-current" : index < stepIndex ? "is-complete" : ""} aria-current={index === stepIndex ? "step" : undefined}><span className="course-wizard__step-number">{index < stepIndex ? <Check aria-hidden="true" size={16} /> : index + 1}</span><span className="course-wizard__step-text"><strong>{item.title}</strong><small>{item.description}</small></span></li>;
    })}</ol>
    <div className="application-detail-layout">
      <section className="panel application-detail-main">
        <AdminDetailPanelHeader icon={copy.icon} eyebrow={tr("courses:courseCreatePage.stepOf", { value: stepIndex + 1, length: steps.length })} title={copy.title} description={copy.description} />

        {step === "details" ? <form noValidate onSubmit={detailsForm.handleSubmit} aria-label={copy.title} className="form-stack">
          <div className={canBuildContent ? "course-details-layout" : undefined}>
            <div className="form-grid">
              <AdminFormField form={detailsForm} name="category_id" label={tr("courses:courseCreatePage.category")} required wide>
                <ResponsiveSelect aria-label={tr("courses:courseCreatePage.category")} mobileTitle={tr("courses:courseCreatePage.selectCourseCategory")} value={details.category_id} onChange={(event) => void detailsForm.setFieldValue("category_id", event.target.value)}><option value="">{tr("courses:courseCreatePage.selectCategory")}</option>{categories.map((item) => <option key={item.id} value={item.id}>{"— ".repeat(item.depth)}{item.name}</option>)}</ResponsiveSelect>
              </AdminFormField>
              <AdminFormField form={detailsForm} name="title" label={tr("courses:courseCreatePage.title")} hint={tr("courses:courseCreatePage.characters", { length: details.title.length, max: 180 })} required wide>
                <input maxLength={180} placeholder={tr("courses:courseCreatePage.eGIntroductionToProductDesign")} value={details.title} onChange={(event) => void detailsForm.setFieldValue("title", event.target.value)} />
              </AdminFormField>
              <AdminFormField form={detailsForm} name="description" label={tr("courses:courseCreatePage.whatLearnersWillGain")} hint={tr("courses:courseCreatePage.descriptionHint")} required wide>
                <textarea rows={6} maxLength={10000} placeholder={tr("courses:courseCreatePage.whatWillLearnersAchieveInThis")} value={details.description} onChange={(event) => void detailsForm.setFieldValue("description", event.target.value)} />
              </AdminFormField>
              <AdminFormField form={detailsForm} name="price" label={tr("courses:courseCreatePage.price")} hint={tr("courses:courseCreatePage.leaveEmptyForFree")}>
                <span className="input-with-prefix">{priceCurrency ? <span aria-hidden="true">{priceCurrency}</span> : null}<input inputMode="decimal" placeholder={tr("courses:courseCreatePage.pricePlaceholder")} value={details.price} onChange={(event) => void detailsForm.setFieldValue("price", event.target.value)} /></span>
              </AdminFormField>
              <AdminFormField form={detailsForm} name="currency" label={tr("courses:courseCreatePage.currency")}>
                <CurrencySelect label={tr("courses:courseCreatePage.currency")} value={priceCurrency ?? ""} onChange={(code) => void detailsForm.setFieldValue("currency", code)} />
              </AdminFormField>
            </div>
            {canBuildContent ? <ThumbnailPicker file={thumbnail} onChange={setThumbnail} error={fileError} onError={setFileError} /> : null}
          </div>
          {!categories.length ? <p className="notice">{tr("courses:courseCreatePage.createAnActiveCategoryInThe")}</p> : null}
          <div className="course-wizard__actions"><span />
            <button className="button button--primary" disabled={!categories.length || Boolean(fileError)} type="submit">{tr("courses:courseCreatePage.next")}<ArrowRight aria-hidden="true" size={16} /></button>
          </div>
        </form> : null}

        {step === "curriculum" ? <div role="form" aria-label={copy.title} className="form-stack">
          <CurriculumBuilder sections={sections} onChange={(next) => { setSections(next); setIssues([]); }} editing={editing} onEditingChange={setEditing} />
          {issues.length ? <ErrorState variant="inline" message={<>{issues.map((issue) => <p key={issue}>{issue}</p>)}</>} className="form-error" /> : null}
          <div className="course-wizard__actions">
            <button className="button button--secondary" onClick={() => go(stepIndex - 1)} type="button"><ArrowLeft aria-hidden="true" size={16} />{tr("courses:courseCreatePage.previous")}</button>
            <button className="button button--primary" onClick={continueFromCurriculum} type="button">{tr("courses:courseCreatePage.next")}<ArrowRight aria-hidden="true" size={16} /></button>
          </div>
        </div> : null}

        {step === "review" ? <form noValidate aria-label={copy.title} className="form-stack" onSubmit={(event) => { event.preventDefault(); create(); }}>
          <article className="course-review-card">
            {thumbnail ? <ThumbnailPreview file={thumbnail} /> : <span className="course-review-card__placeholder"><Image aria-hidden="true" size={30} /></span>}
            <div>
              <p className="eyebrow">{category?.name}</p>
              <h3>{details.title}</h3>
              <p className="pre-wrap">{details.description}</p>
              <div className="course-review-card__facts"><span className="status-pill">{priceText}</span>{canBuildContent ? <><span><Layers aria-hidden="true" size={14} />{tr("courses:curriculumBuilder.sectionCount", { count: sections.length })}</span><span><BookOpen aria-hidden="true" size={14} />{tr("courses:curriculumBuilder.lessonCount", { count: lessonCount(sections) })}</span><span><Clock3 aria-hidden="true" size={14} />{formatDuration(totalDuration(sections))}</span></> : null}</div>
            </div>
          </article>
          {canBuildContent ? <ol className="course-outline" aria-label={tr("courses:courseCreatePage.draftSectionsAndLessons")}>{sections.map((section, index) => <li key={section.key}>
            <div className="course-outline__section"><span className="course-section__number">{index + 1}</span><strong>{section.title}</strong>{!locked ? <button className="text-link" onClick={() => go(steps.indexOf("curriculum"))} type="button">{tr("courses:courseCreatePage.edit")}</button> : null}</div>
            <ol>{section.lessons.map((lesson) => <li key={lesson.key}><span>{lesson.title}</span><small>{formatDuration(Number(lesson.duration_seconds || 0))}</small></li>)}</ol>
          </li>)}</ol> : <p className="notice">{tr("courses:courseCreatePage.addingLessonsAndArtworkRequiresCourse")}</p>}
          {canPublish ? <label className="checkbox-field course-publish-choice"><input checked={publish} disabled={locked} onChange={(event) => setPublish(event.target.checked)} type="checkbox" /><span><strong>{tr("courses:courseCreatePage.publishWhenCreated")}</strong><small>{tr("courses:courseCreatePage.publishWhenCreatedHint")}</small></span></label> : <p className="muted">{tr("courses:courseCreatePage.savedAsDraftHint")}</p>}
          {creation.pending || (creation.error && creation.progress.total) ? <div className="course-save-progress" aria-live="polite"><div><span>{creation.progress.label}</span><small>{creation.progress.done}/{creation.progress.total}</small></div><progress max={100} value={progressPercent} aria-label={tr("courses:courseCreatePage.savingProgress")} /></div> : null}
          {creation.error ? <ErrorState variant="inline" message={<>{creation.error.message}</>} className="form-error" /> : null}
          {creation.savedCourseId && creation.error ? <p className="notice">{tr("courses:courseCreatePage.yourDraftHasBeenSaved", { value: creation.requiresEditor ? tr("courses:courseCreatePage.continueInTheEditor") : tr("courses:courseCreatePage.retryTheRemainingStepsOr") })}<DetailLink to={`/admin/courses/${creation.savedCourseId}`}>{tr("courses:courseCreatePage.openSavedDraft")}</DetailLink></p> : null}
          <div className="course-wizard__actions">
            <button className="button button--secondary" disabled={locked} onClick={() => go(stepIndex - 1)} type="button"><ArrowLeft aria-hidden="true" size={16} />{tr("courses:courseCreatePage.previous")}</button>
            <button className="button button--primary" disabled={creation.pending || creation.requiresEditor} type="submit">{canPublish && publish ? <Rocket aria-hidden="true" size={16} /> : <Save aria-hidden="true" size={16} />}{creation.pending ? tr("courses:courseCreatePage.creating") : creation.savedCourseId ? tr("courses:courseCreatePage.retryRemainingSteps") : canPublish && publish ? tr("courses:courseCreatePage.createAndPublish") : tr("courses:courseCreatePage.createDraftCourse")}</button>
          </div>
        </form> : null}
      </section>
      <aside className="application-detail-side"><section className="panel course-summary-panel">
        <AdminDetailPanelHeader icon={BookOpen} title={tr("courses:courseCreatePage.yourCourse")} description={tr("courses:courseCreatePage.youCanReturnToEarlierSteps")} />
        <dl className="detail-list">
          <div><dt>{tr("courses:courseCreatePage.title")}</dt><dd>{details.title || tr("courses:courseCreatePage.notSetYet")}</dd></div>
          <div><dt>{tr("courses:courseCreatePage.category")}</dt><dd>{category?.name ?? tr("courses:courseCreatePage.notSelected")}</dd></div>
          <div><dt>{tr("courses:courseCreatePage.price")}</dt><dd>{priceText}</dd></div>
          {canBuildContent ? <><div><dt>{tr("courses:courseCreatePage.sections")}</dt><dd>{sections.length}</dd></div><div><dt>{tr("courses:courseCreatePage.lessons")}</dt><dd>{lessonCount(sections)}</dd></div><div><dt>{tr("courses:courseCreatePage.learningTime")}</dt><dd>{formatDuration(totalDuration(sections))}</dd></div></> : null}
          <div><dt>{tr("courses:courseCreatePage.status")}</dt><dd>{canPublish && publish ? tr("courses:courseCreatePage.publishedOnCreate") : tr("courses:courseCreatePage.draft")}</dd></div>
        </dl>
      </section></aside>
    </div>
  </div>;
}

function ThumbnailPreview({ file }: { file: File }) {
  const url = useMemo(() => typeof URL.createObjectURL === "function" ? URL.createObjectURL(file) : "", [file]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  return url ? <img alt="" className="course-review-card__image" src={url} /> : <span className="course-review-card__placeholder"><Image aria-hidden="true" size={30} /></span>;
}
