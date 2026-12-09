import { Form, Formik } from "formik";
import * as yup from "yup";
import {RequiredMark, AdminFormErrors} from "@/shared/components/forms/AdminFormFields";
import {requiredText, positiveId} from "@/shared/validation/filters/filterSchema";
import type { AdminOrganization, OrganizationMutation } from "@/shared/services/generated/types.gen";
import { ApiError } from "@/shared/services/client";
import { organizationsApi } from "@/modules/organizations/services/organizationsApi";
import { ResponsiveSelect } from "@/shared/components/forms/ResponsiveSelect";
import { ReferenceSelect } from "@/shared/components/forms/ReferenceSelect";
import { RegionSelect } from "@/shared/components/locations/LocationSelect";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

const optional = (value: string) => value.trim() || null;
const optionalNumber = (value: string) => value.trim() ? Number(value) : null;
const optionalUrl = yup.string().trim().max(500).test("url", () => tr("organizations:organizationEditForm.enterAValidHttpOrHttps"), (value) => {
  if (!value) return true;
  try { return ["http:", "https:"].includes(new URL(value).protocol); } catch { return false; }
});
const organizationSchema = yup.object({
  name: requiredText(() => tr("organizations:organizationEditForm.name"), 160), tagline: yup.string().max(255), type: yup.string().oneOf(["company", "recruitment_agency"]).required(() => tr("organizations:organizationEditForm.typeIsRequired")),
  industry_id: positiveId(() => tr("organizations:organizationEditForm.industry")).required(() => tr("organizations:organizationEditForm.industryIsRequired")), country_id: positiveId(() => tr("organizations:organizationEditForm.country")),
  size: yup.string().oneOf(["", "1-10", "11-50", "51-200", "201-500", "501-1000", "1001-5000", "5001+"]),
  founded_year: yup.number().transform((value, original) => original === "" ? undefined : value).typeError(() => tr("organizations:organizationEditForm.enterAValidFoundedYear")).integer().min(1800).max(new Date().getFullYear()),
  website: optionalUrl, linkedin_url: optionalUrl, facebook_url: optionalUrl, email: yup.string().trim().email(() => tr("organizations:organizationEditForm.enterAValidEmailAddress")).max(255),
  phone: yup.string().trim().matches(/^\+[1-9][0-9]{7,14}$/, { get message() { return tr("organizations:organizationEditForm.enterAPhoneNumberWithIts"); }, excludeEmptyString: true }),
  city: yup.string().max(120), address: yup.string().max(500), description: yup.string().max(5000),
});

