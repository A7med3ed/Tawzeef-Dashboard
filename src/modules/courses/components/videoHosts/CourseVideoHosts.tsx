import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Globe2, Plus, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { VideoHostCard } from "@/modules/courses/components/videoHosts/VideoHostCard";
import { VideoHostForm, type VideoHostValues } from "@/modules/courses/components/videoHosts/VideoHostForm";
import { coursesApi, type CourseVideoHost } from "@/modules/courses/services/coursesApi";
import { EmptyState, ErrorState, LoadingState } from "@/shared/components/feedback/AsyncState";
import { ConfirmDialog } from "@/shared/components/feedback/ConfirmDialog";
import { AdminDetailPanelHeader } from "@/shared/components/layout/AdminDetail";
import { StatusPill } from "@/shared/components/records/StatusPill";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

const emptyHost: VideoHostValues = { name: "", hostname: "", mode: "embed", is_active: true };
const builtIn = [{ name: "YouTube", hostname: "youtube.com · youtu.be" }, { name: "Vimeo", hostname: "vimeo.com" }];

export function CourseVideoHosts({ canUpdate, canDelete }: { canUpdate: boolean; canDelete: boolean }) {
  useT();
  const client = useQueryClient();
  const key = ["course-video-hosts"] as const;
  const query = useQuery({ queryKey: key, queryFn: ({ signal }) => coursesApi.videoHosts(signal) });
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; message: string } | null>(null);
  const [pendingDelete, setPendingDelete] = useState<CourseVideoHost | null>(null);
  const mutation = useMutation({
    mutationFn: ({ run }: { run: () => Promise<unknown>; success: string }) => run(),
    onSuccess: async (_value, { success }) => { setFeedback({ tone: "success", message: success }); setPendingDelete(null); await client.invalidateQueries({ queryKey: key }); },
    onError: (error: Error) => { setFeedback({ tone: "error", message: error.message }); setPendingDelete(null); void client.invalidateQueries({ queryKey: key }); },
  });
  const run = (operation: () => Promise<unknown>, success: string) => { setFeedback(null); return mutation.mutateAsync({ run: operation, success }).then(() => true, () => false); };
  const hosts = query.data?.items ?? [];

  return <div className="video-hosts-layout">
    <section className="panel">
      <AdminDetailPanelHeader icon={Globe2} title={tr("courses:courseVideoHosts.videoHosts")} description={tr("courses:videoHosts.intro")} />
      {canUpdate ? <>
        <h3 className="video-hosts__subtitle"><Plus aria-hidden="true" size={16} />{tr("courses:courseVideoHosts.addVideoHost")}</h3>
        <VideoHostForm label={tr("courses:courseVideoHosts.addVideoHost")} initial={emptyHost} busy={mutation.isPending} submitLabel={tr("courses:courseVideoHosts.addVideoHost")} onSubmit={(values) => run(() => coursesApi.addVideoHost(values), tr("courses:videoHosts.hostAdded"))} />
      </> : <p className="muted">{tr("courses:videoHosts.readOnly")}</p>}
    </section>
    <section className="video-hosts-list" aria-label={tr("courses:courseVideoHosts.videoHosts")}>
      {feedback ? <p className={feedback.tone === "success" ? "notice" : "form-error"} role={feedback.tone === "error" ? "alert" : "status"}>{feedback.message}</p> : null}
      <h3 className="video-hosts__subtitle"><ShieldCheck aria-hidden="true" size={16} />{tr("courses:videoHosts.builtIn")}</h3>
      <div className="video-hosts-grid">
        {builtIn.map((host) => <article className="video-host-card video-host-card--builtin" key={host.name}>
          <header className="video-host-card__header"><span className="video-host-card__icon"><ShieldCheck aria-hidden="true" size={18} /></span><span className="video-host-card__title"><strong>{host.name}</strong><small dir="ltr">{host.hostname}</small></span><StatusPill value="active" /></header>
          <p className="video-host-card__note">{tr("courses:videoHosts.builtInNote")}</p>
        </article>)}
      </div>
      <h3 className="video-hosts__subtitle"><Globe2 aria-hidden="true" size={16} />{tr("courses:videoHosts.customHosts")}</h3>
      {query.isPending ? <LoadingState layout="list" label={tr("courses:courseVideoHosts.loadingVideoHosts")} />
        : query.error ? <ErrorState error={query.error} message={tr("courses:courseVideoHosts.couldNotLoadVideoHosts")} onRetry={() => void query.refetch()} />
          : hosts.length ? <div className="video-hosts-grid">{hosts.map((host) => <VideoHostCard key={host.id} host={host} canUpdate={canUpdate} canDelete={canDelete} busy={mutation.isPending}
            onSave={(values) => run(() => coursesApi.updateVideoHost(host.id, { name: values.name, is_active: host.is_active, ...(host.lesson_count ? {} : { hostname: values.hostname, mode: values.mode }) }), tr("courses:videoHosts.hostSaved"))}
            onToggle={() => void run(() => coursesApi.updateVideoHost(host.id, { name: host.name, is_active: !host.is_active }), host.is_active ? tr("courses:videoHosts.hostDisabled") : tr("courses:videoHosts.hostEnabled"))}
            onDelete={() => setPendingDelete(host)} />)}</div>
            : <EmptyState icon={Globe2} size="compact" message={tr("courses:videoHosts.noCustomHosts")} />}
    </section>
    <ConfirmDialog state={pendingDelete ? { title: tr("courses:videoHosts.deleteHost", { name: pendingDelete.name }), message: tr("courses:videoHosts.deleteMessage", { hostname: pendingDelete.hostname }), confirmLabel: tr("courses:videoHosts.delete"), tone: "danger" } : null} reason="" onReasonChange={() => undefined} busy={mutation.isPending} onCancel={() => setPendingDelete(null)} onConfirm={() => { if (pendingDelete) void run(() => coursesApi.deleteVideoHost(pendingDelete.id), tr("courses:videoHosts.hostDeleted")); }} />
  </div>;
}
