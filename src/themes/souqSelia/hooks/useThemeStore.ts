import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_ORDERS, DEFAULT_THEME_CONFIG, INITIAL_CART_ITEMS } from '../data/defaultTheme';
import { ensureGoogleFontLoaded } from '../data/googleFonts';
import {
  CartItem,
  CurrencyCode,
  CustomerOrder,
  InteractionAnalytics,
  Locale,
  ThemeConfig,
  UserRole,
  ViewportMode,
  WebVitalsSnapshot,
} from '../types/theme';

const STORAGE_KEY_THEME = 'selia_saas_tenant_theme_v7';
const STORAGE_KEY_ANALYTICS = 'selia_saas_analytics_v7';
const STORAGE_KEY_ORDERS = 'selia_saas_orders_v7';

/** ALL merchants: local cache keys must include store_id (never cross-tenant theme bleed). */
function scopedKey(base: string, storeId?: string | null): string {
  const id = String(storeId || '').trim() || 'default';
  return `${base}:${id}`;
}

const createInitialAnalytics = (): InteractionAnalytics => ({
  sessionStartedAt: new Date().toISOString(),
  slideStats: {
    slide_elegant_collection: { impressions: 1, ctaClicks: 0, secondaryClicks: 0 },
    slide_embroidered_abaya: { impressions: 0, ctaClicks: 0, secondaryClicks: 0 },
    slide_abaya_collection: { impressions: 0, ctaClicks: 0, secondaryClicks: 0 },
    slide_discover_style: { impressions: 0, ctaClicks: 0, secondaryClicks: 0 },
  },
  navClicks: 0,
  searchOpens: 0,
  cartOpens: 0,
  whatsappOpens: 0,
  languageSwitches: 0,
  themeToggles: 0,
  categoryClicks: 0,
  productQuickViews: 0,
  addToCarts: 0,
  wishlistSaves: 0,
  videoPlays: 0,
  notifyRequests: 0,
  recentEvents: [],
});

/**
 * Safely merges saved merchant data (even from Step 1 v1) with new Step 2 schema
 * so merchants NEVER experience data loss during theme upgrades!
 */
