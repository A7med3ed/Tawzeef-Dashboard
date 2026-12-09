import { type ReferenceItem } from "@/modules/referenceData/services/referenceDataApi";
import { AdminDataTable } from "@/shared/components/data/AdminDataTable";
import { AdminPageHeader } from "@/shared/components/layout/AdminPageHeader";
import { ErrorState, LoadingState } from "@/shared/components/feedback/AsyncState";
import { ConfirmDialog } from "@/shared/components/feedback/ConfirmDialog";
import { HorizontalSelectionRow } from "@/shared/components/navigation/HorizontalSelectionRow";
import { Pagination } from "@/shared/components/data/Pagination";
import { ResponsiveSelect } from "@/shared/components/forms/ResponsiveSelect";
import {AdminFormErrors, RequiredMark} from "@/shared/components/forms/AdminFormFields";
import {humanize} from "@/shared/utils/text/humanize";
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
import { ReferenceEditor } from "@/modules/referenceData/components/editor/ReferenceEditor";
import { ReferenceParentSelect } from "@/modules/referenceData/components/hierarchy/ReferenceParentSelect";
import { useReferenceDataPage } from "../../hooks/useReferenceDataPage";
import { coded, hierarchical } from "../../validation/referenceForm";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";
export function ReferenceDataPage() {
  useT();
  const {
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
  } = useReferenceDataPage();
  if (!type)
    return (
      <>
        <AdminPageHeader
          eyebrow={tr("referenceData:referenceDataPage.systemTaxonomy")}
          title={tr("referenceData:referenceDataPage.referenceData")}
          description={tr("referenceData:referenceDataPage.yourAccountDoesNotIncludeA")}
        />
        <ErrorState message={tr("referenceData:referenceDataPage.noReferenceDataCollectionIsAvailable")} />
      </>
    );
  return (
    <>
      <AdminPageHeader
        eyebrow={tr("referenceData:referenceDataPage.systemTaxonomy")}
        title={tr("referenceData:referenceDataPage.referenceData")}
        filters={filters}

        actions={
          <button
            className="button button--primary"
            onClick={() => setShowCreate((open) => !open)}
            type="button"
          >
            <Plus size={16} />{" "}{tr("referenceData:referenceDataPage.addItem")}</button>
        }
      />
      <HorizontalSelectionRow
        selection={type}
        className="detail-tabs reference-tabs"
        role="tablist"
      >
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
        <p className={feedback === tr("referenceData:useReferenceDataPage.changesSaved") ? "notice" : "form-error"}>
          {feedback}
        </p>
      ) : null}
      {showCreate ? (
        <section className="panel catalog-create">
          <h2>{tr("referenceData:referenceDataPage.addItem_a781f4", { value: humanize(type) })}</h2>
          <form noValidate onSubmit={createForm.handleSubmit}>
            <div className="form-grid">
              <label className="field">
                <span>{tr("referenceData:referenceDataPage.englishName")}{" "}<RequiredMark />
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
                <span>{tr("referenceData:referenceDataPage.arabicName")}{" "}<RequiredMark />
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
                <span>{tr("referenceData:referenceDataPage.slugOptional")}</span>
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
                  <span>{tr("referenceData:referenceDataPage.parent")}</span>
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
                      ? tr("referenceData:referenceDataPage.isoCountryCode")
                      : type === "currencies"
                        ? tr("referenceData:referenceDataPage.isoCurrencyCode")
                        : tr("referenceData:referenceDataPage.machineCode")}{" "}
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
                  <span>{tr("referenceData:referenceDataPage.sortOrder")}</span>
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
                disabled={busy}
                type="submit"
              >{tr("referenceData:referenceDataPage.createItem")}</button>
              <button
                className="button button--secondary"
                onClick={() => setShowCreate(false)}
                type="button"
              >{tr("referenceData:referenceDataPage.cancel")}</button>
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
          <span>{tr("referenceData:referenceDataPage.search")}</span>
          <input
            placeholder={tr("referenceData:referenceDataPage.nameSlugOrCode")}
            value={draft.search}
            onChange={(event) =>
              setDraft({ ...draft, search: event.target.value })
            }
          />
        </label>
        <label>
          <span>{tr("referenceData:referenceDataPage.status")}</span>
          <ResponsiveSelect
            mobileTitle={tr("referenceData:referenceDataPage.filterByStatus")}
            value={draft.status}
            onChange={(event) =>
              setDraft({ ...draft, status: event.target.value })
            }
          >
            <option value="">{tr("referenceData:referenceDataPage.all")}</option>
            <option value="active">{tr("referenceData:referenceDataPage.active")}</option>
            <option value="inactive">{tr("referenceData:referenceDataPage.inactive")}</option>
          </ResponsiveSelect>
        </label>
        <button className="button button--primary" type="submit">
          <Search size={16} />{" "}{tr("referenceData:referenceDataPage.apply")}</button>
      </form>
      <AdminFormErrors form={draftForm} />
      {query.isPending ? (
        <LoadingState label={tr("referenceData:referenceDataPage.loadingReferenceData")} />
      ) : query.error ? (
        <ErrorState
          error={query.error}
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
                busy={busy}
                onSave={(payload) => saveItem(item, payload)}
                onStatus={() => toggleStatus(item)}
                onDelete={() => void inspectDelete(item)}
              />
            ))
          ) : (
            <AdminDataTable
              emptyIcon={
                {
                  industries: Building2,
                  "job-titles": BriefcaseBusiness,
                  skills: Wrench,
                  countries: Globe2,
                  currencies: Coins,
                  "salary-options": Banknote,
                }[type]
              }
              label={tr("referenceData:referenceDataPage.referenceData")}
              items={[]}
              rowKey={(item: ReferenceItem) => item.id}
              columns={[]}
              emptyTitle={tr("referenceData:referenceDataPage.noItemsFound")}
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
        busy={busy}
        onCancel={() => setPending(null)}
        onConfirm={confirmDelete}
      />
    </>
  );
}
