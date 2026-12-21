import React, { Suspense, useMemo, useEffect } from 'react';
import type { ThemeManifest } from '../../themes/types';
import { resolveStoreTheme } from '../../themes/registry';
import { useTenant } from '../../context/TenantContext';
import { usePrefs } from '../../i18n/PrefsContext';
import { generateStoreSEO, applySEOToDOM } from '../../utils/storeSEO';
import { captureTrafficSource } from '../../utils/trafficSource';
import { trackStorefrontEvent } from '../../utils/storefrontAnalytics';
import { RefreshCw } from 'lucide-react';
import { readAllThemeSettings } from '../../themes/settings/themeSettingsStore';
import { readStoreIdentity } from '../../themes/settings/storeIdentity';
import {
  applyStoreCustomCodeLive,
  normalizeStoreCustomCode,
} from '../../themes/settings/storeScopedCustomCode';
import { applyDocumentFavicon } from '../../utils/portalHead';
import { resolveStoreFaviconHref } from '../../utils/storeLogo';
import { DashboardLoader } from '../common/DashboardLoader';
import { SkeletonPage } from '../common/skeleton';
import { StorefrontBootSkeleton } from '../../themes/souqSelia/components/storefront/StorefrontSkeleton';
import { SouqFoundationShellSkeleton } from '../../themes/souqCommon/components/SouqFoundationShellSkeleton';
import { storeIdFromPublicLocation, storeSlugFromStorePath } from '../../utils/storefrontLinks';

export interface DynamicThemeRendererProps {
  storeId?: string;
  themeId?: string;
  category?: string;
  initialPage?: string;
  isAdmin?: boolean;
  fallbackPage?: string;
}

interface ThemeErrorBoundaryProps {
  children: React.ReactNode;
  themeName: string;
  locale?: string;
}

interface ThemeErrorBoundaryState {
  hasError: boolean;
  error?: Error;
}

class ThemeErrorBoundary extends React.Component<ThemeErrorBoundaryProps, ThemeErrorBoundaryState> {
  constructor(props: ThemeErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error(`Theme [${this.props.themeName}] error caught:`, error, info);
  }

