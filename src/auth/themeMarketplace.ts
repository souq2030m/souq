/**
 * Theme Marketplace pricing — platform default FREE for EVERY merchant
 * (flowers / coffee / car / central / new store-{slug} 20·40·100+).
 * Extra / cross-flagship skins stay paid.
 */

import type { Store, ThemeItem } from '../types';
import { getDefaultStoreTheme } from './defaultTheme';
import { isThemeCopy, resolveThemeBaseId } from './themeCopyRules';
import { FLOWERS_THEME_ID } from '../themes/flowersPremium/pack';
import { SAUDIA_TRANSPORT_THEME_ID } from '../themes/saudiaTransport';

export const THEME_MARKET_PRICE_SAR = 49;

/** Default free pack — Install free + instant switch for all tenants. */
export const PLATFORM_FREE_DEFAULT_THEME_IDS = [
  'theme-souq-selia-default',
  'theme-souq-common-retail',
] as const;

export function isPlatformFreeDefaultThemeId(themeId?: string | null): boolean {
  if (!themeId) return false;
  const id = themeId.trim().toLowerCase();
  return (PLATFORM_FREE_DEFAULT_THEME_IDS as readonly string[]).includes(id);
}

/** Canonical free coffee theme id (one coffee theme — no catalog duplicates). */
export const COFFEE_OFFICIAL_THEME_ID = 'theme-coffee-artisan';

export type ThemeStoreMeta = {
  priceSar: number;
  isProOnly: boolean;
  publisherAr: string;
  publisherEn: string;
  blurbAr: string;
  blurbEn: string;
};

const THEME_BLURBS: Record<string, Omit<ThemeStoreMeta, 'priceSar' | 'isProOnly'>> = {
  [FLOWERS_THEME_ID]: {
    publisherAr: 'سوق بوينت · ثيم هدايا مكة الفاخر',
    publisherEn: 'Souq Point · Mecca Luxury Gifts Theme',
    blurbAr:
      'ثيم الزهور الفاخر الحصري المعتمد لمتجر هدايا مكة ومحلات الورود والهدايا · ٢٠ قسماً تفاعلياً وسلايدر ثلاثي الأبعاد.',
    blurbEn:
      'Exclusive official Luxury Floral & Gifts theme for Mecca Gifts. Features 20 interactive sections, 3D slider, video reels, and express checkout.',
  },
  'theme-makkah-royal': {
    publisherAr: 'سوق بوينت · بوتيك هدايا مكة',
    publisherEn: 'Souq Point · Mecca Gifts Boutique',
    blurbAr: 'تصميم ملكي خاص بمتجر هدايا مكة للباقات الحصرية والتغليف الفاخر.',
    blurbEn: 'Royal boutique theme tailored for Mecca Gifts exclusive floral arrangements.',
  },
  [SAUDIA_TRANSPORT_THEME_ID]: {
    publisherAr: 'مؤسسة بلاكو للتجارة · ثيم تنجيد ودعاسات السيارات الفاخرة',
    publisherEn: 'Blacko Trading · Luxury Car Upholstery & Saudi Transport Theme',
    blurbAr:
      'الثيم الرسمي المعتمد لمؤسسة بلاكو للتجارة والنقل السعودي · حاسبة تفصيل ليزري فورية، 10 أقسام و10 منتجات، وبكج اليوم الوطني 20%.',
    blurbEn:
      'Official luxury theme for Blacko Trading and Saudi transport. Features instant laser fit calculator, 10 categories, 10 products and National Day 20% bundle.',
  },
  [COFFEE_OFFICIAL_THEME_ID]: {
    publisherAr: 'هاي برو السعودية · الثيم الرسمي للقهوة',
    publisherEn: 'HiBrew KSA · Official Coffee Flagship Theme',
    blurbAr:
      'الثيم الرسمي المعتمد لمتجر هاي برو السعودية · مكائن 20 بار، مطاحن التيتانيوم، وأركان القهوة الفاخرة.',
    blurbEn:
      'Official flagship theme for HiBrew KSA: 20-bar espresso machines, titanium mills, and luxury barista stations.',
  },
  'theme-coffee': {
    publisherAr: 'هاي برو السعودية · الثيم الرسمي للقهوة',
    publisherEn: 'HiBrew KSA · Official Coffee Flagship Theme',
    blurbAr:
      'الثيم الرسمي المعتمد لمتجر هاي برو السعودية · مكائن 20 بار، مطاحن التيتانيوم، وأركان القهوة الفاخرة.',
    blurbEn:
      'Official flagship theme for HiBrew KSA: 20-bar espresso machines, titanium mills, and luxury barista stations.',
  },
  'theme-souq-selia-default': {
    publisherAr: 'سوق بوينت · ثيم سيليا الافتراضي',
    publisherEn: 'Souq Point · Selia Default Theme',
    blurbAr: 'ثيم سيليا الرسمي من حزمة الثيمات الافتراضية — تخصيص مباشر من واجهة المتجر للتاجر.',
    blurbEn: 'Official Selia default pack — merchant Customize lives on the live storefront.',
  },
};

