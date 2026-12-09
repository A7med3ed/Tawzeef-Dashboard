import { EmptyState } from "@/shared/components/feedback/AsyncState";
import { GitCompareArrows } from "lucide-react";
import { auditChanges } from "@/modules/audit/utils/changes/auditChanges";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";
export function AuditChanges({ before, after }: { before: Record<string, unknown>; after: Record<string, unknown> }) {
  useT();
  const changes = auditChanges(before, after);
  return changes.length ? <div className="table-scroll"><table><caption className="sr-only">{tr("audit:auditChanges.redactedValueDifferences")}</caption><thead><tr><th>{tr("audit:auditChanges.field")}</th><th>{tr("audit:auditChanges.before")}</th><th>{tr("audit:auditChanges.after")}</th></tr></thead><tbody>{changes.map(change => <tr key={change.key}><th scope="row">{change.key}</th><td><pre>{change.before}</pre></td><td><pre>{change.after}</pre></td></tr>)}</tbody></table></div> : <EmptyState icon={GitCompareArrows} size="compact" message={tr("audit:auditChanges.noVisibleValueChangesSensitiveFields")} />;
}
