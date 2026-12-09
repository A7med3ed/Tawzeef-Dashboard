import { SupportAssigneeSelect } from "@/modules/support/components/assignment/SupportAssigneeSelect";
import { SupportCaseCreateForm } from "@/modules/support/components/editor/SupportCaseCreateForm";
import {
  supportLinkPermissions,
  supportPriorities,
  supportStatuses,
  supportTopics,
} from "@/modules/support/services/supportApi";
import { AdminDataTable } from "@/shared/components/data/AdminDataTable";
import { AdminPageHeader } from "@/shared/components/layout/AdminPageHeader";
import { ErrorState, LoadingState } from "@/shared/components/feedback/AsyncState";
import { HorizontalSelectionRow } from "@/shared/components/navigation/HorizontalSelectionRow";
import { DetailLink } from "@/shared/components/navigation/RecordLink";
import { ResponsiveSelect } from "@/shared/components/forms/ResponsiveSelect";
import { StatusPill } from "@/shared/components/records/StatusPill";
import {AdminFormErrors} from "@/shared/components/forms/AdminFormFields";
import {formatDate} from "@/shared/utils/dates/formatDate";
import {humanize} from "@/shared/utils/text/humanize";
import {
  AlertTriangle,
  ChevronDown,
  MessagesSquare,
  Search,
} from "lucide-react";
import { useSupportInboxPage } from "../../hooks/useSupportInboxPage";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";
export function SupportInboxPage() {
  useT();
  const {
    user,
    can,
    navigate,
    location,
    creating,
    setCreating,
    params,
    setParams,
    showCreate,
    filters,
    apply,
    form,
    draft,
    query,
    report,
    data,
    field,
    timing,
  } = useSupportInboxPage();

  return (
    <div className="support-page support-inbox">
      <AdminPageHeader
        filters={filters}
        eyebrow={tr("support:supportInboxPage.customerSupport")}
        title={tr("support:supportInboxPage.supportInbox")}
        description={tr("support:supportInboxPage.openCasesAreOrderedByUrgent")}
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
              {showCreate ? tr("support:supportInboxPage.closeCaseForm") : tr("support:supportInboxPage.openSupportCase")}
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
        <ErrorState
          error={report.error}
          message={report.error.message}
          onRetry={() => void report.refetch()}
        />
      ) : null}
      {data ? (
        <>
          <div className="metric-grid support-metrics">
            {[
              [tr("support:supportInboxPage.activeCasesMetric"), data.total_open],
              [tr("support:supportInboxPage.slaBreachedMetric"), data.breached],
              [tr("support:supportInboxPage.dueWithin8Hours"), data.due_soon],
              [tr("support:supportInboxPage.unassignedActive"), data.unassigned],
              [tr("support:supportInboxPage.averageFirstResponse"), timing(data.avg_first_response_hours)],
              [tr("support:supportInboxPage.averageResolution"), timing(data.avg_resolution_hours)],
              [tr("support:supportInboxPage.reopenRate"), `${data.reopen_rate ?? 0}%`],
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
                <strong>{tr("support:supportInboxPage.supportStatusAndPriorityBreakdown")}</strong>
                <small>{tr("support:supportInboxPage.allCaseStatesAndActivePriority")}</small>
              </span>
              <ChevronDown aria-hidden="true" size={18} />
            </summary>
            <div className="support-breakdown__body">
              <section aria-labelledby="support-status-heading">
                <h3 id="support-status-heading">{tr("support:supportInboxPage.caseStatus")}</h3>
                <p className="muted">{tr("support:supportInboxPage.allCasesIncludingResolvedAndClosed")}</p>
                <div className="support-state-grid">
                  {supportStatuses.map((state) => (
                    <div
                      className="support-state-card"
                      role="group"
                      aria-label={tr("support:supportInboxPage.cases", { value: humanize(state) })}
                      key={state}
                    >
                      <StatusPill value={state} domain="support" />
                      <strong>{data.by_status[state] ?? 0}</strong>
                    </div>
                  ))}
                </div>
              </section>
              <section aria-labelledby="support-priority-heading">
                <h3 id="support-priority-heading">{tr("support:supportInboxPage.activePriority")}</h3>
                <p className="muted">{tr("support:supportInboxPage.resolvedAndClosedCasesAreExcluded")}</p>
                <div className="support-state-grid">
                  {supportPriorities.map((priority) => (
                    <div
                      className="support-state-card"
                      role="group"
                      aria-label={tr("support:supportInboxPage.activeCases", { value: humanize(priority) })}
                      key={priority}
                    >
                      <StatusPill value={priority} />
                      <strong>{data.by_priority[priority] ?? 0}</strong>
                    </div>
                  ))}
                </div>
              </section>
              <p className="muted support-breakdown__note">{tr("support:supportInboxPage.averageTimesIncludeOnlyCasesWith")}</p>
            </div>
          </details>
        </>
      ) : null}
      <HorizontalSelectionRow
        selection={JSON.stringify([
          filters.scope,
          filters.status,
          filters.priority,
          filters.sla,
          filters.assignment,
          filters.assignee_id,
        ])}
        className="saved-queues"
      >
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
        >{tr("support:supportInboxPage.openCases")}</button>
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
        >{tr("support:supportInboxPage.urgent")}</button>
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
        >{tr("support:supportInboxPage.slaBreached")}</button>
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
        >{tr("support:supportInboxPage.unassigned")}</button>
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
          >{tr("support:supportInboxPage.assignedToMe")}</button>
        ) : null}
      </HorizontalSelectionRow>
      <form
        className="filter-bar filter-bar--4"
        noValidate
        onSubmit={form.handleSubmit}
      >
        <label className="filter-bar__search">
          <span>{tr("support:supportInboxPage.search")}</span>
          <input
            placeholder={tr("support:supportInboxPage.subjectCaseIdOrRequesterEmail")}
            maxLength={150}
            value={draft.search}
            onChange={(event) => field("search", event.target.value)}
          />
        </label>
        <label>
          <span>{tr("support:supportInboxPage.caseScope")}</span>
          <ResponsiveSelect
            mobileTitle={tr("support:supportInboxPage.filterCaseScope")}
            value={draft.scope}
            onChange={(event) => {
              field("scope", event.target.value);
              field("status", "");
            }}
          >
            <option value="">{tr("support:supportInboxPage.allCases")}</option>
            <option value="active">{tr("support:supportInboxPage.activeCases_bc2bbc")}</option>
            <option value="terminal">{tr("support:supportInboxPage.resolvedClosed")}</option>
          </ResponsiveSelect>
        </label>
        <label>
          <span>{tr("support:supportInboxPage.status")}</span>
          <ResponsiveSelect
            mobileTitle={tr("support:supportInboxPage.filterSupportStatus")}
            value={draft.status}
            onChange={(event) => {
              field("status", event.target.value);
              if (event.target.value) field("scope", "");
            }}
          >
            <option value="">{tr("support:supportInboxPage.allStatuses")}</option>
            {supportStatuses.map((state) => (
              <option key={state} value={state}>
                {humanize(state)}
              </option>
            ))}
          </ResponsiveSelect>
        </label>
        <label>
          <span>{tr("support:supportInboxPage.priority")}</span>
          <ResponsiveSelect
            mobileTitle={tr("support:supportInboxPage.filterPriority")}
            value={draft.priority}
            onChange={(event) => field("priority", event.target.value)}
          >
            <option value="">{tr("support:supportInboxPage.allPriorities")}</option>
            {supportPriorities.map((state) => (
              <option key={state} value={state}>
                {humanize(state)}
              </option>
            ))}
          </ResponsiveSelect>
        </label>
        <label>
          <span>{tr("support:supportInboxPage.topic")}</span>
          <ResponsiveSelect
            mobileTitle={tr("support:supportInboxPage.filterSupportTopic")}
            value={draft.type}
            onChange={(event) => field("type", event.target.value)}
          >
            <option value="">{tr("support:supportInboxPage.allTopics")}</option>
            {supportTopics.map((state) => (
              <option key={state} value={state}>
                {humanize(state)}
              </option>
            ))}
          </ResponsiveSelect>
        </label>
        <label>
          <span>{tr("support:supportInboxPage.sla")}</span>
          <ResponsiveSelect
            mobileTitle={tr("support:supportInboxPage.filterSla")}
            value={draft.sla}
            onChange={(event) => field("sla", event.target.value)}
          >
            <option value="">{tr("support:supportInboxPage.allDeadlines")}</option>
            <option value="healthy">{tr("support:supportInboxPage.healthy")}</option>
            <option value="due_soon">{tr("support:supportInboxPage.dueSoon")}</option>
            <option value="breached">{tr("support:supportInboxPage.breached")}</option>
          </ResponsiveSelect>
        </label>
        <label>
          <span>{tr("support:supportInboxPage.assignment")}</span>
          <ResponsiveSelect
            mobileTitle={tr("support:supportInboxPage.filterAssignment")}
            value={draft.assignment}
            onChange={(event) => {
              field("assignment", event.target.value);
              if (event.target.value === "unassigned") field("assignee_id", "");
            }}
          >
            <option value="">{tr("support:supportInboxPage.anyAssignment")}</option>
            <option value="assigned">{tr("support:supportInboxPage.assigned")}</option>
            <option value="unassigned">{tr("support:supportInboxPage.unassigned")}</option>
          </ResponsiveSelect>
        </label>
        <label>
          <span>{tr("support:supportInboxPage.assignee")}</span>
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
          <span>{tr("support:supportInboxPage.requesterType")}</span>
          <ResponsiveSelect
            mobileTitle={tr("support:supportInboxPage.filterRequesterType")}
            value={draft.requester_type}
            onChange={(event) => field("requester_type", event.target.value)}
          >
            <option value="">{tr("support:supportInboxPage.allRequesters")}</option>
            <option value="job_seeker">{tr("support:supportInboxPage.jobSeeker")}</option>
            <option value="employer">{tr("support:supportInboxPage.employer")}</option>
          </ResponsiveSelect>
        </label>
        <label>
          <span>{tr("support:supportInboxPage.requesterId")}</span>
          <input
            type="number"
            min={1}
            value={draft.requester_id}
            onChange={(event) => field("requester_id", event.target.value)}
          />
        </label>
        <label>
          <span>{tr("support:supportInboxPage.organizationId")}</span>
          <input
            type="number"
            min={1}
            value={draft.organization_id}
            onChange={(event) => field("organization_id", event.target.value)}
          />
        </label>
        <label>
          <span>{tr("support:supportInboxPage.linkedType")}</span>
          <ResponsiveSelect
            mobileTitle={tr("support:supportInboxPage.filterLinkedType")}
            value={draft.linked_type}
            onChange={(event) => {
              field("linked_type", event.target.value);
              field("linked_id", "");
            }}
          >
            <option value="">{tr("support:supportInboxPage.allLinkedTypes")}</option>
            {Object.keys(supportLinkPermissions).map((type) => (
              <option key={type} value={type}>
                {humanize(type)}
              </option>
            ))}
          </ResponsiveSelect>
        </label>
        <label>
          <span>{tr("support:supportInboxPage.linkedRecordId")}</span>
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
          <Search size={16} />{tr("support:supportInboxPage.apply")}</button>
      </form>
      <AdminFormErrors form={form} />
      {query.isPending ? (
        <LoadingState label={tr("support:supportInboxPage.loadingSupportCases")} />
      ) : query.error ? (
        <ErrorState
          error={query.error}
          message={query.error.message}
          onRetry={() => void query.refetch()}
        />
      ) : (
        <AdminDataTable
          emptyTitle={tr("support:supportInboxPage.noSupportCasesFound")}
          emptyMessage={tr("support:supportInboxPage.tryADifferentSearchStatusOr")}
          emptyIcon={MessagesSquare}
          label={tr("support:supportInboxPage.supportCases")}
          items={query.data.items}
          rowKey={(item) => item.public_id}
          pagination={query.data.pagination}
          paginationBusy={query.isPlaceholderData}
          onPageChange={(page) => apply({ ...filters, page })}
          columns={[
            {
              key: "case",
              label: tr("support:supportInboxPage.case"),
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
              label: tr("support:supportInboxPage.requester"),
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
              label: tr("support:supportInboxPage.assignee"),
              render: (item) =>
                item.assignee
                  ? `${item.assignee.first_name} ${item.assignee.last_name}`
                  : tr("support:supportCaseContent.unassigned"),
            },
            {
              key: "priority",
              label: tr("support:supportInboxPage.priority"),
              render: (item) => <StatusPill value={item.priority} />,
            },
            {
              key: "status",
              label: tr("support:supportInboxPage.status"),
              render: (item) => (
                <StatusPill value={item.status} domain="support" />
              ),
            },
            {
              key: "sla",
              label: tr("support:supportInboxPage.resolutionDue"),
              render: (item) => formatDate(item.resolution_due_at, true),
            },
            {
              key: "action",
              label: tr("support:supportInboxPage.actions"),
              render: (item) => (
                <DetailLink to={`/admin/support/${item.public_id}`}>{tr("support:supportInboxPage.open")}</DetailLink>
              ),
            },
          ]}
        />
      )}
    </div>
  );
}
