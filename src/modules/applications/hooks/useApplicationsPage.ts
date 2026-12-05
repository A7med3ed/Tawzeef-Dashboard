import {
  applicationsApi,
  type ApplicationFilters,
} from "@/modules/applications/services/applicationsApi";
import {backendPage} from "@/shared/utils/pagination/backendPage";
import {filterSchema} from "@/shared/validation/filters/filterSchema";
import {useAdminForm} from "@/shared/hooks/forms/useAdminForm";
import { filterSearchParams } from "@/shared/utils/filters/filterSearchParams";
import { sameListPage } from "@/shared/utils/pagination/pageTransition";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
function emptyFilters(): ApplicationFilters {
  return {
    search: "",
    status: "",
    job_id: "",
    organization_id: "",
    candidate_id: "",
    applied_from: "",
    applied_to: "",
    page: 1,
  };
}

export function useApplicationsPage() {
  const [params, setParams] = useSearchParams();
  const filters: ApplicationFilters = {
    search: params.get("search") ?? "",
    status: params.get("status") ?? "",
    job_id: params.get("job_id") ?? "",
    organization_id: params.get("organization_id") ?? "",
    candidate_id: params.get("candidate_id") ?? "",
    applied_from: params.get("applied_from") ?? "",
    applied_to: params.get("applied_to") ?? "",
    page: backendPage(params.get("page")),
  };
  const draftForm = useAdminForm({
    initialValues: filters,
    enableReinitialize: true,
    validationSchema: filterSchema(filters),
    onSubmit: (draft) => apply({ ...draft, page: 1 }),
  });
  const { values: draft, setValues: setDraft } = draftForm;
  const query = useQuery({
    queryKey: ["admin-applications", filters],
    placeholderData: sameListPage(["admin-applications", filters]),
    queryFn: ({ signal }) => applicationsApi.list(filters, signal),
  });
  const apply = (next: ApplicationFilters) =>
    setParams(filterSearchParams(next));
  const clearFilters = () => {
    const next = emptyFilters();
    setDraft(next);
    apply(next);
  };
  const hasFilters = Boolean(
    filters.search ||
    filters.status ||
    filters.job_id ||
    filters.organization_id ||
    filters.candidate_id ||
    filters.applied_from ||
    filters.applied_to,
  );
  const total = query.data?.pagination?.total ?? query.data?.items.length ?? 0;
  const today = new Date().toISOString().slice(0, 10);

  return {
    filters,
    draftForm,
    draft,
    setDraft,
    query,
    apply,
    clearFilters,
    hasFilters,
    total,
    today,
  };
}
