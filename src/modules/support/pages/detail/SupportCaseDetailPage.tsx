import { useState } from "react";
import {
  supportLinkPermissions,
  supportLinkedHref,
  supportPriorities,
  supportStatuses,
  type SupportLinkType,
} from "@/modules/support/services/supportApi";
import { SupportAssigneeSelect } from "@/modules/support/components/assignment/SupportAssigneeSelect";
import { SupportAttachmentsPanel } from "@/modules/support/components/attachments/SupportAttachmentsPanel";
import { SupportPlatformContext } from "@/modules/support/components/context/SupportPlatformContext";
import {
  AdminDetailHero,
  AdminDetailMetrics,
  AdminDetailPanelHeader,
} from "@/shared/components/layout/AdminDetail";
import { AdminPageHeader } from "@/shared/components/layout/AdminPageHeader";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "@/shared/components/feedback/AsyncState";
import { ConfirmDialog } from "@/shared/components/feedback/ConfirmDialog";
import { DateInput } from "@/shared/components/forms/DateInput";
import { HorizontalSelectionRow } from "@/shared/components/navigation/HorizontalSelectionRow";
import { Pagination } from "@/shared/components/data/Pagination";
import { BackLink, DetailLink } from "@/shared/components/navigation/RecordLink";
import { ResponsiveSelect } from "@/shared/components/forms/ResponsiveSelect";
import { StatusPill } from "@/shared/components/records/StatusPill";
import {AdminFormErrors, RequiredMark} from "@/shared/components/forms/AdminFormFields";
import {formatDate} from "@/shared/utils/dates/formatDate";
import {humanize} from "@/shared/utils/text/humanize";
import {
  CalendarDays,
  Clock3,
  History,
  Link2,
  MessageSquare,
  RefreshCw,
  UserRound,
} from "lucide-react";
import { useParams } from "react-router-dom";
import useSupportCaseWorkflow from "../../hooks/useSupportCaseWorkflow";
import { invalidateSupportCaseMutation } from "../../services/queryInvalidation";
import {
  defaultReplyTemplateLanguage,
  isReplyTemplateId,
  isReplyTemplateLanguage,
  replyTemplateText,
  type ReplyTemplateLanguage,
} from "../../utils/templates/replyTemplates";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";


const display = (value: unknown) =>
  value == null
    ? "—"
    : typeof value === "object"
      ? JSON.stringify(value)
      : String(value);

export function SupportCaseDetailPage() {
  const { supportId = "" } = useParams();
  return <SupportCaseContent key={supportId} supportId={supportId} />;
}

