import { isRouteErrorResponse, Link, useRouteError } from "react-router-dom";
import { ErrorState } from "@/shared/components/feedback/AsyncState";
import { LandaskabLogo } from "@/shared/components/branding/LandaskabLogo";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

export function RouteErrorPage() {
  useT();
  const error = useRouteError();
  const message = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : error instanceof Error
      ? error.message
      : tr("common:error.unexpected");
  return (
    <main className="route-error-page">
      <div className="route-error-page__content">
        <div className="route-error-page__brand">
          <LandaskabLogo compact />
        </div>
        <ErrorState
          variant="page"
          title={tr("ui:routeErrorPage.somethingWentWrong")}
          message={message}
          error={error}
          onRetry={() => window.location.reload()}
          retryLabel={tr("ui:routeErrorPage.reloadPage")}
          actions={
            <Link className="button button--secondary" to="/admin/dashboard">{tr("ui:routeErrorPage.returnToDashboard")}</Link>
          }
        />
      </div>
    </main>
  );
}
