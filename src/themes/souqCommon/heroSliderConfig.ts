/**
 * Phase 3 — Advanced Hero Slider (Top-2 designs).
 * Doc: Advanced Slider · image/video · arrows · dots · CTA · store_id · zero mock.
 * Placeholders only — no Unsplash/stock on provision path.
 */

import {
  SOUQ_PLACEHOLDER_HERO,
  SOUQ_PLACEHOLDER_HERO_ALT,
  SOUQ_PLACEHOLDER_HERO_CLOTHES,
  SOUQ_PLACEHOLDER_HERO_SHOES,
  refreshSouqPlaceholderUrl,
} from './souqMediaPlaceholders';
import { SOUQ_BRAND } from './souqBrandKit';

export type SouqHeroDesignOption =
  | 'option-1-classic-full'
  | 'option-2-split-content';

/** Labels live in config (not component file) so Vite Fast Refresh stays stable. */
export const SOUQ_HERO_DESIGN_LABELS: Record<
  SouqHeroDesignOption,
  { titleEn: string; titleAr: string; descEn: string; descAr: string }
> = {
  'option-1-classic-full': {
    titleEn: '01 Photo + Ivory Panel Slider',
    titleAr: '٠١ سلايدر الزجاج الطبقي',
    descEn: 'Full-bleed photo · ivory content panel · heading · text · pill CTA · arrows',
    descAr: 'صورة منتج كاملة · لوحة زجاجية · زر عام · بدون تظليل داكن',
  },
  'option-2-split-content': {
    titleEn: '02 Split Content Slider',
    titleAr: '٠٢ سلايدر المحتوى المنقسم',
    descEn: 'Cream copy panel · global CTA · clean product photo',
    descAr: 'لوحة كريمية · زر عام · صورة منتج نظيفة',
  },
};

export type SouqHeroTransition = 'fade' | 'slide';
export type SouqHeroMediaType = 'image' | 'video';

export interface SouqHeroSlide {
  id: string;
  mediaType: SouqHeroMediaType;
  imageDesktop: string;
  imageMobile: string;
  videoUrl: string;
  titleEn: string;
  titleAr: string;
  subtitleEn: string;
  subtitleAr: string;
  buttonTextEn: string;
  buttonTextAr: string;
  buttonLink: string;
  active: boolean;
}

/** Owner Top-2 compare: which designs are on the storefront (both on until Owner kills one). */
export type SouqHeroVisibleDesigns = Record<SouqHeroDesignOption, boolean>;

export interface SouqHeroSliderSettings {
  enabled: boolean;
  /** Preferred / winner design (also used when only one visible). */
  designOption: SouqHeroDesignOption;
  /**
   * Top-2 rule (non-Navbar): both designs show by default.
   * Owner later sets one to false — only the good one remains.
   */
  visibleDesigns: SouqHeroVisibleDesigns;
  slides: SouqHeroSlide[];
  autoplay: boolean;
  autoplayMs: number;
  pauseOnHover: boolean;
  transition: SouqHeroTransition;
  showArrows: boolean;
  showDots: boolean;
  heightDesktopPx: number;
  heightMobilePx: number;
  overlayOpacity: number;
  contentAlign: 'start' | 'center' | 'end';
  useGlobalButtonColors: boolean;
  buttonBgColor: string;
  buttonTextColor: string;
  buttonStyle: 'filled' | 'outline';
  /** Boxed = max-w-7xl · Full = edge-to-edge media */
  contentWidth: 'boxed' | 'full';
  desktopVersion: boolean;
  mobileVersion: boolean;
  mergeWithHeader: boolean;
}

/**
 * ONE product pack for the whole theme (watch · bag · clothes · shoes).
 * NO cars. Classic / Split only change layout — same slides.
 */
