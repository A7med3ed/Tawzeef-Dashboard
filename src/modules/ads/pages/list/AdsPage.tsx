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
import "../../ads.css";

const actions = {
  approve: ["Approve & schedule", "This creative can appear in the selected placement during its schedule."],
  pause: ["Pause", "This campaign will stop appearing on customer pages."],
  resume: ["Resume", "This campaign will be eligible again within its original schedule."],
  archive: ["Remove from rotation", "This removes the campaign from rotation and retains its metrics and history."],
} satisfies Record<AdAction, [string, string]>;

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
      setNotice("Campaign updated.");
      return client.invalidateQueries({ queryKey: ["sponsored-ads"] });
    },
  });
  const selected = list.data?.data.items.find((ad) => ad.id === selectedId);

  return (
    <div className="ads-workspace">
      <AdminPageHeader title="Ads" description="Review and schedule sponsored cards across the jobseeker and employer workspaces."
        actions={<div className="flex flex-wrap gap-2">
          <button type="button" className="button button--secondary" onClick={() => void list.refetch()} disabled={list.isFetching}><RefreshCw size={16} /> Refresh campaigns</button>
          <button type="button" className="button button--primary" onClick={() => setEditor({ existing: null })} disabled={Boolean(editor)}><Plus size={18} /> New campaign</button>
        </div>} />
      {notice ? <p role="status" className="panel ads-section">{notice}</p> : null}
      {editor ? <CampaignEditor
        key={editor.existing?.id ?? "new"}
        existing={editor.existing}
        onCancel={() => setEditor(null)}
        onSaved={(ad) => {
          setEditor(null);
          if (!editor.existing) setPage(1);
          setSelectedId(ad.id);
          setNotice("Draft saved. Review the preview before approving it.");
          void client.invalidateQueries({ queryKey: ["sponsored-ads"] });
        }}
      /> : null}
      {selected && !editor ? (
        <section className="panel ads-section" aria-label="Selected campaign">
          <h2>{selected.title_en}</h2>
          <p className="muted">{placements[selected.placement].label} · {humanize(selected.display_status)} · {formatDate(selected.starts_at, true)} to {formatDate(selected.ends_at, true)}</p>
          <p className="ads-destination"><strong>Destination</strong> <bdi>{selected.destination_url}</bdi></p>
          <CampaignPreview creative={selected} image={selected.image_path ? apiUrl(selected.image_path) : undefined} />
          <div className="flex flex-wrap gap-2">
            {["draft", "paused", "ended"].includes(selected.display_status) ? (
              <button className="button button--secondary" type="button" onClick={() => setEditor({ existing: selected })}>Edit draft</button>
            ) : null}
            {availableActions(selected).map((action) => (
              <button key={action} className={action === "approve" ? "button button--primary" : "button button--secondary"} type="button" onClick={() => {
                control.reset();
                setReason("");
                setConfirm({ ad: selected, action });
              }}>{actions[action][0]}</button>
            ))}
          </div>
        </section>
      ) : null}
      <section className="panel ads-section">
        <h2>Campaigns</h2>
        <p className="muted">Impressions and clicks count at most once per signed-in account per campaign per UTC day. The latest approved campaign takes precedence when dates overlap.</p>
        {list.isPending ? <SectionLoadingState label="Loading campaigns…" /> : list.error ? (
          <ErrorState error={list.error} message={list.error.message} onRetry={() => void list.refetch()} />
        ) : list.data?.data.items.length ? (
          <>
            <div className="table-scroll">
              <table>
                <caption className="sr-only">Sponsored campaigns</caption>
                <thead><tr><th>Campaign</th><th>Placement</th><th>Status</th><th>Impressions</th><th>Clicks</th><th>Action</th></tr></thead>
                <tbody>
                  {list.data.data.items.map((ad) => (
                    <tr key={ad.id}>
                      <td><strong>{ad.title_en}</strong><small className="report-cell-caption">{ad.advertiser}</small></td>
                      <td>{placements[ad.placement].label}</td>
                      <td><StatusPill value={ad.display_status} /></td>
                      <td>{ad.impressions.toLocaleString()}</td>
                      <td>{ad.clicks.toLocaleString()}</td>
                      <td><button className="button button--secondary" type="button" disabled={Boolean(editor)} onClick={() => setSelectedId(ad.id)}>Review</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : <p>No ad campaigns yet.</p>}
        {!list.error ? <Pagination busy={list.isPlaceholderData} currentPage={page} value={list.data?.meta?.pagination} onChange={(next) => { setSelectedId(undefined); setPage(next); }} /> : null}
      </section>
      <ConfirmDialog
        state={confirm ? {
          title: actions[confirm.action][0] + "?",
          message: actions[confirm.action][1],
          confirmLabel: actions[confirm.action][0],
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
