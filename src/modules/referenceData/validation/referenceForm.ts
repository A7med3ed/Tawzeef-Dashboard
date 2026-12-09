import {
  type ReferenceMutation,
  type ReferenceType,
} from "@/modules/referenceData/services/referenceDataApi";
import {positiveId, requiredText} from "@/shared/validation/filters/filterSchema";
import * as yup from "yup";
import { tr } from "@/i18n";

const regionNames = new Intl.DisplayNames(["en"], { type: "region", fallback: "none" });
/** The server holds the authoritative ISO list; this only catches codes that are not regions at all. */
const isKnownRegion = (code: string) => {
  try {
    return Boolean(regionNames.of(code));
  } catch {
    return false;
  }
};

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
      ? requiredText(() => tr("referenceData:referenceSchema.isoCountryCode"), 2)
          .length(2, () => tr("referenceData:referenceSchema.useATwoLetterIsoCountry"))
          .matches(/^[a-zA-Z]{2}$/, () => tr("referenceData:referenceSchema.useATwoLetterIsoCountry"))
          .test(
            "iso-country",
            () => tr("referenceData:referenceSchema.unknownCountryCode"),
            (value) => !value || isKnownRegion(value.toUpperCase()),
          )
      : type === "currencies"
        ? requiredText(() => tr("referenceData:referenceSchema.isoCurrencyCode"), 3)
            .length(3, () => tr("referenceData:referenceSchema.useAThreeLetterIsoCurrency"))
            .matches(/^[a-zA-Z]{3}$/, () => tr("referenceData:referenceSchema.useAThreeLetterIsoCurrency"))
        : type === "salary-options"
          ? requiredText(() => tr("referenceData:referenceSchema.machineCode"), 32).matches(
              /^[a-z][a-z0-9_]*$/,
              () => tr("referenceData:referenceSchema.useLowercaseLettersNumbersAndUnderscores"),
            )
          : yup.string();
  return yup.object({
    name_en: requiredText(() => tr("referenceData:referenceSchema.englishName"), nameLimit),
    name_ar: requiredText(() => tr("referenceData:referenceSchema.arabicName"), nameLimit),
    slug: yup
      .string()
      .max(180)
      .matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
        message: tr("referenceData:referenceSchema.useLowercaseLettersNumbersAndHyphens"),
        excludeEmptyString: true,
      }),
    status: yup.string().oneOf(["active", "inactive"]).required(),
    parent_id: positiveId(() => tr("referenceData:referenceEditor.parent")),
    code,
    sort_order:
      type === "salary-options"
        ? yup
            .number()
            .integer()
            .min(0)
            .max(65535)
            .required(() => tr("referenceData:referenceSchema.sortOrderIsRequired"))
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
