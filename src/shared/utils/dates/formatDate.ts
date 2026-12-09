import { formatDate as formatLocalizedDate } from "@/i18n/format";

/** Localized medium date, optionally with a short time. Unparseable text is shown as received. */
export function formatDate(value: string | null | undefined, withTime = false) {
  return formatLocalizedDate(value, {
    dateStyle: "medium",
    ...(withTime ? { timeStyle: "short" as const } : {}),
  });
}
