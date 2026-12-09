import labels from "./locales/en/shared/labels.json";
import { tr } from "./index";

/** Display only. Never use this result as an API/filter/selection value. */
export function enumLabel(value: string | null | undefined): string {
  if (!value) return "";
  const code = value
    .trim()
    .toLowerCase()
    .replace(/[\s/.-]+/g, "_");
  return Object.hasOwn(labels, code)
    ? tr(`labels:${code as keyof typeof labels}`)
    : value;
}
