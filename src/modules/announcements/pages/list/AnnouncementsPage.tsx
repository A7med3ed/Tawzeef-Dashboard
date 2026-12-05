import { visibleFallbackInterval } from "@/shared/realtime/runtime/invalidation";
import { Megaphone } from "lucide-react";
import { useContext, useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import * as yup from "yup";
import { useAdminSession } from "@/modules/auth/context/sessionContext";
import { announcementsApi, type AdminAnnouncement, type AnnouncementControl } from "../../services/announcementsApi";
import { announcementQueryKeys } from "../../services/queryKeys";
import { invalidateAnnouncementHistory } from "../../services/queryInvalidation";
import { AdminPageHeader } from "@/shared/components/layout/AdminPageHeader";
import { ConfirmDialog } from "@/shared/components/feedback/ConfirmDialog";
import { LoadingState, ErrorState, EmptyState } from "@/shared/components/feedback/AsyncState";
import { Pagination } from "@/shared/components/data/Pagination";
import { StatusPill } from "@/shared/components/records/StatusPill";
import { ResponsiveSelect } from "@/shared/components/forms/ResponsiveSelect";
import {AdminFormErrors} from "@/shared/components/forms/AdminFormFields";
import {useAdminForm} from "@/shared/hooks/forms/useAdminForm";
import {requiredText} from "@/shared/validation/filters/filterSchema";
import {formatDate} from "@/shared/utils/dates/formatDate";
import {humanize} from "@/shared/utils/text/humanize";
import { ApiError } from "@/shared/services/client";
import { AnnouncementProgress } from "@/modules/announcements/components/delivery/AnnouncementProgress";
import { AdminRealtimeContext } from "@/shared/realtime/adminRealtimeContext";

type Mode = "all" | "account_type" | "organization" | "explicit";
const schema = yup.object({
  title: requiredText("Title", 160).matches(/^[^<>]*$/, "Use plain text, not HTML."),
  body: requiredText("Message", 2000).matches(/^[^<>]*$/, "Use plain text, not HTML."),
  mode: yup.string<Mode>().oneOf(["all", "account_type", "organization", "explicit"]).required(),
  accountType: yup.string<"employer" | "job_seeker">().oneOf(["employer", "job_seeker"]).required(),
  organization: yup.string().when("mode", { is: "organization", then: value => value.required("Organization ID is required.").test("safe-id", "Use a positive, safe organization ID.", text => /^[1-9]\d*$/.test(text ?? "") && Number.isSafeInteger(Number(text))) }),
  recipients: yup.string().when("mode", { is: "explicit", then: value => value.required("Recipient IDs are required.").test("ids", "Enter 1–1000 unique positive user IDs separated by commas.", text => { const ids = (text ?? "").split(",").map(value => value.trim()); return ids.length <= 1000 && ids.every(value => /^[1-9]\d*$/.test(value) && Number.isSafeInteger(Number(value))) && new Set(ids).size === ids.length; }) }),
});
export function AnnouncementsPage() {
  const { can } = useAdminSession();
  const client = useQueryClient();
  const realtime = useContext(AdminRealtimeContext);
  const [params, setParams] = useSearchParams();
  const parsed = Number(params.get("page") ?? 1);
  const page = Number.isInteger(parsed) && parsed > 0 ? parsed : 1;
  const allowed = can("notifications.broadcast");
  const compose = allowed && can("users.view");
  const [previewCandidate, setPreview] = useState<AdminAnnouncement | null>(null);
  const [confirm, setConfirm] = useState<{ item: AdminAnnouncement; retry: boolean; action?: AnnouncementControl } | null>(null);
  const [reason, setReason] = useState("");
  const [notice, setNotice] = useState("");
  const [deliveryFailure, setDeliveryFailure] = useState("");
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 1_000); return () => window.clearInterval(timer); }, []);
  const inFlight = useRef(false);
  const draftRevision = useRef(0);
  const history = useQuery({ queryKey: announcementQueryKeys.history(page), queryFn: ({ signal }) => announcementsApi.list(page, signal), enabled: allowed, retry: false, refetchInterval: query => {
    if (realtime === "connected") return false;
    const data = query.state.data?.data;
    const activeWork = data?.availability?.reason === "working" || data?.items.some(item =>
      item.status === "preparing" || item.background_running || (item.live_pending ?? 0) > 0,
    );
    return visibleFallbackInterval(query, Boolean(activeWork));
  }, refetchIntervalInBackground: false });
  const availability = history.data?.data.availability;
  const startBlocked = Boolean(availability?.blocked) || Boolean(history.error) || (!history.isPending && !availability);
  const remaining = availability?.available_at ? Math.max(0, Math.ceil((Date.parse(availability.available_at) - Date.parse(availability.server_time) - Math.max(0, now - history.dataUpdatedAt)) / 1000)) : 0;
  const canRestart = (item: AdminAnnouncement) => !startBlocked || (availability?.reason === "working" && (item.status === "paused" || item.background_running || (item.live_pending ?? 0) > 0));
  const confirmationBlocked = Boolean(confirm && !["pause", "cancel"].includes(confirm.action ?? "") && !canRestart(confirm.item));
  const preparation = useQuery({ queryKey: announcementQueryKeys.preparation(previewCandidate?.id), queryFn: ({ signal }) => announcementsApi.get(previewCandidate!.id, signal), enabled: allowed && previewCandidate?.status === "preparing", retry: false, refetchInterval: query => visibleFallbackInterval(query, realtime !== "connected" && query.state.data?.announcement.status === "preparing"), refetchIntervalInBackground: false });
  const preview = previewCandidate && preparation.data?.announcement.id === previewCandidate.id ? preparation.data.announcement : previewCandidate;
  const generate = useMutation({
    mutationFn: async ({ draft, revision }: { draft: Parameters<typeof announcementsApi.preview>[0]; revision: number }) => ({ ...await announcementsApi.preview(draft), revision }),
    onSuccess: value => {
      if (value.revision === draftRevision.current) setPreview(value.announcement);
      else setNotice("The draft changed while its preview was loading. Preview the updated draft before confirming.");
    },
    onSettled: () => invalidateAnnouncementHistory(client),
  });
  const form = useAdminForm({ initialValues: { title: "", body: "", mode: "explicit" as Mode, accountType: "job_seeker" as "employer" | "job_seeker", organization: "", recipients: "" }, validationSchema: schema, onSubmit: async values => {
    if (startBlocked) return;
    setPreview(null);
    setNotice("");
    const audience = values.mode === "explicit" ? { user_ids: values.recipients.split(",").map(value => Number(value.trim())) } : values.mode === "organization" ? { organization_id: Number(values.organization) } : values.mode === "account_type" ? { account_type: values.accountType } : {};
    try { await generate.mutateAsync({ draft: { title: values.title.trim(), body: values.body.trim(), mode: values.mode, ...audience }, revision: draftRevision.current }); }
    catch { /* Mutation error remains visible. */ }
  } });
  const send = useMutation({
    mutationFn: (value: { item: AdminAnnouncement; retry: boolean; action?: AnnouncementControl }) => value.action ? announcementsApi.control(value.item.id, value.action, reason) : announcementsApi.send(value.item.id, reason, value.retry),
    onMutate: () => { setDeliveryFailure(""); },
    onSuccess: (value, request) => { setConfirm(null); setPreview(request.action === "prepare" ? value.announcement : null); setNotice(request.action === "pause" ? "Announcement paused. Existing inbox deliveries are preserved." : request.action === "cancel" ? "Announcement cancelled. Existing inbox deliveries are preserved." : request.action === "prepare" ? "Audience preparation resumed. Review the exact count before sending." : "Announcement scheduled. Delivery progress will update as messages are sent."); },
    onError: error => {
      if (error instanceof ApiError && error.code === "ANNOUNCEMENT_QUEUE_UNAVAILABLE") {
        setConfirm(null);
        setPreview(null);
        setNotice("");
        setDeliveryFailure(error.message);
      }
    },
    onSettled: () => invalidateAnnouncementHistory(client),
  });
  const open = (item: AdminAnnouncement, retry = false, action?: AnnouncementControl) => { send.reset(); setReason(""); setConfirm({ item, retry, action }); };
  const actionLabels: Record<AnnouncementControl, string> = { pause: "Pause delivery", resume: "Resume delivery", cancel: "Cancel announcement", prepare: "Retry preparation" };
  const run = async () => { if (!confirm || inFlight.current || confirmationBlocked) return; inFlight.current = true; try { await send.mutateAsync(confirm); } catch { /* Keep retryable error visible. */ } finally { inFlight.current = false; } };
  if (!allowed) return <ErrorState message="You do not have permission to send announcements." />;
  return <div className="support-page announcements-page">
    {deliveryFailure ? <ErrorState variant="inline" message={<>{deliveryFailure}</>}  className="form-error" /> : null}
    <AdminPageHeader title="Announcements" eyebrow="Operational communication" description="Send announcements to users in Landaskab. Preview the message and recipients before sending. Notifications about applications, payments and other activity are sent separately." actions={<button type="button" className="button button--secondary" disabled={history.isFetching} onClick={() => void history.refetch({ cancelRefetch: false })}>Refresh delivery history</button>} />
    <section aria-label="Shared announcement availability" className="panel border border-indigo-100 bg-indigo-50/40">
      <h2 className="text-base font-semibold">Shared delivery protection</h2>
      <p aria-live="polite" className="mt-2 text-sm text-slate-700">{availability?.reason === "working" ? "An announcement is preparing, delivering, paused or finishing live updates. New announcements are locked for every administrator." : availability?.reason === "recovery" ? `System recovery: ${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")} remaining. All administrators share this waiting period.` : availability ? "Ready for the next announcement." : "Checking shared availability. Refresh history if this status is unavailable."}</p>
      <p className="mt-2 text-xs leading-5 text-slate-500">One active campaign across all admins. Recovery is {Math.ceil((availability?.cooldown_seconds ?? 300) / 60)} minutes after background work finishes. Once queued, you can leave or close this page; processing continues. Return to delivery history for current progress.</p>
    </section>
    {notice ? <p role="status" className="muted">{notice}</p> : null}
    {compose ? <section className="panel"><h2>Compose and preview</h2><p className="muted">Plain text only, with no HTML or external action links. Active eligible recipients receive announcements automatically; up to 500,000 recipients per announcement, or 1,000 when selecting individual users. Large audiences are prepared in the background; review the exact count before confirming.</p><form noValidate className="announcement-form" onSubmit={form.handleSubmit} onChange={() => { draftRevision.current += 1; setPreview(null); }}>
      <label className="field"><span>Announcement title</span><input maxLength={160} {...form.getFieldProps("title")} /></label>
      <label className="field"><span>Announcement message</span><textarea rows={5} maxLength={2000} {...form.getFieldProps("body")} /></label>
      <label className="field"><span>Audience</span><ResponsiveSelect mobileTitle="Choose announcement audience" {...form.getFieldProps("mode")}><option value="explicit">Explicit recipient IDs</option><option value="account_type">Account type</option><option value="all">All customers</option>{can("organizations.view") ? <option value="organization">Organization owner and current members</option> : null}</ResponsiveSelect></label>
      {form.values.mode === "explicit" ? <label className="field"><span>Recipient user IDs</span><input placeholder="12, 34, 56" {...form.getFieldProps("recipients")} /></label> : form.values.mode === "organization" ? <label className="field"><span>Organization ID</span><input inputMode="numeric" {...form.getFieldProps("organization")} /></label> : form.values.mode === "account_type" ? <label className="field"><span>Account type</span><ResponsiveSelect mobileTitle="Choose account type" {...form.getFieldProps("accountType")}><option value="job_seeker">Job seekers</option><option value="employer">Employers</option></ResponsiveSelect></label> : null}
      <AdminFormErrors form={form} /><button type="submit" className="button button--primary" disabled={startBlocked || form.isSubmitting}>Preview recipients and content</button>
      {generate.error ? <ErrorState variant="inline" message={<>{generate.error.message}</>}  className="form-error" /> : null}
    </form></section> : <ErrorState variant="inline" message={<>You do not have permission to choose announcement recipients.</>}   />}
    {preview ? <section className="panel announcement-preview" aria-label="Announcement preview"><h2>Preview: {preview.title}</h2><p className="announcement-body">{preview.body}</p>{preview.status === "preparing" ? <p role="status">Preparing audience: {(preview.prepared ?? 0).toLocaleString("en")} recipients snapshotted. Nothing has been sent. The exact count will appear when preparation finishes.</p> : preview.status === "preparation_failed" ? <ErrorState variant="inline" message={<>Audience preparation failed: {humanize(preview.error_code ?? "queue_unavailable")}. Review delivery history to retry or cancel.</>}   /> : <><p><strong>{preview.recipient_count.toLocaleString("en")}</strong> selected recipients · expires {formatDate(preview.preview_expires_at, true)}</p><p className="muted">This frozen selection has not been sent. Account eligibility and organization membership are checked again during delivery.</p>{preview.status === "preview" ? <button type="button" className="button button--primary" disabled={!compose || startBlocked || Date.parse(preview.preview_expires_at) <= now} onClick={() => open(preview)}>Confirm announcement</button> : null}</>}{preparation.error ? <ErrorState error={preparation.error} message={preparation.error.message} onRetry={() => void preparation.refetch()} /> : null}</section> : null}
    <section className="panel"><h2>Delivery history</h2><p className="muted">Delivered means saved in the user's in-app inbox, not read or delivered by email.</p>
      {history.isPending ? <LoadingState label="Loading announcement history…" /> : history.error ? <ErrorState error={history.error} message={history.error.message} onRetry={() => void history.refetch()} /> : history.data?.data.items.length ? <><div className="table-scroll"><table><caption className="sr-only">Owned announcements</caption><thead><tr><th>Announcement</th><th>State</th><th>Delivery</th><th>Created</th><th>Actions</th></tr></thead><tbody>{history.data.data.items.map(item => <tr key={item.id}><td><strong>{item.title}</strong><small className="report-cell-caption">{humanize(item.audience.mode)}</small><details><summary>View message</summary><p className="announcement-body">{item.body}</p></details></td><td><StatusPill value={item.status} />{item.error_code ? <small className="report-cell-caption">{humanize(item.error_code)}</small> : null}</td><td><AnnouncementProgress item={item} />{item.heartbeat_at ? <small className="report-cell-caption">Last progress: {formatDate(item.heartbeat_at, true)}</small> : null}</td><td>{formatDate(item.created_at, true)}</td><td><div className="flex flex-wrap gap-2">
        {item.status === "preparing" || (item.status === "preview" && Date.parse(item.preview_expires_at) > now) ? <button type="button" className="button button--secondary" disabled={!compose} onClick={() => setPreview(item)}>{item.status === "preparing" ? "View preparation" : "Review preview"}</button> : null}
        {(item.retryable ?? (item.failed > 0 || (item.bulk && item.pending > 0))) && ["failed", "partial_failed"].includes(item.status) ? <button type="button" className="button button--secondary" disabled={!compose || !canRestart(item)} onClick={() => open(item, true)}>Retry failed deliveries</button> : null}
        {item.bulk && ["queued", "processing"].includes(item.status) ? <button type="button" className="button button--secondary" disabled={!compose} onClick={() => open(item, false, "pause")}>Pause delivery</button> : null}
        {item.bulk && item.status === "paused" ? <button type="button" className="button button--secondary" disabled={!compose || !canRestart(item)} onClick={() => open(item, false, "resume")}>Resume delivery</button> : null}
        {item.bulk && item.status === "preparation_failed" && !["recipient_limit", "no_recipients"].includes(item.error_code ?? "") && Date.parse(item.preview_expires_at) > now ? <button type="button" className="button button--secondary" disabled={!compose || !canRestart(item)} onClick={() => open(item, false, "prepare")}>Retry preparation</button> : null}
        {item.bulk && ["preparing", "preparation_failed", "preview", "queued", "processing", "paused", "failed", "partial_failed"].includes(item.status) ? <button type="button" className="button button--secondary" disabled={!compose} onClick={() => open(item, false, "cancel")}>Cancel announcement</button> : null}
      </div></td></tr>)}</tbody></table></div></> : <EmptyState icon={Megaphone} size="default" message="No announcements yet." />}
      {!history.error ? <Pagination value={history.data?.meta?.pagination} onChange={next => { const updated = new URLSearchParams(params); updated.set("page", String(next)); setParams(updated); }} /> : null}
    </section>
    <ConfirmDialog state={confirm ? { title: confirm.action ? `${actionLabels[confirm.action]}?` : confirm.retry ? "Retry failed announcement deliveries?" : "Send operational announcement?", message: confirm.action ? `${confirm.item.title}. ${confirm.action === "cancel" ? "Stops remaining work permanently. Existing inbox messages are not removed." : confirm.action === "prepare" ? "Resumes audience preparation only; review the completed preview before sending." : "Delivery may take a moment to respond. The message, selected recipients and notifications already delivered are kept."}` : `${confirm.item.title}: ${(confirm.retry ? confirm.item.failed + confirm.item.pending : confirm.item.recipient_count).toLocaleString("en")} ${confirm.retry ? "pending or failed deliveries" : "selected recipients"}. In-app delivery only; unavailable or no-longer-eligible accounts are skipped.`, confirmLabel: confirm.action ? actionLabels[confirm.action] : confirm.retry ? "Retry failed deliveries" : "Queue announcement", requireReason: true } : null} reason={reason} onReasonChange={setReason} busy={send.isPending} confirmDisabled={confirmationBlocked} onCancel={() => setConfirm(null)} onConfirm={() => void run()} error={send.error?.message ?? (confirmationBlocked ? "Shared announcement work or recovery is active. Wait for availability before confirming." : undefined)} />
  </div>;
}
