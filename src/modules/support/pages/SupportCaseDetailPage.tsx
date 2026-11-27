import { DateInput } from "@/shared/components/DateInput";
import { HorizontalSelectionRow } from "@/shared/components/HorizontalSelectionRow";
import * as yup from "yup";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Link2,
  CalendarDays,
  Clock3,
  History,
  MessageSquare,
  UserRound,
} from "lucide-react";
import { useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { useAdminSession } from "@/modules/auth/context/sessionContext";
import {
  supportApi,
  supportLinkPermissions,
  supportLinkedHref,
  supportPriorities,
  supportStatuses,
  type SupportUpdate,
  type SupportLinkType,
  type SupportHistorySection,
} from "@/modules/support/api/supportApi";
import { SupportAssigneeSelect } from "@/modules/support/components/SupportAssigneeSelect";
import { SupportAttachmentsPanel } from "@/modules/support/components/SupportAttachmentsPanel";
import { SupportPlatformContext } from "@/modules/support/components/SupportPlatformContext";
import { AdminPageHeader } from "@/shared/components/AdminPageHeader";
import {
  AdminDetailHero,
  AdminDetailMetrics,
  AdminDetailPanelHeader,
} from "@/shared/components/AdminDetail";
import { BackLink, DetailLink } from "@/shared/components/RecordLink";
import { ConfirmDialog } from "@/shared/components/ConfirmDialog";
import { EmptyState, ErrorState, LoadingState } from "@/shared/components/AsyncState";
import { ResponsiveSelect } from "@/shared/components/ResponsiveSelect";
import { StatusPill } from "@/shared/components/StatusPill";
import { Pagination } from "@/shared/components/Pagination";
import {
  useAdminForm,
  AdminFormErrors,
  RequiredMark,
  requiredText,
} from "@/shared/forms/adminForms";
import { formatDate, humanize } from "@/shared/lib/format";

const replyTemplates = {
  acknowledge:
    "Thank you for contacting support. We have received your request and are reviewing the details.",
  details:
    "Please share the steps that led to the issue and the time it occurred. Do not send passwords, verification codes, or payment card details.",
  update:
    "We are still investigating your request and will update this case when we have more information.",
};
type MutationKind = "workflow" | "message";
const display = (value: unknown) =>
  value == null
    ? "—"
    : typeof value === "object"
      ? JSON.stringify(value)
      : String(value);

function useHistory<Section extends SupportHistorySection>(
  id: string,
  section: Section,
  page: number,
  setPage: (value: number) => void,
) {
  const query = useQuery({
    queryKey: ["admin-support-history", id, section, page],
    queryFn: ({ signal }) => supportApi.history(id, section, page, signal),
    enabled: Boolean(id) && page > 1,
    placeholderData: (data, previous) => previous?.queryKey[1] === id && previous.queryKey[2] === section ? data : undefined,
    refetchInterval: (current) =>
      section === "attachments" && current.state.data?.items.some((entry) => "status" in entry && entry.status === "pending")
        ? 5000 : false,
    refetchIntervalInBackground: false,
  });
  const lastPage = query.data?.pagination?.last_page;
  if (lastPage && !query.isPlaceholderData && page > lastPage) setPage(lastPage);
  return {
    data: page > 1 ? query.data : undefined,
    error: page > 1 ? query.error : null,
    refetch: query.refetch,
    busy: page > 1 && query.isFetching && (!query.data || query.isPlaceholderData),
  };
}

export function SupportCaseDetailPage() {
  const { supportId = "" } = useParams();
  return <SupportCaseContent key={supportId} supportId={supportId} />;
}

function SupportCaseContent({ supportId }: { supportId: string }) {
  const { can } = useAdminSession();
  const client = useQueryClient();
  const [feedback, setFeedback] = useState("");
  const [failure, setFailure] = useState("");
  const [messagePage, setMessagePage] = useState(1);
  const [eventPage, setEventPage] = useState(1);
  const [attachmentPage, setAttachmentPage] = useState(1);
  const [confirmation, setConfirmation] = useState<SupportUpdate | null>(null);
  const inFlight = useRef(false);
  const drafts = useRef({ customer: "", internal: "" });
  const refresh = async (sections: readonly SupportHistorySection[]) => {
    await Promise.all(
      [
        "admin-support-case",
        "admin-support",
        "admin-support-report",
        "dashboard",
        "admin-user",
        "admin-organization",
        "admin-user-support",
        "admin-organization-support",
      ].map((key) =>
        client.invalidateQueries({
          queryKey: key === "admin-support-case" ? [key, supportId] : [key],
        }),
      ).concat(sections.map((section) =>
        client.invalidateQueries({ queryKey: ["admin-support-history", supportId, section] }),
      )),
    );
  };
  const execute = (kind: MutationKind, run: () => Promise<unknown>) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setFailure("");
    setFeedback("");
    mutation.mutate(
      { kind, run },
      {
        onSettled: () => {
          inFlight.current = false;
        },
      },
    );
  };
  const workflow = useAdminForm({
    initialValues: {
      status: "",
      priority: "",
      assignee_id: "__unchanged",
      linked_type: "__unchanged",
      linked_id: "",
      retention_blocked: "__unchanged",
      retention_until: "",
      reason: "",
    },
    validationSchema: yup
      .object({
        status: yup.string().oneOf(["", ...supportStatuses]),
        priority: yup.string().oneOf(["", ...supportPriorities]),
        assignee_id: yup
          .string()
          .matches(
            /^(__unchanged|[1-9]\d*)?$/,
            "Choose a valid support assignee.",
          ),
        linked_type: yup
          .string()
          .oneOf(["__unchanged", "", ...Object.keys(supportLinkPermissions)]),
        linked_id: yup.string().max(191),
        retention_blocked: yup.string().oneOf(["__unchanged", "yes", "no"]),
        retention_until: yup
          .string()
          .test(
            "valid-retention-date",
            "Choose a valid future date.",
            (value) => !value || Number.isFinite(Date.parse(value)),
          ),
        reason: requiredText("Change reason", 1000),
      })
      .test(
        "link-pair",
        "Choose a linked type and ID together.",
        function (values) {
          if (values.linked_type === "__unchanged") return true;
          return (
            (values.linked_type
              ? Boolean(values.linked_id?.trim())
              : !values.linked_id?.trim()) ||
            this.createError({
              path: "linked_id",
              message: "Choose a linked type and ID together.",
            })
          );
        },
      ),
    onSubmit: (values) => {
      const status = supportStatuses.find((state) => state === values.status);
      const priority = supportPriorities.find(
        (state) => state === values.priority,
      );
      const payload: SupportUpdate = {
        reason: values.reason.trim(),
        ...(status ? { status } : {}),
        ...(values.retention_blocked !== "__unchanged"
          ? { retention_blocked: values.retention_blocked === "yes" }
          : {}),
        ...(values.retention_until
          ? { retention_until: new Date(values.retention_until).toISOString() }
          : {}),
        ...(priority ? { priority } : {}),
        ...(can("support.assign") && values.assignee_id !== "__unchanged"
          ? {
              assignee_id: values.assignee_id
                ? Number(values.assignee_id)
                : null,
            }
          : {}),
        ...(values.linked_type !== "__unchanged"
          ? {
              linked_type: values.linked_type
                ? (values.linked_type as SupportLinkType)
                : null,
              linked_id: values.linked_type ? values.linked_id.trim() : null,
            }
          : {}),
      };
      if (
        status &&
        status !== query.data?.case.status &&
        ["resolved", "closed"].includes(status)
      ) {
        setFailure("");
        setConfirmation(payload);
      } else execute("workflow", () => supportApi.update(supportId, payload));
    },
  });
  const messageForm = useAdminForm({
    initialValues: {
      message: "",
      visibility: "customer" as "customer" | "internal",
    },
    validationSchema: yup.object({
      message: requiredText("Message", 10000),
      visibility: yup.string().oneOf(["customer", "internal"]).required(),
    }),
    onSubmit: (values) =>
      execute("message", () =>
        supportApi.message(supportId, values.message.trim(), values.visibility),
      ),
  });
  const { message, visibility } = messageForm.values;
  const setMessage = (value: string) => {
    drafts.current[visibility] = value;
    void messageForm.setFieldValue("message", value);
  };
  const setVisibility = (value: "customer" | "internal") => {
    if (inFlight.current) return;
    void messageForm.setValues({
      message: drafts.current[value],
      visibility: value,
    });
    setFailure("");
  };
  const query = useQuery({
    queryKey: [
      "admin-support-case",
      supportId,
    ],
    queryFn: ({ signal }) =>
      supportApi.detail(
        supportId,
        {
          message_page: 1,
          event_page: 1,
          attachment_page: 1,
        },
        signal,
      ),
    enabled: Boolean(supportId),
    refetchInterval: (query) =>
      attachmentPage === 1 && query.state.data?.case.attachments?.some(
        (file) => file.status === "pending",
      )
        ? 5000
        : 30_000,
    refetchIntervalInBackground: false,
  });
  const messages = useHistory(supportId, "messages", messagePage, setMessagePage);
  const events = useHistory(supportId, "events", eventPage, setEventPage);
  const attachments = useHistory(supportId, "attachments", attachmentPage, setAttachmentPage);
  const historyFailures = [messages, events, attachments].filter((history) => history.error);
  const mutation = useMutation({
    mutationFn: ({
      run,
    }: {
      kind: MutationKind;
      run: () => Promise<unknown>;
    }) => run(),
    onSuccess: async (_, { kind }) => {
      setFailure("");
      setFeedback(
        kind === "message"
          ? "Support message saved and audited."
          : "Support workflow updated and audited.",
      );
      if (kind === "message") {
        drafts.current[visibility] = "";
        void messageForm.setFieldValue("message", "");
        setMessagePage(1);
      } else {
        setConfirmation(null);
        workflow.resetForm();
      }
      setEventPage(1);
      await refresh(kind === "message" ? ["messages", "events"] : ["events"]);
    },
    onError: (error: Error) => {
      setFeedback("");
      setFailure(error.message);
    },
  });
  if (query.isPending) return <LoadingState label="Loading support case…" />;
  if (query.error)
    return (
      <ErrorState error={query.error}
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
        eyebrow="Support case"
        title={item.subject}
        description={`${item.public_id} · ${humanize(item.type)}`}
        actions={<BackLink to="/admin/support">Back to inbox</BackLink>}
      />
      
      <AdminDetailHero
        icon={MessageSquare}
        eyebrow="Support case"
        title={item.subject}
        description={humanize(item.type)}
        status={item.status}
        statusDomain="support"
        reference={item.public_id}
        meta={<StatusPill value={item.priority} />}
      />
      {item.plan_support ? (
        <p className="muted text-xs leading-5" role="note">
          Current{" "}
          {item.plan_support.plan
            ? `${humanize(item.plan_support.plan)} plan`
            : "personal account"}
          : {humanize(item.plan_support.support_level)} support; new tickets
          start {humanize(item.plan_support.default_priority)}. This ticket
          keeps its stored priority, staff overrides and SLA escalations. Plan
          changes do not rewrite ticket history or response deadlines.
        </p>
      ) : null}
      <AdminDetailMetrics
        items={[
          {
            label: "Opened",
            value: formatDate(item.created_at, true),
            icon: CalendarDays,
          },
          {
            label: "First response due",
            value: formatDate(item.first_response_due_at, true),
            icon: Clock3,
          },
          {
            label: "Resolution due",
            value: formatDate(item.resolution_due_at, true),
            icon: History,
          },
          {
            label: "Assignee",
            value: item.assignee
              ? `${item.assignee.first_name} ${item.assignee.last_name}`
              : "Unassigned",
            icon: UserRound,
          },
        ]}
      />
      {historyFailures.map((history, index) => (
        <ErrorState key={index} error={history.error} message={history.error?.message} onRetry={() => void history.refetch()} />
      ))}
      {feedback ? (
        <p className="notice" role="status">
          {feedback}
        </p>
      ) : null}
      {failure && !confirmation ? (
        <ErrorState variant="inline" message={<>
          {failure}
        </>}  className="form-error" />
      ) : null}
      <div className="application-detail-layout">
        <aside className="application-detail-side">
          <SupportPlatformContext
            requesterId={item.requester_id}
            organizationId={item.organization_id}
          />
          <section className="panel">
            <h2>Requester</h2>
            <dl className="detail-list">
              <div>
                <dt>Name</dt>
                <dd>
                  {item.requester
                    ? `${item.requester.first_name} ${item.requester.last_name}`
                    : `User #${item.requester_id}`}
                </dd>
              </div>
              <div>
                <dt>Email</dt>
                <dd>{item.requester?.email ?? "—"}</dd>
              </div>
              <div>
                <dt>Organization</dt>
                <dd>{item.organization?.name ?? "Personal case"}</dd>
              </div>
            </dl>
            <div className="button-row button-row--wrap">
              {can("users.view") ? (
                <DetailLink to={`/admin/users/${item.requester_id}`}>
                  View requester
                </DetailLink>
              ) : null}
              {item.organization && can("organizations.view") ? (
                <DetailLink to={`/admin/organizations/${item.organization.id}`}>
                  View organization
                </DetailLink>
              ) : null}
            </div>
          </section>
          <section className="panel">
            <h2>SLA and lifecycle</h2>
            <dl className="detail-list">
              <div>
                <dt>First response due</dt>
                <dd
                  className={
                    item.sla?.first_response_breached ? "danger-text" : ""
                  }
                >
                  {formatDate(item.first_response_due_at, true)}
                  {item.sla?.first_response_breached ? " · Breached" : ""}
                </dd>
              </div>
              <div>
                <dt>Resolution due</dt>
                <dd
                  className={item.sla?.resolution_breached ? "danger-text" : ""}
                >
                  {formatDate(item.resolution_due_at, true)}
                  {item.sla?.resolution_breached ? " · Breached" : ""}
                </dd>
              </div>
              <div>
                <dt>First response</dt>
                <dd>{formatDate(item.first_responded_at, true)}</dd>
              </div>
              <div>
                <dt>Resolved</dt>
                <dd>{formatDate(item.resolved_at, true)}</dd>
              </div>
              <div>
                <dt>Closed</dt>
                <dd>{formatDate(item.closed_at, true)}</dd>
              </div>
            </dl>
          </section>
          {can("support.manage") ? (
            <section className="panel support-workflow">
              <h2>Workflow</h2>
              <div className="support-workflow__current">
                <div>
                  <span>Current status</span>
                  <StatusPill value={item.status} domain="support" />
                </div>
                <div>
                  <span>Current priority</span>
                  <StatusPill value={item.priority} />
                </div>
              </div>
              {values.status && values.status !== item.status ? (
                <p className="support-workflow__preview" role="status">
                  Selected status{" "}
                  <StatusPill value={values.status} domain="support" /> — save
                  the workflow to apply.
                </p>
              ) : null}
              <form
                noValidate
                onSubmit={workflow.handleSubmit}
                className="form-stack"
              >
                <label className="field">
                  <span>Status</span>
                  <ResponsiveSelect
                    mobileTitle="Select support status"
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
                  <span>Priority</span>
                  <ResponsiveSelect
                    mobileTitle="Select support priority"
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
                    <span>Assignee</span>
                    <SupportAssigneeSelect
                      value={assigneeValue}
                      initialLabel={
                        item.assignee &&
                        String(item.assignee.id) === assigneeValue
                          ? `${item.assignee.first_name} ${item.assignee.last_name}`
                          : undefined
                      }
                      emptyLabel="Unassigned"
                      disabled={mutation.isPending}
                      onChange={(value) => setWorkflow("assignee_id", value)}
                    />
                  </label>
                ) : null}
                <label className="field">
                  <span>Linked type</span>
                  <ResponsiveSelect
                    mobileTitle="Select linked platform record"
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
                    <option value="">No linked record</option>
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
                  <span>Linked record ID</span>
                  <input
                    maxLength={191}
                    disabled={mutation.isPending || !linkedType}
                    value={linkedId}
                    placeholder={
                      ["user", "organization"].includes(linkedType)
                        ? "Numeric ID"
                        : "Public UUID"
                    }
                    onChange={(event) => {
                      if (values.linked_type === "__unchanged")
                        setWorkflow("linked_type", item.linked_type ?? "");
                      setWorkflow("linked_id", event.target.value);
                    }}
                  />
                </label>
                <p className="muted text-xs">
                  Preservation:{" "}
                  {item.retention_blocked
                    ? "Investigation / appeal blocks cleanup"
                    : "Standard policy"}
                  . Extended until: {formatDate(item.retention_until, true)}.
                </p>
                <label className="field">
                  <span>Investigation / appeal preservation</span>
                  <ResponsiveSelect
                    mobileTitle="Preserve case evidence"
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
                    <option value="no">Standard retention checks</option>
                    <option value="yes">
                      Preserve for investigation / appeal
                    </option>
                  </ResponsiveSelect>
                </label>
                <label className="field">
                  <span>Extend preservation until (local time)</span>
                  <DateInput
                    type="datetime-local"
                    disabled={mutation.isPending}
                    value={values.retention_until}
                    onChange={(event) =>
                      setWorkflow("retention_until", event.target.value)
                    }
                  />
                  <small>
                    Only a later future deadline is accepted; leave blank to
                    keep the existing extension.
                  </small>
                </label>
                <label className="field">
                  <span>
                    Change reason <RequiredMark />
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
                  {mutation.isPending ? "Saving…" : "Save workflow"}
                </button>
                <AdminFormErrors form={workflow} />
              </form>
            </section>
          ) : null}
          <section className="panel">
            <AdminDetailPanelHeader
              icon={UserRound}
              eyebrow="Related record"
              title="Linked context"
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
                  <DetailLink to={linkedHref}>View linked record</DetailLink>
                ) : null}
              </>
            ) : (
              item.linked_type ? <p className="muted">Linked record unavailable or access restricted.</p> : <EmptyState icon={Link2} size="compact" message="No linked platform record." />
            )}
          </section>
        </aside>
        <div className="application-detail-main">
          <section className="panel">
            <div className="panel__header">
              <div>
                <h2>Conversation</h2>
                <p>
                  Internal notes are separate from the customer conversation.
                </p>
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
                        : "System"}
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
                <HorizontalSelectionRow selection={visibility} className="detail-tabs">
                  <button
                    className={`detail-tab ${visibility === "customer" ? "detail-tab--active" : ""}`}
                    aria-pressed={visibility === "customer"}
                    disabled={mutation.isPending}
                    onClick={() => setVisibility("customer")}
                    type="button"
                  >
                    Public reply
                  </button>
                  <button
                    className={`detail-tab ${visibility === "internal" ? "detail-tab--active" : ""}`}
                    aria-pressed={visibility === "internal"}
                    disabled={mutation.isPending}
                    onClick={() => setVisibility("internal")}
                    type="button"
                  >
                    Internal note
                  </button>
                </HorizontalSelectionRow>
                {visibility === "customer" ? (
                  <label className="field">
                    <span>Reply template</span>
                    <ResponsiveSelect
                      aria-label="Reply template"
                      mobileTitle="Choose reply template"
                      value=""
                      disabled={mutation.isPending || closed}
                      onChange={(event) => {
                        const template =
                          replyTemplates[
                            event.target.value as keyof typeof replyTemplates
                          ];
                        if (template) setMessage(template);
                      }}
                    >
                      <option value="">Choose a template</option>
                      <option value="acknowledge">Acknowledge request</option>
                      <option value="details">Request safe details</option>
                      <option value="update">Investigation update</option>
                    </ResponsiveSelect>
                  </label>
                ) : null}
                {closed && visibility === "customer" ? (
                  <p className="muted">
                    Reopen the case before sending a public reply.
                  </p>
                ) : null}
                <textarea
                  aria-label={
                    visibility === "internal"
                      ? "Internal note message"
                      : "Public reply message"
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
                    ? "Add internal note"
                    : "Send reply"}
                </button>
                <AdminFormErrors form={messageForm} />
              </form>
            ) : null}
          </section>
          <section className="panel">
            <AdminDetailPanelHeader
              icon={History}
              eyebrow="Audit trail"
              title="Case events"
            />
            <div className="timeline">
              {(events.data?.items ?? item.events)?.map((event) => (
                <div className="timeline__item" key={event.id}>
                  <span />
                  <div>
                    <strong>{humanize(event.type)}</strong>
                    <p>{event.reason ?? "System event"}</p>
                    <small>
                      {event.actor
                        ? `${event.actor.first_name} ${event.actor.last_name} · `
                        : ""}
                      {formatDate(event.created_at, true)}
                    </small>
                    {event.old_values || event.new_values ? (
                      <details className="support-event-change">
                        <summary>View change</summary>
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
            <h2>Attachments</h2>
            <SupportAttachmentsPanel
              caseId={supportId}
              attachments={attachments.data?.items ?? item.attachments ?? []}
              canUpload={can("support.manage")}
              closed={closed}
              onUploaded={async () => {
                setAttachmentPage(1);
                setEventPage(1);
                await refresh(["attachments", "events"]);
              }}
            />
            <Pagination
              value={attachments.data?.pagination ?? item.attachments_pagination}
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
                    ? "Close this support case?"
                    : "Resolve this support case?",
                message:
                  "The requester will be notified. The change and your recorded reason are retained in the case audit trail.",
                confirmLabel:
                  confirmation.status === "closed"
                    ? "Confirm closure"
                    : "Mark resolved",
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
        onConfirm={() => {
          if (confirmation)
            execute("workflow", () =>
              supportApi.update(supportId, confirmation),
            );
        }}
      />
    </div>
  );
}
