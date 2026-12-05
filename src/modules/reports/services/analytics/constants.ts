export const reportSections = [
  "marketplace",
  "learning",
  "trust",
  "billing",
  "support",
] as const;

export const reportPermissions = {
  marketplace: ["jobs.view", "applications.view"],
  learning: ["courses.view"],
  trust: ["organizations.view", "users.view"],
  billing: ["billing.view"],
  support: ["support.view"],
};
