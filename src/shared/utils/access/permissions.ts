export function hasPermission(
  effectivePermissions: readonly string[] | null | undefined,
  requiredPermission: string,
) {
  return effectivePermissions?.includes(requiredPermission) ?? false;
}

export function hasEveryPermission(
  effectivePermissions: readonly string[] | null | undefined,
  requiredPermissions: readonly string[],
) {
  return requiredPermissions.every((permission) =>
    hasPermission(effectivePermissions, permission),
  );
}
