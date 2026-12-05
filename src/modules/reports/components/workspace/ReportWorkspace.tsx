import { visibleFallbackInterval } from "@/shared/realtime/runtime/invalidation";
import { sameListPage } from "@/shared/utils/pagination/pageTransition";
import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import {
  BarChart3,
  Bookmark,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Download,
  FileDown,
  LockKeyhole,
  Pencil,
  Play,
  RefreshCw,
  Save,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import * as yup from "yup";
import { useAdminSession } from "@/modules/auth/context/sessionContext";
import { useAdminRealtime } from "@/shared/realtime/adminRealtimeContext";
import {
  workspaceApi,
  type AdminReportExport,
  type AdminReportView,
} from "@/modules/reports/services/workspaceApi";
import { type AdvancedReport, reportPermissions } from "@/modules/reports/services/reportsApi";
import { ConfirmDialog } from "@/shared/components/feedback/ConfirmDialog";
import {
  SectionLoadingState,
  ErrorState,
  EmptyState,
} from "@/shared/components/feedback/AsyncState";
import { Pagination } from "@/shared/components/data/Pagination";
import { StatusPill } from "@/shared/components/records/StatusPill";
import {AdminFormErrors} from "@/shared/components/forms/AdminFormFields";
import {useAdminForm} from "@/shared/hooks/forms/useAdminForm";
import {requiredText} from "@/shared/validation/filters/filterSchema";
import {formatDate} from "@/shared/utils/dates/formatDate";
import {humanize} from "@/shared/utils/text/humanize";

type Filters = { section: AdvancedReport["section"]; from: string; to: string };
type Confirmation =
  | { type: "delete"; view: AdminReportView }
  | { type: "export"; filters: Filters; key: string }
  | { type: "retry"; item: AdminReportExport };

function ToolSummary({
  title,
  description,
  icon: Icon,
  count,
}: {
  title: string;
  description: string;
  icon: LucideIcon;
  count?: string;
}) {
  return (
    <summary className="report-tools__summary" aria-label={title}>
      <span className="report-tools__icon">
        <Icon size={19} aria-hidden="true" />
      </span>
      <span className="report-tools__heading">
        <strong>{title}</strong>
        <span>{description}</span>
      </span>
      {count !== undefined ? (
        <span className="report-tools__count">{count}</span>
      ) : null}
      <ChevronDown
        className="report-tools__chevron"
        size={18}
        aria-hidden="true"
      />
    </summary>
  );
}

function FilterContext({ filters }: { filters: Filters }) {
  return (
    <div className="report-tools__context" aria-label="Applied report filters">
      <span>
        <BarChart3 size={14} aria-hidden="true" />
        {humanize(filters.section)}
      </span>
      <span>
        <CalendarDays size={14} aria-hidden="true" />
        {filters.from} – {filters.to} <small>UTC</small>
      </span>
    </div>
  );
}

export function ReportWorkspace({
  filters,
  onApply,
}: {
  filters: Filters;
  onApply: (filters: Filters) => void;
}) {
  const { can } = useAdminSession();
  const realtime = useAdminRealtime("reports");
  const client = useQueryClient();
  const [params, setParams] = useSearchParams();
  const parsed = Number(params.get("exports_page") ?? 1);
  const page = Number.isInteger(parsed) && parsed > 0 ? parsed : 1;
  const canExport = can("reports.export");
  const allowed = (section: AdvancedReport["section"]) =>
    reportPermissions[section].every(can);
  const [editing, setEditing] = useState<AdminReportView | null>(null);
  const [confirm, setConfirm] = useState<Confirmation | null>(null);
  const [reason, setReason] = useState("");
  const [notice, setNotice] = useState("");
  const [downloadError, setDownloadError] = useState("");
  const [downloading, setDownloading] = useState<string | null>(null);
  const inFlight = useRef(false);
  const views = useQuery({
    queryKey: ["admin-report-views"],
    queryFn: ({ signal }) => workspaceApi.views(signal),
    retry: false,
  });
  const exports = useQuery({
    queryKey: ["admin-report-exports", { page }],
    placeholderData: sameListPage(["admin-report-exports", { page }]),
    queryFn: ({ signal }) => workspaceApi.exports(page, signal),
    enabled: canExport,
    retry: false,
    refetchInterval: query => visibleFallbackInterval(query, realtime !== "connected" && query.state.data?.data.items.some(item => ["queued", "processing"].includes(item.status)) === true),
    refetchIntervalInBackground: false,
  });
  const exportCount =
    exports.data?.meta?.pagination?.total ?? exports.data?.data.items.length;
  const save = useMutation({
    mutationFn: (name: string) =>
      workspaceApi.saveView({ name: name.trim(), ...filters }, editing?.id),
    onSuccess: async () => {
      setEditing(null);
      setNotice("Saved report view.");
      await client.invalidateQueries({ queryKey: ["admin-report-views"] });
    },
  });
  const form = useAdminForm({
    initialValues: { name: editing?.name ?? "" },
    enableReinitialize: true,
    validationSchema: yup.object({ name: requiredText("View name", 80) }),
    onSubmit: async (values) => {
      try {
        await save.mutateAsync(values.name);
        form.resetForm();
      } catch {
        /* Mutation error remains visible. */
      }
    },
  });
  const action = useMutation({
    mutationFn: async (value: Confirmation) => {
      if (value.type === "delete")
        return workspaceApi.deleteView(value.view.id);
      if (value.type === "retry")
        return workspaceApi.retryExport(value.item.id, reason);
      return workspaceApi.requestExport({
        ...value.filters,
        reason,
        idempotency_key: value.key,
      });
    },
    onSuccess: async (_data, value) => {
      setNotice(
        value.type === "delete"
          ? "Saved view deleted."
          : "Aggregate export queued.",
      );
      setConfirm(null);
      setReason("");
      await Promise.all([
        client.invalidateQueries({ queryKey: ["admin-report-views"] }),
        client.invalidateQueries({ queryKey: ["admin-report-exports"] }),
      ]);
    },
  });
  const open = (value: Confirmation) => {
    action.reset();
    setReason("");
    setConfirm(value);
  };
  const run = async () => {
    if (!confirm || inFlight.current) return;
    inFlight.current = true;
    try {
      await action.mutateAsync(confirm);
    } catch {
      /* Error remains inside confirmation. */
    } finally {
      inFlight.current = false;
    }
  };
  const download = async (item: AdminReportExport) => {
    if (downloading) return;
    setDownloading(item.id);
    setDownloadError("");
    try {
      const blob = await workspaceApi.download(item.id);
      const href = URL.createObjectURL(blob);
      try {
        const link = document.createElement("a");
        link.href = href;
        link.download = `report-${item.section}-${item.id}.csv`;
        link.click();
      } finally {
        URL.revokeObjectURL(href);
      }
    } catch (error) {
      setDownloadError(
        error instanceof Error ? error.message : "Download failed.",
      );
    } finally {
      setDownloading(null);
    }
  };
  return (
    <div className="report-workspace">
      {notice ? (
        <p role="status" className="report-tools__notice">
          <CheckCircle2 size={17} aria-hidden="true" />
          {notice}
        </p>
      ) : null}
      <details className="panel report-tools">
        <ToolSummary
          title="Saved report views"
          description="Private shortcuts to your report filters"
          icon={Bookmark}
          count={views.data ? `${views.data.items.length} / 25` : undefined}
        />
        <div className="report-tools__body">
          <p className="muted">
            Save the section and UTC dates only—not report data. Keep up to 25
            private views.
          </p>
          <div className="report-tools__editor">
            <p className="report-tools__eyebrow">
              {editing ? "Editing saved view" : "Current report filters"}
            </p>
            <FilterContext filters={filters} />
            <form
              className="report-tools__form"
              noValidate
              onSubmit={form.handleSubmit}
            >
              <label className="field">
                <span>View name</span>
                <input
                  maxLength={80}
                  placeholder="e.g. Monthly learning review"
                  value={form.values.name}
                  onChange={(event) =>
                    void form.setFieldValue("name", event.target.value)
                  }
                />
              </label>
              <div className="report-tools__actions">
                <button
                  type="submit"
                  className="button button--primary"
                  disabled={form.isSubmitting}
                >
                  <Save size={15} aria-hidden="true" />
                  {editing ? "Update selected view" : "Save current view"}
                </button>
                {editing ? (
                  <button
                    type="button"
                    className="button button--secondary"
                    onClick={() => setEditing(null)}
                  >
                    Cancel edit
                  </button>
                ) : null}
              </div>
            </form>
            <AdminFormErrors form={form} />
            {save.error ? (
              <ErrorState
                variant="inline"
                message={<>{save.error.message}</>}
                className="form-error"
              />
            ) : null}
          </div>
          {views.isPending ? (
            <SectionLoadingState label="Loading saved views…" />
          ) : views.error ? (
            <ErrorState
              error={views.error}
              message={views.error.message}
              onRetry={() => void views.refetch()}
            />
          ) : views.data?.items.length ? (
            <ul className="report-view-list">
              {views.data.items.map((view) => (
                <li
                  key={view.id}
                  className={`report-view-card ${editing?.id === view.id ? "report-view-card--editing" : ""}`}
                >
                  <div className="report-view-card__identity">
                    <strong>{view.name}</strong>
                    <small>
                      {humanize(view.section)} · {view.from} – {view.to} UTC
                    </small>
                    {editing?.id === view.id ? (
                      <span className="report-view-card__editing">Editing</span>
                    ) : null}
                  </div>
                  <div className="report-tools__actions">
                    <button
                      type="button"
                      className="button button--secondary button--small"
                      disabled={!allowed(view.section)}
                      onClick={() =>
                        onApply({
                          section: view.section,
                          from: view.from,
                          to: view.to,
                        })
                      }
                    >
                      <Play size={14} aria-hidden="true" />
                      Apply view
                    </button>
                    <button
                      type="button"
                      className="button button--secondary button--small"
                      disabled={!allowed(view.section)}
                      onClick={() => {
                        onApply({
                          section: view.section,
                          from: view.from,
                          to: view.to,
                        });
                        setEditing(view);
                      }}
                    >
                      <Pencil size={14} aria-hidden="true" />
                      Edit view
                    </button>
                    <button
                      type="button"
                      className="button button--secondary button--small report-tools__delete"
                      onClick={() => open({ type: "delete", view })}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                      Delete view
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={Bookmark}
              size="compact"
              title="No saved report views."
              message="Name the current filters above to reuse them later."
            />
          )}
        </div>
      </details>
      {canExport ? (
        <details className="panel report-tools">
          <ToolSummary
            title="Queued report exports"
            description="Fresh aggregates in private, downloadable CSVs"
            icon={FileDown}
            count={
              exportCount !== undefined
                ? `${exportCount} ${exportCount === 1 ? "export" : "exports"}`
                : undefined
            }
          />
          <div className="report-tools__body">
            <p className="muted">
              Download an up-to-date summary report with metric definitions and
              currency units, without individual personal records. The report
              covers your selected filters, not just the visible page.
            </p>
            <div className="report-tools__toolbar">
              <div>
                <p className="report-tools__eyebrow">Export current report</p>
                <FilterContext filters={filters} />
              </div>
              <div className="report-tools__actions">
                <button
                  type="button"
                  className="button button--primary"
                  disabled={!allowed(filters.section)}
                  onClick={() =>
                    open({
                      type: "export",
                      filters: { ...filters },
                      key: crypto.randomUUID(),
                    })
                  }
                >
                  <FileDown size={15} aria-hidden="true" />
                  Queue aggregate CSV
                </button>
                <button
                  type="button"
                  className="button button--secondary"
                  disabled={exports.isFetching}
                  onClick={() => void exports.refetch({ cancelRefetch: false })}
                >
                  <RefreshCw size={15} aria-hidden="true" />
                  Refresh exports
                </button>
              </div>
            </div>
            {downloadError ? (
              <ErrorState
                variant="inline"
                message={<>{downloadError}</>}
                className="form-error"
              />
            ) : null}
            {exports.isPending ? (
              <SectionLoadingState label="Loading export history…" />
            ) : exports.error ? (
              <ErrorState
                error={exports.error}
                message={exports.error.message}
                onRetry={() => void exports.refetch()}
              />
            ) : exports.data?.data.items.length ? (
              <>
                <div className="table-scroll report-tools__table">
                  <table className="report-export-table">
                    <caption className="sr-only">Owned report exports</caption>
                    <thead>
                      <tr>
                        <th scope="col">Report and range</th>
                        <th scope="col">Status</th>
                        <th scope="col">Created / expires</th>
                        <th scope="col">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {exports.data.data.items.map((item) => (
                        <tr key={item.id}>
                          <td>
                            <strong>{humanize(item.section)}</strong>
                            <small className="report-cell-caption">
                              {item.from} – {item.to} UTC
                            </small>
                          </td>
                          <td>
                            <StatusPill value={item.status} />
                            {item.error_code ? (
                              <small className="report-cell-caption">
                                {humanize(item.error_code)}
                              </small>
                            ) : null}
                          </td>
                          <td>
                            {formatDate(item.created_at, true)}
                            <small className="report-cell-caption">
                              {item.expires_at
                                ? `Expires ${formatDate(item.expires_at, true)}`
                                : "No artifact yet"}
                            </small>
                          </td>
                          <td>
                            <div className="report-tools__actions">
                              {item.downloadable ? (
                                <button
                                  type="button"
                                  className="button button--secondary button--small"
                                  disabled={
                                    downloading !== null ||
                                    !allowed(item.section)
                                  }
                                  onClick={() => void download(item)}
                                >
                                  <Download size={14} aria-hidden="true" />
                                  Download CSV
                                </button>
                              ) : null}
                              {item.retryable ? (
                                <button
                                  type="button"
                                  className="button button--secondary button--small"
                                  disabled={!allowed(item.section)}
                                  onClick={() => open({ type: "retry", item })}
                                >
                                  <RefreshCw size={14} aria-hidden="true" />
                                  Retry export
                                </button>
                              ) : null}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <EmptyState
                icon={FileDown}
                size="compact"
                title="No report exports yet."
                message="Queue an aggregate CSV above. Its status and download will appear here."
              />
            )}
            {!exports.error ? (
              <Pagination
                busy={exports.isPlaceholderData}
                currentPage={page}
                value={exports.data?.meta?.pagination}
                onChange={(next) => {
                  const updated = new URLSearchParams(params);
                  updated.set("exports_page", String(next));
                  setParams(updated);
                }}
              />
            ) : null}
          </div>
        </details>
      ) : (
        <p className="report-tools__restricted">
          <LockKeyhole size={16} aria-hidden="true" />
          Queued exports require the separate reports.export permission.
        </p>
      )}
      <ConfirmDialog
        state={
          confirm
            ? {
                title:
                  confirm.type === "delete"
                    ? "Delete saved view?"
                    : confirm.type === "retry"
                      ? "Retry aggregate export?"
                      : "Queue aggregate export?",
                message:
                  confirm.type === "delete"
                    ? `Delete ${confirm.view.name}? This removes preferences only.`
                    : confirm.type === "retry"
                      ? "Regenerate the failed aggregate export using your current permissions."
                      : `Export ${humanize(confirm.filters.section)} for ${confirm.filters.from} – ${confirm.filters.to} UTC. No personal records are included.`,
                confirmLabel:
                  confirm.type === "delete"
                    ? "Delete view"
                    : confirm.type === "retry"
                      ? "Retry export"
                      : "Queue export",
                requireReason: confirm.type !== "delete",
                tone: confirm.type === "delete" ? "danger" : "primary",
              }
            : null
        }
        reason={reason}
        onReasonChange={setReason}
        busy={action.isPending}
        onCancel={() => setConfirm(null)}
        onConfirm={() => void run()}
        error={action.error?.message}
      />
    </div>
  );
}
