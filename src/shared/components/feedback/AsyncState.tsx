import {
  CircleAlert,
  FileQuestion,
  LoaderCircle,
  LockKeyhole,
  RotateCw,
  Timer,
  WifiOff,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { AppLoadingState } from "@/shared/components/feedback/AppLoadingState";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

export function LoadingState({
  label = tr("ui:asyncState.loadingWorkspace"),
}: {
  label?: string;
}) {
  useT();
  return <AppLoadingState label={label} />;
}

/** Local data fetch: no portal, viewport overlay, scroll lock or inert background. */
export function SectionLoadingState({
  label = tr("ui:asyncState.loadingSection"),
}: {
  label?: string;
}) {
  useT();
  return (
    <div
      className="async-state async-state--section-loading"
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label={label}
    >
      <LoaderCircle
        size={20}
        className="motion-safe:animate-spin"
        aria-hidden="true"
      />
      <span>{label}</span>
    </div>
  );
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