/** Coffee theme family ids that resolve to the same live pack. */
export function isCoffeeThemeId(themeId?: string | null): boolean {
  if (!themeId) return false;
  const id = themeId.toLowerCase();
  return (
    id === 'theme-coffee' ||
    id === COFFEE_OFFICIAL_THEME_ID ||
    id === 'coffee' ||
    id === 'hibrew' ||
    id === 'coffeeroasters' ||
    id.includes('coffee')
  );
}

export function isCoffeeStoreId(storeId?: string | null): boolean {
  if (!storeId) return false;
  return storeId === 'store-coffee' || storeId.includes('coffee');
}

export const SELIA_OFFICIAL_THEME_ID = 'theme-souq-selia-default';

/** Retired / incomplete packs — never show in Theme Store (any merchant). */
export const RETIRED_MARKETPLACE_THEME_IDS = [
  'theme-souq-global-foundation',
  'souq-global-foundation',
  'global-color-fonts',
] as const;

export function isRetiredMarketplaceThemeId(themeId?: string | null): boolean {
  if (!themeId) return false;
  const id = themeId.trim().toLowerCase();
  if ((RETIRED_MARKETPLACE_THEME_IDS as readonly string[]).includes(id)) return true;
  if (id.includes('global-foundation')) return true;
  return false;
}

export function isSeliaThemeId(themeId?: string | null): boolean {
  if (!themeId) return false;
  const id = themeId.toLowerCase();
  return id === SELIA_OFFICIAL_THEME_ID || id.includes('selia');
}

/**
 * Living Selia showcase tenants (template + Ahad).
 * Customize StudioBar for ALL merchants = `isSeliaThemeId(activeTheme)` — not this list alone.
 */
export function isSeliaStoreId(storeId?: string | null): boolean {
  if (!storeId) return false;
  return (
    storeId === 'store-ahadstore' ||
    storeId === 'store-souq-default' ||
    storeId === 'ahadstore' ||
    storeId === 'souq-default'
  );
}

/** Salla-style multi-device (iMac + iPad + iPhone) marketplace previews. */
export const THEME_DEVICE_MOCKUP_BY_ID: Record<string, string> = {
  'theme-souq-selia-default': '/theme-mockups/device_selia.jpg',
  'theme-souq-common-retail': '/theme-mockups/device_common_retail.jpg',
  'theme-souq-common-catalog': '/theme-mockups/device_common_retail.jpg',
  'theme-souq-common-services': '/theme-mockups/device_common_retail.jpg',
  'theme-souq-common-boutique': '/theme-mockups/device_common_retail.jpg',
  'theme-flora-luxe': '/theme-mockups/device_flora_luxe.jpg',
  'theme-mecca-gifts': '/theme-mockups/device_flora_luxe.jpg',
  'theme-makkah-royal': '/theme-mockups/device_makkah_royal.jpg',
  [COFFEE_OFFICIAL_THEME_ID]: '/theme-mockups/device_coffee.jpg',
  'theme-coffee': '/theme-mockups/device_coffee.jpg',
  [SAUDIA_TRANSPORT_THEME_ID]: '/theme-mockups/device_bleco.jpg',
};

