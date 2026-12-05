import * as yup from "yup";
import { useQuery } from "@tanstack/react-query";
import {requiredText} from "@/shared/validation/filters/filterSchema";
import { coursesApi, type CourseVideoHost } from "../services/coursesApi";

const builtInHosts = new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be", "youtube-nocookie.com", "www.youtube-nocookie.com", "vimeo.com", "www.vimeo.com", "player.vimeo.com"]);
const videoUrlSchema = (hosts: CourseVideoHost[]) => requiredText("Video URL", 500).test("approved-video", "Use an HTTPS YouTube or Vimeo URL or an enabled custom video host.", (value) => {
  if (!value) return true;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port) return false;
    if (builtInHosts.has(url.hostname)) return true;
    const host = hosts.find((item) => item.is_active && item.hostname === url.hostname);
    return Boolean(host && url.pathname !== "/" && (host.mode === "embed" || /\.mp4$/i.test(url.pathname)));
  } catch { return false; }
});
export const durationSchema = yup.number().typeError("Enter a whole-number duration between 1 and 86400 seconds.").integer("Enter a whole-number duration between 1 and 86400 seconds.").min(1, "Enter a whole-number duration between 1 and 86400 seconds.").max(86400, "Enter a whole-number duration between 1 and 86400 seconds.").required("Duration is required.");
export const rightsReferenceSchema = yup.string().nullable().max(500).when("rights_basis", { is: (value: string) => value !== "owned", then: (schema) => schema.trim().required("Enter the required video rights reference."), otherwise: (schema) => schema.notRequired() });
const courseLessonSchema = (hosts: CourseVideoHost[]) => yup.object({ title: requiredText("Lesson title"), description: yup.string().nullable().max(10000), video_url: videoUrlSchema(hosts), duration_seconds: durationSchema, rights_basis: yup.string().oneOf(["owned", "licensed", "creative_commons"]).required(), rights_reference: rightsReferenceSchema });
export const lessonSchema = courseLessonSchema([]);

export function useCourseLessonSchema(enabled = true) {
  const hosts = useQuery({ queryKey: ["course-video-hosts"], queryFn: ({ signal }) => coursesApi.videoHosts(signal), enabled, staleTime: 30_000 });
  return hosts.data ? courseLessonSchema(hosts.data.items) : lessonSchema;
}
export const metadataSchema = yup.object({
  category_id: yup.string().required("Category is required."),
  title: requiredText("Title"),
  description: requiredText("Description", 10000),
  price: yup.string().matches(/^\d{1,6}(?:\.\d{1,2})?$/, {
    message: "Enter a price up to 999999.99 with at most two decimal places.",
    excludeEmptyString: true,
  }),
});

export function coursePriceAmount(value: string) {
  const [whole, decimal = ""] = value.split(".");
  return Number(whole || "0") * 100 + Number(decimal.padEnd(2, "0"));
}
export const sectionSchema = yup.object({ title: requiredText("Section title") });
export const categorySchema = yup.object({ name: requiredText("Category name"), parent_id: yup.string(), is_active: yup.boolean().required() });
export const thumbnailSchema = yup.mixed<File>().nullable().test("type", "Choose a JPG, PNG or WebP image no larger than 2 MB.", (file) => !file || ["image/jpeg", "image/png", "image/webp"].includes(file.type)).test("size", "Choose a JPG, PNG or WebP image no larger than 2 MB.", (file) => !file || file.size <= 2 * 1024 * 1024);
