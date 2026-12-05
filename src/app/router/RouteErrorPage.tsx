import { isRouteErrorResponse, Link, useRouteError } from "react-router-dom";
import { ErrorState } from "@/shared/components/feedback/AsyncState";
import { LandaskabLogo } from "@/shared/components/branding/LandaskabLogo";

export function RouteErrorPage() {
  const error = useRouteError();
  const message = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : error instanceof Error
      ? error.message
      : "An unexpected error interrupted this view.";
  return (
    <main className="route-error-page">
      <div className="route-error-page__content">
        <div className="route-error-page__brand">
          <LandaskabLogo compact />
        </div>
        <ErrorState
          variant="page"
          title="Something went wrong."
          message={message}
          error={error}
          onRetry={() => window.location.reload()}
          retryLabel="Reload page"
          actions={
            <Link className="button button--secondary" to="/admin/dashboard">
              Return to dashboard
            </Link>
          }
        />
      </div>
    </main>
  );
}
