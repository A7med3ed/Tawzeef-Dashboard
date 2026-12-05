import type { DetailTab } from "@/shared/components/navigation/DetailTabs";

const permissionCatalog = [
  "users.view", "users.update", "users.suspend", "users.assign_role",
  "organizations.view", "organizations.update", "organizations.override", "organizations.verify", "organizations.suspend", "organizations.archive", "organizations.trust", "organizations.transfer", "organizations.members.manage",
  "jobs.view", "jobs.create", "jobs.update", "jobs.publish", "jobs.close", "jobs.delete", "jobs.override",
  "applications.view", "applications.create", "applications.review", "applications.change_status", "applications.withdraw",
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
    { id: "account", label: "Account" },
    ...(jobSeeker ? [{ id: "profile", label: "Profile" }] : []),
    ...(!jobSeeker ? [{ id: "organizations", label: "Organizations", ...(memberships === undefined ? {} : { count: memberships }) }] : []),
    ...(jobSeeker ? [
      { id: "applications", label: "Applications", ...(applications === undefined ? {} : { count: applications }) },
      { id: "saved", label: "Saved & matches" },
      { id: "learning", label: "Learning", ...(learning === undefined ? {} : { count: learning }) },
    ] : []),
    { id: "privacy", label: "Privacy" },
    { id: "activity", label: "Activity" },
  ];
}
