import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { useLocationCatalog, locationSearch } from "@/shared/services/locations/locationCatalog";
import { SelectionModal } from "@/shared/components/forms/ResponsiveSelect";
import { tr } from "@/i18n";
import { localizedName } from "@/shared/utils/text/localizedName";
import { useT } from "@/i18n/react";

type Props = { value: string; onChange: (value: string) => void; label?: string; required?: boolean };
export function CountrySelect(props: Props) {
  useT();
  return <LocationSelect {...props} kind="country" label={props.label ?? tr("ui:countrySelect.country")} />;
}
export function RegionSelect(props: Props & { countryId?: string | number | null }) {
  useT();
  // Remount only the region picker when country changes, never its parent draft.
  return <LocationSelect key={String(props.countryId ?? "")} {...props} kind="region" label={props.label ?? tr("ui:regionSelect.governorateRegion")} />;
}
function LocationSelect({ kind, countryId, value, onChange, label, required = false }: Props & { kind: "country" | "region"; label: string; countryId?: string | number | null }) {
  useT();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const query = useLocationCatalog(open || Boolean(kind === "country" ? value : countryId));
  const country = query.data?.countries.find((item) => item.id === Number(countryId));
  const countries = (query.data?.countries ?? []).filter((item) => item.status === "active");
  const regions = (query.data?.cities ?? []).filter((item) => item.country_id === Number(countryId) && item.status === "active");
  const choices = (kind === "country" ? countries.map((item) => ({ value: String(item.id), label: localizedName(item), arabic: item.name_ar })) :
    regions.map((item) => ({ value: item.name_en, label: localizedName(item), arabic: item.name_ar })));
  const selected = choices.find((item) => item.value === value || kind === "region" && item.arabic === value);
  const matches = choices.filter((item) => locationSearch(item.label + "|" + item.arabic).includes(locationSearch(search)));
  const pages = Math.max(1, Math.ceil(matches.length / 20));
  const currentPage = Math.min(page, pages);
  const options = matches.slice((currentPage - 1) * 20, currentPage * 20).map(({ value, label }) => ({ value, label }));
  if (!required && !search && currentPage === 1) options.unshift({ value: "", label: tr("ui:locationSelect.notSpecified") });
  const disabled = kind === "region" && (!countryId || Boolean(query.data && !country));
  const caption = selected?.label ?? (value ? (kind === "region" ? value : tr("ui:countryFilterValue.previouslySavedCountry")) : disabled ? tr("ui:locationSelect.selectCountryFirst") : tr("ui:locationSelect.select", { value: label.toLowerCase() }));
  return <span className="responsive-select responsive-select--remote">
    <span className="flex min-w-0 items-center gap-1">
    <button type="button" className="responsive-select__trigger disabled:cursor-not-allowed disabled:opacity-60" aria-label={`${label}: ${value ? caption : tr("ui:referenceOptions.notSelected")}`} aria-haspopup="dialog" aria-expanded={open} disabled={disabled}
      title={kind === "region" && countryId && query.data && !country ? tr("ui:locationSelect.theSavedCountryIsUnavailableFor") : undefined}
      onClick={() => { setSearch(""); setPage(1); setOpen(true); }}>
      <span dir="auto">{caption}</span><ChevronDown size={17} aria-hidden="true" />
    </button>
    {value && !required ? <button type="button" className="text-link shrink-0 rounded-md px-1.5 text-xs" aria-label={tr("ui:locationSelect.clear_5f31a4", { value: label.toLowerCase() })} onClick={() => onChange("")}>{tr("ui:locationSelect.clear")}</button> : null}
    </span>
    {open ? <SelectionModal title={tr("ui:locationSelect.select", { value: label.toLowerCase() })} value={value} options={options} onClose={() => setOpen(false)} onSelect={(next) => { onChange(next); setOpen(false); }}
      remote={{ search, onSearch: (next) => { setSearch(next); setPage(1); }, page: currentPage, pages, total: matches.length, onPage: setPage,
        loading: query.isPending, error: query.isError, onRetry: () => void query.refetch() }} /> : null}
  </span>;
}
