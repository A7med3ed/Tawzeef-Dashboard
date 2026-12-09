import { HorizontalSelectionRow } from "@/shared/components/navigation/HorizontalSelectionRow";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

export type DetailTab = { id: string; label: string; count?: number };

export function DetailTabs({
  tabs,
  active,
  onChange,
  label = tr("ui:detailTabs.detailSections"),
}: {
  tabs: DetailTab[];
  active: string;
  onChange: (id: string) => void;
  label?: string;
}) {
  useT();
  return (
    <HorizontalSelectionRow
      as="nav"
      selection={active}
      className="detail-tabs"
      aria-label={label}
    >
      {tabs.map((tab) => (
        <button
          aria-current={active === tab.id ? "page" : undefined}
          className={
            active === tab.id ? "detail-tab detail-tab--active" : "detail-tab"
          }
          key={tab.id}
          onClick={() => onChange(tab.id)}
          type="button"
        >
          <span>{tab.label}</span>
          {tab.count === undefined ? null : <small>{tab.count}</small>}
        </button>
      ))}
    </HorizontalSelectionRow>
  );
}