function SupportCaseContent({ supportId }: { supportId: string }) {
  useT();
  const [templateLanguage, setTemplateLanguage] = useState<ReplyTemplateLanguage>(defaultReplyTemplateLanguage);
  const {
    query,
    workflow,
    can,
    refreshing,
    messages,
    events,
    attachments,
    historyFailures,
    feedback,
    failure,
    confirmation,
    mutation,
    messagePage,
    setMessagePage,
    messageForm,
    visibility,
    setVisibility,
    setMessage,
    message,
    eventPage,
    setEventPage,
    setAttachmentPage,
    client,
    attachmentPage,
    inFlight,
    setConfirmation,
    setFailure,
    confirmWorkflow,
  } = useSupportCaseWorkflow({ supportId });
  if (query.isPending) return <LoadingState label={tr("support:supportCaseContent.loadingSupportCase")} />;
  if (query.error)
    return (
      <ErrorState
        error={query.error}
        message={query.error.message}
        onRetry={() => void query.refetch()}
      />
    );
  const item = query.data.case;
  const closed = item.status === "closed";
  const values = workflow.values;
  const setWorkflow = (name: keyof typeof values, value: string) =>
    void workflow.setFieldValue(name, value);
  const assigneeValue =
    values.assignee_id === "__unchanged"
      ? String(item.assignee_id ?? "")
      : values.assignee_id;
  const linkedType =
    values.linked_type === "__unchanged"
      ? (item.linked_type ?? "")
      : values.linked_type;
  const linkedId =
    values.linked_type === "__unchanged"
      ? (item.linked_id ?? "")
      : values.linked_id;
  const linkedContext =
    item.linked_context &&
    Object.hasOwn(supportLinkPermissions, item.linked_context.type) &&
    can(supportLinkPermissions[item.linked_context.type as SupportLinkType])
      ? item.linked_context
      : null;
  const linkedHref = linkedContext
    ? supportLinkedHref(linkedContext.type, linkedContext.record)
    : null;
  return (
    <div className="record-detail support-page support-case-page">
      <AdminPageHeader
        eyebrow={tr("support:supportCaseContent.supportCase")}
        title={item.subject}
        description={`${item.public_id} · ${humanize(item.type)}`}
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              className="button button--secondary"
              type="button"
              disabled={refreshing}
              onClick={() =>
                void Promise.all([
                  query.refetch(),
                  messages.refetch(),
                  events.refetch(),
                  attachments.refetch(),
                ])
              }
            >
              <RefreshCw size={16} />{" "}{tr("support:supportCaseContent.refreshCase")}</button>
            <BackLink to="/admin/support">{tr("support:supportCaseContent.backToInbox")}</BackLink>
          </div>
        }
      />

      <AdminDetailHero
        icon={MessageSquare}
        eyebrow={tr("support:supportCaseContent.supportCase")}
        title={item.subject}
        description={humanize(item.type)}
        status={item.status}
        statusDomain="support"
        reference={item.public_id}
        meta={<StatusPill value={item.priority} />}
      />
      {item.plan_support ? (
        <p className="muted text-xs leading-5" role="note">{tr("support:supportCaseContent.currentSupportNewTicketsStartThis", { value: item.plan_support.plan
            ? tr("support:supportCaseContent.plan", { value: humanize(item.plan_support.plan) })
            : tr("support:supportCaseContent.personalAccount"), value2: humanize(item.plan_support.support_level), value3: humanize(item.plan_support.default_priority) })}</p>
      ) : null}
      <AdminDetailMetrics
        items={[
          {
            label: tr("support:supportCaseContent.opened"),
            value: formatDate(item.created_at, true),
            icon: CalendarDays,
          },
          {
            label: tr("support:supportCaseContent.firstResponseDue"),
            value: formatDate(item.first_response_due_at, true),
            icon: Clock3,
          },
          {
            label: tr("support:supportCaseContent.resolutionDue"),
            value: formatDate(item.resolution_due_at, true),
            icon: History,
          },
          {
            label: tr("support:supportCaseContent.assignee"),
            value: item.assignee
              ? `${item.assignee.first_name} ${item.assignee.last_name}`
              : tr("support:supportCaseContent.unassigned"),
            icon: UserRound,
          },
        ]}
      />
      {historyFailures.map((history, index) => (
        <ErrorState
          key={index}
          error={history.error}
          message={history.error?.message}
          onRetry={() => void history.refetch()}
        />
      ))}
      {feedback ? (
        <p className="notice" role="status">
          {feedback}
        </p>
      ) : null}
      {failure && !confirmation ? (
        <ErrorState
          variant="inline"
          message={<>{failure}</>}
          className="form-error"
        />
      ) : null}
      <div className="application-detail-layout">
        <aside className="application-detail-side">
          <SupportPlatformContext
            requesterId={item.requester_id}
            organizationId={item.organization_id}
          />
          <section className="panel">
            <h2>{tr("support:supportCaseContent.requester")}</h2>
            <dl className="detail-list">
              <div>
                <dt>{tr("support:supportCaseContent.name")}</dt>
                <dd>
                  {item.requester
                    ? `${item.requester.first_name} ${item.requester.last_name}`
                    : tr("support:supportCaseContent.user", { requester_id: item.requester_id })}
                </dd>
              </div>
              <div>
                <dt>{tr("support:supportCaseContent.email")}</dt>
                <dd>{item.requester?.email ?? "—"}</dd>
              </div>
              <div>
                <dt>{tr("support:supportCaseContent.organization")}</dt>
                <dd>{item.organization?.name ?? tr("support:supportCaseContent.personalCase")}</dd>
              </div>
            </dl>
            <div className="button-row button-row--wrap">
              {can("users.view") ? (
                <DetailLink to={`/admin/users/${item.requester_id}`}>{tr("support:supportCaseContent.viewRequester")}</DetailLink>
              ) : null}
              {item.organization && can("organizations.view") ? (
                <DetailLink to={`/admin/organizations/${item.organization.id}`}>{tr("support:supportCaseContent.viewOrganization")}</DetailLink>
              ) : null}
            </div>
          </section>
          <section className="panel">
            <h2>{tr("support:supportCaseContent.slaAndLifecycle")}</h2>
            <dl className="detail-list">
              <div>
                <dt>{tr("support:supportCaseContent.firstResponseDue")}</dt>
                <dd
                  className={
                    item.sla?.first_response_breached ? "danger-text" : ""
                  }
                >
                  {formatDate(item.first_response_due_at, true)}
                  {item.sla?.first_response_breached ? tr("support:supportCaseContent.breached") : ""}
                </dd>
              </div>
              <div>
                <dt>{tr("support:supportCaseContent.resolutionDue")}</dt>
                <dd
                  className={item.sla?.resolution_breached ? "danger-text" : ""}
                >
                  {formatDate(item.resolution_due_at, true)}
                  {item.sla?.resolution_breached ? tr("support:supportCaseContent.breached") : ""}
                </dd>
              </div>
              <div>
                <dt>{tr("support:supportCaseContent.firstResponse")}</dt>
                <dd>{formatDate(item.first_responded_at, true)}</dd>
              </div>
              <div>
                <dt>{tr("support:supportCaseContent.resolved")}</dt>
                <dd>{formatDate(item.resolved_at, true)}</dd>
              </div>
              <div>
                <dt>{tr("support:supportCaseContent.closed")}</dt>
                <dd>{formatDate(item.closed_at, true)}</dd>
              </div>
            </dl>
          </section>
          {can("support.manage") ? (
            <section className="panel support-workflow">
              <h2>{tr("support:supportCaseContent.workflow")}</h2>
              <div className="support-workflow__current">
                <div>
                  <span>{tr("support:supportCaseContent.currentStatus")}</span>
                  <StatusPill value={item.status} domain="support" />
                </div>
                <div>
                  <span>{tr("support:supportCaseContent.currentPriority")}</span>
                  <StatusPill value={item.priority} />
                </div>
              </div>
              {values.status && values.status !== item.status ? (
                <p className="support-workflow__preview" role="status">
                  {tr("support:supportCaseDetailPage.selectedStatus")}{" "}
                  <StatusPill value={values.status} domain="support" />{" "}
                  {tr("support:supportCaseDetailPage.saveTheWorkflowToApply")}
                </p>
              ) : null}
              <form
                noValidate
                onSubmit={workflow.handleSubmit}
                className="form-stack"
              >
                <label className="field">
                  <span>{tr("support:supportCaseContent.status")}</span>
                  <ResponsiveSelect
                    mobileTitle={tr("support:supportCaseContent.selectSupportStatus")}
                    disabled={mutation.isPending}
                    value={values.status || item.status}
                    onChange={(event) =>
                      setWorkflow("status", event.target.value)
                    }
                  >
                    {supportStatuses.map((state) => (
                      <option key={state} value={state}>
                        {humanize(state)}
                      </option>
                    ))}
                  </ResponsiveSelect>
                </label>
                <label className="field">
                  <span>{tr("support:supportCaseContent.priority")}</span>
                  <ResponsiveSelect
                    mobileTitle={tr("support:supportCaseContent.selectSupportPriority")}
                    disabled={mutation.isPending}
                    value={values.priority || item.priority}
                    onChange={(event) =>
                      setWorkflow("priority", event.target.value)
                    }
                  >
                    {supportPriorities.map((state) => (
                      <option key={state} value={state}>
                        {humanize(state)}
                      </option>
                    ))}
                  </ResponsiveSelect>
                </label>
                {can("support.assign") ? (
                  <label className="field">
                    <span>{tr("support:supportCaseContent.assignee")}</span>
                    <SupportAssigneeSelect
                      value={assigneeValue}
                      initialLabel={
                        item.assignee &&
                        String(item.assignee.id) === assigneeValue
                          ? `${item.assignee.first_name} ${item.assignee.last_name}`
                          : undefined
                      }
                      emptyLabel={tr("support:supportCaseContent.unassigned")}
                      disabled={mutation.isPending}
                      onChange={(value) => setWorkflow("assignee_id", value)}
                    />
                  </label>
                ) : null}
                <label className="field">
                  <span>{tr("support:supportCaseContent.linkedType")}</span>
                  <ResponsiveSelect
                    mobileTitle={tr("support:supportCaseContent.selectLinkedPlatformRecord")}
                    disabled={mutation.isPending}
                    value={linkedType}
                    onChange={(event) => {
                      setWorkflow("linked_type", event.target.value);
                      setWorkflow(
                        "linked_id",
                        event.target.value === item.linked_type
                          ? (item.linked_id ?? "")
                          : "",
                      );
                    }}
                  >
                    <option value="">{tr("support:supportCaseContent.noLinkedRecord")}</option>
                    {(Object.keys(supportLinkPermissions) as SupportLinkType[])
                      .filter((type) => can(supportLinkPermissions[type]))
                      .map((type) => (
                        <option key={type} value={type}>
                          {humanize(type)}
                        </option>
                      ))}
                  </ResponsiveSelect>
                </label>
                <label className="field">
                  <span>{tr("support:supportCaseContent.linkedRecordId")}</span>
                  <input
                    maxLength={191}
                    disabled={mutation.isPending || !linkedType}
                    value={linkedId}
                    placeholder={
                      ["user", "organization"].includes(linkedType)
                        ? tr("support:supportCaseContent.numericId")
                        : tr("support:supportCaseContent.publicUuid")
                    }
                    onChange={(event) => {
                      if (values.linked_type === "__unchanged")
                        setWorkflow("linked_type", item.linked_type ?? "");
                      setWorkflow("linked_id", event.target.value);
                    }}
                  />
                </label>
                <p className="muted text-xs">{tr("support:supportCaseContent.preservationExtendedUntil", { value: item.retention_blocked
                    ? tr("support:supportCaseContent.investigationAppealBlocksCleanup")
                    : tr("support:supportCaseContent.standardPolicy"), value2: formatDate(item.retention_until, true) })}</p>
                <label className="field">
                  <span>{tr("support:supportCaseContent.investigationAppealPreservation")}</span>
                  <ResponsiveSelect
                    mobileTitle={tr("support:supportCaseContent.preserveCaseEvidence")}
                    value={
                      values.retention_blocked === "__unchanged"
                        ? item.retention_blocked
                          ? "yes"
                          : "no"
                        : values.retention_blocked
                    }
                    onChange={(event) =>
                      setWorkflow("retention_blocked", event.target.value)
                    }
                    disabled={mutation.isPending}
                  >
                    <option value="no">{tr("support:supportCaseContent.standardRetentionChecks")}</option>
                    <option value="yes">{tr("support:supportCaseContent.preserveForInvestigationAppeal")}</option>
                  </ResponsiveSelect>
                </label>
                <label className="field">
                  <span>{tr("support:supportCaseContent.extendPreservationUntilLocalTime")}</span>
                  <DateInput
                    type="datetime-local"
                    aria-label={tr("support:supportCaseContent.extendPreservationUntilLocalTime")}
                    disabled={mutation.isPending}
                    value={values.retention_until}
                    onChange={(event) =>
                      setWorkflow("retention_until", event.target.value)
                    }
                  />
                  <small>{tr("support:supportCaseContent.onlyALaterFutureDeadlineIs")}</small>
                </label>
                <label className="field">
                  <span>{tr("support:supportCaseContent.changeReason")}{" "}<RequiredMark />
                  </span>
                  <textarea
                    rows={3}
                    maxLength={1000}
                    disabled={mutation.isPending}
                    value={values.reason}
                    onChange={(event) =>
                      setWorkflow("reason", event.target.value)
                    }
                  />
                </label>
                <button
                  className="button button--primary"
                  disabled={mutation.isPending}
                  type="submit"
                >
                  {mutation.isPending ? tr("support:supportCaseContent.saving") : tr("support:supportCaseContent.saveWorkflow")}
                </button>
                <AdminFormErrors form={workflow} />
              </form>
            </section>
          ) : null}
          <section className="panel">
            <AdminDetailPanelHeader
              icon={UserRound}
              eyebrow={tr("support:supportCaseContent.relatedRecord")}
              title={tr("support:supportCaseContent.linkedContext")}
            />
            {linkedContext ? (
              <>
                <StatusPill value={linkedContext.type} />
                <dl className="detail-list">
                  {Object.entries(linkedContext.record).map(([key, value]) => (
                    <div key={key}>
                      <dt>{humanize(key)}</dt>
                      <dd>
                        {key.endsWith("_at") && typeof value === "string"
                          ? formatDate(value, true)
                          : display(value)}
                      </dd>
                    </div>
                  ))}
                </dl>
                {linkedHref ? (
                  <DetailLink to={linkedHref}>{tr("support:supportCaseContent.viewLinkedRecord")}</DetailLink>
                ) : null}
              </>
            ) : item.linked_type ? (
              <p className="muted">{tr("support:supportCaseContent.linkedRecordUnavailableOrAccessRestricted")}</p>
            ) : (
              <EmptyState
                icon={Link2}
                size="compact"
                message={tr("support:supportCaseContent.noLinkedPlatformRecord")}
              />
            )}
          </section>
        </aside>
        <div className="application-detail-main">
          <section className="panel">
            <div className="panel__header">
              <div>
                <h2>{tr("support:supportCaseContent.conversation")}</h2>
                <p>{tr("support:supportCaseContent.internalNotesAreSeparateFromThe")}</p>
              </div>
              <MessageSquare />
            </div>
            <div className="conversation">
              {(messages.data?.items ?? item.messages)?.map((entry) => (
                <article
                  className={`message ${entry.visibility === "internal" ? "message--internal" : ""}`}
                  key={entry.public_id}
                >
                  <header>
                    <strong>
                      {entry.sender
                        ? `${entry.sender.first_name} ${entry.sender.last_name}`
                        : tr("support:supportCaseContent.system")}
                    </strong>
                    <StatusPill value={entry.visibility} />
                  </header>
                  <p>{entry.body}</p>
                  <small>{formatDate(entry.created_at, true)}</small>
                </article>
              ))}
            </div>
            <Pagination
              value={messages.data?.pagination ?? item.messages_pagination}
              currentPage={messagePage}
              busy={messages.busy}
              onChange={setMessagePage}
            />
            {can("support.manage") ? (
              <form
                noValidate
                onSubmit={messageForm.handleSubmit}
                className="message-composer"
              >
                <HorizontalSelectionRow
                  selection={visibility}
                  className="detail-tabs"
                >
                  <button
                    className={`detail-tab ${visibility === "customer" ? "detail-tab--active" : ""}`}
                    aria-pressed={visibility === "customer"}
                    disabled={mutation.isPending}
                    onClick={() => setVisibility("customer")}
                    type="button"
                  >{tr("support:supportCaseContent.publicReply")}</button>
                  <button
                    className={`detail-tab ${visibility === "internal" ? "detail-tab--active" : ""}`}
                    aria-pressed={visibility === "internal"}
                    disabled={mutation.isPending}
                    onClick={() => setVisibility("internal")}
                    type="button"
                  >{tr("support:supportCaseContent.internalNote")}</button>
                </HorizontalSelectionRow>
                {visibility === "customer" ? (
                  <label className="field">
                    <span>{tr("support:supportCaseContent.replyTemplate")}</span>
                    <ResponsiveSelect
                      aria-label={tr("support:supportCaseContent.replyTemplate")}
                      mobileTitle={tr("support:supportCaseContent.chooseReplyTemplate")}
                      value=""
                      disabled={mutation.isPending || closed}
                      onChange={(event) => {
                        const id = event.target.value;
                        if (isReplyTemplateId(id))
                          void replyTemplateText(id, templateLanguage)
                            .then(setMessage)
                            .catch(() => undefined);
                      }}
                    >
                      <option value="">{tr("support:supportCaseContent.chooseATemplate")}</option>
                      <option value="acknowledge">{tr("support:supportCaseContent.acknowledgeRequest")}</option>
                      <option value="details">{tr("support:supportCaseContent.requestSafeDetails")}</option>
                      <option value="update">{tr("support:supportCaseContent.investigationUpdate")}</option>
                    </ResponsiveSelect>
                  </label>
                ) : null}
                {visibility === "customer" ? (
                  <label className="field">
                    <span>{tr("support:supportCaseContent.templateLanguage")}</span>
                    <ResponsiveSelect
                      aria-label={tr("support:supportCaseContent.templateLanguage")}
                      mobileTitle={tr("support:supportCaseContent.templateLanguage")}
                      value={templateLanguage}
                      disabled={mutation.isPending || closed}
                      onChange={(event) => {
                        if (isReplyTemplateLanguage(event.target.value))
                          setTemplateLanguage(event.target.value);
                      }}
                    >
                      <option value="en">{tr("support:supportCaseContent.templateLanguageEnglish")}</option>
                      <option value="ar">{tr("support:supportCaseContent.templateLanguageArabic")}</option>
                      <option value="both">{tr("support:supportCaseContent.templateLanguageBoth")}</option>
                    </ResponsiveSelect>
                  </label>
                ) : null}
                {closed && visibility === "customer" ? (
                  <p className="muted">{tr("support:supportCaseContent.reopenTheCaseBeforeSendingA")}</p>
                ) : null}
                <textarea
                  aria-label={
                    visibility === "internal"
                      ? tr("support:supportCaseContent.internalNoteMessage")
                      : tr("support:supportCaseContent.publicReplyMessage")
                  }
                  aria-required="true"
                  maxLength={10000}
                  rows={5}
                  disabled={
                    mutation.isPending || (closed && visibility === "customer")
                  }
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                />
                <button
                  className="button button--primary"
                  disabled={
                    mutation.isPending || (closed && visibility === "customer")
                  }
                  type="submit"
                >
                  {visibility === "internal"
                    ? tr("support:supportCaseContent.addInternalNote")
                    : tr("support:supportCaseContent.sendReply")}
                </button>
                <AdminFormErrors form={messageForm} />
              </form>
            ) : null}
          </section>
          <section className="panel">
            <AdminDetailPanelHeader
              icon={History}
              eyebrow={tr("support:supportCaseContent.auditTrail")}
              title={tr("support:supportCaseContent.caseEvents")}
            />
            <div className="timeline">
              {(events.data?.items ?? item.events)?.map((event) => (
                <div className="timeline__item" key={event.id}>
                  <span />
                  <div>
                    <strong>{humanize(event.type)}</strong>
                    <p>{event.reason ?? tr("support:supportCaseContent.systemEvent")}</p>
                    <small>
                      {event.actor
                        ? `${event.actor.first_name} ${event.actor.last_name} · `
                        : ""}
                      {formatDate(event.created_at, true)}
                    </small>
                    {event.old_values || event.new_values ? (
                      <details className="support-event-change">
                        <summary>{tr("support:supportCaseContent.viewChange")}</summary>
                        <pre>
                          {JSON.stringify(
                            {
                              before: event.old_values,
                              after: event.new_values,
                            },
                            null,
                            2,
                          )}
                        </pre>
                      </details>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
            <Pagination
              value={events.data?.pagination ?? item.events_pagination}
              currentPage={eventPage}
              busy={events.busy}
              onChange={setEventPage}
            />
          </section>
          <section className="panel">
            <h2>{tr("support:supportCaseContent.attachments")}</h2>
            <SupportAttachmentsPanel
              caseId={supportId}
              attachments={attachments.data?.items ?? item.attachments ?? []}
              canUpload={can("support.manage")}
              closed={closed}
              onUploaded={async () => {
                setAttachmentPage(1);
                setEventPage(1);
                await invalidateSupportCaseMutation(client, supportId, [
                  "attachments",
                  "events",
                ]);
              }}
            />
            <Pagination
              value={
                attachments.data?.pagination ?? item.attachments_pagination
              }
              currentPage={attachmentPage}
              busy={attachments.busy}
              onChange={setAttachmentPage}
            />
          </section>
        </div>
      </div>
      <ConfirmDialog
        state={
          confirmation
            ? {
                title:
                  confirmation.status === "closed"
                    ? tr("support:supportCaseDetailPage.closeTitle")
                    : tr("support:supportCaseDetailPage.resolveTitle"),
                message:
                  tr("support:supportCaseContent.theRequesterWillBeNotifiedThe"),
                confirmLabel:
                  confirmation.status === "closed"
                    ? tr("support:supportCaseDetailPage.confirmClosure")
                    : tr("support:supportCaseDetailPage.markResolved"),
              }
            : null
        }
        busy={mutation.isPending}
        reason=""
        onReasonChange={() => undefined}
        error={failure}
        onCancel={() => {
          if (!inFlight.current) {
            setConfirmation(null);
            setFailure("");
          }
        }}
        onConfirm={confirmWorkflow}
      />
    </div>
  );
}
