import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAdminSession } from "@/modules/auth/context/sessionContext";
import {
  billingApi,
  type BillingPlan,
  type BillingPlanUpdate,
} from "@/modules/billing/services/billingApi";
import { useAdminForm } from "@/shared/hooks/forms/useAdminForm";
import { CurrencySelect } from "@/shared/components/forms/CurrencySelect";
import * as yup from "yup";
import { tr } from "@/i18n";
import { fieldLabel, type FieldLabel } from "@/shared/validation/filters/filterSchema";
import { useLocale, useT } from "@/i18n/react";
import { minorUnitsInput } from "@/shared/utils/money/minorUnits";

const field =
  "w-full rounded-lg border border-line-strong bg-canvas px-3 py-2 text-sm text-ink outline-none transition focus:border-brand focus:ring-2 focus:ring-brand-soft disabled:cursor-not-allowed disabled:bg-surface disabled:text-ink-muted";
const label = "grid gap-1 text-sm font-medium text-ink";
const hint = "text-xs font-normal text-ink-muted";
const errorText = "text-xs font-normal text-danger";

type Values = {
  name: string;
  description: string;
  name_ar: string;
  description_ar: string;
  monthly_price: string;
  currency: string;
  recommended: boolean;
  enabled: boolean;
  active_vacancies: string;
  team_members: string;
  applications_per_vacancy: string;
  vacancy_duration_days: string;
  support: "basic" | "priority";
  team_roles: boolean;
  cv_ranking: boolean;
  cv_explanations: boolean;
};

const toValues = (plan: BillingPlan): Values => ({
  name: plan.name,
  description: plan.description,
  name_ar: plan.name_ar,
  description_ar: plan.description_ar,
  monthly_price: String(plan.monthly_price),
  currency: (plan.currency ?? plan.price_rows[0]?.currency ?? "").toUpperCase(),
  recommended: plan.recommended,
  enabled: plan.enabled,
  active_vacancies: String(plan.active_vacancies),
  team_members: String(plan.team_members),
  applications_per_vacancy:
    plan.applications_per_vacancy === null ? "" : String(plan.applications_per_vacancy),
  vacancy_duration_days:
    plan.vacancy_duration_days === null ? "" : String(plan.vacancy_duration_days),
  support: plan.support,
  team_roles: plan.team_roles,
  cv_ranking: plan.cv_ranking,
  cv_explanations: plan.cv_explanations,
});

const whole = (label: FieldLabel, min: number, max: number) =>
  yup
    .number()
    .typeError(() => tr("billing:whole.mustBeAWholeNumber", { name: fieldLabel(label) }))
    .integer(() => tr("billing:whole.mustBeAWholeNumber", { name: fieldLabel(label) }))
    .min(min, () => tr("billing:whole.mustBeAtLeast", { name: fieldLabel(label), min: min }))
    .max(max, () => tr("billing:whole.mustBeAtMost", { name: fieldLabel(label), max: max }))
    .required(() => tr("billing:whole.isRequired", { name: fieldLabel(label) }));
const optionalWhole = (label: FieldLabel, min: number, max: number) =>
  yup
    .number()
    .transform((value, original) => (original === "" ? null : value))
    .nullable()
    .typeError(() => tr("billing:optionalWhole.mustBeAWholeNumberOr", { name: fieldLabel(label) }))
    .integer(() => tr("billing:optionalWhole.mustBeAWholeNumber", { name: fieldLabel(label) }))
    .min(min, () => tr("billing:optionalWhole.mustBeAtLeast", { name: fieldLabel(label), min: min }))
    .max(max, () => tr("billing:optionalWhole.mustBeAtMost", { name: fieldLabel(label), max: max }));

