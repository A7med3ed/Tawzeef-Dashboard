import { useAdminSession } from "@/modules/auth/context/sessionContext";
import { PrivacyHistoryButton } from "@/modules/privacy/components/history/PrivacyHistoryButton";
import { privacyApi,type PrivacyQueue,type PrivacyRecord } from "@/modules/privacy/services/privacyApi";
import { AdminDataTable } from "@/shared/components/data/AdminDataTable";
import { AdminPageHeader } from "@/shared/components/layout/AdminPageHeader";
import { ErrorState,LoadingState } from "@/shared/components/feedback/AsyncState";
import { ConfirmDialog,type ConfirmDialogState } from "@/shared/components/feedback/ConfirmDialog";
import { DateInput } from "@/shared/components/forms/DateInput";
import { HorizontalSelectionRow } from "@/shared/components/navigation/HorizontalSelectionRow";
import { DetailLink } from "@/shared/components/navigation/RecordLink";
import { ResponsiveSelect } from "@/shared/components/forms/ResponsiveSelect";
import { StatusPill } from "@/shared/components/records/StatusPill";
import {AdminFormErrors, RequiredMark} from "@/shared/components/forms/AdminFormFields";
import {backendPage} from "@/shared/utils/pagination/backendPage";
import {filterSchema, positiveId, requiredText} from "@/shared/validation/filters/filterSchema";
import {useAdminForm} from "@/shared/hooks/forms/useAdminForm";
import { filterSearchParams } from "@/shared/utils/filters/filterSearchParams";
import {formatDate} from "@/shared/utils/dates/formatDate";
import {humanize} from "@/shared/utils/text/humanize";
import { sameListPage } from "@/shared/utils/pagination/pageTransition";
import { useMutation,useQuery,useQueryClient } from "@tanstack/react-query";
import { Download,LockKeyhole,Plus,Search,ShieldCheck,Trash2 } from "lucide-react";
import { useRef,useState } from "react";
import { useSearchParams } from "react-router-dom";
import * as yup from "yup";
import { invalidatePrivacyMutation } from "../../services/queryInvalidation";
import { privacyQueryKeys } from "../../services/queryKeys";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

const queues: PrivacyQueue[] = ["deletion-requests", "exports", "legal-holds"];
const statuses: Record<PrivacyQueue, string[]> = {
  "deletion-requests": ["pending", "scheduled", "due", "blocked", "failed", "cancelled", "completed"],
  exports: ["pending", "processing", "ready", "failed", "expired"],
  "legal-holds": ["active", "released"],
};

