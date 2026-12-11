import { useRef, useState, type ReactNode } from "react";
import { RefreshButton } from "@/shared/components/feedback/RefreshButton";
import { useQuery } from "@tanstack/react-query";
import { CircleCheck, Clock3, Database, ExternalLink, Globe, HardDrive, ListChecks, Radio, Rocket, Server, ShieldCheck, TriangleAlert, Webhook, Zap, type LucideIcon } from "lucide-react";
import { useAdminSession } from "@/modules/auth/context/sessionContext";
import { FailedJobsPanel } from "@/modules/operations/components/failedJobs/FailedJobsPanel";
import { operationsApi, horizonHref } from "@/modules/operations/services/operationsApi";
import { AdminPageHeader } from "@/shared/components/layout/AdminPageHeader";
import { ErrorState, LoadingState, EmptyState } from "@/shared/components/feedback/AsyncState";
import { StatusPill } from "@/shared/components/records/StatusPill";
import { formatDate } from "@/shared/utils/dates/formatDate";
import { humanize } from "@/shared/utils/text/humanize";
import { formatNumber } from "@/i18n/format";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

const STORAGE_ALERT = 85;
const dependencyLabels = () => ({ api: "API", database: tr("operations:dependencies.database"), redis: "Redis", private_storage: tr("operations:dependencies.privateStorage"), clamav: "ClamAV", reverb: "Reverb", scheduler: tr("operations:dependencies.scheduler") });
const dependencyHints = () => ({ api: tr("operations:dependencyHints.api"), database: tr("operations:dependencyHints.database"), redis: tr("operations:dependencyHints.redis"), private_storage: tr("operations:dependencyHints.privateStorage"), clamav: tr("operations:dependencyHints.clamav"), reverb: tr("operations:dependencyHints.reverb"), scheduler: tr("operations:dependencyHints.scheduler") });
const dependencyIcons: Record<string, LucideIcon> = { api: Globe, database: Database, redis: Zap, private_storage: HardDrive, clamav: ShieldCheck, reverb: Radio, scheduler: Clock3 };
const duration = (seconds: number | null) => seconds === null ? tr("operations:operationsPage.unknown") : seconds < 60 ? tr("operations:duration.seconds", { seconds }) : tr("operations:duration.minutesSeconds", { minutes: Math.floor(seconds / 60), seconds: seconds % 60 });
const count = (value: number | null | undefined) => value === null || value === undefined ? tr("operations:operationsPage.unknown") : formatNumber(value);

function Tile({ icon: Icon, label, value, hint, tone = "brand", children }: { icon: LucideIcon; label: string; value: string; hint?: string; tone?: "brand" | "warning"; children?: ReactNode }) {
  return (
    <div className={`flex min-w-0 items-start gap-3 rounded-2xl border bg-canvas p-4 shadow-[0_8px_24px_rgb(18_60_114/4%)] ${tone === "warning" ? "border-warning/40" : "border-line"}`}>
      <span className={`grid size-10 flex-none place-items-center rounded-xl ${tone === "warning" ? "bg-warning-soft text-warning" : "bg-brand-soft text-brand"}`} aria-hidden="true"><Icon size={18} /></span>
      <div className="grid min-w-0 flex-1 gap-0.5">
        <span className="text-xs font-medium text-ink-muted">{label}</span>
        <strong className="font-display text-xl tabular-nums">{value}</strong>
        {hint ? <small className="text-[.7rem] leading-4 text-ink-muted">{hint}</small> : null}
        {children}
      </div>
    </div>
  );
}

function PanelTitle({ id, icon: Icon, title, hint }: { id?: string; icon: LucideIcon; title: string; hint?: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="grid size-9 flex-none place-items-center rounded-xl bg-brand-soft text-brand" aria-hidden="true"><Icon size={17} /></span>
      <div className="grid min-w-0 gap-1"><h2 id={id} className="text-base">{title}</h2>{hint ? <p className="text-xs leading-5 text-ink-muted">{hint}</p> : null}</div>
    </div>
  );
}

