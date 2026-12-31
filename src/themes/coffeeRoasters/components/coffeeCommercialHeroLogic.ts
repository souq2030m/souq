/** Pure Commercial Hero helpers — node-test safe (slides from theme settings only). */

import type {
  CommercialHeroFeature,
  CommercialHeroSettings,
  CommercialHeroSlide,
} from '../../settings/coffeeModularSettings';

export type CommercialHeroPreviewDevice = 'desktop' | 'tablet' | 'mobile';

export function commercialHeroShowsOnDevice(
  settings: CommercialHeroSettings | null | undefined,
  device: CommercialHeroPreviewDevice,
): boolean {
  if (!settings || settings.enabled === false) return false;
  if (device === 'desktop') return settings.showOnDesktop !== false;
  if (device === 'tablet') return settings.showOnTablet !== false;
  return settings.showOnMobile !== false;
}

/** Visible slides: enabled + title or image. */
export function visibleCommercialHeroSlides(
  settings: CommercialHeroSettings | null | undefined,
): CommercialHeroSlide[] {
  if (!settings || settings.enabled === false) return [];
  return (settings.slides || []).filter((slide) => {
    if (slide.enabled === false) return false;
    return Boolean(
      (slide.titleEn || '').trim() ||
        (slide.titleAr || '').trim() ||
        (slide.image || '').trim(),
    );
  });
}

export function visibleCommercialHeroFeatures(
  slide: CommercialHeroSlide | null | undefined,
): CommercialHeroFeature[] {
  if (!slide) return [];
  return (slide.features || []).filter((f) => {
    if (f.enabled === false) return false;
    return Boolean(
      (f.labelEn || '').trim() ||
        (f.labelAr || '').trim() ||
        (f.valueEn || '').trim() ||
        (f.valueAr || '').trim(),
    );
  });
}

export function commercialHeroWidthClass(
  width: CommercialHeroSettings['contentWidth'] | undefined,
): string {
  if (width === 'narrow') return 'max-w-3xl';
  if (width === 'medium') return 'max-w-5xl';
  if (width === 'full') return 'max-w-none';
  return 'max-w-[1360px]';
}
