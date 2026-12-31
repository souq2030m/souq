import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTenant } from '../../context/TenantContext';
import { getDefaultStoreTheme } from '../../auth/defaultTheme';
import { adminSlugFromStoreId } from '../../auth/storeTenantSlug';
import { canEditTheme, openSeliaCustomizePreview } from '../../themes/openThemeEditSurface';
import { usePrefs } from '../../i18n/PrefsContext';
import { labelForNav, STORE_NAV_KEYS } from '../../i18n/nav';
import { usePermissions } from '../../hooks/usePermissions';
import { planAllowsStoreTab } from '../../auth/plans';
import {
  isStoreCommChannelSoonTab,
  isCoffeeAiToolsPageHidden,
  isStoreTabComingSoon,
} from '../../config/storeTabVisibility';
import { resolveSubscription } from '../../auth/subscriptions';
import { getStoreDisplayName } from '../../utils/storeLocalization';
import { CORE_STORE_CONTROL_IDS, isStoreControlEnabled } from '../../services/storeControlService';
import {
  LayoutDashboard,
  ShoppingCart,
  CreditCard,
  Package,
  Boxes,
  Users,
  Megaphone,
  Truck,
  Settings,
  ArrowLeft,
  Palette,
  ShoppingBag,
  Store,
  Bot,
  ChevronRight,
  ChevronDown,
  PanelLeftClose,
  PanelLeftOpen,
  FileText,
  Files,
  BookOpen,
  Sparkles,
  Headphones,
  Paintbrush,
  Share2,
  Smartphone,
  X,
  Mail,
  Menu,
  MessageCircle,
} from 'lucide-react';
import { SouqEMakkahLogo, SouqEMakkahMark } from '../common/SouqEMakkahLogo';
import { bindStoreChrome, currentChromeRevision, loadStoreChrome, readChromeCache, setStoreAppearanceCustomizeAllowed, startStoreChromeLiveSync } from '../../i18n/storeChrome';
import { resolveStoreLogoSrc, withLogoCacheBust } from '../../utils/storeLogo';
import { readStoreIdentity } from '../../themes/settings/storeIdentity';
import { WhatsAppBrandIcon } from '../common/BrandIcons';
import { fetchHelpChatSettings } from '../../api/tenantApi';
import { openSouqSupportWhatsApp } from '../../utils/souqSupportWhatsApp';
import { useToast } from '../common/ToastProvider';

/** BAQI A4: sidebar logo from store row → identity (never placeholder tokens). */
function resolveSidebarStoreLogo(
  store: { id: string; name: string; logo?: string; phone?: string; whatsapp?: string } | null | undefined,
): string {
  if (!store?.id) return '';
  const fromStore = resolveStoreLogoSrc(store.logo);
  if (fromStore) return fromStore;
  try {
    const identity = readStoreIdentity(store.id, store);
    return resolveStoreLogoSrc(identity.logoUrl);
  } catch {
    return '';
  }
}

interface StoreSidebarProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
  mobileOpen?: boolean;
  onMobileOpen?: () => void;
  onMobileClose?: () => void;
}

/** iOS Settings–style tint per nav id (glyph tile, not brand CTA). */
const STORE_IOS_ICON_TINT: Record<string, string> = {
  dashboard: '#007AFF',
  pages: '#5856D6',
  products: '#FF9500',
  inventory: '#30D158',
  orders: '#FF2D55',
  customers: '#34C759',
  'customer-engagement': '#14B8A6',
  payments: '#AF52DE',
  shipping: '#5AC8FA',
  marketing: '#FF9F0A',
  whatsapp: '#007AFF',
  social: '#007AFF',
  reports: '#5856D6',
  canva: '#FF375F',
  'growth-advisor': '#10B981',
  'ai-media': '#BF5AF2',
  themes: '#FF2D55',
  appstore: '#0A84FF',
  'mobile-app': '#64D2FF',
  settings: '#8E8E93',
};

/**
 * S2 — Store Sidebar: same Holst density as Master (docs/21 paired).
 * Store brand label · canTab + plan · Saudi footer (S1b).
 * Desktop: collapse rail · Mobile: off-canvas drawer.
 */
