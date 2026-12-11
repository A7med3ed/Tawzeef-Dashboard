import { formatNumber } from "@/i18n/format";
import { sameListPage } from "@/shared/utils/pagination/pageTransition";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BarChart3, CalendarClock, CheckCircle2, Eye, FilePenLine, Megaphone, MousePointerClick, Pencil, Plus, RefreshCw, X } from "lucide-react";
import { apiUrl } from "@/shared/services/client";
import type { AdminSponsoredAd } from "@/shared/services/generated/types.gen";
import { AdminPageHeader } from "@/shared/components/layout/AdminPageHeader";
import { ConfirmDialog } from "@/shared/components/feedback/ConfirmDialog";
import { ErrorState, SectionLoadingState } from "@/shared/components/feedback/AsyncState";
import { Pagination } from "@/shared/components/data/Pagination";
import { StatusPill } from "@/shared/components/records/StatusPill";
import { formatDate } from "@/shared/utils/dates/formatDate";
import { adsApi, placements, errorMessages, type AdAction } from "../../services/adsApi";
import { CampaignEditor } from "@/modules/ads/components/campaigns/CampaignEditor";
import { CampaignPreview } from "@/modules/ads/components/campaigns/CampaignPreview";
import { tr } from "@/i18n";
import { useLocale, useT } from "@/i18n/react";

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

