import { createInstance, type ResourceLanguage } from "i18next";
import { initReactI18next } from "react-i18next";
import resourcesToBackend from "i18next-resources-to-backend";
import {
  arabicEnabled,
  localeStorageKey,
  normalizeLocale,
  persistLocale,
  readPreferredLocale,
  type Locale,
} from "./preference";
import type common from "./locales/en/shared/common.json";

export type TranslationValues = Record<
  string,
  string | number | boolean | null | undefined
>;
// The catalog's generated declaration extends this checked key union as domains migrate.
export type TranslationKey =
  `common:${keyof typeof common}` | import("./keys").CatalogKey;
const englishModules = import.meta.glob<{ default: Record<string, string> }>(
  "./locales/en/**/*.json",
  { eager: true },
);
const modules = import.meta.glob<{ default: Record<string, string> }>(
  "./locales/ar/**/*.json",
);
const arabicModulesByNamespace = Object.fromEntries(
  Object.entries(modules).map(([path, load]) => [
    path.split("/").at(-1)!.replace(".json", ""),
    load,
  ]),
);
const english: ResourceLanguage = Object.fromEntries(
  Object.entries(englishModules).map(([path, value]) => [
    path.split("/").at(-1)!.replace(".json", ""),
    value.default,
  ]),
);
// Utilities and cached UI labels can reference another domain. Preload the small
// split catalog together before committing a switch, without remounting React.
const seen = new Set(Object.keys(english));
const pending = new Map<string, Promise<void>>();
const listeners = new Set<() => void>();
let revision = 0;
let changing = false;
let changeSequence = 0;
let storageListening = false;
let changeError = false;
export const i18n = createInstance();
void i18n
  .use(initReactI18next)
  .use(
    resourcesToBackend((language: string, namespace: string) => {
      const load = arabicModulesByNamespace[namespace];
      if (language !== "ar" || !load)
        return Promise.reject(new Error("Unavailable translation resource"));
      return load().then((result) => result.default);
    }),
  )
  .init({
    lng: "en",
    fallbackLng: "en",
    supportedLngs: ["en", "ar"],
    resources: { en: english },
    partialBundledLanguages: true,
    ns: ["common"],
    defaultNS: "common",
    fallbackNS: "common",
    keySeparator: false,
    returnNull: false,
    initAsync: false,
    interpolation: { escapeValue: false },
    react: { useSuspense: true },
  });

function emit() {
  revision++;
  listeners.forEach((listener) => listener());
}
export function subscribeLocale(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
export function localeSnapshot() {
  return `${getLocale()}:${revision}`;
}
export function getLocale(): Locale {
  return i18n.resolvedLanguage === "ar" || i18n.language === "ar" ? "ar" : "en";
}
export function localeIsChanging() {
  return changing;
}
export function localeChangeFailed() {
  return changeError;
}

export function ensureNamespace(
  namespace: string,
  locale = getLocale(),
): Promise<void> {
  seen.add(namespace);
  if (locale === "en" || i18n.hasResourceBundle(locale, namespace))
    return Promise.resolve();
  const key = `${locale}:${namespace}`;
  let request = pending.get(key);
  if (!request) {
    const load = arabicModulesByNamespace[namespace];
    request = (
      load
        ? load().then((result) => {
            i18n.addResourceBundle(
              locale,
              namespace,
              result.default,
              true,
              true,
            );
          })
        : Promise.reject(new Error("Unavailable translation resource"))
    ).finally(() => {
      pending.delete(key);
    });
    pending.set(key, request);
  }
  return request;
}

function applyDocument(locale: Locale) {
  if (typeof document === "undefined") return;
  document.documentElement.lang = locale;
  document.documentElement.dir = locale === "ar" ? "rtl" : "ltr";
  document.title = tr("common:app.title");
}

export async function setLocale(
  locale: Locale,
  options: { persist?: boolean; allowArabic?: boolean } = {},
): Promise<void> {
  const requested = normalizeLocale(locale);
  if (!requested) throw new Error("Unsupported admin locale");
  const next =
    requested === "ar" && !(options.allowArabic ?? arabicEnabled)
      ? "en"
      : requested;
  const sequence = ++changeSequence;
  changing = true;
  changeError = false;
  emit();
  try {
    await Promise.all(
      [...seen].map((namespace) => ensureNamespace(namespace, next)),
    );
    if (sequence !== changeSequence) return;
    await i18n.changeLanguage(next);
    applyDocument(next);
    if (options.persist !== false) persistLocale(requested);
  } catch (error) {
    if (sequence === changeSequence) changeError = true;
    throw error;
  } finally {
    if (sequence === changeSequence) {
      changing = false;
      emit();
    }
  }
}

export async function initializeLocale() {
  try {
    await setLocale(readPreferredLocale(), { persist: false });
  } catch {
    await setLocale("en", { persist: false });
  }
  if (!storageListening && typeof window !== "undefined") {
    storageListening = true;
    window.addEventListener("storage", (event) => {
      if (event.key !== localeStorageKey) return;
      const locale =
        event.newValue === null
          ? readPreferredLocale(null)
          : normalizeLocale(event.newValue);
      if (locale) void setLocale(locale, { persist: false }).catch(() => {});
    });
  }
}

/** One audited boundary around the runtime string-key API; callers have checked catalog keys. */
export function tr(
  key: TranslationKey,
  values: TranslationValues = {},
): string {
  const translate = i18n.t.bind(i18n) as unknown as (
    key: string,
    options: TranslationValues,
  ) => string;
  return translate(key, values);
}

export {
  localeStorageKey,
  normalizeLocale,
  readPreferredLocale,
  type Locale,
  type TextDirection,
} from "./preference";
