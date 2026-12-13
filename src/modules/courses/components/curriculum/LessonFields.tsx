import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, CircleAlert, Clock3, Link2 } from "lucide-react";
import type { FormikProps } from "formik";
import { coursesApi } from "@/modules/courses/services/coursesApi";
import { detectVideoSource, formatDuration, joinDuration, rightsBases, rightsLabel, splitDuration, type LessonDraft } from "@/modules/courses/utils/curriculum/lessonDraft";
import { AdminFormField } from "@/shared/components/forms/AdminFormFields";
import { ResponsiveSelect } from "@/shared/components/forms/ResponsiveSelect";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

function VideoSourceHint({ url }: { url: string }) {
  const hosts = useQuery({ queryKey: ["course-video-hosts"], queryFn: ({ signal }) => coursesApi.videoHosts(signal), staleTime: 30_000 });
  const source = detectVideoSource(url, hosts.data?.items ?? []);
  if (source.kind === "empty") return <small className="video-source">{tr("courses:lessonFields.pasteAYoutubeVimeoOrApprovedLink")}</small>;
  if (source.kind === "unsupported") return <small className="video-source video-source--invalid"><CircleAlert aria-hidden="true" size={14} />{tr("courses:lessonFields.notAnApprovedVideoSource")}</small>;
  const name = source.kind === "youtube" ? tr("courses:videoSource.youtube") : source.kind === "vimeo" ? tr("courses:videoSource.vimeo") : source.host ?? tr("courses:videoSource.customHost");
  return <small className="video-source video-source--valid"><CheckCircle2 aria-hidden="true" size={14} />{tr("courses:lessonFields.playsWith", { name })}</small>;
}

/** The single lesson form used by the create flow and the course editor. */
export function LessonFields({ form, disabled = false }: { form: Pick<FormikProps<LessonDraft>, "values" | "errors" | "touched" | "submitCount" | "setFieldValue">; disabled?: boolean }) {
  useT();
  const { values } = form;
  const set = (name: keyof LessonDraft, value: LessonDraft[keyof LessonDraft]) => void form.setFieldValue(name, value);
  const duration = splitDuration(values.duration_seconds);
  return <fieldset className="lesson-fields" disabled={disabled}>
    <AdminFormField form={form} name="title" label={tr("courses:lessonFields.lessonTitle")} required wide>
      <input maxLength={180} placeholder={tr("courses:lessonFields.lessonTitlePlaceholder")} value={values.title} onChange={(event) => set("title", event.target.value)} />
    </AdminFormField>
    <AdminFormField form={form} name="video_url" label={tr("courses:lessonFields.videoLink")} required wide>
      <span className="input-with-icon"><Link2 aria-hidden="true" size={16} /><input type="url" inputMode="url" maxLength={500} placeholder={tr("courses:courseCreatePage.httpsWwwYoutubeComWatchV")} value={values.video_url} onChange={(event) => set("video_url", event.target.value)} /></span>
      <VideoSourceHint url={values.video_url} />
    </AdminFormField>
    <AdminFormField form={form} name="duration_seconds" label={tr("courses:lessonFields.duration")} required>
      <span className="duration-input">
        <span><input aria-label={tr("courses:lessonFields.durationHours")} inputMode="numeric" type="number" min={0} step={1} placeholder="0" value={duration.hours} onChange={(event) => set("duration_seconds", joinDuration(event.target.value, duration.minutes, duration.seconds))} /><small>{tr("courses:lessonFields.hr")}</small></span>
        <span><input aria-label={tr("courses:lessonFields.durationMinutes")} inputMode="numeric" type="number" min={0} max={59} step={1} placeholder="0" value={duration.minutes} onChange={(event) => set("duration_seconds", joinDuration(duration.hours, event.target.value, duration.seconds))} /><small>{tr("courses:lessonFields.min")}</small></span>
        <span><input aria-label={tr("courses:lessonFields.durationSeconds")} inputMode="numeric" type="number" min={0} max={59} step={1} placeholder="0" value={duration.seconds} onChange={(event) => set("duration_seconds", joinDuration(duration.hours, duration.minutes, event.target.value))} /><small>{tr("courses:lessonFields.sec")}</small></span>
        {typeof values.duration_seconds === "number" && values.duration_seconds > 0 ? <small className="duration-input__total"><Clock3 aria-hidden="true" size={13} />{formatDuration(values.duration_seconds)}</small> : null}
      </span>
    </AdminFormField>
    <AdminFormField form={form} name="rights_basis" label={tr("courses:lessonFields.videoRights")} required>
      <ResponsiveSelect aria-label={tr("courses:lessonFields.videoRights")} mobileTitle={tr("courses:lessonFields.videoRights")} value={values.rights_basis} onChange={(event) => set("rights_basis", event.target.value)}>{rightsBases.map((item) => <option key={item} value={item}>{rightsLabel(item)}</option>)}</ResponsiveSelect>
    </AdminFormField>
    {values.rights_basis !== "owned" ? <AdminFormField form={form} name="rights_reference" label={tr("courses:lessonFields.licenseReference")} hint={tr("courses:lessonFields.licenseReferenceHint")} required wide>
      <input maxLength={500} placeholder={tr("courses:lessonFields.licenseReferencePlaceholder")} value={values.rights_reference} onChange={(event) => set("rights_reference", event.target.value)} />
    </AdminFormField> : null}
    <AdminFormField form={form} name="description" label={tr("courses:lessonFields.whatThisLessonCovers")} hint={tr("courses:lessonFields.optional")} wide>
      <textarea rows={3} maxLength={10000} value={values.description} onChange={(event) => set("description", event.target.value)} />
    </AdminFormField>
  </fieldset>;
}
