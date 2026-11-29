/**
 * Phase 5 — Featured Categories (Owner Top-3 from design refs).
 * 01 Hero Grid · 02 Circular Icons · 03 Lifestyle Strips
 * All 3 show until Owner kills weak · store_id · zero mock · local JPG placeholders.
 */

import {
  SOUQ_PLACEHOLDER_CAT_ABAYA,
  SOUQ_PLACEHOLDER_CAT_ACCESSORIES,
  SOUQ_PLACEHOLDER_CAT_BAGS,
  SOUQ_PLACEHOLDER_CAT_DRESSES,
  SOUQ_PLACEHOLDER_CAT_SHOES,
  SOUQ_PLACEHOLDER_CAT_WATCHES,
  refreshSouqPlaceholderUrl,
} from './souqMediaPlaceholders';
import { SOUQ_BRAND } from './souqBrandKit';

export type SouqFeaturedCatDesignOption =
  | 'option-1-hero-grid'
  | 'option-2-circular-icons'
  | 'option-3-lifestyle-strips';

export type SouqFeaturedCatVisibleDesigns = Record<SouqFeaturedCatDesignOption, boolean>;

export interface SouqFeaturedCategoryItem {
  id: string;
  nameEn: string;
  nameAr: string;
  descriptionEn: string;
  descriptionAr: string;
  imageUrl: string;
  linkUrl: string;
  icon: string;
  itemCountLabel: string;
  active: boolean;
}

export interface SouqFeaturedCategoriesSettings {
  enabled: boolean;
  designOption: SouqFeaturedCatDesignOption;
  visibleDesigns: SouqFeaturedCatVisibleDesigns;
  sectionTitleEn: string;
  sectionTitleAr: string;
  sectionSubtitleEn: string;
  sectionSubtitleAr: string;
  ctaTextEn: string;
  ctaTextAr: string;
  viewAllTextEn: string;
  viewAllTextAr: string;
  viewAllLink: string;
  items: SouqFeaturedCategoryItem[];
  /** Prefer live store categories when API returns rows */
  preferLiveCategories: boolean;
  maxItems: number;
  showItemCount: boolean;
  showIcons: boolean;
  useGlobalColors: boolean;
  backgroundColor: string;
  textColor: string;
  accentColor: string;
  /** Boxed = max-w-7xl · Full = edge-to-edge */
  contentWidth: 'boxed' | 'full';
  /** Lifetime infinite auto-slide (mobile + desktop) — Customize toggle */
  autoCarousel: boolean;
  /** Delay between auto steps (ms) — Customize */
  autoplayMs: number;
  /** Modern prev/next on laptop/desktop strips */
  showNavArrows: boolean;
  desktopVersion: boolean;
  mobileVersion: boolean;
}

export const DEFAULT_SOUQ_FEATURED_CAT_VISIBLE: SouqFeaturedCatVisibleDesigns = {
  'option-1-hero-grid': true,
  'option-2-circular-icons': true,
  'option-3-lifestyle-strips': true,
};

