import { ErrorState } from "@/shared/components/feedback/AsyncState";
import {RequiredMark} from "@/shared/components/forms/AdminFormFields";
import { Form, Formik } from "formik";
import { Info, LockKeyhole } from "lucide-react";
import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import * as yup from "yup";
import { useAdminSession } from "@/modules/auth/context/sessionContext";
import { ApiError } from "@/shared/services/client";
import { AppLoadingState } from "@/shared/components/feedback/AppLoadingState";
import { LandaskabLogo } from "@/shared/components/branding/LandaskabLogo";
import { LanguageSwitcher } from "@/shared/components/navigation/LanguageSwitcher";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

const schema = yup.object({
  email: yup.string().email(() => tr("auth:loginPage.enterAValidEmailAddress")).required(() => tr("auth:loginPage.emailIsRequired")),
  password: yup.string().required(() => tr("auth:loginPage.passwordIsRequired")),
  remember: yup.boolean().required(),
});

export function LoginPage() {
  useT();
  const { user, loading, login, logout } = useAdminSession();
  const [failure, setFailure] = useState("");
  const navigate = useNavigate();
  const location = useLocation();
  const destination =
    typeof location.state === "object" && location.state && "from" in location.state
      ? String(location.state.from)
      : "/admin/dashboard";

  if (loading) return <AppLoadingState label={tr("auth:loginPage.checkingYourAdminSession")} />;
  if (user?.role === "admin") return <Navigate replace to="/admin/dashboard" />;

  return (
    <main className="login-page relative">
      <div className="absolute end-5 top-5 z-50 max-w-[calc(100vw-2.5rem)] sm:end-8 sm:top-8"><LanguageSwitcher compact /></div>
      <section className="login-panel login-panel--brand">
        <header className="flex shrink-0 flex-col items-start gap-3">
          <LandaskabLogo />
          <p className="eyebrow mb-0">{tr("auth:loginPage.internalWorkspace")}</p>
        </header>
        <div>
          <h1>{tr("auth:loginPage.runSupportAndGovernanceFromOne")}</h1>
          <p>{tr("auth:loginPage.everyPrivilegedChangeIsPermissionChecked")}</p>
        </div>
        <small>{tr("auth:loginPage.authorizedLandaskabAdministratorsOnly")}</small>
      </section>
      <section className="login-panel login-panel--form">
        <div className="login-card">
          <span className="login-card__icon"><LockKeyhole size={24} /></span>
          <p className="eyebrow">{tr("auth:loginPage.secureSignIn")}</p>
          <h2>{tr("auth:loginPage.welcomeBack")}</h2>
          <p>{tr("auth:loginPage.useYourAdministratorAccountToContinue")}</p>
          {user ? (
            <div role="status" aria-labelledby="shared-session-notice-title" className="my-5 flex min-w-0 items-start gap-3 rounded-xl border border-brand/20 bg-brand-soft/60 p-3.5 text-start sm:p-4">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-canvas/80 text-brand">
                <Info aria-hidden="true" className="size-4" />
              </span>
              <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                <p id="shared-session-notice-title" className="m-0 text-xs font-semibold leading-5 text-brand-dark">{tr("auth:loginPage.sharedBrowserSession")}</p>
                <p className="mb-0 mt-1 text-xs leading-5 text-brand-dark">{tr("auth:loginPage.thisBrowserIsSignedInTo")}</p>
                <p className="mb-0 mt-2 text-[0.6875rem] leading-[1.6] text-ink-muted">{tr("auth:loginPage.toKeepBothAccountsOpenUse")}</p>
              </div>
            </div>
          ) : null}
          <Formik
            initialValues={{ email: "", password: "", remember: false }}
            validationSchema={schema}
            onSubmit={async (values, helpers) => {
              setFailure("");
              try {
                const authenticated = await login(values.email, values.password, values.remember);
                if (authenticated.role !== "admin") {
                  await logout();
                  setFailure(tr("auth:loginPage.thisAccountDoesNotHaveAdministrator"));
                  return;
                }
                navigate(destination, { replace: true });
              } catch (error) {
                setFailure(error instanceof ApiError ? error.message : tr("auth:loginPage.signInFailedPleaseTryAgain"));
              } finally {
                helpers.setSubmitting(false);
              }
            }}
          >
            {({ values, errors, touched, handleChange, handleBlur, isSubmitting }) => (
              <Form noValidate className="form-stack">
                <label className="field">
                  <span>{tr("auth:loginPage.emailAddress")}{" "}<RequiredMark /></span>
                  <input
                    autoComplete="email"
                    autoFocus
                    name="email"
                    onBlur={handleBlur}
                    onChange={handleChange}
                    type="email"
                    value={values.email}
                  />
                  {touched.email && errors.email ? <small className="field-error">{errors.email}</small> : null}
                </label>
                <label className="field">
                  <span>{tr("auth:loginPage.password")}{" "}<RequiredMark /></span>
                  <input
                    autoComplete="current-password"
                    name="password"
                    onBlur={handleBlur}
                    onChange={handleChange}
                    type="password"
                    value={values.password}
                  />
                  {touched.password && errors.password ? <small className="field-error">{errors.password}</small> : null}
                </label>
                <label className="checkbox-field">
                  <input checked={values.remember} name="remember" onChange={handleChange} type="checkbox" />
                  <span>{tr("auth:loginPage.keepMeSignedInOnThis")}</span>
                </label>
                {failure ? <ErrorState variant="inline" message={<>{failure}</>}  className="form-error" /> : null}
                <button className="button button--primary button--wide" disabled={isSubmitting} type="submit">
                  {isSubmitting ? tr("auth:loginPage.signingIn") : tr("auth:loginPage.signInToOperations")}
                </button>
              </Form>
            )}
          </Formik>
        </div>
      </section>
    </main>
  );
}
