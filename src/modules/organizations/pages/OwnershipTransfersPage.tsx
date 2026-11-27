import { sameListPage } from "@/shared/lib/pageTransition";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRightLeft } from "lucide-react";
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { organizationsApi } from "@/modules/organizations/api/organizationsApi";
import { AdminPageHeader } from "@/shared/components/AdminPageHeader";
import { EmptyState, ErrorState, LoadingState } from "@/shared/components/AsyncState";
import { ConfirmDialog } from "@/shared/components/ConfirmDialog";
import { StatusPill } from "@/shared/components/StatusPill";
import { formatDate } from "@/shared/lib/format";

import { Pagination } from "@/shared/components/Pagination";
import { backendPage } from "@/shared/forms/adminForms";

export function OwnershipTransfersPage() {
  const client = useQueryClient();
  const [params, setParams] = useSearchParams();
  const page = backendPage(params.get("page"));
  const query = useQuery({ queryKey: ["ownership-transfers", { page }], placeholderData: sameListPage(["ownership-transfers", { page }]), queryFn: ({ signal }) => organizationsApi.transfers(page, signal) });
  const [selected, setSelected] = useState<number | null>(null);
  const mutation = useMutation({ mutationFn: organizationsApi.confirmTransfer, onSuccess: async () => { setSelected(null); await client.invalidateQueries({ queryKey: ["ownership-transfers"] }); } });
  return <>
    <AdminPageHeader eyebrow="Governed handoff" title="Ownership transfers" description="Confirm transfers accepted by the target owner. The confirming administrator must be unrelated to the request." actions={<Link className="button button--secondary" to="/admin/organizations"><ArrowLeft size={17} /> Organizations</Link>} />
    
    {query.isPending ? <LoadingState label="Loading ownership transfers…" /> : query.error ? <ErrorState error={query.error} message={query.error.message} onRetry={() => void query.refetch()} /> : <section className="table-panel">
      {query.data.items.length ? <div className="table-scroll"><table><thead><tr><th>Organization</th><th>From owner</th><th>To owner</th><th>Status</th><th>Accepted</th><th>Expires</th><th /></tr></thead><tbody>{query.data.items.map((transfer) => <tr key={transfer.id}><td><Link className="text-link" to={`/admin/organizations/${transfer.organization_id}`}>#{transfer.organization_id}</Link></td><td>{transfer.from_owner_id ?? "—"}</td><td>{transfer.to_owner_id ?? "—"}</td><td><StatusPill value={transfer.status} /></td><td>{formatDate(transfer.target_responded_at, true)}</td><td>{formatDate(transfer.expires_at, true)}</td><td><button className="button button--primary button--small" onClick={() => setSelected(transfer.id)} type="button">Confirm</button></td></tr>)}</tbody></table></div> : <EmptyState icon={ArrowRightLeft} title="No transfers awaiting confirmation" message="Accepted ownership transfers will appear here." />}
      <Pagination busy={query.isPlaceholderData} currentPage={page} value={query.data.pagination} onChange={(next) => { const value = new URLSearchParams(params); value.set("page", String(next)); setParams(value); }} />
    </section>}
    <ConfirmDialog state={selected ? { title: "Confirm ownership transfer?", message: "Ownership changes immediately and the action is permanently audited.", confirmLabel: "Confirm transfer" } : null} reason="" onReasonChange={() => undefined} busy={mutation.isPending} onCancel={() => setSelected(null)} onConfirm={() => { if (selected) mutation.mutate(selected); }} />
  </>;
}
