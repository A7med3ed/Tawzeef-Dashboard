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

const schema = yup.object({
  email: yup.string().email("Enter a valid email address.").required("Email is required."),
  password: yup.string().required("Password is required."),
  remember: yup.boolean().required(),
});

export function LoginPage() {
  const { user, loading, login, logout } = useAdminSession();
  const [failure, setFailure] = useState("");
  const navigate = useNavigate();
  const location = useLocation();
  const destination =
    typeof location.state === "object" && location.state && "from" in location.state
      ? String(location.state.from)
      : "/admin/dashboard";

  if (loading) return <AppLoadingState label="Checking your admin session…" />;
  if (user?.role === "admin") return <Navigate replace to="/admin/dashboard" />;

  return (
    <main className="login-page">
      <section className="login-panel login-panel--brand">
        <header className="flex shrink-0 flex-col items-start gap-3">
          <LandaskabLogo />
          <p className="eyebrow mb-0">Internal workspace</p>
        </header>
        <div>
          <h1>Run support and governance from one accountable view.</h1>
          <p>Every privileged change is permission-checked and recorded in the audit trail.</p>
        </div>
        <small>Authorized Landaskab administrators only</small>
      </section>
      <section className="login-panel login-panel--form">
        <div className="login-card">
          <span className="login-card__icon"><LockKeyhole size={24} /></span>
          <p className="eyebrow">Secure sign in</p>
          <h2>Welcome back</h2>
          <p>Use your administrator account to continue.</p>
          {user ? (
            <div role="status" aria-labelledby="shared-session-notice-title" className="my-5 flex min-w-0 items-start gap-3 rounded-xl border border-brand/20 bg-brand-soft/60 p-3.5 text-left sm:p-4">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-canvas/80 text-brand">
                <Info aria-hidden="true" className="size-4" />
              </span>
              <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                <p id="shared-session-notice-title" className="m-0 text-xs font-semibold leading-5 text-brand-dark">Shared browser session</p>
                <p className="mb-0 mt-1 text-xs leading-5 text-brand-dark">This browser is signed in to a customer account. Signing in here switches the shared browser session to your administrator account.</p>
                <p className="mb-0 mt-2 text-[0.6875rem] leading-[1.6] text-ink-muted">To keep both accounts open, use separate browser profiles.</p>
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
                  setFailure("This account does not have administrator access.");
                  return;
                }
                navigate(destination, { replace: true });
              } catch (error) {
                setFailure(error instanceof ApiError ? error.message : "Sign in failed. Please try again.");
              } finally {
                helpers.setSubmitting(false);
              }
            }}
          >
            {({ values, errors, touched, handleChange, handleBlur, isSubmitting }) => (
              <Form noValidate className="form-stack">
                <label className="field">
                  <span>Email address <RequiredMark /></span>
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
                  <span>Password <RequiredMark /></span>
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
                  <span>Keep me signed in on this device</span>
                </label>
                {failure ? <ErrorState variant="inline" message={<>{failure}</>}  className="form-error" /> : null}
                <button className="button button--primary button--wide" disabled={isSubmitting} type="submit">
                  {isSubmitting ? "Signing in…" : "Sign in to operations"}
                </button>
              </Form>
            )}
          </Formik>
        </div>
      </section>
    </main>
  );
}
