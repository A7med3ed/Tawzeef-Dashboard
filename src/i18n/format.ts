import { getLocale } from "./index";

/** Gregorian calendar and Western digits, without overriding the user's time zone. */
export function intlLocale() {
  return getLocale() === "ar"
    ? "ar-u-ca-gregory-nu-latn"
    : "en-US-u-ca-gregory-nu-latn";
}
export function formatNumber(
  value: number,
  options: Intl.NumberFormatOptions = {},
) {
  return new Intl.NumberFormat(intlLocale(), options).format(value);
}
export function formatDate(
  value: string | number | Date | null | undefined,
  options: Intl.DateTimeFormatOptions = { dateStyle: "medium" },
) {
  if (value === null || value === undefined || value === "") return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? String(value)
    : new Intl.DateTimeFormat(intlLocale(), options).format(date);
}
export function formatDateTime(
  value: string | number | Date | null | undefined,
) {
  return formatDate(value, { dateStyle: "medium", timeStyle: "short" });
}
