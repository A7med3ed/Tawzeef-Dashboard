import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CircleCheck, RotateCcw, Trash2, TriangleAlert, UserRound } from "lucide-react";
import { operationsApi, type FailedJob, type FailedJobAction } from "@/modules/operations/services/operationsApi";
import { ConfirmDialog } from "@/shared/components/feedback/ConfirmDialog";
import { ErrorState, SectionLoadingState } from "@/shared/components/feedback/AsyncState";
import { formatDate } from "@/shared/utils/dates/formatDate";
import { formatNumber } from "@/i18n/format";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

type Pending = { kind: "job"; job: FailedJob; action: FailedJobAction } | { kind: "clear"; count: number };

const jobLabel = (job: string) => {
  const known: Record<string, () => string> = { UploadCvDocument: () => tr("operations:failedJobs.jobs.uploadCvDocument") };
  return known[job]?.() ?? job.replace(/([a-z0-9])([A-Z])/g, "$1 $2");
};

const causes = (): Record<FailedJob["cause"]["type"], string> => ({
  remote_http_error: "",
  remote_unreachable: tr("operations:failedJobs.causes.remoteUnreachable"),
  too_many_attempts: tr("operations:failedJobs.causes.tooManyAttempts"),
  timed_out: tr("operations:failedJobs.causes.timedOut"),
  record_missing: tr("operations:failedJobs.causes.recordMissing"),
  database_error: tr("operations:failedJobs.causes.databaseError"),
  application_error: tr("operations:failedJobs.causes.applicationError"),
});
const impacts = (): Record<FailedJob["impact"], string> => ({
  resolved: tr("operations:failedJobs.impact.resolved"),
  isolated: tr("operations:failedJobs.impact.isolated"),
  affected: tr("operations:failedJobs.impact.affected"),
  pending: tr("operations:failedJobs.impact.pending"),
});
const impactReasons = (): Record<FailedJob["impact_reason"], string> => ({
  record_removed: tr("operations:failedJobs.impactReasons.recordRemoved"),
  completed_later: tr("operations:failedJobs.impactReasons.completedLater"),
  retry_in_progress: tr("operations:failedJobs.impactReasons.retryInProgress"),
  cv_not_analysed: tr("operations:failedJobs.impactReasons.cvNotAnalysed"),
  unknown: tr("operations:failedJobs.impactReasons.unknown"),
  expired: tr("operations:failedJobs.impactReasons.expired"),
  repeats_automatically: tr("operations:failedJobs.impactReasons.repeatsAutomatically"),
  live_update_only: tr("operations:failedJobs.impactReasons.liveUpdateOnly"),
  recovers_automatically: tr("operations:failedJobs.impactReasons.recoversAutomatically"),
  handled_elsewhere: tr("operations:failedJobs.impactReasons.handledElsewhere"),
  handled_in_reports: tr("operations:failedJobs.impactReasons.handledInReports"),
  handled_in_privacy: tr("operations:failedJobs.impactReasons.handledInPrivacy"),
  handled_in_announcements: tr("operations:failedJobs.impactReasons.handledInAnnouncements"),
  message_not_delivered: tr("operations:failedJobs.impactReasons.messageNotDelivered"),
  code_not_delivered: tr("operations:failedJobs.impactReasons.codeNotDelivered"),
  push_not_delivered: tr("operations:failedJobs.impactReasons.pushNotDelivered"),
  notification_not_created: tr("operations:failedJobs.impactReasons.notificationNotCreated"),
  ranking_not_updated: tr("operations:failedJobs.impactReasons.rankingNotUpdated"),
  file_scan_pending: tr("operations:failedJobs.impactReasons.fileScanPending"),
  file_cleanup_pending: tr("operations:failedJobs.impactReasons.fileCleanupPending"),
  single_item: tr("operations:failedJobs.impactReasons.singleItem"),
  repeated_failures: tr("operations:failedJobs.impactReasons.repeatedFailures"),
  keeps_failing: tr("operations:failedJobs.impactReasons.keepsFailing"),
});

function causeLabel(job: FailedJob) {
  const { type, status } = job.cause;
  if (type === "remote_http_error") return tr("operations:failedJobs.causes.remoteHttpError", { status: status ?? "—" });
  return causes()[type];
}

function ImpactBadge({ job }: { job: FailedJob }) {
  const tone = job.impact === "resolved" ? "bg-success-soft text-status-positive-ink" : job.impact === "affected" ? "bg-danger-soft text-status-negative-ink" : job.impact === "pending" ? "bg-brand-soft text-brand-dark" : "bg-surface text-ink-muted ring-1 ring-inset ring-line";
  return (
    <span className="grid gap-1">
      <span className={`inline-flex w-fit items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${tone}`}>
        {job.impact === "affected" ? <TriangleAlert size={13} aria-hidden="true" /> : job.impact === "isolated" ? <UserRound size={13} aria-hidden="true" /> : <CircleCheck size={13} aria-hidden="true" />}
        {impacts()[job.impact]}
      </span>
      <small className="text-[.7rem] leading-4 text-ink-muted">{impactReasons()[job.impact_reason]}</small>
    </span>
  );
}

