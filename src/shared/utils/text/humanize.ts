import { enumLabel } from "@/i18n/labels";

/** Display only: a translated label for known codes, otherwise the code made readable. */
export function humanize(value: string | null | undefined) {
  if (!value) return "—";
  const label = enumLabel(value);
  if (label !== value) return label;
  return value
    .replace(/[_\\.-]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}
