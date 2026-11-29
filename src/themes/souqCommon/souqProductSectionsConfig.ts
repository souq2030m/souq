/**
 * Phase 4 — Top / Upcoming / Advance product sections (Owner Top-2 each).
 * Doc: Fixed Products + Products Slider Pro + Detailed / Highlight showcase.
 * store_id catalog only · zero mock · empty = empty.
 */

import { SOUQ_BRAND, souqSectionSurfaceBg } from './souqBrandKit';

export type SouqProductRailDesign = 'option-1-grid' | 'option-2-slider';
export type SouqAdvancedProductDesign = 'option-1-detailed' | 'option-2-highlight-grid';

export type SouqProductSectionKind = 'topProducts' | 'upcomingProducts' | 'advancedProducts';

export type SouqProductRailVisible = Record<SouqProductRailDesign, boolean>;
export type SouqAdvancedProductVisible = Record<SouqAdvancedProductDesign, boolean>;

export interface SouqProductRailSettings {
  enabled: boolean;
  designOption: SouqProductRailDesign;
  visibleDesigns: SouqProductRailVisible;
  sectionTitleEn: string;
  sectionTitleAr: string;
  sectionSubtitleEn: string;
  sectionSubtitleAr: string;
  viewAllTextEn: string;
  viewAllTextAr: string;
  viewAllLink: string;
  showViewAll: boolean;
  limit: number;
  columns: number;
  equalHeight: boolean;
  compactMobile: boolean;
  autoCarousel: boolean;
  autoplayMs: number;
  showNavArrows: boolean;
  cardVariantMode: 'single' | 'mixed';
  useGlobalColors: boolean;
  backgroundColor: string;
  textColor: string;
  contentWidth: 'boxed' | 'full';
  desktopVersion: boolean;
  mobileVersion: boolean;
}

export interface SouqAdvancedProductsSettings {
  enabled: boolean;
  designOption: SouqAdvancedProductDesign;
  visibleDesigns: SouqAdvancedProductVisible;
  sectionTitleEn: string;
  sectionTitleAr: string;
  sectionSubtitleEn: string;
  sectionSubtitleAr: string;
  tickerTextEn: string;
  tickerTextAr: string;
  showTicker: boolean;
  /** Real product ids from this store — empty = first N from catalog */
  selectedProductIds: string[];
  limit: number;
  showBuyNow: boolean;
  showWhatsApp: boolean;
  useGlobalColors: boolean;
  backgroundColor: string;
  textColor: string;
  contentWidth: 'boxed' | 'full';
  desktopVersion: boolean;
  mobileVersion: boolean;
}

export const DEFAULT_SOUQ_PRODUCT_RAIL_VISIBLE: SouqProductRailVisible = {
  'option-1-grid': true,
  'option-2-slider': true,
};

export const DEFAULT_SOUQ_ADVANCED_PRODUCT_VISIBLE: SouqAdvancedProductVisible = {
  'option-1-detailed': true,
  'option-2-highlight-grid': true,
};

export const SOUQ_PRODUCT_RAIL_DESIGN_LABELS: Record<
  SouqProductRailDesign,
  { titleEn: string; titleAr: string; descEn: string; descAr: string }
> = {
  'option-1-grid': {
    titleEn: '1 — Fixed Product Grid',
    titleAr: '١ — شبكة منتجات ثابتة',
    descEn: 'Equal-height cards · badges · quick actions (Product Cards Pro)',
    descAr: 'بطاقات متساوية · شارات · إجراءات سريعة',
  },
  'option-2-slider': {
    titleEn: '2 — Animated Products Slider',
    titleAr: '٢ — شريط منتجات متحرك',
    descEn: 'Auto-play carousel · arrows · pause on hover (Slider Pro)',
    descAr: 'تمرير تلقائي · أسهم · توقف عند التمرير',
  },
};

export const SOUQ_ADVANCED_PRODUCT_DESIGN_LABELS: Record<
  SouqAdvancedProductDesign,
  { titleEn: string; titleAr: string; descEn: string; descAr: string }
> = {
  'option-1-detailed': {
    titleEn: '1 — Detailed Showcase',
    titleAr: '١ — عرض تفصيلي',
    descEn: 'Large gallery · buy now · WhatsApp · product switcher',
    descAr: 'معرض كبير · اشترِ الآن · واتساب · تبديل المنتج',
  },
  'option-2-highlight-grid': {
    titleEn: '2 — Highlight + Side Grid',
    titleAr: '٢ — مميز + شبكة جانبية',
    descEn: 'One featured card beside compact product grid',
    descAr: 'بطاقة مميزة بجانب شبكة منتجات مضغوطة',
  },
};

