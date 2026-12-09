import { getLocale } from "@/i18n";

/** Reference/location records carry both names; show the one for the active language. */
export function localizedName(item: { name_en: string; name_ar?: string | null }): string {
  return getLocale() === "ar" && item.name_ar ? item.name_ar : item.name_en;
}
