/** Pure Events & Masterclasses helpers — node-test safe. */

import type {
  EventMasterclassItem,
  EventsMasterclassesSettings,
} from '../../settings/coffeeModularSettings';

export function eventHasContent(item: EventMasterclassItem): boolean {
  return Boolean(
    (item.titleEn || '').trim() ||
      (item.titleAr || '').trim() ||
      (item.descriptionEn || '').trim() ||
      (item.descriptionAr || '').trim() ||
      (item.image || '').trim(),
  );
}

export function visibleEvents(settings: EventsMasterclassesSettings | null | undefined): EventMasterclassItem[] {
  if (!settings?.enabled) return [];
  return (settings.events || []).filter((e) => e.enabled !== false && eventHasContent(e));
}

export function spacingPx(spacing: EventsMasterclassesSettings['cardSpacing'] | undefined): number {
  if (spacing === 'small') return 12;
  if (spacing === 'large') return 28;
  return 20;
}
