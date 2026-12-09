import { useState, type FormEvent } from "react";
import { Building, Pencil, Plus, Trash2 } from "lucide-react";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";
import { StatusPill } from "@/shared/components/records/StatusPill";
import { ErrorState } from "@/shared/components/feedback/AsyncState";
import type { PlacementOffice, PlacementOfficeInput } from "@/modules/placements/services/placementsApi";

type Draft = { name: string; email: string; phone: string; notes: string };
const empty: Draft = { name: "", email: "", phone: "", notes: "" };

function OfficeDialog({ office, busy, error, onSave, onClose }: { office: PlacementOffice | null; busy: boolean; error: Error | null; onSave: (input: PlacementOfficeInput) => void; onClose: () => void }) {
  const [draft, setDraft] = useState<Draft>(office ? { name: office.name, email: office.email, phone: office.phone ?? "", notes: office.notes ?? "" } : empty);
  const [touched, setTouched] = useState(false);
  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim());
  const nameValid = draft.name.trim().length >= 2;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setTouched(true);
    if (!emailValid || !nameValid || busy) return;
    onSave({ name: draft.name.trim(), email: draft.email.trim(), phone: draft.phone.trim() || null, notes: draft.notes.trim() || null });
  };
  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
      <form className="dialog grid gap-3" role="dialog" aria-modal="true" aria-labelledby="office-dialog-title" noValidate onSubmit={submit}>
        <h2 id="office-dialog-title">{office ? tr("placements:offices.editTitle") : tr("placements:offices.addTitle")}</h2>
        <p>{tr("placements:offices.dialogHelp")}</p>
        <label className="field"><span>{tr("placements:offices.name")}</span><input value={draft.name} maxLength={150} onChange={(event) => setDraft({ ...draft, name: event.target.value })} aria-invalid={touched && !nameValid} /></label>
        {touched && !nameValid ? <small className="field-error">{tr("placements:offices.nameRequired")}</small> : null}
        <label className="field"><span>{tr("placements:offices.email")}</span><input type="email" dir="ltr" value={draft.email} maxLength={255} onChange={(event) => setDraft({ ...draft, email: event.target.value })} aria-invalid={touched && !emailValid} /></label>
        {touched && !emailValid ? <small className="field-error">{tr("placements:offices.emailInvalid")}</small> : null}
        <label className="field"><span>{tr("placements:offices.phone")}</span><input dir="ltr" value={draft.phone} maxLength={40} onChange={(event) => setDraft({ ...draft, phone: event.target.value })} /></label>
        <label className="field"><span>{tr("placements:offices.notes")}</span><textarea className="min-h-20" value={draft.notes} maxLength={1000} onChange={(event) => setDraft({ ...draft, notes: event.target.value })} /></label>
        {error ? <ErrorState error={error} message={error.message} /> : null}
        <div className="dialog__actions">
          <button className="button button--secondary" type="button" disabled={busy} onClick={onClose}>{tr("placements:common.cancel")}</button>
          <button className="button button--primary" type="submit" disabled={busy} aria-busy={busy}>{busy ? tr("placements:common.saving") : tr("placements:offices.save")}</button>
        </div>
      </form>
    </div>
  );
}

export function OfficesPanel({ offices, canManage, busy, error, onSave, onDelete, resetError }: {
  offices: PlacementOffice[];
  canManage: boolean;
  busy: boolean;
  error: Error | null;
  onSave: (id: string | undefined, input: PlacementOfficeInput, done: () => void) => void;
  onDelete: (office: PlacementOffice) => void;
  resetError: () => void;
}) {
  useT("placements");
  const [editing, setEditing] = useState<PlacementOffice | null | undefined>(undefined);
  const close = () => { setEditing(undefined); resetError(); };
  return (
    <article className="panel">
      <div className="panel__header"><div><p className="eyebrow">{tr("placements:offices.eyebrow")}</p><h2>{tr("placements:offices.title")}</h2><p>{tr("placements:offices.description")}</p></div>
        {canManage ? <button className="button button--secondary" type="button" onClick={() => setEditing(null)}><Plus size={16} />{" "}{tr("placements:offices.add")}</button> : null}
      </div>
      {offices.length ? (
        <ul className="mt-3 grid gap-2">
          {offices.map((office) => (
            <li key={office.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-line p-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-soft text-brand"><Building size={17} aria-hidden="true" /></span>
              <span className="min-w-0 flex-1"><strong className="block truncate text-sm">{office.name}</strong><small className="block truncate text-xs text-ink-muted" dir="ltr">{[office.email, office.phone].filter(Boolean).join(" · ")}</small>{office.notes ? <small className="block text-xs text-ink-muted">{office.notes}</small> : null}</span>
              <StatusPill value={office.status} />
              {canManage ? <span className="flex gap-1">
                <button className="button button--secondary" type="button" disabled={busy} onClick={() => onSave(office.id, { status: office.status === "active" ? "inactive" : "active" }, () => undefined)}>{office.status === "active" ? tr("placements:offices.deactivate") : tr("placements:offices.activate")}</button>
                <button className="button button--secondary" type="button" aria-label={tr("placements:offices.editOffice", { name: office.name })} onClick={() => setEditing(office)}><Pencil size={15} /></button>
                <button className="button button--secondary" type="button" aria-label={tr("placements:offices.deleteOffice", { name: office.name })} disabled={busy} onClick={() => onDelete(office)}><Trash2 size={15} /></button>
              </span> : null}
            </li>
          ))}
        </ul>
      ) : <p className="mt-3 text-xs text-ink-muted">{tr("placements:offices.empty")}</p>}
      {editing !== undefined ? <OfficeDialog office={editing} busy={busy} error={error} onClose={close} onSave={(input) => onSave(editing?.id, input, close)} /> : null}
    </article>
  );
}
