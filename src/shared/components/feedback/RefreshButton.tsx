import { RefreshCw } from "lucide-react";

/** Live-update button: same icon everywhere, spins and is disabled while the check runs. */
export function RefreshButton({
  busy,
  label,
  busyLabel,
  onClick,
  small = false,
  className = "",
}: {
  busy: boolean;
  label: string;
  busyLabel?: string;
  onClick: () => void;
  small?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      className={`button button--secondary ${small ? "button--small" : ""} ${className}`.trim()}
      disabled={busy}
      aria-busy={busy || undefined}
      onClick={() => { if (!busy) onClick(); }}
    >
      <RefreshCw size={small ? 14 : 16} aria-hidden="true" className={busy ? "motion-safe:animate-spin" : undefined} />
      {busy && busyLabel ? busyLabel : label}
    </button>
  );
}
