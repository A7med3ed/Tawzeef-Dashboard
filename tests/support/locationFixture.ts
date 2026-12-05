import type { LocationCatalog, ReferenceItem } from "@/shared/services/generated/types.gen";

export const locationFixture: LocationCatalog = {
  countries: [
    [1, "EG", "Egypt", "مصر"], [2, "SA", "Saudi Arabia", "السعودية"], [4, "DZ", "Algeria", "الجزائر"],
  ].map(([id, code, en, ar]) => ({ id, code, name_en: en, name_ar: ar, status: "active", slug: String(code).toLowerCase(), parent_id: null, sort_order: null, created_at: null }) as ReferenceItem),
  cities: [
    { id: 1, country_id: 1, name_en: "Cairo", name_ar: "القاهرة" },
    { id: 2, country_id: 1, name_en: "Dakahlia", name_ar: "الدقهلية" },
    { id: 3, country_id: 2, name_en: "Riyadh", name_ar: "الرياض" },
    ...Array.from({ length: 69 }, (_, index) => ({ id: index + 100, country_id: 4, name_en: `Region ${index + 1}`, name_ar: `المنطقة ${index + 1}` })),
  ].map((item) => ({ ...item, administrative_code: `TEST-${item.id}`, slug: `region-${item.id}`, location_type: "administrative_region", status: "active", is_capital: false })),
};

