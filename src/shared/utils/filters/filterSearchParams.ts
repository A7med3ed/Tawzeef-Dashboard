/** Serialize filter state without changing the existing URL value semantics. */
export function filterSearchParams(
  values: object,
  omitUndefined = true,
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(values)
      .filter(
        ([, value]) => value !== "" && (!omitUndefined || value !== undefined),
      )
      .map(([key, value]) => [key, String(value)]),
  );
}
