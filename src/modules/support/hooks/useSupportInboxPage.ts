import { useAdminSession } from "@/modules/auth/context/sessionContext";
import {
  supportLinkPermissions,
  supportPriorities,
  supportStatuses,
  supportTopics,
} from "@/modules/support/services/supportApi";
import {backendPage} from "@/shared/utils/pagination/backendPage";
import {filterSchema} from "@/shared/validation/filters/filterSchema";
import {useAdminForm} from "@/shared/hooks/forms/useAdminForm";
import { filterSearchParams } from "@/shared/utils/filters/filterSearchParams";
import { useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import * as yup from "yup";
import { useSupportInboxQueries } from "./useSupportInboxQueries";

export function useSupportInboxPage() {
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
    setParams(filterSearchParams(next, false));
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
  const { query, report } = useSupportInboxQueries(filters);
  const data = report.data?.report;
  const field = (name: keyof typeof filters, value: string) =>
    void form.setFieldValue(name, value);
  const timing = (value: number | null | undefined) =>
    value == null ? "—" : `${value.toFixed(1)} h`;

  return {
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
  };
}
