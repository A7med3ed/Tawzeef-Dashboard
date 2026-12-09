import { employerLabel, organizationRoleLabel, platformRoleLabel } from "@/modules/users/utils/presentation/employerLabel";
import * as yup from "yup";
import type { AdminUser, EmployerAccountContext } from "@/shared/services/generated/types.gen";
import { useAdminSession } from "@/modules/auth/context/sessionContext";
import { usersApi } from "@/modules/users/services/usersApi";
import { AdminDetailPanelHeader } from "@/shared/components/layout/AdminDetail";
import type { ConfirmDialogState } from "@/shared/components/feedback/ConfirmDialog";
import { DetailLink } from "@/shared/components/navigation/RecordLink";
import { ResponsiveSelect } from "@/shared/components/forms/ResponsiveSelect";
import {AdminFormErrors, RequiredMark} from "@/shared/components/forms/AdminFormFields";
import {useAdminForm} from "@/shared/hooks/forms/useAdminForm";
import {humanize} from "@/shared/utils/text/humanize";
import { ShieldCheck } from "lucide-react";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

export function UserRoleEditor({ account, membership, self, busy, ask }: { account: AdminUser; membership?: EmployerAccountContext; self: boolean; busy: boolean; ask: (dialog: ConfirmDialogState, run: () => Promise<unknown>) => void }) {
  useT();
  const { can } = useAdminSession();
  const platformRole = account.role ?? account.account_type;
  const disabled = !can("users.assign_role") || self || busy;
  const form = useAdminForm({
    initialValues: { role: platformRole }, enableReinitialize: true,
    validationSchema: yup.object({ role: yup.string().oneOf(["admin", account.account_type]).required(() => tr("users:userRoleEditor.selectPlatformAccess")) }),
    onSubmit: ({ role }) => {
      if (disabled || role === platformRole) return;
      const next = role as NonNullable<AdminUser["role"]>;
      ask({ title: tr("users:userRoleEditor.changePlatformAccess"), message: tr("users:userRoleEditor.assignAccessToThisAccountThe", { value: platformRoleLabel(next) }), confirmLabel: tr("users:userRoleEditor.changeAccess") }, () => usersApi.role(String(account.id), next));
    },
  });
  return <article className="panel"><AdminDetailPanelHeader icon={ShieldCheck} eyebrow={tr("users:userRoleEditor.accessGovernance")} title={tr("users:userRoleEditor.roleGovernance")} />
    <p className="muted">{tr("users:userRoleEditor.platformAdministratorsManageThePlatformEmployer")}</p>
    <form className="form-stack" noValidate onSubmit={form.handleSubmit} aria-label={tr("users:userRoleEditor.platformAccess")}>
      <label className="field"><span>{tr("users:userRoleEditor.platformAccess")}{" "}<RequiredMark /></span><ResponsiveSelect mobileTitle={tr("users:userRoleEditor.selectPlatformAccess_df4bf8")} disabled={disabled} {...form.getFieldProps("role")}>
        <option value="admin">{tr("users:userRoleEditor.platformAdministrator")}</option>
        <option value={account.account_type}>{platformRoleLabel(account.account_type)}</option>
      </ResponsiveSelect></label>
      <p className="muted">{tr("users:userRoleEditor.registeredAccountTypeThisStaysUnchanged", { value: platformRoleLabel(account.account_type) })}</p>
      <AdminFormErrors form={form} />
      <button className="button button--primary" disabled={disabled || form.values.role === platformRole} type="submit">{tr("users:userRoleEditor.savePlatformAccess")}</button>
    </form>
    {platformRole === "employer" ? membership ? <EmployerRoleEditor membership={membership} disabled={disabled} ask={ask} /> : <p className="muted">{tr("users:userRoleEditor.thisEmployerHasNoOrganizationMembership")}</p> : null}
  </article>;
}

function EmployerRoleEditor({ membership, disabled, ask }: { membership: EmployerAccountContext; disabled: boolean; ask: (dialog: ConfirmDialogState, run: () => Promise<unknown>) => void }) {
  useT();
  const { can } = useAdminSession();
  const locked = disabled || !membership.membership_id || membership.role === "owner" || !can("organizations.members.manage");
  const form = useAdminForm({
    initialValues: { role: membership.role }, enableReinitialize: true,
    validationSchema: yup.object({ role: yup.string().oneOf(["admin", "recruiter", "reviewer"]).required(() => tr("users:employerRoleEditor.selectAnOrganizationRole")) }),
    onSubmit: ({ role }) => {
      if (locked || role === membership.role) return;
      ask({ title: tr("users:employerRoleEditor.changeEmployerRole"), message: tr("users:employerRoleEditor.assignInThisDoesNotGrant", { value: employerLabel(role), organization_name: membership.organization_name }), confirmLabel: tr("users:employerRoleEditor.changeRole") }, () => usersApi.organizationRole(membership.organization_id, membership.membership_id!, role));
    },
  });
  return <form className="form-stack role-governance__organization" noValidate onSubmit={form.handleSubmit} aria-label={tr("users:employerRoleEditor.employerOrganizationRole")}>
    <label className="field"><span>{tr("users:employerRoleEditor.employerOrganizationRole")}{" "}<RequiredMark /></span><ResponsiveSelect mobileTitle={tr("users:employerRoleEditor.selectEmployerOrganizationRole")} disabled={locked} {...form.getFieldProps("role")}>
      {membership.role === "owner" ? <option value="owner">{tr("users:employerRoleEditor.owner")}</option> : null}
      {["admin", "recruiter", "reviewer"].map((role) => <option key={role} value={role}>{organizationRoleLabel(role)}</option>)}
    </ResponsiveSelect></label>
    <p className="muted">{membership.organization_name} · {humanize(membership.organization_type)}</p>
    {membership.role === "owner" ? <p className="muted">{tr("users:employerRoleEditor.ownerChangesRequireAnOwnershipTransfer")}</p> : null}
    {membership.role === "owner" && can("organizations.transfer") ? <DetailLink to="/admin/organizations/ownership-transfers">{tr("users:employerRoleEditor.ownershipTransferQueue")}</DetailLink> : null}
    <AdminFormErrors form={form} />
    <button className="button button--primary" disabled={locked || form.values.role === membership.role} type="submit">{tr("users:employerRoleEditor.saveOrganizationRole")}</button>
  </form>;
}
