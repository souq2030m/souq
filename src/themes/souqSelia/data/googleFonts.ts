/* ============================================================================
 * CURATED GOOGLE FONTS REGISTRY (22+ ENGLISH & 22+ ARABIC LUXURY FONTS)
 * Loads non-preloaded fonts dynamically on-demand for 0ms initial page bloat.
 * ========================================================================== */

export interface GoogleFontOption {
  family: string;
  label: string;
  category: 'serif' | 'sans' | 'arabic';
  weights: string;
}

export const EN_DISPLAY_FONTS: GoogleFontOption[] = [
  { family: 'Cormorant Garamond', label: 'Cormorant Garamond — Couture Serif', category: 'serif', weights: '500;600;700' },
  { family: 'Playfair Display', label: 'Playfair Display — Editorial Serif', category: 'serif', weights: '500;600;700' },
  { family: 'Bodoni Moda', label: 'Bodoni Moda — Vogue High-Contrast', category: 'serif', weights: '500;600;700' },
  { family: 'Cinzel', label: 'Cinzel — Architectural Luxury', category: 'serif', weights: '500;600;700' },
  { family: 'Fraunces', label: 'Fraunces — Sculpted Soft Serif', category: 'serif', weights: '500;600;700' },
  { family: 'Prata', label: 'Prata — Minimal Runway Serif', category: 'serif', weights: '400' },
  { family: 'Marcellus', label: 'Marcellus — Classic Boutique', category: 'serif', weights: '400' },
  { family: 'DM Serif Display', label: 'DM Serif Display — Bold Magazine', category: 'serif', weights: '400' },
  { family: 'Libre Baskerville', label: 'Libre Baskerville — Heritage Serif', category: 'serif', weights: '400;700' },
  { family: 'Lora', label: 'Lora — Warm Contemporary Serif', category: 'serif', weights: '500;600;700' },
  { family: 'Spectral', label: 'Spectral — Refined Editorial', category: 'serif', weights: '500;600;700' },
  { family: 'EB Garamond', label: 'EB Garamond — Parisian Atelier', category: 'serif', weights: '500;600;700' },
  { family: 'Abril Fatface', label: 'Abril Fatface — Dramatic Poster', category: 'serif', weights: '400' },
  { family: 'Plus Jakarta Sans', label: 'Plus Jakarta Sans — Modern Luxury', category: 'sans', weights: '500;600;700' },
  { family: 'Outfit', label: 'Outfit — Geometric Clean Sans', category: 'sans', weights: '500;600;700' },
  { family: 'Manrope', label: 'Manrope — Precision Neo-Grotesque', category: 'sans', weights: '500;600;700' },
  { family: 'Urbanist', label: 'Urbanist — Sleek Fashion Sans', category: 'sans', weights: '500;600;700' },
  { family: 'Syne', label: 'Syne — Avant-Garde Editorial', category: 'sans', weights: '600;700' },
  { family: 'Bricolage Grotesque', label: 'Bricolage Grotesque — Expressive Sans', category: 'sans', weights: '500;600;700' },
  { family: 'Montserrat', label: 'Montserrat — Iconic Retail Display', category: 'sans', weights: '500;600;700' },
  { family: 'Raleway', label: 'Raleway — Airy Luxury Sans', category: 'sans', weights: '500;600;700' },
  { family: 'Jost', label: 'Jost — Futura Inspired Modern', category: 'sans', weights: '500;600;700' },
];

export const EN_BODY_FONTS: GoogleFontOption[] = [
  { family: 'Plus Jakarta Sans', label: 'Plus Jakarta Sans — Crisp Luxury UI', category: 'sans', weights: '400;500;600;700' },
  { family: 'DM Sans', label: 'DM Sans — Clean Geometric Body', category: 'sans', weights: '400;500;600;700' },
  { family: 'Manrope', label: 'Manrope — Smooth Modern Reading', category: 'sans', weights: '400;500;600;700' },
  { family: 'Outfit', label: 'Outfit — Rounded Contemporary', category: 'sans', weights: '400;500;600;700' },
  { family: 'Urbanist', label: 'Urbanist — Light Editorial Sans', category: 'sans', weights: '400;500;600;700' },
  { family: 'Public Sans', label: 'Public Sans — Ultra-Legible', category: 'sans', weights: '400;500;600;700' },
  { family: 'Work Sans', label: 'Work Sans — Balanced Storefront', category: 'sans', weights: '400;500;600;700' },
  { family: 'Lato', label: 'Lato — Warm Friendly Retail', category: 'sans', weights: '400;700' },
  { family: 'Montserrat', label: 'Montserrat — Fashion E-Commerce', category: 'sans', weights: '400;500;600;700' },
  { family: 'Raleway', label: 'Raleway — Refined Boutique', category: 'sans', weights: '400;500;600;700' },
  { family: 'Nunito Sans', label: 'Nunito Sans — Soft Readable', category: 'sans', weights: '400;600;700' },
  { family: 'Karla', label: 'Karla — Minimalist Editorial', category: 'sans', weights: '400;500;600;700' },
  { family: 'Rubik', label: 'Rubik — Modern Multilingual', category: 'sans', weights: '400;500;600;700' },
  { family: 'Mulish', label: 'Mulish — Clean Minimal', category: 'sans', weights: '400;500;600;700' },
  { family: 'Poppins', label: 'Poppins — Geometric Storefront', category: 'sans', weights: '400;500;600;700' },
  { family: 'Jost', label: 'Jost — Architectural Body', category: 'sans', weights: '400;500;600;700' },
  { family: 'Source Sans 3', label: 'Source Sans 3 — Sharp Clarity', category: 'sans', weights: '400;500;600;700' },
  { family: 'Quicksand', label: 'Quicksand — Soft Modern', category: 'sans', weights: '400;500;600;700' },
  { family: 'Lora', label: 'Lora — Editorial Serif Prose', category: 'serif', weights: '400;500;600;700' },
  { family: 'Source Serif 4', label: 'Source Serif 4 — Luxury Journal', category: 'serif', weights: '400;500;600;700' },
];

