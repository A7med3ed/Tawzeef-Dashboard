import { formatNumber } from "@/i18n/format";
import { sameListPage } from "@/shared/utils/pagination/pageTransition";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, RefreshCw } from "lucide-react";
import { apiUrl } from "@/shared/services/client";
import type { AdminSponsoredAd } from "@/shared/services/generated/types.gen";
import { AdminPageHeader } from "@/shared/components/layout/AdminPageHeader";
import { ConfirmDialog } from "@/shared/components/feedback/ConfirmDialog";
import { ErrorState, SectionLoadingState } from "@/shared/components/feedback/AsyncState";
import { Pagination } from "@/shared/components/data/Pagination";
import { StatusPill } from "@/shared/components/records/StatusPill";
import {formatDate} from "@/shared/utils/dates/formatDate";
import {humanize} from "@/shared/utils/text/humanize";
import { adsApi, placements, errorMessages, type AdAction } from "../../services/adsApi";
import { CampaignEditor } from "@/modules/ads/components/campaigns/CampaignEditor";
import { CampaignPreview } from "@/modules/ads/components/campaigns/CampaignPreview";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

const actions = () => ({
  approve: [tr("ads:adsPage.approveSchedule"), tr("ads:adsPage.approveMessage")],
  pause: [tr("ads:adsPage.pause"), tr("ads:adsPage.pauseMessage")],
  resume: [tr("ads:adsPage.resume"), tr("ads:adsPage.resumeMessage")],
  archive: [tr("ads:adsPage.removeFromRotation"), tr("ads:adsPage.archiveMessage")],
}) satisfies Record<AdAction, [string, string]>;

function availableActions(ad: AdminSponsoredAd): AdAction[] {
  switch (ad.display_status) {
    case "draft": return ["approve", "archive"];
    case "scheduled":
    case "active": return ["pause", "archive"];
    case "paused": return ["resume", "archive"];
    case "ended": return ["archive"];
    case "archived": return [];
  }
}

