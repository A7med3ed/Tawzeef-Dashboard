import { CalendarDays, ChevronLeft, ChevronRight, Clock3 } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ChangeEvent, type CSSProperties, type KeyboardEvent } from "react";
import { tr } from "@/i18n";
import { intlLocale } from "@/i18n/format";
import { useLocale, useT } from "@/i18n/react";
import { ResponsiveSelect } from "@/shared/components/forms/ResponsiveSelect";

type DateInputType = "date" | "month" | "datetime-local";

type DateInputProps = {
  /** "YYYY-MM-DD", "YYYY-MM" or "YYYY-MM-DDTHH:mm" (by type); "" when nothing is chosen. */
  value?: string;
  type?: DateInputType;
  placeholder?: string;
  min?: string;
  max?: string;
  name?: string;
  id?: string;
  className?: string;
  disabled?: boolean;
  required?: boolean;
  "aria-label"?: string;
  "aria-invalid"?: boolean | "true" | "false";
  "aria-describedby"?: string;
  /** Receives the complete value (or "") as `event.target.value`. */
  onChange?: (event: ChangeEvent<HTMLInputElement>) => void;
};

const pad = (value: number) => String(value).padStart(2, "0");
const iso = (year: number, month: number, day: number) => `${year}-${pad(month + 1)}-${pad(day)}`;
const POPOVER_WIDTH = 304;

function parseDay(value: string) {
  const match = /^(\d{4})-(\d{2})(?:-(\d{2}))?/.exec(value);
  if (!match) return null;
  return { year: Number(match[1]), month: Number(match[2]) - 1, day: Number(match[3] ?? 1) };
}

function todayIso() {
  const now = new Date();
  return iso(now.getFullYear(), now.getMonth(), now.getDate());
}

function shift(dateIso: string, days: number) {
  const parts = parseDay(dateIso)!;
  const next = new Date(parts.year, parts.month, parts.day + days);
  return iso(next.getFullYear(), next.getMonth(), next.getDate());
}

/**
 * Date field that opens a calendar, like the customer app: dates are picked, never typed.
 * Date-time fields add a separate time dropdown. Values keep the native input formats,
 * so callers keep reading `event.target.value`.
 */