/** True when thumbnail is already a composed multi-device marketing mockup. */
export function isThemeDeviceMockupUrl(url?: string | null): boolean {
  const u = String(url || '').toLowerCase();
  return u.includes('/theme-mockups/device_') || u.includes('/device_');
}

/** Prefer Salla-style device mockups; fall back to layout screenshots. */
export function resolveThemeMarketplaceThumbnail(theme: ThemeItem): string {
  const id = String(theme.id || '').toLowerCase();
  const mapped = THEME_DEVICE_MOCKUP_BY_ID[id];
  if (mapped) return mapped;

  if (isSeliaThemeId(id)) return THEME_DEVICE_MOCKUP_BY_ID['theme-souq-selia-default'];
  if (isCoffeeThemeId(id)) return THEME_DEVICE_MOCKUP_BY_ID[COFFEE_OFFICIAL_THEME_ID];
  if (id.includes('transport') || id.includes('bleco') || id.includes('saudia')) {
    return THEME_DEVICE_MOCKUP_BY_ID[SAUDIA_TRANSPORT_THEME_ID];
  }
  if (id.includes('flora') || id.includes('flower') || id.includes('mecca-gift') || id === 'theme-gifts') {
    return THEME_DEVICE_MOCKUP_BY_ID['theme-flora-luxe'];
  }
  if (id.includes('makkah') || id.includes('royal')) {
    return THEME_DEVICE_MOCKUP_BY_ID['theme-makkah-royal'];
  }
  if (id.includes('souq-common') || id.includes('common-retail') || id.includes('common-catalog')) {
    return THEME_DEVICE_MOCKUP_BY_ID['theme-souq-common-retail'];
  }

  const raw = String(theme.thumbnail || '').trim();
  if (raw && isThemeDeviceMockupUrl(raw)) return raw;
  if (raw && !raw.includes('souq-placeholder') && !raw.includes('/src/assets/') && !raw.includes('unsplash.com')) {
    return raw.replace(/\.png$/i, '.webp');
  }
  return THEME_DEVICE_MOCKUP_BY_ID['theme-souq-common-retail'];
}

/**
 * Marketplace catalog for ALL merchants (new / old / upcoming):
 * drop retired foundation + unregistered / empty shells.
 */
export function filterWorkingMarketplaceThemes(themes: ThemeItem[]): ThemeItem[] {
  return themes.filter((t) => {
    if (!t?.id) return false;
    if (isRetiredMarketplaceThemeId(t.id)) return false;
    const name = `${t.nameEn || ''} ${t.name || ''}`.toLowerCase();
    if (name.includes('global color') && name.includes('foundation')) return false;
    // Merchant Copy rows must stay visible / usable
    if (isThemeCopy(t)) return true;
    // Keep platform free defaults even if rating not set
    if (isPlatformFreeDefaultThemeId(t.id) || isSeliaThemeId(t.id)) return true;
    // Drop zero-rated incomplete shells (not flagship / not own default)
    if (Number(t.rating || 0) <= 0 && !t.isDefault) return false;
    return true;
  });
}

/**
 * Free pack (lifetime):
 * - ALL stores: Selia default
 * - Coffee store ONLY: + HiBrew coffee flagship (exactly 2 free)
 * - Other flagships: own native theme free on that store_id
 * Paid: Common Retail + marketplace SKUs (real purchase / Master unlock)
 */
