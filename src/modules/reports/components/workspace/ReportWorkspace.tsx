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
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";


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
  useT();
  return (
    <div className="report-tools__context" aria-label={tr("reports:filterContext.appliedReportFilters")}>
      <span>
        <BarChart3 size={14} aria-hidden="true" />
        {humanize(filters.section)}
      </span>
      <span>
        <CalendarDays size={14} aria-hidden="true" />
        {filters.from} – {filters.to} <small>{tr("reports:filterContext.utc")}</small>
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
  useT();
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
      setNotice(tr("reports:reportWorkspace.savedReportView"));
      await client.invalidateQueries({ queryKey: ["admin-report-views"] });
    },
  });
  const form = useAdminForm({
    initialValues: { name: editing?.name ?? "" },
    enableReinitialize: true,
    validationSchema: yup.object({ name: requiredText(() => tr("reports:reportWorkspace.viewName"), 80) }),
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
          ? tr("reports:reportWorkspace.savedViewDeleted")
          : tr("reports:reportWorkspace.aggregateExportQueued"),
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
        error instanceof Error ? error.message : tr("reports:reportWorkspace.downloadFailed"),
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
          title={tr("reports:reportWorkspace.savedReportViews")}
          description={tr("reports:reportWorkspace.privateShortcutsToYourReportFilters")}
          icon={Bookmark}
          count={views.data ? `${views.data.items.length} / 25` : undefined}
        />
        <div className="report-tools__body">
          <p className="muted">{tr("reports:reportWorkspace.saveTheSectionAndUtcDates")}</p>
          <div className="report-tools__editor">
            <p className="report-tools__eyebrow">
              {editing ? tr("reports:reportWorkspace.editingSavedView") : tr("reports:reportWorkspace.currentReportFilters")}
            </p>
            <FilterContext filters={filters} />
            <form
              className="report-tools__form"
              noValidate
              onSubmit={form.handleSubmit}
            >
              <label className="field">
                <span>{tr("reports:reportWorkspace.viewName")}</span>
                <input
                  maxLength={80}
                  placeholder={tr("reports:reportWorkspace.eGMonthlyLearningReview")}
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
                  {editing ? tr("reports:reportWorkspace.updateSelectedView") : tr("reports:reportWorkspace.saveCurrentView")}
                </button>
                {editing ? (
                  <button
                    type="button"
                    className="button button--secondary"
                    onClick={() => setEditing(null)}
                  >{tr("reports:reportWorkspace.cancelEdit")}</button>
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
            <SectionLoadingState label={tr("reports:reportWorkspace.loadingSavedViews")} />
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
                    <small>{tr("reports:reportWorkspace.utc", { value: humanize(view.section), from: view.from, to: view.to })}</small>
                    {editing?.id === view.id ? (
                      <span className="report-view-card__editing">{tr("reports:reportWorkspace.editing")}</span>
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
                      <Play size={14} aria-hidden="true" />{tr("reports:reportWorkspace.applyView")}</button>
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
                      <Pencil size={14} aria-hidden="true" />{tr("reports:reportWorkspace.editView")}</button>
                    <button
                      type="button"
                      className="button button--secondary button--small report-tools__delete"
                      onClick={() => open({ type: "delete", view })}
                    >
                      <Trash2 size={14} aria-hidden="true" />{tr("reports:reportWorkspace.deleteView")}</button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={Bookmark}
              size="compact"
              title={tr("reports:reportWorkspace.noSavedReportViews")}
              message={tr("reports:reportWorkspace.nameTheCurrentFiltersAboveTo")}
            />
          )}
        </div>
      </details>
      {canExport ? (
        <details className="panel report-tools">
          <ToolSummary
            title={tr("reports:reportWorkspace.queuedReportExports")}
            description={tr("reports:reportWorkspace.freshAggregatesInPrivateDownloadableCsvs")}
            icon={FileDown}
            count={
              exportCount !== undefined
                ? tr("reports:reportWorkspace.exportCount", { count: exportCount })
                : undefined
            }
          />
          <div className="report-tools__body">
            <p className="muted">{tr("reports:reportWorkspace.downloadAnUpToDateSummary")}</p>
            <div className="report-tools__toolbar">
              <div>
                <p className="report-tools__eyebrow">{tr("reports:reportWorkspace.exportCurrentReport")}</p>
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
                  <FileDown size={15} aria-hidden="true" />{tr("reports:reportWorkspace.queueAggregateCsv")}</button>
                <button
                  type="button"
                  className="button button--secondary"
                  disabled={exports.isFetching}
                  onClick={() => void exports.refetch({ cancelRefetch: false })}
                >
                  <RefreshCw size={15} aria-hidden="true" />{tr("reports:reportWorkspace.refreshExports")}</button>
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
              <SectionLoadingState label={tr("reports:reportWorkspace.loadingExportHistory")} />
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
                    <caption className="sr-only">{tr("reports:reportWorkspace.ownedReportExports")}</caption>
                    <thead>
                      <tr>
                        <th scope="col">{tr("reports:reportWorkspace.reportAndRange")}</th>
                        <th scope="col">{tr("reports:reportWorkspace.status")}</th>
                        <th scope="col">{tr("reports:reportWorkspace.createdExpires")}</th>
                        <th scope="col">{tr("reports:reportWorkspace.actions")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {exports.data.data.items.map((item) => (
                        <tr key={item.id}>
                          <td>
                            <strong>{humanize(item.section)}</strong>
                            <small className="report-cell-caption">{tr("reports:reportWorkspace.utc_b5684a", { from: item.from, to: item.to })}</small>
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
                                ? tr("reports:reportWorkspace.expires", { value: formatDate(item.expires_at, true) })
                                : tr("reports:reportWorkspace.noArtifactYet")}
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
                                  <Download size={14} aria-hidden="true" />{tr("reports:reportWorkspace.downloadCsv")}</button>
                              ) : null}
                              {item.retryable ? (
                                <button
                                  type="button"
                                  className="button button--secondary button--small"
                                  disabled={!allowed(item.section)}
                                  onClick={() => open({ type: "retry", item })}
                                >
                                  <RefreshCw size={14} aria-hidden="true" />{tr("reports:reportWorkspace.retryExport")}</button>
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
                title={tr("reports:reportWorkspace.noReportExportsYet")}
                message={tr("reports:reportWorkspace.queueAnAggregateCsvAboveIts")}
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
          <LockKeyhole size={16} aria-hidden="true" />{tr("reports:reportWorkspace.queuedExportsRequireTheSeparateReports")}</p>
      )}
      <ConfirmDialog
        state={
          confirm
            ? {
                title:
                  confirm.type === "delete"
                    ? tr("reports:reportWorkspace.deleteViewTitle")
                    : confirm.type === "retry"
                      ? tr("reports:reportWorkspace.retryExportTitle")
                      : tr("reports:reportWorkspace.queueExportTitle"),
                message:
                  confirm.type === "delete"
                    ? tr("reports:reportWorkspace.deleteViewMessage", { name: confirm.view.name })
                    : confirm.type === "retry"
                      ? tr("reports:reportWorkspace.retryExportMessage")
                      : tr("reports:reportWorkspace.queueExportMessage", { section: humanize(confirm.filters.section), from: confirm.filters.from, to: confirm.filters.to }),
                confirmLabel:
                  confirm.type === "delete"
                    ? tr("reports:reportWorkspace.deleteView")
                    : confirm.type === "retry"
                      ? tr("reports:reportWorkspace.retryExport")
                      : tr("reports:reportWorkspace.queueExport"),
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