function hydrateThemeConfig(parsed: Partial<ThemeConfig>): ThemeConfig {
  const isLegacySchema = parsed.schemaVersion !== DEFAULT_THEME_CONFIG.schemaVersion;

  const rawHeroTemplate = parsed.hero?.selectedTemplate as string | undefined;
  const normalizedHeroTemplate = isLegacySchema
    ? DEFAULT_THEME_CONFIG.hero.selectedTemplate
    : rawHeroTemplate === 'hero_layered_glass' ||
        rawHeroTemplate === 'hero_stacked_cards' ||
        rawHeroTemplate === 'hero_carousel_multi' ||
        rawHeroTemplate === 'hero_transparent_editorial'
      ? rawHeroTemplate
      : rawHeroTemplate === 'hero_split_editorial'
        ? 'hero_stacked_cards'
        : DEFAULT_THEME_CONFIG.hero.selectedTemplate;

  const rawCatTemplate = parsed.featuredCategories?.selectedTemplate as string | undefined;
  const normalizedCatTemplate =
    rawCatTemplate === 'categories_rolling_3d' ||
    rawCatTemplate === 'categories_lifestyle_banner' ||
    rawCatTemplate === 'categories_vertical_explore' ||
    rawCatTemplate === 'categories_circle_carousel'
      ? rawCatTemplate
      : rawCatTemplate === 'categories_editorial_rail'
        ? 'categories_vertical_explore'
        : DEFAULT_THEME_CONFIG.featuredCategories.selectedTemplate;

  const rawProdTemplate = parsed.productShowcase?.selectedTemplate as string | undefined;
  const normalizedProdTemplate =
    rawProdTemplate === 'products_top_selling' ||
    rawProdTemplate === 'products_new_arrivals' ||
    rawProdTemplate === 'products_deals_of_day'
      ? rawProdTemplate
      : rawProdTemplate === 'products_luxury_slider'
        ? 'products_deals_of_day'
        : DEFAULT_THEME_CONFIG.productShowcase.selectedTemplate;

  const rawVideoTemplate = parsed.productVideos?.selectedTemplate as string | undefined;
  const normalizedVideoTemplate =
    rawVideoTemplate === 'videos_reels_stage' ||
    rawVideoTemplate === 'videos_split_shop' ||
    rawVideoTemplate === 'videos_story_banner'
      ? rawVideoTemplate
      : rawVideoTemplate === 'videos_spotlight_playlist'
        ? 'videos_split_shop'
        : DEFAULT_THEME_CONFIG.productVideos.selectedTemplate;

  const validTrustTemplates = new Set<string>([
    'trust_arch_cards',
    'trust_boutique_bag_strip',
  ]);
  const rawTrustTemplate = parsed.trustStrip?.selectedTemplate as string | undefined;
  const normalizedTrustTemplate =
    rawTrustTemplate && validTrustTemplates.has(rawTrustTemplate)
      ? (rawTrustTemplate as ThemeConfig['trustStrip']['selectedTemplate'])
      : DEFAULT_THEME_CONFIG.trustStrip.selectedTemplate;

  const incomingTrustItems = Array.isArray(parsed.trustStrip?.items)
    ? parsed.trustStrip.items
    : [];
  const mergedTrustItems =
    incomingTrustItems.length === 0
      ? DEFAULT_THEME_CONFIG.trustStrip.items
      : isLegacySchema && incomingTrustItems.length < 5
        ? [
            ...incomingTrustItems,
            ...DEFAULT_THEME_CONFIG.trustStrip.items.filter(
              (def) => !incomingTrustItems.some((inc) => inc.id === def.id)
            ),
          ]
        : incomingTrustItems;

  const deletedHistory = Array.isArray(parsed.deletedSectionsHistory)
    ? parsed.deletedSectionsHistory
    : [];

  let hydratedHomeSections =
    Array.isArray(parsed.homeSections) && parsed.homeSections.length > 0
      ? parsed.homeSections.map((sec) => ({
          ...sec,
          locked:
            typeof sec.locked === 'boolean'
              ? sec.locked
              : sec.type === 'hero',
          label:
            sec.type === 'trust_strip' && isLegacySchema
              ? { en: 'Store Assurances', ar: 'مميزات وضمانات المتجر' }
              : sec.label,
        }))
      : DEFAULT_THEME_CONFIG.homeSections;

  const hasBlogSection = hydratedHomeSections.some((s) => s.type === 'blog_articles');
  const blogWasDeleted = deletedHistory.some((r) => r.section?.type === 'blog_articles');
  if (!hasBlogSection && !blogWasDeleted) {
    const defaultBlogSec = DEFAULT_THEME_CONFIG.homeSections.find(
      (s) => s.type === 'blog_articles'
    );
    if (defaultBlogSec) {
      const faqIdx = hydratedHomeSections.findIndex((s) => s.type === 'faq');
      const nextList = [...hydratedHomeSections];
      if (faqIdx >= 0) {
        nextList.splice(faqIdx + 1, 0, defaultBlogSec);
      } else {
        nextList.push(defaultBlogSec);
      }
      hydratedHomeSections = nextList;
    }
  }

  return {
    ...DEFAULT_THEME_CONFIG,
    ...parsed,
    schemaVersion: DEFAULT_THEME_CONFIG.schemaVersion,
    identity: { ...DEFAULT_THEME_CONFIG.identity, ...parsed.identity },
    colors: {
      light: { ...DEFAULT_THEME_CONFIG.colors.light, ...parsed.colors?.light },
      dark: { ...DEFAULT_THEME_CONFIG.colors.dark, ...parsed.colors?.dark },
    },
    typography: { ...DEFAULT_THEME_CONFIG.typography, ...parsed.typography },
    globalLocks: { ...DEFAULT_THEME_CONFIG.globalLocks, ...parsed.globalLocks },
    topBar: { ...DEFAULT_THEME_CONFIG.topBar, ...parsed.topBar },
    header: { ...DEFAULT_THEME_CONFIG.header, ...parsed.header },
    footer: { ...DEFAULT_THEME_CONFIG.footer, ...parsed.footer },
    hero: {
      ...DEFAULT_THEME_CONFIG.hero,
      ...parsed.hero,
      selectedTemplate: normalizedHeroTemplate,
      transitionEffect: isLegacySchema
        ? DEFAULT_THEME_CONFIG.hero.transitionEffect
        : parsed.hero?.transitionEffect || DEFAULT_THEME_CONFIG.hero.transitionEffect,
      transparentHeaderOverlay: isLegacySchema
        ? true
        : parsed.hero?.transparentHeaderOverlay ?? true,
    },
    trustStrip: {
      ...DEFAULT_THEME_CONFIG.trustStrip,
      ...parsed.trustStrip,
      selectedTemplate: normalizedTrustTemplate,
      showSecondaryDesignToo: false,
      secondaryTemplate: 'trust_boutique_bag_strip',
      items: mergedTrustItems,
    },
    homeSections: hydratedHomeSections,
    deletedSectionsHistory: deletedHistory,
    reusableTemplates: Array.isArray(parsed.reusableTemplates)
      ? parsed.reusableTemplates
      : DEFAULT_THEME_CONFIG.reusableTemplates,
    featuredCategories: {
      ...DEFAULT_THEME_CONFIG.featuredCategories,
      ...parsed.featuredCategories,
      selectedTemplate: normalizedCatTemplate,
      maxDisplayCount: (() => {
        const n = Number(parsed.featuredCategories?.maxDisplayCount);
        return Number.isFinite(n) && n >= 1 && n <= 50
          ? Math.round(n)
          : DEFAULT_THEME_CONFIG.featuredCategories.maxDisplayCount;
      })(),
      maxDisplayCountMobile: (() => {
        const n = Number(
          parsed.featuredCategories?.maxDisplayCountMobile ??
            parsed.featuredCategories?.maxDisplayCount,
        );
        return Number.isFinite(n) && n >= 1 && n <= 50
          ? Math.round(n)
          : DEFAULT_THEME_CONFIG.featuredCategories.maxDisplayCountMobile;
      })(),
      desktopColumns: (() => {
        const n = Number(parsed.featuredCategories?.desktopColumns);
        return n === 1 || n === 2 || n === 3 || n === 4
          ? n
          : DEFAULT_THEME_CONFIG.featuredCategories.desktopColumns;
      })(),
      mobileColumns: (() => {
        const n = Number(parsed.featuredCategories?.mobileColumns);
        return n === 1 || n === 2 || n === 3 || n === 4
          ? n
          : DEFAULT_THEME_CONFIG.featuredCategories.mobileColumns;
      })(),
      railIconSize: (() => {
        const s = String(parsed.featuredCategories?.railIconSize || '');
        return s === 'sm' || s === 'md' || s === 'lg' || s === 'xl'
          ? s
          : DEFAULT_THEME_CONFIG.featuredCategories.railIconSize;
      })(),
      railIconShape: (() => {
        const s = String(parsed.featuredCategories?.railIconShape || '');
        return s === 'circle' || s === 'rounded' || s === 'soft' || s === 'square'
          ? s
          : DEFAULT_THEME_CONFIG.featuredCategories.railIconShape;
      })(),
      items: Array.isArray(parsed.featuredCategories?.items)
        ? parsed.featuredCategories.items.map((it: any) => ({
            ...it,
            mobileImage: String(it?.mobileImage || it?.image || ''),
          }))
        : DEFAULT_THEME_CONFIG.featuredCategories.items,
    },
    productShowcase: (() => {
      const rawPs = parsed.productShowcase || {};
      const colsRaw = Number(rawPs.productsPerRowDesktop);
      const productsPerRowDesktop =
        colsRaw === 2 || colsRaw === 3 || colsRaw === 4 || colsRaw === 5 || colsRaw === 6
          ? (colsRaw as 2 | 3 | 4 | 5 | 6)
          : DEFAULT_THEME_CONFIG.productShowcase.productsPerRowDesktop;
      const colsMobileRaw = Number(rawPs.productsPerRowMobile);
      const productsPerRowMobile =
        colsMobileRaw === 1 ||
        colsMobileRaw === 2 ||
        colsMobileRaw === 3 ||
        colsMobileRaw === 4
          ? (colsMobileRaw as 1 | 2 | 3 | 4)
          : DEFAULT_THEME_CONFIG.productShowcase.productsPerRowMobile;
      const poolRaw = String(rawPs.productPool || 'auto');
      const productPool =
        poolRaw === 'all' ||
        poolRaw === 'top_selling' ||
        poolRaw === 'best_selling' ||
        poolRaw === 'new_arrivals' ||
        poolRaw === 'upcoming' ||
        poolRaw === 'deals'
          ? (poolRaw as typeof DEFAULT_THEME_CONFIG.productShowcase.productPool)
          : 'auto';
      const sortRaw = String(rawPs.sortBy || 'id');
      const sortBy =
        sortRaw === 'id_desc' ||
        sortRaw === 'newest' ||
        sortRaw === 'featured' ||
        sortRaw === 'price_asc' ||
        sortRaw === 'price_desc'
          ? (sortRaw as typeof DEFAULT_THEME_CONFIG.productShowcase.sortBy)
          : 'id';
      const catModeRaw = String(rawPs.categoryMode || 'all');
      const categoryMode =
        catModeRaw === 'one' || catModeRaw === 'brand'
          ? (catModeRaw as typeof DEFAULT_THEME_CONFIG.productShowcase.categoryMode)
          : 'all';
      const maxProducts = Math.min(
        60,
        Math.max(1, Number(rawPs.maxProducts) || DEFAULT_THEME_CONFIG.productShowcase.maxProducts),
      );
      return {
        ...DEFAULT_THEME_CONFIG.productShowcase,
        ...rawPs,
        selectedTemplate: normalizedProdTemplate,
        productPool,
        displayMode: rawPs.displayMode === 'grid' ? 'grid' : 'carousel',
        maxProducts,
        productsPerRowDesktop,
        productsPerRowMobile,
        categoryMode,
        categorySlug: String(rawPs.categorySlug || ''),
        includeSubcategories:
          rawPs.includeSubcategories === undefined
            ? DEFAULT_THEME_CONFIG.productShowcase.includeSubcategories
            : Boolean(rawPs.includeSubcategories),
        brandFilter: String(rawPs.brandFilter || ''),
        sortBy,
      };
    })(),
    offerBanners: (() => {
      const rawTpl = parsed.offerBanners?.selectedTemplate as string | undefined;
      const normalizedOfferTpl: ThemeConfig['offerBanners']['selectedTemplate'] =
        rawTpl === 'offers_diagonal_panels' ||
        rawTpl === 'offers_capsule_arches' ||
        rawTpl === 'offers_countdown_cinema'
          ? rawTpl
          : rawTpl === 'offers_dual_split'
            ? 'offers_capsule_arches'
            : 'offers_diagonal_panels';
      const incOffers = Array.isArray(parsed.offerBanners?.items) ? parsed.offerBanners.items : [];
      const mergedOffers =
        incOffers.length >= 5
          ? incOffers
          : [
              ...incOffers,
              ...DEFAULT_THEME_CONFIG.offerBanners.items.filter(
                (d) => !incOffers.some((i) => i.id === d.id)
              ),
            ].slice(0, 5);
      return {
        ...DEFAULT_THEME_CONFIG.offerBanners,
        ...parsed.offerBanners,
        selectedTemplate: normalizedOfferTpl,
        items: mergedOffers.length > 0 ? mergedOffers : DEFAULT_THEME_CONFIG.offerBanners.items,
      };
    })(),
    productVideos: {
      ...DEFAULT_THEME_CONFIG.productVideos,
      ...parsed.productVideos,
      selectedTemplate: normalizedVideoTemplate,
    },
    faq: {
      ...DEFAULT_THEME_CONFIG.faq,
      ...parsed.faq,
      items:
        Array.isArray(parsed.faq?.items) && parsed.faq.items.length > 0
          ? parsed.faq.items
          : DEFAULT_THEME_CONFIG.faq.items,
    },
    blog: {
      ...DEFAULT_THEME_CONFIG.blog,
      ...parsed.blog,
      items:
        Array.isArray(parsed.blog?.items) && parsed.blog.items.length > 0
          ? parsed.blog.items
          : DEFAULT_THEME_CONFIG.blog.items,
    },
    shopPage: {
      ...DEFAULT_THEME_CONFIG.shopPage!,
      ...parsed.shopPage,
    },
    productDetail: {
      ...DEFAULT_THEME_CONFIG.productDetail!,
      ...parsed.productDetail,
    },
    // Preserve explicit empty catalog (live API zero-mock) — never re-inject demo rows
    catalog: Array.isArray(parsed.catalog) ? parsed.catalog : DEFAULT_THEME_CONFIG.catalog,
    whatsapp: { ...DEFAULT_THEME_CONFIG.whatsapp, ...parsed.whatsapp },
    aiSupportChat: {
      ...DEFAULT_THEME_CONFIG.aiSupportChat,
      ...(parsed.aiSupportChat || {}),
      name: {
        ...DEFAULT_THEME_CONFIG.aiSupportChat.name,
        ...(parsed.aiSupportChat?.name || {}),
      },
      subtitle: {
        ...DEFAULT_THEME_CONFIG.aiSupportChat.subtitle,
        ...(parsed.aiSupportChat?.subtitle || {}),
      },
      enabled:
        parsed.aiSupportChat?.enabled === undefined
          ? DEFAULT_THEME_CONFIG.aiSupportChat.enabled
          : Boolean(parsed.aiSupportChat.enabled),
      primaryColor: String(
        parsed.aiSupportChat?.primaryColor || DEFAULT_THEME_CONFIG.aiSupportChat.primaryColor,
      ),
      headerTextColor: String(
        parsed.aiSupportChat?.headerTextColor ||
          DEFAULT_THEME_CONFIG.aiSupportChat.headerTextColor,
      ),
      position:
        parsed.aiSupportChat?.position === 'start' || parsed.aiSupportChat?.position === 'end'
          ? parsed.aiSupportChat.position
          : DEFAULT_THEME_CONFIG.aiSupportChat.position,
    },
    recentOrdersPopup: {
      ...DEFAULT_THEME_CONFIG.recentOrdersPopup,
      ...parsed.recentOrdersPopup,
    },
    responsive: {
      desktop: {
        ...DEFAULT_THEME_CONFIG.responsive.desktop,
        ...parsed.responsive?.desktop,
        showSections: {
          ...DEFAULT_THEME_CONFIG.responsive.desktop.showSections,
          ...parsed.responsive?.desktop?.showSections,
        },
      },
      mobile: {
        ...DEFAULT_THEME_CONFIG.responsive.mobile,
        ...parsed.responsive?.mobile,
        showSections: {
          ...DEFAULT_THEME_CONFIG.responsive.mobile.showSections,
          ...parsed.responsive?.mobile?.showSections,
        },
      },
    },
    general: { ...DEFAULT_THEME_CONFIG.general, ...parsed.general },
    rolePolicy: { ...DEFAULT_THEME_CONFIG.rolePolicy, ...parsed.rolePolicy },
  };
}

