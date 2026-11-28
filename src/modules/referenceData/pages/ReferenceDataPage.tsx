import { useAdminSession } from "@/modules/auth/context/sessionContext";
import {
  referenceDataApi,
  referenceTypes,
  type ReferenceItem,
  type ReferenceType,
} from "@/modules/referenceData/api/referenceDataApi";
import { locationCatalogKey } from "@/shared/api/locationCatalog";
import { AdminDataTable } from "@/shared/components/AdminDataTable";
import { AdminPageHeader } from "@/shared/components/AdminPageHeader";
import { ErrorState, LoadingState } from "@/shared/components/AsyncState";
import {
  ConfirmDialog,
  type ConfirmDialogState,
} from "@/shared/components/ConfirmDialog";
import { HorizontalSelectionRow } from "@/shared/components/HorizontalSelectionRow";
import { Pagination } from "@/shared/components/Pagination";
import { ResponsiveSelect } from "@/shared/components/ResponsiveSelect";
import {
  AdminFormErrors,
  backendPage,
  filterSchema,
  RequiredMark,
  useAdminForm,
} from "@/shared/forms/adminForms";
import { humanize } from "@/shared/lib/format";
import { sameListPage } from "@/shared/lib/pageTransition";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Banknote,
  BriefcaseBusiness,
  Building2,
  Coins,
  Database,
  Globe2,
  Plus,
  Search,
  Wrench,
} from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ReferenceEditor } from "../components/ReferenceEditor";
import { ReferenceParentSelect } from "../components/ReferenceParentSelect";
import {
  buildPayload,
  coded,
  hierarchical,
  referenceSchema,
} from "../forms/referenceForm";

const permissions: Record<ReferenceType, string> = {
  industries: "industries.manage",
  "job-titles": "job_titles.manage",
  skills: "skills.manage",
  countries: "countries.manage",
  currencies: "currencies.manage",
  "salary-options": "salary_options.manage",
};

