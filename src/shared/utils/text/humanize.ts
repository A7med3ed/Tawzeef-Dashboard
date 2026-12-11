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

/** Display only: a stored class name such as App\\Modules\\Auth\\Models\\User shown as a translated record type. */
export function recordTypeLabel(value: string | null | undefined) {
  if (!value) return "—";
  return humanize(value.split("\\").pop() ?? value);
}
