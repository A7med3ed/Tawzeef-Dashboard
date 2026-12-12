import { Image, Trash2, Upload } from "lucide-react";
import { coursesApi, type AdminCourse } from "@/modules/courses/services/coursesApi";
import type { RunMutation } from "@/modules/courses/utils/editor/editorTypes";
import { thumbnailSchema } from "@/modules/courses/validation/courseSchemas";
import { FileInput } from "@/shared/components/forms/FileInput";
import { AdminDetailPanelHeader } from "@/shared/components/layout/AdminDetail";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

export function ThumbnailEditor({ course, busy, run, onError }: { course: AdminCourse; busy: boolean; run: RunMutation; onError: (message: string) => void }) {
  useT();
  return <section className="panel">
    <AdminDetailPanelHeader icon={Image} title={tr("courses:courseDetailPage.thumbnail")} description={tr("courses:courseDetailPage.uploadTheLearnerFacingCourseArtwork")} />
    <div className="thumbnail-picker thumbnail-picker--editor">
      <div className="thumbnail-picker__frame">{course.thumbnail_url ? <img alt={tr("courses:courseDetailPage.thumbnail_661d26", { title: course.title })} src={course.thumbnail_url} loading="lazy" decoding="async" /> : <span><Image aria-hidden="true" size={30} /><small>{tr("courses:thumbnailPicker.noImageYet")}</small></span>}</div>
      <div className="thumbnail-picker__controls">
        <small className="muted">{tr("courses:thumbnailPicker.optionalHint")}</small>
        <label className="button button--secondary button--small"><Upload aria-hidden="true" size={15} />{course.thumbnail_url ? tr("courses:thumbnailPicker.replaceImage") : tr("courses:courseDetailPage.uploadImage")}<FileInput accept="image/jpeg,image/png,image/webp" className="visually-hidden" disabled={busy} onChange={(event) => { const file = event.target.files?.[0]; if (file) void thumbnailSchema.validate(file).then(() => run(() => coursesApi.thumbnail(course.id, file), tr("courses:courseDetailPage.thumbnailUploaded"))).catch((error: Error) => onError(error.message)); }} /></label>
        {course.thumbnail_url ? <button className="button button--secondary button--small" disabled={busy} onClick={() => run(() => coursesApi.removeThumbnail(course.id), tr("courses:courseDetailPage.thumbnailRemoved"))} type="button"><Trash2 aria-hidden="true" size={15} />{tr("courses:courseDetailPage.removeImage")}</button> : null}
      </div>
    </div>
  </section>;
}
