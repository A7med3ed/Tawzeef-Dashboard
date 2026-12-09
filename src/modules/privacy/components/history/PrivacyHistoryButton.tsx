import { History, X } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { PrivacyQueue, PrivacyRecord } from "@/modules/privacy/services/privacyApi";
import { StatusPill } from "@/shared/components/records/StatusPill";
import {formatDate} from "@/shared/utils/dates/formatDate";
import {humanize} from "@/shared/utils/text/humanize";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

function actorName(actor: PrivacyRecord["creator"], id?: number | null) {
  return actor ? `${actor.first_name} ${actor.last_name}` : id ? tr("privacy:privacyHistoryDialog.user", { value: "", user_id: id }).trim() : tr("privacy:privacyHistoryButton.systemSelfService");
}

function PrivacyHistoryDialog({ item, queue, onClose }: { item: PrivacyRecord; queue: PrivacyQueue; onClose: () => void }) {
  useT();
  const titleId = useId();
  const descriptionId = useId();
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    const appRoot = document.getElementById("root");
    const previousInert = appRoot?.getAttribute("inert");
    appRoot?.setAttribute("inert", "");
    document.body.style.overflow = "hidden";
    panel.current?.querySelector<HTMLButtonElement>("button")?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      } else if (event.key === "Tab") {
        const targets = Array.from(panel.current?.querySelectorAll<HTMLElement>('button, [tabindex="0"]') ?? []);
        if (!targets.length) return;
        event.preventDefault();
        const index = targets.indexOf(document.activeElement as HTMLElement);
        const next = index < 0 ? (event.shiftKey ? targets.length - 1 : 0) : (index + (event.shiftKey ? -1 : 1) + targets.length) % targets.length;
        targets[next]?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      if (previousInert == null) appRoot?.removeAttribute("inert");
      else appRoot?.setAttribute("inert", previousInert);
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [onClose]);

  const entries: Array<[string, ReactNode]> = queue === "legal-holds" ? [
    [tr("privacy:privacyHistoryButton.created"), formatDate(item.created_at, true)], [tr("privacy:privacyHistoryButton.createdBy"), actorName(item.creator, item.created_by)],
    [tr("privacy:privacyHistoryButton.reviewDate"), formatDate(item.review_at, true)], [tr("privacy:privacyHistoryButton.released"), formatDate(item.released_at, true)],
    [tr("privacy:privacyHistoryButton.releasedBy"), item.released_at ? actorName(item.release_actor, item.released_by) : "—"], [tr("privacy:privacyHistoryButton.releaseReason"), item.release_reason ?? "—"],
    [tr("privacy:privacyHistoryButton.evidenceRetainedUntil"), item.released_at ? formatDate(item.evidence_retain_until, true) : tr("privacy:privacyHistoryButton.untilExplicitRelease")],
  ] : queue === "exports" ? [
    [tr("privacy:privacyHistoryButton.requested"), formatDate(item.requested_at ?? item.created_at, true)], [tr("privacy:privacyHistoryButton.completed"), formatDate(item.completed_at ?? item.ready_at, true)],
    [tr("privacy:privacyHistoryButton.expires"), formatDate(item.expires_at, true)], [tr("privacy:privacyHistoryButton.retryEligibility"), item.can_retry ? tr("privacy:privacyHistoryButton.available") : tr("privacy:privacyHistoryButton.notEligible")],
  ] : [
    [tr("privacy:privacyHistoryButton.requested"), formatDate(item.requested_at, true)], [tr("privacy:privacyHistoryButton.scheduledExecution"), formatDate(item.execute_after, true)],
    [tr("privacy:privacyHistoryButton.cancelled"), formatDate(item.cancelled_at, true)], [tr("privacy:privacyHistoryButton.cancelledBy"), item.cancelled_at ? actorName(item.cancellation_actor, item.cancelled_by) : "—"],
    [tr("privacy:privacyHistoryButton.cancellationReason"), item.cancellation_reason ?? "—"], [tr("privacy:privacyHistoryButton.completed"), formatDate(item.completed_at, true)],
    [tr("privacy:privacyHistoryButton.processingAttempts"), item.attempts ?? 0], [tr("privacy:privacyHistoryButton.lastAttempted"), formatDate(item.last_attempted_at, true)],
    [tr("privacy:privacyHistoryButton.lastFailure"), formatDate(item.failed_at, true)], [tr("privacy:privacyHistoryButton.cancellationEligibility"), item.can_cancel ? tr("privacy:privacyHistoryButton.available") : tr("privacy:privacyHistoryButton.notEligible")],
    [tr("privacy:privacyHistoryButton.extraDetailsRemoved"), formatDate(item.minimized_at, true)],
  ];

  return createPortal(
    <div className="dialog-backdrop privacy-history-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section ref={panel} className="privacy-history-dialog" role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={descriptionId}>
        <header>
          <div><p className="eyebrow">{humanize(queue)}</p><h2 id={titleId}>{tr("privacy:privacyHistoryDialog.privacyOperationHistory")}</h2><p id={descriptionId}>{tr("privacy:privacyHistoryDialog.user", { value: item.user ? `${item.user.first_name} ${item.user.last_name} · ` : "", user_id: item.user_id })}</p></div>
          <button aria-label={tr("privacy:privacyHistoryDialog.closeHistory")} className="button button--secondary button--icon" onClick={onClose} type="button"><X size={18} aria-hidden="true" /></button>
        </header>
        <div className="privacy-history-dialog__body" role="region" aria-label={tr("privacy:privacyHistoryDialog.historyDetails")} tabIndex={0}>
          <div className="privacy-history-dialog__identity"><span>{tr("privacy:privacyHistoryDialog.operation", { id: item.id })}</span><StatusPill value={item.status ?? (item.released_at ? "released" : "active")} /></div>
          {queue === "legal-holds" ? <section className="privacy-history-dialog__context"><h3>{item.reference ?? tr("privacy:privacyHistoryDialog.legalHold")}</h3><p>{item.reason ?? tr("privacy:privacyHistoryDialog.noReasonRecorded")}</p><small>{tr("privacy:privacyHistoryDialog.scopeEntireAccount")}</small></section> : null}
          {item.failure_class && queue !== "legal-holds" ? <section className="privacy-history-dialog__context"><h3>{tr("privacy:privacyHistoryDialog.processingFailure")}</h3><p>{tr("privacy:privacyHistoryDialog.theRequestCouldNotBeCompleted")}</p></section> : null}
          <dl className="privacy-history-dialog__fields">{entries.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        </div>
        <footer><button className="button button--secondary button--small" onClick={onClose} type="button">{tr("privacy:privacyHistoryDialog.close")}</button></footer>
      </section>
    </div>, document.body,
  );
}

export function PrivacyHistoryButton({ item, queue }: { item: PrivacyRecord; queue: PrivacyQueue }) {
  useT();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return <>
    <button className="application-open-link privacy-history-trigger" aria-haspopup="dialog" onClick={() => setOpen(true)} type="button"><History size={14} aria-hidden="true" />{tr("privacy:privacyHistoryButton.viewHistory")}</button>
    {open ? <PrivacyHistoryDialog item={item} queue={queue} onClose={close} /> : null}
  </>;
}
