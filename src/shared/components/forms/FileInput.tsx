import { useState, type ChangeEvent, type ComponentProps } from "react";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

type Props = Omit<ComponentProps<"input">, "type">;

/**
 * File picker with a localized visible button and file name. The native input stays
 * in the tree (visually hidden) so labels, refs and form behaviour are unchanged,
 * while the browser's own English "Choose file" text is never shown.
 */
export function FileInput({ onChange, className = "", disabled, ...props }: Props) {
  useT();
  const [name, setName] = useState("");
  const change = (event: ChangeEvent<HTMLInputElement>) => {
    setName(event.target.files?.[0]?.name ?? "");
    onChange?.(event);
  };
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-3">
      <input {...props} type="file" disabled={disabled} onChange={change} className={`peer sr-only ${className}`} />
      <span className={`button button--secondary pointer-events-none peer-focus-visible:ring-2 peer-focus-visible:ring-brand/40 ${disabled ? "opacity-60" : ""}`}>
        {tr("common:fileUpload.chooseFile")}
      </span>
      <span className="min-w-0 text-sm text-ink-muted [overflow-wrap:anywhere]" aria-live="polite">
        {name || tr("common:fileUpload.noneSelected")}
      </span>
    </span>
  );
}
