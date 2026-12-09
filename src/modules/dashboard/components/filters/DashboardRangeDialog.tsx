import { ErrorState } from "@/shared/components/feedback/AsyncState";
import { DateInput } from "@/shared/components/forms/DateInput";
import {AdminFormErrors, RequiredMark} from "@/shared/components/forms/AdminFormFields";
import {useAdminForm} from "@/shared/hooks/forms/useAdminForm";
import { CalendarDays,X } from "lucide-react";
import { useEffect,useId,useRef } from "react";
import { createPortal } from "react-dom";
import * as yup from "yup";
import { isoDate,latestRange,rangeLabel,type DateRange } from "@/modules/dashboard/utils/dates/dateRange";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

export function RangeDialog({ draft, onChange, onApply, onClose }: { draft: DateRange; onChange: (range: DateRange) => void; onApply: () => void; onClose: () => void }) {
  useT();
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const today = isoDate(new Date());
  const invalid = !draft.from || !draft.to || draft.from > draft.to || draft.to > today;
  const presets = [{ label: tr("dashboard:rangeDialog.latest7Days"), days: 7 }, { label: tr("dashboard:rangeDialog.latest30Days"), days: 30 }, { label: tr("dashboard:rangeDialog.latest90Days"), days: 90 }];
  useEffect(() => { onCloseRef.current = onClose; }, [onClose]);
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    document.body.style.overflow = "hidden";
    dialogRef.current?.querySelector<HTMLElement>("button, input")?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") { onCloseRef.current(); return; }
      if (event.key !== "Tab") return;
      const focusable = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled])') ?? []);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && last && (document.activeElement === first || !dialogRef.current?.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && first && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => { document.body.style.overflow = previousOverflow; window.removeEventListener("keydown", onKeyDown); previousFocus?.focus(); };
  }, []);
  const form = useAdminForm({ initialValues: draft, enableReinitialize: true, validationSchema: yup.object({ from: yup.string().required(() => tr("dashboard:rangeDialog.startDateIsRequired")), to: yup.string().required(() => tr("dashboard:rangeDialog.endDateIsRequired")) }).test("range", () => tr("dashboard:rangeDialog.chooseAValidReportingRangeEnding"), (value) => value.from <= value.to && value.to <= today && Number.isFinite(Date.parse(value.from)) && Number.isFinite(Date.parse(value.to))), onSubmit: () => onApply() });

  return createPortal(<div className="range-dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <div aria-labelledby={titleId} aria-modal="true" className="range-dialog" ref={dialogRef} role="dialog">
      <header><div><p className="eyebrow">{tr("dashboard:rangeDialog.dashboardAnalytics")}</p><h2 id={titleId}>{tr("dashboard:rangeDialog.chooseReportingRange")}</h2><p>{tr("dashboard:rangeDialog.allMetricCardsAndChartsWill")}</p></div><button aria-label={tr("dashboard:rangeDialog.closeDateRange")} className="selection-modal__close" onClick={onClose} type="button"><X size={20} /></button></header>
      <form noValidate onSubmit={form.handleSubmit}>
        <div className="range-presets">{presets.map((preset) => { const candidate = latestRange(preset.days); const active = candidate.from === draft.from && candidate.to === draft.to; return <button className={active ? "range-preset range-preset--active" : "range-preset"} key={preset.days} onClick={() => onChange(candidate)} type="button">{preset.label}</button>; })}</div>
        <div className="range-fields"><label className="field"><span>{tr("dashboard:rangeDialog.from")}{" "}<RequiredMark /></span><DateInput placeholder={tr("dashboard:rangeDialog.startDate")} max={draft.to || today} onChange={(event) => onChange({ ...draft, from: event.target.value })} value={draft.from} /></label><label className="field"><span>{tr("dashboard:rangeDialog.to")}{" "}<RequiredMark /></span><DateInput placeholder={tr("dashboard:rangeDialog.endDate")} max={today} min={draft.from} onChange={(event) => onChange({ ...draft, to: event.target.value })} value={draft.to} /></label></div>
        {invalid ? <ErrorState variant="inline" message={<>{tr("dashboard:rangeDialog.chooseAValidStartDateThat")}</>}   /> : <p className="range-preview"><CalendarDays size={16} /> {rangeLabel(draft)}</p>}
        <AdminFormErrors form={form} />
        <footer><button className="button button--secondary" onClick={onClose} type="button">{tr("dashboard:rangeDialog.cancel")}</button><button className="button button--primary" disabled={invalid} type="submit">{tr("dashboard:rangeDialog.applyRange")}</button></footer>
      </form>
    </div>
  </div>, document.body);
}