export function ReferenceDataPage() {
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
    queryKey: ["reference-data", type, filters], placeholderData: sameListPage(["reference-data", type, filters]),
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
      setFeedback("Changes saved.");
      setPending(null);
      await client.invalidateQueries({ queryKey: ["reference-data", type] });
      if (type === "countries") await client.invalidateQueries({ queryKey: locationCatalogKey });
    },
    onError: (error: Error) => setFeedback(error.message),
  });
  if (!type)
    return (
      <>
        <AdminPageHeader
          eyebrow="System taxonomy"
          title="Reference data"
          description="Your account does not include a reference-data management permission."
        />
        <ErrorState message="No reference-data collection is available for this administrator." />
      </>
    );
  const updateParams = (next: Record<string, string | number | undefined>) =>
    setParams(
      Object.fromEntries(
        Object.entries(next)
          .filter(([, value]) => value !== "" && value !== undefined)
          .map(([key, value]) => [key, String(value)]),
      ),
    );
  const switchType = (next: ReferenceType) => {
    setValues(empty);
    setShowCreate(false);
    updateParams({ type: next });
  };
  const inspectDelete = async (item: ReferenceItem) => {
    setFeedback("");
    try {
      const { dependencies } = await referenceDataApi.dependencies(
        type,
        item.id,
      );
      if (!dependencies.can_delete) {
        const detail = Object.entries(dependencies.by_source)
          .filter(([, count]) => count > 0)
          .map(([source, count]) => `${humanize(source)}: ${count}`)
          .join(", ");
        setFeedback(
          `Cannot delete ${item.name_en}; ${dependencies.total} records depend on it${detail ? ` (${detail})` : ""}. Deactivate it instead.`,
        );
        return;
      }
      setPending({
        item,
        dialog: {
          title: `Delete ${item.name_en}?`,
          message: "No records depend on this item. Deletion cannot be undone.",
          confirmLabel: "Delete item",
          tone: "danger",
        },
      });
    } catch (error) {
      setFeedback(
        error instanceof Error
          ? error.message
          : "Unable to inspect dependencies.",
      );
    }
  };
  const items = query.data?.items ?? [];
  return (
    <>
      <AdminPageHeader
        eyebrow="System taxonomy"
        title="Reference data"
        filters={filters}
        
        actions={
          <button
            className="button button--primary"
            onClick={() => setShowCreate((open) => !open)}
            type="button"
          >
            <Plus size={16} /> Add item
          </button>
        }
      />
      <HorizontalSelectionRow selection={type} className="detail-tabs reference-tabs" role="tablist">
        {available.map((item) => (
          <button
            className={`detail-tab ${item === type ? "detail-tab--active" : ""}`}
            aria-selected={item === type}
            role="tab"
            key={item}
            onClick={() => switchType(item)}
            type="button"
          >
            <Database size={15} /> {humanize(item)}
          </button>
        ))}
      </HorizontalSelectionRow>
      {feedback ? (
        <p className={feedback === "Changes saved." ? "notice" : "form-error"}>
          {feedback}
        </p>
      ) : null}
      {showCreate ? (
        <section className="panel catalog-create">
          <h2>Add {humanize(type)} item</h2>
          <form noValidate onSubmit={createForm.handleSubmit}>
            <div className="form-grid">
              <label className="field">
                <span>
                  English name <RequiredMark />
                </span>
                <input
                  maxLength={coded.has(type) ? 150 : 255}
                  value={values.name_en}
                  onChange={(event) =>
                    setValues({ ...values, name_en: event.target.value })
                  }
                />
              </label>
              <label className="field">
                <span>
                  Arabic name <RequiredMark />
                </span>
                <input
                  dir="rtl"
                  maxLength={coded.has(type) ? 150 : 255}
                  value={values.name_ar}
                  onChange={(event) =>
                    setValues({ ...values, name_ar: event.target.value })
                  }
                />
              </label>
              <label className="field">
                <span>Slug (optional)</span>
                <input
                  maxLength={180}
                  value={values.slug}
                  onChange={(event) =>
                    setValues({ ...values, slug: event.target.value })
                  }
                />
              </label>
              {hierarchical.has(type) ? (
                <label className="field">
                  <span>Parent</span>
                  <ReferenceParentSelect
                    type={type}
                    options={items}
                    value={values.parent_id}
                    onChange={(value) =>
                      setValues({ ...values, parent_id: value })
                    }
                  />
                </label>
              ) : null}
              {coded.has(type) ? (
                <label className="field">
                  <span>
                    {type === "countries"
                      ? "ISO country code"
                      : type === "currencies"
                        ? "ISO currency code"
                        : "Machine code"}{" "}
                    <RequiredMark />
                  </span>
                  <input
                    maxLength={
                      type === "countries" ? 2 : type === "currencies" ? 3 : 32
                    }
                    value={values.code}
                    onChange={(event) =>
                      setValues({ ...values, code: event.target.value })
                    }
                  />
                </label>
              ) : null}
              {type === "salary-options" ? (
                <label className="field">
                  <span>Sort order</span>
                  <input
                    min={0}
                    max={65535}
                    type="number"
                    value={values.sort_order}
                    onChange={(event) =>
                      setValues({ ...values, sort_order: event.target.value })
                    }
                  />
                </label>
              ) : null}
            </div>
            <div className="button-row">
              <button
                className="button button--primary"
                disabled={mutation.isPending}
                type="submit"
              >
                Create item
              </button>
              <button
                className="button button--secondary"
                onClick={() => setShowCreate(false)}
                type="button"
              >
                Cancel
              </button>
            </div>
            <AdminFormErrors form={createForm} />
          </form>
        </section>
      ) : null}
      <form
        className="filter-bar filter-bar--3"
        noValidate
        onSubmit={draftForm.handleSubmit}
      >
        <label className="filter-bar__search">
          <span>Search</span>
          <input
            placeholder="Name, slug, or code"
            value={draft.search}
            onChange={(event) =>
              setDraft({ ...draft, search: event.target.value })
            }
          />
        </label>
        <label>
          <span>Status</span>
          <ResponsiveSelect
            mobileTitle="Filter by status"
            value={draft.status}
            onChange={(event) =>
              setDraft({ ...draft, status: event.target.value })
            }
          >
            <option value="">All</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </ResponsiveSelect>
        </label>
        <button className="button button--primary" type="submit">
          <Search size={16} /> Apply
        </button>
      </form>
      <AdminFormErrors form={draftForm} />
      {query.isPending ? (
        <LoadingState label="Loading reference data…" />
      ) : query.error ? (
        <ErrorState error={query.error}
          message={query.error.message}
          onRetry={() => void query.refetch()}
        />
      ) : (
        <section className="table-panel reference-collection">
          {items.length ? (
            items.map((item) => (
              <ReferenceEditor
                key={item.id}
                type={type}
                item={item}
                options={[...items, ...(parents.data ?? [])]}
                busy={mutation.isPending}
                onSave={(payload) =>
                  mutation.mutate(() =>
                    referenceDataApi.update(type, item.id, payload),
                  )
                }
                onStatus={() =>
                  mutation.mutate(() =>
                    referenceDataApi.status(
                      type,
                      item.id,
                      item.status !== "active",
                    ),
                  )
                }
                onDelete={() => void inspectDelete(item)}
              />
            ))
          ) : (
            <AdminDataTable emptyIcon={({ industries: Building2, "job-titles": BriefcaseBusiness, skills: Wrench, countries: Globe2, currencies: Coins, "salary-options": Banknote })[type]}
              label="Reference data"
              items={[]}
              rowKey={(item: ReferenceItem) => item.id}
              columns={[]}
              emptyTitle="No items found"
            />
          )}
          <Pagination
            value={query.data?.pagination}
            busy={query.isPlaceholderData}
            onChange={(page) => updateParams({ type, ...filters, page })}
          />
        </section>
      )}
      <ConfirmDialog
        state={pending?.dialog ?? null}
        reason=""
        onReasonChange={() => undefined}
        busy={mutation.isPending}
        onCancel={() => setPending(null)}
        onConfirm={() => {
          if (pending)
            mutation.mutate(() =>
              referenceDataApi.remove(type, pending.item.id),
            );
        }}
      />
    </>
  );
}
