import { useLocationCatalog } from "@/shared/services/locations/locationCatalog";

/** Display only: unknown/legacy strings stay verbatim and mutation values never change. */
export function LocationText({ countryId, value, fallback = "Not provided" }: { countryId?: number | null; value?: string | null; fallback?: string }) {
  const query = useLocationCatalog(Boolean(countryId));
  const country = query.data?.countries.find((item) => item.id === countryId);
  const region = query.data?.cities.find((item) => item.country_id === countryId && (item.name_en === value || item.name_ar === value));
  return <span dir="auto">{[region?.name_en ?? value, country?.name_en].filter(Boolean).join(" · ") || fallback}</span>;
}

