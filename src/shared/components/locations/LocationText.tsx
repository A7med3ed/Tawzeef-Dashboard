import { useLocationCatalog } from "@/shared/services/locations/locationCatalog";
import { tr } from "@/i18n";
import { localizedName } from "@/shared/utils/text/localizedName";
import { useT } from "@/i18n/react";

/** Display only: unknown/legacy strings stay verbatim and mutation values never change. */
export function LocationText({ countryId, value, fallback }: { countryId?: number | null; value?: string | null; fallback?: string }) {
  useT();
  const query = useLocationCatalog(Boolean(countryId));
  const country = query.data?.countries.find((item) => item.id === countryId);
  const region = query.data?.cities.find((item) => item.country_id === countryId && (item.name_en === value || item.name_ar === value));
  return <span dir="auto">{[region ? localizedName(region) : value, country ? localizedName(country) : undefined].filter(Boolean).join(" · ") || (fallback ?? tr("ui:locationText.notProvided"))}</span>;
}