export function DateInput({
  value = "",
  type = "date",
  placeholder,
  min,
  max,
  name,
  id,
  className = "",
  disabled,
  required,
  "aria-label": ariaLabel,
  "aria-invalid": ariaInvalid,
  "aria-describedby": describedBy,
  onChange,
}: DateInputProps) {
  useT();
  const { locale, direction } = useLocale();
  const rootRef = useRef<HTMLSpanElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const dialogId = useId();
  const monthMode = type === "month";
  const datePart = value.slice(0, monthMode ? 7 : 10);
  const timePart = type === "datetime-local" ? value.slice(11, 16) : "";
  const minDay = min?.slice(0, 10);
  const maxDay = max?.slice(0, 10);
  const [open, setOpen] = useState(false);
  const [pendingTime, setPendingTime] = useState("");
  const [focused, setFocused] = useState(() => datePart.length === 10 ? datePart : todayIso());
  const [view, setView] = useState(() => parseDay(datePart || minDay || todayIso())!);
  const [position, setPosition] = useState<CSSProperties>();
  const [sheet, setSheet] = useState(false);

  const groupLabel =
    ariaLabel ??
    placeholder ??
    (monthMode ? tr("ui:dateInput.chooseMonth") : type === "datetime-local" ? tr("ui:dateInput.chooseDateTime") : tr("ui:dateInput.chooseDate"));
  const emptyText = placeholder ?? (monthMode ? tr("ui:dateInput.chooseMonth") : tr("ui:dateInput.chooseDate"));
  const intl = intlLocale();
  const shown = useMemo(() => {
    const parts = parseDay(datePart);
    if (!parts || datePart.length !== (monthMode ? 7 : 10)) return "";
    return new Intl.DateTimeFormat(intl, monthMode ? { month: "long", year: "numeric" } : { day: "numeric", month: "short", year: "numeric" })
      .format(new Date(parts.year, parts.month, parts.day));
  }, [datePart, intl, monthMode]);

  const emit = (next: string) => {
    if (next === value) return;
    const target = { name: name ?? "", value: next };
    onChange?.({ target, currentTarget: target } as unknown as ChangeEvent<HTMLInputElement>);
  };

  const outside = (candidate: string) => {
    const size = candidate.length;
    if (minDay && candidate < minDay.slice(0, size)) return true;
    return Boolean(maxDay && candidate > maxDay.slice(0, size));
  };

  const openCalendar = () => {
    const base = datePart.length >= 7 ? datePart : todayIso();
    const parts = parseDay(base)!;
    setView(parts);
    setFocused(datePart.length === 10 ? datePart : outside(todayIso()) ? (minDay ?? todayIso()) : todayIso());
    setOpen(true);
  };

  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) triggerRef.current?.focus();
  };

  const pick = (dateIso: string) => {
    if (type === "datetime-local") emit(`${dateIso}T${timePart || pendingTime || "09:00"}`);
    else emit(dateIso);
    close();
  };

  // Place the calendar next to the field (above it when there is no room below); phones get a bottom sheet.
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const narrow = window.matchMedia?.("(max-width: 640px)").matches ?? false;
      setSheet(narrow);
      const rect = triggerRef.current?.getBoundingClientRect();
      if (narrow || !rect) { setPosition(undefined); return; }
      const height = popoverRef.current?.offsetHeight ?? 360;
      const below = rect.bottom + 6;
      const top = below + height > window.innerHeight - 8 && rect.top - height - 6 > 8 ? rect.top - height - 6 : below;
      const start = direction === "rtl" ? rect.right - POPOVER_WIDTH : rect.left;
      const left = Math.min(Math.max(8, start), window.innerWidth - POPOVER_WIDTH - 8);
      setPosition({ top, left, width: POPOVER_WIDTH });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => { window.removeEventListener("resize", place); window.removeEventListener("scroll", place, true); };
  }, [open, direction, view]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    return () => document.removeEventListener("pointerdown", onPointer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const selector = monthMode ? `[data-month="${datePart || focused.slice(0, 7)}"]` : `[data-date="${focused}"]`;
    const target = popoverRef.current?.querySelector<HTMLButtonElement>(selector) ?? popoverRef.current?.querySelector<HTMLButtonElement>("[data-date]:not(:disabled), [data-month]:not(:disabled)");
    target?.focus({ preventScroll: true });
  }, [open, focused, monthMode, datePart, view]);

  const weekStart = locale === "ar" ? 6 : 0;
  const weekdays = useMemo(() => {
    const format = new Intl.DateTimeFormat(intl, { weekday: locale === "ar" ? "narrow" : "short" });
    return Array.from({ length: 7 }, (_, index) => format.format(new Date(2023, 0, 1 + ((weekStart + index) % 7))));
  }, [intl, locale, weekStart]);
  const monthNames = useMemo(() => {
    const format = new Intl.DateTimeFormat(intl, { month: "long" });
    return Array.from({ length: 12 }, (_, index) => format.format(new Date(2000, index, 1)));
  }, [intl]);
  const dayLabel = useMemo(() => new Intl.DateTimeFormat(intl, { weekday: "long", day: "numeric", month: "long", year: "numeric" }), [intl]);
  const thisYear = new Date().getFullYear();
  const firstYear = minDay ? Number(minDay.slice(0, 4)) : thisYear - 10;
  const lastYear = maxDay ? Number(maxDay.slice(0, 4)) : thisYear + 10;
  const years = Array.from({ length: Math.max(lastYear, view.year) - Math.min(firstYear, view.year) + 1 }, (_, index) => Math.min(firstYear, view.year) + index);

  const moveView = (months: number) => {
    const next = new Date(view.year, view.month + months, 1);
    setView({ year: next.getFullYear(), month: next.getMonth(), day: 1 });
  };
  const onGridKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const steps: Record<string, number> = { ArrowLeft: direction === "rtl" ? 1 : -1, ArrowRight: direction === "rtl" ? -1 : 1, ArrowUp: -7, ArrowDown: 7 };
    if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(); return; }
    if (monthMode || !(event.key in steps)) return;
    event.preventDefault();
    const next = shift(focused, steps[event.key]!);
    const parts = parseDay(next)!;
    setFocused(next);
    if (parts.month !== view.month || parts.year !== view.year) setView(parts);
  };

  const days = useMemo(() => {
    const first = new Date(view.year, view.month, 1);
    const offset = (first.getDay() - weekStart + 7) % 7;
    const count = new Date(view.year, view.month + 1, 0).getDate();
    return [...Array.from({ length: offset }, () => null), ...Array.from({ length: count }, (_, index) => iso(view.year, view.month, index + 1))];
  }, [view, weekStart]);

  const times = useMemo(() => {
    const format = new Intl.DateTimeFormat(intl, { hour: "numeric", minute: "2-digit" });
    const list = Array.from({ length: 96 }, (_, index) => `${pad(Math.floor(index / 4))}:${pad((index % 4) * 15)}`);
    const current = timePart || pendingTime;
    if (current && !list.includes(current)) list.push(current);
    return list.sort().map((time) => ({ value: time, label: format.format(new Date(2000, 0, 1, Number(time.slice(0, 2)), Number(time.slice(3, 5)))) }));
  }, [intl, timePart, pendingTime]);

  const today = todayIso();
  const prevLabel = monthMode ? tr("ui:dateInput.previousYear") : tr("ui:dateInput.previousMonth");
  const nextLabel = monthMode ? tr("ui:dateInput.nextYear") : tr("ui:dateInput.nextMonth");
  const step = monthMode ? 12 : 1;
  const Prev = direction === "rtl" ? ChevronRight : ChevronLeft;
  const Next = direction === "rtl" ? ChevronLeft : ChevronRight;

  return (
    <span ref={rootRef} className={`date-picker ${className}`.trim()} data-type={type} data-empty={!value} role="group" aria-label={groupLabel}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        className="date-picker__trigger"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? dialogId : undefined}
        aria-label={`${groupLabel}: ${shown || emptyText}`}
        aria-invalid={ariaInvalid}
        aria-describedby={describedBy}
        aria-required={required || undefined}
        disabled={disabled}
        onClick={() => (open ? close() : openCalendar())}
      >
        <CalendarDays size={16} aria-hidden="true" />
        <span className={shown ? "date-picker__value" : "date-picker__placeholder"}>{shown || emptyText}</span>
      </button>
      {type === "datetime-local" ? (
        <span className="date-picker__time">
          <Clock3 size={15} aria-hidden="true" />
          <ResponsiveSelect
            aria-label={tr("ui:dateInput.time")}
            mobileTitle={`${groupLabel} · ${tr("ui:dateInput.time")}`}
            aria-invalid={ariaInvalid}
            disabled={disabled}
            value={timePart || pendingTime}
            onChange={(event) => {
              const time = event.target.value;
              setPendingTime(time);
              if (datePart.length === 10 && time) emit(`${datePart}T${time}`);
            }}
          >
            <option value="">{tr("ui:dateInput.time")}</option>
            {times.map((time) => <option key={time.value} value={time.value}>{time.label}</option>)}
          </ResponsiveSelect>
        </span>
      ) : null}
      {name ? <input type="hidden" name={name} value={value} disabled={disabled} /> : null}
      {open ? (
        <>
          {sheet ? <span className="date-picker__backdrop" aria-hidden="true" onClick={(event) => { event.preventDefault(); close(); }} /> : null}
          <div
            ref={popoverRef}
            id={dialogId}
            role="dialog"
            aria-label={groupLabel}
            className={`date-picker__popover ${sheet ? "date-picker__popover--sheet" : ""}`}
            style={position}
            onKeyDown={onGridKey}
            onClick={(event) => { if (!(event.target as HTMLElement).closest("button, select")) event.preventDefault(); }}
          >
            <div className="date-picker__header">
              <button type="button" className="date-picker__nav" aria-label={prevLabel} onClick={() => moveView(-step)}><Prev size={17} aria-hidden="true" /></button>
              <div className="date-picker__heading">
                {!monthMode ? (
                  <select aria-label={tr("ui:dateInput.month")} value={view.month} onChange={(event) => setView({ ...view, month: Number(event.target.value) })}>
                    {monthNames.map((month, index) => <option key={month} value={index}>{month}</option>)}
                  </select>
                ) : null}
                <select aria-label={tr("ui:dateInput.year")} value={view.year} onChange={(event) => setView({ ...view, year: Number(event.target.value) })}>
                  {years.map((year) => <option key={year} value={year}>{year}</option>)}
                </select>
              </div>
              <button type="button" className="date-picker__nav" aria-label={nextLabel} onClick={() => moveView(step)}><Next size={17} aria-hidden="true" /></button>
            </div>
            {monthMode ? (
              <div className="date-picker__months">
                {monthNames.map((month, index) => {
                  const key = `${view.year}-${pad(index + 1)}`;
                  return (
                    <button key={key} type="button" data-month={key} aria-pressed={key === datePart} disabled={outside(key)}
                      className={`date-picker__month ${key === datePart ? "is-selected" : ""}`} onClick={() => pick(key)}>
                      {month}
                    </button>
                  );
                })}
              </div>
            ) : (
              <>
                <div className="date-picker__weekdays" aria-hidden="true">{weekdays.map((day, index) => <span key={index}>{day}</span>)}</div>
                <div className="date-picker__days">
                  {days.map((day, index) => {
                    if (!day) return <span key={`blank-${index}`} />;
                    const parts = parseDay(day)!;
                    const selected = day === datePart;
                    return (
                      <button
                        key={day}
                        type="button"
                        data-date={day}
                        tabIndex={day === focused ? 0 : -1}
                        aria-pressed={selected}
                        aria-current={day === today ? "date" : undefined}
                        aria-label={dayLabel.format(new Date(parts.year, parts.month, parts.day))}
                        disabled={outside(day)}
                        className={`date-picker__day ${selected ? "is-selected" : ""} ${day === today ? "is-today" : ""}`}
                        onClick={() => pick(day)}
                        onFocus={() => setFocused(day)}
                      >
                        {new Intl.NumberFormat(intl).format(parts.day)}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
            <div className="date-picker__footer">
              {!monthMode && !outside(today) ? (
                <button type="button" className="date-picker__link" onClick={() => pick(today)}>{tr("ui:dateInput.today")}</button>
              ) : <span />}
              {value ? (
                <button type="button" className="date-picker__link date-picker__link--muted" onClick={() => { setPendingTime(""); emit(""); close(); }}>{tr("ui:dateInput.clear")}</button>
              ) : null}
            </div>
          </div>
        </>
      ) : null}
    </span>
  );
}
