/**
 * Central product-type registry for store catalog filters / pickers.
 * Merchant create methods: Single · Group · Bundled.
 * Only `available: true` types appear in Filters.
 */

export type ProductTypeId =
  | 'single'
  | 'grouped'
  | 'bundle'
  | 'physical'
  | 'custom_service'
  | 'digital'
  | 'variable';

export interface ProductTypeDef {
  id: ProductTypeId;
  /** Stable filter / storage value */
  value: string;
  labelEn: string;
  labelAr: string;
  /** When false, hide from Filters / pickers until wired */
  available: boolean;
}

export const PRODUCT_TYPES: readonly ProductTypeDef[] = [
  {
    id: 'single',
    value: 'single',
    labelEn: 'Single Product',
    labelAr: 'منتج واحد',
    available: true,
  },
  {
    id: 'grouped',
    value: 'grouped',
    labelEn: 'Group Product',
    labelAr: 'منتج جماعي',
    available: true,
  },
  {
    id: 'bundle',
    value: 'bundle',
    labelEn: 'Bundled Product',
    labelAr: 'منتج مجمّع',
    available: true,
  },
  // Legacy catalog kinds — kept for labels / matching, hidden from filter picker
  {
    id: 'physical',
    value: 'Physical Product',
    labelEn: 'Physical Product',
    labelAr: 'منتج جاهز (مادي)',
    available: false,
  },
  {
    id: 'custom_service',
    value: 'Custom Service',
    labelEn: 'Custom Service',
    labelAr: 'خدمة مخصصة (تنسيق)',
    available: false,
  },
  {
    id: 'digital',
    value: 'Digital Product',
    labelEn: 'Digital Product',
    labelAr: 'منتج رقمي (قسيمة)',
    available: false,
  },
  {
    id: 'variable',
    value: 'Variable Product',
    labelEn: 'Variable Product',
    labelAr: 'منتج متعدد الخيارات',
    available: false,
  },
] as const;

export function listAvailableProductTypes(): ProductTypeDef[] {
  return PRODUCT_TYPES.filter((t) => t.available);
}

export function listAllProductTypes(): readonly ProductTypeDef[] {
  return PRODUCT_TYPES;
}

/** Values that count as a "single" independent product in filters */
const SINGLE_TYPE_KEYS = new Set([
  'single',
  'simple',
  'ready-product',
  'ready',
  'physical',
  'physical product',
  'standard',
  'digital',
  'digital product',
  'custom service',
  'service',
]);

const GROUPED_TYPE_KEYS = new Set([
  'grouped',
  'group',
  'group product',
  'grouped-product',
  'grouped product',
  'grouped products',
]);

const BUNDLE_TYPE_KEYS = new Set([
  'bundle',
  'bundled',
  'bundled product',
  'product bundle',
  'باقة مجمعة',
]);

/** True when product type matches a filter target (single | grouped | bundle | legacy). */
export function productTypeMatchesFilter(productTypeRaw: string, filterValue: string): boolean {
  const pType = String(productTypeRaw || '').trim().toLowerCase();
  const target = String(filterValue || '').trim().toLowerCase();
  if (!target || target === 'all') return true;
  if (!pType) return target === 'single'; // empty → treat as single/default

  if (target === 'single' || target.includes('single')) {
    if (GROUPED_TYPE_KEYS.has(pType) || BUNDLE_TYPE_KEYS.has(pType)) return false;
    if (SINGLE_TYPE_KEYS.has(pType)) return true;
    // Unknown non-group/bundle codes → single family
    return !pType.includes('group') && !pType.includes('bundle');
  }
  if (target === 'grouped' || target.includes('group')) {
    return GROUPED_TYPE_KEYS.has(pType) || pType.includes('group');
  }
  if (target === 'bundle' || target.includes('bundle')) {
    return BUNDLE_TYPE_KEYS.has(pType) || pType.includes('bundle');
  }
  // Legacy exact / includes
  return pType === target || pType.includes(target) || target.includes(pType);
}

/** Extra aliases from catalog / editor (simple · grouped · ready-product, …) */
const PRODUCT_TYPE_ALIASES: Record<string, { en: string; ar: string }> = {
  single: { en: 'Single Product', ar: 'منتج واحد' },
  simple: { en: 'Single Product', ar: 'منتج واحد' },
  'ready-product': { en: 'Single Product', ar: 'منتج واحد' },
  ready: { en: 'Single Product', ar: 'منتج واحد' },
  physical: { en: 'Single Product', ar: 'منتج واحد' },
  'physical product': { en: 'Single Product', ar: 'منتج واحد' },
  standard: { en: 'Single Product', ar: 'منتج واحد' },
  grouped: { en: 'Group Product', ar: 'منتج جماعي' },
  group: { en: 'Group Product', ar: 'منتج جماعي' },
  'group product': { en: 'Group Product', ar: 'منتج جماعي' },
  'grouped-product': { en: 'Group Product', ar: 'منتج جماعي' },
  'grouped product': { en: 'Group Product', ar: 'منتج جماعي' },
  'grouped products': { en: 'Group Product', ar: 'منتج جماعي' },
  bundle: { en: 'Bundled Product', ar: 'منتج مجمّع' },
  bundled: { en: 'Bundled Product', ar: 'منتج مجمّع' },
  'bundled product': { en: 'Bundled Product', ar: 'منتج مجمّع' },
  'product bundle': { en: 'Bundled Product', ar: 'منتج مجمّع' },
  digital: { en: 'Single Product', ar: 'منتج واحد' },
  'digital product': { en: 'Single Product', ar: 'منتج واحد' },
  'custom service': { en: 'Single Product', ar: 'منتج واحد' },
  service: { en: 'Single Product', ar: 'منتج واحد' },
};

export function getProductTypeLabel(value: string, isAr: boolean): string {
  const raw = String(value || '').trim();
  if (!raw) return '';
  const key = raw.toLowerCase();
  const alias = PRODUCT_TYPE_ALIASES[key];
  if (alias) return isAr ? alias.ar : alias.en;

  const found = PRODUCT_TYPES.find(
    (t) =>
      t.value.toLowerCase() === key ||
      t.id === key ||
      t.labelEn.toLowerCase() === key ||
      t.labelAr === raw,
  );
  if (found) return isAr ? found.labelAr : found.labelEn;
  // Never leave raw English codes in Arabic chrome
  if (isAr && /^[a-z0-9 _-]+$/i.test(raw)) {
    return 'أخرى';
  }
  return raw;
}
