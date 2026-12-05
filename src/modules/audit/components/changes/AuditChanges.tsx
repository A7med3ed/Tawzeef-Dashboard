import { EmptyState } from "@/shared/components/feedback/AsyncState";
import { GitCompareArrows } from "lucide-react";
import { auditChanges } from "@/modules/audit/utils/changes/auditChanges";
export function AuditChanges({ before, after }: { before: Record<string, unknown>; after: Record<string, unknown> }) {
  const changes = auditChanges(before, after);
  return changes.length ? <div className="table-scroll"><table><caption className="sr-only">Redacted value differences</caption><thead><tr><th>Field</th><th>Before</th><th>After</th></tr></thead><tbody>{changes.map(change => <tr key={change.key}><th scope="row">{change.key}</th><td><pre>{change.before}</pre></td><td><pre>{change.after}</pre></td></tr>)}</tbody></table></div> : <EmptyState icon={GitCompareArrows} size="compact" message="No visible value changes; sensitive fields may be redacted." />;
}
