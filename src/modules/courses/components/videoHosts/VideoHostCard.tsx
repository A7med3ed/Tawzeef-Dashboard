import { BookOpen, Film, MonitorPlay, Pencil, Power, Trash2 } from "lucide-react";
import { useState } from "react";
import { VideoHostForm, type VideoHostValues } from "@/modules/courses/components/videoHosts/VideoHostForm";
import type { CourseVideoHost } from "@/modules/courses/services/coursesApi";
import { StatusPill } from "@/shared/components/records/StatusPill";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

export function VideoHostCard({ host, canUpdate, canDelete, busy, onSave, onToggle, onDelete }: {
  host: CourseVideoHost;
  canUpdate: boolean;
  canDelete: boolean;
  busy: boolean;
  onSave: (values: VideoHostValues) => Promise<boolean>;
  onToggle: () => void;
  onDelete: () => void;
}) {
  useT();
  const [editing, setEditing] = useState(false);
  const inUse = host.lesson_count > 0;
  const ModeIcon = host.mode === "mp4" ? Film : MonitorPlay;
  return <article className={`video-host-card${host.is_active ? "" : " is-disabled"}`}>
    <header className="video-host-card__header">
      <span className="video-host-card__icon"><ModeIcon aria-hidden="true" size={18} /></span>
      <span className="video-host-card__title"><strong>{host.name}</strong><small dir="ltr">{host.hostname}</small></span>
      <StatusPill value={host.is_active ? "active" : "inactive"} />
    </header>
    <div className="video-host-card__meta">
      <span>{host.mode === "mp4" ? tr("courses:videoHosts.mp4Title") : tr("courses:videoHosts.embedTitle")}</span>
      <span><BookOpen aria-hidden="true" size={13} />{inUse ? tr("courses:videoHosts.usedByLessons", { count: host.lesson_count }) : tr("courses:videoHosts.notUsed")}</span>
    </div>
    {editing ? <VideoHostForm key={`${host.id}-${host.name}-${host.hostname}-${host.mode}`} label={tr("courses:videoHosts.editHost", { name: host.name })} initial={{ name: host.name, hostname: host.hostname, mode: host.mode, is_active: host.is_active }} playbackLocked={inUse} showActive={false} busy={busy} submitLabel={tr("courses:videoHosts.saveChanges")} onCancel={() => setEditing(false)} onSubmit={async (values) => { const saved = await onSave(values); if (saved) setEditing(false); return saved; }} />
      : canUpdate || canDelete ? <div className="video-host-card__actions">
        {canUpdate ? <button aria-label={tr("courses:videoHosts.editHost", { name: host.name })} className="button button--secondary button--small" disabled={busy} onClick={() => setEditing(true)} type="button"><Pencil aria-hidden="true" size={14} />{tr("courses:videoHosts.edit")}</button> : null}
        {canUpdate ? <button className="button button--secondary button--small" disabled={busy} onClick={onToggle} type="button"><Power aria-hidden="true" size={14} />{host.is_active ? tr("courses:hostRow.disable") : tr("courses:hostRow.enable")}</button> : null}
        {canDelete ? <button aria-label={tr("courses:videoHosts.deleteHost", { name: host.name })} title={inUse ? tr("courses:videoHosts.deleteBlocked") : undefined} className="button button--danger button--small" disabled={busy || inUse} onClick={onDelete} type="button"><Trash2 aria-hidden="true" size={14} />{tr("courses:videoHosts.delete")}</button> : null}
      </div> : null}
    {!editing && inUse && host.is_active && canUpdate ? <p className="video-host-card__note">{tr("courses:videoHosts.disableWarning")}</p> : null}
  </article>;
}
