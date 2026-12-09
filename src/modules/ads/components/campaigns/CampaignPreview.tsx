import { Monitor, Smartphone } from "lucide-react";
import { useState } from "react";
import { placements, type AdFields } from "@/modules/ads/services/adsApi";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

export function CampaignPreview({ creative, image }: { creative: AdFields; image?: string }) {
  useT();
  const [language, setLanguage] = useState<"en" | "ar">("en");
  const [device, setDevice] = useState<"mobile" | "desktop">("desktop");
  const ar = language === "ar";
  const action = ar ? creative.action_ar : creative.action_en;
  const layout = placements[creative.placement].compact ? "compact" : "wide";
  const mobile = device === "mobile";
  const compact = layout === "compact";
  const pressed = "shadow-[inset_0_0_0_2px_var(--color-brand)]";
  return (
    <div className="grid min-w-0 gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <h3 className="me-auto">{tr("ads:campaignPreview.customerPreview")}</h3>
        <label className="field">
          <span className="sr-only">{tr("ads:campaignPreview.previewLanguage")}</span>
          <select value={language} onChange={(event) => setLanguage(event.target.value === "ar" ? "ar" : "en")}>
            <option value="en">English</option>
            <option value="ar">{tr("ads:campaignPreview.arabic")}</option>
          </select>
        </label>
        <div role="group" aria-label={tr("ads:campaignPreview.previewSize")} className="flex flex-wrap gap-2">
          <button type="button" className={`button button--secondary ${device === "desktop" ? pressed : ""}`} aria-pressed={device === "desktop"} onClick={() => setDevice("desktop")}><Monitor size={16} />{" "}{tr("ads:campaignPreview.desktop")}</button>
          <button type="button" className={`button button--secondary ${mobile ? pressed : ""}`} aria-pressed={mobile} onClick={() => setDevice("mobile")}><Smartphone size={16} />{" "}{tr("ads:campaignPreview.mobile")}</button>
        </div>
      </div>
      <div className="overflow-x-auto">
        <div className={`w-full rounded-[.875rem] bg-surface p-3 ${mobile ? "max-w-[390px]" : "min-w-160"}`} data-size={device}>
          <article
            className={`flex items-center border border-line bg-canvas text-ink [overflow-wrap:anywhere] ${compact ? "gap-3 rounded-xl" : "gap-4 rounded-2xl"} ${compact && mobile ? "p-3" : "p-4"} ${mobile ? "flex-col items-stretch" : ""}`}
            data-layout={layout}
            lang={language}
            dir={ar ? "rtl" : "ltr"}
          >
            <div className={`flex min-w-0 flex-1 ${compact ? "gap-3" : "gap-4"} ${mobile ? "items-start" : "items-center"} ${mobile && !compact ? "flex-col" : ""}`}>
              {image ? <img className={`flex-none aspect-[2/1] object-contain bg-surface ${compact ? "rounded-lg" : "rounded-xl"} ${mobile ? (compact ? "w-20" : "w-full") : compact ? "w-28" : "w-40"}`} src={image} alt="" crossOrigin={image.startsWith("blob:") ? undefined : "use-credentials"} /> : null}
              <div className="grid min-w-0 flex-1 gap-1.5">
                <p className="text-sm text-ink-muted"><span className="me-1.5 inline-block rounded-md bg-brand-soft px-2 py-1 text-xs font-semibold text-brand-dark">{ar ? tr("ads:campaignPreview.text") : tr("ads:campaignPreview.sponsored")}</span> <bdi>{creative.advertiser}</bdi></p>
                <h4 className={`font-semibold ${compact ? "text-base" : "text-lg"}`}>{ar ? creative.title_ar : creative.title_en}</h4>
                <p className="text-sm text-ink-muted">{ar ? creative.body_ar : creative.body_en}</p>
              </div>
            </div>
            {action ? <span className={`max-w-48 rounded-lg border border-line-strong px-4 py-2.5 text-sm font-semibold text-brand-dark ${mobile ? "self-start" : ""}`}>{action}</span> : null}
          </article>
        </div>
      </div>
    </div>
  );
}
