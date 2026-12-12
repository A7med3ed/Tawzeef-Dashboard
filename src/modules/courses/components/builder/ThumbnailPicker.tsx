import { ImagePlus, Trash2 } from "lucide-react";
import { useEffect, useMemo } from "react";
import { thumbnailSchema } from "@/modules/courses/validation/courseSchemas";
import { ErrorState } from "@/shared/components/feedback/AsyncState";
import { FileInput } from "@/shared/components/forms/FileInput";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

/** Optional course artwork with a live preview of how the card image will look. */
export function ThumbnailPicker({ file, onChange, error, onError }: { file: File | null; onChange: (file: File | null) => void; error: string; onError: (message: string) => void }) {
  useT();
  const preview = useMemo(() => file && typeof URL.createObjectURL === "function" ? URL.createObjectURL(file) : null, [file]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  return <div className="thumbnail-picker">
    <div className="thumbnail-picker__frame">{preview ? <img alt={tr("courses:thumbnailPicker.preview")} src={preview} /> : <span><ImagePlus aria-hidden="true" size={30} /><small>{tr("courses:thumbnailPicker.noImageYet")}</small></span>}</div>
    <div className="thumbnail-picker__controls">
      <strong>{tr("courses:thumbnailPicker.courseImage")}</strong>
      <small className="muted">{tr("courses:thumbnailPicker.optionalHint")}</small>
      <FileInput aria-label={tr("courses:courseCreatePage.courseThumbnail")} accept="image/jpeg,image/png,image/webp" onChange={(event) => {
        const selected = event.target.files?.[0] ?? null;
        try { thumbnailSchema.validateSync(selected); onError(""); onChange(selected); } catch (problem) { onError(problem instanceof Error ? problem.message : tr("courses:courseCreatePage.invalidThumbnail")); onChange(null); }
      }} />
      {file ? <button className="button button--secondary button--small" onClick={() => { onChange(null); onError(""); }} type="button"><Trash2 aria-hidden="true" size={14} />{tr("courses:courseCreatePage.remove")}</button> : null}
      {error ? <ErrorState variant="inline" message={<>{error}</>} onRetry={() => { onChange(null); onError(""); }} retryLabel={<>{tr("courses:courseCreatePage.clearSelection")}</>} className="form-error" /> : null}
    </div>
  </div>;
}
