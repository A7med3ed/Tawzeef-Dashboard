import { LandaskabLogo } from "@/shared/components/branding/LandaskabLogo";
import { useEffect, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { acquirePageLoadingLock } from "@/shared/utils/loading/pageLoadingLock";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

const subscribeToClient = () => () => {};

export function AppLoadingState({
  label = tr("ui:appLoadingState.loadingAdministration"),
}: {
  label?: string;
}) {
  useT();
  const client = useSyncExternalStore(subscribeToClient, () => true, () => false);
  useEffect(acquirePageLoadingLock, []);
  const loading = (
    <div
      data-page-loading="true"
      aria-busy="true"
      aria-label={label}
      aria-live="polite"
      className="app-loading"
      role="status"
    >
      <div aria-hidden="true" className="app-loading__glow app-loading__glow--top" />
      <div aria-hidden="true" className="app-loading__glow app-loading__glow--bottom" />
      <div className="app-loading__logo">
        <LandaskabLogo />
      </div>
    </div>
  );
  return client && typeof document !== "undefined" && document.body
    ? createPortal(loading, document.body)
    : loading;
}
