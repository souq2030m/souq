/**
 * Default media — real local JPG product pack (NO cars).
 * Hero pack = watch · bag · clothes · shoes
 * Category pack = dedicated cat files (1:1 label↔image)
 * v=19 — cat JPGs flat cream bg (no baked circular arch)
 *
 * LIFETIME: on tenant subdomains, prefer absolute apex URLs so <img> never
 * depends on HTML 302 redirects from souq-default → mieraf (broken in some browsers).
 */
function souqMedia(path: string): string {
  const rel = path.startsWith('/') ? path : `/${path}`;
  if (typeof window === 'undefined') return rel;
  const h = window.location.hostname.toLowerCase();
  if (/\.mieraf-ksa\.com$/.test(h) && h !== 'mieraf-ksa.com' && h !== 'www.mieraf-ksa.com') {
    return `https://mieraf-ksa.com${rel}`;
  }
  if (h === 'souq-point.com' || h === 'www.souq-point.com' || /\.souq-point\.com$/.test(h)) {
    return `https://mieraf-ksa.com${rel}`;
  }
  return rel;
}

export const SOUQ_PLACEHOLDER_HERO = souqMedia('/images/souq_default_hero_1.jpg?v=19');
export const SOUQ_PLACEHOLDER_HERO_ALT = souqMedia('/images/souq_default_hero_2.jpg?v=19');
export const SOUQ_PLACEHOLDER_HERO_CLOTHES = souqMedia('/images/souq_default_hero_3.jpg?v=19');
export const SOUQ_PLACEHOLDER_HERO_SHOES = souqMedia('/images/souq_default_hero_4.jpg?v=19');
/** @deprecated Alias — was car; now shoes. Keep for old imports. */
export const SOUQ_PLACEHOLDER_HERO_CAR = SOUQ_PLACEHOLDER_HERO_SHOES;
/** 1:1 category files — never share one JPG across two labels */
export const SOUQ_PLACEHOLDER_CAT_DRESSES = souqMedia('/images/souq_default_cat_dresses.jpg?v=19');
export const SOUQ_PLACEHOLDER_CAT_ABAYA = souqMedia('/images/souq_default_cat_abaya.jpg?v=19');
export const SOUQ_PLACEHOLDER_CAT_BAGS = souqMedia('/images/souq_default_cat_bags.jpg?v=19');
export const SOUQ_PLACEHOLDER_CAT_SHOES = souqMedia('/images/souq_default_cat_shoes.jpg?v=19');
export const SOUQ_PLACEHOLDER_CAT_ACCESSORIES = souqMedia('/images/souq_default_cat_accessories.jpg?v=19');
/** Watches = same product as hero_1 (known-good served path) */
export const SOUQ_PLACEHOLDER_CAT_WATCHES = souqMedia('/images/souq_default_hero_1.jpg?v=19');
export const SOUQ_PLACEHOLDER_MEDIA = souqMedia('/images/souq_default_hero_2.jpg?v=19');
export const SOUQ_PLACEHOLDER_PRODUCT = souqMedia('/images/souq_default_hero_1.jpg?v=19');
export const SOUQ_PLACEHOLDER_CATEGORY = souqMedia('/images/souq_default_cat_dresses.jpg?v=19');
export const SOUQ_PLACEHOLDER_VIDEO = souqMedia('/images/souq_default_hero_4.jpg?v=19');
export const SOUQ_PLACEHOLDER_BANNER = souqMedia('/images/souq_default_hero_2.jpg?v=19');
export const SOUQ_PLACEHOLDER_BLOG = souqMedia('/images/souq_default_cat_abaya.jpg?v=19');
export const SOUQ_PLACEHOLDER_BRAND = souqMedia('/images/souq_default_hero_1.jpg?v=19');

export function isSouqPlaceholderUrl(url?: string | null): boolean {
  if (!url) return true;
  return /\/images\/(souq[-_](placeholder-|default_hero_|default_cat_|default_banner|default_product|hero-retail)|bleco_hero_car)/i.test(
    url,
  );
}

/** Absolute apex media when running on a tenant subdomain (no HTML 302). */
export function souqStorefrontMediaUrl(url: string | undefined | null): string {
  const raw = String(url || '').trim();
  if (!raw || raw.startsWith('http') || raw.startsWith('data:') || raw.startsWith('blob:')) return raw;
  return souqMedia(raw.startsWith('/') ? raw : `/${raw}`);
}

/** Always serve latest brand-kit revision for default placeholders. */
export function refreshSouqPlaceholderUrl(url: string | undefined | null, fallback: string): string {
  const raw = String(url || '').trim();
  if (!raw || isSouqPlaceholderUrl(raw) || /\.svg(\?|$)/i.test(raw)) return fallback;
  return souqStorefrontMediaUrl(raw);
}
