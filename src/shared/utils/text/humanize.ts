
export function humanize(value: string | null | undefined) {
  if (!value) return "—";
  return value
    .replace(/[_\\.-]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}