const railBase = (
  titleEn: string,
  titleAr: string,
  subEn: string,
  subAr: string,
): SouqProductRailSettings => ({
  enabled: true,
  designOption: 'option-1-grid',
  visibleDesigns: { ...DEFAULT_SOUQ_PRODUCT_RAIL_VISIBLE },
  sectionTitleEn: titleEn,
  sectionTitleAr: titleAr,
  sectionSubtitleEn: subEn,
  sectionSubtitleAr: subAr,
  viewAllTextEn: 'View All',
  viewAllTextAr: 'عرض الكل',
  viewAllLink: '/shop',
  showViewAll: true,
  limit: 8,
  columns: 4,
  equalHeight: true,
  compactMobile: true,
  autoCarousel: true,
  autoplayMs: 4200,
  showNavArrows: true,
  cardVariantMode: 'mixed',
  useGlobalColors: true,
  backgroundColor: SOUQ_BRAND.surface,
  textColor: SOUQ_BRAND.text,
  contentWidth: 'boxed',
  desktopVersion: true,
  mobileVersion: true,
});

export const DEFAULT_SOUQ_TOP_PRODUCTS: SouqProductRailSettings = railBase(
  'Top Products',
  'أفضل المنتجات',
  'Best sellers from this store',
  'الأكثر مبيعاً من هذا المتجر',
);

export const DEFAULT_SOUQ_UPCOMING_PRODUCTS: SouqProductRailSettings = railBase(
  'Upcoming Products',
  'المنتجات القادمة',
  'Latest arrivals',
  'أحدث الوصولات',
);

export const DEFAULT_SOUQ_ADVANCED_PRODUCTS: SouqAdvancedProductsSettings = {
  enabled: true,
  designOption: 'option-1-detailed',
  visibleDesigns: { ...DEFAULT_SOUQ_ADVANCED_PRODUCT_VISIBLE },
  sectionTitleEn: 'Advanced Product',
  sectionTitleAr: 'منتج متقدم',
  sectionSubtitleEn: 'Full details and quick checkout',
  sectionSubtitleAr: 'تفاصيل كاملة وطلب سريع',
  tickerTextEn: 'SPOTLIGHT · FAST KSA SHIPPING · SECURE CHECKOUT',
  tickerTextAr: 'عرض مميز • شحن سريع لجميع مدن المملكة • دفع آمن',
  showTicker: true,
  selectedProductIds: [],
  limit: 4,
  showBuyNow: true,
  showWhatsApp: true,
  useGlobalColors: true,
  backgroundColor: SOUQ_BRAND.surface,
  textColor: SOUQ_BRAND.text,
  contentWidth: 'boxed',
  desktopVersion: true,
  mobileVersion: true,
};

function str(v: unknown, fallback: string): string {
  const s = String(v ?? '').trim();
  return s || fallback;
}

function bool(v: unknown, fallback: boolean): boolean {
  if (typeof v === 'boolean') return v;
  return fallback;
}

function num(v: unknown, fallback: number, min: number, max: number): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

