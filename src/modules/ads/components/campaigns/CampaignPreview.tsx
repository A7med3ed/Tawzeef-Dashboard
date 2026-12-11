import { Eye, Monitor, Smartphone } from "lucide-react";
import { useState } from "react";
import { placements, type AdFields } from "@/modules/ads/services/adsApi";
import { tr } from "@/i18n";
import { useLocale, useT } from "@/i18n/react";

const segment = "inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

export function CampaignPreview({ creative, image }: { creative: AdFields; image?: string }) {
  useT();
  const { locale } = useLocale();
  const [language, setLanguage] = useState<"en" | "ar">(locale === "ar" ? "ar" : "en");
  const [device, setDevice] = useState<"mobile" | "desktop">("desktop");
  const ar = language === "ar";
  const action = ar ? creative.action_ar : creative.action_en;
  const title = ar ? creative.title_ar : creative.title_en;
  const body = ar ? creative.body_ar : creative.body_en;
  const placement = placements[creative.placement];
  const layout = placement.compact ? "compact" : "wide";
  const mobile = device === "mobile";
  const compact = layout === "compact";
  const skeleton = <span aria-hidden="true" className="grid gap-2"><span className="h-2.5 w-2/3 rounded-full bg-line" /><span className="h-2.5 w-1/2 rounded-full bg-line/70" /></span>;
  return (
    <div className="grid min-w-0 gap-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h3 className="me-auto flex items-center gap-2 text-sm font-semibold"><Eye size={16} aria-hidden="true" className="text-brand" />{tr("ads:campaignPreview.customerPreview")}</h3>
        <label className="flex items-center gap-2 text-xs font-semibold text-ink-muted">
          <span className="sr-only">{tr("ads:campaignPreview.previewLanguage")}</span>
          <select className="h-9 min-h-9 w-auto rounded-lg py-0 ps-3 pe-8 text-xs" value={language} onChange={(event) => setLanguage(event.target.value === "ar" ? "ar" : "en")}>
            <option value="en">English</option>
            <option value="ar">{tr("ads:campaignPreview.arabic")}</option>
          </select>
        </label>
        <div role="group" aria-label={tr("ads:campaignPreview.previewSize")} className="inline-flex rounded-xl border border-line bg-surface p-1">
          {([["desktop", Monitor, tr("ads:campaignPreview.desktop")], ["mobile", Smartphone, tr("ads:campaignPreview.mobile")]] as const).map(([size, Icon, label]) => (
            <button key={size} type="button" aria-pressed={device === size} onClick={() => setDevice(size)}
              className={`${segment} ${device === size ? "bg-canvas text-brand-dark shadow-sm" : "text-ink-muted hover:text-ink"}`}>
              <Icon size={15} aria-hidden="true" />{label}
            </button>
          ))}
        </div>
      </div>
      <div className="overflow-x-auto rounded-2xl border border-line bg-surface p-3 sm:p-4">
        <div className={`mx-auto grid w-full gap-3 ${mobile ? "max-w-[390px]" : "min-w-[20rem]"}`} data-size={device}>
          {skeleton}
          <article
            className={`flex items-center border border-line bg-canvas text-ink shadow-sm [overflow-wrap:anywhere] ${compact ? "gap-3 rounded-xl" : "gap-4 rounded-2xl"} ${compact && mobile ? "p-3" : "p-4"} ${mobile ? "flex-col items-stretch" : ""}`}
            data-layout={layout}
            lang={language}
            dir={ar ? "rtl" : "ltr"}
          >
            <div className={`flex min-w-0 flex-1 ${compact ? "gap-3" : "gap-4"} ${mobile ? "items-start" : "items-center"} ${mobile && !compact ? "flex-col" : ""}`}>
              {image ? <img className={`flex-none aspect-[2/1] object-contain bg-surface ${compact ? "rounded-lg" : "rounded-xl"} ${mobile ? (compact ? "w-20" : "w-full") : compact ? "w-28" : "w-40"}`} src={image} alt="" crossOrigin={image.startsWith("blob:") ? undefined : "use-credentials"} /> : null}
              <div className="grid min-w-0 flex-1 gap-1.5">
                <p className="flex flex-wrap items-center gap-1.5 text-sm text-ink-muted"><span className="inline-block rounded-md bg-brand-soft px-2 py-0.5 text-xs font-semibold text-brand-dark">{ar ? tr("ads:campaignPreview.text") : tr("ads:campaignPreview.sponsored")}</span><bdi>{creative.advertiser || "—"}</bdi></p>
                <h4 className={`font-semibold leading-snug ${compact ? "text-base" : "text-lg"} ${title ? "" : "text-ink-muted"}`}>{title || tr("ads:campaignPreview.headlinePlaceholder")}</h4>
                <p className={`text-sm leading-6 ${body ? "text-ink-muted" : "text-ink-muted/70"}`}>{body || tr("ads:campaignPreview.descriptionPlaceholder")}</p>
              </div>
            </div>
            {action ? <span className={`max-w-48 flex-none rounded-lg border border-line-strong px-4 py-2.5 text-center text-sm font-semibold text-brand-dark ${mobile ? "self-start" : ""}`}>{action}</span> : null}
          </article>
          {skeleton}
        </div>
      </div>
      <p className="text-xs leading-5 text-ink-muted">{tr("ads:campaignPreview.shownOn", { placement: placement.label, location: placement.location })}</p>
    </div>
  );
}
