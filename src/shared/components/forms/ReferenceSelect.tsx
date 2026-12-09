import { ChevronDown } from "lucide-react";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiEnvelope } from "@/shared/services/client";
import type { ReferenceItem, ReferenceType } from "@/shared/services/generated/types.gen";
import { useReferenceLabels } from "@/shared/hooks/references/useReferenceLabels";
import { SelectionModal } from "@/shared/components/forms/ResponsiveSelect";
import { CountrySelect } from "@/shared/components/locations/LocationSelect";
import { tr } from "@/i18n";
import { localizedName } from "@/shared/utils/text/localizedName";
import { useT } from "@/i18n/react";

/** Public, paginated selection does not grant catalog-management access. */
export function ReferenceSelect({ type, value, label, required = false, onChange }: { type: ReferenceType; value: string; label: string; required?: boolean; onChange: (value: string) => void }) {
  if (type === "countries") return <CountrySelect value={value} label={label} required={required} onChange={onChange} />;
  return <NamedReferenceSelect type={type} value={value} label={label} required={required} onChange={onChange} />;
}

function NamedReferenceSelect({ type, value, label, required = false, onChange }: { type: ReferenceType; value: string; label: string; required?: boolean; onChange: (value: string) => void }) {
  useT();
  const [open, setOpen] = useState(false);
  const names = useReferenceLabels(type, value ? [Number(value)] : []);
  return <span className="responsive-select responsive-select--remote">
    <button className="responsive-select__trigger" type="button" aria-label={`${label}: ${value ? names.label(Number(value)) : tr("ui:referenceOptions.notSelected")}`} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
      <span>{value ? names.label(Number(value)) : tr("ui:namedReferenceSelect.select", { value: label.toLowerCase() })}</span><ChevronDown size={17} aria-hidden="true" />
    </button>
    {open ? <ReferenceOptions type={type} value={value} label={label} required={required} onClose={() => setOpen(false)} onChange={(next) => { onChange(next); setOpen(false); }} /> : null}
  </span>;
}

function ReferenceOptions({ type, value, label, required, onClose, onChange }: { type: ReferenceType; value: string; label: string; required: boolean; onClose: () => void; onChange: (value: string) => void }) {
  useT();
  const client = useQueryClient();
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [page, setPage] = useState(1);
  useEffect(() => { const timer = setTimeout(() => setDebounced(search.trim()), 300); return () => clearTimeout(timer); }, [search]);
  const query = useQuery({
    queryKey: ["reference-options", type, debounced, page],
    queryFn: ({ signal }) => apiEnvelope<{ items: ReferenceItem[] }>(`/references/${type}?${new URLSearchParams({ search: debounced, page: String(page), per_page: "20" })}`, { signal }),
    staleTime: 5 * 60_000,
  });
  const options = (query.data?.data.items ?? []).map((item) => ({ label: localizedName(item), value: String(item.id) }));
  if (!required && !search) options.unshift({ label: tr("ui:referenceOptions.notSpecified"), value: "" });
  return <SelectionModal title={tr("ui:referenceOptions.select", { value: label.toLowerCase() })} value={value} options={options} onClose={onClose} onSelect={(next) => {
    const item = query.data?.data.items.find((entry) => String(entry.id) === next);
    if (!next && !required) { onChange(""); return; }
    if (item) {
      client.setQueryData(["reference-labels", type, [item.id]], [item]);
      onChange(next);
    }
  }} remote={{ search, onSearch: (next) => { setSearch(next); setPage(1); }, loading: query.isFetching || search.trim() !== debounced, error: query.isError, onRetry: () => void query.refetch(), page, pages: query.data?.meta?.pagination?.last_page ?? 1, total: query.data?.meta?.pagination?.total ?? 0, onPage: setPage }} />;
}
