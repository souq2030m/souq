import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useTenant } from '../../context/TenantContext';
import { usePrefs } from '../../i18n/PrefsContext';
import { ExternalLink, Globe, LayoutTemplate, Lock, Sparkles } from 'lucide-react';
import { planHasFullThemes, planInfoForStore } from '../../auth/plans';
import { getDefaultStoreTheme } from '../../auth/defaultTheme';
import { useToast } from '../common/ToastProvider';
import { ThemeSettingsMaster } from './themeSettings/ThemeSettingsMaster';
import { SouqGlobalColorFontsPanel } from './themeSettings/SouqGlobalColorFontsPanel';
import { preloadVisualThemeBuilder } from './visualBuilder/preloadVisualBuilder';
import { ThemeBuilderLoadingShell } from './visualBuilder/ThemeBuilderLoadingShell';
import { buildStorefrontHomeUrl } from '../../utils/storefrontLinks';
import { useAdminInnerLayer } from '../../hooks/useAdminInnerLayer';
import { isSouqCommonTenant } from '../../themes/souqCommon/isSouqCommonTenant';
import { ThemeStoreGrid } from '../common/ThemeStoreGrid';
import {
  COFFEE_OFFICIAL_THEME_ID,
  coffeeOfficialThemeCard,
  dedupeThemesById,
  filterWorkingMarketplaceThemes,
  isCoffeeStoreId,
  isCoffeeThemeId,
  isInstalledForStore,
  platformFreeDefaultThemeCards,
  sortThemesForStoreMarket,
} from '../../auth/themeMarketplace';
import { isThemeCopy } from '../../auth/themeCopyRules';
import { applyInstantThemeInstall } from '../../themes/applyInstantThemeInstall';
import {
  markThemeEditTarget,
  openSeliaCustomizePreview,
  resolveThemeEditSurface,
} from '../../themes/openThemeEditSurface';
import type { ThemeItem } from '../../types';

const VisualThemeBuilder = React.lazy<React.ComponentType<any>>(() =>
  preloadVisualThemeBuilder().then((m: any) => ({ default: m.VisualThemeBuilder })),
);

interface StoreThemesProps {
  onOpenStorefront?: () => void;
  onCustomizeTheme?: (targetThemeId?: string, targetPage?: string) => void;
  onOpenThemeCustomizer?: (sectionId?: string) => void;
}

