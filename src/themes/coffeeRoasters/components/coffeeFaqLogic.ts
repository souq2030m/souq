/** Pure FAQ helpers — node-test safe (items from theme settings only). */

import type { FaqItem, FaqSettings } from '../../settings/coffeeModularSettings';

export type FaqPreviewDevice = 'desktop' | 'tablet' | 'mobile';

export function faqShowsOnDevice(
  settings: FaqSettings | null | undefined,
  device: FaqPreviewDevice,
): boolean {
  if (!settings || settings.enabled === false) return false;
  if (device === 'desktop') return settings.showOnDesktop !== false;
  if (device === 'tablet') return settings.showOnTablet !== false;
  return settings.showOnMobile !== false;
}

/** Visible rows: enabled + at least one locale question filled. */
export function visibleFaqItems(settings: FaqSettings | null | undefined): FaqItem[] {
  if (!settings || settings.enabled === false) return [];
  return (settings.items || []).filter((it) => {
    if (it.enabled === false) return false;
    return Boolean((it.qEn || '').trim() || (it.qAr || '').trim());
  });
}