function clickRate(ad: Pick<AdminSponsoredAd, "impressions" | "clicks">) {
  if (!ad.impressions) return "—";
  return `${formatNumber(Math.round((ad.clicks / ad.impressions) * 1000) / 10)}%`;
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid min-w-0 gap-1 rounded-xl border border-line bg-surface/60 px-3.5 py-3">
      <dt className="text-[.7rem] font-semibold text-ink-muted">{label}</dt>
      <dd className="min-w-0 text-sm font-medium [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

function Tile({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-2xl border border-line bg-canvas p-4 shadow-[0_8px_24px_rgb(18_60_114/4%)]">
      <span className="grid size-10 flex-none place-items-center rounded-xl bg-brand-soft text-brand" aria-hidden="true">{icon}</span>
      <span className="grid min-w-0 gap-0.5"><span className="truncate text-xs text-ink-muted">{label}</span><strong className="font-display text-xl tabular-nums">{value}</strong></span>
    </div>
  );
}

export function AdsPage() {
  useT();
  const { locale } = useLocale();
  const client = useQueryClient();
  const reviewRef = useRef<HTMLElement>(null);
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
  const items = list.data?.data.items ?? [];
  const selected = items.find((ad) => ad.id === selectedId);
  const titleOf = (ad: AdminSponsoredAd) => (locale === "ar" ? ad.title_ar || ad.title_en : ad.title_en || ad.title_ar);
  const totals = items.reduce((sum, ad) => ({ impressions: sum.impressions + ad.impressions, clicks: sum.clicks + ad.clicks }), { impressions: 0, clicks: 0 });
  const count = (status: AdminSponsoredAd["display_status"]) => formatNumber(items.filter((ad) => ad.display_status === status).length);

  useEffect(() => {
    if (selectedId && !editor) reviewRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" });
  }, [selectedId, editor]);

  return (
    <div className="grid min-w-0 gap-5">
      <AdminPageHeader title={tr("ads:adsPage.ads")} description={tr("ads:adsPage.reviewAndScheduleSponsoredCardsAcross")}
        actions={<>
          <button type="button" className="button button--secondary" onClick={() => void list.refetch()} disabled={list.isFetching}><RefreshCw size={16} aria-hidden="true" className={list.isFetching ? "animate-spin" : ""} />{tr("ads:adsPage.refreshCampaigns")}</button>
          <button type="button" className="button button--primary" onClick={() => { setNotice(""); setEditor({ existing: null }); }} disabled={Boolean(editor)}><Plus size={17} aria-hidden="true" />{tr("ads:adsPage.newCampaign")}</button>
        </>} />
      {notice ? (
        <div className="flex min-w-0 items-center gap-3 rounded-xl border border-success/30 bg-success-soft px-4 py-3 text-sm font-medium text-status-positive-ink">
          <CheckCircle2 size={18} aria-hidden="true" className="flex-none" />
          <p role="status" className="me-auto min-w-0">{notice}</p>
          <button type="button" className="grid size-8 flex-none place-items-center rounded-lg hover:bg-canvas/70" aria-label={tr("ads:adsPage.dismiss")} onClick={() => setNotice("")}><X size={16} aria-hidden="true" /></button>
        </div>
      ) : null}

      {items.length ? (
        <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5" aria-label={tr("ads:adsPage.pageSummary")} role="group">
          <Tile icon={<Megaphone size={18} />} label={tr("ads:adsPage.liveNow")} value={count("active")} />
          <Tile icon={<CalendarClock size={18} />} label={tr("ads:adsPage.scheduled")} value={count("scheduled")} />
          <Tile icon={<FilePenLine size={18} />} label={tr("ads:adsPage.awaitingApproval")} value={count("draft")} />
          <Tile icon={<Eye size={18} />} label={tr("ads:adsPage.impressions")} value={formatNumber(totals.impressions)} />
          <Tile icon={<MousePointerClick size={18} />} label={tr("ads:adsPage.clickRate")} value={clickRate(totals)} />
        </div>
      ) : null}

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
        <section ref={reviewRef} className="panel grid min-w-0 scroll-mt-24 gap-5" aria-label={tr("ads:adsPage.selectedCampaign")}>
          <header className="flex flex-wrap items-start gap-3 border-b border-line pb-4">
            <div className="grid min-w-0 flex-1 gap-1.5">
              <span className="flex flex-wrap items-center gap-2"><StatusPill value={selected.display_status} /><span className="text-xs text-ink-muted">{placements[selected.placement].label}</span></span>
              <h2 className="[overflow-wrap:anywhere]">{titleOf(selected)}</h2>
            </div>
            <button type="button" className="grid size-9 flex-none place-items-center rounded-lg border border-line text-ink-muted hover:bg-surface hover:text-ink" aria-label={tr("ads:adsPage.closeReview")} onClick={() => setSelectedId(undefined)}><X size={16} aria-hidden="true" /></button>
          </header>
          <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] xl:items-start">
            <div className="grid min-w-0 gap-4">
              <dl className="grid min-w-0 gap-2.5 sm:grid-cols-2 xl:grid-cols-1">
                <Detail label={tr("ads:adsPage.advertiser")}><bdi>{selected.advertiser}</bdi></Detail>
                <Detail label={tr("ads:adsPage.placement")}>{placements[selected.placement].label}<small className="mt-0.5 block text-xs font-normal text-ink-muted">{placements[selected.placement].location}</small></Detail>
                <Detail label={tr("ads:adsPage.schedule")}><span className="block">{formatDate(selected.starts_at, true)}</span><span className="block text-ink-muted">{tr("ads:adsPage.until", { date: formatDate(selected.ends_at, true) })}</span></Detail>
                <Detail label={tr("ads:adsPage.destination")}><bdi dir="ltr" className="break-all font-normal">{selected.destination_url}</bdi></Detail>
                <Detail label={tr("ads:adsPage.performance")}>{tr("ads:adsPage.performanceValue", { impressions: formatNumber(selected.impressions), clicks: formatNumber(selected.clicks), rate: clickRate(selected) })}</Detail>
              </dl>
              <div className="flex flex-wrap gap-2">
                {["draft", "paused", "ended"].includes(selected.display_status) ? (
                  <button className="button button--secondary" type="button" onClick={() => setEditor({ existing: selected })}><Pencil size={15} aria-hidden="true" />{tr("ads:adsPage.editDraft")}</button>
                ) : null}
                {availableActions(selected).map((action) => (
                  <button key={action} className={action === "approve" ? "button button--primary" : action === "archive" ? "button button--secondary text-danger" : "button button--secondary"} type="button" onClick={() => {
                    control.reset();
                    setReason("");
                    setConfirm({ ad: selected, action });
                  }}>{actions()[action][0]}</button>
                ))}
              </div>
            </div>
            <div className="min-w-0 rounded-2xl border border-line bg-canvas p-4">
              <CampaignPreview key={selected.id} creative={selected} image={selected.image_path ? apiUrl(selected.image_path) : undefined} />
            </div>
          </div>
        </section>
      ) : null}

      <section className="panel grid min-w-0 gap-4">
        <div className="grid gap-1">
          <h2 className="flex items-center gap-2"><BarChart3 size={18} aria-hidden="true" className="text-brand" />{tr("ads:adsPage.campaigns")}</h2>
          <p className="text-xs leading-5 text-ink-muted">{tr("ads:adsPage.impressionsAndClicksCountAtMost")}</p>
        </div>
        {list.isPending ? <SectionLoadingState label={tr("ads:adsPage.loadingCampaigns")} /> : list.error ? (
          <ErrorState error={list.error} message={list.error.message} onRetry={() => void list.refetch()} />
        ) : items.length ? (
          <div className="table-scroll">
            <table>
              <caption className="sr-only">{tr("ads:adsPage.sponsoredCampaigns")}</caption>
              <thead><tr><th>{tr("ads:adsPage.campaign")}</th><th>{tr("ads:adsPage.placement")}</th><th>{tr("ads:adsPage.schedule")}</th><th>{tr("ads:adsPage.status")}</th><th>{tr("ads:adsPage.performance")}</th><th>{tr("ads:adsPage.action")}</th></tr></thead>
              <tbody>
                {items.map((ad) => (
                  <tr key={ad.id} aria-current={ad.id === selectedId ? "true" : undefined} className={ad.id === selectedId ? "bg-brand-soft/40" : undefined}>
                    <td className="min-w-40"><strong className="block [overflow-wrap:anywhere]">{titleOf(ad)}</strong><small className="report-cell-caption"><bdi>{ad.advertiser}</bdi></small></td>
                    <td className="min-w-32">{placements[ad.placement].label}<small className="report-cell-caption">{ad.placement.startsWith("employer_") ? tr("ads:campaignEditor.employers") : tr("ads:campaignEditor.jobseekers")}</small></td>
                    <td className="whitespace-nowrap text-xs">{formatDate(ad.starts_at, true)}<small className="report-cell-caption">{tr("ads:adsPage.until", { date: formatDate(ad.ends_at, true) })}</small></td>
                    <td><StatusPill value={ad.display_status} /></td>
                    <td className="whitespace-nowrap tabular-nums">{tr("ads:adsPage.impressionsCount", { value: formatNumber(ad.impressions) })}<small className="report-cell-caption">{tr("ads:adsPage.clicksCount", { value: formatNumber(ad.clicks), rate: clickRate(ad) })}</small></td>
                    <td><button className="button button--secondary button--small" type="button" disabled={Boolean(editor)} onClick={() => { setNotice(""); setSelectedId(ad.id); }}><Eye size={15} aria-hidden="true" />{tr("ads:adsPage.review")}</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid place-items-center gap-3 rounded-2xl border border-dashed border-line-strong bg-surface/60 px-6 py-10 text-center">
            <span className="grid size-12 place-items-center rounded-2xl bg-brand-soft text-brand" aria-hidden="true"><Megaphone size={22} /></span>
            <p className="font-semibold">{tr("ads:adsPage.noAdCampaignsYet")}</p>
            <p className="max-w-md text-xs leading-5 text-ink-muted">{tr("ads:adsPage.emptyHint")}</p>
          </div>
        )}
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
