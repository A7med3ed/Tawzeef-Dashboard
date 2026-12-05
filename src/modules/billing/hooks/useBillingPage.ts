import {
  billingApi,
  type BillingKind,
} from "@/modules/billing/services/billingApi";
import {backendPage} from "@/shared/utils/pagination/backendPage";
import {filterSchema} from "@/shared/validation/filters/filterSchema";
import {useAdminForm} from "@/shared/hooks/forms/useAdminForm";
import { filterSearchParams } from "@/shared/utils/filters/filterSearchParams";
import { sameListPage } from "@/shared/utils/pagination/pageTransition";
import { useAdminRealtime } from "@/shared/realtime/adminRealtimeContext";
import { visibleFallbackInterval } from "@/shared/realtime/runtime/invalidation";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
const kinds: BillingKind[] = [
  "subscriptions",
  "invoices",
  "payments",
  "checkout-sessions",
  "webhook-events",
  "customers",
];

export function useBillingPage() {
  const realtime = useAdminRealtime("billing");
  const [params, setParams] = useSearchParams();
  const requested = params.get("view") as BillingKind | null;
  const kind =
    requested && kinds.includes(requested) ? requested : "subscriptions";
  const filters = {
    search: params.get("search") ?? "",
    status: params.get("status") ?? "",
    provider: params.get("provider") ?? "",
    organization_id: params.get("organization_id") ?? "",
    page: backendPage(params.get("page")),
  };
  const draftForm = useAdminForm({
    initialValues: filters,
    enableReinitialize: true,
    validationSchema: filterSchema(filters),
    onSubmit: (draft) => apply({ view: kind, ...draft, page: 1 }),
  });
  const { values: draft, setValues: setDraft } = draftForm;
  const query = useQuery({
    queryKey: ["admin-billing", kind, filters],
    placeholderData: sameListPage(["admin-billing", kind, filters]),
    queryFn: ({ signal }) => billingApi.list(kind, filters, signal),
    refetchInterval: (query) =>
      visibleFallbackInterval(
        query,
        kind === "subscriptions" && realtime !== "connected",
      ),
    refetchIntervalInBackground: false,
  });
  const apply = (next: Record<string, string | number>) =>
    setParams(filterSearchParams(next, false));

  return { kind, filters, draftForm, draft, setDraft, query, apply };
}
export { kinds };
