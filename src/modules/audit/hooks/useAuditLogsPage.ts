import { auditApi, type AuditFilters } from "@/modules/audit/services/auditApi";
import {backendPage} from "@/shared/utils/pagination/backendPage";
import {filterSchema, positiveId} from "@/shared/validation/filters/filterSchema";
import {useAdminForm} from "@/shared/hooks/forms/useAdminForm";
import { filterSearchParams } from "@/shared/utils/filters/filterSearchParams";
import { sameListPage } from "@/shared/utils/pagination/pageTransition";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import * as yup from "yup";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";
const auditDate = yup
  .string()
  .test("date", () => tr("audit:useAuditLogsPage.chooseAValidFilterDate"), (value) => {
    if (!value) return true;
    const parsed = new Date(`${value}T00:00:00Z`);
    return (
      /^\d{4}-\d{2}-\d{2}$/.test(value) &&
      Number.isFinite(parsed.getTime()) &&
      parsed.toISOString().slice(0, 10) === value
    );
  });

export function useAuditLogsPage() {
  useT();
  const [params, setParams] = useSearchParams();
  const initial: AuditFilters = {
    action: params.get("action") ?? "",
    actor_id: params.get("actor_id") ?? "",
    subject_type: params.get("subject_type") ?? "",
    subject_id: params.get("subject_id") ?? "",
    request_id: params.get("request_id") ?? "",
    date_from: params.get("date_from") ?? "",
    date_to: params.get("date_to") ?? "",
    sort: (params.get("sort") ?? "created_at") as AuditFilters["sort"],
    direction: (params.get("direction") ?? "desc") as AuditFilters["direction"],
    page: backendPage(params.get("page")),
  };
  const validation = filterSchema(initial)
    .shape({
      action: yup.string().max(100),
      subject_id: positiveId(() => tr("audit:useAuditLogsPage.subjectId")),
      request_id: yup.string().max(128),
      date_from: auditDate,
      date_to: auditDate,
      sort: yup.string().oneOf(["created_at", "action"]),
      direction: yup.string().oneOf(["asc", "desc"]),
    })
    .test(
      "dates",
      () => tr("audit:useAuditLogsPage.theEndDateMustBeOn"),
      function (value) {
        const dates = value as AuditFilters;
        return (
          !dates.date_from ||
          !dates.date_to ||
          dates.date_from <= dates.date_to ||
          this.createError({
            path: "date_to",
            message: tr("audit:useAuditLogsPage.theEndDateMustBeOn"),
          })
        );
      },
    );
  const draftForm = useAdminForm({
    initialValues: initial,
    enableReinitialize: true,
    validationSchema: validation,
    onSubmit: (draft) =>
      apply({
        ...draft,
        action: draft.action?.trim(),
        subject_type: draft.subject_type?.trim(),
        request_id: draft.request_id?.trim(),
        page: 1,
      }),
  });
  const { values: draft, setValues: setDraft } = draftForm;
  const filters = initial;
  const apply = (next: AuditFilters) => setParams(filterSearchParams(next));
  const logs = useQuery({
    queryKey: ["audit-logs", filters],
    placeholderData: sameListPage(["audit-logs", filters]),
    queryFn: ({ signal }) => auditApi.list(filters, signal),
  });

  return { draftForm, draft, setDraft, filters, apply, logs };
}
