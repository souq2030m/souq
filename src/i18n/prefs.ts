/**
 * Runtime prefs: theme · locale · currency · branding (Top 15 palettes / fonts / weights).
 */

import './storeChrome';
import {
  applyBrandCss,
  BrandFontId,
  BrandIconStyle,
  BrandPaletteId,
  BrandFontWeight,
  BrandState,
  DEFAULT_BRAND,
  EN_FONTS,
  AR_FONTS,
  isBrandFontId,
  isBrandPaletteId,
  isAdminChromePath,
  resolveFontForLocale,
} from './branding';

export type ThemeMode = 'light' | 'dark';
export type AppLocale = 'en' | 'ar';
/** KSA platform — Saudi Riyal only. */
export type DisplayCurrency = 'SAR';

export type CurrencyMeta = {
  code: DisplayCurrency;
  symbol: string;
  symbolAr: string;
  rate: number;
  label: string;
  labelAr: string;
};

export const CURRENCIES: Record<DisplayCurrency, CurrencyMeta> = {
  SAR: {
    code: 'SAR',
    // Official SAMA Saudi Riyal Sign (U+20C1) — full stylized "Riyal" / "ريال"
    symbol: '\u20C1',
    symbolAr: '\u20C1',
    rate: 1,
    label: 'Saudi Riyal',
    labelAr: 'ريال سعودي',
  },
};

const STORAGE_KEY = 'unityteck_prefs';

export type PrefsState = {
  theme: ThemeMode;
  locale: AppLocale;
  currency: DisplayCurrency;
  brand: BrandState;
  /** 2 = Holst Arabic default Tajawal (old auto-saved sf-arabic migrates once). */
  fontArRev?: number;
};

const FONT_AR_REV = 2;

export const DEFAULT_PREFS: PrefsState = {
  theme: 'light',
  /** Saudi SaaS — login / first visit open in Arabic (user can switch to English). */
  locale: 'ar',
  currency: 'SAR',
  brand: { ...DEFAULT_BRAND },
  fontArRev: FONT_AR_REV,
};

function parseBrand(raw: unknown): BrandState {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_BRAND };
  const b = raw as Partial<BrandState>;
  const palette: BrandPaletteId = isBrandPaletteId(b.palette) ? b.palette : 'holst';
  const font: BrandFontId = isBrandFontId(b.font) ? b.font : 'jakarta';
  const iconStyle: BrandIconStyle =
    b.iconStyle === 'soft' || b.iconStyle === 'sharp' ? b.iconStyle : 'rounded';
  const fontWeight: BrandFontWeight =
    b.fontWeight === 'light' || b.fontWeight === 'medium' || b.fontWeight === 'bold'
      ? b.fontWeight
      : 'regular';
  const fontEn =
    typeof b.fontEn === 'string' && isBrandFontId(b.fontEn) && EN_FONTS.includes(b.fontEn as never)
      ? (b.fontEn as BrandState['fontEn'])
      : DEFAULT_BRAND.fontEn;
  const fontAr =
    typeof b.fontAr === 'string' && isBrandFontId(b.fontAr) && AR_FONTS.includes(b.fontAr as never)
      ? (b.fontAr as BrandState['fontAr'])
      : DEFAULT_BRAND.fontAr;
  const customAccentHex =
    typeof b.customAccentHex === 'string' && /^#?[0-9a-fA-F]{3,8}$/.test(b.customAccentHex.trim())
      ? b.customAccentHex.startsWith('#')
        ? b.customAccentHex.trim()
        : `#${b.customAccentHex.trim()}`
      : null;
  const customScrollbarHex =
    typeof b.customScrollbarHex === 'string' && /^#?[0-9a-fA-F]{3,8}$/.test(b.customScrollbarHex.trim())
      ? b.customScrollbarHex.startsWith('#')
        ? b.customScrollbarHex.trim()
        : `#${b.customScrollbarHex.trim()}`
      : null;
  const normalizeHex = (raw: unknown): string | null => {
    if (typeof raw !== 'string' || !/^#?[0-9a-fA-F]{3,8}$/.test(raw.trim())) return null;
    const t = raw.trim();
    return t.startsWith('#') ? t : `#${t}`;
  };
  const customBgHex = normalizeHex(b.customBgHex);
  const customTextHex = normalizeHex(b.customTextHex);
  const customModalHeaderHex = normalizeHex(b.customModalHeaderHex);
  const customFontFamilyAr =
    typeof b.customFontFamilyAr === 'string' && b.customFontFamilyAr.trim()
      ? b.customFontFamilyAr.trim().slice(0, 80)
      : null;
  const customFontUrlAr =
    typeof b.customFontUrlAr === 'string' &&
    /^https:\/\//i.test(b.customFontUrlAr.trim())
      ? b.customFontUrlAr.trim().slice(0, 500)
      : null;
  const fontSizePxRaw = typeof b.fontSizePx === 'number' ? b.fontSizePx : Number(b.fontSizePx);
  const fontSizePx = Number.isFinite(fontSizePxRaw)
    ? Math.min(20, Math.max(13, Math.round(fontSizePxRaw)))
    : 16;
  return {
    palette,
    font,
    fontEn,
    fontAr,
    iconStyle,
    fontWeight,
    customAccentHex,
    customScrollbarHex,
    customBgHex,
    customTextHex,
    customModalHeaderHex,
    customFontFamilyAr,
    customFontUrlAr,
    fontSizePx,
  };
}