export const DEFAULT_SOUQ_HERO_SLIDES: SouqHeroSlide[] = [
  {
    id: 'hero-slide-1',
    mediaType: 'image',
    imageDesktop: SOUQ_PLACEHOLDER_HERO,
    imageMobile: SOUQ_PLACEHOLDER_HERO,
    videoUrl: '',
    titleEn: 'Luxury Watches',
    titleAr: 'ساعات فاخرة',
    subtitleEn: 'Precision timepieces for every occasion.',
    subtitleAr: 'ساعات دقيقة لكل مناسبة',
    buttonTextEn: 'Shop Now',
    buttonTextAr: 'تسوق الآن',
    buttonLink: '/shop',
    active: true,
  },
  {
    id: 'hero-slide-2',
    mediaType: 'image',
    imageDesktop: SOUQ_PLACEHOLDER_HERO_ALT,
    imageMobile: SOUQ_PLACEHOLDER_HERO_ALT,
    videoUrl: '',
    titleEn: 'Premium Handbags',
    titleAr: 'حقائب يد فاخرة',
    subtitleEn: 'Crafted bags for work and travel.',
    subtitleAr: 'حقائب مصنوعة بعناية للعمل والسفر',
    buttonTextEn: 'Shop the Collection',
    buttonTextAr: 'تسوّق المجموعة',
    buttonLink: '/shop',
    active: true,
  },
  {
    id: 'hero-slide-3',
    mediaType: 'image',
    imageDesktop: SOUQ_PLACEHOLDER_HERO_CLOTHES,
    imageMobile: SOUQ_PLACEHOLDER_HERO_CLOTHES,
    videoUrl: '',
    titleEn: 'Fresh Apparel',
    titleAr: 'أحدث الملابس',
    subtitleEn: 'Everyday clothes with premium comfort.',
    subtitleAr: 'ملابس يومية براحة فاخرة',
    buttonTextEn: 'Shop Now',
    buttonTextAr: 'تسوق الآن',
    buttonLink: '/shop',
    active: true,
  },
  {
    id: 'hero-slide-4',
    mediaType: 'image',
    imageDesktop: SOUQ_PLACEHOLDER_HERO_SHOES,
    imageMobile: SOUQ_PLACEHOLDER_HERO_SHOES,
    videoUrl: '',
    titleEn: 'Elegant Shoes',
    titleAr: 'أحذية أنيقة',
    subtitleEn: 'Premium footwear for every step.',
    subtitleAr: 'أحذية فاخرة لكل خطوة',
    buttonTextEn: 'Shop Now',
    buttonTextAr: 'تسوق الآن',
    buttonLink: '/shop',
    active: true,
  },
];

/** Docs Top-2: Classic Hero + Split Content — both ON for Owner compare (docs/46). */
export const DEFAULT_SOUQ_HERO_VISIBLE_DESIGNS: SouqHeroVisibleDesigns = {
  'option-1-classic-full': true,
  'option-2-split-content': true,
};

export const DEFAULT_SOUQ_HERO_SLIDER_SETTINGS: SouqHeroSliderSettings = {
  enabled: true,
  designOption: 'option-1-classic-full',
  /** Both Top-2 designs ON until Owner turns one off */
  visibleDesigns: { ...DEFAULT_SOUQ_HERO_VISIBLE_DESIGNS },
  slides: DEFAULT_SOUQ_HERO_SLIDES.map((s) => ({ ...s })),
  autoplay: true,
  autoplayMs: 5500,
  pauseOnHover: true,
  transition: 'fade',
  showArrows: true,
  showDots: true,
  /** Docs Advanced Slider look — taller full-bleed hero */
  heightDesktopPx: 600,
  heightMobilePx: 440,
  /** Owner: no dark overlay on product photos (Layered Glass uses frosted panel instead) */
  overlayOpacity: 0,
  contentAlign: 'start',
  useGlobalButtonColors: true,
  buttonBgColor: SOUQ_BRAND.primary,
  buttonTextColor: SOUQ_BRAND.white,
  /** Filled CTA — no border / no shadow (Owner) */
  buttonStyle: 'filled',
  contentWidth: 'full',
  desktopVersion: true,
  mobileVersion: true,
  mergeWithHeader: false,
};

/** Designs currently shown (Owner compare → later kill weak). */
export function listVisibleSouqHeroDesigns(
  settings: Pick<SouqHeroSliderSettings, 'visibleDesigns' | 'designOption' | 'enabled'>,
): SouqHeroDesignOption[] {
  const v = settings.visibleDesigns || DEFAULT_SOUQ_HERO_VISIBLE_DESIGNS;
  const out: SouqHeroDesignOption[] = [];
  if (v['option-1-classic-full'] !== false) out.push('option-1-classic-full');
  if (v['option-2-split-content'] !== false) out.push('option-2-split-content');
  if (out.length === 0 && settings.enabled !== false) {
    out.push(settings.designOption || 'option-1-classic-full');
  }
  return out;
}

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