export function useThemeStore(storeId?: string | null) {
  const scopeId = String(storeId || '').trim() || 'default';

  const [config, setConfig] = useState<ThemeConfig>(() => {
    try {
      const saved =
        localStorage.getItem(scopedKey(STORAGE_KEY_THEME, scopeId)) ||
        // One-time legacy unscoped key (pre store_id isolation)
        (scopeId !== 'default' ? null : localStorage.getItem(STORAGE_KEY_THEME));
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<ThemeConfig>;
        if (parsed && parsed.hero && parsed.header) {
          return hydrateThemeConfig(parsed);
        }
      }
    } catch {
      // Fall back cleanly
    }
    return DEFAULT_THEME_CONFIG;
  });

  const [locale, setLocale] = useState<Locale>('en');
  const [currency, setCurrency] = useState<CurrencyCode>('SAR');
  const [isDark, setIsDark] = useState<boolean>(false);
  /** Public storefront default = customer (merchant studio only when isAdmin). */
  const [role, setRole] = useState<UserRole>('customer');
  const [viewport, setViewport] = useState<ViewportMode>('desktop');
  const [cart, setCart] = useState<CartItem[]>(INITIAL_CART_ITEMS);
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [wishlistIds, setWishlistIds] = useState<string[]>(['prod_alula_abaya', 'prod_plum_dress']);
  const [notifiedProductIds, setNotifiedProductIds] = useState<string[]>([]);
  const [lastSavedNotice, setLastSavedNotice] = useState<string | null>(null);

  const [analytics, setAnalytics] = useState<InteractionAnalytics>(() => {
    try {
      const saved = localStorage.getItem(scopedKey(STORAGE_KEY_ANALYTICS, scopeId));
      if (saved) {
        return { ...createInitialAnalytics(), ...(JSON.parse(saved) as Partial<InteractionAnalytics>) };
      }
    } catch {
      // ignore
    }
    return createInitialAnalytics();
  });

  /** Switch merchant / store_id → reload that tenant’s cache only (API hydrate follows in SeliaApp). */
  useEffect(() => {
    try {
      const saved = localStorage.getItem(scopedKey(STORAGE_KEY_THEME, scopeId));
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<ThemeConfig>;
        if (parsed && parsed.hero && parsed.header) {
          setConfig(hydrateThemeConfig(parsed));
          return;
        }
      }
    } catch {
      /* ignore */
    }
    setConfig(DEFAULT_THEME_CONFIG);
  }, [scopeId]);

  const [webVitals, setWebVitals] = useState<WebVitalsSnapshot>({
    domReadyMs: null,
    fcpMs: null,
    clsScore: 0,
    transferKb: null,
  });

  useEffect(() => {
    const collectMetrics = () => {
      try {
        const nav = performance.getEntriesByType('navigation')[0] as
          | PerformanceNavigationTiming
          | undefined;
        const paintEntries = performance.getEntriesByType('paint');
        const fcpEntry = paintEntries.find((e) => e.name === 'first-contentful-paint');
        setWebVitals((prev) => ({
          ...prev,
          domReadyMs: nav ? Math.max(12, Math.round(nav.domContentLoadedEventEnd)) : prev.domReadyMs,
          fcpMs: fcpEntry ? Math.max(18, Math.round(fcpEntry.startTime)) : prev.fcpMs,
          transferKb:
            nav && nav.transferSize > 0
              ? Math.round((nav.transferSize / 1024) * 10) / 10
              : prev.transferKb,
        }));
      } catch {
        // Fallback safely
      }
    };

    const timer = window.setTimeout(collectMetrics, 600);
    let clsObserver: PerformanceObserver | null = null;
    try {
      if ('PerformanceObserver' in window) {
        clsObserver = new PerformanceObserver((list) => {
          let clsDelta = 0;
          for (const entry of list.getEntries()) {
            const layoutShift = entry as PerformanceEntry & {
              hadRecentInput?: boolean;
              value?: number;
            };
            if (!layoutShift.hadRecentInput && layoutShift.value) {
              clsDelta += layoutShift.value;
            }
          }
          if (clsDelta > 0) {
            setWebVitals((prev) => ({
              ...prev,
              clsScore: Math.round((prev.clsScore + clsDelta) * 1000) / 1000,
            }));
          }
        });
        clsObserver.observe({ type: 'layout-shift', buffered: true });
      }
    } catch {
      // Unsupported observer type
    }

    return () => {
      window.clearTimeout(timer);
      clsObserver?.disconnect();
    };
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(scopedKey(STORAGE_KEY_THEME, scopeId), JSON.stringify(config));
      } catch {
        // Storage quota guard
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [config, scopeId]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(scopedKey(STORAGE_KEY_ANALYTICS, scopeId), JSON.stringify(analytics));
      } catch {
        // ignore
      }
    }, 800);
    return () => window.clearTimeout(timer);
  }, [analytics, scopeId]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(scopedKey(STORAGE_KEY_ORDERS, scopeId), JSON.stringify(orders));
      } catch {
        // ignore
      }
    }, 400);
    return () => window.clearTimeout(timer);
  }, [orders, scopeId]);

  const effectiveDark = config.general?.forceDarkMode ? true : isDark;

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', effectiveDark);
    root.dir = locale === 'ar' ? 'rtl' : 'ltr';
    root.lang = locale;
    const nameAr = config.identity?.storeName?.ar || 'سيليا';
    const nameEn = config.identity?.storeName?.en || 'SELIA';
    const tagAr = config.identity?.tagline?.ar || '';
    const tagEn = config.identity?.tagline?.en || '';
    document.title =
      locale === 'ar' ? `${nameAr}${tagAr ? ` — ${tagAr}` : ''}` : `${nameEn}${tagEn ? ` — ${tagEn}` : ''}`;

    const favUrl = config.identity?.faviconUrl?.trim();
    if (
      favUrl &&
      (favUrl.startsWith('data:image/') || favUrl.startsWith('https://') || favUrl.startsWith('/'))
    ) {
      let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.head.appendChild(link);
      }
      link.href = favUrl;
    }
  }, [effectiveDark, locale, config.identity?.storeName, config.identity?.tagline, config.identity?.faviconUrl]);

  useEffect(() => {
    const root = document.documentElement;
    const palette = effectiveDark
      ? config.colors?.dark || DEFAULT_THEME_CONFIG.colors.dark
      : config.colors?.light || DEFAULT_THEME_CONFIG.colors.light;
    if (!palette?.primary) return;

    root.style.setProperty('--theme-primary', palette.primary);
    root.style.setProperty('--theme-bg', palette.background);
    root.style.setProperty('--theme-bg-secondary', palette.secondaryBackground);
    root.style.setProperty('--theme-text', palette.text);
    root.style.setProperty('--theme-text-muted', palette.mutedText);
    root.style.setProperty('--theme-header-bg', palette.headerBackground);
    root.style.setProperty('--theme-header-text', palette.headerText);
    root.style.setProperty('--theme-promo', palette.promoAccent);

    // Load any selected Google Font dynamically on-demand (zero initial bundle bloat)
    const typo = config.typography || DEFAULT_THEME_CONFIG.typography;
    ensureGoogleFontLoaded(typo.enDisplayFont);
    ensureGoogleFontLoaded(typo.enBodyFont);
    ensureGoogleFontLoaded(typo.arFont);

    const displayFont =
      locale === 'ar'
        ? `'${typo.arFont}', 'Cairo', 'Amiri', sans-serif`
        : `'${typo.enDisplayFont}', 'Cormorant Garamond', serif`;
    const bodyFont =
      locale === 'ar'
        ? `'${typo.arFont}', 'Cairo', sans-serif`
        : `'${typo.enBodyFont}', 'Plus Jakarta Sans', sans-serif`;

    root.style.setProperty('--theme-font-display', displayFont);
    root.style.setProperty('--theme-font-body', bodyFont);
  }, [config.colors, config.typography, effectiveDark, locale]);

  useEffect(() => {
    const styleId = 'selia-storefront-custom-css';
    let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
    const customCss = config.general?.customCss?.trim() || '';
    if (!customCss) {
      styleEl?.remove();
      return;
    }
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = styleId;
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = customCss;
  }, [config.general?.customCss]);

  const updateConfig = useCallback((updater: (prev: ThemeConfig) => ThemeConfig) => {
    setConfig((prev) => {
      const next = updater(prev);
      return {
        ...next,
        rolePolicy: {
          ...next.rolePolicy,
          lastSyncedAt: new Date().toISOString(),
        },
      };
    });
  }, []);

  const trackEvent = useCallback((type: string, label: string, slideId?: string) => {
    // Avoid full-App re-render storm every 6s on passive hero auto-play slide impressions
    if (type === 'slide_impression') {
      return;
    }

    const entry = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type,
      label,
      timestamp: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
    };

    setAnalytics((prev) => {
      const nextSlides = { ...prev.slideStats };
      if (slideId) {
        const current = nextSlides[slideId] ?? {
          impressions: 0,
          ctaClicks: 0,
          secondaryClicks: 0,
        };
        if (type === 'slide_impression') {
          nextSlides[slideId] = { ...current, impressions: current.impressions + 1 };
        } else if (type === 'hero_cta_click') {
          nextSlides[slideId] = { ...current, ctaClicks: current.ctaClicks + 1 };
        } else if (type === 'hero_secondary_click') {
          nextSlides[slideId] = {
            ...current,
            secondaryClicks: current.secondaryClicks + 1,
          };
        }
      }

      return {
        ...prev,
        slideStats: nextSlides,
        navClicks: prev.navClicks + (type === 'nav_click' ? 1 : 0),
        searchOpens: prev.searchOpens + (type === 'search_open' ? 1 : 0),
        cartOpens: prev.cartOpens + (type === 'cart_open' ? 1 : 0),
        whatsappOpens:
          prev.whatsappOpens + (type === 'whatsapp_open' || type === 'whatsapp_product' ? 1 : 0),
        languageSwitches: prev.languageSwitches + (type === 'lang_switch' ? 1 : 0),
        themeToggles: prev.themeToggles + (type === 'theme_toggle' ? 1 : 0),
        categoryClicks: prev.categoryClicks + (type === 'category_click' ? 1 : 0),
        productQuickViews: prev.productQuickViews + (type === 'quick_view' ? 1 : 0),
        addToCarts: prev.addToCarts + (type === 'add_to_cart' ? 1 : 0),
        wishlistSaves: prev.wishlistSaves + (type === 'wishlist_toggle' ? 1 : 0),
        videoPlays: prev.videoPlays + (type === 'video_play' ? 1 : 0),
        notifyRequests: prev.notifyRequests + (type === 'notify_me' ? 1 : 0),
        recentEvents: [entry, ...prev.recentEvents].slice(0, 16),
      };
    });
  }, []);

  const handleRoleChange = useCallback(
    (nextRole: UserRole) => {
      setRole(nextRole);
      if (config.rolePolicy.autoSyncOnRoleChange) {
        setLastSavedNotice(
          nextRole === 'customer'
            ? 'Switched to Live Customer View (Admin UI hidden)'
            : `Synced theme capabilities for ${nextRole.replace('_', ' ')}`
        );
        window.setTimeout(() => setLastSavedNotice(null), 2600);
      }
      trackEvent('role_sync', `Role switched to ${nextRole}`);
    },
    [config.rolePolicy.autoSyncOnRoleChange, trackEvent]
  );

  const toggleLocale = useCallback(() => {
    setLocale((prev) => {
      const next = prev === 'en' ? 'ar' : 'en';
      trackEvent('lang_switch', `Language set to ${next.toUpperCase()}`);
      return next;
    });
  }, [trackEvent]);

  const toggleDarkMode = useCallback(() => {
    if (config.general.forceDarkMode) return;
    setIsDark((prev) => {
      const next = !prev;
      trackEvent('theme_toggle', `Color mode switched to ${next ? 'Dark' : 'Light'}`);
      return next;
    });
  }, [config.general.forceDarkMode, trackEvent]);

  const resetThemeDefaults = useCallback(() => {
    setConfig(DEFAULT_THEME_CONFIG);
    setLastSavedNotice('Restored default Selia luxury theme schema');
    window.setTimeout(() => setLastSavedNotice(null), 2600);
  }, []);

  const importThemeJson = useCallback((jsonString: string): boolean => {
    try {
      const parsed = JSON.parse(jsonString) as Partial<ThemeConfig>;
      if (!parsed.identity || !parsed.hero || !parsed.header) return false;
      setConfig(hydrateThemeConfig(parsed));
      setLastSavedNotice('Imported merchant theme JSON without data loss');
      window.setTimeout(() => setLastSavedNotice(null), 2600);
      return true;
    } catch {
      return false;
    }
  }, []);

  const resetAnalytics = useCallback(() => {
    setAnalytics(createInitialAnalytics());
  }, []);

  const addToCart = useCallback((item: Omit<CartItem, 'qty'>, qty = 1) => {
    const safeQty = Math.max(1, Math.floor(qty));
    setCart((prev) => {
      const existing = prev.find((i) => i.id === item.id);
      if (existing) {
        return prev.map((i) => (i.id === item.id ? { ...i, qty: i.qty + safeQty } : i));
      }
      return [...prev, { ...item, qty: safeQty }];
    });
  }, []);

  const updateCartQty = useCallback((id: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => (item.id === id ? { ...item, qty: item.qty + delta } : item))
        .filter((item) => item.qty > 0)
    );
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const placeOrder = useCallback(
    (order: CustomerOrder) => {
      setOrders((prev) => [order, ...prev]);
      setCart([]);
      trackEvent('order_placed', `Order ${order.orderId} (${order.paymentMethod})`);
    },
    [trackEvent]
  );

  const toggleWishlist = useCallback(
    (productId: string, label: string) => {
      setWishlistIds((prev) =>
        prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
      );
      trackEvent('wishlist_toggle', `Wishlist: ${label}`);
    },
    [trackEvent]
  );

  const registerNotifyMe = useCallback(
    (productId: string, label: string) => {
      setNotifiedProductIds((prev) => (prev.includes(productId) ? prev : [...prev, productId]));
      trackEvent('notify_me', `Waitlist alert: ${label}`);
    },
    [trackEvent]
  );

  const replaceConfig = useCallback((incoming: Partial<ThemeConfig>) => {
    // Never wipe live Hostinger catalog — ProductShowcase returns null when catalog=[].
    setConfig((prev) => {
      const next = hydrateThemeConfig(incoming);
      const keepCatalog =
        Array.isArray(prev.catalog) && prev.catalog.length > 0
          ? prev.catalog
          : Array.isArray(incoming.catalog) && (incoming.catalog as ThemeConfig['catalog']).length > 0
            ? (incoming.catalog as ThemeConfig['catalog'])
            : next.catalog;
      return { ...next, catalog: keepCatalog };
    });
  }, []);

  return {
    config,
    updateConfig,
    replaceConfig,
    locale,
    setLocale,
    toggleLocale,
    currency,
    setCurrency,
    isDark: effectiveDark,
    toggleDarkMode,
    role,
    handleRoleChange,
    viewport,
    setViewport,
    analytics,
    trackEvent,
    resetAnalytics,
    webVitals,
    cart,
    addToCart,
    updateCartQty,
    clearCart,
    orders,
    placeOrder,
    wishlistIds,
    toggleWishlist,
    notifiedProductIds,
    registerNotifyMe,
    resetThemeDefaults,
    importThemeJson,
    lastSavedNotice,
    setLastSavedNotice,
  };
}
