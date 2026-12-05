import { useEffect, useRef, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiImage } from "@/shared/services/client";

export function DetailAvatar({ source, fallback }: { source?: string; fallback: ReactNode }) {
  const target = useRef<HTMLSpanElement>(null);
  const [visible, setVisible] = useState(false);
  const [image, setImage] = useState<{ source: string; url: string } | null>(null);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const query = useQuery({
    queryKey: ["admin-image", source],
    queryFn: ({ signal }) => apiImage(source!, signal),
    enabled: Boolean(source) && (visible || typeof IntersectionObserver === "undefined"),
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: 5 * 60_000,
    retry: false,
  });

  useEffect(() => {
    if (!source || visible || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "240px 0px" },
    );
    if (target.current) observer.observe(target.current);
    return () => observer.disconnect();
  }, [source, visible]);

  useEffect(() => {
    if (!source || !query.data) return;
    let active = true;
    const url = URL.createObjectURL(query.data);
    queueMicrotask(() => {
      if (active) setImage({ source, url });
    });
    return () => {
      active = false;
      URL.revokeObjectURL(url);
    };
  }, [source, query.data]);

  return (
    <span ref={target}>
      {image && image.source === source && image.url !== failedUrl
        ? <img alt="" src={image.url} decoding="async" onError={() => setFailedUrl(image.url)} />
        : <>{fallback}</>}
    </span>
  );
}
