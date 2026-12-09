import logoUrl from "@/shared/assets/branding/landaskab-logo.svg";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";
export function LandaskabLogo({ light = false, compact = false }: { light?: boolean; compact?: boolean }) {
  useT();
  return <span className={`landaskab-logo ${light ? "landaskab-logo--light" : ""} ${compact ? "landaskab-logo--compact" : ""}`}>
    <img
      decoding="async"
      fetchPriority="high"
      width="234"
      height="62"
      alt="Landaskab"
      className="landaskab-logo__artwork"
      src={logoUrl}
    />
    {compact ? null : <small>{tr("ui:landaskabLogo.adminOperations")}</small>}
  </span>;
}
