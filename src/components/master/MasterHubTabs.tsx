import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { PortalHubCard } from '../common/PortalHubCard';
import { usePrefs } from '../../i18n/PrefsContext';

export type MasterHubTabItem<T extends string = string> = {
  id: T;
  labelEn: string;
  labelAr: string;
  descEn?: string;
  descAr?: string;
  icon: LucideIcon;
};

export type MasterHubTabsProps<T extends string = string> = {
  items: MasterHubTabItem<T>[];
  activeId: T;
  onChange: (id: T) => void;
  /** Hub-only (no active content yet) — same as store Reports. Default: always show grid. */
  className?: string;
  columnsClassName?: string;
  'aria-label'?: string;
};

/**
 * Master Admin big tab buttons — same PortalHubCard UI as merchant Reports / Marketing Tools.
 * Light Holst cards, dark ink, icon box → title → description.
 */
export function MasterHubTabs<T extends string = string>({
  items,
  activeId,
  onChange,
  className = '',
  columnsClassName = 'grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4',
  'aria-label': ariaLabel,
}: MasterHubTabsProps<T>) {
  const { locale, dir } = usePrefs();
  const isAr = locale === 'ar';

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`master-hub-tabs ${className}`.trim()}
      dir={dir}
      style={{ fontFamily: 'var(--font-ui)' }}
    >
      <div className={`u-equal-sections ${columnsClassName}`}>
        {items.map((tab) => (
          <PortalHubCard
            key={tab.id}
            icon={tab.icon}
            title={isAr ? tab.labelAr : tab.labelEn}
            description={
              isAr
                ? tab.descAr || tab.descEn || ''
                : tab.descEn || tab.descAr || ''
            }
            onClick={() => onChange(tab.id)}
            active={activeId === tab.id}
            isAr={isAr}
          />
        ))}
      </div>
    </div>
  );
}
