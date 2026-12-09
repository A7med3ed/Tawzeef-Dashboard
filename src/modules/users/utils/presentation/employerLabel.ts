import {humanize} from "@/shared/utils/text/humanize";
import type { AdminUser } from "@/shared/services/generated/types.gen";
import { tr } from "@/i18n";

export function organizationRoleLabel(role: string) {
  return role === "admin" ? tr("users:employerLabel.organizationAdministrator") : humanize(role);
}

export function employerLabel(role?: string | null) {
  return role ? tr("users:employerLabel.employerWithRole", { role: organizationRoleLabel(role) }) : tr("users:usersPage.employer");
}

export function platformRoleLabel(role: NonNullable<AdminUser["role"]>) {
  return role === "admin" ? tr("users:usersPage.platformAdministrator") : role === "job_seeker" ? tr("users:usersPage.jobSeeker") : tr("users:usersPage.employer");
}

export function userRoleLabel(account: Pick<AdminUser, "role" | "account_type">, organizationRole?: string | null) {
  const role = account.role ?? account.account_type;
  return role === "employer" ? employerLabel(organizationRole) : platformRoleLabel(role);
}
