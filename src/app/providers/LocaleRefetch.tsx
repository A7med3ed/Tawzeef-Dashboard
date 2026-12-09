import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { useLocale } from "@/i18n/react";

/**
 * The server returns messages and plan names in the request language, so cached
 * responses must be refetched when the language changes.
 */
export function LocaleRefetch() {
  const { locale } = useLocale();
  const client = useQueryClient();
  const previous = useRef(locale);
  useEffect(() => {
    if (previous.current === locale) return;
    previous.current = locale;
    void client.invalidateQueries();
  }, [client, locale]);
  return null;
}
