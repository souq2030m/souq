/** Pure Benefits helpers — node-test safe. */

import type { ExclusiveBenefitItem, ExclusiveBenefitsSettings } from '../../settings/coffeeModularSettings';

export function benefitHasContent(item: ExclusiveBenefitItem): boolean {
  return Boolean((item.titleEn || '').trim() || (item.titleAr || '').trim() || (item.descriptionEn || '').trim() || (item.descriptionAr || '').trim());
}

/** Storefront rows: hidden when enabled===false; unavailable stays visible (faded). */
export function visibleBenefitItems(settings: ExclusiveBenefitsSettings | null | undefined): ExclusiveBenefitItem[] {
  if (!settings || settings.enabled === false) return [];
  return (settings.items || []).filter((it) => it.enabled !== false && benefitHasContent(it));
}

export function benefitCardFaded(item: ExclusiveBenefitItem): boolean {
  return item.unavailable === true;
}
