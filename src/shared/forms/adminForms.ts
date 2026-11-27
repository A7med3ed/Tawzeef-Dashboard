import { useFormik, type FormikConfig, type FormikValues } from "formik";
import * as yup from "yup";

export function useAdminForm<T extends FormikValues>(config: FormikConfig<T>) {
  return useFormik<T>({ validateOnBlur: true, validateOnChange: true, ...config });
}

export const requiredText = (label: string, max = 180) => yup.string().trim().required(`${label} is required.`).max(max, `${label} must be at most ${max} characters.`);
export const positiveId = (label: string) => yup.string().matches(/^[1-9]\d*$/, { message: `${label} must be a positive ID.`, excludeEmptyString: true });
export function filterSchema(values: Record<string, unknown>) {
  const fields: Record<string, yup.AnySchema> = {};
  for (const key of Object.keys(values)) {
    if (key === "page") fields[key] = yup.number().integer().min(1).required();
    else if (key.endsWith("_id") && !["job_id", "request_id", "subject_id"].includes(key)) fields[key] = positiveId(key.replaceAll("_", " "));
    else if (["job_id", "request_id", "subject_id"].includes(key)) fields[key] = yup.string().max(100);
    else if (/(_from|_to)$/.test(key)) fields[key] = yup.string().test("date", "Choose a valid filter date.", (value) => !value || /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)));
    else fields[key] = yup.string().max(key === "search" ? 100 : 255, "Filter text is too long.");
  }
  return yup.object(fields).test("range", "The end date must be on or after the start date.", (value) => {
    const range = value as Record<string, unknown>;
    return !range.applied_from || !range.applied_to || String(range.applied_from) <= String(range.applied_to);
  });
}

export function backendPage(value: string | null | undefined) {
  const number = Number(value ?? 1);
  return Number.isSafeInteger(number) && number >= 1 ? number : 1;
}

export { RequiredMark, AdminFormErrors, AdminFormField } from "./AdminFormFields";