export function OrganizationEditForm({ organization, onSaved }: { organization: AdminOrganization; onSaved: () => Promise<void> }) {
  useT();
  return <Formik
    enableReinitialize
    validationSchema={organizationSchema}
    initialValues={{
      name: organization.name,
      tagline: organization.tagline ?? "",
      type: organization.type,
      industry_id: String(organization.industry_id),
      size: organization.size ?? "",
      founded_year: organization.founded_year ? String(organization.founded_year) : "",
      website: organization.website ?? "",
      linkedin_url: organization.linkedin_url ?? "",
      facebook_url: organization.facebook_url ?? "",
      email: organization.email ?? "",
      phone: organization.phone ?? "",
      country_id: organization.country_id ? String(organization.country_id) : "",
      city: organization.city ?? "",
      address: organization.address ?? "",
      description: organization.description ?? "",
    }}
    onSubmit={async (values, helpers) => {
      helpers.setStatus(undefined);
      const payload: OrganizationMutation = {
        name: values.name.trim(),
        tagline: optional(values.tagline),
        type: values.type,
        industry_id: Number(values.industry_id),
        size: (optional(values.size) as OrganizationMutation["size"]),
        founded_year: optionalNumber(values.founded_year),
        website: optional(values.website),
        linkedin_url: optional(values.linkedin_url),
        facebook_url: optional(values.facebook_url),
        email: optional(values.email),
        phone: optional(values.phone),
        country_id: optionalNumber(values.country_id),
        city: optional(values.city),
        address: optional(values.address),
        description: optional(values.description),
      };
      try {
        await organizationsApi.update(String(organization.id), payload);
        await onSaved();
        helpers.setStatus(tr("organizations:organizationEditForm.organizationProfileSavedVerificationWasReset"));
      } catch (error) {
        if (error instanceof ApiError) {
          helpers.setStatus(error.message);
          Object.entries(error.errors).forEach(([field, messages]) => helpers.setFieldError(field, messages[0]));
        } else helpers.setStatus(tr("organizations:organizationEditForm.theOrganizationProfileCouldNotBe"));
      } finally {
        helpers.setSubmitting(false);
      }
    }}
  >
    {({ values, errors, touched, submitCount, handleChange, handleBlur, isSubmitting, status, setFieldValue, setValues }) => <Form noValidate onBlur={handleBlur} className="edit-form">
      <div className="form-grid">
        <label className="field"><span>{tr("organizations:organizationEditForm.name")}{" "}<RequiredMark /></span><input maxLength={160} name="name" required value={values.name} onChange={handleChange} />{errors.name ? <small className="field-error">{errors.name}</small> : null}</label>
        <label className="field"><span>{tr("organizations:organizationEditForm.type")}{" "}<RequiredMark /></span><ResponsiveSelect required mobileTitle={tr("organizations:organizationEditForm.selectOrganizationType")} name="type" value={values.type} onChange={handleChange}><option value="company">{tr("organizations:organizationEditForm.company")}</option><option value="recruitment_agency">{tr("organizations:organizationEditForm.recruitmentAgency")}</option></ResponsiveSelect></label>
        <label className="field"><span>{tr("organizations:organizationEditForm.industry")}{" "}<RequiredMark /></span><ReferenceSelect type="industries" label={tr("organizations:organizationEditForm.industry")} required value={values.industry_id} onChange={(value) => void setFieldValue("industry_id", value)} />{errors.industry_id ? <small className="field-error">{errors.industry_id}</small> : null}</label>
        <label className="field"><span>{tr("organizations:organizationEditForm.size")}</span><ResponsiveSelect mobileTitle={tr("organizations:organizationEditForm.selectOrganizationSize")} name="size" value={values.size} onChange={handleChange}><option value="">{tr("organizations:organizationEditForm.notSet")}</option>{["1-10", "11-50", "51-200", "201-500", "501-1000", "1001-5000", "5001+"].map((size) => <option key={size}>{size}</option>)}</ResponsiveSelect></label>
        <label className="field form-grid__wide"><span>{tr("organizations:organizationEditForm.tagline")}</span><input maxLength={255} name="tagline" value={values.tagline} onChange={handleChange} /></label>
        <label className="field"><span>{tr("organizations:organizationEditForm.email")}</span><input name="email" type="email" value={values.email} onChange={handleChange} />{errors.email ? <small className="field-error">{errors.email}</small> : null}</label>
        <label className="field"><span>{tr("organizations:organizationEditForm.phone")}</span><input name="phone" placeholder="+201…" value={values.phone} onChange={handleChange} />{errors.phone ? <small className="field-error">{errors.phone}</small> : null}</label>
        <label className="field"><span>{tr("organizations:organizationEditForm.website")}</span><input name="website" type="url" value={values.website} onChange={handleChange} />{errors.website ? <small className="field-error">{errors.website}</small> : null}</label>
        <label className="field"><span>{tr("organizations:organizationEditForm.foundedYear")}</span><input min="1800" max={new Date().getFullYear()} name="founded_year" type="number" value={values.founded_year} onChange={handleChange} /></label>
        <label className="field"><span>{tr("organizations:organizationEditForm.country")}</span><ReferenceSelect type="countries" label={tr("organizations:organizationEditForm.country")} value={values.country_id} onChange={(value) => { if (value !== values.country_id) void setValues({ ...values, country_id: value, city: "" }); }} /></label>
        <label className="field"><span>{tr("organizations:organizationEditForm.governorateRegion")}</span><RegionSelect countryId={values.country_id} value={values.city} onChange={(value) => void setFieldValue("city", value)} /></label>
        <label className="field form-grid__wide"><span>{tr("organizations:organizationEditForm.address")}</span><input maxLength={500} name="address" value={values.address} onChange={handleChange} /></label>
        <label className="field form-grid__wide"><span>{tr("organizations:organizationEditForm.description")}</span><textarea maxLength={5000} name="description" rows={5} value={values.description} onChange={handleChange} /></label>
      </div>
      <AdminFormErrors form={{ errors, touched, submitCount }} />
      {status ? <div className="notice" role="status">{status}</div> : null}
      <div className="button-row"><button className="button button--primary" disabled={isSubmitting} type="submit">{isSubmitting ? tr("organizations:organizationEditForm.saving") : tr("organizations:organizationEditForm.saveOrganizationProfile")}</button></div>
    </Form>}
  </Formik>;
}
