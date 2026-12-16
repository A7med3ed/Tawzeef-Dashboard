import { Lock, Save } from "lucide-react";
import { coursesApi, type AdminCourse, type CourseCategory } from "@/modules/courses/services/coursesApi";
import type { RunMutation } from "@/modules/courses/utils/editor/editorTypes";
import { coursePriceAmount, metadataSchemaFor } from "@/modules/courses/validation/courseSchemas";
import { AdminFormErrors, AdminFormField } from "@/shared/components/forms/AdminFormFields";
import { ResponsiveSelect } from "@/shared/components/forms/ResponsiveSelect";
import { CurrencySelect } from "@/shared/components/forms/CurrencySelect";
import { AdminDetailPanelHeader } from "@/shared/components/layout/AdminDetail";
import { useAdminForm } from "@/shared/hooks/forms/useAdminForm";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";
import { minorUnitsInput } from "@/shared/utils/money/minorUnits";

export function MetadataEditor({ course, categories, busy, run }: { course: AdminCourse; categories: Array<CourseCategory & { depth: number }>; busy: boolean; run: RunMutation }) {
  useT();
  const locked = course.status === "published";
  const form = useAdminForm({
    initialValues: { category_id: String(course.category_id ?? course.category.id), title: course.title, description: course.description, price: minorUnitsInput(course.price_amount ?? 0, course.price_currency ?? ""), currency: course.price_currency ?? "" },
    validationSchema: metadataSchemaFor(course.price_currency ?? ""),
    onSubmit: (values) => run(() => coursesApi.update(course.id, { category_id: Number(values.category_id), title: values.title.trim(), description: values.description.trim(), price_amount: coursePriceAmount(values.price, values.currency || course.price_currency || ""), ...(values.currency ? { price_currency: values.currency } : {}) }), tr("courses:metadataEditor.courseInformationSaved")),
  });
  const { values } = form;
  return <section className="panel">
    <AdminDetailPanelHeader icon={Save} title={tr("courses:metadataEditor.courseInformation")} description={tr("courses:metadataEditor.theCustomerFacingTitleCategoryAnd")} />
    {locked ? <p className="notice course-lock-notice"><Lock aria-hidden="true" size={15} />{tr("courses:metadataEditor.archiveToEdit")}</p> : null}
    <form noValidate onSubmit={form.handleSubmit} className="form-stack">
      <fieldset className="form-grid course-editor-fieldset" disabled={locked || busy}>
        <AdminFormField form={form} name="category_id" label={tr("courses:metadataEditor.category")} required>
          <ResponsiveSelect aria-label={tr("courses:metadataEditor.category")} mobileTitle={tr("courses:metadataEditor.selectCourseCategory")} value={values.category_id} onChange={(event) => void form.setFieldValue("category_id", event.target.value)}>{categories.filter((item) => item.is_active || item.id === Number(values.category_id)).map((item) => <option key={item.id} value={item.id}>{"— ".repeat(item.depth)}{item.name}</option>)}</ResponsiveSelect>
        </AdminFormField>
        <AdminFormField form={form} name="price" label={tr("courses:metadataEditor.price", { value: values.currency ? ` (${values.currency})` : "" })} hint={tr("courses:courseCreatePage.leaveEmptyForFree")}>
          <input inputMode="decimal" aria-label={tr("courses:metadataEditor.coursePrice")} placeholder={tr("courses:courseCreatePage.pricePlaceholder")} value={values.price} onChange={(event) => void form.setFieldValue("price", event.target.value)} />
        </AdminFormField>
        <AdminFormField form={form} name="currency" label={tr("courses:metadataEditor.currency")}>
          <CurrencySelect label={tr("courses:metadataEditor.currency")} value={values.currency} onChange={(code) => void form.setFieldValue("currency", code)} />
        </AdminFormField>
        <AdminFormField form={form} name="title" label={tr("courses:metadataEditor.title")} required wide>
          <input maxLength={180} value={values.title} onChange={(event) => void form.setFieldValue("title", event.target.value)} />
        </AdminFormField>
        <AdminFormField form={form} name="description" label={tr("courses:metadataEditor.courseSummary")} required wide>
          <textarea maxLength={10000} rows={6} value={values.description} onChange={(event) => void form.setFieldValue("description", event.target.value)} />
        </AdminFormField>
      </fieldset>
      {!locked ? <div className="button-row"><button className="button button--primary" disabled={busy || !form.dirty} type="submit"><Save aria-hidden="true" size={16} />{tr("courses:metadataEditor.saveInformation")}</button></div> : null}
      <AdminFormErrors form={form} />
    </form>
  </section>;
}