/** 1:1 label ↔ image — dedicated cat JPG each (v=12) */
export const DEFAULT_SOUQ_FEATURED_CAT_ITEMS: SouqFeaturedCategoryItem[] = [
  {
    id: 'cat-1',
    nameEn: 'Dresses',
    nameAr: 'فساتين',
    descriptionEn: 'New Collection',
    descriptionAr: 'مجموعة جديدة',
    imageUrl: SOUQ_PLACEHOLDER_CAT_DRESSES,
    linkUrl: '/shop',
    icon: 'hanger',
    itemCountLabel: '',
    active: true,
  },
  {
    id: 'cat-2',
    nameEn: 'Abayas',
    nameAr: 'عبايات',
    descriptionEn: 'Explore Collection',
    descriptionAr: 'استكشف المجموعة',
    imageUrl: SOUQ_PLACEHOLDER_CAT_ABAYA,
    linkUrl: '/shop',
    icon: 'abaya',
    itemCountLabel: '',
    active: true,
  },
  {
    id: 'cat-3',
    nameEn: 'Bags',
    nameAr: 'حقائب',
    descriptionEn: 'Shop Now',
    descriptionAr: 'تسوق الآن',
    imageUrl: SOUQ_PLACEHOLDER_CAT_BAGS,
    linkUrl: '/shop',
    icon: 'bag',
    itemCountLabel: '',
    active: true,
  },
  {
    id: 'cat-4',
    nameEn: 'Shoes',
    nameAr: 'أحذية',
    descriptionEn: 'Shop Now',
    descriptionAr: 'تسوق الآن',
    imageUrl: SOUQ_PLACEHOLDER_CAT_SHOES,
    linkUrl: '/shop',
    icon: 'shoe',
    itemCountLabel: '',
    active: true,
  },
  {
    id: 'cat-5',
    nameEn: 'Accessories',
    nameAr: 'إكسسوارات',
    descriptionEn: 'Shop Now',
    descriptionAr: 'تسوق الآن',
    imageUrl: SOUQ_PLACEHOLDER_CAT_ACCESSORIES,
    linkUrl: '/shop',
    icon: 'sparkle',
    itemCountLabel: '',
    active: true,
  },
  {
    id: 'cat-6',
    nameEn: 'Watches',
    nameAr: 'ساعات',
    descriptionEn: 'Shop Now',
    descriptionAr: 'تسوق الآن',
    imageUrl: SOUQ_PLACEHOLDER_CAT_WATCHES,
    linkUrl: '/shop',
    icon: 'sparkle',
    itemCountLabel: '',
    active: true,
  },
];

export const DEFAULT_SOUQ_FEATURED_CATEGORIES_SETTINGS: SouqFeaturedCategoriesSettings = {
  enabled: true,
  designOption: 'option-1-hero-grid',
  visibleDesigns: { ...DEFAULT_SOUQ_FEATURED_CAT_VISIBLE },
  sectionTitleEn: 'Featured Categories',
  sectionTitleAr: 'التصنيفات المميزة',
  sectionSubtitleEn: 'Shop by style',
  sectionSubtitleAr: 'تسوق حسب الأسلوب',
  ctaTextEn: 'Shop Now',
  ctaTextAr: 'تسوق الآن',
  viewAllTextEn: 'View All Categories',
  viewAllTextAr: 'عرض كل التصنيفات',
  viewAllLink: '/categories',
  items: DEFAULT_SOUQ_FEATURED_CAT_ITEMS.map((i) => ({ ...i })),
  /** Template pack keeps unique JPGs — live merge only when merchant has real cat images */
  preferLiveCategories: false,
  maxItems: 6,
  showItemCount: true,
  showIcons: true,
  useGlobalColors: true,
  backgroundColor: SOUQ_BRAND.surface,
  textColor: SOUQ_BRAND.text,
  accentColor: SOUQ_BRAND.primary,
  contentWidth: 'boxed',
  autoCarousel: true,
  autoplayMs: 4200,
  showNavArrows: true,
  desktopVersion: true,
  mobileVersion: true,
};

function str(v: unknown, fallback: string): string {
  return typeof v === 'string' && v.trim() ? v.trim() : fallback;
}
function bool(v: unknown, fallback: boolean): boolean {
  return typeof v === 'boolean' ? v : fallback;
}
function num(v: unknown, fallback: number, min: number, max: number): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function normalizeItem(raw: any, i: number): SouqFeaturedCategoryItem {
  const d = DEFAULT_SOUQ_FEATURED_CAT_ITEMS[i % DEFAULT_SOUQ_FEATURED_CAT_ITEMS.length];
  return {
    id: str(raw?.id, d.id),
    nameEn: str(raw?.nameEn ?? raw?.name, d.nameEn),
    nameAr: str(raw?.nameAr ?? raw?.name_ar, d.nameAr),
    descriptionEn: str(raw?.descriptionEn, d.descriptionEn),
    descriptionAr: str(raw?.descriptionAr, d.descriptionAr),
    imageUrl: (() => {
      const rawImg = String(raw?.imageUrl ?? raw?.image_url ?? '').trim();
      if (/souq_default_cat_watches\.jpg/i.test(rawImg)) return SOUQ_PLACEHOLDER_CAT_WATCHES;
      return refreshSouqPlaceholderUrl(rawImg, d.imageUrl);
    })(),
    linkUrl: str(raw?.linkUrl ?? raw?.url, d.linkUrl),
    icon: str(raw?.icon, d.icon),
    itemCountLabel: str(raw?.itemCountLabel, d.itemCountLabel),
    active: bool(raw?.active, true),
  };
}

