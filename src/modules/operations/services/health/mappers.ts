import { apiUrl } from "@/shared/services/client";
export function horizonHref(
  path: string | null,
  authorizedUrl?: string | null,
) {
  if (authorizedUrl) {
    try {
      const url = new URL(authorizedUrl);
      if (
        url.protocol === "https:" &&
        !url.username &&
        !url.password &&
        !url.hash &&
        !url.search
      )
        return url.href;
    } catch {
      return null;
    }
  }
  if (!path || !/^\/(?!\/)[a-zA-Z0-9/_-]+$/.test(path)) return null;
  try {
    const base = new URL(apiUrl("/"), window.location.origin);
    const url = new URL(path, base);
    return ["http:", "https:"].includes(url.protocol) &&
      url.origin === base.origin
      ? url.href
      : null;
  } catch {
    return null;
  }
}