export function isIncludedFreeTheme(storeId: string, theme: ThemeItem): boolean {
  // Custom copies inherit free status of their base theme (usable after Copy).
  if (isThemeCopy(theme)) {
    const baseId = resolveThemeBaseId(theme.id, theme.parentThemeId);
    if (baseId !== theme.id) {
      return isIncludedFreeTheme(storeId, { ...theme, id: baseId, parentThemeId: undefined, isDefault: true });
    }
  }

  if (isSeliaThemeId(theme.id) || theme.id === SELIA_OFFICIAL_THEME_ID) {
    return true;
  }

  if (isCoffeeStoreId(storeId)) {
    // Coffee: only Selia + coffee flagship are free (Common Retail = paid)
    return theme.id === COFFEE_OFFICIAL_THEME_ID || theme.id === 'theme-coffee';
  }

  // Non-coffee: platform free defaults (Selia already handled; Common Retail stays free elsewhere)
  if (isPlatformFreeDefaultThemeId(theme.id)) {
    return true;
  }

  const nativeId = getDefaultStoreTheme(storeId);
  if (theme.storeId === storeId && theme.isDefault) return true;
  if (theme.id === nativeId) return true;

  if (
    (storeId === 'store-1' || storeId.includes('flower') || storeId.includes('gift')) &&
    (theme.id === FLOWERS_THEME_ID || theme.id === 'theme-mecca-gifts' || theme.id === 'theme-makkah-royal')
  ) {
    return true;
  }

  if (
    (storeId === 'store-bleco' || storeId.includes('bleco') || storeId.includes('car')) &&
    theme.id === SAUDIA_TRANSPORT_THEME_ID
  ) {
    return true;
  }

  return false;
}

/** Themes that belong on Installed Themes page (free / entitled / currently active). */
export function isInstalledForStore(
  storeId: string,
  theme: ThemeItem,
  activeThemeId: string,
  entitledIds?: Set<string> | string[],
): boolean {
  if (theme.id === activeThemeId) return true;
  if (isIncludedFreeTheme(storeId, theme)) return true;
  // Store-owned custom copies always show on Installed (Copy → use).
  if (isThemeCopy(theme) && (!theme.storeId || theme.storeId === storeId)) return true;
  const set =
    entitledIds instanceof Set
      ? entitledIds
      : new Set((entitledIds || []).map((id) => String(id)));
  return set.has(theme.id);
}

/** Coffee-only free flagship card (store-coffee marketplace). */
export function coffeeOfficialThemeCard(storeId: string): ThemeItem {
  return {
    id: COFFEE_OFFICIAL_THEME_ID,
    storeId,
    name: 'هاي برو — الثيم الرسمي',
    nameAr: 'هاي برو — الثيم الرسمي',
    nameEn: 'HiBrew — Official Coffee Flagship',
    category: 'Artisan & Coffee',
    categoryAr: 'قهوة',
    categoryEn: 'Artisan & Coffee',
    tagline: 'الثيم الرسمي لمتجر القهوة — مجاني لهذا المتجر فقط.',
    taglineAr: 'الثيم الرسمي لمتجر القهوة — مجاني لهذا المتجر فقط.',
    taglineEn: 'Official coffee flagship theme — free for this store only.',
    previewColor: '#7c2d12',
    thumbnail: '/theme-mockups/device_coffee.jpg',
    badge: 'مجاني',
    badgeAr: 'مجاني',
    badgeEn: 'Included Free',
    homepageStyles: ['HiBrew Home'],
    tier: 'full',
    activeStoresCount: 1,
    isDefault: true,
    rating: 5,
  };
}