function normalizeSlide(raw: unknown, idx: number): SouqHeroSlide {
  const d = DEFAULT_SOUQ_HERO_SLIDES[idx % DEFAULT_SOUQ_HERO_SLIDES.length];
  const s = (raw && typeof raw === 'object' ? raw : {}) as Record<string, any>;
  const desk = refreshSouqPlaceholderUrl(
    str(s.imageDesktop || s.imageUrl || s.image, ''),
    d.imageDesktop,
  );
  const mob = refreshSouqPlaceholderUrl(
    str(s.imageMobile || s.imageDesktop || s.imageUrl || s.image, ''),
    d.imageMobile,
  );
  const titleEnRaw = str(s.titleEn || s.title, '');
  const titleArRaw = str(s.titleAr, '');
  const legacyWelcome =
    /welcome to your online store/i.test(titleEnRaw) ||
    titleArRaw.includes('مرحباً بكم في متجركم');
  return {
    id: str(s.id, d.id),
    mediaType: s.mediaType === 'video' ? 'video' : 'image',
    imageDesktop: desk,
    imageMobile: mob,
    videoUrl: typeof s.videoUrl === 'string' ? s.videoUrl : '',
    titleEn: legacyWelcome || !titleEnRaw ? d.titleEn : titleEnRaw,
    titleAr: legacyWelcome || !titleArRaw ? d.titleAr : titleArRaw,
    subtitleEn: str(s.subtitleEn || s.subtitle, d.subtitleEn),
    subtitleAr: str(s.subtitleAr, d.subtitleAr),
    buttonTextEn: str(s.buttonTextEn || s.primaryBtn, d.buttonTextEn),
    buttonTextAr: str(s.buttonTextAr || s.primaryBtnAr, d.buttonTextAr),
    buttonLink: str(s.buttonLink || s.primaryLink || s.link, d.buttonLink),
    active: bool(s.active, true),
  };
}

/** Accept settings root or { heroSlider } / legacy slides array. */
export function normalizeSouqHeroSliderSettings(
  raw?: Record<string, any> | SouqHeroSliderSettings | null,
): SouqHeroSliderSettings {
  const root = (raw && typeof raw === 'object' ? raw : {}) as Record<string, any>;
  const hs =
    root.heroSlider && typeof root.heroSlider === 'object'
      ? (root.heroSlider as Record<string, any>)
      : root.enabled !== undefined || Array.isArray(root.slides)
        ? root
        : {};
  const d = DEFAULT_SOUQ_HERO_SLIDER_SETTINGS;
  const slidesRaw = Array.isArray(hs.slides)
    ? hs.slides
    : Array.isArray(root.slides)
      ? root.slides
      : [];
  const slides =
    slidesRaw.length > 0
      ? slidesRaw.map((s, i) => normalizeSlide(s, i))
      : d.slides.map((s) => ({ ...s }));

  const visibleRaw =
    hs.visibleDesigns && typeof hs.visibleDesigns === 'object'
      ? (hs.visibleDesigns as Record<string, unknown>)
      : null;
  const visibleDesigns: SouqHeroVisibleDesigns = {
    'option-1-classic-full': bool(
      visibleRaw?.['option-1-classic-full'],
      d.visibleDesigns['option-1-classic-full'],
    ),
    'option-2-split-content': bool(
      visibleRaw?.['option-2-split-content'],
      d.visibleDesigns['option-2-split-content'],
    ),
  };

  return {
    enabled: bool(hs.enabled, d.enabled),
    designOption:
      hs.designOption === 'option-2-split-content'
        ? 'option-2-split-content'
        : 'option-1-classic-full',
    visibleDesigns,
    slides,
    autoplay: bool(hs.autoplay, d.autoplay),
    autoplayMs: num(hs.autoplayMs, d.autoplayMs, 2000, 20000),
    pauseOnHover: bool(hs.pauseOnHover, d.pauseOnHover),
    transition: hs.transition === 'slide' ? 'slide' : 'fade',
    showArrows: bool(hs.showArrows, d.showArrows),
    showDots: bool(hs.showDots, d.showDots),
    heightDesktopPx: (() => {
      const h = num(hs.heightDesktopPx, d.heightDesktopPx, 220, 900);
      // Migrate old short defaults → docs-taller hero
      if (h === 420 || h === 400 || h === 380) return d.heightDesktopPx;
      return h;
    })(),
    heightMobilePx: (() => {
      const h = num(hs.heightMobilePx, d.heightMobilePx, 180, 700);
      if (h === 320 || h === 280 || h === 300) return d.heightMobilePx;
      return h;
    })(),
    overlayOpacity: (() => {
      const o = num(hs.overlayOpacity, d.overlayOpacity, 0, 0.85);
      // Migrate old purple scrim defaults → no overlay (Owner)
      if (o === 0.42 || o === 0.35 || o === 0.4) return 0;
      return o;
    })(),
    contentAlign:
      hs.contentAlign === 'center' || hs.contentAlign === 'end' ? hs.contentAlign : 'start',
    useGlobalButtonColors: bool(hs.useGlobalButtonColors, d.useGlobalButtonColors),
    buttonBgColor: str(hs.buttonBgColor, d.buttonBgColor),
    buttonTextColor: str(hs.buttonTextColor, d.buttonTextColor),
    buttonStyle:
      hs.buttonStyle === 'filled'
        ? 'filled'
        : hs.buttonStyle === 'outline'
          ? 'outline'
          : d.buttonStyle,
    desktopVersion: bool(hs.desktopVersion, d.desktopVersion),
    mobileVersion: bool(hs.mobileVersion, d.mobileVersion),
    contentWidth: hs.contentWidth === 'boxed' ? 'boxed' : 'full',
    mergeWithHeader: bool(hs.mergeWithHeader, d.mergeWithHeader),
  };
}

