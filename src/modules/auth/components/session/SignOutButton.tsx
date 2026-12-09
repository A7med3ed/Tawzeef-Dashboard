import { ErrorState } from "@/shared/components/feedback/AsyncState";
import { LogOut } from "lucide-react";
import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAdminSession } from "@/modules/auth/context/sessionContext";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

export function SignOutButton({ className = "" }: { className?: string }) {
  useT();
  const { logout } = useAdminSession();
  const navigate = useNavigate();
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const signOut = async () => {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setFailure("");
    try {
      await logout();
      navigate("/login", { replace: true });
    } catch (error) {
      setFailure(tr("auth:signOutButton.signOutFailed", { value: error instanceof Error ? error.message : tr("auth:signOutButton.pleaseTryAgain") }));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };
  return <>
    <button className={className} onClick={() => void signOut()} disabled={busy} aria-busy={busy} type="button"><LogOut size={16} aria-hidden="true" />{busy ? tr("auth:signOutButton.signingOut") : tr("auth:signOutButton.signOut")}</button>
    {failure ? <ErrorState variant="inline" message={<>{failure}</>}  className="form-error" /> : null}
  </>;
}