export const StoreThemes: React.FC<StoreThemesProps> = ({
  onOpenStorefront,
  onCustomizeTheme,
  onOpenThemeCustomizer,
}) => {
  const {
    activeStore,
    storeActiveTheme,
    themes,
    allStoreThemes,
    setStoreTheme,
    setStoreHomepageStyle,
    duplicateStoreTheme,
    deleteStoreTheme,
  } = useTenant();
  const { toast } = useToast();
  const { locale } = usePrefs();
  const isAr = locale === 'ar';

  const fullAccess = planHasFullThemes(activeStore);
  const planInfo = planInfoForStore(activeStore);
  const currentThemeId = storeActiveTheme[activeStore.id] || getDefaultStoreTheme(activeStore.id);

  const installedThemes = useMemo(() => {
    const pooled: ThemeItem[] = [
      ...platformFreeDefaultThemeCards(activeStore.id),
      ...themes,
    ];
    for (const list of Object.values(allStoreThemes || {})) {
      pooled.push(...list);
    }
    let unique = filterWorkingMarketplaceThemes(dedupeThemesById(pooled));
    if (isCoffeeStoreId(activeStore.id)) {
      if (!unique.some((t) => t.id === COFFEE_OFFICIAL_THEME_ID || t.id === 'theme-coffee')) {
        unique = [...unique, coffeeOfficialThemeCard(activeStore.id)];
      }
      // One coffee flagship card only — keep merchant custom copies (Copy button).
      unique = unique.filter((t) => {
        if (!isCoffeeThemeId(t.id)) return true;
        if (t.id === COFFEE_OFFICIAL_THEME_ID || t.id === 'theme-coffee') return true;
        return isThemeCopy(t);
      });
    }
    let entitled: string[] = [];
    try {
      const raw = localStorage.getItem('unityteck_installed_themes_map');
      const map = raw ? (JSON.parse(raw) as Record<string, string[]>) : {};
      entitled = Array.isArray(map[activeStore.id]) ? map[activeStore.id] : [];
    } catch {
      entitled = [];
    }
    const installed = unique.filter((t) =>
      isInstalledForStore(activeStore.id, t, currentThemeId, entitled),
    );
    return sortThemesForStoreMarket(installed, activeStore.id, currentThemeId);
  }, [themes, allStoreThemes, activeStore.id, currentThemeId]);

  const isCarStore =
    activeStore.id === 'store-bleco' ||
    activeStore.slug === 'bleco-sa' ||
    activeStore.slug?.includes('car') ||
    activeStore.slug?.includes('transport') ||
    currentThemeId === 'theme-saudia-transport';

  const isCoffeeStore =
    !isCarStore &&
    (activeStore.id === 'store-coffee' ||
      activeStore.slug === 'coffee-store' ||
      activeStore.slug?.includes('coffee') ||
      activeStore.category?.includes('قهوة') ||
      currentThemeId?.includes('coffee'));

  const isSouqStore =
    activeStore.id === 'store-souq-default' ||
    activeStore.slug === 'souq-default' ||
    (!isCarStore && !isCoffeeStore && activeStore.id !== 'store-1');

  /** Selia pack: Customize + Page Builder live in theme StudioBar (merchant login only). */
  const hideDashboardThemeBuilder =
    activeStore.id === 'store-ahadstore' ||
    activeStore.id === 'store-souq-default' ||
    currentThemeId === 'theme-souq-selia-default' ||
    String(currentThemeId || '').includes('selia');

  const storeSlug = isCarStore
    ? 'car'
    : isCoffeeStore
      ? 'coffee'
      : activeStore.id === 'store-1'
        ? 'hadaya'
        : activeStore.slug || 'souq-default';
  const localStorefrontUrl = buildStorefrontHomeUrl({ storeSlug });

  const isLocalHost =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

  const liveStoreLabel =
    isCarStore || isCoffeeStore || isLocalHost || isSouqStore
      ? isAr
        ? 'زيارة المتجر'
        : 'Visit Store'
      : activeStore.custom_domain ||
        activeStore.domain ||
        `${activeStore.slug || 'store'}.unityteck.com`;

  const liveStoreHref = isLocalHost
    ? localStorefrontUrl
    : activeStore.id === 'store-souq-default' || activeStore.slug === 'souq-default'
      ? 'https://souq-default.mieraf-ksa.com/?store=souq-default'
      : activeStore.custom_domain
        ? `https://${activeStore.custom_domain}/`
        : activeStore.demo_domain
          ? `https://${activeStore.demo_domain}/`
          : activeStore.domain
            ? `https://${activeStore.domain}/`
            : localStorefrontUrl;

  const [isVisualBuilderOpen, setIsVisualBuilderOpen] = useState(() => {
    try {
      if (typeof window === 'undefined') return false;
      const params = new URLSearchParams(window.location.search);
      if (params.get('builder') === '1' || params.get('builder') === 'true') return true;
      return sessionStorage.getItem('unityteck_visual_builder_open') === '1';
    } catch {
      return false;
    }
  });

  const [builderThemeId, setBuilderThemeId] = useState<string>(() => {
    try {
      if (typeof window !== 'undefined') {
        const q = new URLSearchParams(window.location.search).get('themeId');
        if (q && !q.includes('[object') && q !== 'undefined' && q !== 'null') return q.trim();
        const saved =
          sessionStorage.getItem(`unityteck_visual_builder_theme_${activeStore.id}`) ||
          sessionStorage.getItem('unityteck_visual_builder_theme');
        if (saved && !saved.includes('[object') && saved !== 'undefined' && saved !== 'null') {
          return saved.trim();
        }
      }
    } catch {
      /* ignore */
    }
    return currentThemeId;
  });

  const [builderInitialPage, setBuilderInitialPage] = useState<string | undefined>(() => {
    try {
      if (typeof window === 'undefined') return undefined;
      return (
        new URLSearchParams(window.location.search).get('builderPage') ||
        sessionStorage.getItem('unityteck_visual_builder_page') ||
        undefined
      );
    } catch {
      return undefined;
    }
  });

  useEffect(() => {
    // Souq Phase 1: do not eager-download Flora/Coffee builder stacks on Themes tab mount
    if (isSouqCommonTenant(activeStore)) return;
    // Defer the 400KB+ builder chunk until the page is idle so the Themes page paints instantly.
    const w = window as any;
    const run = () => { preloadVisualThemeBuilder().catch(() => {}); };
    const handle = w.requestIdleCallback ? w.requestIdleCallback(run, { timeout: 4000 }) : setTimeout(run, 2500);
    return () => {
      if (w.requestIdleCallback && w.cancelIdleCallback) w.cancelIdleCallback(handle);
      else clearTimeout(handle);
    };
  }, [activeStore.id]);

  useEffect(() => {
    setBuilderThemeId(currentThemeId);
  }, [currentThemeId, activeStore.id]);

  const openVisualBuilder = (targetThemeId?: string, builderPage?: string) => {
    if (hideDashboardThemeBuilder) return;
    const resolvedPage = builderPage || 'home';
    preloadVisualThemeBuilder();
    const cleanTarget =
      typeof targetThemeId === 'string' &&
      targetThemeId.trim() &&
      !targetThemeId.includes('[object') &&
      targetThemeId !== 'undefined' &&
      targetThemeId !== 'null'
        ? targetThemeId.trim()
        : undefined;

    const tid = cleanTarget || currentThemeId;
    setBuilderInitialPage(resolvedPage);
    if (onCustomizeTheme) {
      onCustomizeTheme(tid, resolvedPage);
      return;
    }

    if (tid) setBuilderThemeId(tid);
    setIsVisualBuilderOpen(true);
    try {
      sessionStorage.setItem('unityteck_visual_builder_open', '1');
      if (tid) {
        sessionStorage.setItem(`unityteck_visual_builder_theme_${activeStore.id}`, tid);
        sessionStorage.setItem('unityteck_visual_builder_theme', tid);
      }
      sessionStorage.setItem('unityteck_visual_builder_page', resolvedPage);
      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        url.searchParams.set('builder', '1');
        if (tid) url.searchParams.set('themeId', tid);
        url.searchParams.set('builderPage', resolvedPage);
        window.history.replaceState({}, '', url.toString());
      }
    } catch {
      /* ignore */
    }
  };

  const closeVisualBuilder = useCallback(() => {
    setIsVisualBuilderOpen(false);
    try {
      sessionStorage.removeItem('unityteck_visual_builder_open');
      sessionStorage.removeItem('unityteck_visual_builder_theme');
      sessionStorage.removeItem('unityteck_visual_builder_page');
      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        url.searchParams.delete('builder');
        url.searchParams.delete('themeId');
        url.searchParams.delete('builderPage');
        window.history.replaceState({}, '', url.toString());
      }
    } catch {
      /* ignore */
    }
  }, [activeStore.id]);

  const { requestClose: requestCloseVisualBuilder } = useAdminInnerLayer(
    isVisualBuilderOpen && !onCustomizeTheme,
    closeVisualBuilder,
  );

  useEffect(() => {
    const openFromSidebar = (e: Event) => {
      const detail = (e as CustomEvent<{ page?: string }>).detail;
      openVisualBuilder(undefined, detail?.page);
    };
    window.addEventListener('unityteck-open-visual-builder', openFromSidebar as EventListener);
    try {
      const intentRaw = sessionStorage.getItem('unityteck-theme-intent');
      if (intentRaw) {
        sessionStorage.removeItem('unityteck-theme-intent');
        if (intentRaw === 'theme-settings') {
          onOpenThemeCustomizer?.('01_store_identity');
        } else if (intentRaw !== 'installed') {
          try {
            const parsed = JSON.parse(intentRaw) as { type?: string; page?: string };
            if (parsed?.type === 'builder') {
              openFromSidebar(
                new CustomEvent('unityteck-open-visual-builder', {
                  detail: { page: parsed.page },
                }),
              );
            }
          } catch {
            /* ignore bad intent */
          }
        }
      }
    } catch {
      /* storage may be unavailable */
    }
    return () => {
      window.removeEventListener('unityteck-open-visual-builder', openFromSidebar as EventListener);
    };
  }, [currentThemeId, onCustomizeTheme, onOpenThemeCustomizer, activeStore.id]);

  const installedThemesGrid = (
    <ThemeStoreGrid
      themes={installedThemes}
      store={activeStore}
      activeThemeId={currentThemeId}
      mode="installed"
      onInstall={async (themeId, style) => {
        const res = await applyInstantThemeInstall({
          storeId: activeStore.id,
          themeId,
          homepageStyle: style,
          setStoreTheme,
          setStoreHomepageStyle,
          onOpenStorefront,
        });
        if (!res.ok) throw new Error(res.error || 'switch_failed');
      }}
      onCopyTheme={(theme) => {
        return duplicateStoreTheme(activeStore.id, theme.id);
      }}
      onEditTheme={(theme) => {
        // Route by THEME BEING EDITED — not by Active. Selia Studio ≠ Coffee Customize.
        markThemeEditTarget(activeStore.id, theme.id);
        const surface = resolveThemeEditSurface(theme.id, theme.parentThemeId);

        if (surface === 'selia-studio') {
          openSeliaCustomizePreview({ storeSlug, themeId: theme.id });
          toast(
            isAr
              ? 'تم فتح تخصيص سيليا — الواجهة العامة تبقى على النشط حتى التفعيل'
              : 'Selia Customize opened — public storefront stays on Active until you Activate',
            'success',
          );
          return;
        }

        // Coffee / Flora / other → dashboard Customize for THIS theme id (not Active).
        if (onCustomizeTheme) {
          onCustomizeTheme(theme.id);
          toast(
            isAr
              ? 'تم فتح التعديل — لن يظهر للمتجر حتى تفعّله'
              : 'Edit opened — storefront stays unchanged until Active',
            'success',
          );
          return;
        }
        if (onOpenThemeCustomizer) {
          onOpenThemeCustomizer('01_store_identity');
        }
        openVisualBuilder(theme.id);
        toast(
          isAr
            ? 'تم فتح المنشئ لهذه النسخة — فعّلها لإظهارها للمتجر'
            : 'Builder opened for this copy — Activate to show on storefront',
          'success',
        );
      }}
      onDeleteTheme={(theme) => {
        deleteStoreTheme(activeStore.id, theme.id);
      }}
    />
  );

  if (activeStore.id === 'store-souq-default' || activeStore.slug === 'souq-default') {
    return (
      <div
        className="u-page p-4 sm:p-6 space-y-6 max-w-[1600px] mx-auto w-full min-w-0"
        style={{ color: 'var(--text)', fontFamily: 'var(--font-ui)' }}
      >
        {installedThemesGrid}
        {hideDashboardThemeBuilder ? (
          <div
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl border"
            style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <p className="text-xs font-medium min-w-0" style={{ color: 'var(--muted)' }}>
              {isAr
                ? 'تخصيص سيليا من المتجر المباشر بعد تسجيل دخول التاجر — زر التخصيص داخل الثيم.'
                : 'Selia Customize opens on the live storefront after merchant login — StudioBar inside the theme.'}
            </p>
            <a
              href={liveStoreHref}
              target="_blank"
              rel="noopener noreferrer"
              className="unity-btn-primary shrink-0 justify-center px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-2 no-underline cursor-pointer"
              onClick={(e) => {
                if (onOpenStorefront && isLocalHost) {
                  e.preventDefault();
                  onOpenStorefront();
                }
              }}
            >
              <Sparkles className="w-4 h-4" />
              {isAr ? 'تخصيص الثيم' : 'Customize Theme'}
            </a>
          </div>
        ) : null}
        <SouqGlobalColorFontsPanel
          storefrontHref={liveStoreHref}
          onOpenStorefront={isLocalHost ? onOpenStorefront : undefined}
          onOpenPageBuilder={
            hideDashboardThemeBuilder
              ? undefined
              : () => openVisualBuilder(currentThemeId, 'home')
          }
        />

        {!hideDashboardThemeBuilder && !onCustomizeTheme && isVisualBuilderOpen && (
          <React.Suspense fallback={<ThemeBuilderLoadingShell />}>
            <VisualThemeBuilder
              isOpen={isVisualBuilderOpen}
              themeId={builderThemeId || currentThemeId}
              initialPage={builderInitialPage as any}
              onClose={requestCloseVisualBuilder}
              onPublishSuccess={() => {
                toast(
                  isAr
                    ? 'تم نشر تعديلات الشريط العلوي على المتجر'
                    : 'Top Bar changes published to the storefront',
                  'success',
                );
              }}
            />
          </React.Suspense>
        )}
      </div>
    );
  }

  return (
    <div
      className="u-page p-4 sm:p-6 space-y-6 max-w-[1600px] mx-auto w-full min-w-0"
      style={{ color: 'var(--text)', fontFamily: 'var(--font-ui)' }}
    >
      <div
        className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-5 rounded-2xl border"
        style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="min-w-0" data-page-title-block>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-black tracking-tight" style={{ color: 'var(--text)' }}>
              {isAr ? 'الثيمات والتصميم' : 'Themes & Design'}
            </h1>
            <span
              className="px-2.5 py-0.5 rounded-full text-[11px] font-bold border inline-flex items-center gap-1"
              style={{
                background: fullAccess
                  ? 'color-mix(in srgb, var(--tone-violet) 14%, var(--surface))'
                  : 'color-mix(in srgb, var(--accent) 14%, var(--surface))',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
            >
              {fullAccess ? (
                <>
                  <Sparkles className="w-3 h-3" style={{ color: 'var(--tone-violet)' }} />
                  {isAr ? 'باقة كاملة' : 'Pro Enabled'}
                </>
              ) : (
                <>
                  <Lock className="w-3 h-3" style={{ color: 'var(--accent)' }} />
                  {isAr
                    ? planInfo.code === 'free'
                      ? 'الخطة المجانية'
                      : planInfo.code === 'paid'
                        ? 'الخطة المدفوعة'
                        : `خطة ${planInfo.name}`
                    : `${planInfo.name} Plan`}
                </>
              )}
            </span>
          </div>
          <p className="text-xs mt-1" style={{ color: 'var(--muted)' }}>
            {hideDashboardThemeBuilder
              ? isAr
                ? 'التخصيص من المتجر المباشر بعد تسجيل دخول التاجر — زر التخصيص داخل الثيم فقط'
                : 'Customize from the live store after merchant login — theme Customize button only'
              : isAr
                ? 'تخصيص الثيم أو محرر الصفحات — ثم معاينة المتجر المباشر'
                : 'Customize theme or edit pages — then preview the live store'}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:gap-2.5 w-full lg:w-auto shrink-0">
          {/* Selia / default: Customize lives on live storefront StudioBar — CTA always visible for ALL merchants */}
          {hideDashboardThemeBuilder ? (
            <a
              href={liveStoreHref}
              target="_blank"
              rel="noopener noreferrer"
              className="unity-btn-primary w-full sm:w-auto justify-center px-5 py-3.5 sm:py-2.5 rounded-xl text-sm sm:text-xs font-bold flex items-center gap-2.5 sm:gap-2 transition-all hover:opacity-95 cursor-pointer min-h-[48px] sm:min-h-0 no-underline"
              title={
                isAr
                  ? 'فتح تخصيص الثيم على المتجر المباشر (بعد تسجيل دخول التاجر)'
                  : 'Open Theme Customize on live storefront (merchant login)'
              }
              onClick={(e) => {
                if (onOpenStorefront && (isLocalHost || isCarStore || isCoffeeStore || isSouqStore)) {
                  e.preventDefault();
                  onOpenStorefront();
                }
              }}
            >
              <Sparkles className="w-5 h-5 sm:w-4 sm:h-4 shrink-0" />
              <span>{isAr ? 'تخصيص الثيم' : 'Customize Theme'}</span>
            </a>
          ) : null}

          {!hideDashboardThemeBuilder && onOpenThemeCustomizer && (
            <button
              type="button"
              onClick={() => onOpenThemeCustomizer('01_store_identity')}
              className="unity-btn-primary w-full sm:w-auto justify-center px-5 py-3.5 sm:py-2.5 rounded-xl text-sm sm:text-xs font-bold flex items-center gap-2.5 sm:gap-2 transition-all hover:opacity-95 cursor-pointer min-h-[48px] sm:min-h-0"
              title={isAr ? 'فتح مخصص الثيم' : 'Open Theme Customizer'}
            >
              <Sparkles className="w-5 h-5 sm:w-4 sm:h-4 shrink-0" />
              <span>{isAr ? 'تخصيص الثيم' : 'Customize Theme'}</span>
            </button>
          )}

          {!hideDashboardThemeBuilder && (
            <button
              type="button"
              onClick={() => openVisualBuilder()}
              className="w-full sm:w-auto justify-center px-5 py-3.5 sm:py-2.5 rounded-xl text-sm sm:text-xs font-bold text-white flex items-center gap-2.5 sm:gap-2 transition-all hover:opacity-95 cursor-pointer min-h-[48px] sm:min-h-0"
              style={{ background: 'var(--portal-cta)' }}
              title={isAr ? 'فتح محرر الصفحات البصري' : 'Open Visual Page Builder'}
            >
              <LayoutTemplate className="w-5 h-5 sm:w-4 sm:h-4 shrink-0" />
              <span>{isAr ? 'محرر الصفحات' : 'Page Builder'}</span>
            </button>
          )}

          <a
            href={liveStoreHref}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full sm:w-auto justify-center px-5 py-3.5 sm:py-2.5 rounded-xl text-sm sm:text-xs font-bold border flex items-center gap-2 sm:gap-1.5 transition-all cursor-pointer hover:opacity-95 min-h-[48px] sm:min-h-0"
            style={{
              background: 'var(--hover-bg)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
            title={isAr ? 'زيارة المتجر المباشر' : 'Visit live storefront'}
            onClick={(e) => {
              // Prefer new-tab preview so /admin Themes never unmounts into storefront.
              if (onOpenStorefront && (isLocalHost || isCarStore || isCoffeeStore)) {
                e.preventDefault();
                onOpenStorefront();
              }
            }}
          >
            <Globe className="w-5 h-5 sm:w-4 sm:h-4 shrink-0" style={{ color: 'var(--accent)' }} />
            <span>{liveStoreLabel}</span>
            <ExternalLink className="w-4 h-4 sm:w-3.5 sm:h-3.5 opacity-70 shrink-0" />
          </a>
        </div>
      </div>

      {installedThemesGrid}

      {/* Coffee: header CTAs only — hub KPIs / editable-sections list removed from this page. */}
      <ThemeSettingsMaster
        onOpenStorefront={onOpenStorefront}
        onOpenThemeCustomizer={hideDashboardThemeBuilder ? undefined : onOpenThemeCustomizer}
        onOpenPageBuilder={hideDashboardThemeBuilder ? undefined : () => openVisualBuilder()}
      />

      {!hideDashboardThemeBuilder && !onCustomizeTheme && isVisualBuilderOpen && (
        <React.Suspense fallback={<ThemeBuilderLoadingShell />}>
          <VisualThemeBuilder
            isOpen={isVisualBuilderOpen}
            themeId={builderThemeId}
            initialPage={builderInitialPage as any}
            onClose={requestCloseVisualBuilder}
            onPublishSuccess={() => {
              toast(
                isAr ? 'تم نشر التعديلات بنجاح على المتجر المباشر!' : 'Changes published successfully to live store!',
                'success',
              );
            }}
          />
        </React.Suspense>
      )}
    </div>
  );
};
