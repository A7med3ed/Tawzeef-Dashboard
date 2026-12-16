import * as yup from "yup";
import { useQuery } from "@tanstack/react-query";
import {requiredText} from "@/shared/validation/filters/filterSchema";
import { coursesApi, type CourseVideoHost } from "../services/coursesApi";
import { tr } from "@/i18n";
import { currencyFractionDigits, fromMinorUnits, maxMinorUnits, toMinorUnits } from "@/shared/utils/money/minorUnits";


const builtInHosts = new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be", "youtube-nocookie.com", "www.youtube-nocookie.com", "vimeo.com", "www.vimeo.com", "player.vimeo.com"]);
const videoUrlSchema = (hosts: CourseVideoHost[]) => requiredText(() => tr("courses:courseSchemas.videoUrl"), 500).test("approved-video", () => tr("courses:videoUrlSchema.useAnHttpsYoutubeOrVimeo"), (value) => {
  if (!value) return true;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port) return false;
    if (builtInHosts.has(url.hostname)) return true;
    const host = hosts.find((item) => item.is_active && item.hostname === url.hostname);
    return Boolean(host && url.pathname !== "/" && (host.mode === "embed" || /\.mp4$/i.test(url.pathname)));
  } catch { return false; }
});
export const durationSchema = yup.number().typeError(() => tr("courses:courseSchemas.enterAWholeNumberDurationBetween")).integer(() => tr("courses:courseSchemas.enterAWholeNumberDurationBetween")).min(1, () => tr("courses:courseSchemas.enterAWholeNumberDurationBetween")).max(2147483647, () => tr("courses:courseSchemas.enterAWholeNumberDurationBetween")).required(() => tr("courses:courseSchemas.durationIsRequired"));
export const rightsReferenceSchema = yup.string().nullable().max(500).when("rights_basis", { is: (value: string) => value !== "owned", then: (schema) => schema.trim().required(() => tr("courses:then.enterTheRequiredVideoRightsReference")), otherwise: (schema) => schema.notRequired() });
const courseLessonSchema = (hosts: CourseVideoHost[]) => yup.object({ title: requiredText(() => tr("courses:courseSchemas.lessonTitle")), description: yup.string().nullable().max(10000), video_url: videoUrlSchema(hosts), duration_seconds: durationSchema, rights_basis: yup.string().oneOf(["owned", "licensed", "creative_commons"]).required(), rights_reference: rightsReferenceSchema });
export const lessonSchema = courseLessonSchema([]);

export function useCourseLessonSchema(enabled = true) {
  const hosts = useQuery({ queryKey: ["course-video-hosts"], queryFn: ({ signal }) => coursesApi.videoHosts(signal), enabled, staleTime: 30_000 });
  return hosts.data ? courseLessonSchema(hosts.data.items) : lessonSchema;
}
/** The price must fit the chosen currency (JPY has no decimals, KWD three). `defaultCurrency` applies when none is chosen. */
export const metadataSchemaFor = (defaultCurrency = "") => yup.object({
  category_id: yup.string().required(() => tr("courses:courseSchemas.categoryIsRequired")),
  title: requiredText(() => tr("courses:courseSchemas.title")),
  description: requiredText(() => tr("courses:courseSchemas.description"), 10000),
  price: yup.string().test("price", function (value) {
    if (!value) return true;
    const currency = (this.parent as { currency?: string }).currency || defaultCurrency;
    if (toMinorUnits(value, currency) !== null) return true;
    return this.createError({
      message: tr("courses:courseSchemas.enterAValidPrice", { digits: currencyFractionDigits(currency), max: String(fromMinorUnits(maxMinorUnits, currency)) }),
    });
  }),
  currency: yup.string().matches(/^[A-Z]{3}$/, { message: () => tr("courses:courseSchemas.chooseACurrency"), excludeEmptyString: true }),
});
export const metadataSchema = metadataSchemaFor();

/** Minor units for a typed price in the given currency; an invalid price counts as 0 (the form blocks it first). */
export function coursePriceAmount(value: string, currency = "") {
  return toMinorUnits(value || "0", currency) ?? 0;
}
export const sectionSchema = yup.object({ title: requiredText(() => tr("courses:courseSchemas.sectionTitle")) });
export const categorySchema = yup.object({ name: requiredText(() => tr("courses:courseSchemas.categoryName")), parent_id: yup.string(), is_active: yup.boolean().required() });
export const thumbnailSchema = yup.mixed<File>().nullable().test("type", () => tr("courses:courseSchemas.chooseAJpgPngOrWebp"), (file) => !file || ["image/jpeg", "image/png", "image/webp"].includes(file.type)).test("size", () => tr("courses:courseSchemas.chooseAJpgPngOrWebp"), (file) => !file || file.size <= 2 * 1024 * 1024);

const hostnamePattern = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{1,62}$/;
/** Mirrors the API's exact-public-hostname rule for custom video hosts. */
export const videoHostSchema = yup.object({
  name: requiredText(() => tr("courses:videoHosts.displayName"), 120),
  hostname: yup.string().trim().lowercase().required(() => tr("courses:videoHosts.hostnameRequired")).max(190)
    .matches(hostnamePattern, { message: () => tr("courses:videoHosts.hostnameInvalid") })
    .test("custom", () => tr("courses:videoHosts.hostnameBuiltIn"), (value) => !value || !builtInHosts.has(value.trim().toLowerCase()))
    .test("public", () => tr("courses:videoHosts.hostnameInvalid"), (value) => !value || !/\.(?:localhost|local|internal|test|invalid|example|onion)$/.test(value.trim().toLowerCase())),
  mode: yup.string().oneOf(["embed", "mp4"]).required(),
  is_active: yup.boolean().required(),
});