/** Failed background jobs with their cause and current impact, plus audited retry/delete. */
export function FailedJobsPanel() {
  useT();
  const client = useQueryClient();
  const [pending, setPending] = useState<Pending | null>(null);
  const [reason, setReason] = useState("");
  const [notice, setNotice] = useState("");
  const list = useQuery({ queryKey: ["admin-failed-jobs"], queryFn: ({ signal }) => operationsApi.failedJobs(signal), retry: false });
  const act = useMutation({
    mutationFn: async (target: Pending) => {
      if (target.kind === "clear") return { message: tr("operations:failedJobs.cleared", { count: (await operationsApi.clearResolvedFailedJobs(reason.trim())).deleted }) };
      await operationsApi.actOnFailedJob(target.job.id, target.action, reason.trim());
      return { message: target.action === "retry" ? tr("operations:failedJobs.retried") : tr("operations:failedJobs.deleted") };
    },
    onSuccess: ({ message }) => {
      setPending(null);
      setNotice(message);
      void client.invalidateQueries({ queryKey: ["admin-failed-jobs"] });
      void client.invalidateQueries({ queryKey: ["admin-operations"] });
    },
  });
  const open = (target: Pending) => { act.reset(); setReason(""); setNotice(""); setPending(target); };
  const data = list.data;
  const dialog = pending === null ? null : pending.kind === "clear"
    ? { title: tr("operations:failedJobs.clearTitle"), message: tr("operations:failedJobs.clearMessage", { count: pending.count }), confirmLabel: tr("operations:failedJobs.clearResolved"), requireReason: true, tone: "danger" as const }
    : pending.action === "retry"
      ? { title: tr("operations:failedJobs.retryTitle"), message: tr("operations:failedJobs.retryMessage", { job: jobLabel(pending.job.job) }), confirmLabel: tr("operations:failedJobs.retry"), requireReason: true, tone: "primary" as const }
      : { title: tr("operations:failedJobs.deleteTitle"), message: pending.job.impact === "resolved" ? tr("operations:failedJobs.deleteResolvedMessage") : pending.job.impact === "affected" ? tr("operations:failedJobs.deleteAffectingMessage") : tr("operations:failedJobs.deleteIsolatedMessage"), confirmLabel: tr("operations:failedJobs.delete"), requireReason: true, tone: "danger" as const };

  return (
    <section className="panel grid gap-4" aria-labelledby="operations-failed-jobs">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid size-9 flex-none place-items-center rounded-xl bg-brand-soft text-brand" aria-hidden="true"><TriangleAlert size={17} /></span>
          <div className="grid min-w-0 gap-1">
            <h2 id="operations-failed-jobs" className="text-base">{tr("operations:failedJobs.title")}</h2>
            <p className="text-xs leading-5 text-ink-muted">{tr("operations:failedJobs.hint")}</p>
          </div>
        </div>
        {data && data.resolved > 0 ? (
          <button type="button" className="button button--secondary button--small" onClick={() => open({ kind: "clear", count: data.resolved })}>
            <Trash2 size={14} aria-hidden="true" />{tr("operations:failedJobs.clearResolvedCount", { count: data.resolved })}
          </button>
        ) : null}
      </div>
      {notice ? <p role="status" className="rounded-xl border border-success/30 bg-success-soft px-4 py-2.5 text-sm font-medium text-status-positive-ink">{notice}</p> : null}
      {list.isPending ? <SectionLoadingState layout="table" label={tr("operations:failedJobs.loading")} /> : list.error ? (
        <ErrorState variant="inline" error={list.error} message={list.error.message} onRetry={() => void list.refetch()} />
      ) : data && data.items.length ? (
        <>
          <p className="text-xs text-ink-muted">{tr("operations:failedJobs.summary", { total: formatNumber(data.total), affecting: formatNumber(data.affecting), isolated: formatNumber(data.isolated) })}</p>
          <div className="table-scroll">
            <table>
              <caption className="sr-only">{tr("operations:failedJobs.title")}</caption>
              <thead><tr><th>{tr("operations:failedJobs.job")}</th><th>{tr("operations:failedJobs.failedAt")}</th><th>{tr("operations:failedJobs.cause")}</th><th>{tr("operations:failedJobs.impactColumn")}</th><th>{tr("operations:failedJobs.actions")}</th></tr></thead>
              <tbody>
                {data.items.map((job) => (
                  <tr key={job.id}>
                    <td className="min-w-40"><strong className="block">{jobLabel(job.job)}</strong><small className="report-cell-caption" dir="ltr"><code>{job.queue}</code></small></td>
                    <td className="whitespace-nowrap text-xs">{job.failed_at ? formatDate(job.failed_at, true) : "—"}</td>
                    <td className="min-w-40 text-sm">{causeLabel(job)}</td>
                    <td className="min-w-44"><ImpactBadge job={job} /></td>
                    <td>
                      <div className="flex flex-wrap gap-2">
                        {job.retryable ? <button type="button" className="button button--secondary button--small" onClick={() => open({ kind: "job", job, action: "retry" })}><RotateCcw size={14} aria-hidden="true" />{tr("operations:failedJobs.retry")}</button> : null}
                        <button type="button" className="button button--secondary button--small text-danger" onClick={() => open({ kind: "job", job, action: "delete" })}><Trash2 size={14} aria-hidden="true" />{tr("operations:failedJobs.delete")}</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <p className="flex items-center gap-2 rounded-xl border border-line bg-surface/60 px-4 py-3 text-sm text-ink-muted"><CircleCheck size={16} aria-hidden="true" className="text-success" />{tr("operations:failedJobs.none")}</p>
      )}
      <ConfirmDialog
        state={dialog}
        reason={reason}
        onReasonChange={setReason}
        busy={act.isPending}
        confirmDisabled={reason.trim().length < 3}
        onCancel={() => setPending(null)}
        onConfirm={() => { if (pending && !act.isPending) act.mutate(pending); }}
        error={act.error?.message}
      />
    </section>
  );
}
