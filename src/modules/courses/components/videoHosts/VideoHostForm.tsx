import { Film, Lock, MonitorPlay } from "lucide-react";
import type { CourseVideoHost } from "@/modules/courses/services/coursesApi";
import { videoHostSchema } from "@/modules/courses/validation/courseSchemas";
import { AdminFormErrors, AdminFormField } from "@/shared/components/forms/AdminFormFields";
import { useAdminForm } from "@/shared/hooks/forms/useAdminForm";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

export type VideoHostValues = Pick<CourseVideoHost, "name" | "hostname" | "mode" | "is_active">;

/**
 * Add or edit a custom host. When lessons already play from the host, its hostname and
 * playback mode are part of their links, so those two fields are locked.
 */
export function VideoHostForm({ initial, playbackLocked = false, busy, submitLabel, label, onSubmit, onCancel, showActive = true }: {
  initial: VideoHostValues;
  playbackLocked?: boolean;
  busy: boolean;
  submitLabel: string;
  label: string;
  onSubmit: (values: VideoHostValues) => Promise<boolean>;
  onCancel?: () => void;
  showActive?: boolean;
}) {
  useT();
  const form = useAdminForm<VideoHostValues>({
    initialValues: initial,
    validationSchema: videoHostSchema,
    onSubmit: async (values, helpers) => {
      const saved = await onSubmit({ ...values, name: values.name.trim(), hostname: values.hostname.trim().toLowerCase() });
      if (saved && !onCancel) helpers.resetForm();
    },
  });
  const { values } = form;
  const modes = [
    { value: "embed" as const, icon: MonitorPlay, title: tr("courses:videoHosts.embedTitle"), hint: tr("courses:videoHosts.embedHint") },
    { value: "mp4" as const, icon: Film, title: tr("courses:videoHosts.mp4Title"), hint: tr("courses:videoHosts.mp4Hint") },
  ];
  return <form className="video-host-form" noValidate aria-label={label} onSubmit={form.handleSubmit}>
    <fieldset className="video-host-form__fields" disabled={busy}>
      <AdminFormField form={form} name="name" label={tr("courses:videoHosts.displayName")} required>
        <input maxLength={120} placeholder={tr("courses:videoHosts.displayNamePlaceholder")} value={values.name} onChange={(event) => void form.setFieldValue("name", event.target.value)} />
      </AdminFormField>
      <AdminFormField form={form} name="hostname" label={tr("courses:videoHosts.hostname")} hint={playbackLocked ? undefined : tr("courses:videoHosts.hostnameHint")} required>
        <input dir="ltr" inputMode="url" maxLength={190} disabled={playbackLocked} placeholder={tr("courses:courseVideoHosts.videoYourdomainCom")} value={values.hostname} onChange={(event) => void form.setFieldValue("hostname", event.target.value)} />
      </AdminFormField>
      <div className="field">
        <span>{tr("courses:videoHosts.playback")}</span>
        <div className="video-host-modes" role="radiogroup" aria-label={tr("courses:videoHosts.playback")}>
          {modes.map(({ value, icon: Icon, title, hint }) => <label key={value} className={`video-host-mode${values.mode === value ? " is-selected" : ""}`}>
            <input type="radio" name={`${label}-mode`} value={value} checked={values.mode === value} disabled={playbackLocked} onChange={() => void form.setFieldValue("mode", value)} />
            <Icon aria-hidden="true" size={18} />
            <span><strong>{title}</strong><small>{hint}</small></span>
          </label>)}
        </div>
      </div>
      {playbackLocked ? <p className="notice course-lock-notice"><Lock aria-hidden="true" size={15} />{tr("courses:videoHosts.playbackLocked")}</p> : null}
      {showActive ? <label className="checkbox-field"><input type="checkbox" checked={values.is_active} onChange={(event) => void form.setFieldValue("is_active", event.target.checked)} />{" "}{tr("courses:courseVideoHosts.enabledForLearners")}</label> : null}
    </fieldset>
    <div className="button-row">
      <button className="button button--primary button--small" disabled={busy || (Boolean(onCancel) && !form.dirty)} type="submit">{submitLabel}</button>
      {onCancel ? <button className="button button--secondary button--small" disabled={busy} onClick={onCancel} type="button">{tr("courses:curriculumBuilder.cancel")}</button> : null}
    </div>
    <AdminFormErrors form={form} />
  </form>;
}
