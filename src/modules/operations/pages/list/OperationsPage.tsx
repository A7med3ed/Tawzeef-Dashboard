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

const dependencyLabels = { api: "API", database: "Database", redis: "Redis", private_storage: "Private storage", clamav: "ClamAV", reverb: "Reverb", scheduler: "Scheduler" };
const duration = (seconds: number | null) => seconds === null ? "Unknown" : seconds < 60 ? `${seconds} s` : `${Math.floor(seconds / 60)} min ${seconds % 60} s`;
export function OperationsPage() {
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
  if (!allowed) return <ErrorState message="Operations requires administrator settings authority." />;
  if (query.isPending) return <LoadingState label="Loading operations snapshot…" />;
  if (!query.data) return <ErrorState message={query.error?.message ?? "Operations snapshot unavailable."} onRetry={() => void refresh()} />;
  const { snapshot: data, horizon_path: path } = query.data;
  const horizon = horizonHref(path, query.data.horizon_url);
  return <div className="operations-page">
    <AdminPageHeader eyebrow="Platform health" title="Operations" description="View service availability and background work. This page is read-only; it cannot change system settings." actions={<><button className="button button--secondary" type="button" disabled={query.isFetching || refreshing} onClick={() => void refresh()}><RefreshCw size={16} />{query.isFetching || refreshing ? "Refreshing…" : "Refresh snapshot"}</button>{horizon ? <a className="button button--primary" href={horizon} target="_blank" rel="noopener noreferrer">Open Horizon<ExternalLink size={15} /></a> : null}</>} />
    <div className="operations-summary"><div><Activity size={18} aria-hidden="true" /><StatusPill value={data.status} /><span>Checked {formatDate(data.checked_at, true)}</span></div><label className="checkbox-field"><input type="checkbox" checked={automatic} onChange={event => setAutomatic(event.target.checked)} />Refresh every 30 seconds</label></div>
    {query.error ? <ErrorState message={`${query.error.message} Showing the last successful snapshot.`} onRetry={() => void refresh()} /> : null}
    <section className="panel" aria-labelledby="operations-services"><h2 id="operations-services">Service checks</h2><p className="muted">These checks show whether live-update and file-safety services are responding. A successful check does not guarantee that every message is delivered or every file is checked.</p><div className="operations-checks">{data.checks.map(check => <article key={check.name}><strong>{dependencyLabels[check.name]}</strong><StatusPill value={check.status} /></article>)}</div></section>
    <div className="operations-panels">
      <section className="panel"><h2>Fleet node heartbeats</h2><p className="muted">Each registered server must report regularly. A recent report shows that the server is responding, but does not confirm that all its services are working.</p>{data.fleet?.length ? <dl className="detail-list">{data.fleet.map(node => <div key={node.id}><dt>{node.id}</dt><dd><StatusPill value={node.status} /> {duration(node.age_seconds)}</dd></div>)}</dl> : <EmptyState icon={Server} size="compact" message="No servers have been registered for monitoring. The status of other servers is not available." />}</section>
      <section className="panel" aria-labelledby="operations-queues"><h2 id="operations-queues">Queues</h2><p className="muted">Counts show background work across up to 20 configured groups. Pending work includes tasks waiting to start, scheduled for later or assigned for processing. Task contents are not shown.</p><dl className="detail-list"><div><dt>Driver</dt><dd>{humanize(data.queues.driver)}</dd></div><div><dt>Pending jobs</dt><dd>{data.queues.pending_count ?? "Unknown"}</dd></div><div><dt>Failed jobs</dt><dd>{data.queues.failed_count ?? "Unknown"}</dd></div><div><dt>Oldest pending age</dt><dd>{data.queues.pending_count === 0 ? "No pending work" : duration(data.queues.oldest_pending_age_seconds)}</dd></div></dl>{!data.queues.available ? <p className="muted">Background task counts are currently unavailable.</p> : null}{data.queues.driver === "redis" && data.queues.age_tracking_complete !== true ? <p className="muted">The waiting time is not known for some older or manually changed tasks. It remains unavailable until all pending tasks can be accounted for.</p> : null}{data.queues.items.length ? <div className="table-scroll"><table><caption className="sr-only">Configured queue counts</caption><thead><tr><th>Queue</th><th>Ready</th><th>Delayed</th><th>Reserved</th></tr></thead><tbody>{data.queues.items.map(queue => <tr key={queue.name}><td>{queue.name}</td><td>{queue.ready}</td><td>{queue.delayed}</td><td>{queue.reserved}</td></tr>)}</tbody></table></div> : null}</section>
      <section className="panel" aria-labelledby="operations-runtime"><h2 id="operations-runtime">Scheduler and storage</h2><dl className="detail-list"><div><dt>Last heartbeat</dt><dd>{data.scheduler.last_seen_at ? formatDate(data.scheduler.last_seen_at, true) : "Unknown"}</dd></div><div><dt>Heartbeat age</dt><dd>{duration(data.scheduler.age_seconds)}</dd></div><div><dt>Stale after</dt><dd>{duration(data.scheduler.threshold_seconds)}</dd></div><div><dt>Storage used</dt><dd>{data.storage.used_percent === null ? "Unknown" : `${data.storage.used_percent}%`}</dd></div></dl></section>
      <section className="panel" aria-labelledby="operations-webhooks"><h2 id="operations-webhooks">Billing webhooks</h2><p className="muted">Totals show payment updates by their current status across all dates. They are counts, not payment amounts or revenue.</p><dl className="detail-list">{(["received", "processing", "processed", "failed", "ignored"] as const).map(status => <div key={status}><dt>{humanize(status)}</dt><dd>{data.webhooks[status] ?? "Unknown"}</dd></div>)}</dl>{!data.webhooks.available ? <p className="muted">Payment update totals are currently unavailable.</p> : null}</section>
      <section className="panel" aria-labelledby="operations-release"><h2 id="operations-release">Release</h2><dl className="detail-list"><div><dt>Environment</dt><dd>{humanize(data.release.environment)}</dd></div><div><dt>Version</dt><dd>{data.release.version ?? "Not configured"}</dd></div><div><dt>Deployed</dt><dd>{data.release.deployed_at ? formatDate(data.release.deployed_at, true) : "Not configured"}</dd></div></dl><p className="muted">Snapshots may be cached for 15 seconds. Horizon is shown only when its existing access gate allows this account.</p></section>
    </div>
  </div>;
}
