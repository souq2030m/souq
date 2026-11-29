/**
 * Storefront CSS variables for theme-souq-common-* (global color + font + light/dark mode from Customize Themes · PDF ثيمات المتجر).
 */
import { SOUQ_COMMON_SETTINGS_DEFAULTS } from './commonSettingsDefaults';
import type { AllThemeSettings } from '../settings/themeSettingsStore';
import { SOUQ_BRAND, resolveSouqGlobalButton } from './souqBrandKit';

export type SouqCssVarMap = Record<`--${string}`, string>;

const SB_DOC_KEYS = [
  '--sb-color',
  '--sb-color-deep',
  '--sb-thumb',
  '--sb-thumb-hover',
  '--sb-glow',
  '--sb-track',
] as const;

/**
 * Page / canvas scrollbar → store global primary (royal purple), not Holst teal.
 * Returns cleanup that restores previous inline values (admin Holst after leave).
 */
export function applySouqGlobalScrollbarVars(
  primaryRaw?: string | null,
  secondaryRaw?: string | null,
): () => void {
  if (typeof document === 'undefined') return () => undefined;
  const primary = String(primaryRaw || '').trim() || SOUQ_BRAND.primary;
  const deep = String(secondaryRaw || '').trim() || SOUQ_BRAND.secondary;
  const root = document.documentElement;
  const prev = Object.fromEntries(
    SB_DOC_KEYS.map((k) => [k, root.style.getPropertyValue(k)]),
  ) as Record<(typeof SB_DOC_KEYS)[number], string>;

  root.style.setProperty('--sb-color', primary);
  root.style.setProperty('--sb-color-deep', deep);
  root.style.setProperty('--sb-thumb', `color-mix(in srgb, ${primary} 82%, ${deep} 18%)`);
  root.style.setProperty('--sb-thumb-hover', `color-mix(in srgb, ${primary} 45%, ${deep} 55%)`);
  root.style.setProperty('--sb-glow', `color-mix(in srgb, ${deep} 42%, transparent)`);
  root.style.setProperty('--sb-track', `color-mix(in srgb, ${primary} 14%, #f7f2fb 86%)`);

  return () => {
    for (const k of SB_DOC_KEYS) {
      const v = prev[k];
      if (v) root.style.setProperty(k, v);
      else root.style.removeProperty(k);
    }
  };
}

