import { ResponsiveSelect } from "@/shared/components/forms/ResponsiveSelect";
import { useCurrencyOptions } from "@/shared/hooks/references/useCurrencyOptions";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

/** Picks the ISO currency a price is charged in. The current value stays selectable even before the list loads. */
export function CurrencySelect({ value, label, disabled = false, onChange }: { value: string; label: string; disabled?: boolean; onChange: (code: string) => void }) {
  useT();
  const currencies = useCurrencyOptions();
  const options = currencies.data ?? [];
  const known = options.some((option) => option.code === value);
  return <ResponsiveSelect aria-label={label} mobileTitle={label} value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)}>
    {value && !known ? <option value={value}>{value}</option> : null}
    {!value ? <option value="">{currencies.isPending ? tr("ui:currencySelect.loading") : tr("ui:currencySelect.choose")}</option> : null}
    {options.map((option) => <option key={option.code} value={option.code}>{option.label}</option>)}
  </ResponsiveSelect>;
}
