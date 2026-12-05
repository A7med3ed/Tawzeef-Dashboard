import { History, X } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { PrivacyQueue, PrivacyRecord } from "@/modules/privacy/services/privacyApi";
import { StatusPill } from "@/shared/components/records/StatusPill";
import {formatDate} from "@/shared/utils/dates/formatDate";
import {humanize} from "@/shared/utils/text/humanize";

function actorName(actor: PrivacyRecord["creator"], id?: number | null) {
  return actor ? `${actor.first_name} ${actor.last_name}` : id ? `User #${id}` : "System / self-service";
}

function PrivacyHistoryDialog({ item, queue, onClose }: { item: PrivacyRecord; queue: PrivacyQueue; onClose: () => void }) {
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
    ["Created", formatDate(item.created_at, true)], ["Created by", actorName(item.creator, item.created_by)],
    ["Review date", formatDate(item.review_at, true)], ["Released", formatDate(item.released_at, true)],
    ["Released by", item.released_at ? actorName(item.release_actor, item.released_by) : "—"], ["Release reason", item.release_reason ?? "—"],
    ["Evidence retained until", item.released_at ? formatDate(item.evidence_retain_until, true) : "Until explicit release; no expiry"],
  ] : queue === "exports" ? [
    ["Requested", formatDate(item.requested_at ?? item.created_at, true)], ["Completed", formatDate(item.completed_at ?? item.ready_at, true)],
    ["Expires", formatDate(item.expires_at, true)], ["Retry eligibility", item.can_retry ? "Available" : "Not eligible"],
  ] : [
    ["Requested", formatDate(item.requested_at, true)], ["Scheduled execution", formatDate(item.execute_after, true)],
    ["Cancelled", formatDate(item.cancelled_at, true)], ["Cancelled by", item.cancelled_at ? actorName(item.cancellation_actor, item.cancelled_by) : "—"],
    ["Cancellation reason", item.cancellation_reason ?? "—"], ["Completed", formatDate(item.completed_at, true)],
    ["Processing attempts", item.attempts ?? 0], ["Last attempted", formatDate(item.last_attempted_at, true)],
    ["Last failure", formatDate(item.failed_at, true)], ["Cancellation eligibility", item.can_cancel ? "Available" : "Not eligible"],
    ["Extra details removed", formatDate(item.minimized_at, true)],
  ];

  return createPortal(
    <div className="dialog-backdrop privacy-history-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section ref={panel} className="privacy-history-dialog" role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={descriptionId}>
        <header>
          <div><p className="eyebrow">{humanize(queue)}</p><h2 id={titleId}>Privacy operation history</h2><p id={descriptionId}>{item.user ? `${item.user.first_name} ${item.user.last_name} · ` : ""}User #{item.user_id}</p></div>
          <button aria-label="Close history" className="button button--secondary button--icon" onClick={onClose} type="button"><X size={18} aria-hidden="true" /></button>
        </header>
        <div className="privacy-history-dialog__body" role="region" aria-label="History details" tabIndex={0}>
          <div className="privacy-history-dialog__identity"><span>Operation {item.id}</span><StatusPill value={item.status ?? (item.released_at ? "released" : "active")} /></div>
          {queue === "legal-holds" ? <section className="privacy-history-dialog__context"><h3>{item.reference ?? "Legal hold"}</h3><p>{item.reason ?? "No reason recorded."}</p><small>Scope: entire account</small></section> : null}
          {item.failure_class && queue !== "legal-holds" ? <section className="privacy-history-dialog__context"><h3>Processing failure</h3><p>The request could not be completed. Review its status and the available next steps.</p></section> : null}
          <dl className="privacy-history-dialog__fields">{entries.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        </div>
        <footer><button className="button button--secondary button--small" onClick={onClose} type="button">Close</button></footer>
      </section>
    </div>, document.body,
  );
}

export function PrivacyHistoryButton({ item, queue }: { item: PrivacyRecord; queue: PrivacyQueue }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return <>
    <button className="application-open-link privacy-history-trigger" aria-haspopup="dialog" onClick={() => setOpen(true)} type="button"><History size={14} aria-hidden="true" />View history</button>
    {open ? <PrivacyHistoryDialog item={item} queue={queue} onClose={close} /> : null}
  </>;
}
