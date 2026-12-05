import logoUrl from "@/shared/assets/branding/tawzeef-logo.svg";
export function TawzeefLogo({ light = false, compact = false }: { light?: boolean; compact?: boolean }) {
  return <span className={`tawzeef-logo ${light ? "tawzeef-logo--light" : ""} ${compact ? "tawzeef-logo--compact" : ""}`}>
    <img
      decoding="async"
      fetchPriority="high"
      width="234"
      height="62"
      alt="Landaskab"
      className="tawzeef-logo__artwork"
      src={logoUrl}
    />
    {compact ? null : <small>Admin operations</small>}
  </span>;
}