function normalizeRail(
  raw: Record<string, any> | null | undefined,
  defaults: SouqProductRailSettings,
): SouqProductRailSettings {
  const r = raw && typeof raw === 'object' ? raw : {};
  const designRaw = str(r.designOption, defaults.designOption);
  const designOption: SouqProductRailDesign =
    designRaw === 'option-2-slider' ? 'option-2-slider' : 'option-1-grid';
  const visIn = r.visibleDesigns && typeof r.visibleDesigns === 'object' ? r.visibleDesigns : {};
  const visibleDesigns: SouqProductRailVisible = {
    'option-1-grid': bool(visIn['option-1-grid'], defaults.visibleDesigns['option-1-grid']),
    'option-2-slider': bool(visIn['option-2-slider'], defaults.visibleDesigns['option-2-slider']),
  };
  return {
    enabled: bool(r.enabled, defaults.enabled),
    designOption,
    visibleDesigns,
    sectionTitleEn: str(r.sectionTitleEn ?? r.titleEn, defaults.sectionTitleEn),
    sectionTitleAr: str(r.sectionTitleAr ?? r.titleAr, defaults.sectionTitleAr),
    sectionSubtitleEn: str(r.sectionSubtitleEn ?? r.subtitleEn, defaults.sectionSubtitleEn),
    sectionSubtitleAr: str(r.sectionSubtitleAr ?? r.subtitleAr, defaults.sectionSubtitleAr),
    viewAllTextEn: str(r.viewAllTextEn, defaults.viewAllTextEn),
    viewAllTextAr: str(r.viewAllTextAr, defaults.viewAllTextAr),
    viewAllLink: str(r.viewAllLink, defaults.viewAllLink),
    showViewAll: bool(r.showViewAll ?? r.displayViewAll, defaults.showViewAll),
    limit: num(r.limit ?? r.numberOfProducts, defaults.limit, 4, 32),
    columns: num(r.columns, defaults.columns, 2, 6),
    equalHeight: bool(r.equalHeight, defaults.equalHeight),
    compactMobile: bool(r.compactMobile, defaults.compactMobile),
    autoCarousel: bool(r.autoCarousel, defaults.autoCarousel),
    autoplayMs: num(r.autoplayMs, defaults.autoplayMs, 2000, 12000),
    showNavArrows: bool(r.showNavArrows, defaults.showNavArrows),
    cardVariantMode: r.cardVariantMode === 'single' ? 'single' : 'mixed',
    useGlobalColors: bool(r.useGlobalColors, defaults.useGlobalColors),
    backgroundColor: souqSectionSurfaceBg(str(r.backgroundColor, defaults.backgroundColor), defaults.backgroundColor),
    textColor: str(r.textColor, defaults.textColor),
    contentWidth: r.contentWidth === 'full' ? 'full' : 'boxed',
    desktopVersion: bool(r.desktopVersion, defaults.desktopVersion),
    mobileVersion: bool(r.mobileVersion, defaults.mobileVersion),
  };
}

export function listVisibleSouqProductRailDesigns(
  settings: Pick<SouqProductRailSettings, 'visibleDesigns' | 'designOption' | 'enabled'>,
): SouqProductRailDesign[] {
  const v = settings.visibleDesigns || DEFAULT_SOUQ_PRODUCT_RAIL_VISIBLE;
  const out: SouqProductRailDesign[] = [];
  if (v['option-1-grid'] !== false) out.push('option-1-grid');
  if (v['option-2-slider'] !== false) out.push('option-2-slider');
  if (out.length === 0) out.push(settings.designOption || 'option-1-grid');
  return out;
}

export function listVisibleSouqAdvancedProductDesigns(
  settings: Pick<SouqAdvancedProductsSettings, 'visibleDesigns' | 'designOption' | 'enabled'>,
): SouqAdvancedProductDesign[] {
  const v = settings.visibleDesigns || DEFAULT_SOUQ_ADVANCED_PRODUCT_VISIBLE;
  const out: SouqAdvancedProductDesign[] = [];
  if (v['option-1-detailed'] !== false) out.push('option-1-detailed');
  if (v['option-2-highlight-grid'] !== false) out.push('option-2-highlight-grid');
  if (out.length === 0) out.push(settings.designOption || 'option-1-detailed');
  return out;
}

function pickSectionRoot(
  raw: Record<string, any> | null | undefined,
  key: SouqProductSectionKind,
): Record<string, any> {
  if (!raw || typeof raw !== 'object') return {};
  if (raw[key] && typeof raw[key] === 'object') return raw[key] as Record<string, any>;
  if (raw.enabled !== undefined || raw.sectionTitleEn || raw.designOption) return raw;
  return {};
}

export function normalizeSouqTopProductsSettings(
  raw?: Record<string, any> | SouqProductRailSettings | null,
): SouqProductRailSettings {
  return normalizeRail(pickSectionRoot(raw as any, 'topProducts'), DEFAULT_SOUQ_TOP_PRODUCTS);
}

export function normalizeSouqUpcomingProductsSettings(
  raw?: Record<string, any> | SouqProductRailSettings | null,
): SouqProductRailSettings {
  return normalizeRail(pickSectionRoot(raw as any, 'upcomingProducts'), DEFAULT_SOUQ_UPCOMING_PRODUCTS);
}

