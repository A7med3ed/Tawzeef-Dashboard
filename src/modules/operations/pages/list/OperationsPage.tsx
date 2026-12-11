import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Activity, ExternalLink, RefreshCw, Server } from "lucide-react";
import { useAdminSession } from "@/modules/auth/context/sessionContext";
import { operationsApi, horizonHref } from "@/modules/operations/services/operationsApi";
import { AdminPageHeader } from "@/shared/components/layout/AdminPageHeader";
import { ErrorState, LoadingState, EmptyState } from "@/shared/components/feedback/AsyncState";
import { StatusPill } from "@/shared/components/records/StatusPill";
import {formatDate} from "@/shared/utils/dates/formatDate";
import {humanize} from "@/shared/utils/text/humanize";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

const dependencyLabels = () => ({ api: "API", database: tr("operations:dependencies.database"), redis: "Redis", private_storage: tr("operations:dependencies.privateStorage"), clamav: "ClamAV", reverb: "Reverb", scheduler: tr("operations:dependencies.scheduler") });
const duration = (seconds: number | null) => seconds === null ? tr("operations:operationsPage.unknown") : seconds < 60 ? tr("operations:duration.seconds", { seconds }) : tr("operations:duration.minutesSeconds", { minutes: Math.floor(seconds / 60), seconds: seconds % 60 });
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
  if (query.isPending) return <LoadingState label={tr("operations:operationsPage.loadingOperationsSnapshot")} />;
  if (!query.data) return <ErrorState message={query.error?.message ?? tr("operations:operationsPage.operationsSnapshotUnavailable")} onRetry={() => void refresh()} />;
  const { snapshot: data, horizon_path: path } = query.data;
  const horizon = horizonHref(path, query.data.horizon_url);
  return <div className="operations-page">
    <AdminPageHeader eyebrow={tr("operations:operationsPage.platformHealth")} title={tr("operations:operationsPage.operations")} description={tr("operations:operationsPage.viewServiceAvailabilityAndBackgroundWork")} actions={<><button className="button button--secondary" type="button" disabled={query.isFetching || refreshing} onClick={() => void refresh()}><RefreshCw size={16} />{query.isFetching || refreshing ? tr("operations:operationsPage.refreshing") : tr("operations:operationsPage.refreshSnapshot")}</button>{horizon ? <a className="button button--primary" href={horizon} target="_blank" rel="noopener noreferrer">{tr("operations:operationsPage.openHorizon")}<ExternalLink size={15} /></a> : null}</>} />
    <div className="operations-summary"><div><Activity size={18} aria-hidden="true" /><StatusPill value={data.status} /><span>{tr("operations:operationsPage.checked", { value: formatDate(data.checked_at, true) })}</span></div><label className="checkbox-field"><input type="checkbox" checked={automatic} onChange={event => setAutomatic(event.target.checked)} />{tr("operations:operationsPage.refreshEvery30Seconds")}</label></div>
    {query.error ? <ErrorState message={tr("operations:operationsPage.showingTheLastSuccessfulSnapshot", { message: query.error.message })} onRetry={() => void refresh()} /> : null}
    <section className="panel" aria-labelledby="operations-services"><h2 id="operations-services">{tr("operations:operationsPage.serviceChecks")}</h2><p className="muted">{tr("operations:operationsPage.theseChecksShowWhetherLiveUpdate")}</p><div className="operations-checks">{data.checks.map(check => <article key={check.name}><strong>{dependencyLabels()[check.name]}</strong><StatusPill value={check.status} /></article>)}</div></section>
    <div className="operations-panels">
      <section className="panel"><h2>{tr("operations:operationsPage.fleetNodeHeartbeats")}</h2><p className="muted">{tr("operations:operationsPage.eachRegisteredServerMustReportRegularly")}</p>{data.fleet?.length ? <dl className="detail-list">{data.fleet.map(node => <div key={node.id}><dt>{node.id}</dt><dd><StatusPill value={node.status} /> {duration(node.age_seconds)}</dd></div>)}</dl> : <EmptyState icon={Server} size="compact" message={tr("operations:operationsPage.noServersHaveBeenRegisteredFor")} />}</section>
      <section className="panel" aria-labelledby="operations-queues"><h2 id="operations-queues">{tr("operations:operationsPage.queues")}</h2><p className="muted">{tr("operations:operationsPage.countsShowBackgroundWorkAcrossUp")}</p><dl className="detail-list"><div><dt>{tr("operations:operationsPage.driver")}</dt><dd>{humanize(data.queues.driver)}</dd></div><div><dt>{tr("operations:operationsPage.pendingJobs")}</dt><dd>{data.queues.pending_count ?? tr("operations:operationsPage.unknown")}</dd></div><div><dt>{tr("operations:operationsPage.failedJobs")}</dt><dd>{data.queues.failed_count ?? tr("operations:operationsPage.unknown")}</dd></div><div><dt>{tr("operations:operationsPage.oldestPendingAge")}</dt><dd>{data.queues.pending_count === 0 ? tr("operations:operationsPage.noPendingWork") : duration(data.queues.oldest_pending_age_seconds)}</dd></div></dl>{!data.queues.available ? <p className="muted">{tr("operations:operationsPage.backgroundTaskCountsAreCurrentlyUnavailable")}</p> : null}{data.queues.driver === "redis" && data.queues.age_tracking_complete !== true ? <p className="muted">{tr("operations:operationsPage.theWaitingTimeIsNotKnown")}</p> : null}{data.queues.items.length ? <div className="table-scroll"><table><caption className="sr-only">{tr("operations:operationsPage.configuredQueueCounts")}</caption><thead><tr><th>{tr("operations:operationsPage.queue")}</th><th>{tr("operations:operationsPage.ready")}</th><th>{tr("operations:operationsPage.delayed")}</th><th>{tr("operations:operationsPage.reserved")}</th></tr></thead><tbody>{data.queues.items.map(queue => <tr key={queue.name}><td>{humanize(queue.name)}<small className="report-cell-caption" dir="ltr"><code>{queue.name}</code></small></td><td>{queue.ready}</td><td>{queue.delayed}</td><td>{queue.reserved}</td></tr>)}</tbody></table></div> : null}</section>
      <section className="panel" aria-labelledby="operations-runtime"><h2 id="operations-runtime">{tr("operations:operationsPage.schedulerAndStorage")}</h2><dl className="detail-list"><div><dt>{tr("operations:operationsPage.lastHeartbeat")}</dt><dd>{data.scheduler.last_seen_at ? formatDate(data.scheduler.last_seen_at, true) : tr("operations:operationsPage.unknown")}</dd></div><div><dt>{tr("operations:operationsPage.heartbeatAge")}</dt><dd>{duration(data.scheduler.age_seconds)}</dd></div><div><dt>{tr("operations:operationsPage.staleAfter")}</dt><dd>{duration(data.scheduler.threshold_seconds)}</dd></div><div><dt>{tr("operations:operationsPage.storageUsed")}</dt><dd>{data.storage.used_percent === null ? tr("operations:operationsPage.unknown") : `${data.storage.used_percent}%`}</dd></div></dl></section>
      <section className="panel" aria-labelledby="operations-webhooks"><h2 id="operations-webhooks">{tr("operations:operationsPage.billingWebhooks")}</h2><p className="muted">{tr("operations:operationsPage.totalsShowPaymentUpdatesByTheir")}</p><dl className="detail-list">{(["received", "processing", "processed", "failed", "ignored"] as const).map(status => <div key={status}><dt>{humanize(status)}</dt><dd>{data.webhooks[status] ?? tr("operations:operationsPage.unknown")}</dd></div>)}</dl>{!data.webhooks.available ? <p className="muted">{tr("operations:operationsPage.paymentUpdateTotalsAreCurrentlyUnavailable")}</p> : null}</section>
      <section className="panel" aria-labelledby="operations-release"><h2 id="operations-release">{tr("operations:operationsPage.release")}</h2><dl className="detail-list"><div><dt>{tr("operations:operationsPage.environment")}</dt><dd>{humanize(data.release.environment)}</dd></div><div><dt>{tr("operations:operationsPage.version")}</dt><dd>{data.release.version ?? tr("operations:operationsPage.notConfigured")}</dd></div><div><dt>{tr("operations:operationsPage.deployed")}</dt><dd>{data.release.deployed_at ? formatDate(data.release.deployed_at, true) : tr("operations:operationsPage.notConfigured")}</dd></div></dl><p className="muted">{tr("operations:operationsPage.snapshotsMayBeCachedFor15")}</p></section>
    </div>
  </div>;
}