  render() {
    if (this.state.hasError) {
      const isAr = this.props.locale === 'ar' || (typeof document !== 'undefined' && (document.documentElement.lang === 'ar' || document.documentElement.dir === 'rtl'));
      return (
        <div className="min-h-[50vh] flex flex-col items-center justify-center p-6 text-center">
          <div className="max-w-md bg-white dark:bg-slate-900 p-8 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-800">
            <h2 className="text-lg font-black mb-2 text-slate-900 dark:text-white">
              {isAr
                ? `عذراً، حدث خطأ أثناء تحميل القالب (${this.props.themeName})`
                : `Sorry, an error occurred while loading theme (${this.props.themeName})`}
            </h2>
            <p className="text-xs text-slate-500 mb-3">
              {isAr
                ? 'حدث خطأ غير متوقع أثناء معالجة القالب. اضغط أدناه لإعادة التحميل والتحديث النظيف.'
                : 'An unexpected error occurred in this theme module. Click below to reload cleanly.'}
            </p>
            {this.state.error?.message ? (
              <p className="text-[10px] text-rose-600/90 mb-6 break-words font-mono dir-ltr text-left" dir="ltr">
                {this.state.error.message}
              </p>
            ) : null}
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false });
                window.location.reload();
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-900 text-white dark:bg-white dark:text-slate-900 text-xs font-bold rounded-full hover:opacity-90 transition-opacity cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{isAr ? 'إعادة التحميل' : 'Reload Storefront'}</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

/** Generic non-Selia fallback — never use on Selia / default theme storefront. */
function LightThemeFallback() {
  return (
    <div className="w-full min-h-[50vh] p-4 sm:p-6 bg-white dark:bg-slate-950" aria-busy="true" role="status">
      <SkeletonPage layout="storefront" hasHeader={false} />
    </div>
  );
}

/** Selia / DEFULTTHMES — same-to-same theme UI bones (not old SkeletonPage). */
function SeliaThemeFallback({ isMobilePreview = false }: { isMobilePreview?: boolean }) {
  return <StorefrontBootSkeleton isMobilePreview={isMobilePreview} />;
}

function FoundationTopBarFallback({ locale }: { locale?: string }) {
  return (
    <SouqFoundationShellSkeleton
      locale={locale === 'en' ? 'en' : 'ar'}
      showTopBar
      showNavbar
      showHero
    />
  );
}

export const DynamicThemeRenderer: React.FC<DynamicThemeRendererProps> = ({
  storeId,
  themeId,
  category,
  initialPage = '',
  isAdmin = false,
  fallbackPage,
}) => {
  const { activeStore, stores, storeActiveTheme, setStoreTheme, currentSEOConfig, currentProducts, allProducts } =
    useTenant();
  const { locale } = usePrefs();

  const pathname = typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '';
  const searchParams =
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams();
  const pathSlug = storeSlugFromStorePath(pathname) || '';
  // Path /store/{slug} wins over stale ?store=coffee from apex host default
  const urlStoreParam = (
    pathSlug ||
    searchParams.get('store') ||
    searchParams.get('demo') ||
    searchParams.get('storeId') ||
    searchParams.get('tenant') ||
    ''
  )
    .toLowerCase()
    .trim();

  const matchedStore = urlStoreParam
    ? stores?.find(
        (st: any) =>
          st.id?.toLowerCase() === urlStoreParam ||
          st.slug?.toLowerCase() === urlStoreParam ||
          st.id?.toLowerCase() === `store-${urlStoreParam}` ||
          String(st.domain || '').toLowerCase().includes(urlStoreParam),
      )
    : null;

  /** Resolve niche path → real store from tenant list only. Never invent store-1 / Flora. */
  const findStoreIdByHints = (hints: string[]): string => {
    const hit = stores?.find((st: any) => {
      const blob = `${st.id || ''} ${st.slug || ''} ${st.domain || ''} ${st.name || ''} ${st.nameEn || ''}`.toLowerCase();
      return hints.some((h) => blob.includes(h));
    });
    return hit?.id || '';
  };

  const fromPublicLocation = storeIdFromPublicLocation(pathname, searchParams);

  const nicheHintStoreId =
    fromPublicLocation ||
    (pathname.startsWith('/coffee') ||
    urlStoreParam.includes('coffee') ||
    urlStoreParam.includes('hibrew') ||
    urlStoreParam.includes('roaster')
      ? findStoreIdByHints(['coffee', 'hibrew', 'roaster', 'store-coffee'])
      : pathname.startsWith('/car') ||
          pathname.startsWith('/cars') ||
          pathname.startsWith('/bleco') ||
          pathname.startsWith('/transport') ||
          urlStoreParam.includes('car') ||
          urlStoreParam.includes('bleco') ||
          urlStoreParam.includes('saeedi')
        ? findStoreIdByHints(['bleco', 'car', 'saeedi', 'store-bleco'])
        : pathname.startsWith('/flowers') ||
            pathname.startsWith('/hadaya') ||
            pathname.startsWith('/gifts') ||
            urlStoreParam.includes('flower') ||
            urlStoreParam.includes('gift') ||
            urlStoreParam.includes('makkah') ||
            urlStoreParam.includes('hadaya')
          ? findStoreIdByHints(['flower', 'gift', 'hadaya', 'makkah', 'flora', 'store-1'])
          : '');

  const fallbackUrlSlugStoreId = urlStoreParam
    ? urlStoreParam.startsWith('store-')
      ? urlStoreParam
      : `store-${urlStoreParam}`
    : '';
  const explicitUrlStoreId =
    matchedStore?.id || nicheHintStoreId || fallbackUrlSlugStoreId || '';

  const urlThemeParam =
    typeof window !== 'undefined'
      ? (new URLSearchParams(window.location.search).get('theme') || '').trim()
      : '';
  const urlPageParam =
    typeof window !== 'undefined'
      ? (
          new URLSearchParams(window.location.search).get('page') ||
          new URLSearchParams(window.location.search).get('preview_page') ||
          ''
        ).trim()
      : '';

  const [syncTick, setSyncTick] = React.useState(0);
  useEffect(() => {
    const handleSync = () => setSyncTick((t) => t + 1);
    window.addEventListener('storage', handleSync);
    window.addEventListener('unityteck-theme-settings', handleSync);
    window.addEventListener('unityteck-theme-identity', handleSync);
    window.addEventListener('unityteck-product-updated', handleSync);
    window.addEventListener('unityteck-categories-updated', handleSync);
    window.addEventListener('unityteck-brands-updated', handleSync);
    window.addEventListener('unityteck-store-updated', handleSync);
    window.addEventListener('unityteck-pages-changed', handleSync);
    window.addEventListener('unityteck-data', handleSync);
    const handleMsg = (e: MessageEvent) => {
      if (e.data?.type === 'UNITYTECK_PREVIEW_SYNC' || e.data?.type === 'UNITYTECK_THEME_SYNC') {
        setSyncTick((t) => t + 1);
      }
    };
    window.addEventListener('message', handleMsg);
    return () => {
      window.removeEventListener('storage', handleSync);
      window.removeEventListener('unityteck-theme-settings', handleSync);
      window.removeEventListener('unityteck-theme-identity', handleSync);
      window.removeEventListener('unityteck-product-updated', handleSync);
      window.removeEventListener('unityteck-categories-updated', handleSync);
      window.removeEventListener('unityteck-brands-updated', handleSync);
      window.removeEventListener('unityteck-store-updated', handleSync);
      window.removeEventListener('unityteck-pages-changed', handleSync);
      window.removeEventListener('unityteck-data', handleSync);
      window.removeEventListener('message', handleMsg);
    };
  }, []);

  // Never invent store-coffee when tenant is unknown — that leaks HiBrew into other contexts.
  const effectiveStoreId = explicitUrlStoreId || storeId || (activeStore?.id ? activeStore.id : '');
  const [apiThemeId, setApiThemeId] = React.useState('');

  // MySQL theme_id is source of truth. Session force is optimistic Install only until API returns.
  // Effect deps = storeId only — never cancel hydrate when context re-renders (lifetime cache fix).
  useEffect(() => {
    if (!effectiveStoreId) return;
    let cancelled = false;
    void import('../../api/tenantApi')
      .then(({ fetchThemeSettingsApi }) => fetchThemeSettingsApi(effectiveStoreId))
      .then((row) => {
        const tid = String(row?.theme_id || '').trim();
        if (cancelled || !tid) return;
        try {
          const pending = String(
            sessionStorage.getItem(`unityteck_theme_persist_inflight_${effectiveStoreId}`) ||
              sessionStorage.getItem(`unityteck_user_switched_theme_${effectiveStoreId}`) ||
              '',
          ).trim();
          // Stale boot GET must not snap a just-activated theme back to the previous MySQL id.
          if (pending && pending !== tid) return;
        } catch {
          /* ignore */
        }
        setApiThemeId(tid);
        setStoreTheme(effectiveStoreId, tid, { localOnly: true });
        try {
          sessionStorage.setItem(`unityteck_force_theme_${effectiveStoreId}`, tid);
          const raw = localStorage.getItem('unityteck_store_active_theme_map');
          const map = raw ? (JSON.parse(raw) as Record<string, string>) : {};
          if (map[effectiveStoreId] !== tid) {
            map[effectiveStoreId] = tid;
            localStorage.setItem('unityteck_store_active_theme_map', JSON.stringify(map));
          }
        } catch {
          /* ignore */
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
    // setStoreTheme is useCallback-stable; omit from deps so boot fetch is not aborted.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional: storeId-only hydrate
  }, [effectiveStoreId]);

  const forcedSessionTheme =
    typeof window !== 'undefined' && effectiveStoreId
      ? (sessionStorage.getItem(`unityteck_force_theme_${effectiveStoreId}`) || '').trim()
      : '';
  const pendingSwitchTheme =
    typeof window !== 'undefined' && effectiveStoreId
      ? (
          sessionStorage.getItem(`unityteck_theme_persist_inflight_${effectiveStoreId}`) ||
          sessionStorage.getItem(`unityteck_user_switched_theme_${effectiveStoreId}`) ||
          ''
        ).trim()
      : '';

  useEffect(() => {
    if (!effectiveStoreId) return;
    const onThemeIdentity = (ev: Event) => {
      const detail = (ev as CustomEvent<{ storeId?: string; themeId?: string }>).detail;
      if (detail?.storeId && detail.storeId !== effectiveStoreId) return;
      const tid = String(detail?.themeId || '').trim();
      if (tid) setApiThemeId(tid);
    };
    window.addEventListener('unityteck-theme-identity', onThemeIdentity);
    return () => window.removeEventListener('unityteck-theme-identity', onThemeIdentity);
  }, [effectiveStoreId]);

  // Activate in this tab wins until MySQL confirms. Boot GET still beats a stale local Flora map.
  const effectiveThemeId =
    themeId ||
    urlThemeParam ||
    pendingSwitchTheme ||
    apiThemeId ||
    forcedSessionTheme ||
    (effectiveStoreId && storeActiveTheme && storeActiveTheme[effectiveStoreId]) ||
    (activeStore as any)?.theme_id;
  const effectiveCategory = category || activeStore?.category || '';

  const manifest = useMemo(
    () => (effectiveStoreId ? resolveStoreTheme(effectiveStoreId, effectiveThemeId, effectiveCategory) : null),
    [effectiveStoreId, effectiveThemeId, effectiveCategory, syncTick],
  );

  const ThemeComponent = manifest?.ViewComponent;

  // Resolve initial page key mapping per theme conventions
  const resolvedInitialPage = useMemo(() => {
    // SEO / short paths: `/product/{id}`, `/buy/{id}` must open PDP — never fall through to home.
    const pathIsProduct = /(?:^|\/)product\/[^/]+\/?$/i.test(pathname);
    const pathIsBuy = /(?:^|\/)buy\/[^/]+\/?$/i.test(pathname);
    // Mount-prefixed paths must match too: /bleco/products, /coffee/shop, /catalog, …
    // Never treat singular /product/{id} as catalog (pathIsProduct already owns that).
    const pathIsCatalog =
      /(?:^|\/)(products|catalog|shop|fleet)\/?$/i.test(pathname) ||
      pathname.includes('/category/');
    const pathIsBooking = /\/(booking|services|appointments)\/?$/i.test(pathname);
    const pathIsCart = /\/cart\/?$/i.test(pathname);
    const pathIsCheckout = /\/checkout\/?$/i.test(pathname);
    const pathIsThankYou = /\/thank-?you\/?$/i.test(pathname);
    const pathIsTrack = /\/track-order\/?$/i.test(pathname) || /\/track\/?$/i.test(pathname);
    const pathIsProfile = /\/(profile|account|crm|orders|login)\/?$/i.test(pathname);
    const raw = (
      initialPage ||
      urlPageParam ||
      (pathIsBuy ? 'product-buy' : '') ||
      (pathIsProduct ? 'product-detail' : '') ||
      (pathIsCatalog ? 'products' : '') ||
      (pathIsBooking ? 'booking' : '') ||
      (pathIsCart ? 'cart' : '') ||
      (pathIsCheckout ? 'checkout' : '') ||
      (pathIsThankYou ? 'thankyou' : '') ||
      (pathIsTrack ? 'track-order' : '') ||
      (pathIsProfile ? 'profile' : '') ||
      fallbackPage ||
      'home'
    )
      .toLowerCase()
      .trim();
    const mid = manifest?.id || '';
    if (raw === 'shop' || raw === 'catalog' || raw === 'products') {
      if (mid === 'theme-transport' || mid === 'theme-saudia-transport') return 'catalog';
      if (mid === 'theme-coffee-artisan' || mid === 'theme-coffee') return 'products';
      return 'catalog';
    }
    if (raw === 'product' || raw === 'product-detail' || raw === 'detail' || raw === 'buy' || raw === 'product-buy') {
      // Path /coffee/buy|product already decided — never degrade buy → generic "product"
      // (that remounted coffee routes and felt like auto-refresh).
      if (pathIsBuy || raw === 'buy' || raw === 'product-buy') {
        if (mid === 'theme-coffee-artisan' || mid === 'theme-coffee' || pathname.startsWith('/coffee')) {
          return 'product-buy';
        }
        if (
          mid === 'theme-transport' ||
          mid === 'theme-saudia-transport' ||
          pathname.startsWith('/bleco')
        ) {
          return 'product-buy';
        }
      }
      if (mid === 'theme-coffee-artisan' || mid === 'theme-coffee' || pathname.startsWith('/coffee')) {
        return 'product-detail';
      }
      if (
        mid === 'theme-transport' ||
        mid === 'theme-saudia-transport' ||
        pathname.startsWith('/bleco')
      ) {
        return pathIsBuy ? 'product-buy' : 'product';
      }
      return 'product';
    }
    if (raw === 'profile' || raw === 'crm' || raw === 'account' || raw === 'login') {
      if (mid.includes('gift') || mid.includes('flower')) return 'crm';
      return 'profile';
    }
    return raw;
  }, [initialPage, fallbackPage, manifest?.id, isAdmin, urlPageParam, pathname]);

  const isPreviewEmbed =
    typeof window !== 'undefined' &&
    (() => {
      try {
        const q = new URLSearchParams(window.location.search);
        return q.get('preview') === '1' || q.get('embed') === '1';
      } catch {
        return false;
      }
    })();

  // Golden Rule: Automatic Store-wise Public SEO computation with strict Tenant Isolation & Bilingual Switching
  useEffect(() => {
    if (isAdmin || isPreviewEmbed || !effectiveStoreId) return;
    captureTrafficSource(effectiveStoreId);
    const currentStoreObj = stores?.find((s: any) => s.id === effectiveStoreId) || activeStore;
    const storeProducts = (allProducts && allProducts[effectiveStoreId]) || currentProducts || [];
    const seoData = generateStoreSEO({
      store: currentStoreObj,
      products: storeProducts,
      seoConfig: currentSEOConfig,
      lang: (locale === 'ar' ? 'ar' : 'en'),
      selectedCategory: category,
      page: resolvedInitialPage,
    });
    applySEOToDOM(seoData);
    // Per-store favicon = dedicated icon OR same-store logo (never another tenant)
    try {
      const identity = readStoreIdentity(effectiveStoreId, currentStoreObj || { name: '' });
      applyDocumentFavicon(
        resolveStoreFaviconHref(
          identity.faviconUrl,
          currentStoreObj?.favicon,
          identity.logoUrl,
          currentStoreObj?.logo,
        ),
      );
    } catch {
      /* empty stays platform default */
    }
    trackStorefrontEvent(effectiveStoreId, 'page_view', {
      path: typeof location !== 'undefined' ? location.pathname : `/${resolvedInitialPage || ''}`,
    });
  }, [effectiveStoreId, activeStore, stores, currentSEOConfig, allProducts, currentProducts, locale, category, resolvedInitialPage, isAdmin, isPreviewEmbed, syncTick]);

  // Live inject store-scoped custom CSS + font (theme-settings / MySQL — not cross-tenant)
  useEffect(() => {
    if (!effectiveStoreId) return;
    try {
      const fallback = stores?.find((s: { id?: string }) => s.id === effectiveStoreId) ||
        activeStore ||
        { name: '' };
      const full = readAllThemeSettings(effectiveStoreId, fallback);
      const code = normalizeStoreCustomCode({
        ...(full.customCode || {}),
        customFontFamily:
          full.customCode?.customFontFamily || full.general?.fontFamily || '',
        customFontUrl: full.customCode?.customFontUrl || full.general?.customFontUrl || '',
      });
      applyStoreCustomCodeLive(effectiveStoreId, code);
    } catch {
      /* empty stays empty */
    }
  }, [effectiveStoreId, stores, activeStore, syncTick]);

  // CSS variables for isolated theme scoping
  const scopeStyles = useMemo(
    () =>
      !manifest
        ? ({} as React.CSSProperties)
        : ({
            '--theme-primary': manifest.defaultColors.primary,
            '--theme-secondary': manifest.defaultColors.secondary,
            '--theme-accent': manifest.defaultColors.accent,
            '--theme-surface': manifest.defaultColors.surface,
            '--theme-bg': manifest.defaultColors.background,
            '--theme-text': manifest.defaultColors.text,
          } as React.CSSProperties),
    [manifest],
  );

  // Brand splash only when merchant toggled enableLoadingScreen; otherwise light spinner.
  const brandSplashOn =
    !isPreviewEmbed &&
    !!effectiveStoreId &&
    (readAllThemeSettings(effectiveStoreId, activeStore).colors?.enableLoadingScreen ?? false);

  const themeIdHint = String(effectiveThemeId || manifest?.id || '').toLowerCase();
  const hostHint =
    typeof window !== 'undefined' ? (window.location.hostname || '').toLowerCase() : '';
  const isSeliaStorefront =
    effectiveStoreId === 'store-ahadstore' ||
    effectiveStoreId === 'store-souq-default' ||
    themeIdHint.includes('selia') ||
    String(manifest?.slug || '').toLowerCase() === 'souqselia' ||
    // Flowers (or any host) already on Selia — never show white/Flora skeleton first
    (Boolean(forcedSessionTheme) && forcedSessionTheme.toLowerCase().includes('selia')) ||
    (hostHint.includes('giftshop') && themeIdHint.includes('selia'));

  // Old Souq foundation pill skeleton — only for true foundation theme (never Selia / ahad).
  const isSouqFoundation =
    !isSeliaStorefront &&
    (String(effectiveThemeId || manifest?.id || '').includes('global-foundation') ||
      String(manifest?.slug || '') === 'souqGlobalFoundation');

  const suspenseFallback = isPreviewEmbed ? (
    <div className="min-h-[40vh] w-full bg-[#FAF7F2]" aria-busy="true" aria-hidden />
  ) : isSeliaStorefront ? (
    <SeliaThemeFallback />
  ) : isSouqFoundation ? (
    <FoundationTopBarFallback locale={locale} />
  ) : brandSplashOn ? (
    <DashboardLoader storeId={effectiveStoreId} storeName={activeStore?.name} />
  ) : (
    <LightThemeFallback />
  );

  if (!effectiveStoreId || !manifest || !ThemeComponent) {
    const waitingSelia =
      String(storeId || urlStoreParam || '').toLowerCase().includes('souq-default') ||
      String(storeId || urlStoreParam || '').toLowerCase().includes('ahad') ||
      String(activeStore?.id || '').includes('souq-default') ||
      String(activeStore?.id || '') === 'store-ahadstore' ||
      themeIdHint.includes('selia') ||
      (Boolean(forcedSessionTheme) && forcedSessionTheme.toLowerCase().includes('selia')) ||
      (hostHint.includes('giftshop') &&
        (themeIdHint.includes('selia') ||
          String(forcedSessionTheme || '').toLowerCase().includes('selia')));
    if (waitingSelia) {
      return <SeliaThemeFallback />;
    }
    const isAr = locale === 'ar';
    return (
      <div className="w-full min-h-[40vh] flex items-center justify-center bg-white text-neutral-500 text-sm px-4 text-center">
        {isAr ? 'بانتظار بيانات المتجر' : 'Waiting for store data'}
      </div>
    );
  }

  return (
    <div
      data-theme-id={manifest.id}
      data-theme-slug={manifest.slug}
      data-store-id={effectiveStoreId}
      className={`unity-theme-container theme-${manifest.slug} w-full min-h-screen`}
      style={scopeStyles}
    >
      <ThemeErrorBoundary themeName={manifest.name} locale={locale}>
        <Suspense fallback={suspenseFallback}>
          <ThemeComponent
            storeId={effectiveStoreId}
            initialPage={resolvedInitialPage}
            isAdmin={isAdmin}
          />
        </Suspense>
      </ThemeErrorBoundary>
    </div>
  );
};
