import { tr } from "@/i18n";

const referencePermissions = new Set(["countries.manage", "currencies.manage", "industries.manage", "job_titles.manage", "skills.manage", "salary_options.manage"]);

function groupOf(permission: string) {
  return referencePermissions.has(permission) ? "reference" : permission.split(".")[0] ?? permission;
}

/** Plain-language title and description for a permission code, in the current language. */
export function permissionLabel(permission: string): { title: string; description: string } {
  const key = permission.replace(/\./g, "_");
  const title = tr(`users:permissions.${key}.title` as never);
  const description = tr(`users:permissions.${key}.description` as never);
  const known = title !== `permissions.${key}.title` && !title.endsWith(`.${key}.title`);
  return known ? { title, description } : { title: permission, description: "" };
}

export function permissionGroupLabel(group: string) {
  const label = tr(`users:permissionGroups.${group}` as never);
  return label.endsWith(`permissionGroups.${group}`) ? group : label;
}

/** Permissions grouped by area, keeping the catalog order inside each group. */
export function permissionGroups(permissions: readonly string[]): Array<[string, string[]]> {
  const groups = new Map<string, string[]>();
  for (const permission of permissions) {
    const group = groupOf(permission);
    groups.set(group, [...(groups.get(group) ?? []), permission]);
  }
  return [...groups.entries()];
}