export function buildSouqStorefrontCssVars(
  settings: AllThemeSettings,
  forceDarkOverride?: boolean,
): SouqCssVarMap {
  const branding = {
    ...SOUQ_COMMON_SETTINGS_DEFAULTS.branding,
    ...((settings as { branding?: Record<string, string> }).branding || {}),
  };
  const colorsRaw = (settings.colors || {}) as Record<string, any>;
  const apiColors = ((settings as { colors?: Record<string, any> }).colors || {}) as Record<string, any>;
  const footerApi = {
    ...SOUQ_COMMON_SETTINGS_DEFAULTS.footer,
    ...((settings as { footer?: Record<string, any> }).footer || {}),
  };

  const isDark =
    typeof forceDarkOverride === 'boolean'
      ? forceDarkOverride
      : Boolean(colorsRaw.forceDarkMode ?? apiColors.forceDark ?? false);

  const lightPalette = {
    ...SOUQ_COMMON_SETTINGS_DEFAULTS.colors.light,
    ...(apiColors.light || {}),
  };
  const darkPalette = {
    ...SOUQ_COMMON_SETTINGS_DEFAULTS.colors.dark,
    ...(apiColors.dark || {}),
  };

  const primary = String(
    branding.primaryColor ||
      SOUQ_COMMON_SETTINGS_DEFAULTS.branding.primaryColor ||
      SOUQ_BRAND.primary,
  );
  const accent = String(colorsRaw.promoLabelBgColor || lightPalette.promoLabelBg || '#ef4444');
  const bg = isDark
    ? String(darkPalette.background || '#1d1f1f')
    : String(colorsRaw.primaryBgColor || lightPalette.background || '#ffffff');
  const bgSecondary = isDark
    ? String(darkPalette.backgroundSecondary || '#0e0f0f')
    : String(colorsRaw.secondaryBgColor || lightPalette.backgroundSecondary || '#f8fafc');
  const textMain = isDark
    ? String(darkPalette.text || '#ffffff')
    : String(colorsRaw.mainTextColor || lightPalette.text || '#111827');
  const textMuted = isDark
    ? String(darkPalette.textSecondary || '#cccccc')
    : String(colorsRaw.secondaryTextColor || lightPalette.textSecondary || '#4b5563');
  const headerBg = isDark
    ? String(darkPalette.headerBg || '#0e0f0f')
    : String(colorsRaw.headerBgColor || lightPalette.headerBg || '#ffffff');
  const headerText = isDark
    ? String(darkPalette.headerText || '#ffffff')
    : String(colorsRaw.headerTextColor || lightPalette.headerText || '#272a32');
  const cardBg = isDark
    ? String(darkPalette.productCardBg || '#1d1f1f')
    : String(colorsRaw.productCardBgColor || lightPalette.productCardBg || '#ffffff');
  const footerBg = isDark || footerApi.forceDark
    ? String(darkPalette.footerBg || '#0e0f0f')
    : String(colorsRaw.footerBgColor || footerApi.backgroundColor || lightPalette.footerBg || '#f3f4f6');
  const footerText = isDark || footerApi.forceDark
    ? String(darkPalette.footerText || '#cccccc')
    : String(footerApi.textColor || lightPalette.footerText || '#374151');
  const border = isDark
    ? String(colorsRaw.borderColor || darkPalette.border || '#2d3135')
    : String(colorsRaw.borderColor || lightPalette.border || '#e2e8f0');
  const success = String(colorsRaw.successColor || lightPalette.success || '#059669');
  const error = String(colorsRaw.errorColor || lightPalette.error || '#dc2626');
  const warning = String(colorsRaw.warningColor || lightPalette.warning || '#d97706');
  const info = String(colorsRaw.infoColor || lightPalette.info || '#0284c7');
  const resolvedBtn = resolveSouqGlobalButton(
    colorsRaw.buttonBgColor || lightPalette.buttonBg,
    colorsRaw.buttonTextColor || lightPalette.buttonText,
    primary,
    '#ffffff',
  );
  const buttonBg = resolvedBtn.bg;
  const buttonText = resolvedBtn.text;
  const buttonHover = String(colorsRaw.buttonHoverColor || lightPalette.buttonHover || primary);
  const icon = String(colorsRaw.iconColor || lightPalette.icon || primary);
  const hoverBg = String(colorsRaw.hoverBgColor || lightPalette.hoverBg || (isDark ? '#1e293b' : '#f1f5f9'));
  const link = String(colorsRaw.linkColor || lightPalette.link || primary);
  const font = String(
    (settings.general as { fontFamily?: string } | undefined)?.fontFamily ||
      branding.fontFamilyAr ||
      branding.fontFamily ||
      'Cairo',
  );

  return {
    '--souq-primary': primary,
    '--souq-primary-deep': `color-mix(in srgb, ${primary} 78%, #0f172a 22%)`,
    '--souq-accent': accent,
    '--souq-bg': bg,
    '--souq-bg-secondary': bgSecondary,
    '--souq-text': textMain,
    '--souq-text-muted': textMuted,
    '--souq-border': border,
    '--souq-header-bg': headerBg,
    '--souq-header-text': headerText,
    '--souq-card-bg': cardBg,
    '--souq-footer-bg': footerBg,
    '--souq-footer-text': footerText,
    '--souq-promo-bg': accent,
    '--souq-success': success,
    '--souq-error': error,
    '--souq-warning': warning,
    '--souq-info': info,
    '--souq-button-bg': buttonBg,
    '--souq-button-text': buttonText,
    '--souq-button-hover': buttonHover,
    '--souq-icon': icon,
    '--souq-hover-bg': hoverBg,
    '--souq-link': link,
    '--souq-font': `${font}, system-ui, sans-serif`,
    '--sb-color': primary,
    '--sb-color-deep': `color-mix(in srgb, ${primary} 65%, ${SOUQ_BRAND.secondary} 35%)`,
  };
}
