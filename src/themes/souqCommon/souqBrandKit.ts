/**
 * Souq Default · living brand kit.
 * Palette: Royal Purple + Gold (regal vs old teal / midnight-amber).
 * Products = one shared pack across ALL designs — only layout/placement changes.
 * Default media = local real JPG in /public/images (no Unsplash CDN).
 */
export const SOUQ_BRAND = {
  /** Deep royal purple */
  primary: '#2d0a4e',
  /** Richer royal mid */
  secondary: '#5b21b6',
  /** Royal gold accent */
  accent: '#d4af37',
  accentDeep: '#b8860b',
  /** Ivory / soft parchment surfaces */
  surface: '#faf7f2',
  surfaceSoft: '#f3ebe0',
  text: '#2d0a4e',
  muted: '#6b5b73',
  white: '#ffffff',
  /** Scrim under hero copy for readable white text on photos */
  heroScrim: 'rgba(45, 10, 78, 0.74)',
  fontAr: 'Cairo',
  fontEn: 'Plus Jakarta Sans',
} as const;

/**
 * Legacy teal / cyan / previous Midnight Indigo+Amber → remap to Royal kit
 * so saved store_id settings pick up the new palette without wipe.
 */
export const SOUQ_LEGACY_TEAL = new Set(
  [
    // old teal / cyan
    '#0f766e',
    '#0d9488',
    '#115e59',
    '#134e4a',
    '#14b8a6',
    '#2dd4bf',
    '#06b6d4',
    '#0891b2',
    '#0f172a',
    '#1e293b',
    // previous Midnight Indigo + Amber (pre-Royal)
    '#1e1b4b',
    '#312e81',
    '#f59e0b',
    '#d97706',
    '#fbbf24',
    '#fffbeb',
    '#fef3c7',
    '#0c0a1d',
    '#4338ca',
    // near-black utility strip (pre-Royal)
    '#0b1120',
  ].map((c) => c.toLowerCase()),
);

export function remappedSouqBrandColor(hex: string | undefined | null, fallback: string): string {
  const v = String(hex || '').trim();
  if (!v) return fallback;
  if (SOUQ_LEGACY_TEAL.has(v.toLowerCase())) return fallback;
  return v;
}

/** Brand purple fills whole sections — Owner: section/page bg = ivory, never solid purple. */
const SOUQ_PURPLE_SECTION_BG = new Set(
  [
    SOUQ_BRAND.primary,
    SOUQ_BRAND.secondary,
    '#12041f',
    '#1a0a2e',
    '#2e1065',
    '#3b0764',
    '#4c1d95',
    '#5b21b6',
    '#6b21a8',
    '#581c87',
    '#4a148c',
    '#2d0a4e',
    'rgba(45, 10, 78, 0.94)',
    'rgba(45, 10, 78, 1)',
  ].map((c) => c.toLowerCase()),
);

/**
 * Section / page surface only — never paint full-bleed brand purple as background.
 * CTAs / accents still use SOUQ_BRAND.primary.
 */
export function souqSectionSurfaceBg(hex: string | undefined | null, fallback: string = SOUQ_BRAND.surface): string {
  const v = String(hex || '').trim();
  if (!v) return fallback;
  if (SOUQ_PURPLE_SECTION_BG.has(v.toLowerCase())) return fallback;
  // Also catch purple-ish hex that merchants saved as "background"
  if (/^#(?:2d0a4e|5b21b6|4c1d95|3b0764|12041f)$/i.test(v)) return fallback;
  return remappedSouqBrandColor(v, fallback);
}

/** Gold was wrongly used as CTA fill — CTAs follow primary (design refs = dark brand button). */
const SOUQ_LEGACY_GOLD_BUTTON = new Set(
  ['#d4af37', '#b8860b', '#f0d78c', '#c9a227', '#e8c547'].map((c) => c.toLowerCase()),
);

/**
 * Resolve storefront CTA colors from global theme.
 * Remaps legacy teal + gold button fills → royal primary + white text.
 */
export function resolveSouqGlobalButton(
  bgRaw?: string | null,
  textRaw?: string | null,
  fallbackBg: string = SOUQ_BRAND.primary,
  fallbackText: string = SOUQ_BRAND.white,
): { bg: string; text: string } {
  const rawBg = String(bgRaw || '').trim();
  const lower = rawBg.toLowerCase();
  const bg =
    !rawBg || SOUQ_LEGACY_TEAL.has(lower) || SOUQ_LEGACY_GOLD_BUTTON.has(lower)
      ? fallbackBg
      : rawBg;
  const text = remappedSouqBrandColor(textRaw, fallbackText);
  return { bg, text: text === bg ? fallbackText : text };
}
