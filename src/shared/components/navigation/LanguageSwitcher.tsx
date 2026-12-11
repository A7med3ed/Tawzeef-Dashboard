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
        className={`inline-flex max-w-full items-center gap-1.5 rounded-lg border border-line bg-canvas py-1.5 text-xs font-medium text-ink transition-colors hover:border-brand/35 has-[select:focus-visible]:border-brand has-[select:focus-visible]:ring-2 has-[select:focus-visible]:ring-brand/15 ${compact ? "h-9 gap-1 px-1.5 sm:h-10 sm:px-2" : "h-11 px-2"}`}
      >
        <Languages className="size-4 shrink-0 text-brand" aria-hidden="true" />
        <span className={compact ? "sr-only" : ""}>
          {t("common:language.label")}
        </span>
        <span className="relative flex min-w-0 items-center">
          {/* Global form-field select styles (border, fixed height, focus outline) must not apply inside this
              pill: they drew a field box and left a lasting focus outline after a mouse choice. Keyboard
              focus is still shown on the pill through has-[select:focus-visible]. */}
          <select
            aria-label={t("common:language.label")}
            value={locale}
            disabled={isChanging}
            onChange={(event) => {
              void setLocale(event.target.value === "ar" ? "ar" : "en").catch(
                () => {},
              );
            }}
            className={`${compact ? "w-10 text-xs" : "max-w-28"} h-auto min-h-0 min-w-0 cursor-pointer appearance-none rounded-none border-0 bg-transparent py-0.5 ps-0 pe-5 text-start shadow-none outline-none focus:border-transparent focus:outline-none disabled:cursor-wait disabled:opacity-50 [&_option]:bg-canvas [&_option]:text-ink`}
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
