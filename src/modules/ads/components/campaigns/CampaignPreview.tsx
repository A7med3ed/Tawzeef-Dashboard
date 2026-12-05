import { Monitor, Smartphone } from "lucide-react";
import { useState } from "react";
import { placements, type AdFields } from "@/modules/ads/services/adsApi";

export function CampaignPreview({ creative, image }: { creative: AdFields; image?: string }) {
  const [language, setLanguage] = useState<"en" | "ar">("en");
  const [device, setDevice] = useState<"mobile" | "desktop">("desktop");
  const ar = language === "ar";
  const action = ar ? creative.action_ar : creative.action_en;
  const layout = placements[creative.placement].compact ? "compact" : "wide";
  return (
    <div className="ads-preview">
      <div className="ads-preview-controls">
        <h3>Customer preview</h3>
        <label className="field">
          <span className="sr-only">Preview language</span>
          <select value={language} onChange={(event) => setLanguage(event.target.value === "ar" ? "ar" : "en")}>
            <option value="en">English</option>
            <option value="ar">Arabic</option>
          </select>
        </label>
        <div role="group" aria-label="Preview size" className="flex flex-wrap gap-2">
          <button type="button" className="button button--secondary" aria-pressed={device === "desktop"} onClick={() => setDevice("desktop")}><Monitor size={16} /> Desktop</button>
          <button type="button" className="button button--secondary" aria-pressed={device === "mobile"} onClick={() => setDevice("mobile")}><Smartphone size={16} /> Mobile</button>
        </div>
      </div>
      <div className="ads-preview-frame">
        <div className="ads-preview-viewport" data-size={device}>
          <article className="ads-preview-card" data-layout={layout} lang={language} dir={ar ? "rtl" : "ltr"}>
            <div className="ads-preview-content">
              {image ? <img src={image} alt="" crossOrigin={image.startsWith("blob:") ? undefined : "use-credentials"} /> : null}
              <div className="ads-preview-copy">
                <p><span>{ar ? "\u0625\u0639\u0644\u0627\u0646 \u0645\u0645\u0648\u0644" : "Sponsored"}</span> <bdi>{creative.advertiser}</bdi></p>
                <h4>{ar ? creative.title_ar : creative.title_en}</h4>
                <p>{ar ? creative.body_ar : creative.body_en}</p>
              </div>
            </div>
            {action ? <span className="ads-preview-action">{action}</span> : null}
          </article>
        </div>
      </div>
    </div>
  );
}
