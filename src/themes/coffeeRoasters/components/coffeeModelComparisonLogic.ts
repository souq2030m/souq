/** Pure Model Comparison helpers — node-test safe. */

import type { ModelComparisonModel, ModelComparisonSettings, ModelComparisonSpec } from '../../settings/coffeeModularSettings';

export type ModelComparisonDevice = 'desktop' | 'tablet' | 'mobile';

export function modelHasContent(model: ModelComparisonModel): boolean {
  return Boolean(
    (model.nameEn || '').trim() ||
      (model.nameAr || '').trim() ||
      (model.image || '').trim() ||
      (model.productId || '').trim(),
  );
}

export function visibleModels(
  settings: ModelComparisonSettings | null | undefined,
): ModelComparisonModel[] {
  if (!settings || settings.enabled === false) return [];
  return (settings.models || []).filter((m) => m.enabled !== false && modelHasContent(m));
}

export function visibleSpecs(
  settings: ModelComparisonSettings | null | undefined,
): ModelComparisonSpec[] {
  if (!settings || settings.enabled === false) return [];
  return (settings.specs || []).filter(
    (s) => s.enabled !== false && Boolean((s.nameEn || '').trim() || (s.nameAr || '').trim()),
  );
}

export function modelComparisonShowsOnDevice(
  settings: ModelComparisonSettings | null | undefined,
  device: ModelComparisonDevice,
): boolean {
  if (!settings || settings.enabled === false) return false;
  if (device === 'desktop') return settings.showOnDesktop !== false;
  if (device === 'tablet') return settings.showOnTablet !== false;
  return settings.showOnMobile !== false;
}

export function specValueFor(
  spec: ModelComparisonSpec,
  modelId: string,
  lang: 'ar' | 'en',
): string {
  const cell = spec.values?.[modelId];
  if (!cell) return '';
  return (lang === 'ar' ? cell.valueAr : cell.valueEn) || '';
}
