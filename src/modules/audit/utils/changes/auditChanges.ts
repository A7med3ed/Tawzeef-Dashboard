import { tr } from "@/i18n";
const text = (value: unknown) => value === undefined ? tr("audit:auditLogDetailPage.notRecorded") : JSON.stringify(value, null, 2);
export function auditChanges(before: Record<string, unknown>, after: Record<string, unknown>) {
  return [...new Set([...Object.keys(before), ...Object.keys(after)])].sort().filter(key => JSON.stringify(before[key]) !== JSON.stringify(after[key])).map(key => ({ key, before: text(before[key]), after: text(after[key]) }));
}
