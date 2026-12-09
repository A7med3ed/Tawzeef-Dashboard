import { X } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import {humanize} from "@/shared/utils/text/humanize";
import { useLocationCatalog } from "@/shared/services/locations/locationCatalog";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

const labels = (): Record<string, string> => ({ job_id: tr("ui:activeFilters.job"), organization_id: tr("ui:activeFilters.organization"), candidate_id: tr("ui:activeFilters.candidate"), user_id: tr("ui:activeFilters.user"), requester_id: tr("ui:activeFilters.requester"), assignee_id: tr("ui:activeFilters.assignee"), requester_type: tr("ui:activeFilters.requesterType"), scope: tr("ui:activeFilters.scope"), applied_from: tr("ui:activeFilters.appliedFrom"), applied_to: tr("ui:activeFilters.appliedTo"), verification_status: tr("ui:activeFilters.verification"), lifecycle_status: tr("ui:activeFilters.lifecycle"), trusted: tr("ui:activeFilters.trust") });

function filterValue(key: string, value: unknown) {
  if (key === "trusted") return String(value) === "1" || String(value) === "true" ? tr("ui:activeFilters.trusted") : tr("ui:activeFilters.standard");
  if (key.endsWith("_id") || ["search", "city", "applied_from", "applied_to"].includes(key)) return String(value);
  if (value === "restricted") return tr("ui:activeFilters.suspendedBlocked");
  return humanize(String(value));
}

export function ActiveFilters({ filters }: { filters: Record<string, unknown> }) {
  useT();
  const [params, setParams] = useSearchParams();
  const filterLabels = { ...labels(), country_id: tr("ui:activeFilters.country"), city: tr("ui:activeFilters.governorateRegion") };
  const active = Object.entries(filters).filter(([key, value]) => !["page", "per_page", "sort", "direction", "view", "tab"].includes(key) && value !== "" && value !== null && value !== undefined);
  if (!active.length) return null;
  const remove = (keys: string[]) => {
    const next = new URLSearchParams(params);
    keys.forEach((key) => next.delete(key));
    if (keys.includes("country_id")) next.delete("city");
    next.delete("page");
    setParams(next);
  };
  return <section className="active-filters" aria-label={tr("ui:activeFilters.appliedFilters")}>
    <span>{tr("ui:activeFilters.filteredBy")}</span>
    {active.map(([key, value]) => <button type="button" key={key} onClick={() => remove([key])} aria-label={tr("ui:activeFilters.removeFilter", { value: filterLabels[key as keyof typeof filterLabels] ?? humanize(key) })}>
      {filterLabels[key as keyof typeof filterLabels] ?? humanize(key)}: {key === "country_id" ? <CountryFilterValue id={Number(value)} /> : filterValue(key, value)}<X size={13} aria-hidden="true" />
    </button>)}
    <button type="button" className="active-filters__clear" onClick={() => remove(active.map(([key]) => key))}>{tr("ui:activeFilters.clearFilters")}</button>
  </section>;
}

function CountryFilterValue({ id }: { id: number }) {
  useT();
  const catalog = useLocationCatalog();
  const country = catalog.data?.countries.find((item) => item.id === id);
  return <>{country?.name_en ?? (catalog.isPending ? tr("ui:countryFilterValue.loadingCountry") : tr("ui:countryFilterValue.previouslySavedCountry"))}</>;
}
