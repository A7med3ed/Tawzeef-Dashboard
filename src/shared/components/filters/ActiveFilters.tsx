import { X } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import {humanize} from "@/shared/utils/text/humanize";
import { useLocationCatalog } from "@/shared/services/locations/locationCatalog";

const labels: Record<string, string> = { job_id: "Job", organization_id: "Organization", candidate_id: "Candidate", user_id: "User", requester_id: "Requester", assignee_id: "Assignee", requester_type: "Requester type", scope: "Scope", applied_from: "Applied from", applied_to: "Applied to", verification_status: "Verification", lifecycle_status: "Lifecycle", trusted: "Trust" };

function filterValue(key: string, value: unknown) {
  if (key === "trusted") return String(value) === "1" || String(value) === "true" ? "Trusted" : "Standard";
  if (key.endsWith("_id") || ["search", "city", "applied_from", "applied_to"].includes(key)) return String(value);
  if (value === "restricted") return "Suspended / blocked";
  return humanize(String(value));
}

export function ActiveFilters({ filters }: { filters: Record<string, unknown> }) {
  const [params, setParams] = useSearchParams();
  const filterLabels = { ...labels, country_id: "Country", city: "Governorate / region" };
  const active = Object.entries(filters).filter(([key, value]) => !["page", "per_page", "sort", "direction", "view", "tab"].includes(key) && value !== "" && value !== null && value !== undefined);
  if (!active.length) return null;
  const remove = (keys: string[]) => {
    const next = new URLSearchParams(params);
    keys.forEach((key) => next.delete(key));
    if (keys.includes("country_id")) next.delete("city");
    next.delete("page");
    setParams(next);
  };
  return <section className="active-filters" aria-label="Applied filters">
    <span>Filtered by</span>
    {active.map(([key, value]) => <button type="button" key={key} onClick={() => remove([key])} aria-label={`Remove ${filterLabels[key as keyof typeof filterLabels] ?? humanize(key)} filter`}>
      {filterLabels[key as keyof typeof filterLabels] ?? humanize(key)}: {key === "country_id" ? <CountryFilterValue id={Number(value)} /> : filterValue(key, value)}<X size={13} aria-hidden="true" />
    </button>)}
    <button type="button" className="active-filters__clear" onClick={() => remove(active.map(([key]) => key))}>Clear filters</button>
  </section>;
}

function CountryFilterValue({ id }: { id: number }) {
  const catalog = useLocationCatalog();
  const country = catalog.data?.countries.find((item) => item.id === id);
  return <>{country?.name_en ?? (catalog.isPending ? "Loading country…" : "Previously saved country")}</>;
}
