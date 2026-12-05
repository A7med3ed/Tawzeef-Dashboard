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

export function UserRoleEditor({ account, membership, self, busy, ask }: { account: AdminUser; membership?: EmployerAccountContext; self: boolean; busy: boolean; ask: (dialog: ConfirmDialogState, run: () => Promise<unknown>) => void }) {
  const { can } = useAdminSession();
  const platformRole = account.role ?? account.account_type;
  const disabled = !can("users.assign_role") || self || busy;
  const form = useAdminForm({
    initialValues: { role: platformRole }, enableReinitialize: true,
    validationSchema: yup.object({ role: yup.string().oneOf(["admin", account.account_type]).required("Select platform access.") }),
    onSubmit: ({ role }) => {
      if (disabled || role === platformRole) return;
      const next = role as NonNullable<AdminUser["role"]>;
      ask({ title: "Change platform access?", message: `Assign ${platformRoleLabel(next)} access to this account? The registered account type and any organization role remain unchanged. Permission safeguards still apply.`, confirmLabel: "Change access" }, () => usersApi.role(String(account.id), next));
    },
  });
  return <article className="panel"><AdminDetailPanelHeader icon={ShieldCheck} eyebrow="Access governance" title="Role governance" />
    <p className="muted">Platform Administrators manage the platform. Employer organization roles only apply within their organization.</p>
    <form className="form-stack" noValidate onSubmit={form.handleSubmit} aria-label="Platform access">
      <label className="field"><span>Platform access <RequiredMark /></span><ResponsiveSelect mobileTitle="Select platform access" disabled={disabled} {...form.getFieldProps("role")}>
        <option value="admin">Platform Administrator</option>
        <option value={account.account_type}>{platformRoleLabel(account.account_type)}</option>
      </ResponsiveSelect></label>
      <p className="muted">Registered account type: {platformRoleLabel(account.account_type)}. This stays unchanged when administrator access is granted or removed.</p>
      <AdminFormErrors form={form} />
      <button className="button button--primary" disabled={disabled || form.values.role === platformRole} type="submit">Save platform access</button>
    </form>
    {platformRole === "employer" ? membership ? <EmployerRoleEditor membership={membership} disabled={disabled} ask={ask} /> : <p className="muted">This employer has no organization membership. Add them through an organization invitation before assigning an organization role.</p> : null}
  </article>;
}

function EmployerRoleEditor({ membership, disabled, ask }: { membership: EmployerAccountContext; disabled: boolean; ask: (dialog: ConfirmDialogState, run: () => Promise<unknown>) => void }) {
  const { can } = useAdminSession();
  const locked = disabled || !membership.membership_id || membership.role === "owner" || !can("organizations.members.manage");
  const form = useAdminForm({
    initialValues: { role: membership.role }, enableReinitialize: true,
    validationSchema: yup.object({ role: yup.string().oneOf(["admin", "recruiter", "reviewer"]).required("Select an organization role.") }),
    onSubmit: ({ role }) => {
      if (locked || role === membership.role) return;
      ask({ title: "Change employer role?", message: `Assign ${employerLabel(role)} in ${membership.organization_name}? This does not grant Platform Administrator access or change ownership.`, confirmLabel: "Change role" }, () => usersApi.organizationRole(membership.organization_id, membership.membership_id!, role));
    },
  });
  return <form className="form-stack role-governance__organization" noValidate onSubmit={form.handleSubmit} aria-label="Employer organization role">
    <label className="field"><span>Employer organization role <RequiredMark /></span><ResponsiveSelect mobileTitle="Select employer organization role" disabled={locked} {...form.getFieldProps("role")}>
      {membership.role === "owner" ? <option value="owner">Owner</option> : null}
      {["admin", "recruiter", "reviewer"].map((role) => <option key={role} value={role}>{organizationRoleLabel(role)}</option>)}
    </ResponsiveSelect></label>
    <p className="muted">{membership.organization_name} · {humanize(membership.organization_type)}</p>
    {membership.role === "owner" ? <p className="muted">Owner changes require an ownership transfer, not a role change.</p> : null}
    {membership.role === "owner" && can("organizations.transfer") ? <DetailLink to="/admin/organizations/ownership-transfers">Ownership transfer queue</DetailLink> : null}
    <AdminFormErrors form={form} />
    <button className="button button--primary" disabled={locked || form.values.role === membership.role} type="submit">Save organization role</button>
  </form>;
}
