import { HorizontalSelectionRow } from "@/shared/components/HorizontalSelectionRow";
import * as yup from "yup";
import {
  useAdminForm,
  AdminFormErrors,
  filterSchema,
  backendPage,
} from "@/shared/forms/adminForms";
import { DetailLink } from "@/shared/components/RecordLink";
import { sameListPage } from "@/shared/lib/pageTransition";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ChevronDown, Search, MessagesSquare } from "lucide-react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useState } from "react";
import { useAdminSession } from "@/modules/auth/context/sessionContext";
import {
  supportApi,
  supportPriorities,
  supportStatuses,
  supportTopics,
  supportLinkPermissions,
} from "@/modules/support/api/supportApi";
import { SupportAssigneeSelect } from "@/modules/support/components/SupportAssigneeSelect";
import { SupportCaseCreateForm } from "@/modules/support/components/SupportCaseCreateForm";
import { AdminDataTable } from "@/shared/components/AdminDataTable";
import { AdminPageHeader } from "@/shared/components/AdminPageHeader";
import { ErrorState, LoadingState } from "@/shared/components/AsyncState";
import { ResponsiveSelect } from "@/shared/components/ResponsiveSelect";
import { StatusPill } from "@/shared/components/StatusPill";
import { formatDate, humanize } from "@/shared/lib/format";

