import { ErrorState } from "@/shared/components/feedback/AsyncState";
import * as yup from "yup";
import {useAdminForm} from "@/shared/hooks/forms/useAdminForm";
import {AdminFormErrors, RequiredMark} from "@/shared/components/forms/AdminFormFields";
import {requiredText} from "@/shared/validation/filters/filterSchema";
import { useEffect } from "react";
import { ResponsiveSelect } from "@/shared/components/forms/ResponsiveSelect";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

export type ConfirmDialogState = {
  title: string;
  message: string;
  confirmLabel: string;
  tone?: "primary" | "danger";
  requireReason?: boolean;
  reasonOptions?: Array<{ value: string; label: string }>;
};

export function ConfirmDialog({
  state,
  reason,
  onReasonChange,
  busy,
  onCancel,
  onConfirm,
  reasonCode = "other",
  onReasonCodeChange,
  error,
  confirmDisabled = false,
}: {
  state: ConfirmDialogState | null;
  reason: string;
  onReasonChange: (value: string) => void;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  reasonCode?: string;
  onReasonCodeChange?: (value: string) => void;
  error?: string;
  confirmDisabled?: boolean;
}) {
  useT();
  const form = useAdminForm({ initialValues: { reason, reasonCode }, enableReinitialize: true, validationSchema: yup.object({ reason: state?.requireReason ? requiredText(() => tr("ui:confirmDialog.reason"), 1000) : yup.string().max(1000), reasonCode: state?.reasonOptions?.length ? yup.string().oneOf(state.reasonOptions.map((option) => option.value)).required() : yup.string() }), onSubmit: () => onConfirm() });
  useEffect(() => {
    if (!state) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy && !document.querySelector(".selection-modal")) onCancel();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [busy, onCancel, state]);

  if (!state) return null;
  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={busy ? undefined : onCancel}>
      <section
        aria-labelledby="confirm-dialog-title"
        aria-modal="true"
        className="dialog"
        onMouseDown={(event) => event.stopPropagation()}
        role="dialog"
      >
        <h2 id="confirm-dialog-title">{state.title}</h2>
        <p>{state.message}</p>
        <form noValidate onSubmit={form.handleSubmit}>
        {state.requireReason ? (
          <>
          {state.reasonOptions?.length ? <label className="field"><span>{tr("ui:confirmDialog.reasonCategory")}</span><ResponsiveSelect mobileTitle={tr("ui:confirmDialog.selectReasonCategory")} value={reasonCode} onChange={(event) => onReasonCodeChange?.(event.target.value)}>{state.reasonOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</ResponsiveSelect></label> : null}
          <label className="field dialog__reason">
            <span>{tr("ui:confirmDialog.reason")}{" "}<RequiredMark /></span>
            <textarea
              autoFocus
              maxLength={1000}
              onChange={(event) => onReasonChange(event.target.value)}
              placeholder={tr("ui:confirmDialog.recordAClearReasonForThe")}
              rows={4}
              value={reason}
            />
          </label>
          </>
        ) : null}
        <AdminFormErrors form={form} />
        {error ? <ErrorState variant="inline" message={<>{error}</>}  className="form-error" /> : null}
        <div className="dialog__actions">
          <button className="button button--secondary" disabled={busy} onClick={onCancel} type="button">{tr("ui:confirmDialog.cancel")}</button>
          <button
            className={`button ${state.tone === "danger" ? "button--danger" : "button--primary"}`}
            disabled={busy || confirmDisabled}
            type="submit"
          >
            {busy ? tr("ui:confirmDialog.working") : state.confirmLabel}
          </button>
        </div>
        </form>
      </section>
    </div>
  );
}
