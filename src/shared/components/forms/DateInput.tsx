import { useMemo, useState, type ChangeEvent, type SelectHTMLAttributes } from "react";
import { tr } from "@/i18n";
import { useLocale, useT } from "@/i18n/react";
import { ResponsiveSelect } from "@/shared/components/forms/ResponsiveSelect";

type DateInputType = "date" | "month" | "datetime-local";

type DateInputProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, "value" | "onChange" | "type" | "min" | "max"> & {
  /** "YYYY-MM-DD", "YYYY-MM" or "YYYY-MM-DDTHH:mm" (by type); "" when nothing is chosen. */
  value?: string;
  placeholder?: string;
  type?: DateInputType;
  min?: string;
  max?: string;
  /** Receives the complete value (or "" while incomplete) as `event.target.value`. */
  onChange?: (event: ChangeEvent<HTMLInputElement>) => void;
};

type Part = "year" | "month" | "day" | "hour" | "minute";
type Parts = Record<Part, string>;

const EMPTY: Parts = { year: "", month: "", day: "", hour: "", minute: "" };
const pad = (value: number) => String(value).padStart(2, "0");

function parse(value: string): Parts {
  const match = /^(\d{4})-(\d{2})(?:-(\d{2}))?(?:T(\d{2}):(\d{2}))?/.exec(value);
  if (!match) return EMPTY;
  return { year: match[1] ?? "", month: match[2] ?? "", day: match[3] ?? "", hour: match[4] ?? "", minute: match[5] ?? "" };
}

function compose(type: DateInputType, parts: Parts) {
  if (!parts.year || !parts.month) return "";
  if (type === "month") return `${parts.year}-${parts.month}`;
  if (!parts.day) return "";
  if (type === "date") return `${parts.year}-${parts.month}-${parts.day}`;
  if (!parts.hour || !parts.minute) return "";
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

function daysIn(year: string, month: string) {
  if (!month) return 31;
  return new Date(Number(year) || 2000, Number(month), 0).getDate();
}

function outside(candidate: string, min?: string, max?: string) {
  const size = candidate.length;
  if (min && candidate < min.slice(0, size)) return true;
  return Boolean(max && candidate > max.slice(0, size));
}

/**
 * Date field made of dropdowns (day, month, year and, for date-time fields, hour and
 * minute) like the customer app, so dates are picked instead of typed. Values keep the
 * native input formats, so callers keep reading `event.target.value`.
 */
export function DateInput({
  value = "",
  type = "date",
  placeholder,
  min,
  max,
  onChange,
  name,
  id,
  className = "",
  "aria-label": ariaLabel,
  ...selectProps
}: DateInputProps) {
  useT();
  const { locale } = useLocale();
  const [parts, setParts] = useState<Parts>(() => parse(value));
  const [synced, setSynced] = useState({ value, type });

  // Follow outside changes (a reset or a preset range) while keeping a half-picked date.
  if (synced.value !== value || synced.type !== type) {
    setSynced({ value, type });
    const composed = compose(type, parts);
    if (composed !== value) setParts(value ? parse(value) : composed ? EMPTY : parts);
  }

  const thisYear = new Date().getFullYear();
  const firstYear = min ? Number(min.slice(0, 4)) : thisYear - 10;
  const lastYear = max ? Number(max.slice(0, 4)) : thisYear + 10;
  const years = useMemo(() => {
    const list: string[] = [];
    for (let year = lastYear; year >= firstYear; year -= 1) list.push(String(year));
    if (parts.year && !list.includes(parts.year)) list.unshift(parts.year);
    return list;
  }, [firstYear, lastYear, parts.year]);
  const monthNames = useMemo(() => {
    const format = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-GB", { month: "long" });
    return Array.from({ length: 12 }, (_, index) => format.format(new Date(2000, index, 1)));
  }, [locale]);
  const minutes = useMemo(() => {
    const list = Array.from({ length: 12 }, (_, index) => pad(index * 5));
    if (parts.minute && !list.includes(parts.minute)) list.push(parts.minute);
    return list.sort();
  }, [parts.minute]);

  const update = (part: Part, next: string) => {
    const updated = { ...parts, [part]: next };
    const lastDay = daysIn(updated.year, updated.month);
    if (updated.day && Number(updated.day) > lastDay) updated.day = pad(lastDay);
    setParts(updated);
    const composed = compose(type, updated);
    if (composed === value) return;
    const target = { name: name ?? "", value: composed };
    onChange?.({ target, currentTarget: target } as unknown as ChangeEvent<HTMLInputElement>);
  };

  const groupLabel =
    ariaLabel ??
    placeholder ??
    (type === "month"
      ? tr("ui:dateInput.chooseMonth")
      : type === "datetime-local"
        ? tr("ui:dateInput.chooseDateTime")
        : tr("ui:dateInput.chooseDate"));

  const field = (part: Part, label: string, options: Array<{ value: string; label: string; disabled?: boolean }>) => (
    <ResponsiveSelect
      {...selectProps}
      id={part === (type === "month" ? "month" : "day") ? id : undefined}
      aria-label={label}
      mobileTitle={`${groupLabel} · ${label}`}
      className={`date-input__part date-input__part--${part} ${className}`.trim()}
      value={parts[part]}
      onChange={(event) => update(part, event.target.value)}
    >
      <option value="">{label}</option>
      {options.map((option) => (
        <option key={option.value} value={option.value} disabled={option.disabled}>
          {option.label}
        </option>
      ))}
    </ResponsiveSelect>
  );

  const dayOptions = Array.from({ length: daysIn(parts.year, parts.month) }, (_, index) => {
    const day = pad(index + 1);
    return { value: day, label: String(index + 1), disabled: Boolean(parts.year && parts.month) && outside(`${parts.year}-${parts.month}-${day}`, min, max) };
  });
  const monthOptions = monthNames.map((label, index) => {
    const month = pad(index + 1);
    return { value: month, label, disabled: Boolean(parts.year) && outside(`${parts.year}-${month}`, min, max) };
  });
  const yearOptions = years.map((year) => ({ value: year, label: year }));

  return (
    <span className="date-input" data-type={type} data-empty={!value} role="group" aria-label={groupLabel}>
      {type !== "month" ? field("day", tr("ui:dateInput.day"), dayOptions) : null}
      {field("month", tr("ui:dateInput.month"), monthOptions)}
      {field("year", tr("ui:dateInput.year"), yearOptions)}
      {type === "datetime-local" ? (
        <span className="date-input__time" dir="ltr">
          {field("hour", tr("ui:dateInput.hour"), Array.from({ length: 24 }, (_, index) => ({ value: pad(index), label: pad(index) })))}
          <span className="date-input__separator" aria-hidden="true">:</span>
          {field("minute", tr("ui:dateInput.minute"), minutes.map((minute) => ({ value: minute, label: minute })))}
        </span>
      ) : null}
      {name ? <input type="hidden" name={name} value={value} /> : null}
    </span>
  );
}