export function readPrefs(): PrefsState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PREFS, brand: { ...DEFAULT_BRAND } };
    const parsed = JSON.parse(raw) as Partial<PrefsState>;
    const brand = parseBrand(parsed.brand);
    const rev = typeof parsed.fontArRev === 'number' ? parsed.fontArRev : 1;
    if (rev < FONT_AR_REV && (!parsed.brand || (parsed.brand as BrandState).fontAr === 'sf-arabic' || !(parsed.brand as BrandState).fontAr)) {
      brand.fontAr = 'tajawal';
    }
    return {
      // Admin chrome is light-only — never restore dark from localStorage.
      theme: 'light',
      locale: parsed.locale === 'ar' ? 'ar' : 'en',
      currency: 'SAR',
      brand,
      fontArRev: FONT_AR_REV,
    };
  } catch {
    return { ...DEFAULT_PREFS, brand: { ...DEFAULT_BRAND } };
  }
}

export function writePrefs(prefs: PrefsState): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...prefs, theme: 'light', currency: 'SAR', fontArRev: FONT_AR_REV }));
}

export function applyDocumentPrefs(
  prefs: PrefsState,
  portal?: 'master' | 'store',
): void {
  const root = document.documentElement;
  // Force light mode for Master + Store admin chrome.
  root.setAttribute('data-theme', 'light');
  root.classList.remove('dark');
  root.setAttribute('lang', prefs.locale);
  root.setAttribute('dir', prefs.locale === 'ar' ? 'rtl' : 'ltr');
  if (portal) root.setAttribute('data-portal', portal);
  if (isAdminChromePath()) root.setAttribute('data-admin-chrome', '1');
  else root.removeAttribute('data-admin-chrome');
  const resolvedFont = resolveFontForLocale(prefs.brand.font, prefs.locale);
  applyBrandCss({ ...prefs.brand, font: resolvedFont }, prefs.locale);
  try {
    localStorage.setItem('unityteck_theme', 'light');
  } catch {
    /* ignore */
  }
}

/**
 * Universal localized money formatter — Saudi Riyal only (official U+20C1 AR/EN).
 */
export function formatMoney(
  amountSar: number,
  currency: DisplayCurrency = 'SAR',
  locale: AppLocale = 'en',
): string {
  void currency;
  const meta = CURRENCIES.SAR;
  const converted = amountSar * meta.rate;
  const numLocale = locale === 'ar' ? 'ar-SA' : 'en-US';
  const formatted = new Intl.NumberFormat(numLocale, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(converted);

  if (locale === 'ar') return `${formatted} ${meta.symbolAr}`;
  return `${meta.symbol} ${formatted}`;
}

/** Overview KPI boxes — formatted number with proper locale digits */
export function formatAmount(
  amountSar: number,
  currency: DisplayCurrency = 'SAR',
  locale: AppLocale = 'en',
): string {
  void currency;
  const meta = CURRENCIES.SAR;
  const converted = amountSar * meta.rate;
  const numLocale = locale === 'ar' ? 'ar-SA' : 'en-US';
  return new Intl.NumberFormat(numLocale, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(converted);
}

export type { BrandState, BrandPaletteId, BrandFontId, BrandIconStyle, BrandFontWeight };
