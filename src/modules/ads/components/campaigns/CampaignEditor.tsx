import { useEffect, useId, useState, type FormEvent, type ReactNode } from "react";
import { useMutation } from "@tanstack/react-query";
import { CalendarClock, ImageIcon, Languages, Link2, Megaphone, Save, X } from "lucide-react";
import { apiUrl } from "@/shared/services/client";
import type { AdminSponsoredAd } from "@/shared/services/generated/types.gen";
import { ErrorState } from "@/shared/components/feedback/AsyncState";
import { adsApi, errorMessages, placementOptions, placements, type AdFields } from "@/modules/ads/services/adsApi";
import { CampaignPreview } from "@/modules/ads/components/campaigns/CampaignPreview";
import { tr } from "@/i18n";
import { formatNumber } from "@/i18n/format";
import { useT } from "@/i18n/react";
import { DateInput } from "@/shared/components/forms/DateInput";
import { FileInput } from "@/shared/components/forms/FileInput";
import { ResponsiveSelect } from "@/shared/components/forms/ResponsiveSelect";

const LIMITS = { title: 100, body: 250, action: 32 } as const;

function localDateTime(iso: string) {
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function initialFields(ad: AdminSponsoredAd | null): AdFields {
  if (ad) return {
    placement: ad.placement, advertiser: ad.advertiser, destination_url: ad.destination_url,
    title_en: ad.title_en, title_ar: ad.title_ar, body_en: ad.body_en, body_ar: ad.body_ar,
    action_en: ad.action_en, action_ar: ad.action_ar,
    starts_at: localDateTime(ad.starts_at), ends_at: localDateTime(ad.ends_at),
  };
  return {
    placement: "jobseeker_home", advertiser: "", title_en: "", title_ar: "",
    body_en: "", body_ar: "", action_en: "", action_ar: "", destination_url: "",
    starts_at: localDateTime(new Date().toISOString()), ends_at: "",
  };
}

function durationLabel(start: string, end: string) {
  const from = new Date(start).getTime();
  const to = new Date(end).getTime();
  if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from) return "";
  const hours = Math.round((to - from) / 3_600_000);
  return hours >= 48
    ? tr("ads:campaignEditor.runsForDays", { count: Math.round(hours / 24) })
    : tr("ads:campaignEditor.runsForHours", { count: Math.max(hours, 1) });
}

function Section({ icon, title, hint, children }: { icon: ReactNode; title: string; hint?: string; children: ReactNode }) {
  return (
    <fieldset className="grid min-w-0 gap-4 rounded-2xl border border-line bg-canvas p-4 sm:p-5">
      <legend className="sr-only">{title}</legend>
      <div aria-hidden="true" className="flex items-start gap-3">
        <span className="grid size-9 flex-none place-items-center rounded-xl bg-brand-soft text-brand">{icon}</span>
        <span className="grid gap-0.5"><strong className="text-sm">{title}</strong>{hint ? <small className="text-xs leading-5 text-ink-muted">{hint}</small> : null}</span>
      </div>
      {children}
    </fieldset>
  );
}

function Counter({ value, limit }: { value: string; limit: number }) {
  const near = value.length >= limit * 0.9;
  return <small aria-hidden="true" className={`tabular-nums ${near ? "font-semibold text-warning" : "text-ink-muted"}`}>{formatNumber(value.length)}/{formatNumber(limit)}</small>;
}

