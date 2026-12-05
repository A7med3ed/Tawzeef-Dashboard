import { ShieldX } from "lucide-react";
import { Navigate } from "react-router-dom";
import { BackLink } from "@/shared/components/navigation/RecordLink";
import { useAdminSession } from "@/modules/auth/context/sessionContext";
import { SignOutButton } from "@/modules/auth/components/session/SignOutButton";
import { ErrorState } from "@/shared/components/feedback/AsyncState";
import { LandaskabLogo } from "@/shared/components/branding/LandaskabLogo";

export function AccessDeniedPage() {
  const { user } = useAdminSession();
  if (!user || user.role !== "admin") return <Navigate replace to="/login" />;
  return (
    <main className="route-error-page">
      <div className="route-error-page__content">
        <div className="route-error-page__brand">
          <LandaskabLogo compact />
        </div>
        <ErrorState
          variant="page"
          icon={ShieldX}
          title="You don’t have permission to open this view."
          message={
            user?.role === "admin"
              ? "Ask a lead administrator to grant the required permission."
              : "Sign in with an administrator account."
          }
          actions={
            <>
              {user?.role === "admin" ? (
                <BackLink to="/admin/dashboard">Back to dashboard</BackLink>
              ) : null}
              <SignOutButton className="button button--secondary" />
            </>
          }
        />
      </div>
    </main>
  );
}
