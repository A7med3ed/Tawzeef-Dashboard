import * as yup from "yup";
import { tr } from "@/i18n";
export type FieldLabel = string | (() => string);
export const fieldLabel = (label: FieldLabel) => (typeof label === "function" ? label() : label);
export const requiredText = (label: FieldLabel, max = 180) => yup.string().trim().required(() => tr("ui:requiredText.isRequired", { label: fieldLabel(label) })).max(max, () => tr("ui:requiredText.mustBeAtMostCharacters", { label: fieldLabel(label), max: max }));
export const positiveId = (label?: FieldLabel) => yup.string().matches(/^[1-9]\d*$/, { message: () => (label ? tr("ui:positiveId.mustBeAPositiveId", { label: fieldLabel(label) }) : tr("ui:positiveId.generic")), excludeEmptyString: true });
export function filterSchema(values: Record<string, unknown>) {
  const fields: Record<string, yup.AnySchema> = {};
  for (const key of Object.keys(values)) {
    if (key === "page") fields[key] = yup.number().integer().min(1).required();
    else if (key.endsWith("_id") && !["job_id", "request_id", "subject_id"].includes(key)) fields[key] = positiveId();
    else if (["job_id", "request_id", "subject_id"].includes(key)) fields[key] = yup.string().max(100);
    else if (/(_from|_to)$/.test(key)) fields[key] = yup.string().test("date", () => tr("ui:filterSchema.chooseAValidFilterDate"), (value) => !value || /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)));
    else fields[key] = yup.string().max(key === "search" ? 100 : 255, () => tr("ui:filterSchema.filterTextIsTooLong"));
  }
  return yup.object(fields).test("range", () => tr("ui:filterSchema.theEndDateMustBeOn"), (value) => {
    const range = value as Record<string, unknown>;
    return !range.applied_from || !range.applied_to || String(range.applied_from) <= String(range.applied_to);
  });
}
