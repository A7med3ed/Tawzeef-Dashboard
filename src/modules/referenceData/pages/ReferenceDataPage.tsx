import { sameListPage } from "@/shared/lib/pageTransition";
import { HorizontalSelectionRow } from "@/shared/components/HorizontalSelectionRow";
import * as yup from "yup";
import { Pagination } from "@/shared/components/Pagination";
import {
  useAdminForm,
  AdminFormErrors,
  RequiredMark,
  requiredText,
  positiveId,
  filterSchema,
  backendPage,
} from "@/shared/forms/adminForms";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { arabCountryCodes, locationCatalogKey } from "@/shared/api/locationCatalog";
import { Database, Plus, Search, Trash2, Building2, BriefcaseBusiness, Wrench, Globe2, Coins, Banknote } from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useAdminSession } from "@/modules/auth/context/sessionContext";
import {
  referenceDataApi,
  referenceTypes,
  type ReferenceItem,
  type ReferenceMutation,
  type ReferenceType,
} from "@/modules/referenceData/api/referenceDataApi";
import { AdminDataTable } from "@/shared/components/AdminDataTable";
import { AdminPageHeader } from "@/shared/components/AdminPageHeader";
import { ErrorState, LoadingState } from "@/shared/components/AsyncState";
import {
  ConfirmDialog,
  type ConfirmDialogState,
} from "@/shared/components/ConfirmDialog";
import { ResponsiveSelect } from "@/shared/components/ResponsiveSelect";
import { ReferenceParentSelect } from "../components/ReferenceParentSelect";
import { StatusPill } from "@/shared/components/StatusPill";
import { humanize } from "@/shared/lib/format";

const permissions: Record<ReferenceType, string> = {
  industries: "industries.manage",
  "job-titles": "job_titles.manage",
  skills: "skills.manage",
  countries: "countries.manage",
  currencies: "currencies.manage",
  "salary-options": "salary_options.manage",
};
const hierarchical = new Set<ReferenceType>(["industries", "job-titles"]);
const coded = new Set<ReferenceType>([
  "countries",
  "currencies",
  "salary-options",
]);

function referenceSchema(type?: ReferenceType) {
  const nameLimit = type && coded.has(type) ? 150 : 255;
  const code =
    type === "countries"
      ? requiredText("ISO country code", 2)
          .length(2, "Use a two-letter ISO country code.")
          .matches(/^[a-zA-Z]{2}$/, "Use a two-letter ISO country code.")
          .test("arab-country", "Only Arab-country codes are supported.", (value) => !value || arabCountryCodes.includes(value.toUpperCase()))
      : type === "currencies"
        ? requiredText("ISO currency code", 3)
            .length(3, "Use a three-letter ISO currency code.")
            .matches(/^[a-zA-Z]{3}$/, "Use a three-letter ISO currency code.")
        : type === "salary-options"
          ? requiredText("Machine code", 32).matches(
              /^[a-z][a-z0-9_]*$/,
              "Use lowercase letters, numbers and underscores for the machine code.",
            )
          : yup.string();
  return yup.object({
    name_en: requiredText("English name", nameLimit),
    name_ar: requiredText("Arabic name", nameLimit),
    slug: yup
      .string()
      .max(180)
      .matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
        message: "Use lowercase letters, numbers and hyphens for the slug.",
        excludeEmptyString: true,
      }),
    status: yup.string().oneOf(["active", "inactive"]).required(),
    parent_id: positiveId("Parent"),
    code,
    sort_order:
      type === "salary-options"
        ? yup
            .number()
            .integer()
            .min(0)
            .max(65535)
            .required("Sort order is required.")
        : yup.string(),
  });
}

function buildPayload(
  type: ReferenceType,
  values: {
    name_en: string;
    name_ar: string;
    slug: string;
    status: string;
    parent_id: string;
    code: string;
    sort_order: string;
  },
): ReferenceMutation {
  const payload: ReferenceMutation = {
    name_en: values.name_en.trim(),
    name_ar: values.name_ar.trim(),
    status: values.status,
  };
  if (values.slug.trim()) payload.slug = values.slug.trim();
  if (hierarchical.has(type))
    payload.parent_id = values.parent_id ? Number(values.parent_id) : null;
  if (coded.has(type)) payload.code = values.code.trim();
  if (type === "salary-options")
    payload.sort_order = values.sort_order ? Number(values.sort_order) : 0;
  return payload;
}

function ReferenceEditor({
  type,
  item,
  options,
  busy,
  onSave,
  onStatus,
  onDelete,
}: {
  type: ReferenceType;
  item: ReferenceItem;
  options: ReferenceItem[];
  busy: boolean;
  onSave: (payload: ReferenceMutation) => void;
  onStatus: () => void;
  onDelete: () => void;
}) {
  const editorForm = useAdminForm({
    initialValues: {
      name_en: item.name_en,
      name_ar: item.name_ar,
      slug: item.slug,
      status: item.status,
      parent_id: item.parent_id ? String(item.parent_id) : "",
      code: item.code ?? "",
      sort_order: item.sort_order === null ? "0" : String(item.sort_order),
    },
    enableReinitialize: true,
    validationSchema: referenceSchema(type),
    onSubmit: (values) => onSave(buildPayload(type, values)),
  });
  const { values, setValues } = editorForm;
  return (
    <details className="reference-row">
      <summary>
        <span>
          <strong>{item.name_en}</strong>
          <small>
            {item.name_ar} · {item.slug}
          </small>
        </span>
        <span>
          {item.code ? <code>{item.code}</code> : null}
          <StatusPill value={item.status} />
        </span>
      </summary>
      <form
        noValidate
        onSubmit={editorForm.handleSubmit}
        className="reference-row__editor"
      >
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
            <span>Slug</span>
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
                options={options}
                excludeId={item.id}
                value={values.parent_id}
                onChange={(value) => setValues({ ...values, parent_id: value })}
              />
            </label>
          ) : null}
          {coded.has(type) ? (
            <label className="field">
              <span>
                Code <RequiredMark />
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
        <div className="button-row button-row--wrap">
          <button
            className="button button--primary button--small"
            disabled={busy}
            type="submit"
          >
            Save
          </button>
          <button
            className="button button--secondary button--small"
            disabled={busy}
            onClick={onStatus}
            type="button"
          >
            {item.status === "active" ? "Deactivate" : "Activate"}
          </button>
          <button
            className="button button--danger button--small"
            disabled={busy}
            onClick={onDelete}
            type="button"
          >
            <Trash2 size={14} /> Delete
          </button>
        </div>
        <AdminFormErrors form={editorForm} />
      </form>
    </details>
  );
}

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
