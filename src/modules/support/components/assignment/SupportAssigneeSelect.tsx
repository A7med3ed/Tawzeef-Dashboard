import { ChevronDown } from "lucide-react";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supportApi } from "@/modules/support/services/supportApi";
import { supportQueryKeys } from "@/modules/support/services/queryKeys";
import { SelectionModal } from "@/shared/components/forms/ResponsiveSelect";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";


export function SupportAssigneeSelect({ value, onChange, label = tr("support:supportInboxPage.assignee"), emptyLabel = tr("support:supportAssigneeSelect.allStaff"), initialLabel, disabled = false }: { value: string; onChange: (value: string) => void; label?: string; emptyLabel?: string; initialLabel?: string; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const [names, setNames] = useState<Record<string, string>>({});
  const name = value ? names[value] ?? initialLabel ?? tr("support:supportAssigneeSelect.staffNumber", { value }) : emptyLabel;
  return <span className="responsive-select responsive-select--remote">
    <button className="responsive-select__trigger" aria-label={`${label}: ${name}`} aria-haspopup="dialog" aria-expanded={open} disabled={disabled} onClick={() => setOpen(true)} type="button"><span>{name}</span><ChevronDown size={17} aria-hidden="true" /></button>
    {open ? <AssigneeOptions value={value} emptyLabel={emptyLabel} onClose={() => setOpen(false)} onChange={(id, name) => { setNames((previous) => ({ ...previous, [id]: name })); onChange(id); setOpen(false); }} /> : null}
  </span>;
}

function AssigneeOptions({ value, emptyLabel, onClose, onChange }: { value: string; emptyLabel: string; onClose: () => void; onChange: (id: string, name: string) => void }) {
  useT();
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [page, setPage] = useState(1);
  useEffect(() => { const timer = setTimeout(() => setDebounced(search.trim()), 300); return () => clearTimeout(timer); }, [search]);
  const query = useQuery({ queryKey: supportQueryKeys.assignees(debounced, page), queryFn: ({ signal }) => supportApi.assignees(debounced, page, signal), staleTime: 60_000 });
  const options = (query.data?.items ?? []).map((user) => ({ value: String(user.id), label: `${user.first_name} ${user.last_name}` }));
  if (!search) options.unshift({ value: "", label: emptyLabel });
  return <SelectionModal title={tr("support:assigneeOptions.selectSupportAssignee")} value={value} options={options} onClose={onClose} onSelect={(id) => { const option = options.find((entry) => entry.value === id); if (option) onChange(id, option.label); }} remote={{ search, onSearch: (value) => { setSearch(value); setPage(1); }, loading: query.isFetching || search.trim() !== debounced, error: query.isError, onRetry: () => void query.refetch(), page, pages: query.data?.pagination?.last_page ?? 1, total: query.data?.pagination?.total ?? 0, onPage: setPage }} />;
}
