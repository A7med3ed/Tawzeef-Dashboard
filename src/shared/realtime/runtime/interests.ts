import type { QueryClient, QueryKey } from "@tanstack/react-query";
let domains: Set<string> | undefined;
const listeners = new Set<() => void>();
export function channelNeeded(name: string) {
  if (!domains || /\.notifications$|\.status$/.test(name)) return true;
  const domain = name.includes("cv-intelligence") ? "cv" : name.startsWith("private-ads.") || name === "private-admin.ads" ? "ads" : name.split(".").at(-1)!;
  return domains.has(domain);
}
export function onInterestChange(callback: () => void) { listeners.add(callback); return () => listeners.delete(callback); }
function domainFor(key: QueryKey): string | undefined {
  const root = String(key[0]);
  if (root === "sponsored-ad" || root === "sponsored-ads") return "ads";
  if (root.startsWith("admin-support")) return "support";
  if (root === "admin-organization-support") return "billing";
  if (root.startsWith("admin-billing")) return "billing";
  if (root === "admin-report-exports") return "reports";
  if (root === "admin-announcements" || root === "announcement-preparation") return "announcements";
  if ((root === "company" && key[1] === "cv-intelligence") || (root === "jobseeker" && ["cv-import", "profile"].includes(String(key[1])))) return "cv";
}
export function watchQueryInterests(client: QueryClient) {
  let stopped = false, scheduled = false;
  const update = () => {
    if (scheduled) return;
    scheduled = true;
    queueMicrotask(() => { scheduled = false; if (stopped) return; const next = new Set<string>(); for (const query of client.getQueryCache().getAll()) if (query.isActive()) { const domain = domainFor(query.queryKey); if (domain) next.add(domain); } if ([...next].sort().join() !== [...(domains ?? [])].sort().join() || !domains) { domains = next; listeners.forEach(callback => callback()); } });
  };
  const unsubscribe = client.getQueryCache().subscribe(update); update();
  return () => { stopped = true; unsubscribe(); domains = undefined; listeners.forEach(callback => callback()); };
}
