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

const queues: PrivacyQueue[] = ["deletion-requests", "exports", "legal-holds"];
const statuses: Record<PrivacyQueue, string[]> = {
  "deletion-requests": ["pending", "scheduled", "due", "blocked", "failed", "cancelled", "completed"],
  exports: ["pending", "processing", "ready", "failed", "expired"],
  "legal-holds": ["active", "released"],
};

export function PrivacyPage() {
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
    validationSchema: filterSchema(filters).shape({ status: yup.string().oneOf(["", ...statuses[queue]], "Choose a valid queue status.") }),
    onSubmit: (draft) => apply({ view: queue, ...draft, search: draft.search.trim(), page: 1 }),
  });
  const query = useQuery({ queryKey: privacyQueryKeys.queue(queue, filters), placeholderData: sameListPage(privacyQueryKeys.queue(queue, filters)), queryFn: ({ signal }) => privacyApi.list(queue, filters, signal) });
  const mutation = useMutation({
    mutationFn: (run: () => Promise<unknown>) => run(),
    onSuccess: async () => {
      setPending(null); setReason(""); setFailure(""); setFeedback("Privacy operation completed and audited.");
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
    validationSchema: yup.object({ user_id: positiveId("User ID").required("User ID is required."), reference: requiredText("Reference", 120), reason: requiredText("Reason", 1000), review_at: yup.date().typeError("Select a valid review date.").min(new Date(), "Review date must be in the future.").required("Review date is required.") }),
    onSubmit: (values) => execute(() => privacyApi.createHold({ user_id: Number(values.user_id), reference: values.reference.trim(), reason: values.reason.trim(), review_at: new Date(values.review_at).toISOString() }).then((value) => { setShowHold(false); holdForm.resetForm(); return value; })),
  });
  const confirm = (dialog: ConfirmDialogState, run: (reason: string) => Promise<unknown>) => {
    if (inFlight.current) return;
    setEvidenceTarget(null);
    setReason(""); setFailure(""); setFeedback(""); setPending({ dialog, run });
  };
  const evidenceForm = useAdminForm({
    initialValues: { retain_until: "", reason: "" },
    validationSchema: yup.object({ retain_until: yup.date().typeError("Select a valid retention date.").min(new Date(Math.max(evidenceOpenedAt, Date.parse(evidenceTarget?.evidence_retain_until ?? "") || 0) + 1), "Choose a date later than today and the current evidence deadline.").required("Retention date is required."), reason: requiredText("Reason", 1000) }),
    onSubmit: (values) => { if (evidenceTarget && can("privacy.manage")) execute(() => privacyApi.extendEvidence(evidenceTarget.id, new Date(values.retain_until).toISOString(), values.reason.trim()).then((value) => { setEvidenceTarget(null); evidenceForm.resetForm(); return value; })); },
  });
  const action = (item: PrivacyRecord) => {
    if (!can("privacy.manage")) return null;
    if (queue === "exports" && item.can_retry) return <button className="button button--secondary button--small" disabled={mutation.isPending} onClick={() => confirm({ title: "Retry this personal-data export?", message: "Regenerate the private export and start a new expiry period. Archive contents remain accessible only to the requester.", confirmLabel: "Queue retry" }, () => privacyApi.retryExport(item.id))} type="button">Retry</button>;
    if (queue === "deletion-requests" && item.can_cancel) return <button className="button button--danger button--small" disabled={mutation.isPending} onClick={() => confirm({ title: "Cancel this deletion request?", message: "The account will be reactivated. The reason is retained in the privacy audit trail.", confirmLabel: "Cancel deletion", requireReason: true, tone: "danger" }, (note) => privacyApi.cancelDeletion(item.id, note.trim()))} type="button">Cancel request</button>;
    if (queue === "legal-holds" && !item.released_at) return <button className="button button--secondary button--small" disabled={mutation.isPending} onClick={() => confirm({ title: "Release this legal hold?", message: "This hold stops protecting the account immediately. Other active holds still apply. Record the approved release basis.", confirmLabel: "Release hold", requireReason: true, tone: "danger" }, (note) => privacyApi.releaseHold(item.id, note.trim()))} type="button">Release</button>;
    if (queue === "legal-holds" && item.released_at) return <button className="button button--secondary button--small" disabled={mutation.isPending} onClick={() => { if (inFlight.current) return; setShowHold(false); setPending(null); setFailure(""); setFeedback(""); evidenceForm.resetForm(); setEvidenceOpenedAt(Date.now()); setEvidenceTarget(item); }} type="button">Extend retention</button>;
    return null;
  };
  const draft = draftForm.values;
  const hold = holdForm.values;
  return <>
    <AdminPageHeader filters={filters} eyebrow="Privacy governance" title="Privacy operations" description="Review request history, processing failures, and account-wide legal holds without opening private export contents." actions={queue === "legal-holds" && can("privacy.manage") ? <button className="button button--primary" disabled={mutation.isPending} onClick={() => { setEvidenceTarget(null); if (!showHold && !hold.user_id) void holdForm.setFieldValue("user_id", filters.user_id); setShowHold((value) => !value); }} type="button"><Plus size={16} /> {showHold ? "Close hold form" : "Create hold"}</button> : undefined} />
    <HorizontalSelectionRow as="nav" selection={queue} className="detail-tabs" aria-label="Privacy queues">{queues.map((item) => <button aria-current={item === queue ? "page" : undefined} className={`detail-tab ${item === queue ? "detail-tab--active" : ""}`} disabled={mutation.isPending} key={item} onClick={() => { setShowHold(false); setEvidenceTarget(null); setPending(null); setFailure(""); setFeedback(""); apply({ view: item, search: filters.search, user_id: filters.user_id }); }} type="button"><LockKeyhole size={15} /> {humanize(item)}</button>)}</HorizontalSelectionRow>
    
    {feedback ? <p className="notice" role="status">{feedback}</p> : null}
    {failure && !pending ? <ErrorState variant="inline" message={<>{failure}</>}  className="form-error" /> : null}
    {evidenceTarget && queue === "legal-holds" && can("privacy.manage") ? <section className="panel catalog-create"><h2>Extend released-hold evidence</h2><p className="muted privacy-operation-caption">{evidenceTarget.reference} · User #{evidenceTarget.user_id}. Current deadline: {formatDate(evidenceTarget.evidence_retain_until, true)}. This preserves evidence without reactivating the hold.</p><form noValidate onSubmit={evidenceForm.handleSubmit}><div className="form-grid">
      <label className="field"><span>Retain evidence until <RequiredMark /></span><DateInput type="datetime-local" value={evidenceForm.values.retain_until} onChange={(event) => void evidenceForm.setFieldValue("retain_until", event.target.value)} /></label>
      <label className="field form-grid__wide"><span>Extension reason <RequiredMark /></span><textarea rows={3} maxLength={1000} value={evidenceForm.values.reason} onChange={(event) => void evidenceForm.setFieldValue("reason", event.target.value)} /></label>
    </div><div className="flex flex-wrap gap-2"><button className="button button--primary" disabled={mutation.isPending} type="submit">Save evidence extension</button><button className="button button--secondary" disabled={mutation.isPending} onClick={() => setEvidenceTarget(null)} type="button">Cancel extension</button></div><AdminFormErrors form={evidenceForm} /></form></section> : null}
    {showHold && queue === "legal-holds" ? <section className="panel catalog-create"><h2>Create legal hold</h2><p className="muted privacy-operation-caption">Scope: the entire account and its retained records. Holds remain active until explicitly released.</p><form noValidate onSubmit={holdForm.handleSubmit}><div className="form-grid">
      <label className="field"><span>User ID <RequiredMark /></span><input min={1} type="number" value={hold.user_id} onChange={(event) => void holdForm.setFieldValue("user_id", event.target.value)} /></label>
      <label className="field"><span>Reference <RequiredMark /></span><input maxLength={120} value={hold.reference} onChange={(event) => void holdForm.setFieldValue("reference", event.target.value)} /></label>
      <label className="field"><span>Review date <RequiredMark /></span><DateInput type="datetime-local" value={hold.review_at} onChange={(event) => void holdForm.setFieldValue("review_at", event.target.value)} /></label>
      <label className="field form-grid__wide"><span>Reason <RequiredMark /></span><textarea rows={3} maxLength={1000} value={hold.reason} onChange={(event) => void holdForm.setFieldValue("reason", event.target.value)} /></label>
    </div><button className="button button--primary" disabled={mutation.isPending} type="submit">Create hold</button><AdminFormErrors form={holdForm} /></form></section> : null}
    <form className="filter-bar filter-bar--4" noValidate onSubmit={draftForm.handleSubmit}>
      <label className="filter-bar__search"><span>Search</span><input placeholder={queue === "legal-holds" ? "User email, reference, or reason" : "User email"} value={draft.search} onChange={(event) => void draftForm.setFieldValue("search", event.target.value)} /></label>
      <label><span>User ID</span><input min={1} type="number" placeholder="All users" value={draft.user_id} onChange={(event) => void draftForm.setFieldValue("user_id", event.target.value)} /></label>
      <label><span>Status</span><ResponsiveSelect mobileTitle="Choose privacy status" value={draft.status} onChange={(event) => void draftForm.setFieldValue("status", event.target.value)}><option value="">All statuses</option>{statuses[queue].map((status) => <option key={status} value={status}>{humanize(status)}</option>)}</ResponsiveSelect></label>
      <button className="button button--primary" type="submit"><Search size={16} /> Apply</button>
    </form><AdminFormErrors form={draftForm} />
    {query.isPending ? <LoadingState label="Loading privacy queue…" /> : query.error ? <ErrorState error={query.error} message={query.error.message} onRetry={() => void query.refetch()} /> : <AdminDataTable emptyTitle={`No ${humanize(queue)} found`} emptyMessage="Try another status or filter, or check again after new privacy requests." emptyIcon={({ "deletion-requests": Trash2, exports: Download, "legal-holds": ShieldCheck })[queue]} className="privacy-queue-table" label={humanize(queue)} items={query.data.items} rowKey={(item) => item.id} pagination={query.data.pagination} paginationBusy={query.isPlaceholderData} onPageChange={(page) => apply({ view: queue, ...filters, page })} columns={[
      { key: "user", label: "User", className: "privacy-queue-table__user", render: (item) => <><strong>{item.user ? `${item.user.first_name} ${item.user.last_name}` : `User #${item.user_id}`}</strong><small>{item.user?.email ?? "Account unavailable"}</small><small>User #{item.user_id}</small></> },
      { key: "state", label: "State", className: "privacy-queue-table__state", render: (item) => <><StatusPill value={item.status ?? (item.released_at ? "released" : "active")} />{item.active_legal_hold ? <small className="privacy-operation-warning">Legal hold blocks deletion</small> : null}</> },
      { key: "context", label: "Context", className: "privacy-queue-table__context", render: (item) => queue === "legal-holds" ? <div className="privacy-operation-context"><strong>{item.reference}</strong><p>{item.reason}</p><small>Scope: entire account</small></div> : <div className="privacy-operation-context">{item.failure_class ? <><strong>Processing failure</strong><p>The request could not be completed. Review its status and the available next steps.</p>{queue === "deletion-requests" && item.can_cancel ? <small>Another attempt will be made automatically. Legal requirements still apply.</small> : null}</> : <span>{queue === "exports" ? "Archive contents remain private" : item.can_cancel ? "Cancellation available" : "Request closed"}</span>}</div> },
      { key: "due", label: queue === "legal-holds" ? "Review date" : queue === "exports" ? "Expiry" : "Scheduled execution", className: "privacy-queue-table__due", render: (item) => formatDate(item.execute_after ?? item.expires_at ?? item.review_at, true) },
      { key: "history", label: "History", className: "privacy-queue-table__history", render: (item) => <PrivacyHistoryButton key={`${queue}:${params.toString()}:${item.id}`} item={item} queue={queue} /> },
      { key: "action", label: "Actions", className: "privacy-queue-table__actions", render: (item) => <div className="privacy-queue-actions">{can("users.view") ? <DetailLink to={`/admin/users/${item.user_id}`}>View user</DetailLink> : null}{action(item)}</div> },
    ]} />}
    <ConfirmDialog state={pending?.dialog ?? null} reason={reason} onReasonChange={setReason} busy={mutation.isPending} error={failure} onCancel={() => { if (!inFlight.current) { setPending(null); setFailure(""); } }} onConfirm={() => { if (pending) execute(() => pending.run(reason)); }} />
  </>;
}