export function normalizeSouqAdvancedProductsSettings(
  raw?: Record<string, any> | SouqAdvancedProductsSettings | null,
): SouqAdvancedProductsSettings {
  const r = pickSectionRoot(raw as any, 'advancedProducts');
  const d = DEFAULT_SOUQ_ADVANCED_PRODUCTS;
  const designRaw = str(r.designOption, d.designOption);
  const designOption: SouqAdvancedProductDesign =
    designRaw === 'option-2-highlight-grid' ? 'option-2-highlight-grid' : 'option-1-detailed';
  const visIn = r.visibleDesigns && typeof r.visibleDesigns === 'object' ? r.visibleDesigns : {};
  const ids = Array.isArray(r.selectedProductIds)
    ? r.selectedProductIds.map((x: unknown) => String(x || '').trim()).filter(Boolean)
    : [];
  return {
    enabled: bool(r.enabled, d.enabled),
    designOption,
    visibleDesigns: {
      'option-1-detailed': bool(visIn['option-1-detailed'], d.visibleDesigns['option-1-detailed']),
      'option-2-highlight-grid': bool(
        visIn['option-2-highlight-grid'],
        d.visibleDesigns['option-2-highlight-grid'],
      ),
    },
    sectionTitleEn: str(r.sectionTitleEn ?? r.titleEn, d.sectionTitleEn),
    sectionTitleAr: str(r.sectionTitleAr ?? r.titleAr, d.sectionTitleAr),
    sectionSubtitleEn: str(r.sectionSubtitleEn ?? r.subtitleEn, d.sectionSubtitleEn),
    sectionSubtitleAr: str(r.sectionSubtitleAr ?? r.subtitleAr, d.sectionSubtitleAr),
    tickerTextEn: str(r.tickerTextEn, d.tickerTextEn),
    tickerTextAr: str(r.tickerTextAr, d.tickerTextAr),
    showTicker: bool(r.showTicker, d.showTicker),
    selectedProductIds: ids,
    limit: num(r.limit ?? r.maxItems, d.limit, 1, 12),
    showBuyNow: bool(r.showBuyNow, d.showBuyNow),
    showWhatsApp: bool(r.showWhatsApp, d.showWhatsApp),
    useGlobalColors: bool(r.useGlobalColors, d.useGlobalColors),
    backgroundColor: souqSectionSurfaceBg(str(r.backgroundColor, d.backgroundColor), d.backgroundColor),
    textColor: str(r.textColor, d.textColor),
    contentWidth: r.contentWidth === 'full' ? 'full' : 'boxed',
    desktopVersion: bool(r.desktopVersion, d.desktopVersion),
    mobileVersion: bool(r.mobileVersion, d.mobileVersion),
  };
}

export function ensureSouqTopProductsTemplateFilled(
  raw?: Record<string, any> | SouqProductRailSettings | null,
): SouqProductRailSettings {
  return normalizeSouqTopProductsSettings(raw);
}

export function ensureSouqUpcomingProductsTemplateFilled(
  raw?: Record<string, any> | SouqProductRailSettings | null,
): SouqProductRailSettings {
  return normalizeSouqUpcomingProductsSettings(raw);
}

export function ensureSouqAdvancedProductsTemplateFilled(
  raw?: Record<string, any> | SouqAdvancedProductsSettings | null,
): SouqAdvancedProductsSettings {
  return normalizeSouqAdvancedProductsSettings(raw);
}

/**
 * Prefer real featured / bestseller flags.
 * If none flagged (API omit / fresh catalog) → first N of real catalog (never invent rows).
 */
export function filterSouqTopProducts<T extends Record<string, any>>(
  catalog: T[],
  limit: number,
): T[] {
  const flagged = catalog.filter((p) => Boolean(p.isBestSeller || p.featured || p.is_featured));
  if (flagged.length > 0) return flagged.slice(0, limit);
  return catalog.slice(0, Math.max(0, limit));
}

/** Newest by createdAt / updatedAt / id — real catalog order only. */
export function filterSouqUpcomingProducts<T extends Record<string, any>>(
  catalog: T[],
  limit: number,
): T[] {
  const scored = [...catalog].sort((a, b) => {
    const ta = Date.parse(String(a.createdAt || a.created_at || a.updatedAt || a.updated_at || '')) || 0;
    const tb = Date.parse(String(b.createdAt || b.created_at || b.updatedAt || b.updated_at || '')) || 0;
    if (tb !== ta) return tb - ta;
    return String(b.id || '').localeCompare(String(a.id || ''));
  });
  return scored.slice(0, limit);
}

/** Selected ids first; else first N of catalog (no invent). */
export function filterSouqAdvancedProducts<T extends Record<string, any>>(
  catalog: T[],
  selectedIds: string[],
  limit: number,
): T[] {
  if (selectedIds.length > 0) {
    const map = new Map(catalog.map((p) => [String(p.id), p]));
    const picked: T[] = [];
    for (const id of selectedIds) {
      const row = map.get(String(id));
      if (row) picked.push(row);
      if (picked.length >= limit) break;
    }
    return picked;
  }
  return catalog.slice(0, limit);
}
