import React, { useEffect, useMemo, useState } from 'react';
import { useTenant } from '../../context/TenantContext';
import { usePrefs } from '../../i18n/PrefsContext';
import { CURRENCIES, type DisplayCurrency } from '../../i18n/prefs';
import { readAllThemeSettings } from '../settings/themeSettingsStore';
import { readStoreIdentity } from '../settings/storeIdentity';
import { ensureStoreGoogleFontLoaded } from '../../data/storeGoogleFontsCatalog';
import { apiFetch, isApiEnabled } from '../../api/client';
import { fetchStorefrontCatalogPage, fetchWidgetCategories } from '../../api/tenantApi';
import { SouqTopBar } from '../souqCommon/components/SouqTopBar';
import { SouqNavbar, type SouqNavbarCategory } from '../souqCommon/components/SouqNavbar';
import {
  normalizeSouqTopBarSettings,
  restoreDismissedTopBarForStore,
} from '../souqCommon/topBarConfig';
import { normalizeSouqNavbarSettings } from '../souqCommon/navbarConfig';
import {
  ensureSouqHeroSliderTemplateFilled,
  normalizeSouqHeroSliderSettings,
} from '../souqCommon/heroSliderConfig';
import { SouqHeroSlider } from '../souqCommon/components/SouqHeroSlider';
import { SouqFeaturedCategories } from '../souqCommon/components/SouqFeaturedCategories';
import {
  SouqTopProducts,
  SouqUpcomingProducts,
} from '../souqCommon/components/SouqProductRail';
import { SouqAdvancedProducts } from '../souqCommon/components/SouqAdvancedProducts';
import {
  ensureSouqFeaturedCategoriesTemplateFilled,
  mergeLiveCategoriesIntoFeatured,
  normalizeSouqFeaturedCategoriesSettings,
} from '../souqCommon/featuredCategoriesConfig';
import {
  ensureSouqTopProductsTemplateFilled,
  ensureSouqUpcomingProductsTemplateFilled,
  ensureSouqAdvancedProductsTemplateFilled,
  filterSouqTopProducts,
  filterSouqUpcomingProducts,
  filterSouqAdvancedProducts,
} from '../souqCommon/souqProductSectionsConfig';
import { resolveStoreDisplayName } from '../settings/storeIdentity';
import {
  SOUQ_BRAND,
  remappedSouqBrandColor,
  resolveSouqGlobalButton,
  souqSectionSurfaceBg,
} from '../souqCommon/souqBrandKit';
import { applySouqGlobalScrollbarVars } from '../souqCommon/souqStorefrontCssVars';

/** Owner: one Suspense design-skeleton only · page paint ≤ ~1s (no second boot skeleton). */
const CURRENCY_CYCLE = Object.keys(CURRENCIES) as DisplayCurrency[];

type Tokens = {
  primary: string;
  secondary: string;
  accent: string;
  bg: string;
  bgDark: string;
  text: string;
  textDark: string;
  enableModeSwitch: boolean;
  forceDark: boolean;
  arabicNumerals: boolean;
  fontAr: string;
  fontEn: string;
  bodyWeight: string;
  baseFontSize: number;
  lineHeight: number;
};

