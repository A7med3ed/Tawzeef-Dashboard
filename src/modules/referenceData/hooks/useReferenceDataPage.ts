import { useAdminSession } from "@/modules/auth/context/sessionContext";
import {
  referenceDataApi,
  referenceTypes,
  type ReferenceItem,
  type ReferenceType,
} from "@/modules/referenceData/services/referenceDataApi";
import { locationCatalogKey } from "@/shared/services/locations/locationCatalog";
import { type ConfirmDialogState } from "@/shared/components/feedback/ConfirmDialog";
import {backendPage} from "@/shared/utils/pagination/backendPage";
import {filterSchema} from "@/shared/validation/filters/filterSchema";
import {useAdminForm} from "@/shared/hooks/forms/useAdminForm";
import { filterSearchParams } from "@/shared/utils/filters/filterSearchParams";
import {humanize} from "@/shared/utils/text/humanize";
import { sameListPage } from "@/shared/utils/pagination/pageTransition";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { buildPayload, referenceSchema } from "../validation/referenceForm";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";
const permissions: Record<ReferenceType, string> = {
  industries: "industries.manage",
  "job-titles": "job_titles.manage",
  skills: "skills.manage",
  countries: "countries.manage",
  currencies: "currencies.manage",
  "salary-options": "salary_options.manage",
};
export function useReferenceDataPage() {
  useT();
  const { can } = useAdminSession();
  const client = useQueryClient();
  const [params, setParams] = useSearchParams();
  const available = referenceTypes.filter((type) => can(permissions[type]));
  const requested = params.get("type") as ReferenceType | null;
  const type =
    requested && available.includes(requested) ? requested : available[0];
  const filters = {
    search: params.get("search") ?? "",
    status: params.get("status") ?? "",
    page: backendPage(params.get("page")),
  };
  const draftForm = useAdminForm({
    initialValues: filters,
    enableReinitialize: true,
    validationSchema: filterSchema(filters),
    onSubmit: (draft) => updateParams({ type, ...draft, page: 1 }),
  });
  const { values: draft, setValues: setDraft } = draftForm;
  const [showCreate, setShowCreate] = useState(false);
  const [feedback, setFeedback] = useState("");
  const empty = {
    name_en: "",
    name_ar: "",
    slug: "",
    status: "active",
    parent_id: "",
    code: "",
    sort_order: "0",
  };
  const createForm = useAdminForm({
    initialValues: empty,
    validationSchema: referenceSchema(type),
    onSubmit: (values) => {
      if (type)
        mutation.mutate(() =>
          referenceDataApi
            .create(type, buildPayload(type, values))
            .then((response) => {
              createForm.resetForm();
              setShowCreate(false);
              return response;
            }),
        );
    },
  });
  const { values, setValues } = createForm;
  const [pending, setPending] = useState<{
    item: ReferenceItem;
    dialog: ConfirmDialogState;
  } | null>(null);
  const query = useQuery({
    queryKey: ["reference-data", type, filters],
    placeholderData: sameListPage(["reference-data", type, filters]),
    queryFn: ({ signal }) => referenceDataApi.list(type!, filters, signal),
    enabled: Boolean(type),
  });
  const parentIds = [
    ...new Set(
      query.data?.items
        .map((item) => item.parent_id)
        .filter((id): id is number => Boolean(id)) ?? [],
    ),
  ].sort((a, b) => a - b);
  const parents = useQuery({
    queryKey: ["reference-data", type, "labels", parentIds],
    queryFn: ({ signal }) => referenceDataApi.labels(type!, parentIds, signal),
    enabled: Boolean(type) && parentIds.length > 0,
    staleTime: 30 * 60_000,
  });
  const mutation = useMutation({
    mutationFn: (run: () => Promise<unknown>) => run(),
    onSuccess: async () => {
      setFeedback(tr("referenceData:useReferenceDataPage.changesSaved"));
      setPending(null);
      await client.invalidateQueries({ queryKey: ["reference-data", type] });
      if (type === "countries")
        await client.invalidateQueries({ queryKey: locationCatalogKey });
    },
    onError: (error: Error) => setFeedback(error.message),
  });

  const updateParams = (next: Record<string, string | number | undefined>) =>
    setParams(filterSearchParams(next));
  const switchType = (next: ReferenceType) => {
    setValues(empty);
    setShowCreate(false);
    updateParams({ type: next });
  };
  const inspectDelete = async (item: ReferenceItem) => {
    setFeedback("");
    try {
      const { dependencies } = await referenceDataApi.dependencies(
        type!,
        item.id,
      );
      if (!dependencies.can_delete) {
        const detail = Object.entries(dependencies.by_source)
          .filter(([, count]) => count > 0)
          .map(([source, count]) => `${humanize(source)}: ${count}`)
          .join(", ");
        setFeedback(
          tr("referenceData:useReferenceDataPage.cannotDeleteRecordsDependOnIt", { name_en: item.name_en, total: dependencies.total, value: detail ? ` (${detail})` : "" }),
        );
        return;
      }
      setPending({
        item,
        dialog: {
          title: tr("referenceData:useReferenceDataPage.delete", { name_en: item.name_en }),
          message: tr("referenceData:useReferenceDataPage.noRecordsDependOnThisItem"),
          confirmLabel: tr("referenceData:useReferenceDataPage.deleteItem"),
          tone: "danger",
        },
      });
    } catch (error) {
      setFeedback(
        error instanceof Error
          ? error.message
          : tr("referenceData:useReferenceDataPage.unableToInspectDependencies"),
      );
    }
  };
  const items = query.data?.items ?? [];

  const busy = mutation.isPending;
  const saveItem = (
    item: ReferenceItem,
    payload: Parameters<typeof referenceDataApi.update>[2],
  ) => {
    if (type)
      mutation.mutate(() => referenceDataApi.update(type, item.id, payload));
  };
  const toggleStatus = (item: ReferenceItem) => {
    if (type)
      mutation.mutate(() =>
        referenceDataApi.status(type, item.id, item.status !== "active"),
      );
  };
  const confirmDelete = () => {
    if (type && pending)
      mutation.mutate(() => referenceDataApi.remove(type, pending.item.id));
  };

  return {
    available,
    type,
    filters,
    draftForm,
    draft,
    setDraft,
    showCreate,
    setShowCreate,
    feedback,
    createForm,
    values,
    setValues,
    pending,
    setPending,
    query,
    parents,
    updateParams,
    switchType,
    inspectDelete,
    items,
    busy,
    saveItem,
    toggleStatus,
    confirmDelete,
  };
}
