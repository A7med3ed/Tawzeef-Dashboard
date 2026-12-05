import type { AdminAnnouncement } from "@/modules/announcements/services/announcementsApi";

const bar = "my-2 h-2.5 w-full max-w-xs overflow-hidden rounded-full accent-indigo-600 [&::-webkit-progress-bar]:rounded-full [&::-webkit-progress-bar]:bg-slate-100 [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-indigo-600 [&::-moz-progress-bar]:bg-indigo-600";

export function AnnouncementProgress({ item }: { item: AdminAnnouncement }) {
  const preparing = item.status === "preparing" || item.status === "preparation_failed";
  const handled = Math.min(item.recipient_count, item.delivered + item.skipped + item.failed);
  const percent = item.recipient_count > 0 ? Math.round(handled / item.recipient_count * 100) : 0;
  const livePending = item.live_pending ?? Math.max(0, item.delivered - (item.live_sent ?? 0) - (item.live_failed ?? 0));
  return <div className="min-w-52 max-w-xs">
    {preparing ? <>
      {item.status === "preparing" ? <progress className={bar} aria-label={`Audience preparation for ${item.title}`} /> : null}
      <span>{(item.prepared ?? 0).toLocaleString("en")} prepared · not sent</span>
    </> : <>
      {!["preview", "expired"].includes(item.status) ? <><progress className={bar} max={Math.max(1, item.recipient_count)} value={handled} aria-label={`Delivery progress for ${item.title}`} /><small className="report-cell-caption">{percent}% processed</small></> : null}
      <span>{item.delivered.toLocaleString("en")} delivered · {item.pending.toLocaleString("en")} pending</span>
      <small className="report-cell-caption">{item.skipped.toLocaleString("en")} skipped · {item.failed.toLocaleString("en")} failed · {item.recipient_count.toLocaleString("en")} selected</small>
    </>}
    {item.bulk || item.live_pending !== undefined ? <small className="report-cell-caption">Live updates: {(item.live_sent ?? 0).toLocaleString("en")} acknowledged · {livePending.toLocaleString("en")} pending · {(item.live_failed ?? 0).toLocaleString("en")} failed. Inbox delivery is independent.</small> : null}
    {item.background_running ? <small className="report-cell-caption">Background work continues on the server.</small> : null}
    {item.delivery_details_retained === false ? <small className="report-cell-caption">Summary retained; detailed delivery records have expired.</small> : null}
  </div>;
}
