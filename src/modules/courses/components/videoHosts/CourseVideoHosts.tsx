import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { coursesApi, type CourseVideoHost } from "@/modules/courses/services/coursesApi";
import { ErrorState, LoadingState } from "@/shared/components/feedback/AsyncState";
import { ResponsiveSelect } from "@/shared/components/forms/ResponsiveSelect";
import { StatusPill } from "@/shared/components/records/StatusPill";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";


const emptyHost: Omit<CourseVideoHost, "id"> = { name: "", hostname: "", mode: "embed", is_active: true };

function HostRow({ host, canUpdate, save, pending }: {
  host: CourseVideoHost;
  canUpdate: boolean;
  pending: boolean;
  save: (name: string, active: boolean) => void;
}) {
  useT();
  const [name, setName] = useState(host.name);
  return (
    <article className="collection-editor">
      <div className="collection-editor__title">
        <div><strong>{host.hostname}</strong><small>{host.mode === "mp4" ? tr("courses:hostRow.directMp4") : tr("courses:hostRow.embedPlayer")}</small></div>
        <StatusPill value={host.is_active ? "active" : "inactive"} />
      </div>
      {canUpdate ? (
        <form className="form-stack" onSubmit={(event) => { event.preventDefault(); if (!pending && name.trim()) save(name.trim(), host.is_active); }}>
          <label className="field"><span>{tr("courses:hostRow.displayName")}</span><input required maxLength={120} value={name} onChange={(event) => setName(event.target.value)} /></label>
          <div className="button-row">
            <button className="button button--secondary" disabled={pending || name.trim() === host.name} type="submit">{tr("courses:hostRow.saveName")}</button>
            <button className="button button--secondary" disabled={pending} type="button" onClick={() => save(host.name, !host.is_active)}>{host.is_active ? tr("courses:hostRow.disable") : tr("courses:hostRow.enable")}</button>
          </div>
        </form>
      ) : <p>{host.name}</p>}
    </article>
  );
}

export function CourseVideoHosts({ canUpdate }: { canUpdate: boolean }) {
  useT();
  const client = useQueryClient();
  const key = ["course-video-hosts"] as const;
  const query = useQuery({ queryKey: key, queryFn: ({ signal }) => coursesApi.videoHosts(signal) });
  const [form, setForm] = useState(emptyHost);
  const mutation = useMutation({
    mutationFn: (action: () => Promise<{ host: CourseVideoHost }>) => action(),
    onSuccess: ({ host }) => client.setQueryData<{ items: CourseVideoHost[]; currency: string }>(key, (data) => data && ({
      ...data,
      items: [...data.items.filter((item) => item.id !== host.id), host].sort((a, b) => a.name.localeCompare(b.name)),
    })),
  });

  return (
    <div className="catalog-layout">
      <section className="panel">
        <h2>{tr("courses:courseVideoHosts.videoHosts")}</h2>
        <p className="muted">{tr("courses:courseVideoHosts.youtubeAndVimeoAreBuiltIn")}</p>
        {canUpdate ? (
          <form className="form-stack" onSubmit={(event) => {
            event.preventDefault();
            if (mutation.isPending) return;
            mutation.mutate(() => coursesApi.addVideoHost({
              ...form, name: form.name.trim(), hostname: form.hostname.trim().toLowerCase(),
            }), { onSuccess: () => setForm(emptyHost) });
          }}>
            <label className="field"><span>{tr("courses:courseVideoHosts.displayName")}</span><input required maxLength={120} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
            <label className="field"><span>{tr("courses:courseVideoHosts.hostname")}</span><input required maxLength={190} placeholder={tr("courses:courseVideoHosts.videoYourdomainCom")} value={form.hostname} onChange={(event) => setForm({ ...form, hostname: event.target.value })} /></label>
            <label className="field"><span>{tr("courses:courseVideoHosts.playback")}</span><ResponsiveSelect mobileTitle={tr("courses:courseVideoHosts.playback")} value={form.mode} onChange={(event) => setForm({ ...form, mode: event.target.value === "mp4" ? "mp4" : "embed" })}><option value="embed">{tr("courses:courseVideoHosts.embedPlayer")}</option><option value="mp4">{tr("courses:courseVideoHosts.directMp4")}</option></ResponsiveSelect></label>
            <label className="checkbox-field"><input type="checkbox" checked={form.is_active} onChange={(event) => setForm({ ...form, is_active: event.target.checked })} />{" "}{tr("courses:courseVideoHosts.enabledForLearners")}</label>
            <button className="button button--primary" disabled={mutation.isPending || query.isPending} type="submit">{tr("courses:courseVideoHosts.addVideoHost")}</button>
          </form>
        ) : null}
        {mutation.error ? <p className="form-error" role="alert">{mutation.error.message}</p> : null}
      </section>
      <section className="collection-grid">
        {[["YouTube", "youtube.com"], ["Vimeo", "vimeo.com"]].map(([name, hostname]) => (
          <article className="collection-editor" key={hostname}><div className="collection-editor__title"><div><strong>{name}</strong><small>{hostname}</small></div><StatusPill value="active" /></div></article>
        ))}
        {query.isPending ? <LoadingState layout="list" label={tr("courses:courseVideoHosts.loadingVideoHosts")} /> : query.error ? <ErrorState error={query.error} message={tr("courses:courseVideoHosts.couldNotLoadVideoHosts")} onRetry={() => void query.refetch()} /> : query.data.items.map((host) => (
          <HostRow key={`${host.id}:${host.name}`} host={host} canUpdate={canUpdate} pending={mutation.isPending} save={(name, is_active) => mutation.mutate(() => coursesApi.updateVideoHost(host.id, { name, is_active }))} />
        ))}
      </section>
    </div>
  );
}
