import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { applicationsApi, applicationAvatarSource, type AdminApplication } from "@/modules/applications/services/applicationsApi";
import { DetailAvatar } from "@/shared/components/records/DetailAvatar";

type AvatarBatchEntry = { status: "loading" | "loaded" | "missing" | "deferred" | "failed"; url?: string };
const AvatarBatchContext = createContext<{
  entries: Record<string, AvatarBatchEntry>;
  request: (applicationId: string, source: string) => void;
} | null>(null);

export function ApplicationAvatarBatchProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient();
  const queued = useRef(new Map<string, string>());
  const requested = useRef(new Set<string>());
  const timer = useRef<number | undefined>(undefined);
  const controllers = useRef(new Set<AbortController>());
  const urls = useRef(new Set<string>());
  const [entries, setEntries] = useState<Record<string, AvatarBatchEntry>>({});

  const dispatch = useCallback(function dispatchBatch() {
    timer.current = undefined;
    const batch = [...queued.current].slice(0, 20);
    batch.forEach(([id]) => queued.current.delete(id));
    if (batch.length === 0) return;
    const controller = new AbortController();
    controllers.current.add(controller);
    void applicationsApi.avatars(batch.map(([id]) => id), controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      const images = new Map(result.avatars.map((avatar) => [avatar.application_id, avatar]));
      const deferred = new Set(result.deferred_application_ids);
      const updates: Record<string, AvatarBatchEntry> = {};
      for (const [id, source] of batch) {
        const avatar = images.get(id);
        if (!avatar) {
          updates[id] = { status: deferred.has(id) ? "deferred" : "missing" };
          continue;
        }
        try {
          const bytes = Uint8Array.from(atob(avatar.content_base64), (character) => character.charCodeAt(0));
          const blob = new Blob([bytes], { type: avatar.mime_type });
          client.setQueryData(["admin-image", source], blob);
          const url = URL.createObjectURL(blob);
          urls.current.add(url);
          updates[id] = { status: "loaded", url };
        } catch {
          updates[id] = { status: "failed" };
        }
      }
      // Blob creation must stay outside React's replayable state updater.
      setEntries((current) => ({ ...current, ...updates }));
    }).catch(() => {
      if (controller.signal.aborted) return;
      const updates = Object.fromEntries(batch.map(([id]) => [id, { status: "failed" as const }]));
      setEntries((current) => ({ ...current, ...updates }));
    }).finally(() => {
      controllers.current.delete(controller);
      if (!controller.signal.aborted && queued.current.size > 0 && timer.current === undefined) {
        timer.current = window.setTimeout(dispatchBatch, 0);
      }
    });
  }, [client]);

  const request = useCallback((applicationId: string, source: string) => {
    if (requested.current.has(applicationId)) return;
    requested.current.add(applicationId);
    const cached = client.getQueryData<Blob>(["admin-image", source]);
    if (cached) {
      const url = URL.createObjectURL(cached);
      urls.current.add(url);
      setEntries((current) => ({ ...current, [applicationId]: { status: "loaded", url } }));
      return;
    }
    queued.current.set(applicationId, source);
    setEntries((current) => ({ ...current, [applicationId]: { status: "loading" } }));
    if (timer.current === undefined) timer.current = window.setTimeout(dispatch, 60);
  }, [client, dispatch]);

  useEffect(() => {
    const pending = controllers.current;
    const localUrls = urls.current;
    const pendingIds = queued.current;
    const requestedIds = requested.current;
    return () => {
      if (timer.current !== undefined) window.clearTimeout(timer.current);
      timer.current = undefined;
      pending.forEach((controller) => controller.abort());
      pending.clear();
      localUrls.forEach((url) => URL.revokeObjectURL(url));
      localUrls.clear();
      pendingIds.clear();
      requestedIds.clear();
    };
  }, []);

  return <AvatarBatchContext.Provider value={{ entries, request }}>{children}</AvatarBatchContext.Provider>;
}

export function ApplicationListAvatar({ application }: { application: AdminApplication }) {
  const batch = useContext(AvatarBatchContext);
  const target = useRef<HTMLSpanElement>(null);
  const [visible, setVisible] = useState(false);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const source = applicationAvatarSource(application);
  const entry = batch?.entries[application.id];
  const fallback = application.applicant
    ? `${application.applicant.first_name[0] ?? ""}${application.applicant.last_name[0] ?? ""}`.toUpperCase()
    : String(application.applicant_id).slice(-2);
  useEffect(() => {
    if (!source || visible || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([intersection]) => {
      if (intersection?.isIntersecting) {
        setVisible(true);
        observer.disconnect();
      }
    }, { rootMargin: "240px 0px" });
    if (target.current) observer.observe(target.current);
    return () => observer.disconnect();
  }, [source, visible]);
  const request = batch?.request;
  const shouldLoad = visible || typeof IntersectionObserver === "undefined";
  useEffect(() => {
    if (source && shouldLoad) request?.(application.id, source);
  }, [application.id, request, source, shouldLoad]);

  return <span ref={target}>
    {entry?.status === "loaded" && entry.url && entry.url !== failedUrl
      ? <img alt="" decoding="async" src={entry.url} onError={() => setFailedUrl(entry.url!)} />
      : entry?.status === "deferred" && source
        ? <DetailAvatar source={source} fallback={fallback} />
        : fallback}
  </span>;
}