const schemaFor = (plan: BillingPlan) =>
  yup.object({
    name: yup.string().trim().min(2, () => tr("billing:schemaFor.nameNeedsAtLeast2Characters")).max(60, () => tr("billing:schemaFor.nameIsTooLong")).required(() => tr("billing:schemaFor.nameIsRequired")),
    description: yup.string().trim().min(2, () => tr("billing:schemaFor.descriptionNeedsAtLeast2Characters")).max(200, () => tr("billing:schemaFor.descriptionIsTooLong")).required(() => tr("billing:schemaFor.descriptionIsRequired")),
    name_ar: yup.string().trim().min(2, () => tr("billing:schemaFor.nameNeedsAtLeast2Characters")).max(60, () => tr("billing:schemaFor.nameIsTooLong")).required(() => tr("billing:schemaFor.nameIsRequired")),
    description_ar: yup.string().trim().min(2, () => tr("billing:schemaFor.descriptionNeedsAtLeast2Characters")).max(200, () => tr("billing:schemaFor.descriptionIsTooLong")).required(() => tr("billing:schemaFor.descriptionIsRequired")),
    monthly_price: plan.free
      ? yup.number().oneOf([0], () => tr("billing:schemaFor.theFreePlanStaysFree"))
      : whole(() => tr("billing:planEditorCard.price"), 1, 100000),
    active_vacancies: whole(() => tr("billing:planEditorCard.activeVacancies"), 1, 10000),
    team_members: whole(() => tr("billing:planEditorCard.teamMembers"), 0, 10000),
    applications_per_vacancy: optionalWhole(() => tr("billing:planEditorCard.applicationsPerVacancy"), 1, 1000000),
    vacancy_duration_days: optionalWhole(() => tr("billing:planEditorCard.vacancyDuration"), 1, 365),
    cv_explanations: yup.boolean().when("cv_ranking", {
      is: false,
      then: (rule) => rule.oneOf([false], () => tr("billing:schemaFor.aiExplanationsNeedAiCvRanking")),
    }),
  });

const toPayload = (values: Values): BillingPlanUpdate => ({
  name: values.name.trim(),
  description: values.description.trim(),
  name_ar: values.name_ar.trim(),
  description_ar: values.description_ar.trim(),
  monthly_price: Number(values.monthly_price),
  ...(values.currency ? { currency: values.currency } : {}),
  recommended: values.recommended,
  enabled: values.enabled,
  active_vacancies: Number(values.active_vacancies),
  team_members: Number(values.team_members),
  applications_per_vacancy: values.applications_per_vacancy === "" ? null : Number(values.applications_per_vacancy),
  vacancy_duration_days: values.vacancy_duration_days === "" ? null : Number(values.vacancy_duration_days),
  support: values.support,
  team_roles: values.team_roles,
  cv_ranking: values.cv_ranking,
  cv_explanations: values.cv_explanations,
});

function Toggle({ id, checked, disabled, onChange, title, description }: { id: string; checked: boolean; disabled?: boolean; onChange: (value: boolean) => void; title: string; description: string }) {
  return (
    <label htmlFor={id} className={`flex h-full items-start gap-3 rounded-xl border border-line bg-canvas p-3.5 transition-colors ${disabled ? "opacity-60" : "cursor-pointer hover:border-brand/40 has-[:checked]:border-brand/40 has-[:checked]:bg-brand-soft/40"}`}>
      <input id={id} type="checkbox" className="mt-1 size-4 accent-brand" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />
      <span className="grid gap-0.5 text-sm font-medium text-ink">
        {title}
        <small className={hint}>{description}</small>
      </span>
    </label>
  );
}

