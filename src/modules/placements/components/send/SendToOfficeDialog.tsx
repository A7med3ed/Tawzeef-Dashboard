import { useState, type FormEvent } from "react";
import { Send, X } from "lucide-react";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";
import { ErrorState } from "@/shared/components/feedback/AsyncState";
import { ResponsiveSelect } from "@/shared/components/forms/ResponsiveSelect";
import type { PlacementHire, PlacementOffice } from "@/modules/placements/services/placementsApi";

export function SendToOfficeDialog({ hires, offices, busy, error, onRemove, onSend, onClose }: {
  hires: PlacementHire[];
  offices: PlacementOffice[];
  busy: boolean;
  error: Error | null;
  onRemove: (hire: PlacementHire) => void;
  onSend: (officeId: string, note: string) => void;
  onClose: () => void;
}) {
  useT("placements");
  const active = offices.filter((office) => office.status === "active");
  const [officeId, setOfficeId] = useState(active[0]?.id ?? "");
  const [note, setNote] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const office = active.find((item) => item.id === officeId);
  const ready = Boolean(office) && hires.length > 0 && confirmed && !busy;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (ready) onSend(officeId, note.trim());
  };
  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
      <form className="dialog grid max-h-[90dvh] gap-3 overflow-y-auto sm:w-[36rem]" role="dialog" aria-modal="true" aria-labelledby="send-office-title" noValidate onSubmit={submit}>
        <h2 id="send-office-title">{tr("placements:send.title")}</h2>
        <p>{tr("placements:send.description")}</p>
        {active.length ? (
          <label className="field"><span>{tr("placements:send.office")}</span><ResponsiveSelect mobileTitle={tr("placements:send.office")} value={officeId} onChange={(event) => setOfficeId(event.target.value)}>{active.map((item) => <option key={item.id} value={item.id}>{`${item.name} (${item.email})`}</option>)}</ResponsiveSelect></label>
        ) : <p className="field-error">{tr("placements:send.noOffices")}</p>}
        <div>
          <p className="text-xs font-semibold text-ink">{tr("placements:send.candidates", { count: hires.length })}</p>
          <ul className="mt-2 grid max-h-48 gap-1.5 overflow-y-auto">
            {hires.map((hire) => (
              <li key={hire.application_id} className="flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-xs">
                <span className="min-w-0 flex-1"><strong className="block truncate">{hire.candidate.name}</strong><span className="block truncate text-ink-muted">{hire.job.title} · {hire.company.name}</span></span>
                <button type="button" className="button button--secondary" aria-label={tr("placements:send.remove", { name: hire.candidate.name })} disabled={busy} onClick={() => onRemove(hire)}><X size={14} /></button>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-xl border border-brand/15 bg-brand-soft/60 p-3 text-xs leading-5 text-ink-muted">
          <strong className="block text-ink">{tr("placements:send.includedTitle")}</strong>
          {tr("placements:send.included")}
        </div>
        <label className="field"><span>{tr("placements:send.note")}</span><textarea className="min-h-20" value={note} maxLength={2000} onChange={(event) => setNote(event.target.value)} /></label>
        <label className="flex items-start gap-2 text-xs leading-5 text-ink"><input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-brand" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />{tr("placements:send.confirm", { office: office?.name ?? "—" })}</label>
        {error ? <ErrorState error={error} message={error.message} /> : null}
        <div className="dialog__actions">
          <button className="button button--secondary" type="button" disabled={busy} onClick={onClose}>{tr("placements:common.cancel")}</button>
          <button className="button button--primary" type="submit" disabled={!ready} aria-busy={busy}><Send size={15} />{" "}{busy ? tr("placements:send.sending") : tr("placements:send.send")}</button>
        </div>
      </form>
    </div>
  );
}
