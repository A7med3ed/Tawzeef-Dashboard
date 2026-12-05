import type { ReactNode } from "react";
import { ActiveFilters } from "@/shared/components/filters/ActiveFilters";

export function AdminPageHeader({
  eyebrow,
  title,
  description,
  actions,
  filters,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  filters?: Record<string, unknown>;
}) {
  return (
    <><header className="page-header">
      <div>
        {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
        <h1>{title}</h1>
        {description ? <p>{description}</p> : null}
      </div>
      {actions ? <div className="page-header__actions">{actions}</div> : null}
    </header>{filters ? <ActiveFilters filters={filters} /> : null}</>
  );
}
