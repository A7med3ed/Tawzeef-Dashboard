import { jobsApi, type JobFilters } from "@/modules/jobs/services/jobsApi";
import {backendPage} from "@/shared/utils/pagination/backendPage";
import {filterSchema} from "@/shared/validation/filters/filterSchema";
import {useAdminForm} from "@/shared/hooks/forms/useAdminForm";
import { filterSearchParams } from "@/shared/utils/filters/filterSearchParams";
import { sameListPage } from "@/shared/utils/pagination/pageTransition";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";

export function useJobsPage() {
  const [params, setParams] = useSearchParams();
  const filters: JobFilters = {
    search: params.get("search") ?? "",
    status: params.get("status") ?? "",
    organization_id: params.get("organization_id") ?? "",
    country_id: params.get("country_id") ?? "",
    city: params.get("city") ?? "",
    workplace_type: params.get("workplace_type") ?? "",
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
    queryKey: ["admin-jobs", filters],
    placeholderData: sameListPage(["admin-jobs", filters]),
    queryFn: ({ signal }) => jobsApi.list(filters, signal),
  });
  const apply = (next: JobFilters) => setParams(filterSearchParams(next));

  return { filters, draftForm, draft, setDraft, query, apply };
}
