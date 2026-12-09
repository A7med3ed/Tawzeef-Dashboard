import { ChevronDown, Languages } from "lucide-react";
import { useLocale, useT } from "@/i18n/react";
import { arabicEnabled } from "@/i18n/preference";

export function LanguageSwitcher({
  compact = false,
}: {
  compact?: boolean;
}) {
  const t = useT();
  const { locale, direction, isChanging, changeFailed, setLocale } = useLocale();
  if (!arabicEnabled) return null;
  return (
    <div className="max-w-full">
      <label
        dir={direction}
        className={`inline-flex max-w-full items-center gap-1.5 rounded-lg border border-line bg-canvas px-2 py-1.5 text-xs font-medium text-ink transition-colors hover:border-brand/35 focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/15 ${compact ? "h-10" : "h-11"}`}
      >
        <Languages className="size-4 shrink-0 text-brand" aria-hidden="true" />
        <span className={compact ? "sr-only" : ""}>
          {t("common:language.label")}
        </span>
        <span className="relative flex min-w-0 items-center">
          <select
            aria-label={t("common:language.label")}
            value={locale}
            disabled={isChanging}
            onChange={(event) => {
              void setLocale(event.target.value === "ar" ? "ar" : "en").catch(
                () => {},
              );
            }}
            className={`${compact ? "w-14 pe-5 text-xs" : "max-w-28 pe-5"} min-w-0 cursor-pointer appearance-none bg-transparent py-0.5 text-start focus-visible:outline-none disabled:cursor-wait disabled:opacity-50 [&_option]:bg-canvas [&_option]:text-ink`}
          >
            <option value="en" lang="en" dir="ltr">
              EN
            </option>
            <option value="ar" lang="ar" dir="rtl">
              AR
            </option>
          </select>
          <ChevronDown aria-hidden="true" className="pointer-events-none absolute end-0 size-3.5 text-brand" />
        </span>
      </label>
      <span
        role="status"
        className={changeFailed ? "mt-1 block text-xs text-danger" : "sr-only"}
      >
        {changeFailed
          ? t("common:language.failed")
          : isChanging
            ? t("common:language.loading")
            : ""}
      </span>
    </div>
  );
}
