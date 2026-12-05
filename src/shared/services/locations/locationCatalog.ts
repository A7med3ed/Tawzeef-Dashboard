import { queryOptions, useQuery } from "@tanstack/react-query";
import { apiClient } from "@/shared/services/client";
import type { LocationCatalog } from "@/shared/services/generated/types.gen";

export const arabCountryCodes = ["AE", "BH", "DZ", "DJ", "EG", "IQ", "JO", "KM", "KW", "LB", "LY", "MA", "MR", "OM", "PS", "QA", "SA", "SD", "SO", "SY", "TN", "YE"];
export const locationCatalogKey = ["location-catalog", "administrative-arab-v2"] as const;
export const locationCatalogOptions = queryOptions({
  queryKey: locationCatalogKey,
  queryFn: async ({ signal }) => {
    const data = await apiClient<LocationCatalog>("/references/locations?catalog=administrative-v2", { signal, suppressUnauthorizedEvent: true });
    if (!Array.isArray(data?.countries) || !Array.isArray(data?.cities) || data.countries.length > 22 || data.cities.length > 500) throw new Error("Invalid location catalog.");
    const ids = new Set(data.countries.map((country) => country.id));
    if (ids.size !== data.countries.length || data.countries.some((country) => !country.code || !arabCountryCodes.includes(country.code) || !Number.isSafeInteger(country.id) || country.id <= 0 || !country.name_en || !country.name_ar) ||
      data.cities.some((region) => !Number.isSafeInteger(region.id) || region.id <= 0 || !ids.has(region.country_id) || region.location_type !== "administrative_region" || !region.administrative_code || !region.name_en || !region.name_ar)) throw new Error("Invalid country/region relationships.");
    return data;
  },
  staleTime: 60 * 60_000, gcTime: 60 * 60_000, retry: 1,
});
export function useLocationCatalog(enabled = true) {
  return useQuery({ ...locationCatalogOptions, enabled });
}
export const locationSearch = (value: string) => value.normalize("NFKD").replace(/[\u0300-\u036f\u064b-\u065f]/g, "").toLowerCase().trim();