/** Catalog cards injected for every store marketplace (free defaults). */
export function platformFreeDefaultThemeCards(storeId: string): ThemeItem[] {
  const selia: ThemeItem = {
    id: SELIA_OFFICIAL_THEME_ID,
    storeId,
    name: 'سيليا — الثيم الافتراضي',
    nameAr: 'سيليا — الثيم الافتراضي',
    nameEn: 'Selia — Default Theme',
    category: 'Default',
    categoryAr: 'افتراضي',
    categoryEn: 'Default',
    tagline: 'ثيم سيليا الافتراضي المجاني — تثبيت فوري لكل التجار.',
    taglineAr: 'ثيم سيليا الافتراضي المجاني — تثبيت فوري لكل التجار.',
    taglineEn: 'Free Selia default pack — instant Install for every merchant.',
    previewColor: '#0f766e',
    thumbnail: '/theme-mockups/device_selia.jpg',
    badge: 'مجاني',
    badgeAr: 'مجاني',
    badgeEn: 'Included Free',
    homepageStyles: ['Selia Maison'],
    tier: 'full',
    activeStoresCount: 1,
    isDefault: true,
    rating: 5,
  };

  // Coffee: exactly 2 free (Selia + coffee card injected separately) — no free Common Retail
  if (isCoffeeStoreId(storeId)) {
    return [selia];
  }

  return [
    selia,
    {
      id: 'theme-souq-common-retail',
      storeId,
      name: 'سوق المشترك — تجزئة',
      nameAr: 'سوق المشترك — تجزئة',
      nameEn: 'Souq Common Retail',
      category: 'Default',
      categoryAr: 'افتراضي',
      categoryEn: 'Default',
      tagline: 'القالب الافتراضي المجاني لكل متجر جديد.',
      taglineAr: 'القالب الافتراضي المجاني لكل متجر جديد.',
      taglineEn: 'Free default pack for every new merchant store.',
      previewColor: '#0f766e',
      thumbnail: '/theme-mockups/device_common_retail.jpg',
      badge: 'مجاني',
      badgeAr: 'مجاني',
      badgeEn: 'Included Free',
      homepageStyles: ['Modern Bento', 'Grid Showcase', 'Soft Minimalist'],
      tier: 'full',
      activeStoresCount: 1,
      isDefault: true,
      rating: 5,
    },
  ];
}

export function resolveThemeStoreMeta(theme: ThemeItem, store: Store): ThemeStoreMeta {
  const blurb = THEME_BLURBS[theme.id];
  const free = isIncludedFreeTheme(store.id, theme);

  return {
    priceSar: free ? 0 : THEME_MARKET_PRICE_SAR,
    // Marketplace paid themes stay installable; Pro gate is plan-level elsewhere
    isProOnly: false,
    publisherAr: blurb?.publisherAr || 'سوق بوينت للمتاجر',
    publisherEn: blurb?.publisherEn || 'Souq Point',
    blurbAr: blurb?.blurbAr || theme.taglineAr || theme.tagline,
    blurbEn: blurb?.blurbEn || theme.taglineEn || theme.tagline,
  };
}

/** Deduplicate marketplace catalog by theme id (first wins). Collapse coffee aliases → one card. */
export function dedupeThemesById(themes: ThemeItem[]): ThemeItem[] {
  const byId = new Map<string, ThemeItem>();
  for (const t of themes) {
    if (!t?.id) continue;
    const isCoffeeAlias =
      t.id === 'theme-coffee' ||
      t.id === COFFEE_OFFICIAL_THEME_ID ||
      t.id === 'theme-coffee-dark-espresso' ||
      t.id === 'theme-hibrew-3d-showcase';
    // Extra coffee skins are removed from catalog — only official flagship remains
    if (t.id === 'theme-coffee-dark-espresso' || t.id === 'theme-hibrew-3d-showcase') {
      continue;
    }
    const key = isCoffeeAlias ? COFFEE_OFFICIAL_THEME_ID : t.id;
    if (!byId.has(key)) {
      byId.set(
        key,
        key === COFFEE_OFFICIAL_THEME_ID
          ? { ...t, id: COFFEE_OFFICIAL_THEME_ID, isDefault: true }
          : t,
      );
    }
  }
  return Array.from(byId.values());
}

/**
 * Sort: this store’s free theme first, then own paid, then other stores’ paid.
 * Avoids “every store’s free theme” repeating at the top of every marketplace.
 */
export function sortThemesForStoreMarket(themes: ThemeItem[], storeId: string, activeThemeId: string): ThemeItem[] {
  const score = (t: ThemeItem) => {
    if (t.id === activeThemeId) return 0;
    if (isIncludedFreeTheme(storeId, t)) return 1;
    if (t.storeId === storeId) return 2;
    return 3;
  };
  return [...themes].sort((a, b) => score(a) - score(b));
}
