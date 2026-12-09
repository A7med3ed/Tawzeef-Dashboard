import { intlLocale } from "@/i18n/format";
export type DateRange = { from: string; to: string };

export function isoDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function latestRange(days: number): DateRange {
  const toDate = new Date();
  const fromDate = new Date();
  fromDate.setDate(fromDate.getDate() - (days - 1));
  return { from: isoDate(fromDate), to: isoDate(toDate) };
}

export function shortDate(value: string, withYear = false) {
  return new Intl.DateTimeFormat(intlLocale(), {
    month: "short",
    day: "numeric",
    ...(withYear ? { year: "numeric" } : {}),
  }).format(new Date(`${value}T12:00:00`));
}

export function rangeLabel(range: DateRange) {
  const sameYear = range.from.slice(0, 4) === range.to.slice(0, 4);
  return sameYear
    ? `${shortDate(range.from)} – ${shortDate(range.to, true)}`
    : `${shortDate(range.from, true)} – ${shortDate(range.to, true)}`;
}