export const StoreSidebar: React.FC<StoreSidebarProps> = ({
  currentTab,
  onSelectTab,
  mobileOpen = false,
  onMobileOpen,
  onMobileClose,
}) => {
  const { activeStore, switchToMaster, canAccessMaster, storeActiveTheme } = useTenant();
  const { t, locale } = usePrefs();
  const { toast } = useToast();
  const isAr = locale === 'ar';
  /** Locale-locked nav title — never mix EN into AR chrome (or vice versa). */
  const navTitle = (id: string) => labelForNav(locale, STORE_NAV_KEYS, id);
  const [logoEpoch, setLogoEpoch] = useState(0);
  const [liveLogo, setLiveLogo] = useState(() => resolveSidebarStoreLogo(activeStore));
  const sidebarLogoSrc = withLogoCacheBust(
    liveLogo || resolveSidebarStoreLogo(activeStore),
    logoEpoch || undefined,
  );
  const storeLogoAlt = getStoreDisplayName(activeStore, isAr ? 'ar' : 'en') || (isAr ? 'شعار المتجر' : 'Store logo');
  const { canTab } = usePermissions();
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    setLiveLogo(resolveSidebarStoreLogo(activeStore));
    // Lazy theme hydrate (header/alt logo) — keep themeSettingsStore out of main chunk
    let cancelled = false;
    const storeId = activeStore?.id;
    if (!storeId) return;
    void import('../../themes/settings/themeSettingsStore')
      .then(({ readAllThemeSettings }) => {
        if (cancelled || !activeStore) return;
        const theme = readAllThemeSettings(storeId, activeStore);
        const fromHeader = resolveStoreLogoSrc(
          (theme.customHeader?.logo as { imageUrl?: string } | undefined)?.imageUrl,
        );
        const fromAlt = resolveStoreLogoSrc(theme.general?.alternativeLogoUrl);
        const fromThemeIdentity = resolveStoreLogoSrc(theme.identity?.logoUrl);
        const next = fromHeader || fromAlt || fromThemeIdentity || resolveSidebarStoreLogo(activeStore);
        if (next) setLiveLogo(next);
      })
      .catch(() => {
        /* ignore */
      });
    return () => {
      cancelled = true;
    };
  }, [activeStore?.id, activeStore?.logo]);

  useEffect(() => {
    const refreshLogo = (detailLogo?: string) => {
      const fromEvent = resolveStoreLogoSrc(detailLogo);
      const next = fromEvent || resolveSidebarStoreLogo(activeStore);
      if (!next) {
        setLiveLogo('');
        return;
      }
      setLiveLogo(next);
      setLogoEpoch(Date.now());
    };
    const onStoreIdentity = (event: Event) => {
      const detail = (event as CustomEvent<{ storeId?: string; logo?: string }>).detail;
      if (!detail?.storeId || detail.storeId !== activeStore?.id) return;
      refreshLogo(detail.logo);
    };
    const onThemeSettings = (event: Event) => {
      const detail = (event as CustomEvent<{ storeId?: string }>).detail;
      if (detail?.storeId && detail.storeId !== activeStore?.id) return;
      refreshLogo();
      void import('../../themes/settings/themeSettingsStore')
        .then(({ readAllThemeSettings }) => {
          if (!activeStore?.id) return;
          const theme = readAllThemeSettings(activeStore.id, activeStore);
          const next =
            resolveStoreLogoSrc(
              (theme.customHeader?.logo as { imageUrl?: string } | undefined)?.imageUrl,
            ) ||
            resolveStoreLogoSrc(theme.general?.alternativeLogoUrl) ||
            resolveStoreLogoSrc(theme.identity?.logoUrl) ||
            resolveSidebarStoreLogo(activeStore);
          if (next) {
            setLiveLogo(next);
            setLogoEpoch(Date.now());
          }
        })
        .catch(() => {
          /* ignore */
        });
    };
    window.addEventListener('unityteck-store-updated', onStoreIdentity as EventListener);
    window.addEventListener('unityteck-theme-settings', onThemeSettings as EventListener);
    return () => {
      window.removeEventListener('unityteck-store-updated', onStoreIdentity as EventListener);
      window.removeEventListener('unityteck-theme-settings', onThemeSettings as EventListener);
    };
  }, [activeStore?.id, activeStore]);

  const selectTab = (tab: string) => {
    onSelectTab(tab);
    onMobileClose?.();
  };

  useEffect(() => {
    if (mobileOpen) setCollapsed(false);
  }, [mobileOpen]);

  const [drawerShown, setDrawerShown] = useState(false);
  const [drawerSlide, setDrawerSlide] = useState(false);
  const [drawerSettled, setDrawerSettled] = useState(false);

  useEffect(() => {
    const reduce =
      typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (mobileOpen) {
      setDrawerShown(true);
      setDrawerSettled(false);
      if (reduce) {
        setDrawerSlide(true);
        setDrawerSettled(true);
        return;
      }
      let inner = 0;
      const outer = window.requestAnimationFrame(() => {
        inner = window.requestAnimationFrame(() => setDrawerSlide(true));
      });
      const settle = window.setTimeout(() => setDrawerSettled(true), 320);
      return () => {
        window.cancelAnimationFrame(outer);
        window.cancelAnimationFrame(inner);
        window.clearTimeout(settle);
      };
    }
    setDrawerSettled(false);
    if (reduce) {
      setDrawerSlide(false);
      setDrawerShown(false);
      return;
    }
    // One frame at translate 0 so close animates from none (settled) off-canvas.
    let closeFrame = 0;
    const settleFrame = window.requestAnimationFrame(() => {
      closeFrame = window.requestAnimationFrame(() => setDrawerSlide(false));
    });
    const hide = window.setTimeout(() => setDrawerShown(false), 320);
    return () => {
      window.cancelAnimationFrame(settleFrame);
      window.cancelAnimationFrame(closeFrame);
      window.clearTimeout(hide);
    };
  }, [mobileOpen]);

  useEffect(() => {
    let stop = false;
    const storeId = activeStore.id;
    setStoreAppearanceCustomizeAllowed(storeId, Boolean(activeStore.appearanceCustomize));
    const cached = readChromeCache(storeId);
    bindStoreChrome(storeId, cached);
    const seen = currentChromeRevision();
    // Defer network chrome so sidebar labels paint first (speed).
    // Do not clearStoreChrome on cleanup — that wiped live wallpaper on Strict Mode remount.
    const timer = window.setTimeout(() => {
      void loadStoreChrome(storeId).then((next) => {
        // Only apply if user has not painted a newer chrome since this load started
        if (stop) return;
        if (currentChromeRevision() !== seen) return;
        bindStoreChrome(storeId, next);
      });
    }, 0);
    const stopLive = startStoreChromeLiveSync(storeId);
    return () => {
      stop = true;
      window.clearTimeout(timer);
      stopLive();
    };
  }, [activeStore.id, activeStore.appearanceCustomize]);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [controlsEpoch, setControlsEpoch] = useState(0);

  // Close Need Help popover when merchant switches tabs (Growth Advisor, etc.).
  useEffect(() => {
    setIsHelpOpen(false);
  }, [currentTab]);

  useEffect(() => {
    const handleControlsChanged = () => setControlsEpoch((v) => v + 1);
    window.addEventListener('unityteck-store-controls-changed', handleControlsChanged);
    return () => {
      window.removeEventListener('unityteck-store-controls-changed', handleControlsChanged);
    };
  }, []);

  /** Deep-link into Store Settings (Appearance / Payments only — Search/Plans removed). */
  const openSettingsView = (view: 'appearance' | 'payments') => {
    try {
      sessionStorage.setItem('unityteck-settings-view', view);
    } catch {
      /* storage may be unavailable */
    }
    selectTab('settings');
    window.setTimeout(() => {
      window.dispatchEvent(new CustomEvent('unityteck-settings-view', { detail: view }));
    }, 60);
  };

  /** Deep-link into StoreShipping internal sub-tabs */
  const openShippingView = (view: 'shipments' | 'labels' | 'zones' | 'returns' | 'carriers' | 'methods' | 'drivers') => {
    try {
      sessionStorage.setItem('unityteck-shipping-view', view);
    } catch {
      /* storage may be unavailable */
    }
    selectTab('shipping');
    window.setTimeout(() => {
      window.dispatchEvent(new CustomEvent('unityteck-shipping-view', { detail: view }));
    }, 60);
  };

  /** Sidebar «الشحن والمدن» lands on the shipping hub cards, not a sub-page. */
  const openShippingHub = () => {
    try {
      sessionStorage.removeItem('unityteck-shipping-view');
    } catch {
      /* storage may be unavailable */
    }
    selectTab('shipping');
    window.setTimeout(() => {
      window.dispatchEvent(new CustomEvent('unityteck-shipping-view', { detail: 'hub' }));
    }, 60);
  };

  /** Deep-link into StorePayments internal sub-tabs */
  const openPaymentsView = (view: 'transactions' | 'gateways' | 'bank_accounts' | 'fees') => {
    try {
      sessionStorage.setItem('unityteck-payments-view', view);
    } catch {
      /* storage may be unavailable */
    }
    selectTab('payments');
    window.setTimeout(() => {
      window.dispatchEvent(new CustomEvent('unityteck-payments-view', { detail: view }));
    }, 60);
  };

  const openInventoryView = (
    view: 'dashboard' | 'all' | 'warehouses' | 'movements' | 'transfers' | 'adjustments' | 'settings',
  ) => {
    try {
      sessionStorage.setItem('unityteck-inventory-view', view);
    } catch {
      /* storage may be unavailable */
    }
    selectTab('inventory');
    window.setTimeout(() => {
      window.dispatchEvent(new CustomEvent('unityteck-inventory-view', { detail: view }));
    }, 60);
  };

  const isProductsFamily = ['products', 'categories', 'brands', 'media', 'ai-product-import'].includes(currentTab);
  const isInventoryFamily = currentTab === 'inventory';
  const isOrdersFamily = ['orders', 'invoices', 'appointments'].includes(currentTab);
  const isEngagementFamily = ['customer-engagement', 'customer-questions', 'customer-reviews'].includes(currentTab);
  const isPaymentsFamily = currentTab === 'payments';
  const isCanvaFamily =
    currentTab === 'canva' ||
    currentTab === 'canva-studio' ||
    currentTab === 'canva-banner' ||
    currentTab === 'canva-logo' ||
    currentTab === 'canva-product-card' ||
    currentTab === 'design-image-gen' ||
    currentTab === 'design-video-gen';
  /** Themes hub + Theme Store stay under one sidebar family. App Market is top-level. */
  const isThemesFamily = currentTab === 'themes' || currentTab === 'theme-store';

  const themeSub = currentTab === 'theme-store' ? 'store' : 'installed';
  const activeThemeId = storeActiveTheme[activeStore?.id] || getDefaultStoreTheme(activeStore?.id);

  const openThemesInstalled = () => selectTab('themes');

  const openThemeSettings = () =>
    openSeliaCustomizePreview({
      storeSlug: adminSlugFromStoreId(activeStore?.id) || activeStore?.slug || '',
      themeId: activeThemeId,
    });

  const openThemeStore = () => selectTab('theme-store');
  const isMarketingFamily = [
    'marketing',
    'coupons',
    'abandoned-carts',
    'promotions',
    'cart-offers',
    'bank-offers',
    'cashback',
    'gifting',
    'loyalty',
    'repurchase-reminders',
    'campaigns',
    'affiliate',
    'direct-orders',
    'seo',
    'blog',
    'commerce-tools',
  ].includes(currentTab);

  const isCommToolsFamily =
    currentTab === 'whatsapp' ||
    currentTab === 'sms' ||
    currentTab === 'email' ||
    currentTab === 'email-center' ||
    currentTab === 'live-chat' ||
    isStoreCommChannelSoonTab(currentTab);

  const isPagesFamily = currentTab === 'pages' || currentTab === 'kyc';

  const canShowStoreTab = (tabId: string) => {
    if (CORE_STORE_CONTROL_IDS.has(tabId)) return true;
    if (!canTab(tabId, 'store')) return false;
    if (!planAllowsStoreTab(activeStore, tabId)) return false;
    return isStoreControlEnabled(activeStore?.id, tabId) || isStoreTabComingSoon(tabId);
  };

  const [openSubmenus, setOpenSubmenus] = useState<Record<string, boolean>>({
    products: true,
    inventory: isInventoryFamily,
    orders: isOrdersFamily,
    'customer-engagement': isEngagementFamily,
    payments: isPaymentsFamily,
    themes: isThemesFamily,
    canva: isCanvaFamily,
    marketing: isMarketingFamily,
    shipping: currentTab === 'shipping',
    settings:
      currentTab === 'settings' ||
      currentTab === 'hosting' ||
      currentTab === 'marketplace' ||
      currentTab === 'employees' ||
      currentTab === 'roles-permissions',
    pages: currentTab === 'pages' || currentTab === 'kyc',
  });

  useEffect(() => {
    if (isProductsFamily) {
      setOpenSubmenus((prev) => ({ ...prev, products: true }));
    }
    if (isInventoryFamily) {
      setOpenSubmenus((prev) => ({ ...prev, inventory: true }));
    }
    if (isOrdersFamily) {
      setOpenSubmenus((prev) => ({ ...prev, orders: true }));
    }
    if (isEngagementFamily) {
      setOpenSubmenus((prev) => ({ ...prev, 'customer-engagement': true }));
    }
    if (isPaymentsFamily) {
      setOpenSubmenus((prev) => ({ ...prev, payments: true }));
    }
    if (isThemesFamily) {
      setOpenSubmenus((prev) => ({ ...prev, themes: true }));
    }
    if (isCanvaFamily) {
      setOpenSubmenus((prev) => ({ ...prev, canva: true }));
    }
    if (isMarketingFamily) {
      setOpenSubmenus((prev) => ({ ...prev, marketing: true }));
    }
    if (currentTab === 'shipping') {
      setOpenSubmenus((prev) => ({ ...prev, shipping: true }));
    }
    if (
      currentTab === 'settings' ||
      currentTab === 'hosting' ||
      currentTab === 'marketplace' ||
      currentTab === 'employees' ||
      currentTab === 'roles-permissions'
    ) {
      setOpenSubmenus((prev) => ({ ...prev, settings: true }));
    }
    if (currentTab === 'pages' || currentTab === 'kyc') {
      setOpenSubmenus((prev) => ({ ...prev, pages: true }));
    }
  }, [
    isProductsFamily,
    isInventoryFamily,
    isOrdersFamily,
    isEngagementFamily,
    isPaymentsFamily,
    isThemesFamily,
    isCanvaFamily,
    isMarketingFamily,
    isPagesFamily,
    currentTab,
  ]);

  const navItems = useMemo(() => {
    // AI Partner + Smart Automation folded into single AI Tools page (ai-media).
    // invoices → Orders submenu · seo/blog/commerce-tools → Marketing · hosting → Settings
    const all: Array<{ id: string; icon: React.ElementType; badge?: number }> = [
      { id: 'dashboard', icon: LayoutDashboard },
      { id: 'pages', icon: Files },
      { id: 'products', icon: Package },
      { id: 'inventory', icon: Boxes },
      { id: 'orders', icon: ShoppingCart },
      { id: 'payments', icon: CreditCard },
      { id: 'customers', icon: Users },
      { id: 'customer-engagement', icon: MessageCircle },
      { id: 'shipping', icon: Truck },
      { id: 'marketing', icon: Megaphone },
      { id: 'whatsapp', icon: Mail },
      { id: 'social', icon: Share2 },
      { id: 'reports', icon: FileText },
      { id: 'growth-advisor', icon: Bot },
      { id: 'canva', icon: Paintbrush },
      { id: 'ai-media', icon: Sparkles },
      { id: 'themes', icon: Palette },
      { id: 'appstore', icon: ShoppingBag },
      { id: 'mobile-app', icon: Smartphone },
      { id: 'settings', icon: Settings },
    ];
    // Coming-soon tabs stay visible as disabled fixed buttons (no click / no dropdown).
    // Core tabs (dashboard / settings) always stay in the sidebar —
    // never drop them for role ability, plan gate, or Master store-control toggles.
    return all.filter((item) => {
      if (item.id === 'ai-media' && isCoffeeAiToolsPageHidden(activeStore?.id)) return false;
      if (item.id === 'themes') {
        return canShowStoreTab('themes') || canShowStoreTab('theme-store');
      }
      return canShowStoreTab(item.id);
    });
  }, [canTab, activeStore, controlsEpoch]);

  const sub = resolveSubscription(activeStore.id);

  const isBlecoStore =
    activeStore?.id === 'store-bleco' ||
    activeStore?.slug?.includes('bleco') ||
    activeStore?.slug?.includes('alsaeedi') ||
    String(activeStore?.id || '').includes('bleco');

  return (
    <>
    {drawerShown ? (
      <button
        type="button"
        className="unity-mobile-nav-backdrop lg:hidden"
        data-closing={mobileOpen ? 'false' : 'true'}
        aria-label={isAr ? 'إغلاق القائمة' : 'Close menu'}
        onClick={onMobileClose}
      />
    ) : null}
    {typeof document !== 'undefined' && !drawerShown
      ? createPortal(
          <button
            type="button"
            className="unity-mobile-nav-fab lg:hidden"
            aria-label={isAr ? 'فتح القائمة' : 'Open menu'}
            aria-expanded={false}
            onClick={() => onMobileOpen?.()}
          >
            <Menu className="w-5 h-5" aria-hidden />
          </button>,
          document.body,
        )
      : null}
    <aside
      className="unity-aside flex flex-col shrink-0 select-none border-e transition-[width] duration-200 max-lg:pointer-events-auto"
      style={{
        width: collapsed ? '3.5rem' : '16.5rem',
        fontFamily: 'var(--font-ui)',
        overflow: 'hidden',
        ...(isBlecoStore
          ? ({
              '--sb-color': '#915f3c',
              '--sb-color-deep': '#7e5233',
              '--sb-thumb-hover': '#c48957',
            } as React.CSSProperties)
          : {}),
      }}
      data-chrome="store-sidebar"
      data-collapsed={collapsed ? 'true' : 'false'}
      data-mobile-drawer="true"
      data-mobile-open={drawerSlide ? 'true' : 'false'}
      data-mobile-shown={drawerShown ? 'true' : 'false'}
      data-mobile-settled={drawerSettled ? 'true' : 'false'}
      onTransitionEnd={(e) => {
        if (e.target !== e.currentTarget || e.propertyName !== 'transform') return;
        if (e.currentTarget.getAttribute('data-mobile-open') === 'true') {
          setDrawerSettled(true);
          return;
        }
        const rect = e.currentTarget.getBoundingClientRect();
        if (rect.right < 8 || rect.left > window.innerWidth - 8) setDrawerShown(false);
      }}
    >
      {/* Header: Souq Platform · store card · toggle — glass density via CSS tokens */}
      <div
        className="shrink-0"
        style={{ background: 'transparent' }}
      >
        <div
          className="relative px-3 pt-3 pb-2 flex items-center justify-center min-h-[3.5rem]"
          title={isAr ? 'سوق بوينت' : 'Souq Point'}
        >
          {collapsed ? (
            <SouqEMakkahMark isAr={isAr} />
          ) : (
            <SouqEMakkahLogo isAr={isAr} />
          )}
          <button
            type="button"
            onClick={() => {
              if (typeof window !== 'undefined' && window.matchMedia('(max-width: 1023.98px)').matches) {
                onMobileClose?.();
                return;
              }
              setCollapsed((v) => !v);
            }}
            className="unity-sidebar-toggle absolute end-3 top-1/2 -translate-y-1/2 shrink-0"
            aria-label={
              isAr
                ? (typeof window !== 'undefined' && window.matchMedia('(max-width: 1023.98px)').matches
                    ? 'إغلاق القائمة'
                    : collapsed
                      ? 'توسيع الشريط الجانبي'
                      : 'طي الشريط الجانبي')
                : (typeof window !== 'undefined' && window.matchMedia('(max-width: 1023.98px)').matches
                    ? 'Close menu'
                    : collapsed
                      ? 'Expand sidebar'
                      : 'Collapse sidebar')
            }
          >
            <X className="w-4 h-4 lg:hidden" aria-hidden />
            <span className="hidden lg:inline-flex">
              {collapsed ? (
                <PanelLeftOpen className="w-4 h-4 rtl:rotate-180" aria-hidden />
              ) : (
                <PanelLeftClose className="w-4 h-4 rtl:rotate-180" aria-hidden />
              )}
            </span>
          </button>
        </div>

        <div
          className={`mx-2.5 mb-3 px-2.5 py-2.5 flex items-center gap-2 store-glass-card ${collapsed ? 'justify-center mx-1.5 px-1.5' : ''}`}
        >
          <div
            className="w-10 h-10 flex items-center justify-center shrink-0 overflow-hidden rounded-full"
            style={{
              background: 'rgba(255,255,255,0.45)',
              border: '1px solid var(--glass-border)',
              boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.7), 0 2px 8px rgba(15,23,42,0.08)',
            }}
          >
            {sidebarLogoSrc ? (
              <img
                src={sidebarLogoSrc}
                alt={storeLogoAlt}
                className="w-full h-full object-cover rounded-full"
                onError={(e) => {
                  const el = e.currentTarget;
                  el.style.display = 'none';
                  const sibling = el.nextElementSibling as HTMLElement | null;
                  if (sibling) sibling.classList.remove('hidden');
                }}
              />
            ) : null}
            <Store className={`w-5 h-5 ${sidebarLogoSrc ? 'hidden' : ''}`} aria-hidden strokeWidth={2.1} />
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <h2
                className="font-extrabold text-[13px] tracking-tight leading-snug"
                style={{
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                  overflow: 'hidden',
                  wordBreak: 'break-word',
                  /* Dark sidebar chrome → full white (never page --text ink) */
                  color: 'var(--sidebar-text, #ffffff)',
                }}
                title={getStoreDisplayName(activeStore, isAr ? 'ar' : 'en')}
              >
                {getStoreDisplayName(activeStore, isAr ? 'ar' : 'en')}
              </h2>
              <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                <span
                  className="store-plan-chip text-[8px] px-1.5 py-0.5 rounded-md uppercase font-bold tracking-wide"
                  style={{
                    background: 'color-mix(in srgb, var(--accent) 14%, transparent)',
                    color: 'var(--sidebar-text, #ffffff)',
                  }}
                >
                  {activeStore.plan === 'premium'
                    ? isAr
                      ? 'مميزة'
                      : 'Premium'
                    : activeStore.plan === 'pro' || activeStore.plan === 'paid'
                      ? isAr
                        ? 'احترافية'
                        : 'Pro'
                      : activeStore.plan === 'custom'
                        ? isAr
                          ? 'مخصصة'
                          : 'Custom'
                        : isAr
                          ? 'مجانية'
                          : 'Free'}
                </span>
                <span
                  className={`store-status-chip text-[8px] px-1.5 py-0.5 rounded-md uppercase font-bold tracking-wide ${
                    sub.status === 'active' || sub.status === 'trial' ? 'is-active' : ''
                  }`}
                  style={{
                    background:
                      sub.status === 'active' || sub.status === 'trial'
                        ? 'color-mix(in srgb, #10b981 22%, transparent)'
                        : sub.status === 'grace'
                          ? 'color-mix(in srgb, #fbbf24 30%, transparent)'
                          : 'color-mix(in srgb, #f87171 30%, transparent)',
                    color:
                      sub.status === 'active' || sub.status === 'trial'
                        ? '#047857'
                        : sub.status === 'grace'
                          ? '#b45309'
                          : '#b91c1c',
                  }}
                >
                  {sub.status === 'active'
                    ? isAr
                      ? 'نشط'
                      : 'Active'
                    : sub.status === 'trial'
                      ? isAr
                        ? 'تجريبي'
                        : 'Trial'
                      : sub.status === 'grace'
                        ? isAr
                          ? 'مهلة'
                          : 'Grace'
                        : sub.status === 'expired'
                          ? isAr
                            ? 'منتهي'
                            : 'Expired'
                          : sub.status}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {!collapsed && canAccessMaster && (
        <div className="px-2.5 pt-2 shrink-0">
          <button
            type="button"
            onClick={switchToMaster}
            className="w-full py-2.5 px-3 rounded-xl text-[12px] font-extrabold flex items-center gap-2 cursor-pointer border shadow-sm transition-all hover:opacity-95 active:scale-95"
            style={{
              background: 'var(--active-bg, #1d8b94)',
              borderColor: 'var(--active-ring, #4fb8b4)',
              color: '#ffffff',
              borderRadius: 'var(--radius-ctrl)',
            }}
          >
            <ArrowLeft className="w-4 h-4 shrink-0 rtl:rotate-180" />
            <span className="truncate">{t('returnToMaster')}</span>
          </button>
        </div>
      )}

      <nav
        className="flex-1 overflow-y-auto overscroll-y-contain touch-pan-y py-2 px-1.5 space-y-0.5 custom-sidebar-scroll min-h-0"
        aria-label={t('storeAdmin')}
        data-locale={locale}
        lang={locale}
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isProducts = item.id === 'products';
          const isInventory = item.id === 'inventory';
          const isOrders = item.id === 'orders';
          const isEngagement = item.id === 'customer-engagement';
          const isPayments = item.id === 'payments';
          const isThemes = item.id === 'themes';
          const isCanva = item.id === 'canva';
          const isMarketing = item.id === 'marketing';
          const isWhatsApp = item.id === 'whatsapp';
          const isShipping = item.id === 'shipping';
          const isSettings = item.id === 'settings';
          const isPages = item.id === 'pages';
          const isAiHub = item.id === 'ai-media';
          const comingSoon = isStoreTabComingSoon(item.id);
          // Coming Soon = fixed disabled button (no click, no dropdown).
          const hasSubmenu =
            !comingSoon &&
            (isProducts ||
              isInventory ||
              isOrders ||
              isEngagement ||
              isPayments ||
              isThemes ||
              isCanva ||
              isMarketing ||
              isShipping ||
              isSettings ||
              isPages);
          const isActive = comingSoon
            ? false
            : isProducts
              ? isProductsFamily
              : isInventory
                ? isInventoryFamily
                : isOrders
                  ? isOrdersFamily
                  : isEngagement
                    ? isEngagementFamily
                  : isPayments
                    ? isPaymentsFamily
                    : isThemes
                      ? isThemesFamily
                      : isCanva
                        ? isCanvaFamily
                        : isMarketing
                        ? isMarketingFamily
                        : isWhatsApp
                          ? isCommToolsFamily
                          : isPages
                            ? isPagesFamily
                            : isSettings
                              ? currentTab === 'settings' ||
                                currentTab === 'hosting' ||
                                currentTab === 'marketplace' ||
                                currentTab === 'employees' ||
                                currentTab === 'roles-permissions'
                              : isAiHub
                                ? currentTab === 'ai-media' || currentTab === 'analytics'
                                : currentTab === item.id;
          const isSubmenuOpen = !comingSoon && Boolean(openSubmenus[item.id]);

          return (
            <div key={item.id} className="space-y-0.5">
              <button
                type="button"
                disabled={comingSoon}
                aria-disabled={comingSoon || undefined}
                onMouseEnter={() => {
                  if (item.id === 'canva') {
                    void import('./StoreCanvaStudio');
                    void import('./StoreDesignAiGenerator');
                    void import('../../services/canvaPptxPackIndex').then((m) =>
                      m.loadPptxPackIndex(false),
                    );
                  } else if (item.id === 'products') {
                    void import('./StoreProducts');
                    void import('./StoreAiProductImport');
                  } else if (item.id === 'orders') {
                    void import('./StoreOrders');
                  } else if (item.id === 'inventory') {
                    void import('./StoreInventory');
                  } else if (item.id === 'customers') {
                    void import('./StoreCustomers');
                  } else if (item.id === 'customer-engagement') {
                    void import('./engagement/CustomerQuestionsPage');
                    void import('./engagement/CustomerReviewsPage');
                  } else if (item.id === 'settings') {
                    void import('./StoreSettings');
                  } else if (item.id === 'pages') {
                    void import('./StorePages');
                    void import('./StoreKyc');
                  } else if (item.id === 'shipping') {
                    void import('./StoreShipping');
                  } else if (item.id === 'payments') {
                    void import('./StorePayments');
                  } else if (item.id === 'ai-media') {
                    void import('./StoreAiToolsHub');
                  }
                }}
                onTouchStart={() => {
                  if (item.id === 'canva') {
                    void import('./StoreCanvaStudio');
                    void import('./StoreDesignAiGenerator');
                    void import('../../services/canvaPptxPackIndex').then((m) =>
                      m.loadPptxPackIndex(false),
                    );
                  } else if (item.id === 'products') {
                    void import('./StoreProducts');
                    void import('./StoreAiProductImport');
                  } else if (item.id === 'orders') {
                    void import('./StoreOrders');
                  } else if (item.id === 'inventory') {
                    void import('./StoreInventory');
                  } else if (item.id === 'customers') {
                    void import('./StoreCustomers');
                  } else if (item.id === 'customer-engagement') {
                    void import('./engagement/CustomerQuestionsPage');
                    void import('./engagement/CustomerReviewsPage');
                  } else if (item.id === 'settings') {
                    void import('./StoreSettings');
                  } else if (item.id === 'pages') {
                    void import('./StorePages');
                    void import('./StoreKyc');
                  } else if (item.id === 'shipping') {
                    void import('./StoreShipping');
                  } else if (item.id === 'payments') {
                    void import('./StorePayments');
                  } else if (item.id === 'ai-media') {
                    void import('./StoreAiToolsHub');
                  }
                }}
                onClick={() => {
                  if (comingSoon) return;
                  if (hasSubmenu) {
                    if (isThemes) {
                      // Always open Installed Themes page + keep submenu visible
                      openThemesInstalled();
                      setOpenSubmenus((prev) => ({ ...prev, [item.id]: true }));
                      return;
                    }
                    if (isCanva) {
                      selectTab('canva');
                      setOpenSubmenus((prev) => ({ ...prev, canva: true }));
                      return;
                    }
                    if (isPayments) {
                      if (isActive) {
                        setOpenSubmenus((prev) => ({ ...prev, [item.id]: !prev[item.id] }));
                      } else {
                        selectTab(item.id);
                        setOpenSubmenus((prev) => ({ ...prev, [item.id]: true }));
                      }
                      return;
                    }
                    if (isShipping) {
                      openShippingHub();
                      setOpenSubmenus((prev) => ({ ...prev, shipping: true }));
                      return;
                    }
                    if (isEngagement) {
                      selectTab('customer-questions');
                      setOpenSubmenus((prev) => ({ ...prev, 'customer-engagement': true }));
                      return;
                    }
                    if (isActive) {
                      setOpenSubmenus((prev) => ({ ...prev, [item.id]: !prev[item.id] }));
                    } else {
                      selectTab(item.id);
                      setOpenSubmenus((prev) => ({ ...prev, [item.id]: true }));
                    }
                  } else {
                    selectTab(item.id);
                    // Communication Tools: always land on in-page hub cards (no sidebar dropdown)
                    if (isWhatsApp) {
                      try {
                        sessionStorage.removeItem('unityteck-whatsapp-view');
                      } catch {
                        /* storage may be unavailable */
                      }
                      window.setTimeout(() => {
                        window.dispatchEvent(
                          new CustomEvent('unityteck-whatsapp-view', { detail: 'hub' }),
                        );
                      }, 40);
                    }
                  }
                }}
                aria-current={isActive ? 'page' : undefined}
                title={
                  comingSoon
                    ? `${navTitle(item.id)}${isAr ? ' · قريباً' : ' · Coming Soon'}`
                    : collapsed
                      ? navTitle(item.id)
                      : undefined
                }
                className={`w-full flex items-center gap-2.5 transition-all ${
                  comingSoon
                    ? 'cursor-not-allowed opacity-70'
                    : 'cursor-pointer'
                } ${collapsed ? 'justify-center px-0' : 'justify-between'} ${
                  isActive ? 'unity-nav-active' : 'unity-nav-idle'
                }`}
                style={{ borderRadius: 'var(--radius-ctrl)' }}
              >
                <div className={`flex items-center gap-2.5 min-w-0 ${collapsed ? 'justify-center' : ''}`}>
                  <span
                    className="store-ios-icon"
                    style={{ '--ios-tint': STORE_IOS_ICON_TINT[item.id] || '#007AFF' } as React.CSSProperties}
                    aria-hidden
                  >
                    <Icon title="" strokeWidth={2.25} />
                  </span>
                  {!collapsed && (
                    <span className="truncate font-semibold text-start" lang={locale}>
                      {navTitle(item.id)}
                    </span>
                  )}
                </div>
                {!collapsed && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    {comingSoon ? (
                      <span
                        className="px-1.5 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wide leading-none border"
                        style={{
                          background: 'color-mix(in srgb, #f59e0b 16%, transparent)',
                          color: '#b45309',
                          borderColor: 'color-mix(in srgb, #f59e0b 35%, transparent)',
                        }}
                      >
                        {isAr ? 'قريباً' : 'Soon'}
                      </span>
                    ) : null}
                    {!comingSoon && Boolean(item.badge && item.badge > 0) && (
                      <span className="px-1.5 py-0.2 rounded-full text-[10px] font-black bg-rose-500 text-white leading-tight">
                        {item.badge! > 9 ? '9+' : item.badge}
                      </span>
                    )}
                    {hasSubmenu ? (
                      <ChevronDown
                        className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                          isSubmenuOpen && isActive ? 'rotate-180 opacity-90' : 'opacity-40'
                        }`}
                        aria-hidden
                      />
                    ) : (
                      <ChevronRight
                        className={`w-3.5 h-3.5 shrink-0 opacity-35 rtl:rotate-180 ${isActive ? 'opacity-80' : ''}`}
                        aria-hidden
                      />
                    )}
                  </div>
                )}
              </button>

              {/* Submenu for Products & publish */}
              {isProducts && !collapsed && isSubmenuOpen && isActive && (
                <div className="store-subnav ps-7 pe-1 space-y-0.5 py-1">
                  {[
                    {
                      id: 'products',
                      labelAr: 'جميع المنتجات',
                      labelEn: 'All Products',
                      color: 'bg-blue-400',
                      onClick: () => {
                        selectTab('products');
                        window.dispatchEvent(new CustomEvent('unityteck-product-view', { detail: 'list' }));
                      },
                    },
                    {
                      id: 'media',
                      labelAr: 'مكتبة الوسائط',
                      labelEn: 'Media Library',
                      color: 'bg-cyan-400',
                      onClick: () => selectTab('media'),
                    },
                    {
                      id: 'categories',
                      labelAr: 'التصنيفات',
                      labelEn: 'Categories',
                      color: 'bg-emerald-400',
                      onClick: () => selectTab('categories'),
                    },
                    {
                      id: 'brands',
                      labelAr: 'العلامات التجارية',
                      labelEn: 'Brands',
                      color: 'bg-purple-400',
                      onClick: () => {
                        selectTab('brands');
                        window.dispatchEvent(new CustomEvent('unityteck-product-view', { detail: 'brands' }));
                      },
                    },
                  ]
                    .filter(
                      (sub) =>
                        canTab(sub.id, 'store') &&
                        planAllowsStoreTab(activeStore, sub.id) &&
                        isStoreControlEnabled(activeStore?.id, sub.id),
                    )
                    .map((sub) => (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={sub.onClick}
                        className={`w-full text-start py-1.5 px-2 rounded-lg text-[11.5px] transition-colors flex items-center gap-2 cursor-pointer ${
                          currentTab === sub.id
                            ? 'font-bold text-white bg-white/15 shadow-xs'
                            : 'font-semibold text-slate-200 hover:text-white hover:bg-white/10'
                        }`}
                      >
                        <span className="store-subnav-dot" aria-hidden="true" />
                        <span className="truncate">{isAr ? sub.labelAr : sub.labelEn}</span>
                      </button>
                    ))}
                </div>
              )}

              {/* Submenu for Inventory — Dashboard · All Inventory */}
              {isInventory && !collapsed && isSubmenuOpen && isActive && (
                <div className="store-subnav ps-7 pe-1 space-y-0.5 py-1">
                  {(
                    [
                      {
                        id: 'inv-dashboard',
                        view: 'dashboard' as const,
                        labelAr: 'لوحة المخزون',
                        labelEn: 'Inventory Dashboard',
                        color: 'bg-emerald-400',
                      },
                      {
                        id: 'inv-all',
                        view: 'all' as const,
                        labelAr: 'كل المخزون',
                        labelEn: 'All Inventory',
                        color: 'bg-lime-400',
                      },
                      {
                        id: 'inv-warehouses',
                        view: 'warehouses' as const,
                        labelAr: 'المستودعات',
                        labelEn: 'Warehouses',
                        color: 'bg-teal-400',
                      },
                      {
                        id: 'inv-movements',
                        view: 'movements' as const,
                        labelAr: 'حركات المخزون',
                        labelEn: 'Stock Movements',
                        color: 'bg-sky-400',
                      },
                      {
                        id: 'inv-transfers',
                        view: 'transfers' as const,
                        labelAr: 'نقل المخزون',
                        labelEn: 'Stock Transfers',
                        color: 'bg-cyan-400',
                      },
                      {
                        id: 'inv-adjustments',
                        view: 'adjustments' as const,
                        labelAr: 'تعديل المخزون والجرد',
                        labelEn: 'Adjustment & Stocktaking',
                        color: 'bg-amber-400',
                      },
                      {
                        id: 'inv-settings',
                        view: 'settings' as const,
                        labelAr: 'إعدادات المخزون',
                        labelEn: 'Inventory Settings',
                        color: 'bg-slate-400',
                      },
                    ] as const
                  ).map((sub) => {
                    let activeView = 'dashboard';
                    try {
                      activeView = sessionStorage.getItem('unityteck-inventory-view') || 'dashboard';
                    } catch {
                      /* ignore */
                    }
                    const subActive = currentTab === 'inventory' && activeView === sub.view;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => openInventoryView(sub.view)}
                        className={`w-full text-start py-1.5 px-2 rounded-lg text-[11.5px] transition-colors flex items-center gap-2 cursor-pointer ${
                          subActive
                            ? 'font-bold text-white bg-white/15 shadow-xs'
                            : 'font-semibold text-slate-200 hover:text-white hover:bg-white/10'
                        }`}
                      >
                        <span className="store-subnav-dot" aria-hidden="true" />
                        <span className="truncate">{isAr ? sub.labelAr : sub.labelEn}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {isEngagement && !collapsed && isSubmenuOpen && isActive && (
                <div className="store-subnav ps-7 pe-1 space-y-0.5 py-1">
                  {[
                    { id: 'customer-questions', labelAr: 'أسئلة العملاء', labelEn: 'Customer Questions' },
                    { id: 'customer-reviews', labelAr: 'تقييمات العملاء', labelEn: 'Customer Reviews' },
                  ].map((sub) => {
                    const isSubActive = currentTab === sub.id;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => selectTab(sub.id)}
                        className={`w-full text-start py-1.5 px-2 rounded-lg text-[11.5px] transition-colors flex items-center gap-2 cursor-pointer ${
                          isSubActive
                            ? 'font-bold text-white bg-white/15 shadow-xs'
                            : 'font-semibold text-slate-200 hover:text-white hover:bg-white/10'
                        }`}
                      >
                        <span className="store-subnav-dot" aria-hidden="true" />
                        <span className="truncate">{isAr ? sub.labelAr : sub.labelEn}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Submenu for Orders — All Orders · Invoices */}
              {isOrders && !collapsed && isSubmenuOpen && isActive && (
                <div className="store-subnav ps-7 pe-1 space-y-0.5 py-1">
                  {(
                    [
                      {
                        id: 'orders',
                        labelAr: 'كل الطلبات',
                        labelEn: 'All Orders',
                        color: 'bg-orange-400',
                      },
                      {
                        id: 'payments',
                        labelAr: 'المدفوعات والمعاملات',
                        labelEn: 'Payments & Transactions',
                        color: 'bg-emerald-400',
                      },
                      {
                        id: 'appointments',
                        labelAr: 'الحجوزات والاستفسارات',
                        labelEn: 'Bookings & Inquiries',
                        color: 'bg-amber-400',
                      },
                      {
                        id: 'invoices',
                        labelAr: 'الفواتير والمستندات',
                        labelEn: 'Invoices & Documents',
                        color: 'bg-emerald-400',
                      },
                    ] as const
                  )
                    .filter((sub) => {
                      if (sub.id === 'appointments') {
                        const sid = String(activeStore?.id || '').toLowerCase();
                        return (
                          sid === 'store-bleco' ||
                          sid.includes('bleco') ||
                          sid.includes('alsaeedi') ||
                          sid.includes('car')
                        );
                      }
                      return canShowStoreTab(sub.id);
                    })
                    .map((sub) => {
                      const isSubActive = currentTab === sub.id;
                      return (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => selectTab(sub.id)}
                          className={`w-full text-start py-1.5 px-2 rounded-lg text-[11.5px] transition-colors flex items-center gap-2 cursor-pointer ${
                            isSubActive
                              ? 'font-bold text-white bg-white/15 shadow-xs'
                              : 'font-semibold text-slate-200 hover:text-white hover:bg-white/10'
                          }`}
                        >
                          <span className="store-subnav-dot" aria-hidden="true" />
                          <span className="truncate">{isAr ? sub.labelAr : sub.labelEn}</span>
                        </button>
                      );
                    })}
                </div>
              )}

              {/* Submenu for Payments — Transactions · Gateways · Bank Proofs · Fees */}
              {isPayments && !collapsed && isSubmenuOpen && isActive && (
                <div className="store-subnav ps-7 pe-1 space-y-0.5 py-1">
                  {[
                    {
                      id: 'transactions',
                      labelAr: 'كل المعاملات والتتبع',
                      labelEn: 'All Transactions & Tracking',
                      color: 'bg-emerald-400',
                    },
                    {
                      id: 'gateways',
                      labelAr: 'بوابات الدفع الإلكتروني',
                      labelEn: 'Payment Gateways',
                      color: 'bg-blue-400',
                    },
                    {
                      id: 'bank_accounts',
                      labelAr: 'إيصالات التحويل البنكي',
                      labelEn: 'Bank Accounts & Proofs',
                      color: 'bg-purple-400',
                    },
                    {
                      id: 'fees',
                      labelAr: 'الرسوم وتكاليف التحصيل',
                      labelEn: 'Fees & Commissions',
                      color: 'bg-amber-400',
                    },
                  ].map((sub) => {
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => openPaymentsView(sub.id as any)}
                        className="w-full text-start py-1.5 px-2 rounded-lg text-[11.5px] transition-colors flex items-center gap-2 cursor-pointer font-semibold text-slate-200 hover:text-white hover:bg-white/10"
                      >
                        <span className="store-subnav-dot" aria-hidden="true" />
                        <span className="truncate">{isAr ? sub.labelAr : sub.labelEn}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Submenu for Themes — Installed · Settings · Theme Store only (Builder Pages removed from sidebar) */}
              {isThemes && !collapsed && isSubmenuOpen && isActive && (
                <div className="store-subnav ps-7 pe-1 space-y-0.5 py-1">
                  {(
                    [
                      {
                        id: 'installed' as const,
                        labelAr: 'المظاهر المثبتة',
                        labelEn: 'Installed Themes',
                        color: 'bg-teal-400',
                        show: canShowStoreTab('themes'),
                        onClick: openThemesInstalled,
                      },
                      {
                        id: 'settings' as const,
                        labelAr: 'إعدادات المظهر',
                        labelEn: 'Theme Settings',
                        color: 'bg-cyan-400',
                        show: canShowStoreTab('themes') && canEditTheme(activeThemeId),
                        onClick: openThemeSettings,
                      },
                      {
                        id: 'store' as const,
                        labelAr: 'متجر القوالب',
                        labelEn: 'Theme Store',
                        color: 'bg-amber-400',
                        show: canShowStoreTab('theme-store') || canShowStoreTab('themes'),
                        onClick: openThemeStore,
                      },
                    ] as const
                  )
                    .filter((sub) => sub.show)
                    .map((sub) => {
                      const isSubActive = themeSub === sub.id && isThemesFamily;
                      return (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={sub.onClick}
                          className={`w-full text-start py-1 px-2 rounded-lg text-[11px] transition-colors flex items-center gap-2 cursor-pointer ${
                            isSubActive
                              ? 'font-bold text-white bg-white/15 shadow-xs'
                              : 'font-semibold text-slate-200 hover:text-white hover:bg-white/15'
                          }`}
                        >
                          <span className="store-subnav-dot" aria-hidden="true" />
                          <span>{isAr ? sub.labelAr : sub.labelEn}</span>
                        </button>
                      );
                    })}
                </div>
              )}

              {/* Submenu for Design Studio — editor + AI image/video generators (copy, media library keeps its buttons) */}
              {isCanva && !collapsed && isSubmenuOpen && isActive && (
                <div className="store-subnav ps-7 pe-1 space-y-0.5 py-1">
                  {(
                    [
                      {
                        id: 'canva',
                        labelAr: 'سوق ديزاين',
                        labelEn: 'SouqDesign',
                        color: 'bg-teal-400',
                      },
                      {
                        id: 'design-image-gen',
                        labelAr: 'مولّد الصور',
                        labelEn: 'Image Generator',
                        color: 'bg-cyan-400',
                      },
                      {
                        id: 'design-video-gen',
                        labelAr: 'مولّد الفيديو',
                        labelEn: 'Video Generator',
                        color: 'bg-amber-400',
                      },
                    ] as const
                  ).map((sub) => {
                    const isSubActive =
                      sub.id === 'canva'
                        ? currentTab === 'canva' ||
                          currentTab === 'canva-studio' ||
                          currentTab === 'canva-banner' ||
                          currentTab === 'canva-logo' ||
                          currentTab === 'canva-product-card'
                        : currentTab === sub.id;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => selectTab(sub.id)}
                        className={`w-full text-start py-1 px-2 rounded-lg text-[11px] transition-colors flex items-center gap-2 cursor-pointer ${
                          isSubActive
                            ? 'font-bold text-white bg-white/15 shadow-xs'
                            : 'font-semibold text-slate-200 hover:text-white hover:bg-white/15'
                        }`}
                      >
                        <span className="store-subnav-dot" aria-hidden="true" />
                        <span>{isAr ? sub.labelAr : sub.labelEn}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Submenu for Regulations & Policies — pages + merchant KYC */}
              {isPages && !collapsed && isSubmenuOpen && isActive && (
                <div className="store-subnav ps-7 pe-1 space-y-0.5 py-1">
                  {(
                    [
                      {
                        id: 'pages',
                        labelAr: 'صفحات الأنظمة والسياسات',
                        labelEn: 'Policy Pages',
                        color: 'bg-violet-400',
                        onClick: () => selectTab('pages'),
                      },
                      {
                        id: 'kyc',
                        labelAr: 'توثيق المتجر',
                        labelEn: 'Store verification',
                        color: 'bg-emerald-400',
                        onClick: () => {
                          void import('./StoreKyc');
                          selectTab('kyc');
                        },
                      },
                    ] as const
                  ).map((sub) => {
                    const isSubActive = currentTab === sub.id;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={sub.onClick}
                        className={`w-full text-start py-1.5 px-2 rounded-lg text-[11px] transition-colors flex items-center gap-2 cursor-pointer ${
                          isSubActive
                            ? 'font-bold text-white bg-white/15 shadow-xs'
                            : 'font-semibold text-slate-200 hover:text-white hover:bg-white/15'
                        }`}
                      >
                        <span className="store-subnav-dot" aria-hidden="true" />
                        <span className="truncate">{isAr ? sub.labelAr : sub.labelEn}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Submenu for Settings — Employees & Permissions + identity (screenshot order) */}
              {isSettings && !collapsed && isSubmenuOpen && isActive && (
                <div className="store-subnav ps-7 pe-1 space-y-0.5 py-1">
                  {(
                    [
                      {
                        id: 'settings',
                        labelAr: 'إعدادات المتجر',
                        labelEn: 'Store Settings',
                        color: 'var(--portal-400)',
                        onClick: () => selectTab('settings'),
                        active: currentTab === 'settings',
                      },
                      {
                        id: 'employees',
                        labelAr: 'الموظفون',
                        labelEn: 'Employees',
                        color: 'var(--accent)',
                        onClick: () => {
                          void import('./employees/StoreEmployees');
                          selectTab('employees');
                        },
                        active: currentTab === 'employees',
                      },
                      {
                        id: 'roles-permissions',
                        labelAr: 'الأدوار والصلاحيات',
                        labelEn: 'Roles & Permissions',
                        color: '#34d399',
                        onClick: () => {
                          void import('./employees/StoreRolesPermissions');
                          selectTab('roles-permissions');
                        },
                        active: currentTab === 'roles-permissions',
                      },
                      {
                        id: 'payments',
                        labelAr: 'المدفوعات',
                        labelEn: 'Payments',
                        color: '#AF52DE',
                        onClick: () => selectTab('payments'),
                        active: currentTab === 'payments',
                      },
                      {
                        id: 'appearance',
                        labelAr: 'الألوان والخطوط',
                        labelEn: 'Colors & Fonts',
                        color: 'var(--accent)',
                        onClick: () => openSettingsView('appearance'),
                        active: false,
                      },
                      {
                        id: 'marketplace',
                        labelAr: 'الباقات',
                        labelEn: 'Plans',
                        color: '#fbbf24',
                        onClick: () => selectTab('marketplace'),
                        active: currentTab === 'marketplace',
                      },
                      ...(canShowStoreTab('hosting')
                        ? [
                            {
                              id: 'hosting',
                              labelAr: 'نطاق المتجر',
                              labelEn: 'Hosting & Domain',
                              color: '#94a3b8',
                              onClick: () => selectTab('hosting'),
                              active: currentTab === 'hosting',
                            },
                          ]
                        : []),
                    ] as const
                  ).map((sub) => (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={sub.onClick}
                      className={`w-full text-start py-1 px-2 rounded-lg text-[11px] transition-colors flex items-center gap-2 cursor-pointer ${
                        sub.active ? 'is-active font-bold' : 'font-semibold'
                      }`}
                    >
                      <span className="store-subnav-dot" aria-hidden="true" />
                      <span className="truncate">{isAr ? sub.labelAr : sub.labelEn}</span>
                    </button>
                  ))}
                </div>
              )}

              {/* Submenu for Marketing */}
              {isMarketing && !collapsed && isSubmenuOpen && isActive && (
                <div className="store-subnav ps-7 pe-1 space-y-0.5 py-1">
                  {[
                    { id: 'coupons', labelAr: 'كوبونات الخصم', labelEn: 'Discount Coupons', color: 'bg-amber-400' },
                    { id: 'abandoned-carts', labelAr: 'السلات المتروكة', labelEn: 'Abandoned Carts', color: 'bg-rose-400' },
                    { id: 'promotions', labelAr: 'العروض الترويجية', labelEn: 'Special Offers', color: 'bg-purple-400' },
                    { id: 'cart-offers', labelAr: 'عروض السلة', labelEn: 'Cart Offers', color: 'bg-blue-400' },
                    { id: 'bank-offers', labelAr: 'عروض البنوك', labelEn: 'Bank Offers', color: 'bg-cyan-400' },
                    { id: 'cashback', labelAr: 'حملات الكاش باك', labelEn: 'Cashback Campaigns', color: 'bg-emerald-500' },
                    { id: 'gifting', labelAr: 'نظام الإهداء', labelEn: 'Gifting System', color: 'bg-pink-400' },
                    { id: 'loyalty', labelAr: 'برنامج الولاء', labelEn: 'Loyalty Program', color: 'bg-indigo-400' },
                    { id: 'repurchase-reminders', labelAr: 'تذكيرات إعادة الشراء', labelEn: 'Repurchase Reminders', color: 'bg-orange-400' },
                    { id: 'campaigns', labelAr: 'الحملات التسويقية', labelEn: 'Marketing Campaigns', color: 'bg-teal-400' },
                    { id: 'affiliate', labelAr: 'التسويق بالعمولة', labelEn: 'Affiliate Marketing', color: 'bg-yellow-400' },
                    { id: 'direct-orders', labelAr: 'الطلب المباشر', labelEn: 'Direct Orders', color: 'bg-sky-400' },
                    { id: 'seo', labelAr: 'تحسين محركات البحث', labelEn: 'SEO Optimization', color: 'bg-amber-400' },
                    { id: 'blog', labelAr: 'المدونة', labelEn: 'Blog (Articles)', color: 'bg-violet-400' },
                    { id: 'commerce-tools', labelAr: 'أدوات التجارة للمقالات', labelEn: 'Commerce Tools', color: 'bg-rose-400' },
                  ]
                    .filter(
                      (sub) =>
                        canTab(sub.id, 'store') &&
                        planAllowsStoreTab(activeStore, sub.id) &&
                        isStoreControlEnabled(activeStore?.id, sub.id),
                    )
                    .map((sub) => {
                    const isSubActive = currentTab === sub.id;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => selectTab(sub.id)}
                        className={`w-full text-start py-1.5 px-2 rounded-lg text-[12px] font-semibold transition-all flex items-center gap-2 cursor-pointer ${
                          isSubActive
                            ? 'text-white bg-white/20 shadow-xs font-bold'
                            : 'text-slate-100 hover:text-white hover:bg-white/10'
                        }`}
                      >
                        <span className="store-subnav-dot" aria-hidden="true" />
                        <span className="truncate">{isAr ? sub.labelAr : sub.labelEn}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Communication Tools: no sidebar dropdown — hub cards live inside the page (like Social Publishing) */}

              {/* Submenu for Shipping & Logistics */}
              {isShipping && !collapsed && isSubmenuOpen && isActive && (
                <div className="store-subnav ps-7 pe-1 space-y-0.5 py-1">
                  {[
                    { id: 'shipments', labelAr: 'الشحنات والتتبع المباشر', labelEn: 'Shipments & Tracking', color: 'bg-blue-400' },
                    { id: 'labels', labelAr: 'استوديو بوالص الشحن 4×6', labelEn: 'Shipping Labels Studio', color: 'bg-amber-400' },
                    { id: 'zones', labelAr: 'مناطق وأسعار الشحن', labelEn: 'Shipping Zones & Rates', color: 'bg-emerald-400' },
                    { id: 'returns', labelAr: 'المرتجعات والحالات الخاصة', labelEn: 'Returns & Exceptions', color: 'bg-rose-400' },
                    { id: 'carriers', labelAr: 'شركات الشحن المعتمدة', labelEn: 'Courier Integrations', color: 'bg-purple-400' },
                    { id: 'methods', labelAr: 'طرق وخيارات التسليم', labelEn: 'Shipping Methods', color: 'bg-teal-400' },
                    { id: 'drivers', labelAr: 'توصيل محلي', labelEn: 'Local delivery', color: 'bg-cyan-400' },
                  ]
                    .filter((sub) => isStoreControlEnabled(activeStore?.id, sub.id))
                    .map((sub) => (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => openShippingView(sub.id as any)}
                      className="w-full text-start py-1 px-2 rounded-lg text-[11px] font-semibold text-slate-200 hover:text-white hover:bg-white/15 transition-colors flex items-center gap-2 cursor-pointer"
                    >
                      <span className="store-subnav-dot" aria-hidden="true" />
                      <span className="truncate">{isAr ? sub.labelAr : sub.labelEn}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Need Help — glass footer control */}
      <div className="p-2 shrink-0">
        <button
          type="button"
          onClick={() => setIsHelpOpen((v) => !v)}
          className={`w-full flex items-center ${
            collapsed ? 'justify-center p-2' : 'justify-between px-2.5 py-1.5'
          } rounded-xl transition-all text-xs font-semibold cursor-pointer group shadow-xs store-glass-card`}
          style={{
            color: 'var(--sidebar-text, var(--text))',
            borderColor: 'var(--glass-border, var(--border))',
          }}
          title={isAr ? 'مركز المساعدة والمنصة' : 'Help & Support'}
          aria-expanded={isHelpOpen}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="store-ios-icon is-help" aria-hidden>
              <Headphones strokeWidth={2.25} />
            </span>
            {!collapsed && (
              <span
                className="truncate text-[11px] font-semibold"
                style={{ color: 'var(--sidebar-text, var(--text))' }}
              >
                {isAr ? 'المساعدة والدعم' : 'Need Help?'}
              </span>
            )}
          </div>
          {!collapsed && (
            <span
              className="text-[10px] font-medium px-1.5 py-0.5 rounded shrink-0"
              style={{
                color: 'var(--accent)',
                background: 'color-mix(in srgb, var(--accent) 12%, transparent)',
              }}
            >
              {isHelpOpen ? (isAr ? 'إغلاق' : 'Close') : (isAr ? 'مساعدة' : 'Help')}
            </span>
          )}
        </button>
      </div>

      {/* Help popover — portal to body (avoids sidebar overflow + black bleed) */}
      {isHelpOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <>
            {/* Transparent click-out — no black page wash (overlap fix). */}
            <button
              type="button"
              className="fixed inset-0 z-[100] bg-transparent max-sm:bg-black/20"
              onClick={() => setIsHelpOpen(false)}
              aria-label={isAr ? 'إغلاق' : 'Close'}
            />
            <div
              className={`souq-need-help-popover fixed z-[101] bottom-14 max-lg:bottom-[max(4.25rem,env(safe-area-inset-bottom))] ${
                isAr ? 'right-3' : 'left-3'
              } w-64 max-w-[calc(100vw-1.5rem)] p-3 rounded-2xl shadow-2xl text-slate-200`}
              style={{
                fontFamily: 'var(--font-ui)',
                background: '#0f172a',
                border: '1px solid rgba(255,255,255,0.16)',
                boxShadow: '0 16px 48px rgba(0,0,0,0.35)',
                isolation: 'isolate',
                backdropFilter: 'none',
                WebkitBackdropFilter: 'none',
                opacity: 1,
              }}
              role="dialog"
              aria-modal="true"
              aria-label={isAr ? 'هل تحتاج مساعدة؟' : 'Need Help?'}
            >
              <div className="flex items-center justify-between pb-2.5 border-b border-slate-700/80 mb-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-7 h-7 rounded-lg bg-teal-500/20 text-teal-400 flex items-center justify-center shrink-0">
                    <Headphones className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-xs text-white leading-tight">
                      {isAr ? 'هل تحتاج مساعدة؟' : 'Need Help?'}
                    </div>
                    <div className="text-[10px] text-slate-400 leading-snug whitespace-normal">
                      {isAr ? 'مركز المساعدة أو واتساب أو الدعم البشري' : 'Help center, WhatsApp, or human support'}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsHelpOpen(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer shrink-0 ms-1"
                  aria-label={isAr ? 'إغلاق' : 'Close'}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    window.dispatchEvent(
                      new CustomEvent('souq-open-help-center', { detail: { intent: 'ask_ai' } }),
                    );
                    setIsHelpOpen(false);
                  }}
                  className="w-full py-2 px-3 rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-slate-500/50 text-[11px] font-semibold text-white text-center transition-colors cursor-pointer shadow-xs inline-flex items-center justify-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0 text-teal-300" />
                  {isAr ? 'فتح مركز المساعدة' : 'Open Help Center'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void (async () => {
                      const sid = activeStore?.id || '';
                      if (!sid) {
                        toast(isAr ? 'واتساب الدعم غير متصل' : 'Support WhatsApp is Not Connected', 'warning');
                        return;
                      }
                      const pre = await fetchHelpChatSettings(sid).catch(() => null);
                      const storeLabel = activeStore?.name || sid;
                      const prefill = isAr
                        ? `السلام عليكم، أحتاج مساعدة منصة سوق — المتجر: ${storeLabel}`
                        : `Hello, I need Souq platform support — store: ${storeLabel}`;
                      const ok = openSouqSupportWhatsApp(pre?.support_whatsapp, prefill);
                      if (!ok) {
                        toast(
                          isAr ? 'واتساب الدعم غير متصل' : 'Support WhatsApp is Not Connected',
                          'warning',
                        );
                      }
                      setIsHelpOpen(false);
                    })();
                  }}
                  className="w-full py-2 px-3 rounded-xl text-[11px] font-semibold text-white text-center transition-colors cursor-pointer shadow-xs inline-flex items-center justify-center gap-1.5"
                  style={{ background: '#25D366', border: '1px solid #1ebe57' }}
                >
                  <WhatsAppBrandIcon className="w-3.5 h-3.5 shrink-0 text-white" title="WhatsApp" />
                  {isAr ? 'واتساب الدعم' : 'WhatsApp Support'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    window.dispatchEvent(
                      new CustomEvent('souq-open-help-center', { detail: { intent: 'contact_human' } }),
                    );
                    setIsHelpOpen(false);
                  }}
                  className="w-full py-2 px-3 rounded-xl bg-teal-600/90 hover:bg-teal-500 border border-teal-500/40 text-[11px] font-semibold text-white text-center transition-colors cursor-pointer shadow-xs inline-flex items-center justify-center gap-1.5"
                >
                  <Headphones className="w-3.5 h-3.5 shrink-0" />
                  {isAr ? 'تواصل مع الدعم البشري' : 'Contact Human Support'}
                </button>
              </div>
            </div>
          </>,
          document.body,
        )}
    </aside>
    </>
  );
};
