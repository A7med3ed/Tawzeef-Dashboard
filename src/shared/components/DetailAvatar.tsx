import { useEffect, useState, type ReactNode } from "react";
import { apiImage } from "@/shared/api/client";

export function DetailAvatar({ source, fallback }: { source?: string; fallback: ReactNode }) {
  const [image, setImage] = useState<{ source: string; url: string } | null>(null);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!source) return;
    const controller = new AbortController();
    let url: string | undefined;
    void apiImage(source, controller.signal).then((blob) => {
      if (controller.signal.aborted) return;
      url = URL.createObjectURL(blob);
      setImage({ source, url });
    }).catch(() => { /* Missing, denied or unapproved media keeps the fallback. */ });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [source]);
  return image && image.source === source && image.url !== failedUrl
    ? <img alt="" src={image.url} decoding="async" onError={() => setFailedUrl(image.url)} />
    : <>{fallback}</>;
}
