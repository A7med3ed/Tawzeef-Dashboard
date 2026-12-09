import { ShieldX } from "lucide-react";
import { Navigate } from "react-router-dom";
import { BackLink } from "@/shared/components/navigation/RecordLink";
import { useAdminSession } from "@/modules/auth/context/sessionContext";
import { SignOutButton } from "@/modules/auth/components/session/SignOutButton";
import { ErrorState } from "@/shared/components/feedback/AsyncState";
import { LandaskabLogo } from "@/shared/components/branding/LandaskabLogo";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

export function AccessDeniedPage() {
  useT();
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
          title={tr("auth:accessDeniedPage.youDonTHavePermissionTo")}
          message={
            user?.role === "admin"
              ? tr("auth:accessDeniedPage.askALeadAdministratorToGrant")
              : tr("auth:accessDeniedPage.signInWithAnAdministratorAccount")
          }
          actions={
            <>
              {user?.role === "admin" ? (
                <BackLink to="/admin/dashboard">{tr("auth:accessDeniedPage.backToDashboard")}</BackLink>
              ) : null}
              <SignOutButton className="button button--secondary" />
            </>
          }
        />
      </div>
    </main>
  );
}