export function OperationsPage() {
  useT();
  const { can } = useAdminSession();
  const [automatic, setAutomatic] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const refreshInFlight = useRef(false);
  const allowed = can("settings.manage");
  const query = useQuery({ queryKey: ["admin-operations"], queryFn: ({ signal }) => operationsApi.snapshot(signal), enabled: allowed, retry: false, refetchInterval: automatic ? 30_000 : false, refetchIntervalInBackground: false });
  const refresh = async () => {
    if (query.isFetching || refreshInFlight.current) return;
    refreshInFlight.current = true; setRefreshing(true);
    try { await query.refetch({ cancelRefetch: false }); }
    finally { refreshInFlight.current = false; setRefreshing(false); }
  };
  if (!allowed) return <ErrorState message={tr("operations:operationsPage.operationsRequiresAdministratorSettingsAuthority")} />;
  if (query.isPending) return <LoadingState layout="detail" label={tr("operations:operationsPage.loadingOperationsSnapshot")} />;
  if (!query.data) return <ErrorState message={query.error?.message ?? tr("operations:operationsPage.operationsSnapshotUnavailable")} onRetry={() => void refresh()} />;
  const { snapshot: data, horizon_path: path } = query.data;
  const horizon = horizonHref(path, query.data.horizon_url);
  const labels = dependencyLabels();
  const hints = dependencyHints();
  const healthy = data.status === "healthy";
  const storage = data.storage.used_percent;
  const failedJobs = data.failed_jobs?.affecting ?? data.queues.failed_count ?? 0;
  const failedWebhooks = data.webhooks.failed ?? 0;
  const reasons = [
    ...data.checks.filter((check) => check.status !== "healthy").map((check) => tr("operations:reasons.check", { name: labels[check.name] ?? humanize(check.name), status: humanize(check.status) })),
    ...(!data.queues.available ? [tr("operations:reasons.queuesUnavailable")] : []),
    ...(failedJobs > 0 ? [tr("operations:reasons.failedJobs", { count: failedJobs })] : []),
    ...(!data.webhooks.available ? [tr("operations:reasons.webhooksUnavailable")] : []),
    ...(failedWebhooks > 0 ? [tr("operations:reasons.failedWebhooks", { count: failedWebhooks })] : []),
    ...(storage !== null && storage >= STORAGE_ALERT ? [tr("operations:reasons.storage", { value: storage })] : []),
    ...(data.fleet ?? []).filter((node) => node.status !== "healthy").map((node) => tr("operations:reasons.node", { name: node.id, status: humanize(node.status) })),
  ];

  return <div className="operations-page">
    <AdminPageHeader eyebrow={tr("operations:operationsPage.platformHealth")} title={tr("operations:operationsPage.operations")} description={tr("operations:operationsPage.viewServiceAvailabilityAndBackgroundWork")} actions={<><RefreshButton busy={query.isFetching || refreshing} label={tr("operations:operationsPage.refreshSnapshot")} busyLabel={tr("operations:operationsPage.refreshing")} onClick={() => void refresh()} />{horizon ? <a className="button button--primary" href={horizon} target="_blank" rel="noopener noreferrer">{tr("operations:operationsPage.openHorizon")}<ExternalLink size={15} aria-hidden="true" /></a> : null}</>} />

    <section aria-label={tr("operations:operationsPage.overallStatus")} className={`grid gap-4 rounded-2xl border p-5 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-start ${healthy ? "border-success/30 bg-success-soft/60" : "border-warning/35 bg-warning-soft/70"}`}>
      <span className={`grid size-12 place-items-center rounded-2xl ${healthy ? "bg-success text-white" : "bg-warning text-white"}`} aria-hidden="true">{healthy ? <CircleCheck size={24} /> : <TriangleAlert size={24} />}</span>
      <div className="grid min-w-0 gap-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg">{healthy ? tr("operations:operationsPage.allSystemsHealthy") : tr("operations:operationsPage.needsAttention")}</h2>
          <StatusPill value={data.status} />
        </div>
        <p className="text-xs text-ink-muted">{tr("operations:operationsPage.checked", { value: formatDate(data.checked_at, true) })}</p>
        {!healthy && reasons.length ? (
          <ul className="mt-1 grid gap-1.5 text-sm">
            {reasons.map((reason) => <li key={reason} className="flex items-start gap-2"><span className="mt-2 size-1.5 flex-none rounded-full bg-warning" aria-hidden="true" />{reason}</li>)}
          </ul>
        ) : null}
        {!healthy && failedJobs > 0 ? <p className="text-xs leading-5 text-ink-muted">{tr("operations:operationsPage.failedJobsHint")}</p> : null}
      </div>
      <label className="flex w-fit cursor-pointer items-center gap-2.5 rounded-xl border border-line bg-canvas px-3 py-2 text-xs font-semibold text-ink">
        <input type="checkbox" className="peer sr-only" checked={automatic} onChange={(event) => setAutomatic(event.target.checked)} />
        <span aria-hidden="true" className="relative h-5 w-9 flex-none rounded-full bg-line-strong transition-colors after:absolute after:top-0.5 after:size-4 after:rounded-full after:bg-white after:shadow after:transition-all after:content-[''] after:start-0.5 peer-checked:bg-brand peer-checked:after:start-4.5 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand" />
        {tr("operations:operationsPage.refreshEvery30Seconds")}
      </label>
    </section>

    {query.error ? <ErrorState message={tr("operations:operationsPage.showingTheLastSuccessfulSnapshot", { message: query.error.message })} onRetry={() => void refresh()} /> : null}

    <section className="panel grid gap-4" aria-labelledby="operations-services">
      <PanelTitle id="operations-services" icon={Server} title={tr("operations:operationsPage.serviceChecks")} hint={tr("operations:operationsPage.theseChecksShowWhetherLiveUpdate")} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {data.checks.map((check) => {
          const Icon = dependencyIcons[check.name] ?? Server;
          const ok = check.status === "healthy";
          return (
            <article key={check.name} className={`flex min-w-0 items-start gap-3 rounded-xl border p-3.5 ${ok ? "border-line bg-surface/60" : "border-warning/40 bg-warning-soft/50"}`}>
              <span className={`grid size-9 flex-none place-items-center rounded-lg ${ok ? "bg-canvas text-brand" : "bg-canvas text-warning"}`} aria-hidden="true"><Icon size={17} /></span>
              <div className="grid min-w-0 flex-1 gap-1">
                <div className="flex flex-wrap items-center justify-between gap-2"><strong className="text-sm">{labels[check.name] ?? humanize(check.name)}</strong><StatusPill value={check.status} /></div>
                <small className="text-[.7rem] leading-4 text-ink-muted">{hints[check.name]}</small>
              </div>
            </article>
          );
        })}
      </div>
    </section>

    <FailedJobsPanel />

    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Tile icon={ListChecks} label={tr("operations:operationsPage.waitingWork")} value={count(data.queues.pending_count)} hint={data.queues.pending_count === 0 ? tr("operations:operationsPage.noPendingWork") : undefined} />
      <Tile icon={TriangleAlert} label={tr("operations:operationsPage.failedTasks")} value={count(data.failed_jobs?.total ?? data.queues.failed_count)} tone={failedJobs > 0 ? "warning" : "brand"} hint={failedJobs > 0 ? tr("operations:operationsPage.failedJobsHint") : undefined} />
      <Tile icon={HardDrive} label={tr("operations:operationsPage.storageUsed")} value={storage === null ? tr("operations:operationsPage.unknown") : `${formatNumber(storage)}%`} tone={storage !== null && storage >= STORAGE_ALERT ? "warning" : "brand"}>
        {storage !== null ? <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-surface" aria-hidden="true"><span className={`block h-full rounded-full ${storage >= STORAGE_ALERT ? "bg-warning" : "bg-brand"}`} style={{ width: `${Math.min(100, storage)}%` }} /></span> : null}
      </Tile>
      <Tile icon={Clock3} label={tr("operations:operationsPage.heartbeatAge")} value={duration(data.scheduler.age_seconds)} hint={tr("operations:operationsPage.staleAfterValue", { value: duration(data.scheduler.threshold_seconds) })} />
    </div>

    <div className="operations-panels">
      <section className="panel grid content-start gap-4" aria-labelledby="operations-queues">
        <PanelTitle id="operations-queues" icon={ListChecks} title={tr("operations:operationsPage.queues")} hint={tr("operations:operationsPage.countsShowBackgroundWorkAcrossUp")} />
        <dl className="detail-list"><div><dt>{tr("operations:operationsPage.driver")}</dt><dd>{humanize(data.queues.driver)}</dd></div><div><dt>{tr("operations:operationsPage.pendingJobs")}</dt><dd>{data.queues.pending_count ?? tr("operations:operationsPage.unknown")}</dd></div><div><dt>{tr("operations:operationsPage.failedJobs")}</dt><dd>{data.queues.failed_count ?? tr("operations:operationsPage.unknown")}</dd></div><div><dt>{tr("operations:operationsPage.oldestPendingAge")}</dt><dd>{data.queues.pending_count === 0 ? tr("operations:operationsPage.noPendingWork") : duration(data.queues.oldest_pending_age_seconds)}</dd></div></dl>
        {!data.queues.available ? <p className="muted">{tr("operations:operationsPage.backgroundTaskCountsAreCurrentlyUnavailable")}</p> : null}
        {data.queues.driver === "redis" && data.queues.age_tracking_complete !== true ? <p className="muted">{tr("operations:operationsPage.theWaitingTimeIsNotKnown")}</p> : null}
        {data.queues.items.length ? <div className="table-scroll"><table><caption className="sr-only">{tr("operations:operationsPage.configuredQueueCounts")}</caption><thead><tr><th>{tr("operations:operationsPage.queue")}</th><th>{tr("operations:operationsPage.ready")}</th><th>{tr("operations:operationsPage.delayed")}</th><th>{tr("operations:operationsPage.reserved")}</th></tr></thead><tbody>{data.queues.items.map((queue) => <tr key={queue.name}><td>{humanize(queue.name)}<small className="report-cell-caption" dir="ltr"><code>{queue.name}</code></small></td><td className="tabular-nums">{queue.ready}</td><td className="tabular-nums">{queue.delayed}</td><td className="tabular-nums">{queue.reserved}</td></tr>)}</tbody></table></div> : null}
      </section>

      <div className="grid min-w-0 content-start gap-5">
        <section className="panel grid gap-3" aria-labelledby="operations-runtime">
          <PanelTitle id="operations-runtime" icon={Clock3} title={tr("operations:operationsPage.schedulerAndStorage")} />
          <dl className="detail-list"><div><dt>{tr("operations:operationsPage.lastHeartbeat")}</dt><dd>{data.scheduler.last_seen_at ? formatDate(data.scheduler.last_seen_at, true) : tr("operations:operationsPage.unknown")}</dd></div><div><dt>{tr("operations:operationsPage.heartbeatAge")}</dt><dd>{duration(data.scheduler.age_seconds)}</dd></div><div><dt>{tr("operations:operationsPage.staleAfter")}</dt><dd>{duration(data.scheduler.threshold_seconds)}</dd></div><div><dt>{tr("operations:operationsPage.storageUsed")}</dt><dd>{storage === null ? tr("operations:operationsPage.unknown") : `${storage}%`}</dd></div></dl>
        </section>
        <section className="panel grid gap-3" aria-labelledby="operations-webhooks">
          <PanelTitle id="operations-webhooks" icon={Webhook} title={tr("operations:operationsPage.billingWebhooks")} hint={tr("operations:operationsPage.totalsShowPaymentUpdatesByTheir")} />
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">{(["received", "processing", "processed", "failed", "ignored"] as const).map((status) => <div key={status} className={`grid gap-0.5 rounded-xl border px-3 py-2.5 ${status === "failed" && failedWebhooks > 0 ? "border-warning/40 bg-warning-soft/50" : "border-line bg-surface/60"}`}><dt className="text-[.7rem] font-semibold text-ink-muted">{humanize(status)}</dt><dd className="font-display text-lg tabular-nums">{data.webhooks[status] ?? tr("operations:operationsPage.unknown")}</dd></div>)}</dl>
          {!data.webhooks.available ? <p className="muted">{tr("operations:operationsPage.paymentUpdateTotalsAreCurrentlyUnavailable")}</p> : null}
        </section>
        <section className="panel grid gap-3" aria-labelledby="operations-release">
          <PanelTitle id="operations-release" icon={Rocket} title={tr("operations:operationsPage.release")} />
          <dl className="detail-list"><div><dt>{tr("operations:operationsPage.environment")}</dt><dd>{humanize(data.release.environment)}</dd></div><div><dt>{tr("operations:operationsPage.version")}</dt><dd>{data.release.version ? <code dir="ltr" title={data.release.version}>{data.release.version.slice(0, 12)}</code> : tr("operations:operationsPage.notConfigured")}</dd></div><div><dt>{tr("operations:operationsPage.deployed")}</dt><dd>{data.release.deployed_at ? formatDate(data.release.deployed_at, true) : tr("operations:operationsPage.notConfigured")}</dd></div></dl>
          <p className="text-xs leading-5 text-ink-muted">{tr("operations:operationsPage.snapshotsMayBeCachedFor15")}</p>
        </section>
        <section className="panel grid gap-3">
          <PanelTitle icon={Server} title={tr("operations:operationsPage.fleetNodeHeartbeats")} hint={tr("operations:operationsPage.eachRegisteredServerMustReportRegularly")} />
          {data.fleet?.length ? <dl className="detail-list">{data.fleet.map((node) => <div key={node.id}><dt>{node.id}</dt><dd><StatusPill value={node.status} /> {duration(node.age_seconds)}</dd></div>)}</dl> : <EmptyState icon={Server} size="compact" message={tr("operations:operationsPage.noServersHaveBeenRegisteredFor")} />}
        </section>
      </div>
    </div>
  </div>;
}
