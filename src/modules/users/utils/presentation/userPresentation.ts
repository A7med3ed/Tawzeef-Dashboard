import type { DetailTab } from "@/shared/components/navigation/DetailTabs";
import { tr } from "@/i18n";

const permissionCatalog = [
  "users.view", "users.update", "users.suspend", "users.assign_role",
  "organizations.view", "organizations.update", "organizations.override", "organizations.verify", "organizations.suspend", "organizations.archive", "organizations.trust", "organizations.transfer", "organizations.members.manage",
  "jobs.view", "jobs.create", "jobs.update", "jobs.publish", "jobs.close", "jobs.delete", "jobs.override",
  "applications.view", "applications.create", "applications.review", "applications.change_status", "applications.withdraw", "placements.manage",
  "courses.view", "courses.create", "courses.update", "courses.publish", "courses.delete", "courses.progress",
  "reports.view", "billing.view", "privacy.view", "privacy.manage", "support.view", "support.manage", "support.assign",
  "settings.manage", "ads.manage", "industries.manage", "job_titles.manage", "skills.manage", "countries.manage", "currencies.manage", "salary_options.manage", "audit_logs.view",
];

const employerPermissions = [
  "organizations.view", "organizations.update", "organizations.transfer", "organizations.members.manage",
  "jobs.view", "jobs.create", "jobs.update", "jobs.publish", "jobs.close", "jobs.delete",
  "applications.view", "applications.review", "applications.change_status",
  "courses.view", "reports.view",
];

const jobSeekerPermissions = [
  "jobs.view", "applications.view", "applications.create", "applications.withdraw",
  "courses.view", "courses.progress",
];

export function permissionsForAccount(accountType: "employer" | "job_seeker", currentRole: "admin" | "employer" | "job_seeker") {
  return currentRole === "admin" ? permissionCatalog : accountType === "employer" ? employerPermissions : jobSeekerPermissions;
}

export function tabsForAccount(accountType: "employer" | "job_seeker", memberships?: number, applications?: number, learning?: number): DetailTab[] {
  const jobSeeker = accountType === "job_seeker";
  return [
    { id: "account", label: tr("users:tabsForAccount.account") },
    ...(jobSeeker ? [{ id: "profile", label: tr("users:tabsForAccount.profile") }] : []),
    ...(!jobSeeker ? [{ id: "organizations", label: tr("users:tabsForAccount.organizations"), ...(memberships === undefined ? {} : { count: memberships }) }] : []),
    ...(jobSeeker ? [
      { id: "applications", label: tr("users:tabsForAccount.applications"), ...(applications === undefined ? {} : { count: applications }) },
      { id: "saved", label: tr("users:tabsForAccount.savedMatches") },
      { id: "learning", label: tr("users:tabsForAccount.learning"), ...(learning === undefined ? {} : { count: learning }) },
    ] : []),
    { id: "privacy", label: tr("users:tabsForAccount.privacy") },
    { id: "activity", label: tr("users:tabsForAccount.activity") },
  ];
}
