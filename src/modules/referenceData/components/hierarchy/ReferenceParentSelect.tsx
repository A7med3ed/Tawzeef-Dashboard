import { ChevronDown } from "lucide-react";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { SelectionModal } from "@/shared/components/forms/ResponsiveSelect";
import {
  referenceDataApi,
  type ReferenceType,
  type ReferenceItem,
} from "@/modules/referenceData/services/referenceDataApi";
import { tr } from "@/i18n";
import { localizedName } from "@/shared/utils/text/localizedName";
import { useT } from "@/i18n/react";

export function ReferenceParentSelect({
  type,
  value,
  options,
  excludeId,
  onChange,
}: {
  type: ReferenceType;
  value: string;
  options: ReferenceItem[];
  excludeId?: number;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const client = useQueryClient();
  const selected = useQuery({
    queryKey: ["reference-data", type, "selection", value],
    queryFn: () => Promise.resolve(null as ReferenceItem | null),
    initialData: null as ReferenceItem | null,
    enabled: false,
  });
  const label =
    (() => { const found = options.find((item) => String(item.id) === value); return found ? localizedName(found) : undefined; })() ??
    (selected.data ? localizedName(selected.data) : undefined) ??
    (value ? tr("referenceData:referenceParentSelect.parentNumber", { value }) : tr("referenceData:parentOptions.topLevel"));
  return (
    <span className="responsive-select responsive-select--remote">
      <button
        className="responsive-select__trigger"
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <span>{label}</span>
        <ChevronDown size={17} aria-hidden="true" />
      </button>
      {open ? (
        <ParentOptions
          type={type}
          value={value}
          excludeId={excludeId}
          onClose={() => setOpen(false)}
          onSelect={(item) => {
            if (item)
              client.setQueryData(
                ["reference-data", type, "selection", String(item.id)],
                item,
              );
            onChange(item ? String(item.id) : "");
            setOpen(false);
          }}
        />
      ) : null}
    </span>
  );
}

function ParentOptions({
  type,
  value,
  excludeId,
  onClose,
  onSelect,
}: {
  type: ReferenceType;
  value: string;
  excludeId?: number;
  onClose: () => void;
  onSelect: (item: ReferenceItem | null) => void;
}) {
  useT();
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timer);
  }, [search]);
  const query = useQuery({
    queryKey: ["reference-data", type, "options", debouncedSearch, page],
    queryFn: ({ signal }) =>
      referenceDataApi.list(type, { search: debouncedSearch, page }, signal),
    staleTime: 30 * 60_000,
  });
  const options = (query.data?.items ?? []).map((item) => ({
    label: localizedName(item),
    value: String(item.id),
    disabled: item.id === excludeId,
  }));
  if (!search)
    options.unshift({ label: tr("referenceData:parentOptions.topLevel"), value: "", disabled: false });
  return (
    <SelectionModal
      title={tr("referenceData:parentOptions.selectParentItem")}
      value={value}
      options={options}
      onClose={onClose}
      onSelect={(next) => {
        const item = query.data?.items.find(
          (entry) => String(entry.id) === next,
        );
        if (!next || item) onSelect(item ?? null);
      }}
      remote={{
        search,
        onSearch: (next) => {
          setSearch(next);
          setPage(1);
        },
        loading: query.isLoading || search !== debouncedSearch,
        error: query.isError,
        onRetry: () => void query.refetch(),
        page,
        pages: query.data?.pagination?.last_page ?? 1,
        total: query.data?.pagination?.total ?? 0,
        onPage: setPage,
      }}
    />
  );
}
