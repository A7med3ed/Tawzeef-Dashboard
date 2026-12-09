import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { StatusPill } from "@/shared/components/records/StatusPill";
import { DetailAvatar } from "@/shared/components/records/DetailAvatar";
import type { StatusPillDomain } from "@/shared/utils/status/statusPill";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

export function AdminDetailHero({ icon: Icon, avatar, imageSource, imageFit = "cover", eyebrow, title, description, meta, status, statusDomain, statusLabel = tr("ui:adminDetail.currentStatus"), reference }: {
  icon: LucideIcon;
  avatar?: ReactNode;
  imageSource?: string;
  imageFit?: "cover" | "contain";
  eyebrow: string;
  title: string;
  description?: string;
  meta?: ReactNode;
  status?: string;
  statusDomain?: StatusPillDomain;
  statusLabel?: string;
  reference?: string;
}) {
  useT();
  return <section className="application-detail-hero" aria-label={tr("ui:adminDetailHero.summary", { eyebrow: eyebrow })}>
    <div className="application-detail-identity">
      <span className={`application-detail-avatar${imageFit === "contain" ? " application-detail-avatar--logo" : ""}`}><DetailAvatar source={imageSource} fallback={avatar ?? <Icon aria-hidden="true" size={28} />} /></span>
      <div><p className="eyebrow">{eyebrow}</p><h2>{title}</h2>{description ? <p>{description}</p> : null}{meta ? <div className="application-detail-contact">{meta}</div> : null}</div>
    </div>
    {status || reference ? <div className="application-detail-state"><span>{statusLabel}</span>{status ? <StatusPill value={status} domain={statusDomain} /> : null}{reference ? <small>{reference}</small> : null}</div> : null}
  </section>;
}

export function AdminDetailMetrics({ items }: { items: Array<{ label: string; value: ReactNode; icon: LucideIcon }> }) {
  return <div className="application-milestones">{items.map(({ label, value, icon: Icon }) => <article key={label}><span><Icon aria-hidden="true" size={18} /></span><div><small>{label}</small><strong>{value}</strong></div></article>)}</div>;
}

export function AdminDetailPanelHeader({ icon: Icon, eyebrow, title, description, warning = false }: {
  icon: LucideIcon;
  eyebrow?: string;
  title: string;
  description?: string;
  warning?: boolean;
}) {
  return <div className="panel__header"><div>{eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}<h2>{title}</h2>{description ? <p>{description}</p> : null}</div><span className={`application-panel-icon${warning ? " application-panel-icon--warning" : ""}`}><Icon aria-hidden="true" size={20} /></span></div>;
}
