import {
  type ReferenceMutation,
  type ReferenceType,
} from "@/modules/referenceData/services/referenceDataApi";
import { arabCountryCodes } from "@/shared/services/locations/locationCatalog";
import {positiveId, requiredText} from "@/shared/validation/filters/filterSchema";
import * as yup from "yup";

export const hierarchical = new Set<ReferenceType>([
  "industries",
  "job-titles",
]);

export const coded = new Set<ReferenceType>([
  "countries",
  "currencies",
  "salary-options",
]);

export function referenceSchema(type?: ReferenceType) {
  const nameLimit = type && coded.has(type) ? 150 : 255;
  const code =
    type === "countries"
      ? requiredText("ISO country code", 2)
          .length(2, "Use a two-letter ISO country code.")
          .matches(/^[a-zA-Z]{2}$/, "Use a two-letter ISO country code.")
          .test(
            "arab-country",
            "Only Arab-country codes are supported.",
            (value) => !value || arabCountryCodes.includes(value.toUpperCase()),
          )
      : type === "currencies"
        ? requiredText("ISO currency code", 3)
            .length(3, "Use a three-letter ISO currency code.")
            .matches(/^[a-zA-Z]{3}$/, "Use a three-letter ISO currency code.")
        : type === "salary-options"
          ? requiredText("Machine code", 32).matches(
              /^[a-z][a-z0-9_]*$/,
              "Use lowercase letters, numbers and underscores for the machine code.",
            )
          : yup.string();
  return yup.object({
    name_en: requiredText("English name", nameLimit),
    name_ar: requiredText("Arabic name", nameLimit),
    slug: yup
      .string()
      .max(180)
      .matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
        message: "Use lowercase letters, numbers and hyphens for the slug.",
        excludeEmptyString: true,
      }),
    status: yup.string().oneOf(["active", "inactive"]).required(),
    parent_id: positiveId("Parent"),
    code,
    sort_order:
      type === "salary-options"
        ? yup
            .number()
            .integer()
            .min(0)
            .max(65535)
            .required("Sort order is required.")
        : yup.string(),
  });
}

export function buildPayload(
  type: ReferenceType,
  values: {
    name_en: string;
    name_ar: string;
    slug: string;
    status: string;
    parent_id: string;
    code: string;
    sort_order: string;
  },
): ReferenceMutation {
  const payload: ReferenceMutation = {
    name_en: values.name_en.trim(),
    name_ar: values.name_ar.trim(),
    status: values.status,
  };
  if (values.slug.trim()) payload.slug = values.slug.trim();
  if (hierarchical.has(type))
    payload.parent_id = values.parent_id ? Number(values.parent_id) : null;
  if (coded.has(type)) payload.code = values.code.trim();
  if (type === "salary-options")
    payload.sort_order = values.sort_order ? Number(values.sort_order) : 0;
  return payload;
}
