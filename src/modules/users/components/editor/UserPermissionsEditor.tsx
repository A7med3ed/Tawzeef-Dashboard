import * as yup from "yup";
import { ShieldCheck } from "lucide-react";
import { useAdminSession } from "@/modules/auth/context/sessionContext";
import { usersApi } from "@/modules/users/services/usersApi";
import { permissionsForAccount } from "@/modules/users/utils/presentation/userPresentation";
import { platformRoleLabel } from "@/modules/users/utils/presentation/employerLabel";
import type { AdminUser } from "@/shared/services/generated/types.gen";
import type { ConfirmDialogState } from "@/shared/components/feedback/ConfirmDialog";
import {useAdminForm} from "@/shared/hooks/forms/useAdminForm";
import {AdminFormErrors} from "@/shared/components/forms/AdminFormFields";

export function UserPermissionsEditor({ account, self, busy, ask }: { account: AdminUser; self: boolean; busy: boolean; ask: (dialog: ConfirmDialogState, run: () => Promise<unknown>) => void }) {
  const { can } = useAdminSession();
  const currentRole = account.role ?? account.account_type;
  const visible = permissionsForAccount(account.account_type, currentRole);
  const form = useAdminForm({ initialValues: { permissions: account.direct_permissions }, enableReinitialize: true, validationSchema: yup.object({ permissions: yup.array().of(yup.string().required()).required() }), onSubmit: ({ permissions }) => {
    if (self || !can("users.assign_role")) return;
    ask({ title: "Replace direct permissions?", message: "This replaces the account’s current direct permission set. Permissions outside this view are preserved.", confirmLabel: "Save permissions" }, () => usersApi.permissions(String(account.id), permissions));
  } });
  return <article className="panel panel--wide"><div className="panel__header"><div><h2>Direct permissions</h2><p>Permissions relevant to {platformRoleLabel(currentRole)} access. Inherited access is labeled.</p></div><ShieldCheck /></div>
    <form noValidate onSubmit={form.handleSubmit} aria-label="Direct permissions"><div className="permission-grid">{visible.map((permission) => {
      const inherited = account.effective_permissions.includes(permission) && !form.values.permissions.includes(permission);
      return <label className={inherited ? "permission-option permission-option--inherited" : "permission-option"} key={permission}><input name="permissions" checked={form.values.permissions.includes(permission)} disabled={!can("users.assign_role") || self || busy} onChange={(event) => void form.setFieldValue("permissions", event.target.checked ? [...new Set([...form.values.permissions, permission])] : form.values.permissions.filter((item) => item !== permission))} type="checkbox" /><span>{permission}</span>{inherited ? <small>Role</small> : null}</label>;
    })}</div><AdminFormErrors form={form} /><div className="button-row"><button className="button button--primary" disabled={!can("users.assign_role") || self || busy || !form.dirty} type="submit">Save permissions</button></div></form>
  </article>;
}