export function PrivacyPage() {
  useT();
  const { can } = useAdminSession();
  const client = useQueryClient();
  const [params, setParams] = useSearchParams();
  const requested = params.get("view") as PrivacyQueue | null;
  const queue = requested && queues.includes(requested) ? requested : "deletion-requests";
  const filters = { search: params.get("search") ?? "", status: params.get("status") ?? "", user_id: params.get("user_id") ?? "", page: backendPage(params.get("page")) };
  const [feedback, setFeedback] = useState("");
  const [failure, setFailure] = useState("");
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState<{ dialog: ConfirmDialogState; run: (reason: string) => Promise<unknown> } | null>(null);
  const [showHold, setShowHold] = useState(false);
  const [evidenceTarget, setEvidenceTarget] = useState<PrivacyRecord | null>(null);
  const [evidenceOpenedAt, setEvidenceOpenedAt] = useState(0);
  const inFlight = useRef(false);
  const apply = (next: Record<string, string | number>) => setParams(filterSearchParams(next, false));
  const draftForm = useAdminForm({
    initialValues: filters, enableReinitialize: true,
    validationSchema: filterSchema(filters).shape({ status: yup.string().oneOf(["", ...statuses[queue]], () => tr("privacy:privacyPage.chooseAValidQueueStatus")) }),
    onSubmit: (draft) => apply({ view: queue, ...draft, search: draft.search.trim(), page: 1 }),
  });
  const query = useQuery({ queryKey: privacyQueryKeys.queue(queue, filters), placeholderData: sameListPage(privacyQueryKeys.queue(queue, filters)), queryFn: ({ signal }) => privacyApi.list(queue, filters, signal) });
  const mutation = useMutation({
    mutationFn: (run: () => Promise<unknown>) => run(),
    onSuccess: async () => {
      setPending(null); setReason(""); setFailure(""); setFeedback(tr("privacy:privacyPage.privacyOperationCompletedAndAudited"));
      await invalidatePrivacyMutation(client);
    },
    onError: (error: Error) => { setFeedback(""); setFailure(error.message); },
  });
  const execute = (run: () => Promise<unknown>) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setFailure(""); setFeedback("");
    mutation.mutate(run, { onSettled: () => { inFlight.current = false; } });
  };
  const holdForm = useAdminForm({
    initialValues: { user_id: "", reference: "", reason: "", review_at: "" },
    validationSchema: yup.object({ user_id: positiveId(() => tr("privacy:privacyPage.userId")).required(() => tr("privacy:privacyPage.userIdIsRequired")), reference: requiredText(() => tr("privacy:privacyPage.reference"), 120), reason: requiredText(() => tr("privacy:privacyPage.reason"), 1000), review_at: yup.date().typeError(() => tr("privacy:privacyPage.selectAValidReviewDate")).min(new Date(), () => tr("privacy:privacyPage.reviewDateMustBeInThe")).required(() => tr("privacy:privacyPage.reviewDateIsRequired")) }),
    onSubmit: (values) => execute(() => privacyApi.createHold({ user_id: Number(values.user_id), reference: values.reference.trim(), reason: values.reason.trim(), review_at: new Date(values.review_at).toISOString() }).then((value) => { setShowHold(false); holdForm.resetForm(); return value; })),
  });
  const confirm = (dialog: ConfirmDialogState, run: (reason: string) => Promise<unknown>) => {
    if (inFlight.current) return;
    setEvidenceTarget(null);
    setReason(""); setFailure(""); setFeedback(""); setPending({ dialog, run });
  };
  const evidenceForm = useAdminForm({
    initialValues: { retain_until: "", reason: "" },
    validationSchema: yup.object({ retain_until: yup.date().typeError(() => tr("privacy:privacyPage.selectAValidRetentionDate")).min(new Date(Math.max(evidenceOpenedAt, Date.parse(evidenceTarget?.evidence_retain_until ?? "") || 0) + 1), () => tr("privacy:privacyPage.chooseADateLaterThanToday")).required(() => tr("privacy:privacyPage.retentionDateIsRequired")), reason: requiredText(() => tr("privacy:privacyPage.reason"), 1000) }),
    onSubmit: (values) => { if (evidenceTarget && can("privacy.manage")) execute(() => privacyApi.extendEvidence(evidenceTarget.id, new Date(values.retain_until).toISOString(), values.reason.trim()).then((value) => { setEvidenceTarget(null); evidenceForm.resetForm(); return value; })); },
  });
  const action = (item: PrivacyRecord) => {
    if (!can("privacy.manage")) return null;
    if (queue === "exports" && item.can_retry) return <button className="button button--secondary button--small" disabled={mutation.isPending} onClick={() => confirm({ title: tr("privacy:privacyPage.retryThisPersonalDataExport"), message: tr("privacy:privacyPage.regenerateThePrivateExportAndStart"), confirmLabel: tr("privacy:privacyPage.queueRetry") }, () => privacyApi.retryExport(item.id))} type="button">{tr("privacy:privacyPage.retry")}</button>;
    if (queue === "deletion-requests" && item.can_cancel) return <button className="button button--danger button--small" disabled={mutation.isPending} onClick={() => confirm({ title: tr("privacy:privacyPage.cancelThisDeletionRequest"), message: tr("privacy:privacyPage.theAccountWillBeReactivatedThe"), confirmLabel: tr("privacy:privacyPage.cancelDeletion"), requireReason: true, tone: "danger" }, (note) => privacyApi.cancelDeletion(item.id, note.trim()))} type="button">{tr("privacy:privacyPage.cancelRequest")}</button>;
    if (queue === "legal-holds" && !item.released_at) return <button className="button button--secondary button--small" disabled={mutation.isPending} onClick={() => confirm({ title: tr("privacy:privacyPage.releaseThisLegalHold"), message: tr("privacy:privacyPage.thisHoldStopsProtectingTheAccount"), confirmLabel: tr("privacy:privacyPage.releaseHold"), requireReason: true, tone: "danger" }, (note) => privacyApi.releaseHold(item.id, note.trim()))} type="button">{tr("privacy:privacyPage.release")}</button>;
    if (queue === "legal-holds" && item.released_at) return <button className="button button--secondary button--small" disabled={mutation.isPending} onClick={() => { if (inFlight.current) return; setShowHold(false); setPending(null); setFailure(""); setFeedback(""); evidenceForm.resetForm(); setEvidenceOpenedAt(Date.now()); setEvidenceTarget(item); }} type="button">{tr("privacy:privacyPage.extendRetention")}</button>;
    return null;
  };
  const draft = draftForm.values;
  const hold = holdForm.values;
  return <>
    <AdminPageHeader filters={filters} eyebrow={tr("privacy:privacyPage.privacyGovernance")} title={tr("privacy:privacyPage.privacyOperations")} description={tr("privacy:privacyPage.reviewRequestHistoryProcessingFailuresAnd")} actions={queue === "legal-holds" && can("privacy.manage") ? <button className="button button--primary" disabled={mutation.isPending} onClick={() => { setEvidenceTarget(null); if (!showHold && !hold.user_id) void holdForm.setFieldValue("user_id", filters.user_id); setShowHold((value) => !value); }} type="button"><Plus size={16} /> {showHold ? tr("privacy:privacyPage.closeHoldForm") : tr("privacy:privacyPage.createHold")}</button> : undefined} />
    <HorizontalSelectionRow as="nav" selection={queue} className="detail-tabs" aria-label={tr("privacy:privacyPage.privacyQueues")}>{queues.map((item) => <button aria-current={item === queue ? "page" : undefined} className={`detail-tab ${item === queue ? "detail-tab--active" : ""}`} disabled={mutation.isPending} key={item} onClick={() => { setShowHold(false); setEvidenceTarget(null); setPending(null); setFailure(""); setFeedback(""); apply({ view: item, search: filters.search, user_id: filters.user_id }); }} type="button"><LockKeyhole size={15} /> {humanize(item)}</button>)}</HorizontalSelectionRow>
    
    {feedback ? <p className="notice" role="status">{feedback}</p> : null}
    {failure && !pending ? <ErrorState variant="inline" message={<>{failure}</>}  className="form-error" /> : null}
    {evidenceTarget && queue === "legal-holds" && can("privacy.manage") ? <section className="panel catalog-create"><h2>{tr("privacy:privacyPage.extendReleasedHoldEvidence")}</h2><p className="muted privacy-operation-caption">{tr("privacy:privacyPage.userCurrentDeadlineThisPreservesEvidence", { reference: evidenceTarget.reference, user_id: evidenceTarget.user_id, value: formatDate(evidenceTarget.evidence_retain_until, true) })}</p><form noValidate onSubmit={evidenceForm.handleSubmit}><div className="form-grid">
      <label className="field"><span>{tr("privacy:privacyPage.retainEvidenceUntil")}{" "}<RequiredMark /></span><DateInput type="datetime-local" aria-label={tr("privacy:privacyPage.retainEvidenceUntil")} value={evidenceForm.values.retain_until} onChange={(event) => void evidenceForm.setFieldValue("retain_until", event.target.value)} /></label>
      <label className="field form-grid__wide"><span>{tr("privacy:privacyPage.extensionReason")}{" "}<RequiredMark /></span><textarea rows={3} maxLength={1000} value={evidenceForm.values.reason} onChange={(event) => void evidenceForm.setFieldValue("reason", event.target.value)} /></label>
    </div><div className="flex flex-wrap gap-2"><button className="button button--primary" disabled={mutation.isPending} type="submit">{tr("privacy:privacyPage.saveEvidenceExtension")}</button><button className="button button--secondary" disabled={mutation.isPending} onClick={() => setEvidenceTarget(null)} type="button">{tr("privacy:privacyPage.cancelExtension")}</button></div><AdminFormErrors form={evidenceForm} /></form></section> : null}
    {showHold && queue === "legal-holds" ? <section className="panel catalog-create"><h2>{tr("privacy:privacyPage.createLegalHold")}</h2><p className="muted privacy-operation-caption">{tr("privacy:privacyPage.scopeTheEntireAccountAndIts")}</p><form noValidate onSubmit={holdForm.handleSubmit}><div className="form-grid">
      <label className="field"><span>{tr("privacy:privacyPage.userId")}{" "}<RequiredMark /></span><input min={1} type="number" value={hold.user_id} onChange={(event) => void holdForm.setFieldValue("user_id", event.target.value)} /></label>
      <label className="field"><span>{tr("privacy:privacyPage.reference")}{" "}<RequiredMark /></span><input maxLength={120} value={hold.reference} onChange={(event) => void holdForm.setFieldValue("reference", event.target.value)} /></label>
      <label className="field"><span>{tr("privacy:privacyPage.reviewDate")}{" "}<RequiredMark /></span><DateInput type="datetime-local" aria-label={tr("privacy:privacyPage.reviewDate")} value={hold.review_at} onChange={(event) => void holdForm.setFieldValue("review_at", event.target.value)} /></label>
      <label className="field form-grid__wide"><span>{tr("privacy:privacyPage.reason")}{" "}<RequiredMark /></span><textarea rows={3} maxLength={1000} value={hold.reason} onChange={(event) => void holdForm.setFieldValue("reason", event.target.value)} /></label>
    </div><button className="button button--primary" disabled={mutation.isPending} type="submit">{tr("privacy:privacyPage.createHold")}</button><AdminFormErrors form={holdForm} /></form></section> : null}
    <form className="filter-bar filter-bar--4" noValidate onSubmit={draftForm.handleSubmit}>
      <label className="filter-bar__search"><span>{tr("privacy:privacyPage.search")}</span><input placeholder={queue === "legal-holds" ? tr("privacy:privacyPage.userEmailReferenceOrReason") : tr("privacy:privacyPage.userEmail")} value={draft.search} onChange={(event) => void draftForm.setFieldValue("search", event.target.value)} /></label>
      <label><span>{tr("privacy:privacyPage.userId")}</span><input min={1} type="number" placeholder={tr("privacy:privacyPage.allUsers")} value={draft.user_id} onChange={(event) => void draftForm.setFieldValue("user_id", event.target.value)} /></label>
      <label><span>{tr("privacy:privacyPage.status")}</span><ResponsiveSelect mobileTitle={tr("privacy:privacyPage.choosePrivacyStatus")} value={draft.status} onChange={(event) => void draftForm.setFieldValue("status", event.target.value)}><option value="">{tr("privacy:privacyPage.allStatuses")}</option>{statuses[queue].map((status) => <option key={status} value={status}>{humanize(status)}</option>)}</ResponsiveSelect></label>
      <button className="button button--primary" type="submit"><Search size={16} />{" "}{tr("privacy:privacyPage.apply")}</button>
    </form><AdminFormErrors form={draftForm} />
    {query.isPending ? <LoadingState label={tr("privacy:privacyPage.loadingPrivacyQueue")} /> : query.error ? <ErrorState error={query.error} message={query.error.message} onRetry={() => void query.refetch()} /> : <AdminDataTable emptyTitle={tr("privacy:privacyPage.noFound", { value: humanize(queue) })} emptyMessage={tr("privacy:privacyPage.tryAnotherStatusOrFilterOr")} emptyIcon={({ "deletion-requests": Trash2, exports: Download, "legal-holds": ShieldCheck })[queue]} className="privacy-queue-table" label={humanize(queue)} items={query.data.items} rowKey={(item) => item.id} pagination={query.data.pagination} paginationBusy={query.isPlaceholderData} onPageChange={(page) => apply({ view: queue, ...filters, page })} columns={[
      { key: "user", label: tr("privacy:privacyPage.user"), className: "privacy-queue-table__user", render: (item) => <><strong>{item.user ? `${item.user.first_name} ${item.user.last_name}` : tr("privacy:privacyPage.user_c685fc", { user_id: item.user_id })}</strong><small>{item.user?.email ?? tr("privacy:privacyPage.accountUnavailable")}</small><small>{tr("privacy:privacyPage.user_c685fc", { user_id: item.user_id })}</small></> },
      { key: "state", label: tr("privacy:privacyPage.state"), className: "privacy-queue-table__state", render: (item) => <><StatusPill value={item.status ?? (item.released_at ? "released" : "active")} />{item.active_legal_hold ? <small className="privacy-operation-warning">{tr("privacy:privacyPage.legalHoldBlocksDeletion")}</small> : null}</> },
      { key: "context", label: tr("privacy:privacyPage.context"), className: "privacy-queue-table__context", render: (item) => queue === "legal-holds" ? <div className="privacy-operation-context"><strong>{item.reference}</strong><p>{item.reason}</p><small>{tr("privacy:privacyPage.scopeEntireAccount")}</small></div> : <div className="privacy-operation-context">{item.failure_class ? <><strong>{tr("privacy:privacyPage.processingFailure")}</strong><p>{tr("privacy:privacyPage.theRequestCouldNotBeCompleted")}</p>{queue === "deletion-requests" && item.can_cancel ? <small>{tr("privacy:privacyPage.anotherAttemptWillBeMadeAutomatically")}</small> : null}</> : <span>{queue === "exports" ? tr("privacy:privacyPage.archiveContentsRemainPrivate") : item.can_cancel ? tr("privacy:privacyPage.cancellationAvailable") : tr("privacy:privacyPage.requestClosed")}</span>}</div> },
      { key: "due", label: queue === "legal-holds" ? tr("privacy:privacyPage.reviewDate") : queue === "exports" ? tr("privacy:privacyPage.expiry") : tr("privacy:privacyPage.scheduledExecution"), className: "privacy-queue-table__due", render: (item) => formatDate(item.execute_after ?? item.expires_at ?? item.review_at, true) },
      { key: "history", label: tr("privacy:privacyPage.history"), className: "privacy-queue-table__history", render: (item) => <PrivacyHistoryButton key={`${queue}:${params.toString()}:${item.id}`} item={item} queue={queue} /> },
      { key: "action", label: tr("privacy:privacyPage.actions"), className: "privacy-queue-table__actions", render: (item) => <div className="privacy-queue-actions">{can("users.view") ? <DetailLink to={`/admin/users/${item.user_id}`}>{tr("privacy:privacyPage.viewUser")}</DetailLink> : null}{action(item)}</div> },
    ]} />}
    <ConfirmDialog state={pending?.dialog ?? null} reason={reason} onReasonChange={setReason} busy={mutation.isPending} error={failure} onCancel={() => { if (!inFlight.current) { setPending(null); setFailure(""); } }} onConfirm={() => { if (pending) execute(() => pending.run(reason)); }} />
  </>;
}
