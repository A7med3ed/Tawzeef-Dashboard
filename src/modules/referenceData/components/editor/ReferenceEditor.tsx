import {
  type ReferenceItem,
  type ReferenceMutation,
  type ReferenceType,
} from "@/modules/referenceData/services/referenceDataApi";
import { StatusPill } from "@/shared/components/records/StatusPill";
import {AdminFormErrors, RequiredMark} from "@/shared/components/forms/AdminFormFields";
import {useAdminForm} from "@/shared/hooks/forms/useAdminForm";
import { Trash2 } from "lucide-react";
import { ReferenceParentSelect } from "@/modules/referenceData/components/hierarchy/ReferenceParentSelect";
import {
  buildPayload,
  coded,
  hierarchical,
  referenceSchema,
} from "@/modules/referenceData/validation/referenceForm";
import { tr } from "@/i18n";
import { useLocale, useT } from "@/i18n/react";

export function ReferenceEditor({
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
  useT();
  const { locale } = useLocale();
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
          <strong>{locale === "ar" ? item.name_ar || item.name_en : item.name_en}</strong>
          <small>
            {locale === "ar" ? item.name_en : item.name_ar} · <bdi dir="ltr">{item.slug}</bdi>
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
            <span>{tr("referenceData:referenceEditor.englishName")}{" "}<RequiredMark />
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
            <span>{tr("referenceData:referenceEditor.arabicName")}{" "}<RequiredMark />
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
            <span>{tr("referenceData:referenceEditor.slug")}</span>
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
              <span>{tr("referenceData:referenceEditor.parent")}</span>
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
              <span>{tr("referenceData:referenceEditor.code")}{" "}<RequiredMark />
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
              <span>{tr("referenceData:referenceEditor.sortOrder")}</span>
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
          >{tr("referenceData:referenceEditor.save")}</button>
          <button
            className="button button--secondary button--small"
            disabled={busy}
            onClick={onStatus}
            type="button"
          >
            {item.status === "active" ? tr("referenceData:referenceEditor.deactivate") : tr("referenceData:referenceEditor.activate")}
          </button>
          <button
            className="button button--danger button--small"
            disabled={busy}
            onClick={onDelete}
            type="button"
          >
            <Trash2 size={14} />{" "}{tr("referenceData:referenceEditor.delete")}</button>
        </div>
        <AdminFormErrors form={editorForm} />
      </form>
    </details>
  );
}
