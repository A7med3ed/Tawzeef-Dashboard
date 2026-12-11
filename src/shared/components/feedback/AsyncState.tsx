import {
  CircleAlert,
  FileQuestion,
  LockKeyhole,
  RotateCw,
  Timer,
  WifiOff,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

export type SkeletonLayout = "table" | "detail" | "cards" | "metrics" | "list" | "form" | "chart";

const bar = "rounded-full bg-brand-soft";
const softBar = "rounded-full bg-brand-soft/60";
const panel = "min-w-0 rounded-[.85rem] border border-line bg-canvas";

function Lines({ count, widths = ["w-2/5", "w-3/4", "w-1/2"] }: { count: number; widths?: string[] }) {
  return <>{Array.from({ length: count }, (_, index) => <div key={index} className={`h-2.5 ${index === 0 ? bar : softBar} ${widths[index % widths.length]}`} />)}</>;
}

function MetricsSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className={`${panel} flex items-start gap-3 p-4`}>
          <div className="size-10 flex-none rounded-xl bg-brand-soft" />
          <div className="grid flex-1 gap-2.5"><div className={`h-2.5 w-1/2 ${softBar}`} /><div className={`h-6 w-1/3 ${bar}`} /><div className={`h-2 w-2/3 ${softBar}`} /></div>
        </div>
      ))}
    </div>
  );
}

function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className={`${panel} overflow-hidden`}>
      <div className="flex items-center gap-4 border-b border-line bg-surface px-4 py-3.5">
        {["w-1/4", "w-1/6", "w-1/6", "w-1/12"].map((width, index) => <div key={index} className={`h-2.5 ${bar} ${width} ${index === 3 ? "ms-auto" : ""}`} />)}
      </div>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex items-center gap-4 border-b border-line px-4 py-3.5 last:border-b-0">
          <div className="size-9 flex-none rounded-full bg-brand-soft/80" />
          <div className="grid w-1/4 min-w-0 gap-2"><div className={`h-2.5 ${bar} ${index % 2 ? "w-3/4" : "w-full"}`} /><div className={`h-2 w-1/2 ${softBar}`} /></div>
          <div className={`hidden h-2.5 w-1/6 sm:block ${softBar}`} />
          <div className="hidden h-6 w-20 rounded-full bg-brand-soft/70 md:block" />
          <div className="ms-auto h-8 w-20 flex-none rounded-lg bg-brand-soft/70" />
        </div>
      ))}
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div className="grid gap-4">
      <div className={`${panel} flex flex-wrap items-center gap-4 p-5`}>
        <div className="size-14 flex-none rounded-2xl bg-brand-soft" />
        <div className="grid min-w-[12rem] flex-1 gap-2.5"><div className={`h-2 w-24 ${softBar}`} /><div className={`h-5 w-2/5 ${bar}`} /><div className={`h-2.5 w-1/3 ${softBar}`} /></div>
        <div className="h-7 w-24 rounded-full bg-brand-soft/70" />
      </div>
      <MetricsSkeleton />
      <div className="flex gap-2">{Array.from({ length: 4 }, (_, index) => <div key={index} className="h-9 w-24 rounded-lg bg-brand-soft/60" />)}</div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div className={`${panel} grid content-start gap-3 p-5`}><Lines count={6} widths={["w-1/3", "w-4/5", "w-2/3", "w-3/4"]} /></div>
        <div className={`${panel} grid content-start gap-3 p-5`}><Lines count={8} widths={["w-1/4", "w-full", "w-5/6", "w-2/3"]} /></div>
      </div>
    </div>
  );
}

function CardsSkeleton() {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: 3 }, (_, index) => (
        <div key={index} className={`${panel} grid gap-3 p-5`}>
          <div className="flex items-center gap-3"><div className="size-10 rounded-xl bg-brand-soft" /><div className={`h-3 w-1/2 ${bar}`} /></div>
          <Lines count={4} widths={["w-1/3", "w-full", "w-4/5", "w-2/3"]} />
          <div className="mt-2 h-9 w-full rounded-lg bg-brand-soft/60" />
        </div>
      ))}
    </div>
  );
}

function ListSkeleton() {
  return (
    <div className="grid gap-2.5">
      {Array.from({ length: 3 }, (_, index) => (
        <div key={index} className={`${panel} flex min-h-14 items-center gap-3 px-4`}>
          <div className="size-8 flex-none rounded-lg bg-brand-soft" />
          <div className={`h-2.5 ${bar} ${index % 2 ? "w-1/4" : "w-1/3"}`} />
          <div className={`ms-auto h-2.5 w-1/5 ${softBar}`} />
        </div>
      ))}
    </div>
  );
}

function FormSkeleton() {
  return (
    <div className={`${panel} grid gap-4 p-5 md:grid-cols-2`}>
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index} className="grid gap-2"><div className={`h-2 w-1/4 ${softBar}`} /><div className="h-11 rounded-[.58rem] bg-brand-soft/50" /></div>
      ))}
      <div className="h-10 w-32 rounded-lg bg-brand-soft md:col-span-2" />
    </div>
  );
}