/** Stale / car / empty → force shared product pack (watch·bag·clothes·shoes). */
function slidesNeedProductPackReset(slides: SouqHeroSlide[]): boolean {
  if (!slides.length) return true;
  const blob = slides
    .map(
      (s) =>
        `${s.titleEn} ${s.titleAr} ${s.subtitleEn} ${s.subtitleAr} ${s.imageDesktop} ${s.imageMobile}`,
    )
    .join(' ')
    .toLowerCase();
  const hasProductHero = /souq_default_hero_[1-4]\.jpg/i.test(blob);
  const looksCarOrStale =
    /drive in style|سيارات|مركبات|vehicle|sedan|unsplash|pexels|\.svg(\?|$)|women in|fashion model|اكتشف أسلوبك|أناقة ملابس|modest fashion|elegant dresses|فساتين|عبايات|default_cat_/i.test(
      blob,
    );
  const missingShoesPack = /drive in style|سيارات فاخرة/i.test(blob);
  return looksCarOrStale || missingShoesPack || !hasProductHero;
}

export function ensureSouqHeroSliderTemplateFilled(
  raw?: Record<string, any> | SouqHeroSliderSettings | null,
): SouqHeroSliderSettings {
  const base = normalizeSouqHeroSliderSettings(raw);
  const resetPack = slidesNeedProductPackReset(base.slides);
  return {
    ...base,
    enabled: true,
    useGlobalButtonColors: true,
    slides: resetPack
      ? DEFAULT_SOUQ_HERO_SLIDES.map((s) => ({ ...s }))
      : base.slides.map((s, i) => {
          const d = DEFAULT_SOUQ_HERO_SLIDES[i % DEFAULT_SOUQ_HERO_SLIDES.length];
          return {
            ...s,
            imageDesktop: refreshSouqPlaceholderUrl(s.imageDesktop, d.imageDesktop),
            imageMobile: refreshSouqPlaceholderUrl(s.imageMobile, d.imageMobile),
          };
        }),
    heightDesktopPx: base.heightDesktopPx <= 560 ? 600 : base.heightDesktopPx,
    heightMobilePx: base.heightMobilePx <= 400 ? 440 : base.heightMobilePx,
    showArrows: true,
    showDots: true,
    desktopVersion: true,
    mobileVersion: true,
  };
}
