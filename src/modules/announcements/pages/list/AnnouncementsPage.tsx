import { formatNumber } from "@/i18n/format";
import { RefreshButton } from "@/shared/components/feedback/RefreshButton";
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
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";


type Mode = "all" | "account_type" | "organization" | "explicit";
const schema = yup.object({
  title: requiredText(() => tr("announcements:announcementsPage.fieldTitle"), 160).matches(/^[^<>]*$/, () => tr("announcements:announcementsPage.usePlainTextNotHtml")),
  body: requiredText(() => tr("announcements:announcementsPage.fieldMessage"), 2000).matches(/^[^<>]*$/, () => tr("announcements:announcementsPage.usePlainTextNotHtml")),
  mode: yup.string<Mode>().oneOf(["all", "account_type", "organization", "explicit"]).required(),
  accountType: yup.string<"employer" | "job_seeker">().oneOf(["employer", "job_seeker"]).required(),
  organization: yup.string().when("mode", { is: "organization", then: value => value.required(() => tr("announcements:then.organizationIdIsRequired")).test("safe-id", () => tr("announcements:then.useAPositiveSafeOrganizationId"), text => /^[1-9]\d*$/.test(text ?? "") && Number.isSafeInteger(Number(text))) }),
  recipients: yup.string().when("mode", { is: "explicit", then: value => value.required(() => tr("announcements:then.recipientIdsAreRequired")).test("ids", () => tr("announcements:then.enter11000UniquePositiveUser"), text => { const ids = (text ?? "").split(",").map(value => value.trim()); return ids.length <= 1000 && ids.every(value => /^[1-9]\d*$/.test(value) && Number.isSafeInteger(Number(value))) && new Set(ids).size === ids.length; }) }),
});
export function AnnouncementsPage() {
  useT();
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
      else setNotice(tr("announcements:announcementsPage.theDraftChangedWhileItsPreview"));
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
    onSuccess: (value, request) => { setConfirm(null); setPreview(request.action === "prepare" ? value.announcement : null); setNotice(request.action === "pause" ? tr("announcements:announcementsPage.announcementPausedExistingInboxDeliveriesAre") : request.action === "cancel" ? tr("announcements:announcementsPage.announcementCancelledExistingInboxDeliveriesAre") : request.action === "prepare" ? tr("announcements:announcementsPage.audiencePreparationResumedReviewTheExact") : tr("announcements:announcementsPage.announcementScheduledDeliveryProgressWillUpdate")); },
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
  const actionLabels: Record<AnnouncementControl, string> = { pause: tr("announcements:announcementsPage.pauseDelivery"), resume: tr("announcements:announcementsPage.resumeDelivery"), cancel: tr("announcements:announcementsPage.cancelAnnouncement"), prepare: tr("announcements:announcementsPage.retryPreparation") };
  const run = async () => { if (!confirm || inFlight.current || confirmationBlocked) return; inFlight.current = true; try { await send.mutateAsync(confirm); } catch { /* Keep retryable error visible. */ } finally { inFlight.current = false; } };
  if (!allowed) return <ErrorState message={tr("announcements:announcementsPage.youDoNotHavePermissionTo")} />;
  return <div className="support-page announcements-page">
    {deliveryFailure ? <ErrorState variant="inline" message={<>{deliveryFailure}</>}  className="form-error" /> : null}
    <AdminPageHeader title={tr("announcements:announcementsPage.announcements")} eyebrow={tr("announcements:announcementsPage.operationalCommunication")} description={tr("announcements:announcementsPage.sendAnnouncementsToUsersInLandaskab")} actions={<RefreshButton busy={history.isFetching} label={tr("announcements:announcementsPage.refreshDeliveryHistory")} onClick={() => void history.refetch({ cancelRefetch: false })} />} />
    <section aria-label={tr("announcements:announcementsPage.sharedAnnouncementAvailability")} className="panel border border-indigo-100 bg-indigo-50/40">
      <h2 className="text-base font-semibold">{tr("announcements:announcementsPage.sharedDeliveryProtection")}</h2>
      <p aria-live="polite" className="mt-2 text-sm text-slate-700">{availability?.reason === "working" ? tr("announcements:announcementsPage.anAnnouncementIsPreparingDeliveringPaused") : availability?.reason === "recovery" ? tr("announcements:announcementsPage.systemRecoveryRemainingAllAdministratorsShare", { value: Math.floor(remaining / 60), value2: String(remaining % 60).padStart(2, "0") }) : availability ? tr("announcements:announcementsPage.readyForTheNextAnnouncement") : tr("announcements:announcementsPage.checkingSharedAvailabilityRefreshHistoryIf")}</p>
      <p className="mt-2 text-xs leading-5 text-slate-500">{tr("announcements:announcementsPage.oneActiveCampaignAcrossAllAdmins", { value: Math.ceil((availability?.cooldown_seconds ?? 300) / 60) })}</p>
    </section>
    {notice ? <p role="status" className="muted">{notice}</p> : null}
    {compose ? <section className="panel"><h2>{tr("announcements:announcementsPage.composeAndPreview")}</h2><p className="muted">{tr("announcements:announcementsPage.plainTextOnlyWithNoHtml")}</p><form noValidate className="announcement-form" onSubmit={form.handleSubmit} onChange={() => { draftRevision.current += 1; setPreview(null); }}>
      <label className="field"><span>{tr("announcements:announcementsPage.announcementTitle")}</span><input maxLength={160} {...form.getFieldProps("title")} /></label>
      <label className="field"><span>{tr("announcements:announcementsPage.announcementMessage")}</span><textarea rows={5} maxLength={2000} {...form.getFieldProps("body")} /></label>
      <label className="field"><span>{tr("announcements:announcementsPage.audience")}</span><ResponsiveSelect mobileTitle={tr("announcements:announcementsPage.chooseAnnouncementAudience")} {...form.getFieldProps("mode")}><option value="explicit">{tr("announcements:announcementsPage.explicitRecipientIds")}</option><option value="account_type">{tr("announcements:announcementsPage.accountType")}</option><option value="all">{tr("announcements:announcementsPage.allCustomers")}</option>{can("organizations.view") ? <option value="organization">{tr("announcements:announcementsPage.organizationOwnerAndCurrentMembers")}</option> : null}</ResponsiveSelect></label>
      {form.values.mode === "explicit" ? <label className="field"><span>{tr("announcements:announcementsPage.recipientUserIds")}</span><input placeholder="12, 34, 56" {...form.getFieldProps("recipients")} /></label> : form.values.mode === "organization" ? <label className="field"><span>{tr("announcements:announcementsPage.organizationId")}</span><input inputMode="numeric" {...form.getFieldProps("organization")} /></label> : form.values.mode === "account_type" ? <label className="field"><span>{tr("announcements:announcementsPage.accountType")}</span><ResponsiveSelect mobileTitle={tr("announcements:announcementsPage.chooseAccountType")} {...form.getFieldProps("accountType")}><option value="job_seeker">{tr("announcements:announcementsPage.jobSeekers")}</option><option value="employer">{tr("announcements:announcementsPage.employers")}</option></ResponsiveSelect></label> : null}
      <AdminFormErrors form={form} /><button type="submit" className="button button--primary" disabled={startBlocked || form.isSubmitting}>{tr("announcements:announcementsPage.previewRecipientsAndContent")}</button>
      {generate.error ? <ErrorState variant="inline" message={<>{generate.error.message}</>}  className="form-error" /> : null}
    </form></section> : <ErrorState variant="inline" message={<>{tr("announcements:announcementsPage.youDoNotHavePermissionTo_5dbc9e")}</>}   />}
    {preview ? <section className="panel announcement-preview" aria-label={tr("announcements:announcementsPage.announcementPreview")}><h2>{tr("announcements:announcementsPage.preview", { title: preview.title })}</h2><p className="announcement-body">{preview.body}</p>{preview.status === "preparing" ? <p role="status">{tr("announcements:announcementsPage.preparingAudienceRecipientsSnapshottedNothingHas", { value: formatNumber((preview.prepared ?? 0)) })}</p> : preview.status === "preparation_failed" ? <ErrorState variant="inline" message={<>{tr("announcements:announcementsPage.audiencePreparationFailedReviewDeliveryHistory", { value: humanize(preview.error_code ?? "queue_unavailable") })}</>}   /> : <><p><strong>{formatNumber(preview.recipient_count)}</strong>{" "}{tr("announcements:announcementsPage.selectedRecipientsExpires", { value: formatDate(preview.preview_expires_at, true) })}</p><p className="muted">{tr("announcements:announcementsPage.thisFrozenSelectionHasNotBeen")}</p>{preview.status === "preview" ? <button type="button" className="button button--primary" disabled={!compose || startBlocked || Date.parse(preview.preview_expires_at) <= now} onClick={() => open(preview)}>{tr("announcements:announcementsPage.confirmAnnouncement")}</button> : null}</>}{preparation.error ? <ErrorState error={preparation.error} message={preparation.error.message} onRetry={() => void preparation.refetch()} /> : null}</section> : null}
    <section className="panel"><h2>{tr("announcements:announcementsPage.deliveryHistory")}</h2><p className="muted">{tr("announcements:announcementsPage.deliveredMeansSavedInTheUser")}</p>
      {history.isPending ? <LoadingState label={tr("announcements:announcementsPage.loadingAnnouncementHistory")} /> : history.error ? <ErrorState error={history.error} message={history.error.message} onRetry={() => void history.refetch()} /> : history.data?.data.items.length ? <><div className="table-scroll"><table><caption className="sr-only">{tr("announcements:announcementsPage.ownedAnnouncements")}</caption><thead><tr><th>{tr("announcements:announcementsPage.announcement")}</th><th>{tr("announcements:announcementsPage.state")}</th><th>{tr("announcements:announcementsPage.delivery")}</th><th>{tr("announcements:announcementsPage.created")}</th><th>{tr("announcements:announcementsPage.actions")}</th></tr></thead><tbody>{history.data.data.items.map(item => <tr key={item.id}><td><strong>{item.title}</strong><small className="report-cell-caption">{humanize(item.audience.mode)}</small><details><summary>{tr("announcements:announcementsPage.viewMessage")}</summary><p className="announcement-body">{item.body}</p></details></td><td><StatusPill value={item.status} />{item.error_code ? <small className="report-cell-caption">{humanize(item.error_code)}</small> : null}</td><td><AnnouncementProgress item={item} />{item.heartbeat_at ? <small className="report-cell-caption">{tr("announcements:announcementsPage.lastProgress", { value: formatDate(item.heartbeat_at, true) })}</small> : null}</td><td>{formatDate(item.created_at, true)}</td><td><div className="flex flex-wrap gap-2">
        {item.status === "preparing" || (item.status === "preview" && Date.parse(item.preview_expires_at) > now) ? <button type="button" className="button button--secondary" disabled={!compose} onClick={() => setPreview(item)}>{item.status === "preparing" ? tr("announcements:announcementsPage.viewPreparation") : tr("announcements:announcementsPage.reviewPreview")}</button> : null}
        {(item.retryable ?? (item.failed > 0 || (item.bulk && item.pending > 0))) && ["failed", "partial_failed"].includes(item.status) ? <button type="button" className="button button--secondary" disabled={!compose || !canRestart(item)} onClick={() => open(item, true)}>{tr("announcements:announcementsPage.retryFailedDeliveries")}</button> : null}
        {item.bulk && ["queued", "processing"].includes(item.status) ? <button type="button" className="button button--secondary" disabled={!compose} onClick={() => open(item, false, "pause")}>{tr("announcements:announcementsPage.pauseDelivery")}</button> : null}
        {item.bulk && item.status === "paused" ? <button type="button" className="button button--secondary" disabled={!compose || !canRestart(item)} onClick={() => open(item, false, "resume")}>{tr("announcements:announcementsPage.resumeDelivery")}</button> : null}
        {item.bulk && item.status === "preparation_failed" && !["recipient_limit", "no_recipients"].includes(item.error_code ?? "") && Date.parse(item.preview_expires_at) > now ? <button type="button" className="button button--secondary" disabled={!compose || !canRestart(item)} onClick={() => open(item, false, "prepare")}>{tr("announcements:announcementsPage.retryPreparation")}</button> : null}
        {item.bulk && ["preparing", "preparation_failed", "preview", "queued", "processing", "paused", "failed", "partial_failed"].includes(item.status) ? <button type="button" className="button button--secondary" disabled={!compose} onClick={() => open(item, false, "cancel")}>{tr("announcements:announcementsPage.cancelAnnouncement")}</button> : null}
      </div></td></tr>)}</tbody></table></div></> : <EmptyState icon={Megaphone} size="default" message={tr("announcements:announcementsPage.noAnnouncementsYet")} />}
      {!history.error ? <Pagination value={history.data?.meta?.pagination} onChange={next => { const updated = new URLSearchParams(params); updated.set("page", String(next)); setParams(updated); }} /> : null}
    </section>
    <ConfirmDialog state={confirm ? { title: confirm.action ? `${actionLabels[confirm.action]}?` : confirm.retry ? tr("announcements:announcementsPage.confirmRetryTitle") : tr("announcements:announcementsPage.confirmSendTitle"), message: confirm.action ? tr("announcements:announcementsPage.confirmActionMessage", { title: confirm.item.title, detail: confirm.action === "cancel" ? tr("announcements:announcementsPage.cancelDetail") : confirm.action === "prepare" ? tr("announcements:announcementsPage.prepareDetail") : tr("announcements:announcementsPage.otherDetail") }) : confirm.retry ? tr("announcements:announcementsPage.confirmRetryMessage", { title: confirm.item.title, count: formatNumber(confirm.item.failed + confirm.item.pending) }) : tr("announcements:announcementsPage.confirmSendMessage", { title: confirm.item.title, count: formatNumber(confirm.item.recipient_count) }), confirmLabel: confirm.action ? actionLabels[confirm.action] : confirm.retry ? tr("announcements:announcementsPage.retryFailedDeliveries") : tr("announcements:announcementsPage.queueAnnouncement"), requireReason: true } : null} reason={reason} onReasonChange={setReason} busy={send.isPending} confirmDisabled={confirmationBlocked} onCancel={() => setConfirm(null)} onConfirm={() => void run()} error={send.error?.message ?? (confirmationBlocked ? tr("announcements:announcementsPage.confirmationBlocked") : undefined)} />
  </div>;
}
