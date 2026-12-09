import { formatNumber } from "@/i18n/format";
import type { AdminAnnouncement } from "@/modules/announcements/services/announcementsApi";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

const bar = "my-2 h-2.5 w-full max-w-xs overflow-hidden rounded-full accent-indigo-600 [&::-webkit-progress-bar]:rounded-full [&::-webkit-progress-bar]:bg-slate-100 [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-indigo-600 [&::-moz-progress-bar]:bg-indigo-600";

export function AnnouncementProgress({ item }: { item: AdminAnnouncement }) {
  useT();
  const preparing = item.status === "preparing" || item.status === "preparation_failed";
  const handled = Math.min(item.recipient_count, item.delivered + item.skipped + item.failed);
  const percent = item.recipient_count > 0 ? Math.round(handled / item.recipient_count * 100) : 0;
  const livePending = item.live_pending ?? Math.max(0, item.delivered - (item.live_sent ?? 0) - (item.live_failed ?? 0));
  return <div className="min-w-52 max-w-xs">
    {preparing ? <>
      {item.status === "preparing" ? <progress className={bar} aria-label={tr("announcements:announcementProgress.audiencePreparationFor", { title: item.title })} /> : null}
      <span>{tr("announcements:announcementProgress.preparedNotSent", { value: formatNumber((item.prepared ?? 0)) })}</span>
    </> : <>
      {!["preview", "expired"].includes(item.status) ? <><progress className={bar} max={Math.max(1, item.recipient_count)} value={handled} aria-label={tr("announcements:announcementProgress.deliveryProgressFor", { title: item.title })} /><small className="report-cell-caption">{tr("announcements:announcementProgress.processed", { percent: percent })}</small></> : null}
      <span>{tr("announcements:announcementProgress.deliveredPending", { value: formatNumber(item.delivered), value2: formatNumber(item.pending) })}</span>
      <small className="report-cell-caption">{tr("announcements:announcementProgress.skippedFailedSelected", { value: formatNumber(item.skipped), value2: formatNumber(item.failed), value3: formatNumber(item.recipient_count) })}</small>
    </>}
    {item.bulk || item.live_pending !== undefined ? <small className="report-cell-caption">{tr("announcements:announcementProgress.liveUpdatesAcknowledgedPendingFailedInbox", { value: formatNumber((item.live_sent ?? 0)), value2: formatNumber(livePending), value3: formatNumber((item.live_failed ?? 0)) })}</small> : null}
    {item.background_running ? <small className="report-cell-caption">{tr("announcements:announcementProgress.backgroundWorkContinuesOnTheServer")}</small> : null}
    {item.delivery_details_retained === false ? <small className="report-cell-caption">{tr("announcements:announcementProgress.summaryRetainedDetailedDeliveryRecordsHave")}</small> : null}
  </div>;
}
