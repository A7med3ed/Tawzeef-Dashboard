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
import { tr } from "@/i18n";
import { permissionGroupLabel, permissionGroups, permissionLabel } from "@/modules/users/utils/presentation/permissionLabels";
import { useT } from "@/i18n/react";

export function UserPermissionsEditor({ account, self, busy, ask }: { account: AdminUser; self: boolean; busy: boolean; ask: (dialog: ConfirmDialogState, run: () => Promise<unknown>) => void }) {
  useT();
  const { can } = useAdminSession();
  const currentRole = account.role ?? account.account_type;
  const visible = permissionsForAccount(account.account_type, currentRole);
  const form = useAdminForm({ initialValues: { permissions: account.direct_permissions }, enableReinitialize: true, validationSchema: yup.object({ permissions: yup.array().of(yup.string().required()).required() }), onSubmit: ({ permissions }) => {
    if (self || !can("users.assign_role")) return;
    ask({ title: tr("users:userPermissionsEditor.replaceDirectPermissions"), message: tr("users:userPermissionsEditor.thisReplacesTheAccountSCurrent"), confirmLabel: tr("users:userPermissionsEditor.savePermissions") }, () => usersApi.permissions(String(account.id), permissions));
  } });
  return <article className="panel panel--wide"><div className="panel__header"><div><h2>{tr("users:userPermissionsEditor.directPermissions")}</h2><p>{tr("users:userPermissionsEditor.permissionsRelevantToAccessInheritedAccess", { value: platformRoleLabel(currentRole) })}</p></div><ShieldCheck /></div>
    <form noValidate onSubmit={form.handleSubmit} aria-label={tr("users:userPermissionsEditor.directPermissions")}><div className="permission-groups">{permissionGroups(visible).map(([group, permissions]) => (
      <fieldset className="permission-group" key={group}><legend>{permissionGroupLabel(group)}</legend><div className="permission-grid">{permissions.map((permission) => {
        const inherited = account.effective_permissions.includes(permission) && !form.values.permissions.includes(permission);
        const label = permissionLabel(permission);
        return <label className={inherited ? "permission-option permission-option--inherited" : "permission-option"} key={permission}>
          <input name="permissions" checked={form.values.permissions.includes(permission)} disabled={!can("users.assign_role") || self || busy} onChange={(event) => void form.setFieldValue("permissions", event.target.checked ? [...new Set([...form.values.permissions, permission])] : form.values.permissions.filter((item) => item !== permission))} type="checkbox" />
          <span className="permission-option__text"><strong>{label.title}</strong>{inherited ? <small>{tr("users:userPermissionsEditor.fromRole")}</small> : null}<span>{label.description}</span><code dir="ltr">{permission}</code></span>
        </label>;
      })}</div></fieldset>
    ))}</div><AdminFormErrors form={form} /><div className="button-row"><button className="button button--primary" disabled={!can("users.assign_role") || self || busy || !form.dirty} type="submit">{tr("users:userPermissionsEditor.savePermissions")}</button></div></form>
  </article>;
}
