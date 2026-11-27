import { useQuery } from "@tanstack/react-query";
import {
  Blocks,
  CheckCircle2,
  DatabaseZap,
  LockKeyhole,
  RefreshCw,
  ServerCog,
} from "lucide-react";
import { appConfig } from "@/shared/config/env";
import { probeApi } from "@/shared/api/probe";

const foundations = [
  {
    icon: Blocks,
    title: "Independent frontend",
    description:
      "Own build, container, release, rollback, and domain—separate from customer-facing experiences.",
  },
  {
    icon: ServerCog,
    title: "Modular by domain",
    description:
      "Users, organizations, jobs, billing, support, privacy, and operations stay in bounded modules.",
  },
  {
    icon: LockKeyhole,
    title: "Permission first",
    description:
      "Laravel remains authoritative for role, permission, tenant, lifecycle, and audit enforcement.",
  },
];

function connectionLabel(status: number | undefined, failed: boolean) {
  if (failed) return "API unavailable";
  if (status === undefined) return "Checking API";
  if (status === 401 || status === 403) return "API reachable · sign-in required";
  if (status >= 200 && status < 300) return "API reachable · session detected";
  return `API reachable · HTTP ${status}`;
}

export function FoundationPage() {
  const apiProbe = useQuery({
    queryKey: ["foundation", "api-probe"],
    queryFn: ({ signal }) => probeApi(signal),
    retry: 1,
    staleTime: 30_000,
  });

  return (
    <main className="min-h-svh bg-surface px-4 py-6 sm:px-8 sm:py-10">
      <div className="mx-auto max-w-6xl">
        <header className="overflow-hidden rounded-3xl bg-admin-navy text-white shadow-xl shadow-admin-navy/15">
          <div className="grid gap-8 px-6 py-8 sm:px-10 sm:py-10 lg:grid-cols-[1fr_auto] lg:items-end">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.22em] text-admin-sky">
                Tawzeef Administration
              </p>
              <h1 className="mt-3 max-w-3xl font-display text-3xl font-semibold leading-tight sm:text-5xl">
                Standalone admin foundation is ready.
              </h1>
              <p className="mt-4 max-w-2xl text-sm leading-6 text-white/75 sm:text-base">
                Phase 0 establishes the project boundary, modular structure,
                versioned API contract, security decisions, tests, and deployment pipeline.
              </p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur">
              <p className="text-xs font-semibold uppercase tracking-wider text-white/60">
                Release
              </p>
              <p className="mt-1 font-mono text-sm font-semibold">
                {appConfig.releaseVersion}
              </p>
              <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-white/60">
                Environment
              </p>
              <p className="mt-1 text-sm font-semibold capitalize">
                {appConfig.environment}
              </p>
            </div>
          </div>
        </header>

        <section aria-labelledby="foundation-heading" className="mt-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand">
                Architecture baseline
              </p>
              <h2 id="foundation-heading" className="mt-1 text-2xl font-semibold text-ink">
                Ready for Phase 1 implementation
              </h2>
            </div>
            <span className="inline-flex items-center gap-2 rounded-full bg-success-soft px-3 py-1.5 text-xs font-bold text-success">
              <CheckCircle2 aria-hidden="true" className="size-4" />
              Phase 0
            </span>
          </div>

          <div className="mt-5 grid gap-4 lg:grid-cols-3">
            {foundations.map(({ icon: Icon, title, description }) => (
              <article key={title} className="rounded-2xl border border-line bg-canvas p-5 shadow-sm">
                <span className="grid size-11 place-items-center rounded-xl bg-brand-soft text-brand">
                  <Icon aria-hidden="true" className="size-5" />
                </span>
                <h3 className="mt-4 text-base font-semibold text-ink">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-ink-muted">{description}</p>
              </article>
            ))}
          </div>
        </section>

        <section aria-labelledby="connection-heading" className="mt-6 rounded-2xl border border-line bg-canvas p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand">
                <DatabaseZap aria-hidden="true" className="size-5" />
              </span>
              <div className="min-w-0">
                <h2 id="connection-heading" className="font-semibold text-ink">
                  Laravel API contract
                </h2>
                <p className="mt-1 truncate text-sm text-ink-muted">
                  {appConfig.apiBaseUrl}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span
                role="status"
                className={`rounded-full px-3 py-1.5 text-xs font-bold ${
                  apiProbe.isError
                    ? "bg-danger-soft text-danger"
                    : "bg-success-soft text-success"
                }`}
              >
                {connectionLabel(apiProbe.data?.status, apiProbe.isError)}
              </span>
              <button
                type="button"
                onClick={() => void apiProbe.refetch()}
                disabled={apiProbe.isFetching}
                aria-label="Check the Laravel API again"
                className="grid size-9 place-items-center rounded-lg border border-line text-ink transition hover:bg-surface disabled:opacity-50"
              >
                <RefreshCw
                  aria-hidden="true"
                  className={`size-4 ${apiProbe.isFetching ? "animate-spin" : ""}`}
                />
              </button>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-3 border-t border-line pt-5 text-sm">
            <code className="font-semibold text-brand">docs/architecture.md</code>
            <span aria-hidden="true" className="text-line-strong">·</span>
            <p className="text-ink-muted">
              Authentication UI, protected routes, dashboard, and audit screens begin in Phase 1.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
