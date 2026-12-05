import logoUrl from "@/shared/assets/branding/landaskab-logo.svg";
export function LandaskabLogo({ light = false, compact = false }: { light?: boolean; compact?: boolean }) {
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
    {compact ? null : <small>Admin operations</small>}
  </span>;
}