export function SupportInboxPage() {
  const { user, can } = useAdminSession();
  const navigate = useNavigate();
  const location = useLocation();
  const [creating, setCreating] = useState(false);
  const [params, setParams] = useSearchParams();
  const showCreate = params.get("create") === "1" && can("support.manage");
  const filters = {
    search: params.get("search") ?? "",
    status: params.get("status") ?? "",
    scope: params.get("scope") ?? "",
    priority: params.get("priority") ?? "",
    type: params.get("type") ?? "",
    sla: params.get("sla") ?? "",
    assignee_id: params.get("assignee_id") ?? "",
    assignment: params.get("assignment") ?? "",
    requester_type: params.get("requester_type") ?? "",
    requester_id: params.get("requester_id") ?? "",
    organization_id: params.get("organization_id") ?? "",
    linked_type: params.get("linked_type") ?? "",
    linked_id: params.get("linked_id") ?? "",
    page: backendPage(params.get("page")),
  };
  const apply = (next: typeof filters) =>
    setParams(
      Object.fromEntries(
        Object.entries(next)
          .filter(([, value]) => value !== "")
          .map(([key, value]) => [key, String(value)]),
      ),
    );
  const form = useAdminForm({
    initialValues: filters,
    enableReinitialize: true,
    validationSchema: filterSchema(filters).shape({
      search: yup.string().max(150),
      linked_id: yup.string().max(191),
      linked_type: yup
        .string()
        .oneOf(["", ...Object.keys(supportLinkPermissions)]),
      status: yup.string().oneOf(["", ...supportStatuses]),
      priority: yup.string().oneOf(["", ...supportPriorities]),
      type: yup.string().oneOf(["", ...supportTopics]),
      scope: yup.string().oneOf(["", "active", "terminal"]),
      sla: yup.string().oneOf(["", "healthy", "due_soon", "breached"]),
      assignment: yup.string().oneOf(["", "assigned", "unassigned"]),
      requester_type: yup.string().oneOf(["", "employer", "job_seeker"]),
    }),
    onSubmit: (draft) =>
      apply({ ...draft, search: draft.search.trim(), page: 1 }),
  });
  const draft = form.values;
  const query = useQuery({
    queryKey: ["admin-support", filters],
    placeholderData: sameListPage(["admin-support", filters]),
    queryFn: ({ signal }) => supportApi.list(filters, signal),
  });
  const report = useQuery({
    queryKey: ["admin-support-report"],
    queryFn: ({ signal }) => supportApi.report(signal),
  });
  const data = report.data?.report;
  const field = (name: keyof typeof filters, value: string) =>
    void form.setFieldValue(name, value);
  const timing = (value: number | null | undefined) =>
    value == null ? "—" : `${value.toFixed(1)} h`;
  return (
    <div className="support-page support-inbox">
      <AdminPageHeader
        filters={filters}
        eyebrow="Customer support"
        title="Support inbox"
        description="Open cases are ordered by Urgent, High, Normal, then Low priority. New paid-plan tickets start High; free Starter and personal tickets start Normal. Staff overrides and existing deadlines are preserved."
        actions={
          can("support.manage") ? (
            <button
              className="button button--primary"
              disabled={creating}
              type="button"
              onClick={() => {
                const next = new URLSearchParams(params);
                if (showCreate) next.delete("create");
                else next.set("create", "1");
                setParams(next);
              }}
            >
              {showCreate ? "Close case form" : "Open support case"}
            </button>
          ) : undefined
        }
      />
      {showCreate ? (
        <SupportCaseCreateForm
          requesterId={filters.requester_id}
          organizationId={filters.organization_id}
          topic={filters.type}
          linkedType={params.get("linked_type") ?? undefined}
          linkedId={params.get("linked_id") ?? undefined}
          onBusy={setCreating}
          onCreated={(id) =>
            navigate(`/admin/support/${id}`, {
              state: { returnTo: `${location.pathname}${location.search}` },
            })
          }
        />
      ) : null}
      {report.error ? (
        <ErrorState error={report.error}
          message={report.error.message}
          onRetry={() => void report.refetch()}
        />
      ) : null}
      {data ? (
        <>
          <div className="metric-grid support-metrics">
            {[
              ["Active cases", data.total_open],
              ["SLA breached", data.breached],
              ["Due within 8 hours", data.due_soon],
              ["Unassigned active", data.unassigned],
              ["Average first response", timing(data.avg_first_response_hours)],
              ["Average resolution", timing(data.avg_resolution_hours)],
              ["Recorded reopen rate", `${data.reopen_rate ?? 0}%`],
            ].map(([label, value]) => (
              <article className="metric-card" key={label}>
                <span className="metric-card__icon">
                  <AlertTriangle size={18} />
                </span>
                <div>
                  <p>{label}</p>
                  <strong>{value ?? 0}</strong>
                </div>
              </article>
            ))}
          </div>
          <details className="panel support-breakdown">
            <summary className="support-disclosure">
              <span>
                <strong>Support status and priority breakdown</strong>
                <small>All case states and active priority totals</small>
              </span>
              <ChevronDown aria-hidden="true" size={18} />
            </summary>
            <div className="support-breakdown__body">
              <section aria-labelledby="support-status-heading">
                <h3 id="support-status-heading">Case status</h3>
                <p className="muted">
                  All cases, including resolved and closed.
                </p>
                <div className="support-state-grid">
                  {supportStatuses.map((state) => (
                    <div
                      className="support-state-card"
                      role="group"
                      aria-label={`${humanize(state)} cases`}
                      key={state}
                    >
                      <StatusPill value={state} domain="support" />
                      <strong>{data.by_status[state] ?? 0}</strong>
                    </div>
                  ))}
                </div>
              </section>
              <section aria-labelledby="support-priority-heading">
                <h3 id="support-priority-heading">Active priority</h3>
                <p className="muted">Resolved and closed cases are excluded.</p>
                <div className="support-state-grid">
                  {supportPriorities.map((priority) => (
                    <div
                      className="support-state-card"
                      role="group"
                      aria-label={`${humanize(priority)} active cases`}
                      key={priority}
                    >
                      <StatusPill value={priority} />
                      <strong>{data.by_priority[priority] ?? 0}</strong>
                    </div>
                  ))}
                </div>
              </section>
              <p className="muted support-breakdown__note">
                Average times include only cases with recorded response or
                resolution dates. Reopened cases were previously resolved or
                closed and are now active again.
              </p>
            </div>
          </details>
        </>
      ) : null}
      <HorizontalSelectionRow selection={JSON.stringify([filters.scope, filters.status, filters.priority, filters.sla, filters.assignment, filters.assignee_id])} className="saved-queues">
        <button
          className="button button--secondary button--small"
          aria-pressed={
            filters.scope === "active" &&
            !filters.status &&
            !filters.priority &&
            !filters.sla &&
            !filters.assignment &&
            !filters.assignee_id
          }
          onClick={() =>
            apply({
              ...filters,
              scope: "active",
              status: "",
              priority: "",
              sla: "",
              assignment: "",
              assignee_id: "",
              page: 1,
            })
          }
          type="button"
        >
          Open cases
        </button>
        <button
          className="button button--secondary button--small"
          aria-pressed={
            filters.scope === "active" &&
            filters.priority === "urgent" &&
            !filters.status &&
            !filters.sla
          }
          onClick={() =>
            apply({
              ...filters,
              scope: "active",
              status: "",
              priority: "urgent",
              sla: "",
              page: 1,
            })
          }
          type="button"
        >
          Urgent
        </button>
        <button
          className="button button--secondary button--small"
          aria-pressed={
            filters.sla === "breached" && !filters.status && !filters.priority
          }
          onClick={() =>
            apply({
              ...filters,
              scope: "active",
              status: "",
              priority: "",
              sla: "breached",
              page: 1,
            })
          }
          type="button"
        >
          SLA breached
        </button>
        <button
          className="button button--secondary button--small"
          aria-pressed={
            filters.scope === "active" && filters.assignment === "unassigned"
          }
          onClick={() =>
            apply({
              ...filters,
              scope: "active",
              status: "",
              assignment: "unassigned",
              assignee_id: "",
              page: 1,
            })
          }
          type="button"
        >
          Unassigned
        </button>
        {user ? (
          <button
            className="button button--secondary button--small"
            aria-pressed={filters.assignee_id === String(user.id)}
            onClick={() =>
              apply({
                ...filters,
                scope: "active",
                status: "",
                assignment: "assigned",
                assignee_id: String(user.id),
                page: 1,
              })
            }
            type="button"
          >
            Assigned to me
          </button>
        ) : null}
      </HorizontalSelectionRow>
      <form
        className="filter-bar filter-bar--4"
        noValidate
        onSubmit={form.handleSubmit}
      >
        <label className="filter-bar__search">
          <span>Search</span>
          <input
            placeholder="Subject, case ID, or requester email"
            maxLength={150}
            value={draft.search}
            onChange={(event) => field("search", event.target.value)}
          />
        </label>
        <label>
          <span>Case scope</span>
          <ResponsiveSelect
            mobileTitle="Filter case scope"
            value={draft.scope}
            onChange={(event) => {
              field("scope", event.target.value);
              field("status", "");
            }}
          >
            <option value="">All cases</option>
            <option value="active">Active cases</option>
            <option value="terminal">Resolved / closed</option>
          </ResponsiveSelect>
        </label>
        <label>
          <span>Status</span>
          <ResponsiveSelect
            mobileTitle="Filter support status"
            value={draft.status}
            onChange={(event) => {
              field("status", event.target.value);
              if (event.target.value) field("scope", "");
            }}
          >
            <option value="">All statuses</option>
            {supportStatuses.map((state) => (
              <option key={state} value={state}>
                {humanize(state)}
              </option>
            ))}
          </ResponsiveSelect>
        </label>
        <label>
          <span>Priority</span>
          <ResponsiveSelect
            mobileTitle="Filter priority"
            value={draft.priority}
            onChange={(event) => field("priority", event.target.value)}
          >
            <option value="">All priorities</option>
            {supportPriorities.map((state) => (
              <option key={state} value={state}>
                {humanize(state)}
              </option>
            ))}
          </ResponsiveSelect>
        </label>
        <label>
          <span>Topic</span>
          <ResponsiveSelect
            mobileTitle="Filter support topic"
            value={draft.type}
            onChange={(event) => field("type", event.target.value)}
          >
            <option value="">All topics</option>
            {supportTopics.map((state) => (
              <option key={state} value={state}>
                {humanize(state)}
              </option>
            ))}
          </ResponsiveSelect>
        </label>
        <label>
          <span>SLA</span>
          <ResponsiveSelect
            mobileTitle="Filter SLA"
            value={draft.sla}
            onChange={(event) => field("sla", event.target.value)}
          >
            <option value="">All deadlines</option>
            <option value="healthy">Healthy</option>
            <option value="due_soon">Due soon</option>
            <option value="breached">Breached</option>
          </ResponsiveSelect>
        </label>
        <label>
          <span>Assignment</span>
          <ResponsiveSelect
            mobileTitle="Filter assignment"
            value={draft.assignment}
            onChange={(event) => {
              field("assignment", event.target.value);
              if (event.target.value === "unassigned") field("assignee_id", "");
            }}
          >
            <option value="">Any assignment</option>
            <option value="assigned">Assigned</option>
            <option value="unassigned">Unassigned</option>
          </ResponsiveSelect>
        </label>
        <label>
          <span>Assignee</span>
          <SupportAssigneeSelect
            value={draft.assignee_id}
            disabled={draft.assignment === "unassigned"}
            onChange={(value) => {
              field("assignee_id", value);
              if (value) field("assignment", "assigned");
            }}
          />
        </label>
        <label>
          <span>Requester type</span>
          <ResponsiveSelect
            mobileTitle="Filter requester type"
            value={draft.requester_type}
            onChange={(event) => field("requester_type", event.target.value)}
          >
            <option value="">All requesters</option>
            <option value="job_seeker">Job seeker</option>
            <option value="employer">Employer</option>
          </ResponsiveSelect>
        </label>
        <label>
          <span>Requester ID</span>
          <input
            type="number"
            min={1}
            value={draft.requester_id}
            onChange={(event) => field("requester_id", event.target.value)}
          />
        </label>
        <label>
          <span>Organization ID</span>
          <input
            type="number"
            min={1}
            value={draft.organization_id}
            onChange={(event) => field("organization_id", event.target.value)}
          />
        </label>
        <label>
          <span>Linked type</span>
          <ResponsiveSelect
            mobileTitle="Filter linked type"
            value={draft.linked_type}
            onChange={(event) => {
              field("linked_type", event.target.value);
              field("linked_id", "");
            }}
          >
            <option value="">All linked types</option>
            {Object.keys(supportLinkPermissions).map((type) => (
              <option key={type} value={type}>
                {humanize(type)}
              </option>
            ))}
          </ResponsiveSelect>
        </label>
        <label>
          <span>Linked record ID</span>
          <input
            maxLength={191}
            disabled={!draft.linked_type}
            value={draft.linked_id}
            onChange={(event) => field("linked_id", event.target.value)}
          />
        </label>
        <button
          className="button button--primary"
          disabled={showCreate}
          type="submit"
        >
          <Search size={16} />
          Apply
        </button>
      </form>
      <AdminFormErrors form={form} />
      {query.isPending ? (
        <LoadingState label="Loading support cases…" />
      ) : query.error ? (
        <ErrorState error={query.error}
          message={query.error.message}
          onRetry={() => void query.refetch()}
        />
      ) : (
        <AdminDataTable emptyTitle="No support cases found" emptyMessage="Try a different search, status, or assignee." emptyIcon={MessagesSquare}
          label="Support cases"
          items={query.data.items}
          rowKey={(item) => item.public_id}
          pagination={query.data.pagination} paginationBusy={query.isPlaceholderData}
          onPageChange={(page) => apply({ ...filters, page })}
          columns={[
            {
              key: "case",
              label: "Case",
              render: (item) => (
                <>
                  <strong>{item.subject}</strong>
                  <small>
                    {humanize(item.type)} · {item.public_id}
                  </small>
                </>
              ),
            },
            {
              key: "requester",
              label: "Requester",
              render: (item) => (
                <>
                  <strong>
                    {item.requester
                      ? `${item.requester.first_name} ${item.requester.last_name}`
                      : `#${item.requester_id}`}
                  </strong>
                  <small>{item.requester?.email}</small>
                </>
              ),
            },
            {
              key: "assignee",
              label: "Assignee",
              render: (item) =>
                item.assignee
                  ? `${item.assignee.first_name} ${item.assignee.last_name}`
                  : "Unassigned",
            },
            {
              key: "priority",
              label: "Priority",
              render: (item) => <StatusPill value={item.priority} />,
            },
            {
              key: "status",
              label: "Status",
              render: (item) => (
                <StatusPill value={item.status} domain="support" />
              ),
            },
            {
              key: "sla",
              label: "Resolution due",
              render: (item) => formatDate(item.resolution_due_at, true),
            },
            {
              key: "action",
              label: "Actions",
              render: (item) => (
                <DetailLink to={`/admin/support/${item.public_id}`}>
                  Open
                </DetailLink>
              ),
            },
          ]}
        />
      )}
    </div>
  );
}