export const AR_GOOGLE_FONTS: GoogleFontOption[] = [
  { family: 'Cairo', label: 'Cairo — عصري فاخر (Modern Arabic)', category: 'arabic', weights: '400;500;600;700' },
  { family: 'Tajawal', label: 'Tajawal — متجر نظيف (Clean Retail)', category: 'arabic', weights: '400;500;700' },
  { family: 'Almarai', label: 'Almarai — سعودي احترافي (Saudi UI)', category: 'arabic', weights: '400;700' },
  { family: 'IBM Plex Sans Arabic', label: 'IBM Plex Sans Arabic — تقني دقيق', category: 'arabic', weights: '400;500;600;700' },
  { family: 'Amiri', label: 'Amiri — كلاسيكي ملكي (Luxury Serif)', category: 'arabic', weights: '400;700' },
  { family: 'Readex Pro', label: 'Readex Pro — قراءة فائقة الوضوح', category: 'arabic', weights: '400;500;600;700' },
  { family: 'Alexandria', label: 'Alexandria — هندسي أنيق (Boutique)', category: 'arabic', weights: '400;500;600;700' },
  { family: 'Noto Kufi Arabic', label: 'Noto Kufi Arabic — كوفي عصري', category: 'arabic', weights: '400;500;600;700' },
  { family: 'Noto Naskh Arabic', label: 'Noto Naskh Arabic — نسخ راقي', category: 'arabic', weights: '400;500;600;700' },
  { family: 'Noto Sans Arabic', label: 'Noto Sans Arabic — عالمي متوازن', category: 'arabic', weights: '400;500;600;700' },
  { family: 'Changa', label: 'Changa — عناوين بارزة (Display)', category: 'arabic', weights: '400;500;600;700' },
  { family: 'El Messiri', label: 'El Messiri — فني فاخر (Couture)', category: 'arabic', weights: '400;500;600;700' },
  { family: 'Reem Kufi', label: 'Reem Kufi — كوفي فني للشعارات', category: 'arabic', weights: '400;500;600;700' },
  { family: 'Rubik', label: 'Rubik Arabic — انسيابي ناعم', category: 'arabic', weights: '400;500;600;700' },
  { family: 'Vazirmatn', label: 'Vazirmatn — حديث عالي الأداء', category: 'arabic', weights: '400;500;600;700' },
  { family: 'Markazi Text', label: 'Markazi Text — تحريري فاخر', category: 'arabic', weights: '400;500;600;700' },
  { family: 'Scheherazade New', label: 'Scheherazade New — تراثي أصيل', category: 'arabic', weights: '400;700' },
  { family: 'Mada', label: 'Mada — بسيط ومريح للعين', category: 'arabic', weights: '400;500;600;700' },
  { family: 'Harmattan', label: 'Harmattan — ناعم ومقروء', category: 'arabic', weights: '400;700' },
  { family: 'Lateef', label: 'Lateef — خط عربي كلاسيكي', category: 'arabic', weights: '400;600;700' },
  { family: 'Aref Ruqaa', label: 'Aref Ruqaa — رقعة فنية فاخرة', category: 'arabic', weights: '400;700' },
  { family: 'Baloo Bhaijaan 2', label: 'Baloo Bhaijaan 2 — دائري عصري', category: 'arabic', weights: '400;500;600;700' },
];

const PRELOADED_FONTS = new Set([
  'Amiri',
  'Cairo',
  'Cormorant Garamond',
  'DM Sans',
  'IBM Plex Sans Arabic',
  'JetBrains Mono',
  'Playfair Display',
  'Plus Jakarta Sans',
  'Tajawal',
]);

const LOADED_DYNAMIC_FONTS = new Set<string>();

/**
 * Loads a Google Font stylesheet on demand without blocking initial FCP/LCP.
 * Instant switch with zero bloat when unused.
 */
export function ensureGoogleFontLoaded(family: string): void {
  if (typeof document === 'undefined' || !family) return;
  const trimmed = family.trim();
  if (!trimmed || PRELOADED_FONTS.has(trimmed) || LOADED_DYNAMIC_FONTS.has(trimmed)) return;

  const meta =
    EN_DISPLAY_FONTS.find((f) => f.family === trimmed) ||
    EN_BODY_FONTS.find((f) => f.family === trimmed) ||
    AR_GOOGLE_FONTS.find((f) => f.family === trimmed);

  const weights = meta?.weights || '400;500;600;700';
  const slug = encodeURIComponent(trimmed).replace(/%20/g, '+');
  const href = `https://fonts.googleapis.com/css2?family=${slug}:wght@${weights}&display=swap`;

  const linkId = `selia-gfont-${trimmed.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  if (document.getElementById(linkId)) {
    LOADED_DYNAMIC_FONTS.add(trimmed);
    return;
  }

  const link = document.createElement('link');
  link.id = linkId;
  link.rel = 'stylesheet';
  link.href = href;
  document.head.appendChild(link);
  LOADED_DYNAMIC_FONTS.add(trimmed);
}