export function AdsPage() {
  useT();
  const client = useQueryClient();
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string>();
  const [editor, setEditor] = useState<{ existing: AdminSponsoredAd | null } | null>(null);
  const [confirm, setConfirm] = useState<{ ad: AdminSponsoredAd; action: AdAction } | null>(null);
  const [reason, setReason] = useState("");
  const [notice, setNotice] = useState("");
  const list = useQuery({
    queryKey: ["sponsored-ads", { page }],
    placeholderData: sameListPage(["sponsored-ads", { page }]),
    queryFn: ({ signal }) => adsApi.list(page, signal),
  });
  const control = useMutation({
    mutationFn: ({ ad, action }: NonNullable<typeof confirm>) => adsApi.control(ad, action, reason.trim()),
    onSuccess: () => {
      setConfirm(null);
      setNotice(tr("ads:adsPage.campaignUpdated"));
      return client.invalidateQueries({ queryKey: ["sponsored-ads"] });
    },
  });
  const selected = list.data?.data.items.find((ad) => ad.id === selectedId);

  return (
    <div className="grid min-w-0 gap-4">
      <AdminPageHeader title={tr("ads:adsPage.ads")} description={tr("ads:adsPage.reviewAndScheduleSponsoredCardsAcross")}
        actions={<div className="flex flex-wrap gap-2">
          <button type="button" className="button button--secondary" onClick={() => void list.refetch()} disabled={list.isFetching}><RefreshCw size={16} />{" "}{tr("ads:adsPage.refreshCampaigns")}</button>
          <button type="button" className="button button--primary" onClick={() => setEditor({ existing: null })} disabled={Boolean(editor)}><Plus size={18} />{" "}{tr("ads:adsPage.newCampaign")}</button>
        </div>} />
      {notice ? <p role="status" className="panel grid min-w-0 gap-4">{notice}</p> : null}
      {editor ? <CampaignEditor
        key={editor.existing?.id ?? "new"}
        existing={editor.existing}
        onCancel={() => setEditor(null)}
        onSaved={(ad) => {
          setEditor(null);
          if (!editor.existing) setPage(1);
          setSelectedId(ad.id);
          setNotice(tr("ads:adsPage.draftSavedReviewThePreviewBefore"));
          void client.invalidateQueries({ queryKey: ["sponsored-ads"] });
        }}
      /> : null}
      {selected && !editor ? (
        <section className="panel grid min-w-0 gap-4" aria-label={tr("ads:adsPage.selectedCampaign")}>
          <h2>{selected.title_en}</h2>
          <p className="muted">{tr("ads:adsPage.to", { label: placements[selected.placement].label, value: humanize(selected.display_status), value2: formatDate(selected.starts_at, true), value3: formatDate(selected.ends_at, true) })}</p>
          <p className="[overflow-wrap:anywhere]"><strong>{tr("ads:adsPage.destination")}</strong> <bdi>{selected.destination_url}</bdi></p>
          <CampaignPreview creative={selected} image={selected.image_path ? apiUrl(selected.image_path) : undefined} />
          <div className="flex flex-wrap gap-2">
            {["draft", "paused", "ended"].includes(selected.display_status) ? (
              <button className="button button--secondary" type="button" onClick={() => setEditor({ existing: selected })}>{tr("ads:adsPage.editDraft")}</button>
            ) : null}
            {availableActions(selected).map((action) => (
              <button key={action} className={action === "approve" ? "button button--primary" : "button button--secondary"} type="button" onClick={() => {
                control.reset();
                setReason("");
                setConfirm({ ad: selected, action });
              }}>{actions()[action][0]}</button>
            ))}
          </div>
        </section>
      ) : null}
      <section className="panel grid min-w-0 gap-4">
        <h2>{tr("ads:adsPage.campaigns")}</h2>
        <p className="muted">{tr("ads:adsPage.impressionsAndClicksCountAtMost")}</p>
        {list.isPending ? <SectionLoadingState label={tr("ads:adsPage.loadingCampaigns")} /> : list.error ? (
          <ErrorState error={list.error} message={list.error.message} onRetry={() => void list.refetch()} />
        ) : list.data?.data.items.length ? (
          <>
            <div className="table-scroll">
              <table>
                <caption className="sr-only">{tr("ads:adsPage.sponsoredCampaigns")}</caption>
                <thead><tr><th>{tr("ads:adsPage.campaign")}</th><th>{tr("ads:adsPage.placement")}</th><th>{tr("ads:adsPage.status")}</th><th>{tr("ads:adsPage.impressions")}</th><th>{tr("ads:adsPage.clicks")}</th><th>{tr("ads:adsPage.action")}</th></tr></thead>
                <tbody>
                  {list.data.data.items.map((ad) => (
                    <tr key={ad.id}>
                      <td><strong>{ad.title_en}</strong><small className="report-cell-caption">{ad.advertiser}</small></td>
                      <td>{placements[ad.placement].label}</td>
                      <td><StatusPill value={ad.display_status} /></td>
                      <td>{formatNumber(ad.impressions)}</td>
                      <td>{formatNumber(ad.clicks)}</td>
                      <td><button className="button button--secondary" type="button" disabled={Boolean(editor)} onClick={() => setSelectedId(ad.id)}>{tr("ads:adsPage.review")}</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : <p>{tr("ads:adsPage.noAdCampaignsYet")}</p>}
        {!list.error ? <Pagination busy={list.isPlaceholderData} currentPage={page} value={list.data?.meta?.pagination} onChange={(next) => { setSelectedId(undefined); setPage(next); }} /> : null}
      </section>
      <ConfirmDialog
        state={confirm ? {
          title: actions()[confirm.action][0] + "?",
          message: actions()[confirm.action][1],
          confirmLabel: actions()[confirm.action][0],
          requireReason: true,
          tone: confirm.action === "archive" ? "danger" : "primary",
        } : null}
        reason={reason}
        onReasonChange={setReason}
        busy={control.isPending}
        confirmDisabled={reason.trim().length < 3}
        onCancel={() => setConfirm(null)}
        onConfirm={() => { if (confirm && !control.isPending) control.mutate(confirm); }}
        error={errorMessages(control.error)[0] ?? control.error?.message}
      />
    </div>
  );
}
