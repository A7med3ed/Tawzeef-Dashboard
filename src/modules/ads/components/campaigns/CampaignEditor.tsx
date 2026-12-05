import { useEffect, useId, useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiUrl } from "@/shared/services/client";
import type { AdminSponsoredAd } from "@/shared/services/generated/types.gen";
import { ErrorState } from "@/shared/components/feedback/AsyncState";
import { adsApi, errorMessages, placementOptions, placements, type AdFields } from "@/modules/ads/services/adsApi";
import { CampaignPreview } from "@/modules/ads/components/campaigns/CampaignPreview";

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

export function CampaignEditor({ existing, onSaved, onCancel }: {
  existing: AdminSponsoredAd | null;
  onSaved: (ad: AdminSponsoredAd) => void;
  onCancel: () => void;
}) {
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
      setClientError("Choose an end time after the start time and in the future.");
      return;
    }
    save.mutate({ ...fields, starts_at: start.toISOString(), ends_at: end.toISOString() });
  }

  const serverErrors = errorMessages(save.error);
  return (
    <section className="panel ads-section" aria-label="Campaign draft editor">
      <h2>{existing ? "Edit campaign draft" : "New campaign draft"}</h2>
      <form onSubmit={submit} className="ads-form">
        <div>
          <label className="field"><span>Audience and placement</span>
            <select value={fields.placement} aria-describedby={placementHintId} onChange={(event) => {
              const placement = placementOptions.find((option) => option === event.target.value);
              if (placement) update("placement", placement);
            }}>
              {([["jobseeker", "Jobseekers"], ["employer", "Employers"]] as const).map(([audience, label]) => (
                <optgroup key={audience} label={label}>
                  {placementOptions.filter((value) => value.startsWith(audience + "_")).map((value) => (
                    <option key={value} value={value}>{placements[value].label}</option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <small className="muted" id={placementHintId}>{placements[fields.placement].location}</small>
        </div>
        <label className="field"><span>Advertiser name</span>
          <input value={fields.advertiser} maxLength={100} required onChange={(event) => update("advertiser", event.target.value)} />
        </label>
        <label className="field ads-span"><span>Destination URL</span>
          <input type="url" placeholder="https://partner.example/offer" maxLength={2048} value={fields.destination_url} required onChange={(event) => update("destination_url", event.target.value)} />
        </label>
        {(["starts_at", "ends_at"] as const).map((key) => (
          <label className="field" key={key}><span>{key === "starts_at" ? "Start (local time)" : "End (local time)"}</span>
            <input type="datetime-local" value={fields[key]} required onChange={(event) => update(key, event.target.value)} />
          </label>
        ))}
        {(["en", "ar"] as const).map((locale) => (
          <fieldset key={locale} className="ads-language-fields">
            <legend>{locale === "en" ? "English" : "Arabic"}</legend>
            {(["title", "body", "action"] as const).map((part) => {
              const key = `${part}_${locale}` as const;
              const field = { dir: locale === "ar" ? "rtl" : "ltr", value: fields[key], required: true };
              return <label className="field" key={key}>
                <span>{part === "title" ? "Headline" : part === "body" ? "Description" : "Link label"}</span>
                {part === "body" ? <textarea {...field} maxLength={250} rows={3} onChange={(event) => update(key, event.target.value)} />
                  : <input {...field} maxLength={part === "title" ? 100 : 32} onChange={(event) => update(key, event.target.value)} />}
              </label>;
            })}
          </fieldset>
        ))}
        <div className="ads-span">
          <label className="field"><span>Creative image (optional)</span>
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => {
              const file = event.target.files?.[0];
              setClientError("");
              if (!file) { setImage(null); return; }
              if (file.size > 2 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
                setClientError("Upload a JPEG, PNG or WebP image up to 2 MiB.");
                event.target.value = "";
                setImage(null);
                return;
              }
              setImage({ file, preview: URL.createObjectURL(file) });
              setRemoveImage(false);
            }} />
          </label>
          <p className="muted">JPEG, PNG or WebP, up to 2 MiB and 2400 × 1600 pixels.</p>
          {existing?.image_path && !image ? (
            <label className="mt-2 flex gap-2"><input type="checkbox" checked={removeImage} onChange={(event) => setRemoveImage(event.target.checked)} /> Remove current image</label>
          ) : null}
        </div>
        <div className="ads-span">
          <CampaignPreview creative={fields} image={image?.preview ?? (!removeImage && existing?.image_path ? apiUrl(existing.image_path) : undefined)} />
        </div>
        {clientError || save.error ? (
          <div className="ads-span">
            <ErrorState variant="inline" error={save.error} message={clientError || (serverErrors.length ? (
              <ul>{serverErrors.map((message, index) => <li key={index}>{message}</li>)}</ul>
            ) : save.error?.message)} />
          </div>
        ) : null}
        <div className="ads-span flex flex-wrap gap-2">
          <button className="button button--primary" type="submit" disabled={save.isPending}>Save draft</button>
          <button className="button button--secondary" type="button" disabled={save.isPending} onClick={onCancel}>Cancel</button>
        </div>
      </form>
    </section>
  );
}
