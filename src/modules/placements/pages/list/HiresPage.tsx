import { useState } from "react";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";
import { AdminPageHeader } from "@/shared/components/layout/AdminPageHeader";
import { ConfirmDialog, type ConfirmDialogState } from "@/shared/components/feedback/ConfirmDialog";
import { ErrorState, LoadingState, SectionLoadingState } from "@/shared/components/feedback/AsyncState";
import { HireAnalytics } from "@/modules/placements/components/analytics/HireAnalytics";
import { HiresTable } from "@/modules/placements/components/hires/HiresTable";
import { OfficesPanel } from "@/modules/placements/components/offices/OfficesPanel";
import { SendToOfficeDialog } from "@/modules/placements/components/send/SendToOfficeDialog";
import { DispatchHistory } from "@/modules/placements/components/history/DispatchHistory";
import { usePlacementsPage } from "@/modules/placements/hooks/usePlacementsPage";
import type { PlacementOffice } from "@/modules/placements/services/placementsApi";

export function HiresPage() {
  useT("placements");
  const page = usePlacementsPage();
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState("");
  const [removing, setRemoving] = useState<PlacementOffice | null>(null);
  const confirmState: ConfirmDialogState | null = removing ? {
    title: tr("placements:offices.deleteTitle"),
    message: tr("placements:offices.deleteMessage", { name: removing.name }),
    confirmLabel: tr("placements:offices.delete"),
    tone: "danger",
  } : null;
  return (
    <>
      <AdminPageHeader eyebrow={tr("placements:page.eyebrow")} title={tr("placements:page.title")} description={tr("placements:page.description")} />
      {notice ? <p className="mb-3 rounded-xl border border-success/20 bg-success/10 p-3 text-xs font-semibold text-success" role="status">{notice}</p> : null}

      {page.analytics.isPending ? <SectionLoadingState layout="metrics" label={tr("placements:analytics.loading")} /> : page.analytics.isError
        ? <ErrorState error={page.analytics.error} message={page.analytics.error.message} onRetry={() => void page.analytics.refetch()} />
        : <HireAnalytics data={page.analytics.data} range={page.range} onRangeChange={page.setRange} />}

      <div className="mt-6">
        {page.hires.isPending ? <LoadingState label={tr("placements:hires.loading")} /> : page.hires.isError
          ? <ErrorState error={page.hires.error} message={page.hires.error.message} onRetry={() => void page.hires.refetch()} />
          : <HiresTable page={page.hires.data} busy={page.hires.isPlaceholderData} filters={page.filters} onFilters={page.applyFilters}
            selected={page.selected} onToggle={page.toggle} onTogglePage={page.togglePage} canManage={page.canManage}
            onSend={() => { setNotice(""); page.send.reset(); setSending(true); }} />}
      </div>

      <section className="dashboard-grid mt-6">
        {page.offices.isPending ? <SectionLoadingState label={tr("placements:offices.loading")} /> : page.offices.isError
          ? <ErrorState error={page.offices.error} message={page.offices.error.message} onRetry={() => void page.offices.refetch()} />
          : <OfficesPanel offices={page.offices.data} canManage={page.canManage} busy={page.saveOffice.isPending || page.deleteOffice.isPending}
            error={page.saveOffice.error} resetError={() => page.saveOffice.reset()}
            onSave={(id, input, done) => page.saveOffice.mutate({ id, input }, { onSuccess: done })}
            onDelete={(office) => { page.deleteOffice.reset(); setRemoving(office); }} />}
        {page.dispatches.isPending ? <SectionLoadingState label={tr("placements:history.loading")} /> : page.dispatches.isError
          ? <ErrorState error={page.dispatches.error} message={page.dispatches.error.message} onRetry={() => void page.dispatches.refetch()} />
          : <DispatchHistory page={page.dispatches.data} busy={page.dispatches.isPlaceholderData} onPage={page.setDispatchPage} />}
      </section>

      {sending && page.offices.data ? <SendToOfficeDialog hires={[...page.selected.values()]} offices={page.offices.data} busy={page.send.isPending}
        error={page.send.error} onRemove={page.toggle} onClose={() => setSending(false)}
        onSend={(officeId, note) => {
          const count = page.selected.size;
          page.send.mutate({ office_id: officeId, application_ids: [...page.selected.keys()], note: note || null, confirmed: true }, {
            onSuccess: (dispatch) => { setSending(false); setNotice(tr("placements:send.sent", { count, email: dispatch.recipient_email })); },
          });
        }} /> : null}

      <ConfirmDialog state={confirmState} reason="" onReasonChange={() => undefined} busy={page.deleteOffice.isPending}
        error={page.deleteOffice.error?.message} onCancel={() => setRemoving(null)}
        onConfirm={() => removing && page.deleteOffice.mutate(removing.id, { onSuccess: () => setRemoving(null) })} />
    </>
  );
}
