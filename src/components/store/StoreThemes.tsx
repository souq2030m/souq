import React, { useMemo } from 'react';
import { useTenant } from '../../context/TenantContext';
import { usePrefs } from '../../i18n/PrefsContext';
import { ExternalLink, Globe, Lock, Sparkles } from 'lucide-react';
import { planHasFullThemes, planInfoForStore } from '../../auth/plans';
import { getDefaultStoreTheme } from '../../auth/defaultTheme';
import { useToast } from '../common/ToastProvider';
import { buildStorefrontHomeUrl } from '../../utils/storefrontLinks';
import { ThemeStoreGrid } from '../common/ThemeStoreGrid';
import {
  COFFEE_OFFICIAL_THEME_ID,
  coffeeOfficialThemeCard,
  dedupeThemesById,
  filterWorkingMarketplaceThemes,
  isCoffeeStoreId,
  isCoffeeThemeId,
  isInstalledForStore,
  isSeliaThemeId,
  platformFreeDefaultThemeCards,
  sortThemesForStoreMarket,
} from '../../auth/themeMarketplace';
import { isThemeCopy } from '../../auth/themeCopyRules';
import { applyInstantThemeInstall } from '../../themes/applyInstantThemeInstall';
import { canEditTheme, openSeliaCustomizePreview } from '../../themes/openThemeEditSurface';
import type { ThemeItem } from '../../types';

export const StoreThemes = ({ onOpenStorefront }: { onOpenStorefront?: () => void }) => {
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
    (!isCarStore && !isCoffeeStore && activeStore.id !== 'store-1');

  const canCustomize = isSeliaThemeId(currentThemeId);

  const storeSlug = isCarStore
    ? 'car'
    : isCoffeeStore
      ? 'coffee'
      : activeStore.id === 'store-1'
        ? 'hadaya'
        : activeStore.slug || activeStore.id;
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
    : activeStore.custom_domain
        ? `https://${activeStore.custom_domain}/`
        : activeStore.demo_domain
          ? `https://${activeStore.demo_domain}/`
          : activeStore.domain
            ? `https://${activeStore.domain}/`
            : localStorefrontUrl;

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
        if (!canEditTheme(theme.id, theme.parentThemeId)) return;
        openSeliaCustomizePreview({ storeSlug, themeId: theme.id });
        toast(
          isAr
            ? 'تم فتح تخصيص سيليا — الواجهة العامة تبقى على النشط حتى التفعيل'
            : 'Selia Customize opened — public storefront stays on Active until you Activate',
          'success',
        );
      }}
      onDeleteTheme={(theme) => {
        deleteStoreTheme(activeStore.id, theme.id);
      }}
    />
  );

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
            {canCustomize
              ? isAr
                ? 'التخصيص من المتجر المباشر بعد تسجيل دخول التاجر — زر التخصيص داخل الثيم فقط'
                : 'Customize from the live store after merchant login — theme Customize button only'
              : isAr
                ? 'التخصيص متاح لثيم سيليا فقط'
                : 'Customization is available for the Selia theme only'}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:gap-2.5 w-full lg:w-auto shrink-0">
          {/* Selia / default: Customize lives on live storefront StudioBar — CTA always visible for ALL merchants */}
          {canCustomize ? (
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
    </div>
  );
};
