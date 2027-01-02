/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { readSfToken } from '../../auth/sfCustomerSession';
import { signOutStorefrontCustomer } from '../../auth/storefrontOtp';
import { AiSupportChat } from './components/storefront/AiSupportChat';
import {
  GiftCardsAndLoyaltySection,
  LuxuryAuthModal,
} from './components/storefront/AuthAndRewardsUI';
import { BlogArticlesSection } from './components/storefront/BlogArticlesSection';
import { BoutiqueLocatorMap } from './components/storefront/BoutiqueLocatorMap';
import { LuxuryBrandsAndClientsSection } from './components/storefront/BrandIconsAndClients';
import { BrandBrowsePage } from './components/storefront/BrandBrowsePage';
import { CategoryBrowsePage } from './components/storefront/CategoryBrowsePage';
import { FeaturedCategories } from './components/storefront/FeaturedCategories';
import { brandSlugOf } from './utils/brandsClientsRail';
import { Header } from './components/storefront/Header';
import { HeroSlider } from './components/storefront/HeroSlider';
import {
  PopupAlertItem,
  PopupAlertStack,
  PopupAlertVariant,
  RecentOrdersLivePopup,
  RecentRealOrderNotice,
} from './components/storefront/LuxuryAlertPopups';
import {
  LuxuryFaqSection,
  LuxuryReviewsSection,
} from './components/storefront/LuxuryReviewsAndFaq';
import { OfferBanners } from './components/storefront/OfferBanners';
import {
  ProductQuickViewModal,
  StackedProductShowcases,
} from './components/storefront/ProductShowcase';
import { ProductVideos } from './components/storefront/ProductVideos';
import {
  CartPage,
  CheckoutPage,
  OrderTrackingPage,
  PolicyPage,
  ProductDetailPage,
  ProfilePage,
  ShopPage,
  ThankYouPage,
} from './components/storefront/StorefrontPages';
import {
  AccountModal,
  CartDrawer,
  SearchModal,
  StorefrontFooterShell,
  TrustStrip,
  WhatsAppConcierge,
} from './components/storefront/StorefrontSections';
import { TopBar } from './components/storefront/TopBar';
import type { ThemeRevisionSummary } from './components/studio/BackupRestoreModal';
import { ClipboardPaste, X } from 'lucide-react';
import { CustomizerTab, StudioBar } from './components/studio/StudioBar';
import {
  GlobalComponentStudioBar,
  VisualSectionWrapper,
} from './components/studio/VisualSectionWrapper';

const BackupRestoreModal = React.lazy(() =>
  import('./components/studio/BackupRestoreModal').then((m) => ({ default: m.BackupRestoreModal })),
);
const ThemeCustomizerDrawer = React.lazy(() =>
  import('./components/studio/ThemeCustomizerDrawer').then((m) => ({
    default: m.ThemeCustomizerDrawer,
  })),
);
import { useThemeStore } from './hooks/useThemeStore';
import { StorefrontBootSkeleton } from './components/storefront/StorefrontSkeleton';
import { DEFAULT_THEME_CONFIG } from './data/defaultTheme';
import {
  AuthUser,
  BlogTemplateId,
  CommerceApiStatus,
  CustomerOrder,
  DeletedSectionRecord,
  FaqTemplateId,
  BrandsClientsBrandItem,
  FeaturedCategoryItem,
  HeroSlide,
  LookbookVideoItem,
  LoyaltyWalletData,
  OfferBannerItem,
  OfferBannerTemplateId,
  PageSectionInstance,
  ProductDetailConfig,
  ProductDetailTemplateId,
  ProductItem,
  ProductShowcaseTemplateId,
  ProductVideosTemplateId,
  RealGiftCard,
  ShopPageConfig,
  StorePageRoute,
  ThemeConfig,
  TrustStripTemplateId,
} from './types/theme';
import { apiUrl, getLaravelApiBase, isExternalHref, sanitizeSafeHref } from './services/apiClient';
import { bindSeliaCatalogToCategories, mapSouqCatalogRowToSeliaProduct } from './mapApiProduct';
import { usePackConfig, type PackBridge } from '../themePack/usePackBridge';
import {
  loadSeliaThemeFromApi,
  publishSeliaToApi,
  saveSeliaDraftToApi,
} from './seliaPersist';
import {
  fetchStorefrontCustomerOrders,
  fetchStorefrontPaymentMethodsApi,
} from '../../api/tenantApi';
import { adminSlugFromStoreId } from '../../auth/storeTenantSlug';
import {
  fetchStoreCategoryMedia,
  fillSeliaCategoryImagesFromProducts,
  fillSeliaTrustImagesFromProducts,
  hydrateSeliaPackHeroFromProducts,
  isSeliaPackPlaceholderBlogItem,
  mergeSeliaFeaturedCategoriesWithCatalog,
} from '../shared/hydrateThemeCategoryMedia';
import { getActiveDeviceConfig, SmoothScrollProgress } from './utils/responsiveStyles';
import {
  applyCoffeeStoreContentPreset,
  buildCoffeeFullBleedHero,
  COFFEE_AI_CATEGORY_IMAGES,
  COFFEE_AI_PRODUCT_IMAGES,
  isCoffeePlaceholderImage,
} from './coffeeStorePreset';
import { applyCarStoreContentPreset, restoreCarHeroTitles } from './carStorePreset';

/** Public storefront URL for Live View — never invent flowers.mieraf (giftshop is truth). */
function seliaLiveViewUrl(storeId: string): string {
  const sid = String(storeId || '').trim().toLowerCase();
  if (typeof window !== 'undefined') {
    const host = window.location.hostname.toLowerCase();
    const onLocal = host === 'localhost' || host.startsWith('127.') || host.endsWith('.local');
    // Already on this store's real host (giftshop / subdomain / custom)
    if (
      !onLocal &&
      host !== 'mieraf-ksa.com' &&
      host !== 'www.mieraf-ksa.com' &&
      host !== 'souq-point.com' &&
      host !== 'www.souq-point.com' &&
      !host.includes('hstgr')
    ) {
      return `${window.location.origin}/`;
    }
    if (onLocal) {
      const slug = adminSlugFromStoreId(sid) || sid;
      return `${window.location.origin}/?store=${encodeURIComponent(slug)}`;
    }
  }
  // Flagship dedicated domains (LOCKED)
  if (sid === 'store-1' || sid === 'flowers' || sid === 'hadaya') {
    return 'https://giftshop-sa.com/';
  }
  if (sid === 'store-coffee' || sid === 'coffee') {
    return 'https://mieraf-ksa.com/?store=coffee';
  }
  if (sid === 'store-bleco' || sid === 'bleco' || sid === 'car') {
    return 'https://mieraf-ksa.com/?store=car';
  }
  const slug = adminSlugFromStoreId(sid);
  return slug ? `https://${slug}.souq-point.com/` : 'https://souq-point.com/';
}

const PackStorefront = React.lazy(() => import('../themePack/PackStorefront'));

export type SeliaAppProps = {
  themePack?: PackBridge | null;
  storeId?: string;
  isAdmin?: boolean;
  initialPage?: string;
  /** Live tenant display identity from Dashboard — override pack defaults for ALL merchants. */
  merchantNameEn?: string;
  merchantNameAr?: string;
  merchantLogoUrl?: string;
  merchantPhone?: string;
  merchantEmail?: string;
  merchantAccentColor?: string;
};

function isPackDefaultStoreName(en?: string, ar?: string): boolean {
  const e = String(en || '').trim().toLowerCase();
  const a = String(ar || '').trim();
  if (!e && !a) return true;
  return (
    e === 'selia maison' ||
    e === 'selia' ||
    e === 'my store' ||
    e.includes('selia maison') ||
    a === 'دار سيليا' ||
    a === 'متجري' ||
    a.includes('سيليا')
  );
}

/** Selia pack ships the Souq Point mark. That is not a merchant logo. */
function isPackDefaultLogo(url?: string | null): boolean {
  const s = String(url || '').trim().toLowerCase();
  if (!s) return true;
  return s.includes('souq-point-logo') || s.includes('souq-placeholder');
}

function usableMerchantLogo(url?: string | null): string {
  const s = String(url || '').trim();
  if (!s || s === 'store' || s.length < 4 || isPackDefaultLogo(s)) return '';
  if (s.startsWith('http://') || s.startsWith('https://') || s.startsWith('/')) return s;
  return '';
}

function isFashionPackAnnouncement(text?: { en?: string; ar?: string } | null): boolean {
  const blob = `${text?.en || ''} ${text?.ar || ''}`;
  return /private season preview|handcrafted pieces before general release|معاينة الموسم الخاصة|القطع المطرزة يدوياً/i.test(
    blob,
  );
}

function isFlowersRiyadhPackAnnouncement(storeId: string, text?: { en?: string; ar?: string } | null): boolean {
  if (storeId !== 'store-1') return false;
  const blob = `${text?.en || ''} ${text?.ar || ''}`;
  return /riyadh\s*&\s*gcc|الرياض والخليج/i.test(blob);
}

function sanitizeTopBarMessages(storeId: string, topBar: ThemeConfig['topBar'] | undefined): ThemeConfig['topBar'] | undefined {
  if (!topBar || !Array.isArray(topBar.messages)) return topBar;
  const kept = topBar.messages.filter(
    (msg) => !isFashionPackAnnouncement(msg?.text) && !isFlowersRiyadhPackAnnouncement(storeId, msg?.text),
  );
  if (kept.length === topBar.messages.length) return topBar;
  return {
    ...topBar,
    messages: kept.length > 0 ? kept : DEFAULT_THEME_CONFIG.topBar.messages,
  };
}