export function CampaignEditor({ existing, onSaved, onCancel }: {
  existing: AdminSponsoredAd | null;
  onSaved: (ad: AdminSponsoredAd) => void;
  onCancel: () => void;
}) {
  useT();
  const [fields, setFields] = useState(() => initialFields(existing));
  const [image, setImage] = useState<{ file: File; preview: string } | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [clientError, setClientError] = useState("");
  const placementHintId = useId();
  useEffect(() => () => { if (image) URL.revokeObjectURL(image.preview); }, [image]);
  const save = useMutation({
    mutationFn: (next: AdFields) => adsApi.save(next, existing, image?.file ?? null, removeImage),
    onSuccess: ({ ad }) => onSaved(ad),
  });

  function update<K extends keyof AdFields>(key: K, value: AdFields[K]) {
    setFields((current) => ({ ...current, [key]: value }));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (save.isPending) return;
    setClientError("");
    const start = new Date(fields.starts_at);
    const end = new Date(fields.ends_at);
    if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end <= start || end <= new Date()) {
      setClientError(tr("ads:campaignEditor.chooseAnEndTimeAfterThe"));
      return;
    }
    save.mutate({ ...fields, starts_at: start.toISOString(), ends_at: end.toISOString() });
  }

  const serverErrors = errorMessages(save.error);
  const currentImage = image?.preview ?? (!removeImage && existing?.image_path ? apiUrl(existing.image_path) : undefined);
  const duration = durationLabel(fields.starts_at, fields.ends_at);
  return (
    <section className="panel grid min-w-0 gap-5" aria-label={tr("ads:campaignEditor.campaignDraftEditor")}>
      <header className="flex flex-wrap items-start gap-3 border-b border-line pb-4">
        <span className="grid size-10 flex-none place-items-center rounded-xl bg-brand text-white"><Megaphone size={18} aria-hidden="true" /></span>
        <div className="grid min-w-0 flex-1 gap-0.5">
          <h2>{existing ? tr("ads:campaignEditor.editCampaignDraft") : tr("ads:campaignEditor.newCampaignDraft")}</h2>
          <p className="text-xs leading-5 text-ink-muted">{tr("ads:campaignEditor.intro")}</p>
        </div>
      </header>
      <form onSubmit={submit} className="grid min-w-0 gap-5 2xl:grid-cols-[minmax(0,1fr)_minmax(0,42rem)] 2xl:items-start">
        <div className="grid min-w-0 gap-4">
          <Section icon={<CalendarClock size={17} />} title={tr("ads:campaignEditor.placementAndSchedule")} hint={tr("ads:campaignEditor.placementAndScheduleHint")}>
            <div className="grid min-w-0 gap-1.5">
              <label className="field"><span>{tr("ads:campaignEditor.audienceAndPlacement")}</span>
                <ResponsiveSelect value={fields.placement} aria-describedby={placementHintId} mobileTitle={tr("ads:campaignEditor.audienceAndPlacement")} onChange={(event) => {
                  const placement = placementOptions.find((option) => option === event.target.value);
                  if (placement) update("placement", placement);
                }}>
                  {([["jobseeker", tr("ads:campaignEditor.jobseekers")], ["employer", tr("ads:campaignEditor.employers")]] as const).map(([audience, label]) => (
                    <optgroup key={audience} label={label}>
                      {placementOptions.filter((value) => value.startsWith(audience + "_")).map((value) => (
                        <option key={value} value={value}>{placements[value].label}</option>
                      ))}
                    </optgroup>
                  ))}
                </ResponsiveSelect>
              </label>
              <small className="text-xs leading-5 text-ink-muted" id={placementHintId}>{placements[fields.placement].location}</small>
            </div>
            <div className="grid min-w-0 gap-4 lg:grid-cols-2">
              {(["starts_at", "ends_at"] as const).map((key) => (
                <label className="field min-w-0" key={key}><span>{key === "starts_at" ? tr("ads:campaignEditor.startLocalTime") : tr("ads:campaignEditor.endLocalTime")}</span>
                  <DateInput type="datetime-local" required value={fields[key]} min={key === "ends_at" ? fields.starts_at.slice(0, 10) || undefined : undefined}
                    aria-label={key === "starts_at" ? tr("ads:campaignEditor.startLocalTime") : tr("ads:campaignEditor.endLocalTime")}
                    onChange={(event) => update(key, event.target.value)} />
                </label>
              ))}
            </div>
            {duration ? <p className="w-fit rounded-lg bg-surface px-3 py-1.5 text-xs font-semibold text-ink-muted">{duration}</p> : null}
          </Section>

          <Section icon={<Link2 size={17} />} title={tr("ads:campaignEditor.advertiserAndLink")} hint={tr("ads:campaignEditor.advertiserAndLinkHint")}>
            <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
              <label className="field min-w-0"><span>{tr("ads:campaignEditor.advertiserName")}</span>
                <input value={fields.advertiser} maxLength={100} required onChange={(event) => update("advertiser", event.target.value)} />
              </label>
              <label className="field min-w-0"><span>{tr("ads:campaignEditor.destinationUrl")}</span>
                <input type="url" dir="ltr" placeholder={tr("ads:campaignEditor.httpsPartnerExampleOffer")} maxLength={2048} value={fields.destination_url} required onChange={(event) => update("destination_url", event.target.value)} />
              </label>
            </div>
          </Section>

          <Section icon={<Languages size={17} />} title={tr("ads:campaignEditor.creativeText")} hint={tr("ads:campaignEditor.creativeTextHint")}>
            <div className="grid min-w-0 gap-4 lg:grid-cols-2">
              {(["en", "ar"] as const).map((locale) => (
                <fieldset key={locale} className="grid min-w-0 content-start gap-3 rounded-xl border border-line bg-surface/60 p-3.5">
                  <legend className="rounded-md bg-canvas px-2 py-0.5 text-xs font-semibold text-brand-dark">{locale === "en" ? tr("ads:campaignEditor.english") : tr("ads:campaignEditor.arabic")}</legend>
                  {(["title", "body", "action"] as const).map((part) => {
                    const key = `${part}_${locale}` as const;
                    const field = { dir: locale === "ar" ? "rtl" : "ltr", lang: locale, value: fields[key], required: true, maxLength: LIMITS[part] };
                    return <label className="field min-w-0" key={key}>
                      <span className="flex items-center justify-between gap-2">{part === "title" ? tr("ads:campaignEditor.headline") : part === "body" ? tr("ads:campaignEditor.description") : tr("ads:campaignEditor.linkLabel")}<Counter value={fields[key]} limit={LIMITS[part]} /></span>
                      {part === "body" ? <textarea {...field} rows={3} className="min-h-24 resize-y" onChange={(event) => update(key, event.target.value)} />
                        : <input {...field} onChange={(event) => update(key, event.target.value)} />}
                    </label>;
                  })}
                </fieldset>
              ))}
            </div>
          </Section>

          <Section icon={<ImageIcon size={17} />} title={tr("ads:campaignEditor.creativeImageOptional")} hint={tr("ads:campaignEditor.jpegPngOrWebpUpTo")}>
            <div className="flex min-w-0 flex-wrap items-center gap-4">
              <div className="grid h-20 w-40 flex-none place-items-center overflow-hidden rounded-xl border border-dashed border-line-strong bg-surface text-ink-muted">
                {currentImage ? <img src={currentImage} alt="" className="size-full object-contain" crossOrigin={currentImage.startsWith("blob:") ? undefined : "use-credentials"} /> : <ImageIcon size={22} aria-hidden="true" />}
              </div>
              <div className="grid min-w-0 flex-1 gap-2">
                <label className="field min-w-0"><span className="sr-only">{tr("ads:campaignEditor.creativeImageOptional")}</span>
                  <FileInput accept="image/jpeg,image/png,image/webp" onChange={(event) => {
                    const file = event.target.files?.[0];
                    setClientError("");
                    if (!file) { setImage(null); return; }
                    if (file.size > 2 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
                      setClientError(tr("ads:campaignEditor.uploadAJpegPngOrWebp"));
                      event.target.value = "";
                      setImage(null);
                      return;
                    }
                    setImage({ file, preview: URL.createObjectURL(file) });
                    setRemoveImage(false);
                  }} />
                </label>
                {existing?.image_path && !image ? (
                  <label className="flex w-fit items-center gap-2 text-sm"><input type="checkbox" className="size-4" checked={removeImage} onChange={(event) => setRemoveImage(event.target.checked)} />{tr("ads:campaignEditor.removeCurrentImage")}</label>
                ) : null}
              </div>
            </div>
          </Section>
        </div>

        <aside className="grid min-w-0 gap-4 rounded-2xl border border-line bg-canvas p-4 sm:p-5 2xl:sticky 2xl:top-20">
          <CampaignPreview creative={fields} image={currentImage} />
        </aside>

        {clientError || save.error ? (
          <div className="min-w-0 2xl:col-span-2">
            <ErrorState variant="inline" error={save.error} message={clientError || (serverErrors.length ? (
              <ul>{serverErrors.map((message, index) => <li key={index}>{message}</li>)}</ul>
            ) : save.error?.message)} />
          </div>
        ) : null}
        <div className="flex min-w-0 flex-wrap items-center justify-end gap-2 border-t border-line pt-4 2xl:col-span-2">
          <p className="me-auto text-xs leading-5 text-ink-muted">{tr("ads:campaignEditor.draftNote")}</p>
          <button className="button button--secondary" type="button" disabled={save.isPending} onClick={onCancel}><X size={16} aria-hidden="true" />{tr("ads:campaignEditor.cancel")}</button>
          <button className="button button--primary" type="submit" disabled={save.isPending}><Save size={16} aria-hidden="true" />{tr("ads:campaignEditor.saveDraft")}</button>
        </div>
      </form>
    </section>
  );
}