export function listVisibleSouqFeaturedCatDesigns(
  settings: Pick<SouqFeaturedCategoriesSettings, 'visibleDesigns' | 'designOption' | 'enabled'>,
): SouqFeaturedCatDesignOption[] {
  const v = settings.visibleDesigns || DEFAULT_SOUQ_FEATURED_CAT_VISIBLE;
  const out: SouqFeaturedCatDesignOption[] = [];
  if (v['option-1-hero-grid'] !== false) out.push('option-1-hero-grid');
  if (v['option-2-circular-icons'] !== false) out.push('option-2-circular-icons');
  if (v['option-3-lifestyle-strips'] !== false) out.push('option-3-lifestyle-strips');
  if (out.length === 0 && settings.enabled !== false) {
    out.push(settings.designOption || 'option-1-hero-grid');
  }
  return out;
}

export function normalizeSouqFeaturedCategoriesSettings(
  raw?: Record<string, any> | SouqFeaturedCategoriesSettings | null,
): SouqFeaturedCategoriesSettings {
  const root = (raw && typeof raw === 'object' ? raw : {}) as Record<string, any>;
  const fc =
    root.featuredCategories && typeof root.featuredCategories === 'object'
      ? (root.featuredCategories as Record<string, any>)
      : root.enabled !== undefined || Array.isArray(root.items)
        ? root
        : {};
  const d = DEFAULT_SOUQ_FEATURED_CATEGORIES_SETTINGS;
  const designRaw = str(fc.designOption, d.designOption);
  const designOption: SouqFeaturedCatDesignOption =
    designRaw === 'option-2-circular-icons'
      ? 'option-2-circular-icons'
      : designRaw === 'option-3-lifestyle-strips'
        ? 'option-3-lifestyle-strips'
        : 'option-1-hero-grid';

  const visibleRaw =
    fc.visibleDesigns && typeof fc.visibleDesigns === 'object'
      ? (fc.visibleDesigns as Record<string, unknown>)
      : null;
  const visibleDesigns: SouqFeaturedCatVisibleDesigns = {
    'option-1-hero-grid': bool(
      visibleRaw?.['option-1-hero-grid'],
      d.visibleDesigns['option-1-hero-grid'],
    ),
    'option-2-circular-icons': bool(
      visibleRaw?.['option-2-circular-icons'],
      d.visibleDesigns['option-2-circular-icons'],
    ),
    'option-3-lifestyle-strips': bool(
      visibleRaw?.['option-3-lifestyle-strips'],
      d.visibleDesigns['option-3-lifestyle-strips'],
    ),
  };

  const itemsRaw = Array.isArray(fc.items) ? fc.items : [];
  const items =
    itemsRaw.length > 0
      ? itemsRaw.map((it, i) => normalizeItem(it, i))
      : d.items.map((it) => ({ ...it }));

  return {
    enabled: bool(fc.enabled, d.enabled),
    designOption,
    visibleDesigns,
    sectionTitleEn: str(fc.sectionTitleEn, d.sectionTitleEn),
    sectionTitleAr: str(fc.sectionTitleAr, d.sectionTitleAr),
    sectionSubtitleEn: str(fc.sectionSubtitleEn, d.sectionSubtitleEn),
    sectionSubtitleAr: str(fc.sectionSubtitleAr, d.sectionSubtitleAr),
    ctaTextEn: str(fc.ctaTextEn, d.ctaTextEn),
    ctaTextAr: str(fc.ctaTextAr, d.ctaTextAr),
    viewAllTextEn: str(fc.viewAllTextEn, d.viewAllTextEn),
    viewAllTextAr: str(fc.viewAllTextAr, d.viewAllTextAr),
    viewAllLink: str(fc.viewAllLink, d.viewAllLink),
    items,
    preferLiveCategories: bool(fc.preferLiveCategories, d.preferLiveCategories),
    maxItems: num(fc.maxItems, d.maxItems, 3, 12),
    showItemCount: bool(fc.showItemCount, d.showItemCount),
    showIcons: bool(fc.showIcons, d.showIcons),
    useGlobalColors: bool(fc.useGlobalColors, d.useGlobalColors),
    // Owner: never persist/serve solid royal purple as section wash
    backgroundColor: (() => {
      const raw = str(fc.backgroundColor, d.backgroundColor);
      if (/^#(?:2d0a4e|5b21b6|4c1d95|3b0764|12041f|581c87)$/i.test(raw)) return d.backgroundColor;
      return raw;
    })(),
    textColor: str(fc.textColor, d.textColor),
    accentColor: str(fc.accentColor, d.accentColor),
    contentWidth: fc.contentWidth === 'full' ? 'full' : 'boxed',
    autoCarousel: bool(fc.autoCarousel, d.autoCarousel),
    autoplayMs: num(fc.autoplayMs, d.autoplayMs, 2500, 12000),
    showNavArrows: bool(fc.showNavArrows, d.showNavArrows),
    desktopVersion: bool(fc.desktopVersion, d.desktopVersion),
    mobileVersion: bool(fc.mobileVersion, d.mobileVersion),
  };
}

/** Strip query → compare real file path (block duplicate hero reuse). */
function catImageKey(url: string): string {
  return String(url || '')
    .trim()
    .toLowerCase()
    .replace(/\?.*$/, '')
    .replace(/^.*\//, '');
}

/** Vite may 404 brand-new basenames until restart — map watches → hero_1. */
function fixStaleCatImageUrl(url: string, fallback: string): string {
  const raw = String(url || '').trim();
  if (/souq_default_cat_watches\.jpg/i.test(raw)) return SOUQ_PLACEHOLDER_CAT_WATCHES;
  return refreshSouqPlaceholderUrl(raw, fallback);
}

/** Force 1:1 unique images — never two labels share one JPG. */
export function dedupeFeaturedCategoryImages(
  items: SouqFeaturedCategoryItem[],
): SouqFeaturedCategoryItem[] {
  const used = new Set<string>();
  const pool = DEFAULT_SOUQ_FEATURED_CAT_ITEMS.map((d) => d.imageUrl);
  let poolIdx = 0;
  return items.map((it, i) => {
    const def = DEFAULT_SOUQ_FEATURED_CAT_ITEMS.find((d) => d.id === it.id);
    /** Known template ids → locked dedicated file */
    let imageUrl = def
      ? def.imageUrl
      : refreshSouqPlaceholderUrl(
          it.imageUrl,
          pool[i % pool.length],
        );
    let key = catImageKey(imageUrl);
    if (!key || used.has(key)) {
      while (poolIdx < pool.length * 3) {
        const candidate = pool[poolIdx % pool.length];
        poolIdx += 1;
        const ck = catImageKey(candidate);
        if (ck && !used.has(ck)) {
          imageUrl = candidate;
          key = ck;
          break;
        }
      }
    }
    if (key) used.add(key);
    return { ...it, imageUrl };
  });
}

export function ensureSouqFeaturedCategoriesTemplateFilled(
  raw?: Record<string, any> | SouqFeaturedCategoriesSettings | null,
): SouqFeaturedCategoriesSettings {
  const base = normalizeSouqFeaturedCategoriesSettings(raw);
  const byId = new Map(DEFAULT_SOUQ_FEATURED_CAT_ITEMS.map((i) => [i.id, i]));
  let items =
    base.items.length > 0
      ? base.items.map((it, i) => {
          const fb =
            byId.get(it.id) ||
            DEFAULT_SOUQ_FEATURED_CAT_ITEMS[i % DEFAULT_SOUQ_FEATURED_CAT_ITEMS.length];
          /** Template ids → always dedicated unique cat JPG (ignore stale hero reuse) */
          const imageUrl = byId.has(it.id)
            ? fb.imageUrl
            : fixStaleCatImageUrl(it.imageUrl, fb.imageUrl);
          return { ...it, imageUrl };
        })
      : DEFAULT_SOUQ_FEATURED_CAT_ITEMS.map((i) => ({ ...i }));
  for (const def of DEFAULT_SOUQ_FEATURED_CAT_ITEMS) {
    if (items.some((it) => it.id === def.id)) continue;
    if (items.length >= 6) break;
    items = [...items, { ...def }];
  }
  return {
    ...base,
    enabled: true,
    maxItems: Math.max(base.maxItems || 6, 6),
    items: dedupeFeaturedCategoryImages(items),
    autoCarousel: true,
    showNavArrows: true,
    desktopVersion: true,
    mobileVersion: true,
  };
}

/** Map live widget categories → section items (store_id isolated). */
export function mergeLiveCategoriesIntoFeatured(
  settings: SouqFeaturedCategoriesSettings,
  live: Array<{
    id: string;
    nameEn: string;
    nameAr: string;
    url: string;
    imageUrl?: string;
  }>,
): SouqFeaturedCategoriesSettings {
  if (!settings.preferLiveCategories || !live.length) return settings;
  const max = settings.maxItems || 8;
  const mapped: SouqFeaturedCategoryItem[] = live.slice(0, max).map((c, i) => {
    const fallback = DEFAULT_SOUQ_FEATURED_CAT_ITEMS[i % DEFAULT_SOUQ_FEATURED_CAT_ITEMS.length];
    return {
      id: String(c.id),
      nameEn: c.nameEn || fallback.nameEn,
      nameAr: c.nameAr || c.nameEn || fallback.nameAr,
      descriptionEn: fallback.descriptionEn,
      descriptionAr: fallback.descriptionAr,
      /** Missing/live-placeholder → unique fallback by slot (no shared hero_3) */
      imageUrl: fixStaleCatImageUrl(c.imageUrl || '', fallback.imageUrl),
      linkUrl: c.url || `/category/${encodeURIComponent(c.id)}`,
      icon: fallback.icon,
      itemCountLabel: fallback.itemCountLabel,
      active: true,
    };
  });
  return { ...settings, items: dedupeFeaturedCategoryImages(mapped) };
}

export const SOUQ_FEATURED_CAT_DESIGN_LABELS: Record<
  SouqFeaturedCatDesignOption,
  { titleEn: string; titleAr: string; descEn: string; descAr: string }
> = {
  'option-1-hero-grid': {
    titleEn: '01 Hero Categories',
    titleAr: '٠١ تصنيفات البطل',
    descEn: 'Large hero card + 3 stacked side cards',
    descAr: 'بطاقة كبيرة مع ٣ بطاقات جانبية',
  },
  'option-2-circular-icons': {
    titleEn: '02 Circular Icons',
    titleAr: '٠٢ أيقونات دائرية',
    descEn: '4 circles on screen · arrows move one at a time',
    descAr: '٤ دوائر على الشاشة · الأسهم تحرّك واحدةً تلو الآخر',
  },
  'option-3-lifestyle-strips': {
    titleEn: '03 Lifestyle Strips',
    titleAr: '٠٣ شرائط نمط الحياة',
    descEn: 'Full-height vertical category panels',
    descAr: 'لوحات عمودية بعرض كامل لكل تصنيف',
  },
};