export function SeliaApp({
  storeId = '',
  isAdmin: isAdminProp = false,
  initialPage = 'home',
  merchantNameEn = '',
  merchantNameAr = '',
  merchantLogoUrl = '',
  merchantPhone = '',
  merchantEmail = '',
  merchantAccentColor = '',
  themePack,
}: SeliaAppProps) {
  const isAdmin = isAdminProp && !themePack;
  const {
    config: seliaConfig,
    updateConfig,
    replaceConfig,
    undoTheme,
    redoTheme,
    jumpThemeHistory,
    canUndo,
    canRedo,
    historyEntries,
    historyTick,
    locale,
    toggleLocale,
    currency,
    setCurrency,
    isDark,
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
  } = useThemeStore(storeId);
  const config = usePackConfig(seliaConfig, themePack?.pack);
  void historyTick;

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<CustomizerTab>('brand');
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null);
  /** Jump Customize drawer to the matching media/settings block (merchant click). */
  const [customizerFocus, setCustomizerFocus] = useState<string | null>(null);
  const [copiedSection, setCopiedSection] = useState<PageSectionInstance | null>(null);
  const [topBarDismissed, setTopBarDismissed] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  // DB-Backed Theme Builder Draft / Publish / Backup & Restore / Deleted Sections History
  const [themeRevisions, setThemeRevisions] = useState<ThemeRevisionSummary[]>([]);
  const [deletedSections, setDeletedSections] = useState<DeletedSectionRecord[]>(
    () => config.deletedSectionsHistory || []
  );
  const [publishedVersion, setPublishedVersion] = useState<number>(1);
  const [hasUnpublishedChanges, setHasUnpublishedChanges] = useState<boolean>(false);
  const [themeDbEngine, setThemeDbEngine] = useState<'mysql' | 'sqlite'>('sqlite');
  const [themeHostingerConnected, setThemeHostingerConnected] = useState<boolean>(false);
  const [backupBusy, setBackupBusy] = useState<boolean>(false);

  // High-Security Authentication State (Held strictly in React memory — NEVER in localStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authReasonNotice, setAuthReasonNotice] = useState<string | undefined>(undefined);

  // Live Commerce Backend State (Hostinger MySQL / SQLite API)
  const [commerceStatus, setCommerceStatus] = useState<CommerceApiStatus | null>(null);
  const [recentRealOrders, setRecentRealOrders] = useState<RecentRealOrderNotice[]>([]);
  const [serverOrders, setServerOrders] = useState<CustomerOrder[]>([]);
  const [loyaltyWallet, setLoyaltyWallet] = useState<LoyaltyWalletData | null>(null);
  const [myGiftCards, setMyGiftCards] = useState<RealGiftCard[]>([]);
  const [pendingCouponCode, setPendingCouponCode] = useState<string>('');
  const [pendingGiftCardCode, setPendingGiftCardCode] = useState<string>('');

  // Animated Color-Coded Popup Alert Stack (Green / Red / Orange)
  const [alerts, setAlerts] = useState<PopupAlertItem[]>([]);

  // Google Maps Demo Key Quota Banner State
  const [quotaBannerDismissed, setQuotaBannerDismissed] = useState(false);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

  // Multi-Page Storefront Router State
  const [activePage, setActivePage] = useState<StorePageRoute>(
    (initialPage as StorePageRoute) || 'home',
  );
  const [activeCategorySlug, setActiveCategorySlug] = useState<string>('all');
  const [activeBrandSlug, setActiveBrandSlug] = useState<string>('all');
  const [activeBrandItem, setActiveBrandItem] = useState<BrandsClientsBrandItem | null>(null);
  const [activeProductId, setActiveProductId] = useState<string>(config.catalog[0]?.id ?? '');
  const [lastPlacedOrder, setLastPlacedOrder] = useState<CustomerOrder | null>(orders[0] ?? null);
  const [trackingOrderId, setTrackingOrderId] = useState<string>(orders[0]?.orderId ?? '');

  // Overlay & Studio UX State
  const [quickViewProduct, setQuickViewProduct] = useState<ProductItem | null>(null);
  const [whatsappInquiryProduct, setWhatsappInquiryProduct] = useState<ProductItem | null>(null);
  const [hideEditBars, setHideEditBars] = useState<boolean>(false);
  // Paint real Selia Maison immediately — never trap on old/stuck boot skeleton.
  const [initialBootReady, setInitialBootReady] = useState<boolean>(true);

  /** Merchant studio only when live merchant session owns this store (`isAdmin`). Customers never elevate. */
  const safeRoleChange = useCallback(
    (next: Parameters<typeof handleRoleChange>[0]) => {
      if (!isAdmin) return;
      handleRoleChange(next);
    },
    [handleRoleChange, isAdmin],
  );

  // Sync gate: logout / guest → customer role on same paint (no studio flash).
  const studioRole = isAdmin
    ? role === 'customer'
      ? 'merchant_admin'
      : role
    : 'customer';

  useEffect(() => {
    if (isAdmin) {
      if (role === 'customer') handleRoleChange('merchant_admin');
    } else if (role !== 'customer') {
      handleRoleChange('customer');
      setDrawerOpen(false);
    }
  }, [isAdmin, role, handleRoleChange]);

  /**
   * Platform Souq Point mark = Master-only (`SOUQ_POINT_BRAND` / admin chrome).
   * Storefront identity logo = merchant store logo (Customize Brand) — do NOT force-overwrite.
   * Coffee HiBrew logo stays locked via coffee preset below.
   */

  /** Car store section banners stay car media and remain editable in Customize Themes. */
  useEffect(() => {
    if (storeId !== 'store-bleco') return;
    updateConfig((prev) => applyCarStoreContentPreset(prev, storeId));
  }, [storeId, updateConfig]);

  /** Drop leftover fashion / wrong-city top-bar lines from saved theme cache on first paint. */
  useEffect(() => {
    updateConfig((prev) => {
      const cleanedTopBar = sanitizeTopBarMessages(storeId, prev.topBar);
      if (!cleanedTopBar || cleanedTopBar === prev.topBar) return prev;
      return { ...prev, topBar: cleanedTopBar };
    });
  }, [storeId, updateConfig]);

  /** Instant Coffee preset + LCP hero preload on first paint (no placeholder flash). */
  useEffect(() => {
    if (storeId !== 'store-coffee') return;
    updateConfig((prev) => applyCoffeeStoreContentPreset(prev));
    if (typeof document === 'undefined') return;
    const href = '/images/coffee_banner_white_gray_1.webp';
    const existing = document.querySelector(`link[rel="preload"][href="${href}"]`);
    if (existing) return;
    const link = document.createElement('link');
    link.rel = 'preload';
    link.as = 'image';
    link.href = href;
    link.setAttribute('fetchpriority', 'high');
    document.head.appendChild(link);
    return () => {
      try {
        link.remove();
      } catch {
        /* ignore */
      }
    };
  }, [storeId, updateConfig]);

  /** ALL merchants: replace pack defaults with live store identity from Dashboard / Laravel API. */
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      let en = String(merchantNameEn || '').trim();
      let ar = String(merchantNameAr || '').trim();
      let logo = String(merchantLogoUrl || '').trim();
      let phone = String(merchantPhone || '').trim();
      let email = String(merchantEmail || '').trim();
      let accent = String(merchantAccentColor || '').trim();

      if ((!en && !ar) || !logo) {
        try {
          const host =
            typeof window !== 'undefined' ? window.location.hostname.toLowerCase() : '';
          const isLocal = host === 'localhost' || host.startsWith('127.') || host.endsWith('.local');
          const domain =
            storeId === 'store-1'
              ? 'giftshop-sa.com'
              : storeId === 'store-coffee'
                ? 'mieraf-ksa.com'
                : storeId === 'store-bleco'
                  ? 'tanjeedmakkah.com'
                  : !isLocal && host
                        ? host
                        : '';
          if (domain) {
            const apiBase = getLaravelApiBase(storeId);
            const r = await fetch(
              `${apiBase}/storefront/resolve-domain?domain=${encodeURIComponent(domain)}`,
              { headers: { Accept: 'application/json' }, cache: 'no-store' },
            );
            if (r.ok) {
              const j = (await r.json()) as {
                store_id?: string;
                store_name?: string;
                store?: {
                  name?: string;
                  name_ar?: string;
                  nameAr?: string;
                  name_en?: string;
                  logo?: string;
                  phone?: string;
                  email?: string;
                  accent_color?: string;
                };
              };
              if (j.store_id && j.store_id === storeId) {
                en = String(j.store?.name_en || j.store?.name || j.store_name || '').trim();
                ar = String(
                  j.store?.name_ar || j.store?.nameAr || j.store?.name || j.store_name || '',
                ).trim();
                const rawLogo = String(j.store?.logo || '').trim();
                if (!logo && rawLogo && rawLogo !== 'store' && (rawLogo.startsWith('http') || rawLogo.startsWith('/'))) {
                  logo = rawLogo;
                }
                if (!phone && j.store?.phone) phone = String(j.store.phone).trim();
                if (!email && j.store?.email) email = String(j.store.email).trim();
                if (!accent && j.store?.accent_color) accent = String(j.store.accent_color).trim();
              }
            }
          }
        } catch {
          /* keep neutral pack defaults until merchant configures Brand */
        }
      }
      if (cancelled || (!en && !ar && !logo && !phone && !email)) return;
      const nameEn = en || ar;
      const nameAr = ar || en;
      updateConfig((prev) => {
        const packBrand = isPackDefaultStoreName(
          prev.identity?.storeName?.en,
          prev.identity?.storeName?.ar,
        );
        const footEn = String(prev.footer?.copyrightText?.en || '');
        const footAr = String(prev.footer?.copyrightText?.ar || '');
        const packFooter = /selia\s*maison|دار\s*سيليا|my\s*store|متجري/i.test(footEn + footAr);
        const packEmail = !prev.identity?.email || /seliamaison|selia\.sa|@selia/i.test(String(prev.identity?.email || ''));
        const packPhone = !prev.identity?.phone || /^\+?966\s*50\s*123\s*4567$/.test(
          String(prev.identity?.phone || '').replace(/\s+/g, ' ').trim(),
        );
        const merchantLogo = usableMerchantLogo(logo);
        const needsLogo =
          Boolean(merchantLogo) &&
          isPackDefaultLogo(prev.identity?.logoUrl) &&
          String(prev.identity?.logoUrl || '').trim() !== merchantLogo;
        const needsWhatsapp = !prev.whatsapp?.phoneNumber && Boolean(phone);
        if (!packBrand && !packFooter && !packEmail && !packPhone && !needsLogo && !needsWhatsapp) {
          return prev;
        }
        const cleanDigits = phone.replace(/[^\d]/g, '');
        const nextIdentity = {
          ...prev.identity,
          tenantId: storeId || prev.identity.tenantId,
          storeName: packBrand && (nameEn || nameAr)
            ? { en: nameEn, ar: nameAr }
            : prev.identity.storeName,
          logoUrl: needsLogo ? merchantLogo : prev.identity.logoUrl,
          logoType: needsLogo ? ('image' as const) : prev.identity.logoType,
          email: packEmail ? email : prev.identity.email,
          phone: packPhone ? phone : prev.identity.phone,
        };
        const nextFooter =
          packFooter && (nameEn || nameAr) && prev.footer
            ? {
                ...prev.footer,
                copyrightText: {
                  en: `© ${new Date().getFullYear()} ${nameEn}. All rights reserved.`,
                  ar: `© ${new Date().getFullYear()} ${nameAr}. جميع الحقوق محفوظة.`,
                },
              }
            : prev.footer;
        const nextWhatsapp =
          needsWhatsapp && cleanDigits.length >= 8
            ? { ...prev.whatsapp, phoneNumber: cleanDigits }
            : prev.whatsapp;
        return {
          ...prev,
          identity: nextIdentity,
          footer: nextFooter,
          whatsapp: nextWhatsapp,
        };
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [storeId, merchantNameEn, merchantNameAr, merchantLogoUrl, merchantPhone, merchantEmail, merchantAccentColor, updateConfig]);

  /** Live Hostinger catalog for this store_id — empty = empty (zero mock). */
  useEffect(() => {
    let cancelled = false;
    const apex = getLaravelApiBase(storeId);
    void (async () => {
      try {
        const rows: unknown[] = [];
        let page = 1;
        let lastPage = 1;
        do {
          const r = await fetch(
            `${apex}/storefront/catalog?store_id=${encodeURIComponent(storeId)}&page=${page}&per_page=100`,
            { headers: { Accept: 'application/json' }, cache: 'no-store' },
          );
          if (!r.ok) {
            if (!cancelled && page === 1) {
              updateConfig((prev) => ({ ...prev, catalog: [] }));
            }
            return;
          }
          const j = (await r.json()) as { data?: unknown[]; meta?: { last_page?: number } };
          if (Array.isArray(j?.data)) rows.push(...j.data);
          lastPage = Math.max(1, Number(j?.meta?.last_page ?? 1));
          page += 1;
        } while (page <= lastPage && page <= 40);
        const mapped = rows
          .filter((row): row is Record<string, unknown> => !!row && typeof row === 'object')
          .map(mapSouqCatalogRowToSeliaProduct)
          .filter((p) => p.id)
          .map((p) => ({ ...p, storeId: p.storeId || storeId }))
          .map((p) => {
            if (storeId !== 'store-coffee') return p;
            const aiImg = COFFEE_AI_PRODUCT_IMAGES[p.id];
            if (!aiImg || !isCoffeePlaceholderImage(p.primaryImage)) return p;
            const nextGallery = Array.isArray(p.galleryImages)
              ? [aiImg, ...p.galleryImages.filter((u) => u && u !== p.primaryImage && u !== aiImg)]
              : [aiImg];
            return {
              ...p,
              primaryImage: aiImg,
              hoverImage: p.hoverImage === p.primaryImage ? aiImg : p.hoverImage,
              galleryImages: nextGallery,
            };
          });
        if (!cancelled) {
          updateConfig((prev) => {
            let next = { ...prev, catalog: bindSeliaCatalogToCategories(mapped, prev.featuredCategories?.items || []) };
            // Placeholder/pack hero → hydrate from this store's own real product images (ALL merchants with catalog; blank new stores stay neutral SVG)
            const slides = Array.isArray(prev.hero?.slides) ? prev.hero.slides : [];
            const isPlaceholderOrPack = (url: string) =>
              /\/images\/souq-selia\/|\/images\/souq-placeholder-hero/i.test(url);
            const hasPlaceholderHero = slides.some((s) =>
              isPlaceholderOrPack(String(s?.desktopImage || s?.mobileImage || '')),
            );
            if (storeId === 'store-coffee' && hasPlaceholderHero) {
              next = {
                ...next,
                hero: buildCoffeeFullBleedHero(prev.hero),
              };
              return next;
            }
            const imgs = mapped
              .map((p) => String(p.primaryImage || '').trim())
              .filter((u) => u && !/souq-placeholder/i.test(u) && !/\/images\/souq-selia\//i.test(u));
            if (hasPlaceholderHero && imgs.length > 0) {
              let i = 0;
              next = {
                ...next,
                hero: {
                  ...prev.hero,
                  slides: slides.map((s) => {
                    const isPack = isPlaceholderOrPack(
                      String(s?.desktopImage || s?.mobileImage || ''),
                    );
                    if (!isPack) return s;
                    const url = imgs[i % imgs.length];
                    i += 1;
                    return { ...s, desktopImage: url, mobileImage: url };
                  }),
                },
              };
            }
            const filledFc = fillSeliaCategoryImagesFromProducts(
              next.featuredCategories || prev.featuredCategories,
              next.catalog || mapped,
            );
            if (filledFc) {
              next = {
                ...next,
                featuredCategories: filledFc as ThemeConfig['featuredCategories'],
                catalog: bindSeliaCatalogToCategories(
                  next.catalog || mapped,
                  ((filledFc as ThemeConfig['featuredCategories'])?.items || []) as Array<{
                    id?: string;
                    slug?: string;
                    parentId?: string | null;
                    title?: { en?: string; ar?: string };
                  }>,
                ),
              };
            }
            if (imgs.length > 0 && storeId !== 'store-bleco') {
              const isSlotPlaceholder = (url: string) =>
                !url || /souq-placeholder|\/images\/souq-selia\//i.test(url);
              let bi = 0;
              const offerItems = Array.isArray(next.offerBanners?.items)
                ? next.offerBanners.items
                : Array.isArray(prev.offerBanners?.items)
                  ? prev.offerBanners.items
                  : [];
              if (offerItems.some((b) => isSlotPlaceholder(String(b?.image || '')))) {
                next = {
                  ...next,
                  offerBanners: {
                    ...(next.offerBanners || prev.offerBanners),
                    items: offerItems.map((b) => {
                      if (!isSlotPlaceholder(String(b?.image || ''))) return b;
                      const url = imgs[bi % imgs.length];
                      bi += 1;
                      return { ...b, image: url };
                    }),
                  },
                };
              }
              let vi = 0;
              const videoItems = Array.isArray(next.productVideos?.items)
                ? next.productVideos.items
                : Array.isArray(prev.productVideos?.items)
                  ? prev.productVideos.items
                  : [];
              if (videoItems.some((v) => isSlotPlaceholder(String(v?.posterImage || '')))) {
                next = {
                  ...next,
                  productVideos: {
                    ...(next.productVideos || prev.productVideos),
                    items: videoItems.map((v) => {
                      const poster = String(v?.posterImage || '');
                      const productImg = mapped.find((p) => p.id && p.id === v?.productId)?.primaryImage;
                      if (productImg && isSlotPlaceholder(poster)) {
                        return { ...v, posterImage: productImg };
                      }
                      if (!isSlotPlaceholder(poster)) return v;
                      const url = imgs[vi % imgs.length];
                      vi += 1;
                      return { ...v, posterImage: url };
                    }),
                  },
                };
              }
            }
            const filledTrust = fillSeliaTrustImagesFromProducts(
              next.trustStrip || prev.trustStrip,
              mapped,
            );
            if (filledTrust) {
              next = { ...next, trustStrip: filledTrust as ThemeConfig['trustStrip'] };
            }
            const filledHero = hydrateSeliaPackHeroFromProducts(next.hero || prev.hero, mapped);
            if (filledHero) {
              next = { ...next, hero: filledHero as ThemeConfig['hero'] };
            }
            if (storeId === 'store-bleco') {
              next = applyCarStoreContentPreset(next, storeId);
              next = restoreCarHeroTitles(
                next,
                storeId,
                mapped.flatMap((p) => [p.title?.ar || '', p.title?.en || '']),
              );
            }
            const blogItems = Array.isArray(next.blog?.items)
              ? next.blog.items
              : Array.isArray(prev.blog?.items)
                ? prev.blog.items
                : [];
            if (blogItems.some((item) => isSeliaPackPlaceholderBlogItem(item))) {
              next = {
                ...next,
                blog: {
                  ...(next.blog || prev.blog),
                  items: blogItems.filter((item) => !isSeliaPackPlaceholderBlogItem(item)),
                },
              };
            }
            return next;
          });
          if (mapped[0]?.id) setActiveProductId((cur) => cur || mapped[0].id);
        }
      } catch {
        if (!cancelled) updateConfig((prev) => ({ ...prev, catalog: [] }));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [storeId, updateConfig]);

  // Live reviews + published blog for this store_id — empty stays empty (no pack fakes).
  useEffect(() => {
    let cancelled = false;
    const apex = getLaravelApiBase(storeId);
    void (async () => {
      try {
        const r = await fetch(`${apex}/stores/${encodeURIComponent(storeId)}/reviews`, {
          headers: { Accept: 'application/json' },
          cache: 'no-store',
        });
        if (r.ok) {
          const j = (await r.json()) as { data?: Array<Record<string, unknown>> };
          const rows = Array.isArray(j?.data) ? j.data : [];
          const items = rows
            .filter((row) => row && (row.isActive !== false && row.is_active !== false && row.active !== false))
            .map((row) => {
              const nameAr = String(row.name || row.author || '').trim();
              const nameEn = String(row.nameEn || row.name_en || nameAr).trim();
              const cityAr = String(row.role || row.city || '').trim();
              const cityEn = String(row.roleEn || row.role_en || cityAr).trim();
              const quoteAr = String(row.comment || row.commentAr || '').trim();
              const quoteEn = String(row.commentEn || row.comment_en || quoteAr).trim();
              const image = String(row.avatar || row.image_url || row.image || '').trim();
              const rating = Math.max(0, Math.min(5, Number(row.rating ?? 0) || 0));
              const id = String(row.id || '').trim();
              if (!id || !(quoteAr || quoteEn) || !(nameAr || nameEn)) return null;
              return {
                id,
                author: { en: nameEn || nameAr, ar: nameAr || nameEn },
                city: { en: cityEn || cityAr, ar: cityAr || cityEn },
                role: { en: cityEn || 'Verified Buyer', ar: cityAr || 'مشتري موثق' },
                productId: String(row.productId || row.product_id || ''),
                productTitle: {
                  en: String(row.product || row.title || ''),
                  ar: String(row.product || row.titleAr || row.title || ''),
                },
                image,
                rating,
                fitRating: { en: '', ar: '' },
                fabricScore: rating ? `${rating.toFixed(1)} / 5.0` : '',
                dateLabel: { en: String(row.date || ''), ar: String(row.date || '') },
                quote: { en: quoteEn || quoteAr, ar: quoteAr || quoteEn },
                verifiedBadge: {
                  en: row.verified === false ? '' : 'Verified Order',
                  ar: row.verified === false ? '' : 'طلب موثق',
                },
                enabled: true,
              };
            })
            .filter((x): x is NonNullable<typeof x> => !!x);
          if (!cancelled) {
            updateConfig((prev) => ({
              ...prev,
              customerReviews: { enabled: true, items },
            }));
          }
        }
      } catch {
        /* keep empty reviews */
      }
      try {
        const r = await fetch(
          `${apex}/stores/${encodeURIComponent(storeId)}/blog/articles?status=published`,
          { headers: { Accept: 'application/json' }, cache: 'no-store' },
        );
        if (!r.ok) return;
        const j = (await r.json()) as { data?: Array<Record<string, unknown>> };
        const rows = Array.isArray(j?.data) ? j.data : [];
        const items = rows
          .filter((row) => String(row.status || 'published').toLowerCase() === 'published')
          .map((row) => {
            const id = String(row.id || '').trim();
            const title = String(row.title || '').trim();
            if (!id || !title) return null;
            const excerpt = String(row.excerpt || '').trim();
            const content = String(row.content || excerpt).trim();
            const author =
              row.author && typeof row.author === 'object'
                ? String((row.author as { name?: string }).name || '').trim()
                : String(row.author || '').trim();
            const category = String(row.category || '').trim();
            const cover = String(row.thumbnail || row.coverImage || row.cover_image || '').trim();
            return {
              id,
              category: { en: category, ar: category },
              title: { en: title, ar: title },
              excerpt: { en: excerpt, ar: excerpt },
              content: { en: content, ar: content },
              author: { en: author, ar: author },
              publishedAt: String(row.published_at || row.publishedAt || '').slice(0, 10),
              readTimeMinutes: Math.max(1, Math.round(content.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length / 180) || 1),
              coverImage: cover || '/images/souq-placeholder-blog.svg',
              enabled: true,
            };
          })
          .filter((x): x is NonNullable<typeof x> => !!x);
        if (!cancelled) {
          updateConfig((prev) => ({
            ...prev,
            blog: { ...prev.blog, items },
          }));
        }
      } catch {
        /* keep journal empty */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [storeId, updateConfig]);

  // Fast paint: never block on default fashion pack. Only soft-warm first real hero URL.
  useEffect(() => {
    setInitialBootReady(true);
    const firstHeroUrl = String(config.hero.slides[0]?.desktopImage || '').trim();
    if (!firstHeroUrl || /souq-placeholder|data:/i.test(firstHeroUrl)) return;
    const warm = window.setTimeout(() => {
      const img = new Image();
      img.referrerPolicy = 'no-referrer';
      img.decoding = 'async';
      img.src = firstHeroUrl;
    }, 0);
    return () => window.clearTimeout(warm);
  }, [config.hero.slides]);

  const isMobilePreview = viewport === 'mobile';
  const activeDevice = getActiveDeviceConfig(config, isMobilePreview);
  const totalCartItems = cart.reduce((sum, item) => sum + item.qty, 0);

  // Combine real server orders (first) with session orders without duplicates
  const allOrders = useMemo(() => {
    const map = new Map<string, CustomerOrder>();
    for (const o of serverOrders) map.set(o.orderId, o);
    for (const o of orders) {
      if (!map.has(o.orderId)) map.set(o.orderId, o);
    }
    return Array.from(map.values());
  }, [orders, serverOrders]);

  const dismissAlert = useCallback((id: string) => {
    setAlerts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushAlert = useCallback(
    (variant: PopupAlertVariant, title: string, message: string, durationMs?: number) => {
      const effectiveMs = durationMs
        ? Math.min(durationMs, variant === 'error' ? 2800 : 2200)
        : variant === 'error'
          ? 2400
          : 1800;
      const id = `al_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      setAlerts((prev) => [...prev.slice(-1), { id, variant, title, message, durationMs: effectiveMs }]);
      window.setTimeout(() => {
        setAlerts((prev) => prev.filter((item) => item.id !== id));
      }, effectiveMs);
    },
    []
  );

  // Listen for Google Maps Demo Key quota exceeded events
  useEffect(() => {
    const onQuotaExceeded = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  // Soft social proof from storefront — empty OK (zero mock invent)
  const fetchRecentRealOrders = useCallback(async () => {
    setRecentRealOrders([]);
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const pay = await fetchStorefrontPaymentMethodsApi(storeId);
        if (!active) return;
        const codes = new Set(
          (pay.methods || []).map((m) =>
            String((m as { code?: string; id?: string; gateway?: string }).code
              || (m as { id?: string }).id
              || (m as { gateway?: string }).gateway
              || '').toLowerCase(),
          ),
        );
        setCommerceStatus({
          database: {
            engine: 'mysql',
            hostingerConnected: true,
            message: 'Hostinger MySQL',
          },
          payments: {
            cod: codes.has('cod') || codes.has('cash_on_delivery'),
            moyasar: codes.has('moyasar') || codes.has('mada') || codes.has('credit_card'),
            stripe: codes.has('stripe'),
            tabby: codes.has('tabby'),
            tamara: codes.has('tamara'),
          },
          shipping: {
            directCourier: true,
            smsa: false,
            aramex: false,
          },
          activeCoupons: [],
        });
        setThemeDbEngine('mysql');
        setThemeHostingerConnected(true);
      } catch {
        if (active) {
          setCommerceStatus({
            database: {
              engine: 'mysql',
              hostingerConnected: true,
              message: 'Hostinger MySQL',
            },
            payments: {
              cod: false,
              moyasar: false,
              stripe: false,
              tabby: false,
              tamara: false,
            },
            shipping: { directCourier: true, smsa: false, aramex: false },
            activeCoupons: [],
          });
        }
      }
    })();

    void (async () => {
      const loaded = await loadSeliaThemeFromApi(storeId);
      if (!active) return;
      setThemeDbEngine('mysql');
      setThemeHostingerConnected(loaded.hostingerConnected);
      setPublishedVersion(loaded.publishedVersion);
      setHasUnpublishedChanges(loaded.hasUnpublishedChanges);
      let nextCfg: Partial<ThemeConfig> | null = null;
      if (loaded.config && typeof loaded.config === 'object') {
        const raw = loaded.config as ThemeConfig & { catalog?: unknown };
        // Drop persisted empty/mock catalog — live fetch owns products (store_id isolated)
        const { catalog: _drop, ...rawThemeOnly } = raw;
        // Sanitize leftover fashion/Selia Maison pack defaults from previously saved DB rows
        const sanitizedIdentity = rawThemeOnly.identity
          ? {
              ...rawThemeOnly.identity,
              email: /seliamaison|selia\.sa|@selia/i.test(String(rawThemeOnly.identity.email || ''))
                ? ''
                : rawThemeOnly.identity.email,
              phone: /^\+?966\s*50\s*123\s*4567$/.test(
                String(rawThemeOnly.identity.phone || '').replace(/\s+/g, ' ').trim(),
              )
                ? ''
                : rawThemeOnly.identity.phone,
            }
          : rawThemeOnly.identity;
        const sanitizedCategories = rawThemeOnly.featuredCategories
          ? {
              ...rawThemeOnly.featuredCategories,
              sectionKicker: /riyadh\s*season/i.test(
                String(rawThemeOnly.featuredCategories.sectionKicker?.en || ''),
              )
                ? DEFAULT_THEME_CONFIG.featuredCategories.sectionKicker
                : rawThemeOnly.featuredCategories.sectionKicker,
              sectionSubtitle: /contemporary\s*couture/i.test(
                String(rawThemeOnly.featuredCategories.sectionSubtitle?.en || ''),
              )
                ? DEFAULT_THEME_CONFIG.featuredCategories.sectionSubtitle
                : rawThemeOnly.featuredCategories.sectionSubtitle,
            }
          : rawThemeOnly.featuredCategories;
        const themeOnly = {
          ...rawThemeOnly,
          identity: sanitizedIdentity,
          featuredCategories: sanitizedCategories,
        };
        nextCfg = themeOnly;
        // Drop stale browser cache of fashion pack defaults once Hostinger published config loads.
        try {
          localStorage.removeItem('selia_saas_tenant_theme_v7');
        } catch {
          /* ignore */
        }
        // Keep live merchant brand when saved theme still has pack “SELIA MAISON”
        if (merchantNameEn || merchantNameAr) {
          const nameEn = merchantNameEn || merchantNameAr;
          const nameAr = merchantNameAr || merchantNameEn;
          const packBrand = isPackDefaultStoreName(
            themeOnly.identity?.storeName?.en,
            themeOnly.identity?.storeName?.ar,
          );
          const footEn = String(themeOnly.footer?.copyrightText?.en || '');
          const footAr = String(themeOnly.footer?.copyrightText?.ar || '');
          const packFooter = /selia\s*maison|دار\s*سيليا/i.test(footEn + footAr);
          if (packBrand || packFooter) {
            nextCfg = {
              ...themeOnly,
              identity: packBrand
                ? {
                    ...(themeOnly.identity || DEFAULT_THEME_CONFIG.identity),
                    tenantId: storeId,
                    storeName: { en: nameEn, ar: nameAr },
                    email: /seliamaison|selia\.sa/i.test(
                      String(themeOnly.identity?.email || ''),
                    )
                      ? ''
                      : themeOnly.identity?.email || '',
                  }
                : themeOnly.identity,
              footer:
                packFooter && themeOnly.footer
                  ? {
                      ...themeOnly.footer,
                      copyrightText: {
                        en: `© ${new Date().getFullYear()} ${nameEn}. All rights reserved.`,
                        ar: `© ${new Date().getFullYear()} ${nameAr}. جميع الحقوق محفوظة.`,
                      },
                    }
                  : themeOnly.footer,
            };
          }
        }
        // Pack Souq mark is not this store's logo. A merchant Customize upload stays.
        const savedLogo = usableMerchantLogo(merchantLogoUrl);
        if (savedLogo && isPackDefaultLogo(nextCfg.identity?.logoUrl)) {
          nextCfg = {
            ...nextCfg,
            identity: {
              ...(nextCfg.identity || DEFAULT_THEME_CONFIG.identity),
              logoUrl: savedLogo,
              logoType: 'image',
            },
          };
        }
        const cleanedTopBar = sanitizeTopBarMessages(storeId, nextCfg.topBar as ThemeConfig['topBar'] | undefined);
        if (cleanedTopBar && cleanedTopBar !== nextCfg.topBar) {
          nextCfg = { ...nextCfg, topBar: cleanedTopBar };
        }
        replaceConfig(nextCfg);
        if (storeId === 'store-coffee') {
          updateConfig((prev) => applyCoffeeStoreContentPreset(prev));
        }
        if (storeId === 'store-bleco') {
          updateConfig((prev) => applyCarStoreContentPreset(prev, storeId));
        }
      } else if (storeId === 'store-coffee') {
        updateConfig((prev) => applyCoffeeStoreContentPreset(prev));
      } else if (storeId === 'store-bleco') {
        updateConfig((prev) => applyCarStoreContentPreset(prev, storeId));
      }
      // ALL merchants: category images from MySQL categories (like products) after theme switch
      try {
        const rawCats = await fetchStoreCategoryMedia(storeId);
        const cats =
          storeId === 'store-coffee'
            ? rawCats.map((c) => {
                const aiCatImg =
                  COFFEE_AI_CATEGORY_IMAGES[c.id] ||
                  COFFEE_AI_CATEGORY_IMAGES[String(c.slug || '').toLowerCase()];
                if (!aiCatImg || !isCoffeePlaceholderImage(c.imageUrl)) return c;
                return { ...c, imageUrl: aiCatImg };
              })
            : rawCats;
        if (!active || cats.length === 0) return;
        const baseFc =
          (nextCfg?.featuredCategories as ThemeConfig['featuredCategories'] | undefined) ||
          DEFAULT_THEME_CONFIG.featuredCategories;
        const mergedFc = mergeSeliaFeaturedCategoriesWithCatalog(baseFc, cats);
        if (mergedFc) {
          // updateConfig merge — replaceConfig(partial) used to wipe catalog + sections
          updateConfig((prev) => {
            const filled =
              fillSeliaCategoryImagesFromProducts(
                mergedFc as ThemeConfig['featuredCategories'],
                prev.catalog || [],
              ) || mergedFc;
            return {
              ...prev,
              featuredCategories: filled as ThemeConfig['featuredCategories'],
              catalog: bindSeliaCatalogToCategories(
                prev.catalog || [],
                ((filled as ThemeConfig['featuredCategories'])?.items || []) as Array<{
                  id?: string;
                  slug?: string;
                  parentId?: string | null;
                  title?: { en?: string; ar?: string };
                }>,
              ),
            };
          });
        }
      } catch {
        /* catalog empty / offline — keep theme settings */
      }
    })();

    return () => {
      active = false;
    };
  }, [storeId, replaceConfig, updateConfig, merchantNameEn, merchantNameAr, merchantLogoUrl]);

  const tenantAuthHeaders = useCallback((): Record<string, string> => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'x-tenant-id': config.identity.tenantId,
    };
    if (authToken) headers.Authorization = `Bearer ${authToken}`;
    return headers;
  }, [authToken, config.identity.tenantId]);

  const handleSaveDraftToDb = useCallback(async () => {
    if (!isAdmin) return;
    setBackupBusy(true);
    try {
      const data = await saveSeliaDraftToApi(storeId, config, publishedVersion);
      setHasUnpublishedChanges(data.hasUnpublishedChanges);
      setPublishedVersion(data.publishedVersion);
      pushAlert(
        'success',
        locale === 'ar' ? 'تم حفظ المسودة في قاعدة البيانات' : 'Draft Saved to Database',
        locale === 'ar'
          ? 'تم حفظ تعديلاتك بأمان دون تغيير المتجر الحي حتى تضغط نشر.'
          : 'Your changes are safely saved as a draft without altering the live storefront.',
      );
    } catch (err) {
      pushAlert(
        'error',
        locale === 'ar' ? 'تعذر حفظ المسودة' : 'Draft Save Failed',
        err instanceof Error ? err.message : 'Could not save draft.',
      );
    } finally {
      setBackupBusy(false);
    }
  }, [config, isAdmin, locale, publishedVersion, pushAlert, storeId]);

  const handlePublishLiveToDb = useCallback(
    async (_label?: string) => {
      if (!isAdmin) return;
      setBackupBusy(true);
      try {
        const data = await publishSeliaToApi(storeId, config, publishedVersion);
        setPublishedVersion(data.publishedVersion);
        setHasUnpublishedChanges(false);
        pushAlert(
          'success',
          locale === 'ar'
            ? `تم النشر بنجاح (الإصدار v${data.publishedVersion})`
            : `Published Live (v${data.publishedVersion})`,
          locale === 'ar'
            ? 'تم تحديث المتجر الحي على قاعدة بيانات هوستنجر.'
            : 'Live storefront published to Hostinger MySQL.',
        );
      } catch (err) {
        pushAlert(
          'error',
          locale === 'ar' ? 'تعذر النشر' : 'Publish Failed',
          err instanceof Error ? err.message : 'Could not publish theme.',
        );
      } finally {
        setBackupBusy(false);
      }
    },
    [config, isAdmin, locale, publishedVersion, pushAlert, storeId],
  );

  const handleCreateBackupCheckpoint = useCallback(
    async (label: string) => {
      setBackupBusy(true);
      try {
        const resp = await fetch(apiUrl('/api/theme/backups'), {
          method: 'POST',
          headers: tenantAuthHeaders(),
          body: JSON.stringify({ config, label }),
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok) {
          pushAlert(
            'error',
            locale === 'ar' ? 'فشل إنشاء النسخة الاحتياطية' : 'Backup Failed',
            data.error || 'Could not create backup.'
          );
          return;
        }
        if (Array.isArray(data.revisions)) setThemeRevisions(data.revisions);
        pushAlert(
          'success',
          locale === 'ar' ? 'تم إنشاء نقطة استعادة آمنة' : 'Safety Backup Created',
          locale === 'ar'
            ? `تم حفظ "${data.label}" في قاعدة البيانات.`
            : `Checkpoint "${data.label}" saved to database. Restore anytime in 1 click.`
        );
      } finally {
        setBackupBusy(false);
      }
    },
    [config, locale, pushAlert, tenantAuthHeaders]
  );

  const handleRestoreRevisionFromDb = useCallback(
    async (revisionId: string, publishImmediately: boolean) => {
      setBackupBusy(true);
      try {
        const resp = await fetch(
          apiUrl(`/api/theme/revisions/${encodeURIComponent(revisionId)}/restore`),
          {
            method: 'POST',
            headers: tenantAuthHeaders(),
            body: JSON.stringify({ publishImmediately }),
          }
        );
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok || !data.config) {
          pushAlert(
            'error',
            locale === 'ar' ? 'تعذرت الاستعادة' : 'Restore Failed',
            locale === 'ar' ? data.errorAr || data.error || 'خطأ في الاستعادة' : data.error || 'Restore failed.'
          );
          return;
        }
        replaceConfig(data.config);
        setPublishedVersion(Number(data.publishedVersion) || publishedVersion);
        setHasUnpublishedChanges(!publishImmediately);
        if (Array.isArray(data.revisions)) setThemeRevisions(data.revisions);
        pushAlert(
          'success',
          locale === 'ar' ? 'تمت استعادة النسخة بنجاح' : 'Checkpoint Restored Successfully',
          locale === 'ar'
            ? `تمت الاستعادة من "${data.restoredLabel}" (وتم حفظ نسخة حماية تلقائية للوضع السابق).`
            : `Restored "${data.restoredLabel}" (an auto-safety backup of your previous state was saved first).`
        );
      } finally {
        setBackupBusy(false);
      }
    },
    [locale, publishedVersion, pushAlert, replaceConfig, tenantAuthHeaders]
  );

  const handleDeleteRevisionFromDb = useCallback(
    async (revisionId: string) => {
      setBackupBusy(true);
      try {
        const resp = await fetch(
          apiUrl(`/api/theme/revisions/${encodeURIComponent(revisionId)}`),
          {
            method: 'DELETE',
            headers: tenantAuthHeaders(),
          }
        );
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok) {
          pushAlert(
            'warning',
            locale === 'ar' ? 'لا يمكن الحذف' : 'Cannot Delete Snapshot',
            locale === 'ar' ? data.errorAr || data.error : data.error || 'Snapshot preserved.'
          );
          return;
        }
        if (Array.isArray(data.revisions)) setThemeRevisions(data.revisions);
      } finally {
        setBackupBusy(false);
      }
    },
    [locale, pushAlert, tenantAuthHeaders]
  );

  const refreshAuthData = useCallback(
    async (_token: string, userOverride?: AuthUser | null) => {
      const targetUser = userOverride ?? authUser;
      if (!targetUser) return;
      try {
        const rows = await fetchStorefrontCustomerOrders(storeId, {
          customer_id: targetUser.id || undefined,
          email: targetUser.email || undefined,
          phone: targetUser.phone || undefined,
        });
        if (Array.isArray(rows) && rows.length > 0) {
          const mapped: CustomerOrder[] = rows.map((row) => {
            const payRaw = String(row.payment_method || 'cod').toLowerCase();
            const paymentMethod: CustomerOrder['paymentMethod'] = payRaw.includes('apple')
              ? 'apple_pay'
              : payRaw.includes('mada') || payRaw.includes('card')
                ? 'mada'
                : payRaw.includes('tabby')
                  ? 'tabby'
                  : payRaw.includes('tamara')
                    ? 'tamara'
                    : 'cod';
            const payStatusRaw = String(row.payment_status || '').toLowerCase();
            const paymentStatus: CustomerOrder['paymentStatus'] =
              payStatusRaw === 'paid'
                ? 'paid'
                : paymentMethod === 'tabby' || paymentMethod === 'tamara'
                  ? 'installments_active'
                  : 'pending_cod';
            const st = String(row.shipping_status || row.status || '').toLowerCase();
            const shipmentStep =
              st.includes('deliver') || st === 'completed'
                ? 4
                : st.includes('out_for')
                  ? 3
                  : st.includes('ship') || st.includes('transit')
                    ? 2
                    : st.includes('process') || st.includes('pack')
                      ? 1
                      : 0;
            const totalSar = Number(row.total_amount || 0);
            const shippingSar = Number(row.shipping_cost || 0);
            return {
              orderId: String(row.order_number || row.id),
              createdAt: String(row.order_date || row.updated_at || new Date().toISOString()),
              customerName: String(row.customer_name || targetUser.name || ''),
              phone: String(row.customer_phone || targetUser.phone || ''),
              city: {
                en: String(row.delivery_location || targetUser.city || ''),
                ar: String(row.delivery_location || targetUser.city || ''),
              },
              address: String(row.delivery_location || targetUser.address || ''),
              items: (row.items || []).map((it, idx) => ({
                id: String(it.product_id || it.id || `item_${idx}`),
                title: {
                  en: String(it.product_name || ''),
                  ar: String(it.product_name || ''),
                },
                priceSar: Number(it.unit_price || 0),
                qty: Number(it.quantity || 1),
                image: String(it.image || ''),
              })),
              subtotalSar: Math.max(0, totalSar - shippingSar),
              shippingSar,
              discountSar: 0,
              totalSar,
              paymentMethod,
              paymentStatus,
              transactionRef: String(row.id || row.order_number || ''),
              shipmentStep,
              courierName: String(row.courier_code || (locale === 'ar' ? 'شحن المتجر' : 'Store Courier')),
              trackingCode: String(row.tracking_number || row.awb_number || row.order_number || ''),
              estimatedDelivery: { en: '1–3 business days', ar: '1–3 أيام عمل' },
            };
          });
          setServerOrders(mapped);
        }
      } catch {
        // Keep UI responsive
      }
    },
    [authUser, locale, storeId]
  );

  // Restore per-store customer session on reload (strictly isolated by storeId)
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(`selia_sf_customer:${storeId}`);
      if (!raw || !readSfToken(storeId)) return;
      const parsed = JSON.parse(raw) as AuthUser;
      if (parsed && parsed.id && parsed.email) {
        const tok = `sf_${storeId}_${parsed.id}`;
        setAuthToken(tok);
        setAuthUser(parsed);
        void refreshAuthData(tok, parsed);
      }
    } catch {
      /* ignore */
    }
  }, [storeId]);

  const handleOpenAuthModal = useCallback((reason?: string) => {
    setAuthReasonNotice(reason);
    setAuthModalOpen(true);
  }, []);

  const handleAuthSuccess = useCallback(
    (token: string, user: AuthUser) => {
      setAuthToken(token);
      setAuthUser(user);
      try {
        sessionStorage.setItem(`selia_sf_customer:${storeId}`, JSON.stringify(user));
      } catch {
        /* ignore */
      }
      setAuthModalOpen(false);
      setAuthReasonNotice(undefined);
      void refreshAuthData(token, user);
    },
    [refreshAuthData, storeId]
  );

  const handleUpdateAuthUser = useCallback(
    (next: AuthUser) => {
      setAuthUser(next);
      try {
        sessionStorage.setItem(`selia_sf_customer:${storeId}`, JSON.stringify(next));
      } catch {
        /* ignore */
      }
    },
    [storeId]
  );

  const handleSignOut = useCallback(() => {
    setAuthToken(null);
    setAuthUser(null);
    setLoyaltyWallet(null);
    setMyGiftCards([]);
    setServerOrders([]);
    try {
      sessionStorage.removeItem(`selia_sf_customer:${storeId}`);
      signOutStorefrontCustomer(storeId);
    } catch {
      /* ignore */
    }
    pushAlert(
      'success',
      locale === 'ar' ? 'تم تسجيل الخروج بأمان' : 'Signed Out Securely',
      locale === 'ar'
        ? 'تم مسح جلسة الأمان من الذاكرة بالكامل.'
        : 'Your session has been cleared.'
    );
  }, [locale, pushAlert, storeId]);

  const navigateTo = useCallback((route: StorePageRoute) => {
    if (route === 'brand') {
      setActiveBrandSlug('all');
      setActiveBrandItem(null);
    }
    setActivePage(route);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const showToast = useCallback(
    (msg: string) => {
      setLastSavedNotice(msg);
      window.setTimeout(() => setLastSavedNotice(null), 2600);
    },
    [setLastSavedNotice]
  );

  const handleOpenProductPage = useCallback(
    (product: ProductItem) => {
      setActiveProductId(product.id);
      navigateTo('product');
    },
    [navigateTo]
  );

  const handleOpenProductById = useCallback(
    (productId: string) => {
      const found = config.catalog.find((p) => p.id === productId);
      if (found) {
        handleOpenProductPage(found);
      } else {
        navigateTo('shop');
      }
    },
    [config.catalog, handleOpenProductPage, navigateTo]
  );

  const handleTrackOrder = useCallback(
    (orderId: string) => {
      setTrackingOrderId(orderId);
      navigateTo('tracking');
    },
    [navigateTo]
  );

  const navigateByHref = useCallback(
    (href: string | undefined, fallback: () => void) => {
      const clean = href?.trim();
      if (!clean) {
        fallback();
        return;
      }
      const routeMap: Record<string, StorePageRoute> = {
        '/': 'home',
        '/home': 'home',
        '/shop': 'shop',
        '/brands': 'brand',
        '/brand': 'brand',
        '/cart': 'cart',
        '/checkout': 'checkout',
        '/tracking': 'tracking',
        '/profile': 'profile',
      };
      const lower = clean.toLowerCase();
      if (routeMap[lower]) {
        if (routeMap[lower] === 'brand') {
          setActiveBrandSlug('all');
          setActiveBrandItem(null);
        }
        navigateTo(routeMap[lower]);
        return;
      }
      if (clean.startsWith('#')) {
        if (activePage !== 'home') {
          navigateTo('home');
          window.setTimeout(() => {
            document.querySelector(clean)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 120);
          return;
        }
        const el = document.querySelector(clean);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          return;
        }
      }
      fallback();
    },
    [activePage, navigateTo]
  );

  const handleHeroPrimaryAction = useCallback(
    (slide: HeroSlide) => {
      trackEvent('hero_cta_click', `CTA: ${slide.ctaText[locale]}`, slide.id);
      navigateByHref(slide.ctaHref, () => {
        const linked = config.catalog.find((p) => p.id === slide.linkedProductId);
        if (linked) {
          handleOpenProductPage(linked);
          return;
        }
        navigateTo('shop');
      });
    },
    [config.catalog, handleOpenProductPage, locale, navigateByHref, navigateTo, trackEvent]
  );

  const handleHeroSecondaryAction = useCallback(
    (slide: HeroSlide) => {
      trackEvent('hero_secondary_click', `Secondary: ${slide.secondaryCtaText[locale]}`, slide.id);
      navigateByHref(slide.secondaryCtaHref, () => {
        document.getElementById('videos')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    },
    [locale, navigateByHref, trackEvent]
  );

  const handleVisualEditSection = useCallback((section: PageSectionInstance) => {
    setSelectedSectionId(section.id);
    const type = String(section.type || '');
    if (type === 'hero') {
      setActiveTab('hero');
      setCustomizerFocus('hero');
    } else if (type === 'categories') {
      setActiveTab('sections');
      setCustomizerFocus('categories');
    } else if (type === 'products' || type === 'product_showcase') {
      setActiveTab('sections');
      setCustomizerFocus('products');
    } else if (type === 'offers' || type === 'offer_banners') {
      setActiveTab('sections');
      setCustomizerFocus('offers');
    } else if (type === 'videos' || type === 'product_videos') {
      setActiveTab('sections');
      setCustomizerFocus('videos');
    } else if (type === 'trust_strip') {
      setActiveTab('sections');
      setCustomizerFocus('trust');
    } else if (type === 'blog' || type === 'blog_articles') {
      setActiveTab('sections');
      setCustomizerFocus('blog');
    } else if (type === 'faq') {
      setActiveTab('sections');
      setCustomizerFocus('faq');
    } else {
      setActiveTab('sections');
      setCustomizerFocus(type || 'sections');
    }
    setDrawerOpen(true);
  }, []);

  const handleVisualLockedAttempt = useCallback(
    (section: PageSectionInstance, actionLabel: string) => {
      pushAlert(
        'warning',
        locale === 'ar' ? 'القسم مقفل حالياً' : 'Section Is Locked',
        locale === 'ar'
          ? `اضغطي على "Unlock" فوق قسم "${section.label.ar}" أولاً لتنفيذ (${actionLabel}).`
          : `Click "Unlock" on "${section.label.en}" first to ${actionLabel}.`,
        3800
      );
    },
    [locale, pushAlert]
  );

  /** Elementor-style Clear Editing — reset one section's style overrides */
  const handleClearSectionEditing = useCallback(
    (sectionId: string) => {
      const target = config.homeSections.find((s) => s.id === sectionId);
      updateConfig(
        (prev) => ({
          ...prev,
          homeSections: prev.homeSections.map((s) =>
            s.id === sectionId
              ? { ...s, style: { paddingY: 'normal', textAlign: 'start' } }
              : s
          ),
        }),
        { label: target ? `Clear: ${target.label.en}` : 'Clear Editing' }
      );
      setSelectedSectionId(null);
      setHasUnpublishedChanges(true);
      pushAlert(
        'success',
        locale === 'ar' ? 'تم مسح التحرير' : 'Editing Cleared',
        locale === 'ar'
          ? 'أُعيد ضبط أنماط القسم المحدد'
          : 'Section style overrides reset to default.',
        2600
      );
    },
    [config.homeSections, locale, pushAlert, updateConfig]
  );

  const handleClearCurrentEditing = useCallback(() => {
    if (selectedSectionId) {
      handleClearSectionEditing(selectedSectionId);
      return;
    }
    setSelectedSectionId(null);
    setCustomizerFocus(null);
    pushAlert(
      'success',
      locale === 'ar' ? 'تم مسح التحرير' : 'Editing Cleared',
      locale === 'ar' ? 'لا يوجد قسم محدد' : 'No section selected — selection cleared.',
      2200
    );
  }, [handleClearSectionEditing, locale, pushAlert, selectedSectionId]);

  // Elementor shortcuts: Ctrl+Z undo · Ctrl+Y / Ctrl+Shift+Z redo
  useEffect(() => {
    if (studioRole === 'customer') return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || target?.isContentEditable) return;
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      const key = e.key.toLowerCase();
      if (key === 'z' && !e.shiftKey) {
        e.preventDefault();
        if (undoTheme()) {
          setHasUnpublishedChanges(true);
          pushAlert('success', locale === 'ar' ? 'تراجع' : 'Undo', locale === 'ar' ? 'تمت استعادة الخطوة السابقة' : 'Restored previous step.', 1600);
        }
        return;
      }
      if (key === 'y' || (key === 'z' && e.shiftKey)) {
        e.preventDefault();
        if (redoTheme()) {
          setHasUnpublishedChanges(true);
          pushAlert('success', locale === 'ar' ? 'إعادة' : 'Redo', locale === 'ar' ? 'تمت إعادة الخطوة' : 'Re-applied next step.', 1600);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [locale, pushAlert, redoTheme, studioRole, undoTheme]);

  const handleVisualToggleLock = useCallback(
    (sectionId: string) => {
      const target = config.homeSections.find((s) => s.id === sectionId);
      if (!target) return;
      const nextLocked = !target.locked;
      updateConfig((prev) => ({
        ...prev,
        homeSections: prev.homeSections.map((s) =>
          s.id === sectionId ? { ...s, locked: nextLocked } : s
        ),
      }));
      setHasUnpublishedChanges(true);
      pushAlert(
        nextLocked ? 'warning' : 'success',
        nextLocked
          ? locale === 'ar'
            ? 'تم قفل القسم'
            : 'Section Locked'
          : locale === 'ar'
            ? 'تم فك قفل القسم'
            : 'Section Unlocked',
        nextLocked
          ? locale === 'ar'
            ? `تم تأمين "${target.label.ar}" ضد التحريك أو الحذف.`
            : `"${target.label.en}" is now protected from moving or deleting.`
          : locale === 'ar'
            ? `يمكنكِ الآن تحريك أو تكرار "${target.label.ar}".`
            : `"${target.label.en}" is unlocked — you can move, duplicate, or delete it.`,
        3000
      );
    },
    [config.homeSections, locale, pushAlert, updateConfig]
  );

  const handleVisualMoveSection = useCallback(
    (sectionId: string, dir: -1 | 1) => {
      const current = config.homeSections.find((s) => s.id === sectionId);
      if (!current) return;
      if (current.locked) {
        handleVisualLockedAttempt(current, dir === -1 ? 'Move Up' : 'Move Down');
        return;
      }
      updateConfig((prev) => {
        const list = [...prev.homeSections];
        const idx = list.findIndex((s) => s.id === sectionId);
        const target = idx + dir;
        if (idx === -1 || target < 0 || target >= list.length) return prev;
        const [moved] = list.splice(idx, 1);
        list.splice(target, 0, moved);
        return { ...prev, homeSections: list };
      });
      setHasUnpublishedChanges(true);
      pushAlert(
        'success',
        locale === 'ar' ? 'تم تغيير ترتيب القسم' : 'Section Moved',
        locale === 'ar'
          ? `تم نقل "${current.label.ar}" ${dir === -1 ? 'للأعلى' : 'للأسفل'} بنجاح.`
          : `Moved "${current.label.en}" ${dir === -1 ? 'up' : 'down'}.`,
        2600
      );
    },
    [config.homeSections, handleVisualLockedAttempt, locale, pushAlert, updateConfig]
  );

  const handleVisualDuplicateSection = useCallback(
    (sectionId: string) => {
      const target = config.homeSections.find((s) => s.id === sectionId);
      if (!target) return;
      if (target.locked) {
        handleVisualLockedAttempt(target, 'Duplicate');
        return;
      }
      const newId = `sec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const clone: PageSectionInstance = {
        ...target,
        id: newId,
        locked: false,
        label: { en: `${target.label.en} (Copy)`, ar: `${target.label.ar} (نسخة)` },
        style: { ...target.style },
        customContent: target.customContent
          ? {
              ...target.customContent,
              heading: { ...target.customContent.heading },
              body: { ...target.customContent.body },
              ctaText: { ...target.customContent.ctaText },
            }
          : undefined,
      };
      updateConfig((prev) => {
        const list = [...prev.homeSections];
        const idx = list.findIndex((s) => s.id === sectionId);
        if (idx === -1) return prev;
        list.splice(idx + 1, 0, clone);
        return { ...prev, homeSections: list };
      });
      setSelectedSectionId(newId);
      setHasUnpublishedChanges(true);
      window.setTimeout(() => {
        document
          .getElementById(`studio-sec-${newId}`)
          ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 100);
      pushAlert(
        'success',
        locale === 'ar' ? 'تم تكرار القسم في صف جديد' : 'Section Duplicated (New Row Added)',
        locale === 'ar'
          ? `تمت إضافة "${clone.label.ar}" مباشرة أسفل القسم الحالي.`
          : `"${clone.label.en}" was inserted as a new row directly below.`,
        3600
      );
    },
    [config.homeSections, handleVisualLockedAttempt, locale, pushAlert, updateConfig]
  );

  const handleVisualCopySection = useCallback(
    (section: PageSectionInstance) => {
      setCopiedSection(section);
      pushAlert(
        'success',
        locale === 'ar' ? 'تم نسخ القسم للحافظة' : 'Section Copied to Clipboard',
        locale === 'ar'
          ? `تم نسخ "${section.label.ar}". اضغطي على "Paste Below" في أي قسم أو "Paste at Bottom".`
          : `Copied "${section.label.en}". Click green "Paste Below" on any unlocked section or "Paste at Bottom".`,
        4200
      );
    },
    [locale, pushAlert]
  );

  const handleVisualPasteAfter = useCallback(
    (sectionId: string) => {
      if (!copiedSection) {
        pushAlert(
          'warning',
          locale === 'ar' ? 'الحافظة فارغة' : 'Clipboard Empty',
          locale === 'ar'
            ? 'اضغطي على زر Copy في أي قسم أولاً.'
            : 'Click Copy on any section first, then click Paste Below.',
          3200
        );
        return;
      }
      if (sectionId !== '__bottom__') {
        const anchor = config.homeSections.find((s) => s.id === sectionId);
        if (anchor?.locked) {
          handleVisualLockedAttempt(anchor, 'Paste Below');
          return;
        }
      }
      const newId = `sec_paste_${Date.now()}`;
      const pasted: PageSectionInstance = {
        ...copiedSection,
        id: newId,
        locked: false,
        label: {
          en: `${copiedSection.label.en} (Pasted)`,
          ar: `${copiedSection.label.ar} (ملصق)`,
        },
        style: { ...copiedSection.style },
        customContent: copiedSection.customContent
          ? {
              ...copiedSection.customContent,
              heading: { ...copiedSection.customContent.heading },
              body: { ...copiedSection.customContent.body },
              ctaText: { ...copiedSection.customContent.ctaText },
            }
          : undefined,
      };
      updateConfig((prev) => {
        const list = [...prev.homeSections];
        if (sectionId === '__bottom__') {
          list.push(pasted);
        } else {
          const idx = list.findIndex((s) => s.id === sectionId);
          list.splice(idx === -1 ? list.length : idx + 1, 0, pasted);
        }
        return { ...prev, homeSections: list };
      });
      setSelectedSectionId(newId);
      setHasUnpublishedChanges(true);
      window.setTimeout(() => {
        document
          .getElementById(`studio-sec-${newId}`)
          ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 100);
      pushAlert(
        'success',
        locale === 'ar' ? 'تم لصق القسم في صف جديد' : 'Section Pasted Successfully',
        locale === 'ar'
          ? `تمت إضافة "${pasted.label.ar}" كصف جديد.`
          : `Inserted "${pasted.label.en}" as a new row.`,
        3600
      );
    },
    [config.homeSections, copiedSection, handleVisualLockedAttempt, locale, pushAlert, updateConfig]
  );

  const handleVisualToggleSection = useCallback(
    (sectionId: string) => {
      const target = config.homeSections.find((s) => s.id === sectionId);
      if (!target) return;
      if (target.locked) {
        handleVisualLockedAttempt(target, 'Hide');
        return;
      }
      const nextVis = !target.visible;
      updateConfig((prev) => ({
        ...prev,
        homeSections: prev.homeSections.map((s) =>
          s.id === sectionId ? { ...s, visible: nextVis } : s
        ),
      }));
      setHasUnpublishedChanges(true);
      pushAlert(
        'success',
        nextVis
          ? locale === 'ar'
            ? 'تم إظهار القسم'
            : 'Section Shown'
          : locale === 'ar'
            ? 'تم إخفاء القسم'
            : 'Section Hidden',
        locale === 'ar'
          ? `يمكنكِ إعادة إظهار "${target.label.ar}" في أي وقت من قائمة Sections.`
          : `"${target.label.en}" is now ${nextVis ? 'visible' : 'hidden'}. Re-enable anytime in Sections tab.`,
        3200
      );
    },
    [config.homeSections, handleVisualLockedAttempt, locale, pushAlert, updateConfig]
  );

  const handleVisualDeleteSection = useCallback(
    (sectionId: string) => {
      const originalIndex = config.homeSections.findIndex((s) => s.id === sectionId);
      const target = originalIndex >= 0 ? config.homeSections[originalIndex] : undefined;
      if (!target) return;
      if (target.locked) {
        handleVisualLockedAttempt(target, 'Delete');
        return;
      }
      if (config.homeSections.length <= 1) {
        pushAlert(
          'warning',
          locale === 'ar' ? 'لا يمكن حذف آخر قسم' : 'Cannot Delete Last Section',
          locale === 'ar'
            ? 'يجب الإبقاء على قسم واحد على الأقل في الصفحة.'
            : 'At least one section must remain on your homepage.',
          2000
        );
        return;
      }

      const localRecord: DeletedSectionRecord = {
        id: `del_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        section: target,
        originalIndex,
        deletedAt: new Date().toISOString(),
      };

      setDeletedSections((prev) => [localRecord, ...prev].slice(0, 50));
      updateConfig((prev) => ({
        ...prev,
        homeSections: prev.homeSections.filter((s) => s.id !== sectionId),
        deletedSectionsHistory: [localRecord, ...(prev.deletedSectionsHistory || [])].slice(0, 50),
      }));
      if (selectedSectionId === sectionId) setSelectedSectionId(null);
      setHasUnpublishedChanges(true);

      // Persist deleted section to Hostinger DB / Laravel API with exact timestamp & original row index
      fetch(apiUrl('/api/theme/deleted-sections'), {
        method: 'POST',
        headers: tenantAuthHeaders(),
        body: JSON.stringify({ section: target, originalIndex }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data && Array.isArray(data.deletedSections)) {
            setDeletedSections(data.deletedSections);
          }
        })
        .catch(() => {});

      pushAlert(
        'success',
        locale === 'ar' ? 'تم حذف القسم وحفظه في السجل' : 'Section Deleted · Saved to History',
        locale === 'ar'
          ? `يمكنكِ استعادة "${target.label.ar}" بالتاريخ والوقت من تبويب Sections.`
          : `"${target.label.en}" saved to Deleted History with timestamp for 1-click restore.`,
        2000
      );
    },
    [
      config.homeSections,
      handleVisualLockedAttempt,
      locale,
      pushAlert,
      selectedSectionId,
      tenantAuthHeaders,
      updateConfig,
    ]
  );

  const handleRestoreDeletedSection = useCallback(
    (record: DeletedSectionRecord) => {
      const restoredId = config.homeSections.some((s) => s.id === record.section.id)
        ? `sec_restored_${Date.now()}`
        : record.section.id;
      const restoredSection: PageSectionInstance = {
        ...record.section,
        id: restoredId,
        visible: true,
        locked: false,
      };

      updateConfig((prev) => {
        const list = [...prev.homeSections];
        const insertAt = Math.max(0, Math.min(list.length, record.originalIndex));
        list.splice(insertAt, 0, restoredSection);
        return {
          ...prev,
          homeSections: list,
          deletedSectionsHistory: (prev.deletedSectionsHistory || []).filter(
            (r) => r.id !== record.id
          ),
        };
      });
      setDeletedSections((prev) => prev.filter((r) => r.id !== record.id));
      setSelectedSectionId(restoredId);
      setHasUnpublishedChanges(true);

      fetch(apiUrl(`/api/theme/deleted-sections/${encodeURIComponent(record.id)}/restore`), {
        method: 'POST',
        headers: tenantAuthHeaders(),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data && Array.isArray(data.deletedSections)) {
            setDeletedSections(data.deletedSections);
          }
        })
        .catch(() => {});

      window.setTimeout(() => {
        document
          .getElementById(`studio-sec-${restoredId}`)
          ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 100);

      pushAlert(
        'success',
        locale === 'ar' ? 'تمت استعادة القسم بنجاح' : 'Section Restored Successfully',
        locale === 'ar'
          ? `تمت إعادة "${restoredSection.label.ar}" إلى موقعه الأصلي.`
          : `Restored "${restoredSection.label.en}" back to row #${record.originalIndex + 1}.`,
        1800
      );
    },
    [config.homeSections, locale, pushAlert, tenantAuthHeaders, updateConfig]
  );

  const handlePurgeDeletedSection = useCallback(
    (recordId: string) => {
      setDeletedSections((prev) => prev.filter((r) => r.id !== recordId));
      updateConfig((prev) => ({
        ...prev,
        deletedSectionsHistory: (prev.deletedSectionsHistory || []).filter(
          (r) => r.id !== recordId
        ),
      }));
      fetch(apiUrl(`/api/theme/deleted-sections/${encodeURIComponent(recordId)}`), {
        method: 'DELETE',
        headers: tenantAuthHeaders(),
      }).catch(() => {});
      pushAlert('success', 'Removed from History', 'Deleted section record cleared.', 1600);
    },
    [pushAlert, tenantAuthHeaders, updateConfig]
  );

  const handleToggleGlobalLock = useCallback(
    (part: 'topBarLocked' | 'headerLocked' | 'footerLocked', label: string) => {
      const nextLocked = !(config.globalLocks?.[part] ?? true);
      updateConfig((prev) => ({
        ...prev,
        globalLocks: {
          ...prev.globalLocks,
          [part]: nextLocked,
        },
      }));
      setHasUnpublishedChanges(true);
      pushAlert(
        nextLocked ? 'warning' : 'success',
        nextLocked ? `${label} Locked` : `${label} Unlocked`,
        nextLocked
          ? `${label} is now locked against accidental edits across all pages.`
          : `${label} unlocked — edits sync globally across all storefront pages.`,
        3000
      );
    },
    [config.globalLocks, pushAlert, updateConfig]
  );

  const handleSlideImpression = useCallback(
    (slide: HeroSlide) => {
      trackEvent('slide_impression', `Viewed: ${slide.title.en}`, slide.id);
    },
    [trackEvent]
  );

  const handleSelectCategory = useCallback(
    (category: FeaturedCategoryItem) => {
      setActiveCategorySlug(category.slug || category.id);
      trackEvent('category_click', `Category: ${category.title[locale]}`);
      // Owner: dedicated category page (subs + products) — not scroll-only shortcut
      navigateTo('category');
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [locale, navigateTo, trackEvent]
  );

  const handleSelectBrand = useCallback(
    (brand: BrandsClientsBrandItem) => {
      if (!brand || brand.id === 'all') {
        setActiveBrandSlug('all');
        setActiveBrandItem(null);
      } else {
        setActiveBrandItem(brand);
        setActiveBrandSlug(brandSlugOf(brand) || brand.id);
        trackEvent('brand_click', `Brand: ${brand.title?.[locale] || brand.id}`);
      }
      setActivePage('brand');
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [locale, trackEvent]
  );

  const handleSelectTrustTemplate = useCallback(
    (template: TrustStripTemplateId) => {
      updateConfig((prev) => ({
        ...prev,
        trustStrip: { ...prev.trustStrip, selectedTemplate: template },
      }));
      setHasUnpublishedChanges(true);
      pushAlert(
        'success',
        locale === 'ar' ? 'تم تبديل تصميم الضمانات' : 'Store Assurances Design Switched',
        template === 'trust_arch_cards'
          ? 'Active: 01 Arch Gallery (5 Photo Cards · Global Theme)'
          : 'Active: 02 Boutique Bag & Feature Strip (Global Theme)',
        2800
      );
    },
    [locale, pushAlert, updateConfig]
  );

  const handleSelectProductTemplate = useCallback(
    (template: ProductShowcaseTemplateId) => {
      updateConfig((prev) => ({
        ...prev,
        productShowcase: { ...prev.productShowcase, selectedTemplate: template },
      }));
      setHasUnpublishedChanges(true);
      pushAlert('success', 'Product Layout Switched', 'Live preview updated immediately.', 2400);
    },
    [pushAlert, updateConfig]
  );

  const handleSelectOfferTemplate = useCallback(
    (template: OfferBannerTemplateId) => {
      updateConfig((prev) => ({
        ...prev,
        offerBanners: { ...prev.offerBanners, selectedTemplate: template },
      }));
      setHasUnpublishedChanges(true);
      pushAlert('success', 'Offer Banner Switched', 'Live preview updated immediately.', 1800);
    },
    [pushAlert, updateConfig]
  );

  const handleSelectFaqTemplate = useCallback(
    (template: FaqTemplateId) => {
      updateConfig((prev) => ({
        ...prev,
        faq: { ...prev.faq, selectedTemplate: template },
      }));
      setHasUnpublishedChanges(true);
      pushAlert(
        'success',
        locale === 'ar' ? 'تم تحديث تصميم الأسئلة الشائعة' : 'FAQ Design Switched',
        template === 'faq_editorial_concierge'
          ? 'Active: 01 Editorial Concierge (Global Theme)'
          : 'Active: 02 Luxury Card Grid (Global Theme)',
        1800
      );
    },
    [locale, pushAlert, updateConfig]
  );

  const handleSelectBlogTemplate = useCallback(
    (template: BlogTemplateId) => {
      updateConfig((prev) => ({
        ...prev,
        blog: { ...prev.blog, selectedTemplate: template },
      }));
      setHasUnpublishedChanges(true);
      pushAlert(
        'success',
        locale === 'ar' ? 'تم تحديث تصميم المجلة' : 'Blog Design Switched',
        template === 'blog_magazine_featured'
          ? 'Active: 01 Magazine Split (Global Theme)'
          : 'Active: 02 Editorial Grid (Global Theme)',
        1800
      );
    },
    [locale, pushAlert, updateConfig]
  );

  const handleSelectOffer = useCallback(
    (offer: OfferBannerItem) => {
      setActiveCategorySlug(offer.targetCategorySlug || 'all');
      if (offer.promoCode) {
        setPendingCouponCode(offer.promoCode);
      }
      trackEvent('offer_click', `Offer: ${offer.title[locale]}`);
      navigateTo('shop');
    },
    [locale, navigateTo, trackEvent]
  );

  const handleApplyPromoCodeGlobal = useCallback(
    (code: string) => {
      const normalized = code.trim().toUpperCase();
      if (!normalized) return;
      setPendingCouponCode(normalized);
      pushAlert(
        'success',
        locale === 'ar' ? `تم تجهيز كود الخصم ${normalized}` : `Promo Code ${normalized} Saved`,
        locale === 'ar'
          ? 'سيتم تطبيقه تلقائياً في صفحة إتمام الطلب.'
          : 'It will be pre-filled and validated automatically at checkout.'
      );
    },
    [locale, pushAlert]
  );

  const handleApplyGiftCardToCheckout = useCallback(
    (code: string) => {
      setPendingGiftCardCode(code.trim().toUpperCase());
      pushAlert(
        'success',
        locale === 'ar' ? 'بطاقة الإهداء جاهزة للدفع' : 'Gift Card Ready at Checkout',
        locale === 'ar'
          ? `تم حفظ البطاقة ${code} لتطبيقها مباشرة في صفحة الدفع.`
          : `Gift Card ${code} has been queued for checkout redemption.`
      );
      navigateTo('checkout');
    },
    [locale, navigateTo, pushAlert]
  );

  const handleSelectVideoTemplate = useCallback(
    (template: ProductVideosTemplateId) => {
      updateConfig((prev) => ({
        ...prev,
        productVideos: { ...prev.productVideos, selectedTemplate: template },
      }));
    },
    [updateConfig]
  );

  const handleSelectDetailTemplate = useCallback(
    (template: ProductDetailTemplateId) => {
      updateConfig((prev) => ({
        ...prev,
        productShowcase: { ...prev.productShowcase, productDetailTemplate: template },
      }));
      pushAlert('success', 'Product Layout Updated', 'Switched Single Product Page design live.');
    },
    [pushAlert, updateConfig]
  );

  const handleUpdateShopConfig = useCallback(
    (patch: Partial<ShopPageConfig>, notice?: string) => {
      updateConfig((prev) => ({
        ...prev,
        shopPage: {
          selectedTemplate: 'shop_luxury_atelier',
          layoutMode: 'sidebar',
          desktopColumns: 3,
          showSearchBox: true,
          showCategoryFilter: true,
          showColorFilter: true,
          showPriceRange: true,
          showInStockToggle: true,
          showGridSwitcher: true,
          ...prev.shopPage,
          ...patch,
        },
      }));
      if (notice) {
        pushAlert('success', 'Shop Page Updated', notice);
      }
    },
    [pushAlert, updateConfig]
  );

  const handleUpdatePdpConfig = useCallback(
    (patch: Partial<ProductDetailConfig>, notice?: string) => {
      updateConfig((prev) => ({
        ...prev,
        productDetail: {
          showMarketingIcons: true,
          showPriceSummaryBox: true,
          showBulkTiers: true,
          showShippingMeter: true,
          showCouponBox: true,
          showSizeGuide: true,
          showCustomNote: true,
          showUpsellBundle: true,
          showReviewsTab: true,
          ...prev.productDetail,
          ...patch,
        },
      }));
      if (notice) {
        pushAlert('success', 'Product Page Updated', notice);
      }
    },
    [pushAlert, updateConfig]
  );

  const handleToggleHideEditBars = useCallback(() => {
    setHideEditBars((prev) => {
      const next = !prev;
      pushAlert(
        'success',
        next ? 'Edit Bars Hidden' : 'Edit Bars Visible',
        next
          ? 'Clean storefront preview active — click Show Bars anytime.'
          : 'Global & section edit toolbars restored.'
      );
      return next;
    });
  }, [pushAlert]);

  const handleViewAllShop = useCallback(() => {
    navigateTo('shop');
  }, [navigateTo]);

  const handleProductAddToCart = useCallback(
    (product: ProductItem, selectedColor?: string, selectedSize?: string, qty = 1) => {
      const variantNote = [selectedColor, selectedSize].filter(Boolean).join(' · ');
      addToCart(
        {
          id: `${product.id}_${selectedColor ?? ''}_${selectedSize ?? ''}`,
          title: product.title,
          subtitle: {
            en: variantNote || product.subtitle.en,
            ar: variantNote || product.subtitle.ar,
          },
          priceSar: product.priceSar,
          image: product.primaryImage,
        },
        qty
      );
      trackEvent('add_to_cart', `Added: ${product.title[locale]} (x${qty})`);
      setCartOpen(true);
      pushAlert(
        'success',
        locale === 'ar' ? 'تمت الإضافة لحقيبة التسوق' : 'Added to Shopping Bag',
        locale === 'ar'
          ? `تمت إضافة "${product.title.ar}" (×${qty})`
          : `"${product.title.en}" (×${qty}) is now in your bag.`,
        3200
      );
    },
    [addToCart, locale, pushAlert, trackEvent]
  );

  const handleBuyNow = useCallback(
    (product: ProductItem, selectedColor?: string, selectedSize?: string, qty = 1) => {
      const variantNote = [selectedColor, selectedSize].filter(Boolean).join(' · ');
      addToCart(
        {
          id: `${product.id}_${selectedColor ?? ''}_${selectedSize ?? ''}`,
          title: product.title,
          subtitle: {
            en: variantNote || product.subtitle.en,
            ar: variantNote || product.subtitle.ar,
          },
          priceSar: product.priceSar,
          image: product.primaryImage,
        },
        qty
      );
      navigateTo('checkout');
      if (!authUser) {
        pushAlert(
          'warning',
          locale === 'ar' ? 'مطلوب تسجيل الدخول لإتمام الطلب' : 'Sign-In Required to Checkout',
          locale === 'ar'
            ? 'لحماية طلباتك ونقاط الولاء، يرجى تسجيل الدخول أو إنشاء حساب مجاني أولاً.'
            : 'For order security and loyalty points, please sign in or create an account to confirm your order.'
        );
      }
    },
    [addToCart, authUser, locale, navigateTo, pushAlert]
  );

  const handleOpenQuickView = useCallback(
    (product: ProductItem) => {
      setQuickViewProduct(product);
      trackEvent('quick_view', `Quick View: ${product.title[locale]}`);
    },
    [locale, trackEvent]
  );

  const handleToggleWishlist = useCallback(
    (product: ProductItem) => {
      const alreadySaved = wishlistIds.includes(product.id);
      toggleWishlist(product.id, product.title[locale]);
      showToast(
        alreadySaved
          ? locale === 'ar'
            ? `تمت إزالة "${product.title.ar}" من المفضلة`
            : `Removed "${product.title.en}" from wishlist`
          : locale === 'ar'
            ? `تم حفظ "${product.title.ar}" في المفضلة`
            : `Saved "${product.title.en}" to wishlist`
      );
    },
    [locale, showToast, toggleWishlist, wishlistIds]
  );

  const handleAskWhatsAppProduct = useCallback(
    (product: ProductItem) => {
      setQuickViewProduct(null);
      setWhatsappInquiryProduct(product);
      trackEvent('whatsapp_product', `WhatsApp SKU: ${product.sku}`);
    },
    [trackEvent]
  );

  const handleNotifyMe = useCallback(
    (product: ProductItem) => {
      registerNotifyMe(product.id, product.title[locale]);
      pushAlert(
        'success',
        locale === 'ar' ? 'تم تفعيل إشعار التوفر' : 'Restock Alert Activated',
        locale === 'ar'
          ? `سنخطرك فور توفر "${product.title.ar}".`
          : `We will notify you immediately when "${product.title.en}" returns.`
      );
    },
    [locale, pushAlert, registerNotifyMe]
  );

  const handleTrackVideoPlay = useCallback(
    (video: LookbookVideoItem) => {
      trackEvent('video_play', `Played: ${video.title[locale]}`);
    },
    [locale, trackEvent]
  );

  const handleCompleteOrder = useCallback(
    (order: CustomerOrder, updatedLoyaltyPoints?: number) => {
      placeOrder(order);
      setServerOrders((prev) => [order, ...prev.filter((o) => o.orderId !== order.orderId)]);
      setLastPlacedOrder(order);
      setTrackingOrderId(order.orderId);
      setPendingCouponCode('');
      setPendingGiftCardCode('');
      if (typeof updatedLoyaltyPoints === 'number') {
        setAuthUser((prev) => (prev ? { ...prev, loyaltyPoints: updatedLoyaltyPoints } : prev));
        setLoyaltyWallet((prev) =>
          prev
            ? {
                ...prev,
                points: updatedLoyaltyPoints,
                sarValue: Math.floor(updatedLoyaltyPoints / 10),
              }
            : null
        );
      }
      if (authToken) {
        refreshAuthData(authToken);
      }
      fetchRecentRealOrders();
      navigateTo('thank_you');
    },
    [authToken, fetchRecentRealOrders, navigateTo, placeOrder, refreshAuthData]
  );

  const handleOpenSearch = useCallback(() => {
    setSearchOpen(true);
    trackEvent('search_open', 'Opened storefront search');
  }, [trackEvent]);

  const handleOpenCart = useCallback(() => {
    setCartOpen(true);
    trackEvent('cart_open', 'Opened shopping bag');
  }, [trackEvent]);

  const handleOpenAccount = useCallback(() => {
    navigateTo('profile');
  }, [navigateTo]);

  const handleDismissTopBar = useCallback(() => setTopBarDismissed(true), []);

  const protectionClasses = [
    config.general.preventTextCopy ? 'protect-text' : '',
    config.general.preventImageDownload ? 'protect-images' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const viewportWrapperClass =
    viewport === 'mobile'
      ? 'mx-auto my-6 w-[390px] max-w-full overflow-hidden rounded-2xl border border-neutral-300 dark:border-neutral-800 shadow-2xl'
      : viewport === 'tablet'
        ? 'mx-auto my-6 w-[768px] max-w-full overflow-hidden rounded-xl border border-neutral-300 dark:border-neutral-800 shadow-xl'
        : 'w-full';

  const activeProduct =
    config.catalog.find((p) => p.id === activeProductId) ?? config.catalog[0];

  const innerPages = (
    <>
              {activePage === 'shop' && (
                <ShopPage
                  config={config}
                  locale={locale}
                  currency={currency}
                  isMobilePreview={isMobilePreview}
                  initialCategorySlug={activeCategorySlug}
                  wishlistIds={wishlistIds}
                  role={studioRole}
                  onUpdateShopConfig={handleUpdateShopConfig}
                  onNavigate={navigateTo}
                  onOpenProduct={handleOpenProductPage}
                  onQuickAdd={handleProductAddToCart}
                  onToggleWishlist={handleToggleWishlist}
                  onAskWhatsApp={handleAskWhatsAppProduct}
                />
              )}

              {activePage === 'category' && (
                <CategoryBrowsePage
                  config={config}
                  locale={locale}
                  currency={currency}
                  categorySlug={activeCategorySlug}
                  wishlistIds={wishlistIds}
                  onNavigate={navigateTo}
                  onSelectSubcategory={(sub) => {
                    setActiveCategorySlug(sub.slug || sub.id);
                    trackEvent('category_click', `Subcategory: ${sub.title[locale]}`);
                  }}
                  onOpenProduct={handleOpenProductPage}
                  onQuickAdd={handleProductAddToCart}
                />
              )}

              {activePage === 'brand' && (
                <BrandBrowsePage
                  config={config}
                  locale={locale}
                  currency={currency}
                  brandSlug={activeBrandSlug}
                  selectedBrand={activeBrandItem}
                  wishlistIds={wishlistIds}
                  onNavigate={navigateTo}
                  onSelectBrand={handleSelectBrand}
                  onOpenProduct={handleOpenProductPage}
                  onQuickAdd={handleProductAddToCart}
                />
              )}

              {activePage === 'product' && activeProduct && (
                <ProductDetailPage
                  key={activeProduct.id}
                  product={activeProduct}
                  config={config}
                  locale={locale}
                  currency={currency}
                  isMobilePreview={isMobilePreview}
                  isWishlisted={wishlistIds.includes(activeProduct.id)}
                  isNotified={notifiedProductIds.includes(activeProduct.id)}
                  role={studioRole}
                  authUser={authUser}
                  initialCouponCode={pendingCouponCode}
                  onNavigate={navigateTo}
                  onOpenProduct={handleOpenProductPage}
                  onAddToCart={handleProductAddToCart}
                  onBuyNow={handleBuyNow}
                  onToggleWishlist={handleToggleWishlist}
                  onAskWhatsApp={handleAskWhatsAppProduct}
                  onNotifyMe={handleNotifyMe}
                  onSelectDetailTemplate={handleSelectDetailTemplate}
                  onUpdatePdpConfig={handleUpdatePdpConfig}
                  onApplyCouponGlobal={(code) => setPendingCouponCode(code)}
                  onNotify={pushAlert}
                />
              )}

              {activePage === 'cart' && (
                <CartPage
                  config={config}
                  locale={locale}
                  currency={currency}
                  isMobilePreview={isMobilePreview}
                  items={cart}
                  onUpdateQty={updateCartQty}
                  onNavigate={navigateTo}
                  onApplyPromoCode={(code) => setPendingCouponCode(code)}
                  onNotify={pushAlert}
                />
              )}

              {activePage === 'checkout' && (
                <CheckoutPage
                  storeId={storeId}
                  config={config}
                  locale={locale}
                  currency={currency}
                  isMobilePreview={isMobilePreview}
                  items={cart}
                  authUser={authUser}
                  authToken={authToken}
                  loyaltyWallet={loyaltyWallet}
                  initialCouponCode={pendingCouponCode}
                  initialGiftCardCode={pendingGiftCardCode}
                  commerceStatus={commerceStatus}
                  onNavigate={navigateTo}
                  onRequireLogin={handleOpenAuthModal}
                  onNotify={pushAlert}
                  onCompleteOrder={handleCompleteOrder}
                />
              )}

              {activePage === 'thank_you' && (
                <ThankYouPage
                  order={lastPlacedOrder}
                  config={config}
                  locale={locale}
                  currency={currency}
                  onNavigate={navigateTo}
                  onTrackOrder={handleTrackOrder}
                />
              )}

              {activePage === 'tracking' && (
                <OrderTrackingPage
                  storeId={storeId}
                  orders={allOrders}
                  initialOrderId={trackingOrderId}
                  config={config}
                  locale={locale}
                  currency={currency}
                  isMobilePreview={isMobilePreview}
                  onNavigate={navigateTo}
                />
              )}

              {activePage === 'profile' && (
                <ProfilePage
                  storeId={storeId}
                  config={config}
                  locale={locale}
                  currency={currency}
                  isMobilePreview={isMobilePreview}
                  orders={allOrders}
                  wishlistIds={wishlistIds}
                  role={studioRole}
                  authUser={authUser}
                  loyaltyWallet={loyaltyWallet}
                  myGiftCards={myGiftCards}
                  onRequireLogin={handleOpenAuthModal}
                  onSignOut={handleSignOut}
                  onUpdateAuthUser={handleUpdateAuthUser}
                  onChangeRole={safeRoleChange}
                  onNavigate={navigateTo}
                  onTrackOrder={handleTrackOrder}
                  onOpenProduct={handleOpenProductPage}
                />
              )}

              {(activePage === 'policy_refund' ||
                activePage === 'policy_privacy' ||
                activePage === 'policy_terms') && (
                <PolicyPage
                  activePolicy={activePage}
                  config={config}
                  locale={locale}
                  onNavigate={navigateTo}
                />
              )}
    </>
  );

  return (
    <div
      className="min-h-screen w-full overflow-x-clip bg-neutral-100 dark:bg-[#090A0B] text-[var(--theme-text)] transition-colors duration-200"
      onErrorCapture={(e) => {
        const el = e.target as HTMLElement | null;
        if (el && el.tagName === 'IMG') {
          const img = el as HTMLImageElement;
          if (img.dataset.fallbackApplied === '1') return;
          img.dataset.fallbackApplied = '1';
          img.src = '/images/souq-placeholder-product.svg';
        }
      }}
    >
      {/* GPU Smooth Scroll Progress Hairline */}
      <SmoothScrollProgress enabled={config.general.enableAnimations} />

      {/* Map quota fallback is handled cleanly inside the Boutique Locator Map section */}

      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:start-2 focus:z-50 focus:rounded-md focus:bg-[var(--theme-primary)] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white"
      >
        {locale === 'ar' ? 'تخطي إلى المحتوى الرئيسي' : 'Skip to main content'}
      </a>

      {/* SaaS Theme Studio Workspace Bar (Preserved Approved UI + Page Switcher + Backup/Restore + Hide Bars) */}
      <StudioBar
        locale={locale}
        viewport={viewport}
        role={studioRole}
        drawerOpen={drawerOpen}
        activeTab={activeTab}
        activePage={activePage}
        publishedVersion={publishedVersion}
        hasUnpublishedChanges={hasUnpublishedChanges}
        revisionsCount={themeRevisions.length}
        liveViewUrl={seliaLiveViewUrl(storeId)}
        hideEditBars={hideEditBars}
        onToggleHideEditBars={handleToggleHideEditBars}
        canUndo={canUndo}
        canRedo={canRedo}
        historyEntries={historyEntries}
        onUndo={() => {
          if (undoTheme()) {
            setHasUnpublishedChanges(true);
            pushAlert(
              'success',
              locale === 'ar' ? 'تراجع' : 'Undo',
              locale === 'ar' ? 'تمت استعادة الخطوة السابقة' : 'Restored previous step.',
              1600
            );
          }
        }}
        onRedo={() => {
          if (redoTheme()) {
            setHasUnpublishedChanges(true);
            pushAlert(
              'success',
              locale === 'ar' ? 'إعادة' : 'Redo',
              locale === 'ar' ? 'تمت إعادة الخطوة' : 'Re-applied next step.',
              1600
            );
          }
        }}
        onJumpHistory={(pastIndex) => {
          if (jumpThemeHistory(pastIndex)) {
            setHasUnpublishedChanges(true);
            pushAlert(
              'success',
              locale === 'ar' ? 'تم الرجوع' : 'History Restored',
              locale === 'ar' ? 'تمت استعادة هذه الخطوة' : 'Jumped to selected history step.',
              1800
            );
          }
        }}
        onClearEditing={handleClearCurrentEditing}
        clearEditingEnabled={Boolean(selectedSectionId)}
        onChangePage={navigateTo}
        onOpenBackupRestore={() => setBackupModalOpen(true)}
        onChangeViewport={setViewport}
        onToggleLocale={toggleLocale}
        onChangeRole={safeRoleChange}
        onOpenCustomizer={(tab) => {
          setActiveTab(tab);
          setDrawerOpen(true);
        }}
        onCloseCustomizer={() => setDrawerOpen(false)}
      />

      {themePack ? (
        <Suspense fallback={<div className="min-h-screen" />}>
          <PackStorefront
            bridge={themePack}
            shop={{ storeId, cart, qty: updateCartQty, clear: clearCart, user: authUser, signIn: handleAuthSuccess, update: handleUpdateAuthUser, logout: handleSignOut }}
            config={config}
            lang={locale}
            isAdmin={isAdminProp}
            page={activePage}
            cartCount={totalCartItems}
            go={navigateTo}
            product={handleOpenProductById}
            add={(line, qty, now) => {
              addToCart(line, qty);
              trackEvent('add_to_cart', `Added: ${line.title[locale]} (x${qty})`);
              if (now) navigateTo('checkout');
            }}
            wish={handleToggleWishlist}
            ask={handleAskWhatsAppProduct}
            wished={wishlistIds}
            productId={activeProduct?.id}
            categoryId={activeCategorySlug}
            category={handleSelectCategory}
            toggleLang={toggleLocale}
          />
        </Suspense>
      ) : (
      <>
      {/* Responsive Storefront Preview Surface — physical pr (not pe) so RTL never leaves a left blank column */}
      <div className={drawerOpen && studioRole !== 'customer' ? 'lg:pr-[410px]' : ''}>
        <div
          data-store-id={storeId}
          data-selia-viewport={viewport}
          dir={locale === 'ar' ? 'rtl' : 'ltr'}
          onContextMenu={(e) => {
            if (config.general.preventImageDownload && (e.target as HTMLElement).tagName === 'IMG') {
              e.preventDefault();
            }
          }}
          className={`${viewportWrapperClass} bg-[var(--theme-bg)] ${protectionClasses}`}
        >
          {!initialBootReady ? (
            <StorefrontBootSkeleton isMobilePreview={isMobilePreview} />
          ) : (
            <>
          {/* 1. Top Announcement Bar (Global Component Lock Bar + Zero Overlap) */}
          {activeDevice.showSections.topBar && (
            <>
              <GlobalComponentStudioBar
                role={studioRole}
                label="Global · Top Announcement Bar"
                locked={config.globalLocks?.topBarLocked ?? true}
                hideControls={hideEditBars}
                onHideAllBars={handleToggleHideEditBars}
                onToggleLock={() => handleToggleGlobalLock('topBarLocked', 'Top Bar')}
                onEdit={() => {
                  setActiveTab('navigation');
                  setCustomizerFocus('topbar');
                  setDrawerOpen(true);
                }}
                onClearEditing={() => {
                  setSelectedSectionId(null);
                  setCustomizerFocus(null);
                  pushAlert(
                    'success',
                    locale === 'ar' ? 'تم مسح التحرير' : 'Editing Cleared',
                    locale === 'ar' ? 'أُلغي تحديد الشريط العلوي' : 'Top Bar editing selection cleared.',
                    2000
                  );
                }}
              />
              <div
                role="presentation"
                className={studioRole !== 'customer' && !hideEditBars ? 'cursor-pointer' : undefined}
                onClick={(e) => {
                  if (studioRole === 'customer' || hideEditBars) return;
                  const t = e.target as HTMLElement | null;
                  if (t?.closest('a,button,input,select,textarea,[role="button"]')) return;
                  setActiveTab('navigation');
                  setCustomizerFocus('topbar');
                  setDrawerOpen(true);
                }}
              >
                <TopBar
                  config={config}
                  locale={locale}
                  currency={currency}
                  isMobilePreview={isMobilePreview}
                  onToggleLocale={toggleLocale}
                  onChangeCurrency={setCurrency}
                  onTrackEvent={trackEvent}
                  dismissed={topBarDismissed}
                  onDismiss={handleDismissTopBar}
                />
              </div>
            </>
          )}

          {/* 2. Storefront Header (Global Component Lock Bar + Zero Overlap) */}
          <GlobalComponentStudioBar
            role={studioRole}
            label="Global · Storefront Header & Navigation"
            locked={config.globalLocks?.headerLocked ?? true}
            hideControls={hideEditBars}
            onHideAllBars={handleToggleHideEditBars}
            onToggleLock={() => handleToggleGlobalLock('headerLocked', 'Header')}
            onEdit={() => {
              setActiveTab('navigation');
              setCustomizerFocus('header');
              setDrawerOpen(true);
            }}
            onClearEditing={() => {
              setSelectedSectionId(null);
              setCustomizerFocus(null);
              pushAlert(
                'success',
                locale === 'ar' ? 'تم مسح التحرير' : 'Editing Cleared',
                locale === 'ar' ? 'أُلغي تحديد الرأس' : 'Header editing selection cleared.',
                2000
              );
            }}
          />
          <div className="relative">
            <div
              role="presentation"
              className={studioRole !== 'customer' && !hideEditBars ? 'cursor-pointer' : undefined}
              onClick={(e) => {
                if (studioRole === 'customer' || hideEditBars) return;
                const t = e.target as HTMLElement | null;
                if (t?.closest('a,button,input,select,textarea,[role="button"]')) return;
                setActiveTab('navigation');
                setCustomizerFocus('header');
                setDrawerOpen(true);
              }}
            >
              <Header
                config={config}
                locale={locale}
                currency={currency}
                isDark={isDark}
                isMobilePreview={isMobilePreview}
                cartCount={totalCartItems}
                activePage={activePage}
                editorTopOffset={
                  studioRole !== 'customer' &&
                  !hideEditBars &&
                  activePage === 'home' &&
                  config.homeSections.find(
                    (s) =>
                      s.visible && (isMobilePreview ? s.visibleMobile : s.visibleDesktop)
                  )?.type === 'hero'
                }
                authUser={authUser}
                onOpenAuth={() => handleOpenAuthModal()}
                onNavigate={navigateTo}
                onToggleLocale={toggleLocale}
                onChangeCurrency={setCurrency}
                onToggleDark={toggleDarkMode}
                onOpenSearch={handleOpenSearch}
                onOpenCart={handleOpenCart}
                onOpenAccount={handleOpenAccount}
                onTrackEvent={trackEvent}
              />
            </div>

            <main id="main-content">
              {activePage === 'home' &&
                config.homeSections.map((section, idx) => {
                  if (!section.visible) return null;
                  if (isMobilePreview && !section.visibleMobile) return null;
                  if (!isMobilePreview && !section.visibleDesktop) return null;

                  let content: React.ReactNode = null;
                  switch (section.type) {
                    case 'hero':
                      if (!activeDevice.showSections.hero) return null;
                      content = (
                        <HeroSlider
                          config={config}
                          locale={locale}
                          currency={currency}
                          isMobilePreview={isMobilePreview}
                          onPrimaryAction={handleHeroPrimaryAction}
                          onSecondaryAction={handleHeroSecondaryAction}
                          onSlideImpression={handleSlideImpression}
                          onQuickAddProduct={handleProductAddToCart}
                          onOpenQuickView={handleOpenQuickView}
                        />
                      );
                      break;
                    case 'trust_strip':
                      if (!activeDevice.showSections.trustStrip) return null;
                      content = (
                        <TrustStrip
                          config={config}
                          locale={locale}
                          isMobilePreview={isMobilePreview}
                          onSelectTemplate={
                            studioRole !== 'customer' && config.general.showDesignSwitchersOnStorefront !== false
                              ? handleSelectTrustTemplate
                              : undefined
                          }
                        />
                      );
                      break;
                    case 'categories':
                      if (!activeDevice.showSections.categories) return null;
                      content = (
                        <FeaturedCategories
                          config={config}
                          locale={locale}
                          currency={currency}
                          isMobilePreview={isMobilePreview}
                          onSelectCategory={handleSelectCategory}
                        />
                      );
                      break;
                    case 'products':
                      if (!activeDevice.showSections.products) return null;
                      content = (
                        <StackedProductShowcases
                          config={config}
                          locale={locale}
                          currency={currency}
                          isMobilePreview={isMobilePreview}
                          activeCategorySlug={activeCategorySlug}
                          onChangeCategorySlug={setActiveCategorySlug}
                          wishlistIds={wishlistIds}
                          notifiedProductIds={notifiedProductIds}
                          onToggleWishlist={handleToggleWishlist}
                          onQuickAdd={handleProductAddToCart}
                          onOpenQuickView={handleOpenQuickView}
                          onOpenProductPage={handleOpenProductPage}
                          onViewAllShop={handleViewAllShop}
                          onSelectTemplate={
                            studioRole !== 'customer' && config.general.showDesignSwitchersOnStorefront !== false
                              ? handleSelectProductTemplate
                              : undefined
                          }
                          onAskWhatsApp={handleAskWhatsAppProduct}
                          onNotifyMe={handleNotifyMe}
                        />
                      );
                      break;
                    case 'offers':
                      if (!activeDevice.showSections.offers) return null;
                      content = (
                        <OfferBanners
                          config={config}
                          locale={locale}
                          isMobilePreview={isMobilePreview}
                          onSelectOffer={handleSelectOffer}
                          onSelectTemplate={
                            studioRole !== 'customer' && config.general.showDesignSwitchersOnStorefront !== false
                              ? handleSelectOfferTemplate
                              : undefined
                          }
                          onApplyPromoCode={handleApplyPromoCodeGlobal}
                        />
                      );
                      break;
                    case 'videos':
                      if (!activeDevice.showSections.videos) return null;
                      content = (
                        <ProductVideos
                          config={config}
                          locale={locale}
                          currency={currency}
                          isMobilePreview={isMobilePreview}
                          wishlistIds={wishlistIds}
                          onToggleWishlist={handleToggleWishlist}
                          onQuickAdd={handleProductAddToCart}
                          onOpenQuickView={handleOpenProductPage}
                          onAskWhatsApp={handleAskWhatsAppProduct}
                          onTrackVideoPlay={handleTrackVideoPlay}
                          onSelectTemplate={
                            studioRole !== 'customer' && config.general.showDesignSwitchersOnStorefront !== false
                              ? handleSelectVideoTemplate
                              : undefined
                          }
                        />
                      );
                      break;
                    case 'gift_cards':
                      if (!activeDevice.showSections.giftCardsLoyalty) return null;
                      content = (
                        <GiftCardsAndLoyaltySection
                          config={config}
                          locale={locale}
                          currency={currency}
                          isMobilePreview={isMobilePreview}
                          authUser={authUser}
                          authToken={authToken}
                          loyaltyWallet={loyaltyWallet}
                          myGiftCards={myGiftCards}
                          onRequireLogin={handleOpenAuthModal}
                          onGiftCardCreated={(card) => setMyGiftCards((prev) => [card, ...prev])}
                          onApplyGiftCardToCheckout={handleApplyGiftCardToCheckout}
                          onNotify={pushAlert}
                        />
                      );
                      break;
                    case 'reviews':
                      if (!activeDevice.showSections.clientsBrands) return null;
                      content = (
                        <LuxuryReviewsSection
                          config={config}
                          locale={locale}
                          isMobilePreview={isMobilePreview}
                          showDesignSwitchers={studioRole !== 'customer'}
                          onSelectProductById={handleOpenProductById}
                        />
                      );
                      break;
                    case 'faq':
                      if (!activeDevice.showSections.clientsBrands) return null;
                      content = (
                        <LuxuryFaqSection
                          config={config}
                          locale={locale}
                          isMobilePreview={isMobilePreview}
                          onSelectTemplate={
                            studioRole !== 'customer' && config.general.showDesignSwitchersOnStorefront !== false
                              ? handleSelectFaqTemplate
                              : undefined
                          }
                          onOpenWhatsApp={() => {
                            if (config.catalog[0]) {
                              setWhatsappInquiryProduct(config.catalog[0]);
                            }
                          }}
                        />
                      );
                      break;
                    case 'blog_articles':
                      if (activeDevice.showSections.blogArticles === false) return null;
                      content = (
                        <BlogArticlesSection
                          config={config}
                          locale={locale}
                          isMobilePreview={isMobilePreview}
                          onSelectTemplate={
                            studioRole !== 'customer' && config.general.showDesignSwitchersOnStorefront !== false
                              ? handleSelectBlogTemplate
                              : undefined
                          }
                          onSelectProductById={handleOpenProductById}
                        />
                      );
                      break;
                    case 'brands_clients':
                      if (!activeDevice.showSections.clientsBrands) return null;
                      content = (
                        <LuxuryBrandsAndClientsSection
                          config={config}
                          locale={locale}
                          isMobilePreview={isMobilePreview}
                          showDesignSwitchers={studioRole !== 'customer'}
                          onSelectBrand={handleSelectBrand}
                        />
                      );
                      break;
                    case 'boutique_map':
                      if (!activeDevice.showSections.clientsBrands) return null;
                      content = (
                        <section
                          id="boutiques"
                          aria-labelledby="boutiques-map-heading"
                          className="perf-section w-full bg-[var(--theme-bg)] py-12 sm:py-16 border-b border-[var(--theme-border)]"
                        >
                          <div className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8">
                            <div className="mb-6">
                              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--theme-primary)] mb-1">
                                {locale === 'ar'
                                  ? 'خريطة فروع المتجر'
                                  : 'Store Location Map'}
                              </p>
                              <h2
                                id="boutiques-map-heading"
                                className="font-theme-display text-2xl sm:text-3xl font-semibold text-[var(--theme-text)]"
                              >
                                {locale === 'ar'
                                  ? 'مواقع فروعنا ومعارضنا'
                                  : 'Find Our Store Locations'}
                              </h2>
                            </div>
                            <BoutiqueLocatorMap
                              locale={locale}
                              useArabicNumerals={config.general.useArabicNumerals}
                              isMobilePreview={isMobilePreview}
                            />
                          </div>
                        </section>
                      );
                      break;
                    case 'custom_editorial':
                      if (!section.customContent) return null;
                      content = (
                        <section className="perf-section w-full py-12 sm:py-16 border-b border-[var(--theme-border)]">
                          <div className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8">
                            <div
                              className={`grid grid-cols-1 ${
                                isMobilePreview ? 'gap-6' : 'md:grid-cols-12 items-center gap-8'
                              }`}
                            >
                              <div className={isMobilePreview ? '' : 'md:col-span-6 space-y-4'}>
                                {section.customContent.badge && (
                                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--theme-primary)]">
                                    {section.customContent.badge}
                                  </p>
                                )}
                                <h2 className="font-theme-display text-2xl sm:text-4xl font-semibold leading-tight">
                                  {section.customContent.heading[locale]}
                                </h2>
                                <p className="text-sm sm:text-base leading-relaxed opacity-80">
                                  {section.customContent.body[locale]}
                                </p>
                                {section.customContent.ctaText[locale]?.trim() && (() => {
                                  const safeCustom = sanitizeSafeHref(section.customContent?.customUrl);
                                  if (safeCustom && isExternalHref(safeCustom)) {
                                    return (
                                      <a
                                        href={safeCustom}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-[var(--theme-primary)] px-6 text-xs sm:text-sm font-semibold text-white hover:brightness-110"
                                      >
                                        {section.customContent.ctaText[locale]}
                                      </a>
                                    );
                                  }
                                  return (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (safeCustom) {
                                          navigateByHref(safeCustom, () =>
                                            navigateTo(section.customContent?.ctaRoute || 'shop')
                                          );
                                        } else {
                                          navigateTo(section.customContent?.ctaRoute || 'shop');
                                        }
                                      }}
                                      className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-[var(--theme-primary)] px-6 text-xs sm:text-sm font-semibold text-white hover:brightness-110 cursor-pointer"
                                    >
                                      {section.customContent.ctaText[locale]}
                                    </button>
                                  );
                                })()}
                              </div>
                              {section.customContent.image && (
                                <div className={isMobilePreview ? '' : 'md:col-span-6'}>
                                  <div className="overflow-hidden rounded-[22px] border border-[var(--theme-border)] shadow-lg aspect-[16/10]">
                                    <img
                                      src={section.customContent.image}
                                      alt={section.customContent.heading[locale]}
                                      referrerPolicy="no-referrer"
                                      loading="lazy"
                                      className="h-full w-full object-cover"
                                    />
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        </section>
                      );
                      break;
                  }

                  if (!content) return null;

                  return (
                    <VisualSectionWrapper
                      key={section.id}
                      section={section}
                      index={idx}
                      total={config.homeSections.length}
                      locale={locale}
                      role={studioRole}
                      hideControls={hideEditBars}
                      isSelected={selectedSectionId === section.id}
                      hasClipboard={Boolean(copiedSection)}
                      clipboardLabel={copiedSection?.label[locale]}
                      defaultAnimation={config.general.defaultSectionAnimation || 'reveal'}
                      animationsEnabled={config.general.enableAnimations}
                      onEdit={handleVisualEditSection}
                      onToggleLock={handleVisualToggleLock}
                      onLockedAttempt={handleVisualLockedAttempt}
                      onMoveUp={(id) => handleVisualMoveSection(id, -1)}
                      onMoveDown={(id) => handleVisualMoveSection(id, 1)}
                      onDuplicate={handleVisualDuplicateSection}
                      onCopy={handleVisualCopySection}
                      onPasteAfter={handleVisualPasteAfter}
                      onHide={handleVisualToggleSection}
                      onDelete={handleVisualDeleteSection}
                      onClearEditing={handleClearSectionEditing}
                    >
                      {content}
                    </VisualSectionWrapper>
                  );
                })}

              {innerPages}
            </main>
          </div>

          {/* Global Storefront Footer (Global Component Lock Bar + Zero Overlap) */}
          <GlobalComponentStudioBar
            role={studioRole}
            label="Global · Storefront Footer"
            locked={config.globalLocks?.footerLocked ?? true}
            hideControls={hideEditBars}
            onHideAllBars={handleToggleHideEditBars}
            onToggleLock={() => handleToggleGlobalLock('footerLocked', 'Footer')}
            onEdit={() => {
              setActiveTab('navigation');
              setCustomizerFocus('footer');
              setDrawerOpen(true);
            }}
            onClearEditing={() => {
              setSelectedSectionId(null);
              setCustomizerFocus(null);
              pushAlert(
                'success',
                locale === 'ar' ? 'تم مسح التحرير' : 'Editing Cleared',
                locale === 'ar' ? 'أُلغي تحديد التذييل' : 'Footer editing selection cleared.',
                2000
              );
            }}
          />
          <div
            role="presentation"
            className={studioRole !== 'customer' && !hideEditBars ? 'cursor-pointer' : undefined}
            onClick={(e) => {
              if (studioRole === 'customer' || hideEditBars) return;
              const t = e.target as HTMLElement | null;
              if (t?.closest('a,button,input,select,textarea,[role="button"]')) return;
              setActiveTab('navigation');
              setCustomizerFocus('footer');
              setDrawerOpen(true);
            }}
          >
            <StorefrontFooterShell
              config={config}
              locale={locale}
              currency={currency}
              topBarHidden={!config.topBar.enabled || topBarDismissed || !activeDevice.showSections.topBar}
              isMobilePreview={isMobilePreview}
              onNavigate={navigateTo}
              onToggleLocale={toggleLocale}
              onChangeCurrency={setCurrency}
            />
          </div>
            </>
          )}
        </div>
      </div>
      </>
      )}

      {/* Persistent Floating Clipboard Action Banner when a Section is Copied */}
      {copiedSection && studioRole !== 'customer' && (
        <div
          dir="ltr"
          role="region"
          aria-label="Copied section clipboard"
          className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 flex flex-wrap items-center gap-2.5 rounded-xl border border-emerald-400/70 bg-neutral-950/95 px-4 py-2.5 text-xs text-white shadow-2xl backdrop-blur-md max-w-[92vw]"
        >
          <span className="inline-flex h-2 w-2 rounded-full bg-emerald-400 shrink-0" />
          <div className="min-w-0">
            <p className="font-semibold truncate max-w-[220px] sm:max-w-[300px]">
              Copied: {copiedSection.label[locale]}
            </p>
            <p className="text-[10px] text-neutral-300">
              Click green &quot;Paste Below&quot; on any unlocked section, or paste at bottom
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleVisualPasteAfter('__bottom__')}
            className="inline-flex h-7 items-center gap-1.5 rounded-lg bg-emerald-500 px-3 text-[11px] font-semibold text-neutral-950 hover:bg-emerald-400 cursor-pointer shrink-0"
          >
            <ClipboardPaste className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Paste at Bottom</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setCopiedSection(null);
              pushAlert('warning', 'Clipboard Cleared', 'Copied section cleared from clipboard.', 2200);
            }}
            aria-label="Clear copied section"
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/15 text-neutral-300 hover:bg-white/10 cursor-pointer shrink-0"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Animated Color-Coded Popup Alerts (Green Success / Red Error / Orange Warning) */}
      <PopupAlertStack alerts={alerts} onDismiss={dismissAlert} />

      {/* Live Homepage Recent Orders Popup (Last 3 Real DB Orders ONLY — Zero Fake Data) */}
      <RecentOrdersLivePopup
        recentOrders={recentRealOrders}
        config={config}
        locale={locale}
        isHomePage={activePage === 'home'}
        onOpenProduct={handleOpenProductPage}
      />

      {/* Conditionally Mounted High-Security Auth Modal */}
      {authModalOpen && (
        <LuxuryAuthModal
          open={authModalOpen}
          storeId={storeId}
          onClose={() => {
            setAuthModalOpen(false);
            setAuthReasonNotice(undefined);
          }}
          locale={locale}
          reasonNotice={authReasonNotice}
          onAuthSuccess={handleAuthSuccess}
          onNotify={pushAlert}
        />
      )}

      {/* Conditionally Mounted Overlays (Zero Idle DOM Overhead) */}
      {quickViewProduct && (
        <ProductQuickViewModal
          key={quickViewProduct.id}
          product={quickViewProduct}
          config={config}
          locale={locale}
          currency={currency}
          isNotified={notifiedProductIds.includes(quickViewProduct.id)}
          onClose={() => setQuickViewProduct(null)}
          onAddToCart={handleProductAddToCart}
          onOpenProductPage={handleOpenProductPage}
          onAskWhatsApp={handleAskWhatsAppProduct}
          onNotifyMe={handleNotifyMe}
        />
      )}

      {searchOpen && (
        <SearchModal
          open={searchOpen}
          onClose={() => setSearchOpen(false)}
          config={config}
          locale={locale}
          currency={currency}
          onSelectProduct={(product) => {
            trackEvent('search_select', `Search: ${product.title[locale]}`);
            handleOpenProductPage(product);
          }}
        />
      )}

      {cartOpen && (
        <CartDrawer
          open={cartOpen}
          onClose={() => setCartOpen(false)}
          config={config}
          locale={locale}
          currency={currency}
          items={cart}
          onUpdateQty={updateCartQty}
          onViewFullCart={() => navigateTo('cart')}
          onCheckoutNotice={() => {
            trackEvent('checkout_click', 'Proceeded to Checkout');
            setCartOpen(false);
            navigateTo('checkout');
          }}
        />
      )}

      {accountOpen && (
        <AccountModal
          open={accountOpen}
          onClose={() => setAccountOpen(false)}
          locale={locale}
          role={studioRole}
          onChangeRole={safeRoleChange}
        />
      )}

      {/* Store AI concierge — locale-isolated · merchant catalog context · hide via Customize */}
      <AiSupportChat
        config={config}
        locale={locale}
        currency={currency}
        orders={allOrders}
        storeId={storeId}
      />

      {/* Configurable WhatsApp Concierge / Custom Action Link */}
      <WhatsAppConcierge
        config={config}
        locale={locale}
        currency={currency}
        inquiryProduct={whatsappInquiryProduct}
        onClearInquiry={() => setWhatsappInquiryProduct(null)}
        onTrackOpen={() => trackEvent('whatsapp_open', 'Opened WhatsApp Concierge')}
        onNavigateHref={(href) => navigateByHref(href, () => navigateTo('shop'))}
      />

      {/* Conditionally Mounted SaaS Theme Customizer Drawer (Lazy-loaded for Merchant Admin ONLY) */}
      {drawerOpen && studioRole !== 'customer' && (
        <Suspense fallback={null}>
          <ThemeCustomizerDrawer
            open={drawerOpen}
            activeTab={activeTab}
            onChangeTab={setActiveTab}
            onClose={() => setDrawerOpen(false)}
            config={config}
            storeId={storeId}
            focusBlock={customizerFocus}
            updateConfig={(updater) => {
              updateConfig(updater);
              setHasUnpublishedChanges(true);
            }}
            locale={locale}
            isDark={isDark}
            role={studioRole}
            analytics={analytics}
            webVitals={webVitals}
            commerceStatus={commerceStatus}
            selectedSectionId={selectedSectionId}
            onSelectSection={setSelectedSectionId}
            hasClipboard={Boolean(copiedSection)}
            clipboardLabel={copiedSection?.label[locale]}
            deletedSections={deletedSections}
            onCopySection={handleVisualCopySection}
            onPasteAtBottom={() => handleVisualPasteAfter('__bottom__')}
            onDeleteSection={handleVisualDeleteSection}
            onRestoreDeletedSection={handleRestoreDeletedSection}
            onPurgeDeletedSection={handlePurgeDeletedSection}
            onSwitchViewport={setViewport}
            onResetAnalytics={() => {
              resetAnalytics();
              pushAlert('success', 'Analytics Reset', 'Session telemetry counters cleared.', 2600);
            }}
            onResetTheme={() => {
              resetThemeDefaults();
              setHasUnpublishedChanges(true);
              pushAlert(
                'success',
                'Theme Defaults Restored',
                'Restored default Selia theme schema. Click Save Draft or Publish to persist.',
                3600
              );
            }}
            onImportJson={(raw) => {
              const ok = importThemeJson(raw);
              if (ok) {
                setHasUnpublishedChanges(true);
                pushAlert('success', 'Theme JSON Imported', 'Preview updated immediately.', 3400);
              } else {
                pushAlert('error', 'Invalid Theme JSON', 'File format is not a valid theme backup.', 3800);
              }
              return ok;
            }}
            onNotify={pushAlert}
            onSaveDraft={handleSaveDraftToDb}
            onPublishLive={() => handlePublishLiveToDb()}
            saveBusy={backupBusy}
            hasUnpublishedChanges={hasUnpublishedChanges}
          />
        </Suspense>
      )}

      {/* Conditionally Mounted Backup, Restore & Live Publishing Center (Lazy-loaded for Merchant Admin ONLY) */}
      {backupModalOpen && studioRole !== 'customer' && (
        <Suspense fallback={null}>
          <BackupRestoreModal
            open={backupModalOpen}
            onClose={() => setBackupModalOpen(false)}
            locale={locale}
            config={config}
            dbEngine={themeDbEngine}
            hostingerConnected={themeHostingerConnected}
            publishedVersion={publishedVersion}
            hasUnpublishedChanges={hasUnpublishedChanges}
            busy={backupBusy}
            revisions={themeRevisions}
            onSaveDraft={handleSaveDraftToDb}
            onPublishLive={handlePublishLiveToDb}
            onCreateBackup={handleCreateBackupCheckpoint}
            onRestoreRevision={handleRestoreRevisionFromDb}
            onDeleteRevision={handleDeleteRevisionFromDb}
            onImportJson={(raw) => {
              const ok = importThemeJson(raw);
              if (ok) {
                setHasUnpublishedChanges(true);
                pushAlert(
                  'success',
                  locale === 'ar' ? 'تم استيراد ملف النسخة الاحتياطية' : 'JSON Backup Imported',
                  locale === 'ar'
                    ? 'يمكنكِ معاينة التغييرات الآن ثم الضغط على نشر.'
                    : 'Preview your restored layout and click Publish Live when ready.'
                );
              } else {
                pushAlert(
                  'error',
                  locale === 'ar' ? 'ملف غير صالح' : 'Invalid Backup File',
                  locale === 'ar'
                    ? 'تأكدي من اختيار ملف JSON صحيح خاص بمتجر سيليا.'
                    : 'Please choose a valid Selia Theme JSON backup file.'
                );
              }
              return ok;
            }}
            onResetDefaults={() => {
              resetThemeDefaults();
              setHasUnpublishedChanges(true);
            }}
          />
        </Suspense>
      )}

      {/* Feedback Toast */}
      {lastSavedNotice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full bg-neutral-900 dark:bg-white px-4 py-2.5 text-xs font-medium text-white dark:text-neutral-950 shadow-lg whitespace-nowrap"
        >
          {lastSavedNotice}
        </div>
      )}
    </div>
  );
}