function pickTokens(raw: Record<string, any>, apiTok?: Record<string, any> | null): Tokens {
  const branding = raw?.branding || {};
  const general = raw?.general || {};
  const colors = raw?.colors || {};
  const light = colors?.light || {};
  const dark = colors?.dark || {};
  const c = apiTok?.colors || {};
  const d = c?.dark || {};
  const t = apiTok?.typography || {};
  const fontArRaw = String(
    t.fontFamilyAr || branding.fontFamilyAr || general.fontFamily || branding.fontFamily || raw?.customCode?.customFontFamily || '',
  );
  const fontEnRaw = String(t.fontFamilyEn || branding.fontFamilyEn || general.fontFamilyEn || '');
  return {
    primary: remappedSouqBrandColor(c.primary || branding.primaryColor, SOUQ_BRAND.primary),
    secondary: remappedSouqBrandColor(c.secondary || branding.secondaryColor, SOUQ_BRAND.secondary),
    accent: remappedSouqBrandColor(
      c.accent || branding.accentColor || colors.promoLabelBgColor || light.promoLabelBg,
      SOUQ_BRAND.accent,
    ),
    // Owner: page/section bg = ivory/soft — never solid royal purple wash
    bg: souqSectionSurfaceBg(
      c.background || colors.primaryBgColor || light.background,
      SOUQ_BRAND.surface,
    ),
    bgDark: souqSectionSurfaceBg(d.background || dark.background, '#1e293b'),
    text: remappedSouqBrandColor(c.text || colors.mainTextColor || light.text, SOUQ_BRAND.text),
    textDark: remappedSouqBrandColor(d.text || dark.text, SOUQ_BRAND.surface),
    enableModeSwitch: Boolean(c.enableModeSwitch ?? colors.enableDarkModeSwitch ?? colors.enableModeSwitch ?? true),
    forceDark: Boolean(c.forceDark ?? colors.forceDarkMode ?? colors.forceDark ?? false),
    arabicNumerals: Boolean(general.arabicNumerals ?? false),
    fontAr:
      !fontArRaw || /tajawal|ibm plex sans arabic/i.test(fontArRaw) ? SOUQ_BRAND.fontAr : fontArRaw,
    fontEn:
      !fontEnRaw || /inter|roboto|arial|system/i.test(fontEnRaw) ? SOUQ_BRAND.fontEn : fontEnRaw,
    bodyWeight: String(t.bodyWeight || branding.bodyWeight || raw?.customCode?.customFontWeight || '400'),
    baseFontSize: Number(t.baseFontSize || branding.baseFontSize || 16) || 16,
    lineHeight: Number(t.lineHeight || branding.lineHeight || 1.6) || 1.6,
  };
}

/**
 * Phase 3 storefront: Top Bar + Navbar + Advanced Slider. Edit via Themes + Page Builder.
 */
