import { useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import type { Namespace } from "./keys";
import {
  ensureNamespace,
  getLocale,
  i18n,
  localeChangeFailed,
  localeIsChanging,
  localeSnapshot,
  setLocale,
  subscribeLocale,
  tr,
} from "./index";

export function useLocale() {
  useSyncExternalStore(subscribeLocale, localeSnapshot, () => "en:0");
  const locale = getLocale();
  return {
    locale,
    direction: locale === "ar" ? ("rtl" as const) : ("ltr" as const),
    isChanging: localeIsChanging(),
    changeFailed: localeChangeFailed(),
    setLocale,
  };
}

export function useT(namespace: Namespace = "common") {
  const { locale } = useLocale();
  // Remember English-mounted namespaces before preloading a language change.
  // This keeps mounted forms out of Suspense during a switch.
  if (locale === "en") void ensureNamespace(namespace, locale);
  useTranslation(namespace);
  if (locale === "ar" && !i18n.hasResourceBundle(locale, namespace))
    throw ensureNamespace(namespace, locale);
  return tr;
}
