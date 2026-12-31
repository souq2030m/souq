/**
 * Unified default commerce theme pack id for ALL stores (Flowers, Coffee, Car/Bleco, and every new merchant).
 * Data remains 100% store_id-isolated; new merchants boot with clean general placeholder visuals until customized.
 */

export const DEFAULT_COMMERCE_THEME_ID = 'theme-souq-selia-default';

export const getDefaultStoreTheme = (_storeId?: string): string => {
  return DEFAULT_COMMERCE_THEME_ID;
};

/** Themes removed from the platform; stale browser caches may still hold them. */
export function isRemovedThemeId(themeId?: string | null): boolean {
  const id = String(themeId || '').toLowerCase().replace(/-copy-\d+$/, '');
  return /souq-blank|souq-common|global-foundation|global-color-fonts|commerce-starter|flora-luxe|makkah-royal|blossom-cream|bridal-elegance|umrah-spiritual|^souq-(retail|catalog|services|boutique)$|mecca-gifts|^theme-gifts$|^theme-store-1-(official|modern)$/.test(id);
}

const OWN_THEMES: Record<string, string> = {
  'store-coffee': 'theme-coffee-artisan',
  'store-bleco': 'theme-saudia-transport',
};

/** Selia for every store, plus the one flagship theme that belongs to this store. */
export function isThemeAllowedForStore(storeId: string | null | undefined, themeId: string): boolean {
  return themeId === DEFAULT_COMMERCE_THEME_ID || OWN_THEMES[String(storeId || '').toLowerCase()] === themeId;
}

export type ThemeMode = 'basic' | 'full';

export type DefaultThemeSettings = {
  mode: ThemeMode;
  homepage_style: string;
  homepage_styles: string[];
  sections: string[];
  customizable: string[];
  branding: {
    accent_color: string;
    store_name?: string | null;
    logo?: string | null;
  };
};

/** Full common theme pack (builder) for Pro / Premium / Custom. */
export function isPremiumThemePlan(planCode: string): boolean {
  const code = (planCode || '').toLowerCase().trim();
  return code === 'pro' || code === 'premium' || code === 'custom';
}

export function defaultThemeSettings(
  planCode: string,
  store?: { name?: string; accentColor?: string; logo?: string } | null,
): DefaultThemeSettings {
  const accent = store?.accentColor || '#0f766e';
  const full = isPremiumThemePlan(planCode);

  return {
    mode: full ? 'full' : 'basic',
    homepage_style: 'Modern Bento',
    homepage_styles: full
      ? ['Modern Bento', 'Grid Showcase', 'Soft Minimalist']
      : ['Modern Bento'],
    sections: [
      'announcement',
      'header',
      'hero',
      'features',
      'categories',
      'featured_products',
      'shop_by_category',
      'special_offer',
      'promotions',
      'metrics',
      'testimonials',
      'newsletter',
      'footer',
    ],
    customizable: [
      'accent_color',
      'logo',
      'fonts',
      'header',
      'footer',
      'banners',
      'product_cards',
      'custom_css',
    ],
    branding: {
      accent_color: accent,
      store_name: store?.name ?? null,
      logo: store?.logo ?? null,
    },
  };
}