function ChartSkeleton() {
  return (
    <div className={`${panel} grid gap-4 p-5`}>
      <div className={`h-3 w-1/4 ${bar}`} />
      <div className="flex h-44 items-end gap-2">
        {[40, 65, 50, 80, 60, 90, 70, 55, 75, 45, 85, 62].map((height, index) => <div key={index} className="flex-1 rounded-t-md bg-brand-soft/70" style={{ height: `${height}%` }} />)}
      </div>
    </div>
  );
}

const skeletons: Record<SkeletonLayout, () => ReactNode> = {
  table: () => <TableSkeleton />,
  detail: () => <DetailSkeleton />,
  cards: () => <CardsSkeleton />,
  metrics: () => <MetricsSkeleton />,
  list: () => <ListSkeleton />,
  form: () => <FormSkeleton />,
  chart: () => <ChartSkeleton />,
};

/** Data loading inside the page: the layout stays visible and a skeleton holds the content's shape. */
export function LoadingState({
  label = tr("ui:asyncState.loadingWorkspace"),
  layout = "table",
}: {
  label?: string;
  layout?: SkeletonLayout;
}) {
  useT();
  return (
    <div className="min-w-0" role="status" aria-live="polite" aria-busy="true" aria-label={label} data-content-loading={layout}>
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="motion-safe:animate-pulse">{skeletons[layout]()}</div>
    </div>
  );
}

/** Smaller sections: same skeleton approach, list shape by default. */
export function SectionLoadingState({
  label = tr("ui:asyncState.loadingSection"),
  layout = "list",
}: {
  label?: string;
  layout?: SkeletonLayout;
}) {
  return <LoadingState label={label} layout={layout} />;
}

export function ErrorState({
  message,
  onRetry,
  retryLabel = tr("ui:asyncState.tryAgain"),
  title,
  error,
  actions,
  icon,
  variant = "section",
  className = "",
}: {
  message: ReactNode;
  onRetry?: () => void;
  retryLabel?: ReactNode;
  title?: string;
  error?: unknown;
  actions?: ReactNode;
  icon?: LucideIcon;
  variant?: "page" | "section" | "inline";
  className?: string;
}) {
  useT();
  const status =
    error &&
    typeof error === "object" &&
    "status" in error &&
    typeof error.status === "number"
      ? error.status
      : undefined;
  const requestId =
    error &&
    typeof error === "object" &&
    "requestId" in error &&
    typeof error.requestId === "string"
      ? error.requestId
      : undefined;
  const Icon =
    icon ??
    (status === 0
      ? WifiOff
      : status === 401 || status === 403
        ? LockKeyhole
        : status === 404 || status === 410
          ? FileQuestion
          : status === 429 || status === 503
            ? Timer
            : CircleAlert);
  const heading =
    title ?? (variant === "inline" ? undefined : tr("ui:asyncState.couldNotLoadView"));
  const Heading = variant === "page" ? "h1" : "h3";
  return (
    <div
      className={["error-state", "error-state--" + variant, className]
        .filter(Boolean)
        .join(" ")}
      data-error-state={variant}
      role="alert"
    >
      <span className="error-state__icon">
        <Icon aria-hidden="true" />
      </span>
      <div className="error-state__content">
        {heading ? (
          <Heading className="error-state__title">{heading}</Heading>
        ) : null}
        <div className="error-state__message">{message}</div>
        {requestId ? (
          <div className="error-state__reference">
            <span>{tr("ui:errorState.supportReference")}</span>
            <bdi dir="ltr">{requestId}</bdi>
          </div>
        ) : null}
        {onRetry || actions ? (
          <div className="error-state__actions">
            {onRetry ? (
              <button
                className={
                  variant === "page"
                    ? "button button--primary"
                    : "button button--secondary"
                }
                onClick={onRetry}
                type="button"
              >
                <RotateCw size={16} aria-hidden="true" />
                {retryLabel}
              </button>
            ) : null}
            {actions}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  message,
  action,
  size = "default",
  className = "",
}: {
  icon: LucideIcon;
  title?: string;
  message?: ReactNode;
  action?: ReactNode;
  size?: "default" | "compact";
  className?: string;
}) {
  return (
    <div
      data-empty-state="true"
      className={`empty-state ${size === "compact" ? "empty-state--compact" : ""} ${className}`.trim()}
    >
      <span className="empty-state__icon">
        <Icon aria-hidden="true" />
      </span>
      <div className="empty-state__content">
        {title ? <h3 className="empty-state__title">{title}</h3> : null}
        {message ? <p className="empty-state__message">{message}</p> : null}
      </div>
      {action ? <div className="empty-state__actions">{action}</div> : null}
    </div>
  );
}