export function PlanEditorCard({ plan }: { plan: BillingPlan }) {
  useT();
  const { locale } = useLocale();
  const { can } = useAdminSession();
  const client = useQueryClient();
  const editable = can("billing.manage");
  const mutation = useMutation({
    mutationFn: (values: Values) => billingApi.updatePlan(plan.id, toPayload(values)),
    onSuccess: async (saved) => {
      form.resetForm({ values: toValues(saved) });
      await client.invalidateQueries({ queryKey: ["admin-billing-plans"] });
    },
  });
  const form = useAdminForm<Values>({
    initialValues: toValues(plan),
    enableReinitialize: true,
    validationSchema: schemaFor(plan),
    onSubmit: (values) => mutation.mutateAsync(values).then(() => undefined, () => undefined),
  });
  const v = form.values;
  const err = (name: keyof Values) => {
    const message = form.errors[name];
    return (form.touched[name] || form.submitCount > 0) && typeof message === "string" ? <small className={errorText}>{message}</small> : null;
  };
  const currency = v.currency || plan.price_rows[0]?.currency?.toUpperCase();
  const bind = (name: keyof Values) => ({ id: `${plan.id}-${name}`, name, value: String(v[name]), onChange: form.handleChange, onBlur: form.handleBlur, disabled: !editable });
  const setFlag = (name: "recommended" | "enabled" | "team_roles" | "cv_ranking" | "cv_explanations", value: boolean) => {
    void form.setFieldValue(name, value);
    if (name === "cv_ranking" && !value) void form.setFieldValue("cv_explanations", false);
  };

  // One labelled field: the label line reserves two lines so inputs in a row always line up,
  // and the hint/error sit under the input.
  const numberField = (name: keyof Values, text: string, help?: string, extra: Record<string, unknown> = {}) => (
    <label className="flex min-w-0 flex-col gap-1.5" htmlFor={`${plan.id}-${name}`}>
      <span className="flex min-h-10 items-end text-sm font-medium leading-5 text-ink">{text}</span>
      <input className={field} type="number" step={1} inputMode="numeric" {...bind(name)} {...extra} />
      {help ? <small className={hint}>{help}</small> : null}
      {err(name)}
    </label>
  );

  return (
    <form onSubmit={form.handleSubmit} noValidate className="grid gap-6 rounded-2xl border border-line bg-canvas p-5 shadow-sm sm:p-6" aria-labelledby={`${plan.id}-title`}>
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-4">
        <div className="grid min-w-0 gap-1.5">
          <h2 id={`${plan.id}-title`} className="font-display text-xl text-ink">{locale === "ar" && plan.name_ar ? plan.name_ar : plan.name}</h2>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
            <span>{tr("billing:planEditorCard.planKey")} <code className="rounded bg-surface px-1.5 py-0.5">{plan.id}</code></span>
            <span aria-hidden="true">·</span>
            <span>{tr("billing:planEditorCard.paidSubscribers", { count: plan.paid_subscribers })}</span>
            <span aria-hidden="true">·</span>
            <span>{plan.customized ? tr("billing:planEditorCard.customised") : tr("billing:planEditorCard.defaultSettings")}</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs font-semibold">
          {plan.free ? <span className="rounded-full bg-surface px-3 py-1 text-ink-muted">{tr("billing:planEditorCard.freePlan")}</span> : null}
          {v.recommended ? <span className="rounded-full bg-brand-soft px-3 py-1 text-brand-dark">{tr("billing:planEditorCard.recommended")}</span> : null}
          <span className={`rounded-full px-3 py-1 ${v.enabled ? "bg-success-soft text-status-positive-ink" : "bg-danger-soft text-status-negative-ink"}`}>{v.enabled ? tr("billing:planEditorCard.enabled") : tr("billing:planEditorCard.disabled")}</span>
        </div>
      </header>

      <section className="grid gap-4" aria-labelledby={`${plan.id}-details`}>
        <h3 id={`${plan.id}-details`} className="text-sm font-semibold text-ink">{tr("billing:planEditorCard.detailsAndPrice")}</h3>
        <div className="grid gap-4 md:grid-cols-2">
          <label className={label} htmlFor={`${plan.id}-name`}>{tr("billing:planEditorCard.name")}<input className={field} dir="ltr" lang="en" {...bind("name")} />{err("name")}</label>
          <label className={label} htmlFor={`${plan.id}-name_ar`}>{tr("billing:planEditorCard.nameArabic")}<input className={field} dir="rtl" lang="ar" {...bind("name_ar")} />{err("name_ar")}</label>
          <label className={label} htmlFor={`${plan.id}-monthly_price`}>{tr("billing:planEditorCard.pricePer30Days", { value: currency ? ` (${currency})` : "" })}
            <input className={field} type="number" min={plan.free ? 0 : 1} step={1} inputMode="numeric" {...bind("monthly_price")} disabled={!editable || plan.free} />
            <small className={hint}>{plan.free ? tr("billing:planEditorCard.theFreePlanAlwaysCostsNothing") : tr("billing:planEditorCard.wholeCurrencyUnitsExistingPaidPeriods")}</small>
            {err("monthly_price")}
          </label>
          {plan.free ? null : <div className={label}>{tr("billing:planEditorCard.currency")}
            <CurrencySelect label={tr("billing:planEditorCard.currency")} value={v.currency} disabled={!editable} onChange={(code) => void form.setFieldValue("currency", code)} />
            {err("currency")}
          </div>}
          <label className={label} htmlFor={`${plan.id}-support`}>{tr("billing:planEditorCard.supportLevel")}
            <select className={field} {...bind("support")}>
              <option value="basic">{tr("billing:planEditorCard.basic")}</option>
              <option value="priority">{tr("billing:planEditorCard.priority")}</option>
            </select>
          </label>
          <label className={label} htmlFor={`${plan.id}-description`}>{tr("billing:planEditorCard.description")}<textarea className={`${field} min-h-24 resize-y`} rows={3} dir="ltr" lang="en" {...bind("description")} />{err("description")}</label>
          <label className={label} htmlFor={`${plan.id}-description_ar`}>{tr("billing:planEditorCard.descriptionArabic")}<textarea className={`${field} min-h-24 resize-y`} rows={3} dir="rtl" lang="ar" {...bind("description_ar")} />{err("description_ar")}</label>
        </div>
      </section>

      <fieldset className="grid gap-4 border-t border-line pt-5">
        <legend className="float-start mb-1 w-full text-sm font-semibold text-ink">{tr("billing:planEditorCard.limits")}</legend>
        <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2 xl:grid-cols-4">
          {numberField("active_vacancies", tr("billing:planEditorCard.activeVacancies"), undefined, { min: 1 })}
          {numberField("team_members", tr("billing:planEditorCard.teamMembers"), tr("billing:planEditorCard.seatsBesidesTheOwner"), { min: 0 })}
          {numberField("applications_per_vacancy", tr("billing:planEditorCard.applicationsPerVacancy"), tr("billing:planEditorCard.leaveEmptyForUnlimited"), { min: 1, placeholder: tr("billing:planEditorCard.unlimited") })}
          {numberField("vacancy_duration_days", tr("billing:planEditorCard.fixedVacancyDurationDays"), tr("billing:planEditorCard.leaveEmptyToLetCompaniesPick"), { min: 1, placeholder: tr("billing:planEditorCard.companyChooses") })}
        </div>
      </fieldset>

      <fieldset className="grid gap-4 border-t border-line pt-5">
        <legend className="float-start mb-1 w-full text-sm font-semibold text-ink">{tr("billing:planEditorCard.featuresAndAvailability")}</legend>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          <Toggle id={`${plan.id}-team_roles`} checked={v.team_roles} disabled={!editable || plan.free} onChange={(value) => setFlag("team_roles", value)} title={tr("billing:planEditorCard.teamRoles")} description={plan.free ? tr("billing:planEditorCard.notAvailableOnTheFreePlan") : tr("billing:planEditorCard.ownersCanAssignRolesToTeam")} />
          <Toggle id={`${plan.id}-cv_ranking`} checked={v.cv_ranking} disabled={!editable} onChange={(value) => setFlag("cv_ranking", value)} title={tr("billing:planEditorCard.aiCvRanking")} description={tr("billing:planEditorCard.ranksApplicantsByHowWellTheir")} />
          <Toggle id={`${plan.id}-cv_explanations`} checked={v.cv_explanations} disabled={!editable || !v.cv_ranking} onChange={(value) => setFlag("cv_explanations", value)} title={tr("billing:planEditorCard.aiRankingExplanations")} description={tr("billing:planEditorCard.showsWhyEachCandidateWasRanked")} />
          <Toggle id={`${plan.id}-recommended`} checked={v.recommended} disabled={!editable} onChange={(value) => setFlag("recommended", value)} title={tr("billing:planEditorCard.recommendedBadge")} description={tr("billing:planEditorCard.onlyOnePlanCanBeRecommended")} />
          <Toggle id={`${plan.id}-enabled`} checked={v.enabled} disabled={!editable || plan.free} onChange={(value) => setFlag("enabled", value)} title={tr("billing:planEditorCard.availableForPurchase")} description={plan.free ? tr("billing:planEditorCard.theFreePlanIsAlwaysAvailable") : tr("billing:planEditorCard.whenOffThePlanIsHidden")} />
        </div>
        {err("cv_explanations")}
      </fieldset>

      {plan.price_rows.length ? (
        <details className="rounded-lg bg-surface p-3 text-xs text-ink-muted">
          <summary className="cursor-pointer font-medium text-ink">{tr("billing:planEditorCard.paymentPriceRowsKeptInSync", { length: plan.price_rows.length })}</summary>
          <ul className="mt-2 grid gap-1">
            {plan.price_rows.map((row) => (
              <li key={`${row.provider}-${row.currency}-${row.provider_price_id ?? "none"}`}>
                {row.provider} · {minorUnitsInput(row.unit_amount, row.currency)} {row.currency.toUpperCase()}{row.provider_price_id ? ` · ${row.provider_price_id}` : ""}
              </li>
            ))}
          </ul>
        </details>
      ) : null}

      {mutation.error ? <p role="alert" className="rounded-lg bg-danger-soft p-3 text-sm text-status-negative-ink">{mutation.error.message}</p> : null}
      {mutation.isSuccess && !form.dirty ? <p role="status" className="rounded-lg bg-success-soft p-3 text-sm text-status-positive-ink">{tr("billing:planEditorCard.planSavedCompaniesSeeTheChange")}</p> : null}

      {editable ? (
        <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
          <button type="button" className="button button--secondary" disabled={!form.dirty || mutation.isPending} onClick={() => { form.resetForm(); mutation.reset(); }}>{tr("billing:planEditorCard.reset")}</button>
          <button type="submit" className="button button--primary" disabled={!form.dirty || mutation.isPending}>{mutation.isPending ? tr("billing:planEditorCard.saving") : tr("billing:planEditorCard.savePlan")}</button>
        </div>
      ) : (
        <p className="text-xs text-ink-muted">{tr("billing:planEditorCard.youCanViewPlansButNeed")}</p>
      )}
    </form>
  );
}
