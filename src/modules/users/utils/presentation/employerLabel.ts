import {humanize} from "@/shared/utils/text/humanize";
import type { AdminUser } from "@/shared/services/generated/types.gen";

export function organizationRoleLabel(role: string) {
  return role === "admin" ? "Organization Administrator" : humanize(role);
}

export function employerLabel(role?: string | null) {
  return role ? `Employer (${organizationRoleLabel(role)})` : "Employer";
}

export function platformRoleLabel(role: NonNullable<AdminUser["role"]>) {
  return role === "admin" ? "Platform Administrator" : role === "job_seeker" ? "Job seeker" : "Employer";
}

export function userRoleLabel(account: Pick<AdminUser, "role" | "account_type">, organizationRole?: string | null) {
  const role = account.role ?? account.account_type;
  return role === "employer" ? employerLabel(organizationRole) : platformRoleLabel(role);
}
