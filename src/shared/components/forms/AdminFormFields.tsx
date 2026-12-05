import { ErrorState } from "@/shared/components/feedback/AsyncState";
import { getIn } from "formik";
import type { ReactNode } from "react";

export function RequiredMark() { return <span className="required-mark" aria-hidden="true">*</span>; }

type ErrorForm = { errors: object; touched: object; submitCount: number };
export function AdminFormErrors({ form }: { form: ErrorForm }) {
  if (!form.submitCount) return null;
  const collect = (value: unknown): string[] => typeof value === "string" ? [value] : value && typeof value === "object" ? Object.values(value).flatMap(collect) : [];
  const errors = [...new Set(collect(form.errors))];
  return errors.length ? <ErrorState variant="inline" message={<>{errors.map((message) => <p key={message}>{message}</p>)}</>}  className="form-error" /> : null;
}

export function AdminFormField({ form, name, label, required, hint, wide, children }: { form: ErrorForm; name: string; label: string; required?: boolean; hint?: string; wide?: boolean; children: ReactNode }) {
  const error: unknown = getIn(form.errors, name);
  const visible = form.submitCount > 0 || Boolean(getIn(form.touched, name));
  return <label className={`field${wide ? " form-grid__wide" : ""}`}><span>{label}{required ? <RequiredMark /> : null}{hint ? <small>{hint}</small> : null}</span>{children}{visible && typeof error === "string" ? <small className="field-error">{error}</small> : null}</label>;
}
