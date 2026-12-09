export type Locale = "en" | "ar";
export type TextDirection = "ltr" | "rtl";
export const localeStorageKey = "landaskab.admin.locale.v1";
export const arabicEnabled =
  import.meta.env.DEV ||
  import.meta.env.VITE_ADMIN_ARABIC_ENABLED !== "false";

export function normalizeLocale(value: unknown): Locale | null {
  if (typeof value !== "string") return null;
  const code = value.trim().toLowerCase().split(/[-_]/)[0];
  return code === "ar" || code === "arabic"
    ? "ar"
    : code === "en" || code === "english"
      ? "en"
      : null;
}

export function browserStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** Administrators start in English; a saved choice always wins. */
export function readPreferredLocale(storage = browserStorage()): Locale {
  try {
    return normalizeLocale(storage?.getItem(localeStorageKey)) ?? "en";
  } catch {
    /* Blocked storage must never prevent sign-in. */
    return "en";
  }
}

export function persistLocale(locale: Locale) {
  try {
    browserStorage()?.setItem(localeStorageKey, locale);
  } catch {
    /* In-memory switching still works. */
  }
}