export const SouqGlobalFoundationView: React.FC<{ initialPage?: string; isAdmin?: boolean }> = () => {
  const { activeStore, currentProducts } = useTenant();
  const { locale, setLocale, currency, setCurrency } = usePrefs();
  const isAr = locale === 'ar';
  const storeId = activeStore?.id || 'store-souq-default';
  const [tick, setTick] = useState(0);
  const [apiPayload, setApiPayload] = useState<{ settings?: Record<string, any>; tokens?: Record<string, any> } | null>(null);
  const [visitorDark, setVisitorDark] = useState<boolean | null>(null);
  const [navCategories, setNavCategories] = useState<SouqNavbarCategory[]>([]);
  /** Storefront-owned catalog hydrate — do not wait on TenantContext guest soft-refresh. */
  const [apiCatalog, setApiCatalog] = useState<any[]>([]);

  /** Owner full reset: wipe local theme cache + ignore stale remote hero/cats for this tab */
  useEffect(() => {
    try {
      const q = new URLSearchParams(window.location.search);
      const wantReset = q.get('souq_reset') === '1' || q.get('reset') === '1';
      if (!wantReset) return;
      const keys = Object.keys(localStorage);
      for (const k of keys) {
        if (k.includes(storeId) || /souq-default|souq_default/i.test(k)) {
          localStorage.removeItem(k);
        }
      }
      sessionStorage.setItem(`souq-fresh-${storeId}`, 'v19');
      setApiPayload(null);
      setTick((n) => n + 1);
      q.delete('souq_reset');
      q.delete('reset');
      const qs = q.toString();
      const next = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash || ''}`;
      window.history.replaceState({}, '', next);
    } catch {
      /* ignore */
    }
  }, [storeId]);

  useEffect(() => {
    restoreDismissedTopBarForStore(storeId);
    const bump = () => setTick((n) => n + 1);
    window.addEventListener('storage', bump);
    window.addEventListener('unityteck-theme-settings', bump);
    window.addEventListener('unityteck-theme-identity', bump);
    const onMsg = (e: MessageEvent) => {
      if (e.data?.type === 'UNITYTECK_PREVIEW_SYNC' || e.data?.type === 'UNITYTECK_THEME_SYNC') bump();
    };
    window.addEventListener('message', onMsg);
    return () => {
      window.removeEventListener('storage', bump);
      window.removeEventListener('unityteck-theme-settings', bump);
      window.removeEventListener('unityteck-theme-identity', bump);
      window.removeEventListener('message', onMsg);
    };
  }, [storeId]);

  useEffect(() => {
    if (!isApiEnabled() || !storeId) return;
    let cancelled = false;
    void (async () => {
      try {
        const res = await apiFetch<{ theme?: { settings?: Record<string, any>; tokens?: Record<string, any> } }>(
          `/storefront/theme?store_id=${encodeURIComponent(storeId)}`,
          { skipAuth: true, baseUrl: 'https://mieraf-ksa.com/api' },
        );
        if (!cancelled && res?.theme) {
          setApiPayload({ settings: res.theme.settings || {}, tokens: res.theme.tokens || {} });
        }
      } catch {
        /* local fallback */
      }
    })();
    void (async () => {
      try {
        const rows = await fetchWidgetCategories(storeId);
        if (cancelled) return;
        setNavCategories(
          (rows || []).map((c) => ({
            id: String(c.id),
            nameEn: String(c.name || ''),
            nameAr: String(c.name_ar || c.name || ''),
            url: c.slug ? `/category/${encodeURIComponent(c.slug)}` : `/category/${encodeURIComponent(c.id)}`,
            imageUrl: c.image_url || undefined,
          })),
        );
      } catch {
        if (!cancelled) setNavCategories([]);
      }
    })();
    void (async () => {
      // LIFETIME: always apex MySQL first (subdomain /api = SQLite → empty products).
      const apex = 'https://mieraf-ksa.com/api';
      const mapRow = (p: any) => ({
        ...p,
        id: String(p.id || ''),
        name: p.name || p.nameEn || p.name_en || '',
        nameEn: p.nameEn || p.name_en || p.name || '',
        nameAr: p.nameAr || p.name_ar || p.name || '',
        price: Number(p.price ?? p.storefront_price ?? 0),
        originalPrice: Number(p.originalPrice ?? p.original_price ?? p.storefront_original_price ?? 0),
        image: p.image || p.imageUrl || p.image_url || '',
        images: p.galleryUrls || p.gallery_urls || (p.image_url ? [p.image_url] : []),
        featured: Boolean(p.featured || p.is_featured),
        is_featured: Boolean(p.is_featured || p.featured),
        isBestSeller: Boolean(p.isBestSeller || p.is_best_seller),
      });
      let rows: any[] = [];
      try {
        const r = await fetch(
          `${apex}/storefront/catalog?store_id=${encodeURIComponent(storeId)}&page=1&per_page=48`,
          { headers: { Accept: 'application/json' }, cache: 'no-store' },
        );
        if (r.ok) {
          const j = (await r.json()) as { data?: any[] };
          rows = (Array.isArray(j?.data) ? j.data : []).map(mapRow);
        }
      } catch {
        rows = [];
      }
      if (rows.length === 0) {
        try {
          const page = await fetchStorefrontCatalogPage(storeId, 1, 48);
          rows = (Array.isArray(page?.data) ? page.data : []).map(mapRow);
        } catch {
          /* keep empty */
        }
      }
      if (!cancelled) setApiCatalog(rows);
    })();
    return () => {
      cancelled = true;
    };
  }, [storeId]);

  const localSettings = useMemo(
    () => readAllThemeSettings(storeId, activeStore || { name: '' }) as Record<string, any>,
    [storeId, activeStore, tick],
  );

  const identity = useMemo(() => {
    try {
      return readStoreIdentity(storeId, activeStore);
    } catch {
      return null;
    }
  }, [storeId, activeStore, tick]);

  const effectiveRaw = useMemo(() => {
    const remote = { ...(apiPayload?.settings || {}) };
    let fresh = false;
    try {
      fresh = sessionStorage.getItem(`souq-fresh-${storeId}`) === 'v19';
    } catch {
      /* ignore */
    }
    /** After Owner reset — drop stale remote slides/cats so ensure* fills product pack */
    if (fresh) {
      delete remote.heroSlider;
      delete remote.featuredCategories;
      delete remote.topProducts;
      delete remote.upcomingProducts;
      delete remote.advancedProducts;
      delete remote.topBar;
      delete remote.navbar;
      delete remote.branding;
      delete remote.colors;
    }
    let hasLocal = false;
    try {
      hasLocal = Boolean(
        window.localStorage.getItem(`unityteck_theme_settings_full_${storeId}`) ||
          window.localStorage.getItem(`unityteck-theme-settings-v1-${storeId}`),
      );
    } catch {
      /* ignore */
    }
    if (fresh) {
      return {
        branding: {
          primaryColor: SOUQ_BRAND.primary,
          secondaryColor: SOUQ_BRAND.secondary,
          accentColor: SOUQ_BRAND.accent,
          fontFamilyAr: SOUQ_BRAND.fontAr,
          fontFamilyEn: SOUQ_BRAND.fontEn,
        },
      };
    }
    if (!hasLocal && Object.keys(remote).length > 0) return remote;
    return {
      ...remote,
      ...localSettings,
      branding: { ...(remote.branding || {}), ...(localSettings.branding || {}) },
      colors: { ...(remote.colors || {}), ...(localSettings.colors || {}) },
      general: { ...(remote.general || {}), ...(localSettings.general || {}) },
      header: { ...(remote.header || {}), ...(localSettings.header || {}) },
      topBar: localSettings.topBar || remote.topBar,
      navbar: localSettings.navbar || remote.navbar,
      heroSlider: localSettings.heroSlider || remote.heroSlider,
      featuredCategories: localSettings.featuredCategories || remote.featuredCategories,
      topProducts: localSettings.topProducts || remote.topProducts,
      upcomingProducts: localSettings.upcomingProducts || remote.upcomingProducts,
      advancedProducts: localSettings.advancedProducts || remote.advancedProducts,
      customCode: { ...(remote.customCode || {}), ...(localSettings.customCode || {}) },
    };
  }, [apiPayload, localSettings, storeId, tick]);

  const tokens = useMemo(() => pickTokens(effectiveRaw, apiPayload?.tokens || null), [effectiveRaw, apiPayload]);
  const topBarSettings = useMemo(() => normalizeSouqTopBarSettings(effectiveRaw), [effectiveRaw]);
  const navbarSettings = useMemo(() => normalizeSouqNavbarSettings(effectiveRaw), [effectiveRaw]);
  const heroSettings = useMemo(
    () => ensureSouqHeroSliderTemplateFilled(normalizeSouqHeroSliderSettings(effectiveRaw)),
    [effectiveRaw],
  );
  const featuredCatsSettings = useMemo(() => {
    const base = ensureSouqFeaturedCategoriesTemplateFilled(
      normalizeSouqFeaturedCategoriesSettings(effectiveRaw),
    );
    return mergeLiveCategoriesIntoFeatured(base, navCategories);
  }, [effectiveRaw, navCategories]);
  const topProductsSettings = useMemo(
    () => ensureSouqTopProductsTemplateFilled((effectiveRaw as any).topProducts),
    [effectiveRaw],
  );
  const upcomingProductsSettings = useMemo(
    () => ensureSouqUpcomingProductsTemplateFilled((effectiveRaw as any).upcomingProducts),
    [effectiveRaw],
  );
  const advancedProductsSettings = useMemo(
    () => ensureSouqAdvancedProductsTemplateFilled((effectiveRaw as any).advancedProducts),
    [effectiveRaw],
  );
  const catalog = useMemo(() => {
    const fromTenant = Array.isArray(currentProducts) ? (currentProducts as any[]) : [];
    if (apiCatalog.length >= fromTenant.length && apiCatalog.length > 0) return apiCatalog;
    if (fromTenant.length > 0) return fromTenant;
    return apiCatalog;
  }, [currentProducts, apiCatalog]);
  const topProductRows = useMemo(
    () => filterSouqTopProducts(catalog, topProductsSettings.limit),
    [catalog, topProductsSettings.limit],
  );
  const upcomingProductRows = useMemo(
    () => filterSouqUpcomingProducts(catalog, upcomingProductsSettings.limit),
    [catalog, upcomingProductsSettings.limit],
  );
  const advancedProductRows = useMemo(
    () =>
      filterSouqAdvancedProducts(
        catalog,
        advancedProductsSettings.selectedProductIds || [],
        advancedProductsSettings.limit,
      ),
    [catalog, advancedProductsSettings.selectedProductIds, advancedProductsSettings.limit],
  );
  const headerBgFromColors = String(
    (effectiveRaw as any)?.colors?.headerBgColor ||
      (effectiveRaw as any)?.colors?.light?.headerBg ||
      '#ffffff',
  );
  const headerTextFromColors = String(
    (effectiveRaw as any)?.colors?.headerTextColor ||
      (effectiveRaw as any)?.colors?.light?.headerText ||
      '#272a32',
  );
  const iconFromColors = String(
    (effectiveRaw as any)?.colors?.iconColor ||
      (effectiveRaw as any)?.colors?.light?.icon ||
      tokens.primary,
  );

  /** Fonts after first paint — never block ≤1s shell. */
  useEffect(() => {
    const load = () => {
      if (tokens.fontAr) ensureStoreGoogleFontLoaded(tokens.fontAr);
      if (tokens.fontEn) ensureStoreGoogleFontLoaded(tokens.fontEn);
    };
    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      const id = (window as any).requestIdleCallback(load, { timeout: 900 });
      return () => (window as any).cancelIdleCallback?.(id);
    }
    const t = window.setTimeout(load, 0);
    return () => window.clearTimeout(t);
  }, [tokens.fontAr, tokens.fontEn]);

  /** Scrollbar thumb/track = Customize Themes global primary (not Holst teal). */
  useEffect(
    () => applySouqGlobalScrollbarVars(tokens.primary, tokens.secondary),
    [tokens.primary, tokens.secondary],
  );

  const isDark = tokens.forceDark ? true : visitorDark ?? false;
  const phoneRaw = String(
    (identity as any)?.mobileNumber || (identity as any)?.whatsappNumber || (activeStore as any)?.phone || topBarSettings.contactPhone || '',
  ).trim();
  const phoneDigits = phoneRaw.replace(/\D/g, '');
  const phone = phoneDigits.includes('501234567') ? '' : phoneRaw;
  const email = String(
    (identity as any)?.email && !String((identity as any).email).includes('salla')
      ? (identity as any).email
      : topBarSettings.contactEmail || '',
  ).trim();

  const globalBtn = resolveSouqGlobalButton(
    (effectiveRaw as any)?.colors?.buttonBgColor ||
      (effectiveRaw as any)?.colors?.light?.buttonBg,
    (effectiveRaw as any)?.colors?.buttonTextColor ||
      (effectiveRaw as any)?.colors?.light?.buttonText,
    tokens.primary,
    SOUQ_BRAND.white,
  );

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      lang={isAr ? 'ar' : 'en'}
      data-store-id={storeId}
      data-theme="souq-global-foundation"
      data-showcase-phase="phase-4-products"
      data-souq-boot-max-ms="1000"
      className="min-h-screen flex flex-col w-full max-w-full overflow-x-clip isolate"
      style={
        {
          backgroundColor: souqSectionSurfaceBg(isDark ? tokens.bgDark : tokens.bg),
          color: isDark ? tokens.textDark : tokens.text,
          fontFamily: `'${isAr ? tokens.fontAr : tokens.fontEn}', system-ui, sans-serif`,
          fontSize: `${tokens.baseFontSize}px`,
          lineHeight: tokens.lineHeight,
          fontWeight: Number(tokens.bodyWeight) || 400,
          WebkitFontSmoothing: 'antialiased',
          '--gf-primary': tokens.primary,
          '--gf-secondary': tokens.secondary,
          '--gf-accent': tokens.accent,
          '--souq-button-bg': globalBtn.bg,
          '--souq-button-text': globalBtn.text,
          '--sb-color': tokens.primary,
          '--sb-color-deep': tokens.secondary,
          '--sb-thumb': `color-mix(in srgb, ${tokens.primary} 82%, ${tokens.secondary} 18%)`,
          '--sb-thumb-hover': `color-mix(in srgb, ${tokens.primary} 45%, ${tokens.secondary} 55%)`,
          '--sb-glow': `color-mix(in srgb, ${tokens.secondary} 42%, transparent)`,
          '--sb-track': `color-mix(in srgb, ${tokens.primary} 14%, #f7f2fb 86%)`,
        } as React.CSSProperties
      }
    >
      <SouqTopBar
        storeId={storeId}
        settings={topBarSettings}
        locale={isAr ? 'ar' : 'en'}
        onToggleLocale={() => setLocale(isAr ? 'en' : 'ar')}
        currencyCode={currency}
        currencyLabel={isAr ? CURRENCIES[currency]?.symbolAr || currency : CURRENCIES[currency]?.code || currency}
        onCycleCurrency={() => {
          const idx = CURRENCY_CYCLE.indexOf(currency);
          setCurrency(CURRENCY_CYCLE[(idx + 1) % CURRENCY_CYCLE.length] || 'SAR');
        }}
        isDark={isDark}
        enableModeSwitch={tokens.enableModeSwitch && !tokens.forceDark}
        onToggleDark={() => setVisitorDark((prev) => !(prev ?? false))}
        useArabicNumerals={tokens.arabicNumerals}
        storePhone={phone}
        storeEmail={email}
        socialUrls={{
          instagram: String((identity as any)?.instagram || '').trim() || undefined,
          x: String((identity as any)?.twitter || '').trim() || undefined,
          snapchat: String((identity as any)?.snapchat || '').trim() || undefined,
          tiktok: String((identity as any)?.tiktok || '').trim() || undefined,
        }}
        forceVisible
      />
      <SouqNavbar
        storeId={storeId}
        settings={navbarSettings}
        locale={isAr ? 'ar' : 'en'}
        storeName={resolveStoreDisplayName(identity as any, isAr, activeStore?.name || '')}
        logoUrl={String((identity as any)?.logoUrl || (activeStore as any)?.logo || '').trim()}
        categories={navCategories}
        isDark={isDark}
        globalHeaderBg={isDark ? '#0e0f0f' : headerBgFromColors}
        globalHeaderText={isDark ? '#ffffff' : headerTextFromColors}
        globalIcon={iconFromColors}
        globalPrimary={tokens.primary}
        socialUrls={{
          instagram: String((identity as any)?.instagram || '').trim() || undefined,
          x: String((identity as any)?.twitter || '').trim() || undefined,
          snapchat: String((identity as any)?.snapchat || '').trim() || undefined,
          tiktok: String((identity as any)?.tiktok || '').trim() || undefined,
        }}
        forceVisible
      />
      <SouqHeroSlider
        storeId={storeId}
        settings={heroSettings}
        locale={isAr ? 'ar' : 'en'}
        globalPrimary={tokens.primary}
        globalButtonBg={globalBtn.bg}
        globalButtonText={globalBtn.text}
        fontFamilyAr={tokens.fontAr}
        fontFamilyEn={tokens.fontEn}
        forceVisible
      />
      <SouqFeaturedCategories
        storeId={storeId}
        settings={featuredCatsSettings}
        locale={isAr ? 'ar' : 'en'}
        globalPrimary={tokens.primary}
        globalAccent={tokens.accent}
        globalButtonBg={globalBtn.bg}
        globalButtonText={globalBtn.text}
        globalBg={souqSectionSurfaceBg(isDark ? tokens.bgDark : tokens.bg)}
        globalText={isDark ? tokens.textDark : tokens.text}
        fontFamilyAr={tokens.fontAr}
        fontFamilyEn={tokens.fontEn}
        forceVisible
      />
      <SouqTopProducts
        storeId={storeId}
        settings={topProductsSettings}
        products={topProductRows}
        locale={isAr ? 'ar' : 'en'}
        globalPrimary={tokens.primary}
        globalAccent={tokens.accent}
        globalButtonBg={globalBtn.bg}
        globalButtonText={globalBtn.text}
        globalBg={souqSectionSurfaceBg(isDark ? tokens.bgDark : tokens.bg)}
        globalText={isDark ? tokens.textDark : tokens.text}
        fontFamilyAr={tokens.fontAr}
        fontFamilyEn={tokens.fontEn}
        forceVisible
      />
      <SouqUpcomingProducts
        storeId={storeId}
        settings={upcomingProductsSettings}
        products={upcomingProductRows}
        locale={isAr ? 'ar' : 'en'}
        globalPrimary={tokens.primary}
        globalAccent={tokens.accent}
        globalButtonBg={globalBtn.bg}
        globalButtonText={globalBtn.text}
        globalBg={souqSectionSurfaceBg(isDark ? tokens.bgDark : tokens.bg)}
        globalText={isDark ? tokens.textDark : tokens.text}
        fontFamilyAr={tokens.fontAr}
        fontFamilyEn={tokens.fontEn}
        forceVisible
      />
      <SouqAdvancedProducts
        storeId={storeId}
        settings={advancedProductsSettings}
        products={advancedProductRows}
        locale={isAr ? 'ar' : 'en'}
        globalPrimary={tokens.primary}
        globalAccent={tokens.accent}
        globalButtonBg={globalBtn.bg}
        globalButtonText={globalBtn.text}
        forceVisible
      />
      <main className="flex-1 w-full min-h-[20vh]" aria-hidden="true" />
    </div>
  );
};
