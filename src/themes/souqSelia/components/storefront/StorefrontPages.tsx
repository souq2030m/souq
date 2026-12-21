import React, { memo, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BadgeCheck,
  Bell,
  Box,
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  Crown,
  FileText,
  Gift,
  Grid2x2,
  Grid3x3,
  Heart,
  Layers,
  LayoutGrid,
  List,
  Lock,
  LogOut,
  MapPin,
  MessageSquare,
  Minus,
  Package,
  PanelLeft,
  Play,
  Plus,
  Receipt,
  RefreshCw,
  Rotate3d,
  Ruler,
  Search,
  Settings,
  Share2,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Star,
  Tag,
  Truck,
  User,
  X,
  Zap,
  ZoomIn,
} from 'lucide-react';
import {
  calculateShippingRates,
  createStorefrontOrder,
  fetchShipping,
} from '../../../../api/tenantApi';
import {
  AuthUser,
  CartItem,
  CommerceApiStatus,
  CurrencyCode,
  CustomerOrder,
  Locale,
  LoyaltyWalletData,
  PaymentMethodId,
  ProductDetailConfig,
  ProductDetailTemplateId,
  ProductItem,
  RealGiftCard,
  ShopPageConfig,
  StorePageRoute,
  ThemeConfig,
  UserRole,
} from '../../types/theme';
import { formatCurrency, formatNumerals } from '../../utils/formatters';
import { productsForCategoryPage } from '../../utils/featuredCategoryRail';
import { markStorefrontCheckoutReturn } from '../../../../utils/storefrontCheckoutDraft';
import { BoutiqueLocatorMap } from './BoutiqueLocatorMap';
import { PaymentAndCarrierBadges, WhatsAppBrandIcon } from './BrandIconsAndClients';
import type { PopupAlertVariant } from './LuxuryAlertPopups';

const PAGE_EASE = [0.22, 1, 0.36, 1] as const;

function seliaStoreName(config: ThemeConfig, locale: Locale): string {
  const raw = String(config.identity?.storeName?.[locale] || config.identity?.storeName?.en || '').trim();
  return raw || (locale === 'ar' ? 'المتجر' : 'Store');
}

/* Shared luxury page breadcrumb header */
function PageHeaderBar({
  locale,
  title,
  subtitle,
  onNavigate,
}: {
  locale: Locale;
  title: string;
  subtitle?: string;
  onNavigate: (route: StorePageRoute) => void;
}) {
  const BackArrow = locale === 'ar' ? ArrowRight : ArrowLeft;
  return (
    <div className="border-b border-[var(--theme-border)] bg-[var(--theme-bg-secondary)]/70">
      <div className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8 py-7 sm:py-9">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--theme-text-muted)] hover:text-[var(--theme-primary)] mb-3 cursor-pointer"
        >
          <BackArrow className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{locale === 'ar' ? 'العودة للرئيسية' : 'Back to Storefront'}</span>
        </button>
        <h1 className="font-theme-display text-3xl sm:text-4xl font-semibold text-[var(--theme-text)] tracking-tight">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-1.5 text-xs sm:text-sm text-[var(--theme-text-muted)] max-w-2xl">
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
 * 1. SHOP / CATALOG PAGE (2 DESIGNS: CLASSIC GRID + MODERN LUXURY ATELIER)
 *    Full Sidebar / No-Sidebar + Color, Price Range, Search, Stock & Grid ON/OFF
 * ========================================================================== */
const DEFAULT_SHOP_CFG: ShopPageConfig = {
  selectedTemplate: 'shop_luxury_atelier',
  layoutMode: 'sidebar',
  desktopColumns: 3,
  showSearchBox: true,
  showCategoryFilter: true,
  showColorFilter: true,
  showPriceRange: true,
  showInStockToggle: true,
  showGridSwitcher: true,
};

export const ShopPage: React.FC<{
  config: ThemeConfig;
  locale: Locale;
  currency: CurrencyCode;
  isMobilePreview: boolean;
  initialCategorySlug: string;
  wishlistIds: string[];
  role?: UserRole;
  onUpdateShopConfig?: (patch: Partial<ShopPageConfig>, notice?: string) => void;
  onNavigate: (route: StorePageRoute) => void;
  onOpenProduct: (product: ProductItem) => void;
  onQuickAdd: (product: ProductItem, color?: string, size?: string) => void;
  onToggleWishlist: (product: ProductItem) => void;
  onAskWhatsApp: (product: ProductItem) => void;
}> = memo(function ShopPage({
  config,
  locale,
  currency,
  isMobilePreview,
  initialCategorySlug,
  wishlistIds,
  role = 'customer',
  onUpdateShopConfig,
  onNavigate,
  onOpenProduct,
  onQuickAdd,
  onToggleWishlist,
  onAskWhatsApp,
}) {
  const { general, whatsapp, catalog, featuredCategories, identity } = config;
  const shopCfg: ShopPageConfig = { ...DEFAULT_SHOP_CFG, ...config.shopPage };
  const shopStoreName = seliaStoreName(config, locale);
  const shopTagline = String(identity?.tagline?.[locale] || identity?.tagline?.en || '').trim();

  const catalogMaxPrice = useMemo(
    () => Math.max(500, ...catalog.map((p) => p.priceSar)),
    [catalog]
  );

  const [catSlug, setCatSlug] = useState(initialCategorySlug || 'all');
  const [query, setQuery] = useState('');
  const [selectedColorHex, setSelectedColorHex] = useState<string>('all');
  const [maxPriceSar, setMaxPriceSar] = useState<number | null>(null);
  const priceCeiling = maxPriceSar ?? catalogMaxPrice;
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc' | 'rating'>('featured');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [colsOverride, setColsOverride] = useState<2 | 3 | 4 | null>(null);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  const activeCols = colsOverride ?? shopCfg.desktopColumns;
  const isLuxuryDesign = shopCfg.selectedTemplate === 'shop_luxury_atelier';
  const showSidebar = shopCfg.layoutMode === 'sidebar' && !isMobilePreview;

  // Unique color swatches extracted across the real catalog
  const allColors = useMemo(() => {
    const map = new Map<string, { hex: string; name: { en: string; ar: string } }>();
    catalog.forEach((p) => {
      (p.colors ?? []).forEach((c) => {
        if (!map.has(c.hex.toLowerCase())) {
          map.set(c.hex.toLowerCase(), { hex: c.hex, name: c.name });
        }
      });
    });
    return Array.from(map.values());
  }, [catalog]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = catalog.filter((p) => {
      if (shopCfg.showCategoryFilter && catSlug !== 'all') {
        const allowed = productsForCategoryPage(catalog, featuredCategories.items, catSlug);
        if (!allowed.some((row) => row.id === p.id)) return false;
      }
      if (shopCfg.showInStockToggle && inStockOnly && !p.inStock) return false;
      if (shopCfg.showColorFilter && selectedColorHex !== 'all') {
        const hasColor = (p.colors ?? []).some((c) => c.hex.toLowerCase() === selectedColorHex.toLowerCase());
        if (!hasColor) return false;
      }
      if (shopCfg.showPriceRange && p.priceSar > priceCeiling) return false;
      if (shopCfg.showSearchBox && q) {
        return (
          p.title.en.toLowerCase().includes(q) ||
          p.title.ar.includes(query.trim()) ||
          p.sku.toLowerCase().includes(q) ||
          p.categoryLabel.en.toLowerCase().includes(q)
        );
      }
      return true;
    });
    if (sortBy === 'price_asc') return [...list].sort((a, b) => a.priceSar - b.priceSar);
    if (sortBy === 'price_desc') return [...list].sort((a, b) => b.priceSar - a.priceSar);
    if (sortBy === 'rating') return [...list].sort((a, b) => b.rating - a.rating);
    return list;
  }, [
    catalog,
    catSlug,
    featuredCategories.items,
    inStockOnly,
    priceCeiling,
    query,
    selectedColorHex,
    shopCfg.showCategoryFilter,
    shopCfg.showColorFilter,
    shopCfg.showInStockToggle,
    shopCfg.showPriceRange,
    shopCfg.showSearchBox,
    sortBy,
  ]);

  const hasActiveFilters =
    catSlug !== 'all' ||
    selectedColorHex !== 'all' ||
    (maxPriceSar !== null && maxPriceSar < catalogMaxPrice) ||
    inStockOnly ||
    query.trim().length > 0;

  const resetAllFilters = () => {
    setCatSlug('all');
    setSelectedColorHex('all');
    setMaxPriceSar(null);
    setInStockOnly(false);
    setQuery('');
  };

  const gridColsClass =
    viewMode === 'list'
      ? 'grid-cols-1 gap-4'
      : isMobilePreview
        ? 'grid-cols-1 gap-4'
        : activeCols === 2
          ? 'grid-cols-1 sm:grid-cols-2 gap-6'
          : activeCols === 4
            ? 'grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-5'
            : 'grid-cols-2 lg:grid-cols-3 gap-6';

  const renderFilterControlsBody = () => (
    <div className="space-y-6">
      {/* Search Box */}
      {shopCfg.showSearchBox && (
        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--theme-text-muted)] mb-2">
            {locale === 'ar' ? 'بحث في المتجر' : 'Search store'}
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--theme-text-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={locale === 'ar' ? 'ابحثي بالاسم أو الرمز...' : 'Search name or SKU...'}
              className="w-full min-h-[40px] rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] ps-9 pe-3 text-xs text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-primary)]"
            />
          </div>
        </div>
      )}

      {/* Categories */}
      {shopCfg.showCategoryFilter && (
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--theme-text-muted)] mb-2.5">
            {locale === 'ar' ? 'الأقسام' : 'Categories'}
          </p>
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => setCatSlug('all')}
              className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                catSlug === 'all'
                  ? 'bg-[var(--theme-primary)] text-white font-semibold'
                  : 'text-[var(--theme-text)] hover:bg-[var(--theme-bg-secondary)]'
              }`}
            >
              <span>{locale === 'ar' ? 'جميع المنتجات' : 'All products'}</span>
              <span className="font-theme-mono text-[11px] opacity-80 tabular-nums">
                {formatNumerals(catalog.length, general.useArabicNumerals)}
              </span>
            </button>
            {featuredCategories.items.map((c) => {
              const count = productsForCategoryPage(catalog, featuredCategories.items, c.slug || c.id).length;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCatSlug(c.slug)}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                    catSlug === c.slug
                      ? 'bg-[var(--theme-primary)] text-white font-semibold'
                      : 'text-[var(--theme-text)] hover:bg-[var(--theme-bg-secondary)]'
                  }`}
                >
                  <span className="truncate">{c.title[locale]}</span>
                  <span className="font-theme-mono text-[11px] opacity-80 tabular-nums">
                    {formatNumerals(count, general.useArabicNumerals)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Color Swatch Filter */}
      {shopCfg.showColorFilter && allColors.length > 0 && (
        <div className="pt-4 border-t border-[var(--theme-border)]">
          <div className="flex items-center justify-between mb-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--theme-text-muted)]">
              {locale === 'ar' ? 'اللون' : 'Color Palette'}
            </p>
            {selectedColorHex !== 'all' && (
              <button
                type="button"
                onClick={() => setSelectedColorHex('all')}
                className="text-[10.5px] font-semibold text-[var(--theme-primary)] hover:underline cursor-pointer"
              >
                {locale === 'ar' ? 'الكل' : 'Clear'}
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {allColors.map((col) => {
              const active = selectedColorHex.toLowerCase() === col.hex.toLowerCase();
              return (
                <button
                  key={col.hex}
                  type="button"
                  title={col.name[locale]}
                  aria-label={col.name[locale]}
                  onClick={() => setSelectedColorHex(active ? 'all' : col.hex)}
                  className={`h-7 w-7 rounded-full border-2 p-0.5 transition-transform cursor-pointer ${
                    active ? 'border-[var(--theme-primary)] scale-110' : 'border-transparent hover:scale-105'
                  }`}
                >
                  <span
                    className="block h-full w-full rounded-full border border-black/15"
                    style={{ backgroundColor: col.hex }}
                  />
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Price Range Filter */}
      {shopCfg.showPriceRange && (
        <div className="pt-4 border-t border-[var(--theme-border)]">
          <div className="flex items-center justify-between mb-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--theme-text-muted)]">
              {locale === 'ar' ? 'نطاق السعر' : 'Price Limit'}
            </p>
            <span className="font-theme-mono text-xs font-semibold text-[var(--theme-primary)] tabular-nums">
              {formatCurrency(priceCeiling, currency, locale, general.useArabicNumerals)}
            </span>
          </div>
          <input
            type="range"
            min={250}
            max={catalogMaxPrice}
            step={50}
            value={priceCeiling}
            onChange={(e) => setMaxPriceSar(Number(e.target.value))}
            className="w-full accent-[var(--theme-primary)] cursor-pointer"
          />
          <div className="mt-1.5 flex items-center justify-between font-theme-mono text-[10px] text-[var(--theme-text-muted)] tabular-nums">
            <span>{formatCurrency(250, currency, locale, general.useArabicNumerals)}</span>
            <span>{formatCurrency(catalogMaxPrice, currency, locale, general.useArabicNumerals)}</span>
          </div>
        </div>
      )}

      {/* In-Stock Toggle */}
      {shopCfg.showInStockToggle && (
        <div className="pt-4 border-t border-[var(--theme-border)]">
          <label className="flex items-center justify-between gap-2 text-xs font-medium text-[var(--theme-text)] cursor-pointer">
            <span>{locale === 'ar' ? 'المتوفر للشحن الفوري فقط' : 'In Stock Ready to Ship'}</span>
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => setInStockOnly(e.target.checked)}
              className="h-4 w-4 accent-[var(--theme-primary)] cursor-pointer"
            />
          </label>
        </div>
      )}

      {hasActiveFilters && (
        <button
          type="button"
          onClick={resetAllFilters}
          className="w-full min-h-[38px] rounded-xl border border-[var(--theme-border)] text-xs font-semibold text-[var(--theme-text)] hover:border-[var(--theme-primary)] hover:text-[var(--theme-primary)] transition-colors cursor-pointer"
        >
          {locale === 'ar' ? 'إعادة ضبط جميع الفلاتر' : 'Reset All Filters'}
        </button>
      )}
    </div>
  );

  return (
    <div className="min-h-[70vh] bg-[var(--theme-bg)]">
      <PageHeaderBar
        locale={locale}
        title={shopStoreName}
        subtitle={
          shopTagline ||
          (locale === 'ar'
            ? 'منتجات هذا المتجر من الكتالوج الحقيقي.'
            : 'Products from this store catalog.')
        }
        onNavigate={onNavigate}
      />

      {/* Merchant Live Shop Layout & Filter ON/OFF Controls Strip */}
      {role !== 'customer' && onUpdateShopConfig && (
        <div
          dir="ltr"
          className="border-b border-[var(--theme-border)] bg-[var(--theme-bg-secondary)]/85 px-4 sm:px-6 lg:px-8 py-2.5 text-[11px]"
        >
          <div className="mx-auto max-w-[1380px] flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-semibold text-[var(--theme-text)] me-1">Shop Design:</span>
              <button
                type="button"
                onClick={() =>
                  onUpdateShopConfig(
                    { selectedTemplate: 'shop_classic_grid' },
                    'Shop Design 01: Classic Grid active.'
                  )
                }
                className={`rounded-md px-2.5 py-1 font-semibold cursor-pointer ${
                  !isLuxuryDesign
                    ? 'bg-[var(--theme-primary)] text-white'
                    : 'border border-[var(--theme-border)] bg-[var(--theme-header-bg)] text-[var(--theme-text)]'
                }`}
              >
                01 Classic Grid
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateShopConfig(
                    { selectedTemplate: 'shop_luxury_atelier' },
                    'Shop Design 02: Modern Luxury Atelier active.'
                  )
                }
                className={`rounded-md px-2.5 py-1 font-semibold cursor-pointer ${
                  isLuxuryDesign
                    ? 'bg-[var(--theme-primary)] text-white'
                    : 'border border-[var(--theme-border)] bg-[var(--theme-header-bg)] text-[var(--theme-text)]'
                }`}
              >
                02 Modern Luxury
              </button>

              <span className="mx-1 opacity-30">|</span>
              <button
                type="button"
                onClick={() =>
                  onUpdateShopConfig(
                    { layoutMode: shopCfg.layoutMode === 'sidebar' ? 'no_sidebar' : 'sidebar' },
                    shopCfg.layoutMode === 'sidebar' ? 'Switched to Full-Width (No Sidebar).' : 'Switched to Sidebar Filters.'
                  )
                }
                className="inline-flex items-center gap-1 rounded-md border border-[var(--theme-border)] bg-[var(--theme-header-bg)] px-2.5 py-1 font-semibold text-[var(--theme-text)] hover:border-[var(--theme-primary)] cursor-pointer"
              >
                <PanelLeft className="h-3 w-3 text-[var(--theme-primary)]" aria-hidden="true" />
                <span>{shopCfg.layoutMode === 'sidebar' ? 'Sidebar: ON' : 'No Sidebar'}</span>
              </button>
            </div>

            {/* Individual Filter ON/OFF Chips */}
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { key: 'showSearchBox', label: 'Search' },
                  { key: 'showColorFilter', label: 'Colors' },
                  { key: 'showPriceRange', label: 'Price Range' },
                  { key: 'showCategoryFilter', label: 'Categories' },
                  { key: 'showInStockToggle', label: 'Stock' },
                  { key: 'showGridSwitcher', label: 'Grid' },
                ] as const
              ).map((toggle) => {
                const enabled = shopCfg[toggle.key];
                return (
                  <button
                    key={toggle.key}
                    type="button"
                    onClick={() =>
                      onUpdateShopConfig(
                        { [toggle.key]: !enabled },
                        `${toggle.label} filter turned ${!enabled ? 'ON' : 'OFF'}.`
                      )
                    }
                    className={`rounded-md border px-2 py-1 text-[10.5px] font-semibold transition-colors cursor-pointer ${
                      enabled
                        ? 'border-emerald-500/45 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                        : 'border-[var(--theme-border)] bg-[var(--theme-header-bg)] text-[var(--theme-text-muted)] line-through opacity-75'
                    }`}
                  >
                    {toggle.label}: {enabled ? 'ON' : 'OFF'}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <div className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8 py-8">
        {/* Top Utility Toolbar (Sort, Grid Switcher, Mobile Filter Trigger, & Compact No-Sidebar Filters) */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-5 mb-7 border-b border-[var(--theme-border)]">
          <div className="flex flex-wrap items-center gap-2.5">
            {(isMobilePreview || shopCfg.layoutMode === 'no_sidebar') && (
              <button
                type="button"
                onClick={() => setMobileFilterOpen((o) => !o)}
                className="inline-flex min-h-[38px] items-center gap-2 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-header-bg)] px-3.5 text-xs font-semibold text-[var(--theme-text)] hover:border-[var(--theme-primary)] cursor-pointer"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--theme-primary)]" aria-hidden="true" />
                <span>{locale === 'ar' ? 'الفلاتر المتقدمة' : 'Filters'}</span>
              </button>
            )}

            <p className="text-xs text-[var(--theme-text-muted)]">
              <span className="font-theme-mono font-semibold text-[var(--theme-text)] tabular-nums">
                {formatNumerals(items.length, general.useArabicNumerals)}
              </span>{' '}
              {locale === 'ar' ? 'منتجات' : 'products'}
            </p>

            {/* Quick Inline Search when No-Sidebar */}
            {!showSidebar && shopCfg.showSearchBox && (
              <div className="hidden sm:flex items-center gap-2 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-header-bg)] px-3 py-1.5">
                <Search className="h-3.5 w-3.5 text-[var(--theme-text-muted)]" aria-hidden="true" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={locale === 'ar' ? 'بحث...' : 'Search pieces...'}
                  className="w-40 bg-transparent text-xs focus:outline-none"
                />
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Grid System Column Switcher (2 / 3 / 4 / List) */}
            {shopCfg.showGridSwitcher && !isMobilePreview && (
              <div className="inline-flex items-center gap-0.5 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-header-bg)] p-1">
                {(
                  [
                    { cols: 2 as const, icon: Grid2x2, label: '2 Columns' },
                    { cols: 3 as const, icon: Grid3x3, label: '3 Columns' },
                    { cols: 4 as const, icon: LayoutGrid, label: '4 Columns' },
                  ] as const
                ).map((g) => {
                  const Icon = g.icon;
                  const active = viewMode === 'grid' && activeCols === g.cols;
                  return (
                    <button
                      key={g.cols}
                      type="button"
                      onClick={() => {
                        setViewMode('grid');
                        setColsOverride(g.cols);
                      }}
                      title={g.label}
                      aria-label={g.label}
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-lg transition-colors cursor-pointer ${
                        active
                          ? 'bg-[var(--theme-primary)] text-white'
                          : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  title="Editorial List View"
                  aria-label="Editorial List View"
                  className={`inline-flex h-7 w-7 items-center justify-center rounded-lg transition-colors cursor-pointer ${
                    viewMode === 'list'
                      ? 'bg-[var(--theme-primary)] text-white'
                      : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
                  }`}
                >
                  <List className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            )}

            {/* Sort Dropdown */}
            <div className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-header-bg)] px-3 text-xs">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                className="bg-transparent text-xs font-medium focus:outline-none cursor-pointer"
              >
                <option value="featured" className="text-neutral-900">
                  {locale === 'ar' ? 'الأكثر تميزاً' : 'Featured'}
                </option>
                <option value="price_asc" className="text-neutral-900">
                  {locale === 'ar' ? 'السعر: الأقل للأعلى' : 'Price: Low to High'}
                </option>
                <option value="price_desc" className="text-neutral-900">
                  {locale === 'ar' ? 'السعر: الأعلى للأقل' : 'Price: High to Low'}
                </option>
                <option value="rating" className="text-neutral-900">
                  {locale === 'ar' ? 'الأعلى تقييماً' : 'Top Rated'}
                </option>
              </select>
            </div>
          </div>
        </div>

        {/* Collapsible Horizontal Filter Panel (When No-Sidebar or Mobile Filter Open) */}
        {mobileFilterOpen && (!showSidebar || isMobilePreview) && (
          <div className="mb-7 rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-header-bg)] p-5">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-[var(--theme-border)]">
              <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--theme-text)]">
                {locale === 'ar' ? 'تصفية المجموعة' : 'Refine Collection'}
              </span>
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full hover:bg-[var(--theme-bg-secondary)] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            {renderFilterControlsBody()}
          </div>
        )}

        {/* Main Content Grid (With or Without Luxury Sidebar) */}
        <div className={showSidebar ? 'grid grid-cols-1 lg:grid-cols-12 gap-8 items-start' : ''}>
          {showSidebar && (
            <aside className="lg:col-span-3 lg:sticky lg:top-24 rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-header-bg)] p-5">
              {renderFilterControlsBody()}
            </aside>
          )}

          <div className={showSidebar ? 'lg:col-span-9' : ''}>
            {items.length === 0 ? (
              <div className="py-16 text-center rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-header-bg)] space-y-3">
                <p className="text-sm text-[var(--theme-text-muted)]">
                  {locale === 'ar' ? 'لا توجد قطع مطابقة لخيارات التصفية.' : 'No pieces match your current filters.'}
                </p>
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="inline-flex min-h-[38px] items-center rounded-lg bg-[var(--theme-primary)] px-4 text-xs font-semibold text-white cursor-pointer"
                >
                  {locale === 'ar' ? 'عرض جميع القطع' : 'Reset Filters'}
                </button>
              </div>
            ) : (
              <div className={`grid ${gridColsClass}`}>
                {items.map((product) => {
                  const saved = wishlistIds.includes(product.id);
                  const isList = viewMode === 'list' && !isMobilePreview;
                  return isLuxuryDesign ? (
                    /* DESIGN 02: MODERN LUXURY ATELIER CARD */
                    <article
                      key={product.id}
                      className={`group overflow-hidden rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-header-bg)] transition-all duration-300 hover:border-[var(--theme-primary)]/45 hover:shadow-[0_20px_48px_-30px_rgba(36,22,26,0.3)] ${
                        isList ? 'grid grid-cols-12 gap-5 items-center' : 'flex flex-col'
                      }`}
                    >
                      <div
                        className={`relative overflow-hidden bg-[var(--theme-bg-secondary)] ${
                          isList ? 'col-span-4 aspect-[4/4.2]' : 'aspect-[3/4]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onOpenProduct(product)}
                          className="block h-full w-full cursor-pointer"
                        >
                          <img
                            src={product.primaryImage}
                            alt={product.title[locale]}
                            referrerPolicy="no-referrer"
                            loading="lazy"
                            decoding="async"
                            className="h-full w-full object-cover object-top transition-transform duration-700 group-hover:scale-105"
                          />
                          {product.hoverImage && product.hoverImage !== product.primaryImage && (
                            <img
                              src={product.hoverImage}
                              alt=""
                              referrerPolicy="no-referrer"
                              loading="lazy"
                              decoding="async"
                              className="pointer-events-none absolute inset-0 h-full w-full object-cover object-top opacity-0 transition-opacity duration-500 group-hover:opacity-100"
                            />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => onToggleWishlist(product)}
                          aria-label="Wishlist"
                          className={`absolute top-3 end-3 inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/92 dark:bg-black/65 backdrop-blur-xs shadow-xs transition-transform hover:scale-105 cursor-pointer ${
                            saved ? 'text-rose-500' : 'text-neutral-700 dark:text-white'
                          }`}
                        >
                          <Heart className={`h-4 w-4 ${saved ? 'fill-current' : ''}`} aria-hidden="true" />
                        </button>

                        {!isList && product.inStock && (
                          <div className="absolute inset-x-3 bottom-3 translate-y-2 opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100 flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                onQuickAdd(product, (product.colors ?? [])[0]?.name[locale], product.sizes[0])
                              }
                              className="flex-1 min-h-[38px] rounded-lg bg-[var(--theme-primary)] px-3 text-[11px] font-semibold tracking-wide text-white shadow-md hover:brightness-110 cursor-pointer"
                            >
                              {locale === 'ar' ? 'إضافة سريعة' : 'Quick Add'}
                            </button>
                            {whatsapp.enabled && (
                              <button
                                type="button"
                                onClick={() => onAskWhatsApp(product)}
                                aria-label="WhatsApp"
                                className="inline-flex h-[38px] w-[38px] items-center justify-center rounded-lg bg-white/95 text-[#16A34A] shadow-md hover:bg-[#16A34A] hover:text-white transition-colors cursor-pointer shrink-0"
                              >
                                <WhatsAppBrandIcon className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      <div className={`${isList ? 'col-span-8 p-5' : 'flex flex-1 flex-col justify-between p-4 sm:p-5'}`}>
                        <div>
                          <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--theme-text-muted)] mb-1">
                            <span className="uppercase tracking-[0.12em] truncate">
                              {product.categoryLabel[locale]}
                            </span>
                            <span className="inline-flex items-center gap-0.5 font-theme-mono tabular-nums shrink-0">
                              <Star className="h-3 w-3 fill-amber-400 text-amber-400" aria-hidden="true" />
                              {product.rating.toFixed(1)}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => onOpenProduct(product)}
                            className="text-start font-theme-display text-lg font-semibold text-[var(--theme-text)] hover:text-[var(--theme-primary)] transition-colors line-clamp-1 cursor-pointer"
                          >
                            {product.title[locale]}
                          </button>
                          {isList && (
                            <p className="mt-1.5 text-xs text-[var(--theme-text-muted)] line-clamp-2">
                              {product.subtitle[locale]}
                            </p>
                          )}

                          <div className="mt-2.5 flex items-center justify-between gap-2">
                            <div className="flex items-baseline gap-2">
                              <span className="font-theme-mono text-sm font-bold text-[var(--theme-primary)] tabular-nums">
                                {formatCurrency(product.priceSar, currency, locale, general.useArabicNumerals)}
                              </span>
                              {product.compareAtSar && (
                                <span className="font-theme-mono text-xs text-[var(--theme-text-muted)] line-through tabular-nums">
                                  {formatCurrency(product.compareAtSar, currency, locale, general.useArabicNumerals)}
                                </span>
                              )}
                            </div>
                            {(product.colors ?? []).length > 0 && (
                              <div className="flex items-center gap-1">
                                {(product.colors ?? []).slice(0, 4).map((c) => (
                                  <span
                                    key={c.hex}
                                    title={c.name[locale]}
                                    className="h-3 w-3 rounded-full border border-black/15"
                                    style={{ backgroundColor: c.hex }}
                                  />
                                ))}
                              </div>
                            )}
                          </div>
                        </div>

                        {isList && (
                          <div className="mt-4 flex items-center gap-2">
                            <button
                              type="button"
                              disabled={!product.inStock}
                              onClick={() =>
                                onQuickAdd(product, (product.colors ?? [])[0]?.name[locale], product.sizes[0])
                              }
                              className="min-h-[38px] rounded-lg bg-[var(--theme-primary)] px-5 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-40 cursor-pointer"
                            >
                              {product.inStock
                                ? locale === 'ar'
                                  ? 'أضف للحقيبة'
                                  : 'Add to Bag'
                                : locale === 'ar'
                                  ? 'نفدت الكمية'
                                  : 'Sold Out'}
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenProduct(product)}
                              className="min-h-[38px] rounded-lg border border-[var(--theme-border)] px-4 text-xs font-semibold text-[var(--theme-text)] hover:border-[var(--theme-primary)] cursor-pointer"
                            >
                              {locale === 'ar' ? 'التفاصيل' : 'View Piece'}
                            </button>
                          </div>
                        )}
                      </div>
                    </article>
                  ) : (
                    /* DESIGN 01: CLASSIC LUXURY GRID CARD */
                    <article
                      key={product.id}
                      className="group flex flex-col overflow-hidden rounded-[20px] border border-[var(--theme-border)] bg-[var(--theme-header-bg)] shadow-xs transition-shadow hover:shadow-lg"
                    >
                      <div className="relative aspect-[4/4.6] overflow-hidden bg-[var(--theme-bg-secondary)]">
                        <button
                          type="button"
                          onClick={() => onOpenProduct(product)}
                          className="block h-full w-full cursor-pointer"
                        >
                          <img
                            src={product.primaryImage}
                            alt={product.title[locale]}
                            referrerPolicy="no-referrer"
                            loading="lazy"
                            decoding="async"
                            className="h-full w-full object-cover object-top transition-transform duration-700 group-hover:scale-105"
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleWishlist(product)}
                          aria-label="Wishlist"
                          className={`absolute top-3 end-3 inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/90 dark:bg-black/65 shadow-xs cursor-pointer ${
                            saved ? 'text-rose-500' : 'text-neutral-700 dark:text-white'
                          }`}
                        >
                          <Heart className={`h-4 w-4 ${saved ? 'fill-current' : ''}`} aria-hidden="true" />
                        </button>
                      </div>

                      <div className="flex flex-1 flex-col justify-between p-4">
                        <div>
                          <p className="text-[11px] text-[var(--theme-text-muted)] mb-1">
                            {product.categoryLabel[locale]}
                          </p>
                          <button
                            type="button"
                            onClick={() => onOpenProduct(product)}
                            className="text-start text-sm font-semibold text-[var(--theme-text)] hover:text-[var(--theme-primary)] line-clamp-1 cursor-pointer"
                          >
                            {product.title[locale]}
                          </button>
                          <div className="mt-1.5 flex items-baseline gap-2">
                            <span className="font-theme-mono text-sm font-bold text-[var(--theme-primary)] tabular-nums">
                              {formatCurrency(product.priceSar, currency, locale, general.useArabicNumerals)}
                            </span>
                            {product.compareAtSar && (
                              <span className="font-theme-mono text-xs text-[var(--theme-text-muted)] line-through tabular-nums">
                                {formatCurrency(product.compareAtSar, currency, locale, general.useArabicNumerals)}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="mt-4 flex items-center gap-2">
                          <button
                            type="button"
                            disabled={!product.inStock}
                            onClick={() =>
                              onQuickAdd(product, (product.colors ?? [])[0]?.name[locale], product.sizes[0])
                            }
                            className="flex-1 min-h-[38px] rounded-full bg-[var(--theme-primary)] px-3 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-40 cursor-pointer"
                          >
                            {product.inStock
                              ? locale === 'ar'
                                ? 'أضف للحقيبة'
                                : 'Add to Bag'
                              : locale === 'ar'
                                ? 'نفدت الكمية'
                                : 'Sold Out'}
                          </button>
                          {whatsapp.enabled && (
                            <button
                              type="button"
                              onClick={() => onAskWhatsApp(product)}
                              aria-label="WhatsApp"
                              className="inline-flex h-[38px] w-[38px] items-center justify-center rounded-full border border-[#16A34A]/35 text-[#16A34A] hover:bg-[#16A34A] hover:text-white cursor-pointer shrink-0"
                            >
                              <WhatsAppBrandIcon className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
});

/* ============================================================================
 * 2. SINGLE PRODUCT DETAILS PAGE (PDP) — TOP 3 LUXURY SAUDI COUTURE DESIGNS
 *    01. Interactive Hotspots (Zoomed Fabric Detail Callouts + 4-Thumb Strip)
 *    02. Magazine Lookbook (Asymmetric Multi-Frame Editorial Collage + Trust Icons)
 *    03. Elegance Experience (Floating Feature Pillars + 4 Circular Detail Medallions)
 * ========================================================================== */
export const ProductDetailPage: React.FC<{
  product: ProductItem;
  config: ThemeConfig;
  locale: Locale;
  currency: CurrencyCode;
  isMobilePreview: boolean;
  isWishlisted: boolean;
  isNotified: boolean;
  role?: UserRole;
  authUser?: AuthUser | null;
  initialCouponCode?: string;
  onNavigate: (route: StorePageRoute) => void;
  onOpenProduct: (product: ProductItem) => void;
  onAddToCart: (product: ProductItem, color?: string, size?: string, qty?: number) => void;
  onBuyNow: (product: ProductItem, color?: string, size?: string, qty?: number) => void;
  onToggleWishlist: (product: ProductItem) => void;
  onAskWhatsApp: (product: ProductItem) => void;
  onNotifyMe: (product: ProductItem) => void;
  onSelectDetailTemplate?: (template: ProductDetailTemplateId) => void;
  onUpdatePdpConfig?: (patch: Partial<ProductDetailConfig>, notice?: string) => void;
  onApplyCouponGlobal?: (code: string) => void;
  onNotify?: (variant: PopupAlertVariant, title: string, message: string) => void;
}> = memo(function ProductDetailPage({
  product,
  config,
  locale,
  currency,
  isMobilePreview,
  isWishlisted,
  isNotified,
  role = 'customer',
  authUser,
  initialCouponCode,
  onNavigate,
  onOpenProduct,
  onAddToCart,
  onBuyNow,
  onToggleWishlist,
  onAskWhatsApp,
  onNotifyMe,
  onSelectDetailTemplate,
  onUpdatePdpConfig,
  onApplyCouponGlobal,
  onNotify,
}) {
  const prefersReducedMotion = useReducedMotion();
  const motionEnabled = config.general.enableAnimations && !prefersReducedMotion;
  const { general, catalog, productShowcase } = config;
  const VALID_PDP_TEMPLATES: readonly ProductDetailTemplateId[] = [
    'pdp_360_media_studio',
    'pdp_stacked_cards_gallery',
    'pdp_hologram_podium',
  ];
  const rawPdpTemplate = productShowcase.productDetailTemplate as string | undefined;
  const template: ProductDetailTemplateId = VALID_PDP_TEMPLATES.includes(
    rawPdpTemplate as ProductDetailTemplateId
  )
    ? (rawPdpTemplate as ProductDetailTemplateId)
    : 'pdp_360_media_studio';
  const pdpCfg: ProductDetailConfig = {
    showMarketingIcons: true,
    showPriceSummaryBox: true,
    showBulkTiers: true,
    showShippingMeter: true,
    showCouponBox: true,
    showSizeGuide: true,
    showCustomNote: true,
    showUpsellBundle: true,
    showReviewsTab: true,
    ...config.productDetail,
  };

  const gallery = useMemo(() => {
    const real = [product.primaryImage, product.hoverImage, ...(product.galleryImages || [])]
      .map((u) => String(u || '').trim())
      .filter((u) => u && !/souq-placeholder/i.test(u));
    const merged = Array.from(new Set(real));
    return merged.length > 0 ? merged : [product.primaryImage].filter(Boolean);
  }, [product.galleryImages, product.hoverImage, product.primaryImage]);

  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [selectedColorIdx, setSelectedColorIdx] = useState(0);
  const [selectedSize, setSelectedSize] = useState(product.sizes[0] ?? '');
  const [customNote, setCustomNote] = useState('');
  const [qty, setQty] = useState(1);
  const [zoomed, setZoomed] = useState(false);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [mediaMode, setMediaMode] = useState<'photos' | 'video' | '3d' | '360'>('photos');
  const [spinAngle, setSpinAngle] = useState(0);
  const [podiumTab, setPodiumTab] = useState<'overview' | 'specs' | 'features' | 'reviews' | 'qa'>('overview');

  // Dynamic Live Coupon & Billing Summary State
  const [couponInput, setCouponInput] = useState(initialCouponCode ?? '');
  const [couponApplying, setCouponApplying] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountSar: number;
    label: { en: string; ar: string };
  } | null>(null);

  // Upsell Bundle State
  const related = useMemo(() => {
    const same = catalog.filter((p) => {
      if (p.id === product.id) return false;
      if (product.categoryId && p.categoryId && p.categoryId === product.categoryId) return true;
      if (product.categorySlug && p.categorySlug === product.categorySlug) return true;
      if (
        product.parentCategorySlug &&
        (p.parentCategorySlug === product.parentCategorySlug || p.categorySlug === product.parentCategorySlug)
      ) {
        return true;
      }
      return false;
    });
    const pool = same.length > 0 ? same : catalog.filter((p) => p.id !== product.id);
    return pool.slice(0, 4);
  }, [catalog, product.categoryId, product.categorySlug, product.id, product.parentCategorySlug]);
  const bundleCandidates = useMemo(() => related.slice(0, 2), [related]);
  const [selectedBundleIds, setSelectedBundleIds] = useState<string[]>(() =>
    bundleCandidates.map((p) => p.id)
  );

  // Local + User Submitted Verified Reviews for this Product
  const [productReviews, setProductReviews] = useState<
    { id: string; author: string; city: { en: string; ar: string }; rating: number; comment: string; date: string }[]
  >(() => []);
  const [newReviewRating, setNewReviewRating] = useState(5);
  const [newReviewText, setNewReviewText] = useState('');

  const activeColor = (product.colors ?? [])[selectedColorIdx] ?? (product.colors ?? [])[0];

  // Dynamic Bulk Order Discount Tiers
  const bulkTiers = [
    { minQty: 1, pct: 0, labelEn: '1 pc', labelAr: '1 قطعة', badgeEn: 'Standard', badgeAr: 'عادي' },
    { minQty: 2, pct: 10, labelEn: '2–3 pcs', labelAr: '2–3 قطع', badgeEn: '-10% Bulk', badgeAr: '-10%' },
    { minQty: 4, pct: 18, labelEn: '4–9 pcs', labelAr: '4–9 قطع', badgeEn: '-18% Bridal', badgeAr: '-18%' },
    { minQty: 10, pct: 25, labelEn: '10+ pcs', labelAr: '10+ قطع', badgeEn: '-25% VIP', badgeAr: '-25%' },
  ];
  const activeBulkPct = qty >= 10 ? 25 : qty >= 4 ? 18 : qty >= 2 ? 10 : 0;
  const rawSubtotal = product.priceSar * qty;
  const bulkSavingsSar = Math.round((rawSubtotal * activeBulkPct) / 100);
  const afterBulkSubtotal = Math.max(0, rawSubtotal - bulkSavingsSar);
  const couponDiscountSar = appliedCoupon ? Math.min(appliedCoupon.discountSar, afterBulkSubtotal) : 0;
  // PDP estimate never invents courier fees — checkout uses /shipping/calculate per store_id
  const shippingSar = 0;
  const freeShippingRemaining = 0;
  const freeShippingProgress = 0;
  const netTotalSar = Math.max(0, afterBulkSubtotal - couponDiscountSar + shippingSar);
  const installmentSar = Math.round((netTotalSar / 4) * 100) / 100;

  const discountPct =
    product.compareAtSar && product.compareAtSar > product.priceSar
      ? Math.round(((product.compareAtSar - product.priceSar) / product.compareAtSar) * 100)
      : null;

  const composedSizeLabel = customNote.trim()
    ? `${selectedSize || 'Custom'} · ${customNote.trim().slice(0, 32)}`
    : selectedSize;

  const handleValidatePdpCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    setCouponApplying(true);
    try {
      const resp = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, subtotalSar: afterBulkSubtotal }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.valid) {
        setAppliedCoupon(null);
        onNotify?.(
          resp.status === 422 ? 'warning' : 'error',
          locale === 'ar' ? 'تعذر تفعيل الكوبون' : 'Coupon Not Applied',
          locale === 'ar' ? data.errorAr || data.error || 'كود غير صالح' : data.error || 'Invalid coupon code.'
        );
        return;
      }
      setAppliedCoupon({
        code: data.code,
        discountSar: data.discountSar,
        label: data.label ?? { en: data.code, ar: data.code },
      });
      onApplyCouponGlobal?.(data.code);
      onNotify?.(
        'success',
        locale === 'ar' ? 'تم تفعيل كود الخصم' : 'Coupon Applied!',
        locale === 'ar'
          ? `خصم ${formatCurrency(data.discountSar, currency, locale, general.useArabicNumerals)} باستخدام ${data.code}`
          : `Saved ${formatCurrency(data.discountSar, currency, locale, general.useArabicNumerals)} with ${data.code}`
      );
    } catch {
      onNotify?.(
        'error',
        locale === 'ar' ? 'خطأ اتصال' : 'Network Error',
        locale === 'ar' ? 'تعذر التحقق من الكوبون.' : 'Could not verify coupon right now.'
      );
    } finally {
      setCouponApplying(false);
    }
  };

  const handleAddBundleToCart = () => {
    onAddToCart(product, activeColor?.name[locale], composedSizeLabel, 1);
    bundleCandidates
      .filter((b) => selectedBundleIds.includes(b.id))
      .forEach((b) => {
        onAddToCart(b, (b.colors ?? [])[0]?.name[locale], b.sizes[0], 1);
      });
    onNotify?.(
      'success',
      locale === 'ar' ? 'تمت إضافة الباقة الفاخرة' : 'Complete Look Bundle Added',
      locale === 'ar'
        ? 'تمت إضافة القطع المختارة إلى حقيبة التسوق مع توصيل سريع مجاني.'
        : 'Selected bundle pieces added to your shopping bag with complimentary express delivery.'
    );
  };

  const handleSubmitReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newReviewText.trim()) return;
    setProductReviews((prev) => [
      {
        id: `pr_${Date.now()}`,
        author: authUser?.name || (locale === 'ar' ? 'عميلة موثقة' : 'Verified Client'),
        city: { en: 'Riyadh · Verified Buyer', ar: 'الرياض · مشتري موثّق' },
        rating: newReviewRating,
        comment: newReviewText.trim(),
        date: new Date().toISOString().slice(0, 10),
      },
      ...prev,
    ]);
    setNewReviewText('');
    onNotify?.(
      'success',
      locale === 'ar' ? 'شكراً لتقييمك' : 'Review Published',
      locale === 'ar' ? 'تم نشر تقييمك على صفحة المنتج.' : 'Your review is now live on this product page.'
    );
  };

  const prevGalleryImage = () => setActiveImgIdx((i) => (i - 1 + gallery.length) % gallery.length);
  const nextGalleryImage = () => setActiveImgIdx((i) => (i + 1) % gallery.length);

  /* Rich Bilingual 5-Tab Content for Design 03 (Overview | Specifications | Features | Reviews | Q&A) */
  const pdpTabContent = (tab: 'overview' | 'specs' | 'features' | 'reviews' | 'qa') => {
    if (tab === 'overview') {
      return (
        <div className="space-y-2.5">
          <p className="font-semibold text-[var(--theme-text)]">
            {locale === 'ar' ? 'تفاصيل المنتج' : 'Product details'}
          </p>
          <p>{product.description[locale] || product.description.ar || product.description.en}</p>
        </div>
      );
    }
    if (tab === 'specs') {
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {[
            { kEn: 'SKU Reference', kAr: 'رمز المنتج', v: product.sku },
            { kEn: 'Collection', kAr: 'المجموعة', v: product.categoryLabel[locale] },
            {
              kEn: 'Available Sizes',
              kAr: 'المقاسات المتاحة',
              v: product.sizes.length ? product.sizes.join(' · ') : locale === 'ar' ? 'مقاس موحد' : 'One Size',
            },
            {
              kEn: 'VAT & Shipping',
              kAr: 'الضريبة والشحن',
              v: locale === 'ar' ? 'شامل الضريبة · الشحن عند إتمام الطلب' : 'VAT incl. · Shipping at checkout',
            },
          ].map((row) => (
            <div
              key={row.kEn}
              className="rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] px-3.5 py-2.5"
            >
              <p className="text-[10.5px] text-[var(--theme-text-muted)]">{locale === 'ar' ? row.kAr : row.kEn}</p>
              <p className="mt-0.5 font-semibold text-[var(--theme-text)]">{row.v}</p>
            </div>
          ))}
        </div>
      );
    }
    if (tab === 'features') {
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
          {[
            { en: 'Hand-inspected Grade-6A luxury textiles & precision finish', ar: 'خامات فاخرة مفحوصة يدوياً بأعلى معايير الدقة والجودة' },
            { en: 'Complimentary 24-hour courier delivery inside Riyadh & GCC express', ar: 'توصيل سريع خلال 24 ساعة داخل الرياض وشحن سريع للخليج' },
            { en: 'Split into 4 interest-free payments via Tabby, Tamara & Mada', ar: 'تقسيط على 4 دفعات بدون فوائد عبر تابي وتمارا ومدى' },
            { en: '14-day hassle-free complimentary return & size exchange', ar: 'استرجاع واستبدال مجاني وميسر خلال 14 يوماً من الاستلام' },
          ].map((feat) => (
            <div key={feat.en} className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--theme-primary)] mt-0.5" aria-hidden="true" />
              <span className="text-[var(--theme-text)]">{locale === 'ar' ? feat.ar : feat.en}</span>
            </div>
          ))}
        </div>
      );
    }
    if (tab === 'reviews') {
      return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {productReviews.slice(0, 2).map((rev) => (
            <div
              key={rev.id}
              className="rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] p-3.5"
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-xs font-bold text-[var(--theme-text)]">{rev.author}</span>
                <span className="flex items-center gap-0.5 text-amber-400">
                  {Array.from({ length: rev.rating }).map((_, idx) => (
                    <Star key={idx} className="h-3 w-3 fill-current" />
                  ))}
                </span>
              </div>
              <p className="text-xs text-[var(--theme-text-muted)]">{rev.comment}</p>
            </div>
          ))}
        </div>
      );
    }
    return (
      <div className="space-y-3 text-xs">
        {[
          {
            qEn: 'How fast is delivery in Riyadh, Jeddah & Dammam?',
            qAr: 'ما هي مدة التوصيل داخل الرياض وجدة والدمام؟',
            aEn: 'Same-day / 24h express courier in Riyadh and 1–2 business days across Saudi Arabia & GCC.',
            aAr: 'توصيل خلال 24 ساعة داخل الرياض، ومن يوم إلى يومي عمل لجميع مدن المملكة والخليج.',
          },
          {
            qEn: 'Can I exchange the size or request custom length alteration?',
            qAr: 'هل يمكنني استبدال المقاس أو طلب تعديل الطول؟',
            aEn: 'Yes — add your tailoring note below or enjoy complimentary 14-day size exchanges.',
            aAr: 'نعم بكل سرور — يمكنك إضافة ملاحظة التفصيل أدناه أو الاستفادة من الاستبدال المجاني خلال 14 يوماً.',
          },
        ].map((item) => (
          <div key={item.qEn} className="rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] p-3">
            <p className="font-bold text-[var(--theme-text)]">{locale === 'ar' ? item.qAr : item.qEn}</p>
            <p className="mt-1 text-[var(--theme-text-muted)]">{locale === 'ar' ? item.aAr : item.aEn}</p>
          </div>
        ))}
      </div>
    );
  };

  /* Shared Optional Conversion Power-Tools Bar (Respects Merchant ON/OFF Toggles on all 3 Designs) */
  const hasOptionalTools =
    pdpCfg.showShippingMeter ||
    pdpCfg.showBulkTiers ||
    pdpCfg.showCouponBox ||
    pdpCfg.showCustomNote ||
    pdpCfg.showSizeGuide;

  const renderOptionalConversionTools = () => {
    if (!hasOptionalTools) return null;
    const hasLeftTools =
      pdpCfg.showShippingMeter || pdpCfg.showBulkTiers || pdpCfg.showCustomNote || pdpCfg.showSizeGuide;
    return (
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-4">
        {hasLeftTools && (
          <div
            className={`${
              pdpCfg.showCouponBox ? 'lg:col-span-7' : 'lg:col-span-12'
            } space-y-3.5 rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-header-bg)] p-4 sm:p-5`}
          >
            {pdpCfg.showShippingMeter && (
              <div>
                <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--theme-text)]">
                    <Truck className="h-3.5 w-3.5 text-[var(--theme-primary)]" aria-hidden="true" />
                    {freeShippingRemaining === 0
                      ? locale === 'ar'
                        ? 'مؤهل للشحن السريع المجاني في المملكة!'
                        : 'Unlocked: Free Express Courier across Saudi Arabia!'
                      : locale === 'ar'
                        ? `أضيفي ${formatCurrency(freeShippingRemaining, currency, locale, general.useArabicNumerals)} للشحن المجاني`
                        : `Add ${formatCurrency(freeShippingRemaining, currency, locale, general.useArabicNumerals)} more for Free Express Shipping`}
                  </span>
                  <span className="font-theme-mono text-[11px] font-bold text-[var(--theme-primary)] tabular-nums">
                    {formatNumerals(freeShippingProgress, general.useArabicNumerals)}%
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--theme-bg-secondary)]">
                  <div
                    className="h-full rounded-full bg-[var(--theme-primary)] transition-all duration-300"
                    style={{ width: `${freeShippingProgress}%` }}
                  />
                </div>
              </div>
            )}

            {pdpCfg.showBulkTiers && (
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-[11px] font-semibold text-[var(--theme-text)]">
                    {locale === 'ar' ? 'خصم الطلبات الجماعية والمناسبات' : 'Bulk & Occasion Tier Savings'}
                  </span>
                  {pdpCfg.showSizeGuide && (
                    <button
                      type="button"
                      onClick={() => setSizeGuideOpen((s) => !s)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--theme-primary)] hover:underline cursor-pointer"
                    >
                      <Ruler className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{locale === 'ar' ? 'دليل المقاسات' : 'Size Guide'}</span>
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {bulkTiers.map((tier) => {
                    const isCurrent =
                      (tier.minQty === 1 && qty === 1) ||
                      (tier.minQty === 2 && qty >= 2 && qty <= 3) ||
                      (tier.minQty === 4 && qty >= 4 && qty <= 9) ||
                      (tier.minQty === 10 && qty >= 10);
                    return (
                      <button
                        key={tier.minQty}
                        type="button"
                        onClick={() => setQty(tier.minQty)}
                        className={`rounded-xl border px-2.5 py-2 text-start transition-all cursor-pointer ${
                          isCurrent
                            ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)]/10'
                            : 'border-[var(--theme-border)] bg-[var(--theme-bg)] hover:border-[var(--theme-primary)]/50'
                        }`}
                      >
                        <p className="text-[11px] font-bold text-[var(--theme-text)]">
                          {locale === 'ar' ? tier.labelAr : tier.labelEn}
                        </p>
                        <p className="text-[10px] font-semibold text-[var(--theme-primary)]">
                          {locale === 'ar' ? tier.badgeAr : tier.badgeEn}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {pdpCfg.showSizeGuide && !pdpCfg.showBulkTiers && (
              <button
                type="button"
                onClick={() => setSizeGuideOpen((s) => !s)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--theme-primary)] hover:underline cursor-pointer"
              >
                <Ruler className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{locale === 'ar' ? 'عرض دليل المقاسات السعودية' : 'Open Saudi Size Guide'}</span>
              </button>
            )}

            {pdpCfg.showSizeGuide && sizeGuideOpen && (
              <div className="rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg-secondary)]/70 p-3 text-[11px]">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-bold text-[var(--theme-text)]">
                    {locale === 'ar' ? 'جدول المقاسات السعودية (سم)' : 'Saudi Atelier Size Chart (cm)'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSizeGuideOpen(false)}
                    className="text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-1.5 font-theme-mono text-center">
                  <span className="font-bold">{locale === 'ar' ? 'المقاس' : 'Size'}</span>
                  <span className="font-bold">52 / S</span>
                  <span className="font-bold">54 / M</span>
                  <span className="font-bold">56 / L</span>
                  <span className="text-[var(--theme-text-muted)]">{locale === 'ar' ? 'الطول' : 'Length'}</span>
                  <span>132 cm</span>
                  <span>137 cm</span>
                  <span>142 cm</span>
                </div>
              </div>
            )}

            {pdpCfg.showCustomNote && (
              <div>
                <label className="block text-[11px] font-semibold text-[var(--theme-text)] mb-1">
                  {locale === 'ar' ? 'ملاحظة تفصيل أو إهداء خاصة (اختياري)' : 'Custom Tailoring or Gift Note (Optional)'}
                </label>
                <input
                  type="text"
                  value={customNote}
                  onChange={(e) => setCustomNote(e.target.value)}
                  placeholder={
                    locale === 'ar'
                      ? 'مثال: تقصير 2 سم أو بطاقة إهداء باسم...'
                      : 'e.g. Hem -2cm or handwritten gift card message...'
                  }
                  className="w-full rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] px-3 py-2 text-xs text-[var(--theme-text)] focus:border-[var(--theme-primary)] focus:outline-none"
                />
              </div>
            )}
          </div>
        )}

        {pdpCfg.showCouponBox && (
          <div
            className={`${
              hasLeftTools ? 'lg:col-span-5' : 'lg:col-span-12'
            } rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-header-bg)] p-4 sm:p-5 space-y-3`}
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--theme-text)]">
                <Receipt className="h-4 w-4 text-[var(--theme-primary)]" aria-hidden="true" />
                {locale === 'ar' ? 'ملخص الفاتورة وكود الخصم' : 'Live Billing & Coupon Summary'}
              </span>
              <span className="text-[10.5px] font-medium text-[var(--theme-text-muted)]">
                {locale === 'ar' ? 'شامل ضريبة 15%' : '15% VAT Incl.'}
              </span>
            </div>

            <form onSubmit={handleValidatePdpCoupon} className="flex gap-2">
              <input
                type="text"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                placeholder={locale === 'ar' ? 'كود الخصم' : 'Coupon code'}
                className="flex-1 min-w-0 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] px-3 py-2 font-theme-mono text-xs uppercase focus:border-[var(--theme-primary)] focus:outline-none"
              />
              <button
                type="submit"
                disabled={couponApplying}
                className="rounded-xl bg-[var(--theme-primary)] px-4 py-2 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-60 cursor-pointer shrink-0"
              >
                {couponApplying ? '...' : locale === 'ar' ? 'تطبيق' : 'Apply'}
              </button>
            </form>

            <div className="space-y-1.5 border-t border-[var(--theme-border)] pt-2.5 text-xs">
              <div className="flex justify-between text-[var(--theme-text-muted)]">
                <span>
                  {locale === 'ar' ? 'المجموع الفرعي' : 'Subtotal'} (×{formatNumerals(qty, general.useArabicNumerals)})
                </span>
                <span className="font-theme-mono tabular-nums">
                  {formatCurrency(rawSubtotal, currency, locale, general.useArabicNumerals)}
                </span>
              </div>
              {bulkSavingsSar > 0 && (
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-medium">
                  <span>{locale === 'ar' ? `خصم الكمية (-${activeBulkPct}%)` : `Bulk Savings (-${activeBulkPct}%)`}</span>
                  <span className="font-theme-mono tabular-nums">
                    -{formatCurrency(bulkSavingsSar, currency, locale, general.useArabicNumerals)}
                  </span>
                </div>
              )}
              {couponDiscountSar > 0 && (
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-medium">
                  <span>{locale === 'ar' ? `كوبون ${appliedCoupon?.code}` : `Coupon ${appliedCoupon?.code}`}</span>
                  <span className="font-theme-mono tabular-nums">
                    -{formatCurrency(couponDiscountSar, currency, locale, general.useArabicNumerals)}
                  </span>
                </div>
              )}
              <div className="flex justify-between items-baseline border-t border-[var(--theme-border)] pt-2 font-bold text-[var(--theme-text)]">
                <span>{locale === 'ar' ? 'الإجمالي النهائي' : 'Net Total'}</span>
                <span className="font-theme-mono text-base text-[var(--theme-primary)] tabular-nums">
                  {formatCurrency(netTotalSar, currency, locale, general.useArabicNumerals)}
                </span>
              </div>
              <p className="text-[10.5px] text-[var(--theme-text-muted)]">
                {locale === 'ar'
                  ? `أو 4 دفعات شهرية بقيمة ${formatCurrency(installmentSar, currency, locale, general.useArabicNumerals)} بدون فوائد عبر تابي وتمارا`
                  : `Or 4 interest-free payments of ${formatCurrency(installmentSar, currency, locale, general.useArabicNumerals)} with Tabby & Tamara`}
              </p>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-[75vh] bg-[var(--theme-bg)]">
      {/* Breadcrumb + Live Top 3 Single Product Page Layout Switcher */}
      <div className="border-b border-[var(--theme-border)] bg-[var(--theme-bg-secondary)]/55">
        <div className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-[var(--theme-text-muted)] min-w-0">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="hover:text-[var(--theme-primary)] cursor-pointer shrink-0"
            >
              {locale === 'ar' ? 'الرئيسية' : 'Home'}
            </button>
            <span>/</span>
            <button
              type="button"
              onClick={() => onNavigate('shop')}
              className="hover:text-[var(--theme-primary)] cursor-pointer shrink-0"
            >
              {locale === 'ar' ? 'المتجر' : 'Shop'}
            </button>
            <span>/</span>
            <span className="text-[var(--theme-text)] font-medium truncate">{product.title[locale]}</span>
          </div>

          {onSelectDetailTemplate && (role !== 'customer' || config.general.showDesignSwitchersOnStorefront !== false) && (
            <div className="inline-flex flex-wrap items-center rounded-full border border-[var(--theme-border)] bg-[var(--theme-header-bg)] p-0.5 shadow-2xs">
              {(
                [
                  { id: 'pdp_360_media_studio', en: '01 360° Studio', ar: '01 استوديو 360°' },
                  { id: 'pdp_stacked_cards_gallery', en: '02 Stacked Cards', ar: '02 البطاقات المتراكبة' },
                  { id: 'pdp_hologram_podium', en: '03 3D Podium', ar: '03 منصة 3D' },
                ] as const
              ).map((item) => {
                const isActive = template === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectDetailTemplate(item.id)}
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[var(--theme-primary)] text-white shadow-xs'
                        : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
                    }`}
                  >
                    {locale === 'ar' ? item.ar : item.en}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Merchant Live ON/OFF Controls Strip for Single Product Page Modules */}
        {role !== 'customer' && onUpdatePdpConfig && (
          <div className="border-t border-[var(--theme-border)]/70 bg-[var(--theme-header-bg)]/75">
            <div className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="font-semibold uppercase tracking-[0.12em] text-[var(--theme-primary)] me-1.5">
                {locale === 'ar' ? 'إعدادات صفحة المنتج:' : 'Product Page ON/OFF:'}
              </span>
              {(
                [
                  { key: 'showPriceSummaryBox', en: 'Price Summary', ar: 'ملخص السعر' },
                  { key: 'showMarketingIcons', en: 'Marketing Icons', ar: 'أيقونات التسويق' },
                  { key: 'showBulkTiers', en: 'Bulk Tiers', ar: 'خصم الكمية' },
                  { key: 'showShippingMeter', en: 'Shipping Bar', ar: 'شريط الشحن' },
                  { key: 'showCouponBox', en: 'Coupon & Bill', ar: 'الكوبون والفاتورة' },
                  { key: 'showSizeGuide', en: 'Size Guide', ar: 'دليل المقاسات' },
                  { key: 'showCustomNote', en: 'Tailoring Note', ar: 'ملاحظة التفصيل' },
                  { key: 'showUpsellBundle', en: 'Upsell Bundle', ar: 'باقة التنسيق' },
                ] as const
              ).map((toggle) => {
                const isOn = Boolean(pdpCfg[toggle.key]);
                return (
                  <button
                    key={toggle.key}
                    type="button"
                    onClick={() =>
                      onUpdatePdpConfig(
                        { [toggle.key]: !isOn },
                        `${toggle.en} ${!isOn ? 'enabled' : 'hidden'} on Product Page.`
                      )
                    }
                    className={`rounded-md border px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                      isOn
                        ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)]/10 text-[var(--theme-primary)]'
                        : 'border-[var(--theme-border)] bg-transparent text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
                    }`}
                  >
                    {locale === 'ar' ? toggle.ar : toggle.en}: {isOn ? 'ON' : 'OFF'}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <div className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8 py-7 sm:py-11">
        {/* ===================================================================
         * DESIGN 01: 360° CURVED MEDIA STUDIO (100% Global Theme & Arabic RTL)
         * Left 4-Mode Rail (Photos/Video/3D/360°) + Curved Split Gallery + Conversion + Vertical Feature Card
         * ================================================================= */}
        {template === 'pdp_360_media_studio' && (
          <div className="rounded-[26px] border border-[var(--theme-border)] bg-[var(--theme-header-bg)] p-4 sm:p-6 lg:p-8 shadow-[0_26px_64px_-34px_rgba(36,22,26,0.24)]">
            <div className={`grid grid-cols-1 ${isMobilePreview ? 'gap-6' : 'lg:grid-cols-12 gap-6 lg:gap-7 items-start'}`}>
              {/* Left + Center Media Stage: 4-Mode Vertical Rail + Curved Split Gallery */}
              <div className={isMobilePreview ? '' : 'lg:col-span-6'}>
                <div className={`flex ${isMobilePreview ? 'flex-col-reverse gap-3' : 'flex-col-reverse sm:flex-row gap-3.5 items-stretch'}`}>
                  {/* 4-Mode Vertical Media Switcher Rail (Photos / Video / 3D View / 360°) */}
                  <div
                    className={`flex ${
                      isMobilePreview
                        ? 'flex-row justify-between gap-2'
                        : 'flex-row sm:flex-col justify-between gap-2 sm:w-[76px] shrink-0'
                    } rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-bg-secondary)]/65 p-1.5`}
                  >
                    {(
                      [
                        { id: 'photos', icon: Camera, en: 'Photos', ar: 'الصور' },
                        { id: 'video', icon: Play, en: 'Video', ar: 'فيديو' },
                        { id: '3d', icon: Box, en: '3D View', ar: 'ثلاثي الأبعاد' },
                        { id: '360', icon: Rotate3d, en: '360°', ar: '360°' },
                      ] as const
                    ).map((mode) => {
                      const ModeIcon = mode.icon;
                      const isActive = mediaMode === mode.id;
                      return (
                        <button
                          key={mode.id}
                          type="button"
                          onClick={() => {
                            setMediaMode(mode.id);
                            if (mode.id === '360') setSpinAngle((a) => (a + 18) % 360);
                          }}
                          className={`flex flex-1 flex-col items-center justify-center gap-1 rounded-xl px-2 py-2.5 text-center transition-all cursor-pointer ${
                            isActive
                              ? 'bg-[var(--theme-primary)] text-white shadow-sm'
                              : 'bg-[var(--theme-header-bg)] text-[var(--theme-text-muted)] hover:text-[var(--theme-primary)] border border-[var(--theme-border)]/70'
                          }`}
                        >
                          <ModeIcon className="h-4 w-4" aria-hidden="true" />
                          <span className="text-[10px] font-semibold leading-tight">
                            {locale === 'ar' ? mode.ar : mode.en}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Curved Split Showcase Frame (Main 360°/Photo Stage + Curved Detail Strip) */}
                  <div className="relative flex-1 overflow-hidden rounded-[22px] border border-[var(--theme-border)] bg-[var(--theme-bg-secondary)] min-h-[340px] sm:min-h-[430px] shadow-md">
                    <div className="grid grid-cols-12 h-full min-h-[340px] sm:min-h-[430px]">
                      {/* Primary Interactive Stage (8 cols) */}
                      <div className="col-span-8 sm:col-span-9 relative overflow-hidden bg-[var(--theme-bg-secondary)]">
                        <img
                          src={gallery[activeImgIdx] ?? product.primaryImage}
                          alt={product.title[locale]}
                          referrerPolicy="no-referrer"
                          loading="eager"
                          decoding="async"
                          onClick={() => {
                            if (mediaMode === '360') {
                              setSpinAngle((a) => a + 24);
                              setActiveImgIdx((idx) => (idx + 1) % gallery.length);
                            } else {
                              setZoomed((z) => !z);
                            }
                          }}
                          style={
                            mediaMode === '3d'
                              ? { transform: 'perspective(900px) rotateY(-8deg) scale(1.04)' }
                              : mediaMode === '360'
                                ? { transform: `scale(${zoomed ? 1.18 : 1.03}) rotate(${Math.sin((spinAngle * Math.PI) / 180) * 2.5}deg)` }
                                : undefined
                          }
                          className={`h-full w-full object-cover object-top transition-transform duration-500 ${
                            zoomed ? 'scale-120 cursor-zoom-out' : 'cursor-pointer'
                          }`}
                        />

                        {/* Top-End Fullscreen Zoom Trigger */}
                        <button
                          type="button"
                          onClick={() => setZoomed((z) => !z)}
                          aria-label={locale === 'ar' ? 'تكبير' : 'Zoom'}
                          className="absolute top-3 end-3 z-20 inline-flex h-8 w-8 items-center justify-center rounded-lg bg-black/50 text-white backdrop-blur-sm hover:bg-[var(--theme-primary)] transition-colors cursor-pointer"
                        >
                          <ZoomIn className="h-4 w-4" aria-hidden="true" />
                        </button>

                        {/* Interactive Mode Overlay Pill (360° Orbit / Video / 3D) */}
                        {mediaMode === '360' && (
                          <button
                            type="button"
                            onClick={() => {
                              setSpinAngle((a) => a + 45);
                              setActiveImgIdx((idx) => (idx + 1) % gallery.length);
                            }}
                            className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 inline-flex items-center gap-2 rounded-full border border-white/35 bg-black/55 px-4 py-1.5 text-xs font-bold tracking-wider text-white backdrop-blur-md hover:bg-[var(--theme-primary)] transition-colors cursor-pointer"
                          >
                            <Rotate3d className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{locale === 'ar' ? 'تدوير 360°' : '360° Rotate View'}</span>
                          </button>
                        )}

                        {mediaMode === 'video' && (
                          <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-black/25">
                            <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-white/95 text-[var(--theme-primary)] shadow-xl">
                              <Play className="h-6 w-6 fill-current ms-0.5" aria-hidden="true" />
                            </span>
                          </div>
                        )}

                        {mediaMode === '3d' && (
                          <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 z-20 rounded-full bg-black/60 px-3.5 py-1 text-[11px] font-semibold text-white backdrop-blur-md">
                            {locale === 'ar' ? 'عرض مجسم ثلاثي الأبعاد' : 'Interactive 3D Atelier Perspective'}
                          </div>
                        )}
                      </div>

                      {/* Curved Stacked Detail Previews Strip (4/3 cols with Architectural Curved Edge) */}
                      <div className="col-span-4 sm:col-span-3 relative flex flex-col gap-1 bg-[var(--theme-header-bg)] ps-1">
                        {gallery.slice(0, 4).map((thumb, idx) => {
                          const isCurrent = activeImgIdx === idx;
                          return (
                            <button
                              key={`${thumb}-stack-${idx}`}
                              type="button"
                              onClick={() => setActiveImgIdx(idx)}
                              aria-label={`${product.title[locale]} ${idx + 1}`}
                              className={`relative flex-1 overflow-hidden transition-all cursor-pointer ${
                                isCurrent ? 'ring-2 ring-inset ring-[var(--theme-primary)]' : 'opacity-80 hover:opacity-100'
                              }`}
                            >
                              <img
                                src={thumb}
                                alt={`${product.title[locale]} ${idx + 1}`}
                                referrerPolicy="no-referrer"
                                loading="eager"
                                decoding="async"
                                className="h-full w-full object-cover object-top"
                              />
                            </button>
                          );
                        })}

                        {/* Floating Center Circular Next Angle Button (Matches Reference 3) */}
                        <button
                          type="button"
                          onClick={() => setActiveImgIdx((i) => (i + 1) % gallery.length)}
                          aria-label={locale === 'ar' ? 'الصورة التالية' : 'Next angle'}
                          className="absolute top-1/2 -start-4 -translate-y-1/2 z-30 inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--theme-border)] bg-[var(--theme-header-bg)] text-[var(--theme-text)] shadow-md hover:bg-[var(--theme-primary)] hover:text-white transition-colors cursor-pointer"
                        >
                          <ChevronRight className={`h-4 w-4 ${locale === 'ar' ? 'rotate-180' : ''}`} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Middle Conversion Details Column + Far-Right Vertical Selling Highlights Card */}
              <div className={isMobilePreview ? '' : 'lg:col-span-6'}>
                <div className={`grid grid-cols-1 ${isMobilePreview ? 'gap-5' : 'xl:grid-cols-12 gap-5 items-start'}`}>
                  {/* Core Product Conversion Column (8 cols on XL) */}
                  <div className={isMobilePreview ? '' : 'xl:col-span-8 space-y-4'}>
                    {/* Bestseller Badge + Title + Rating & Sold */}
                    <div>
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 border border-amber-400/40 px-3 py-0.5 text-[11px] font-bold text-amber-800 dark:text-amber-300 mb-2">
                        <Sparkles className="h-3 w-3" aria-hidden="true" />
                        <span>{locale === 'ar' ? 'الأكثر مبيعاً' : 'Bestseller'}</span>
                      </span>

                      <h1 className="font-theme-display text-2xl sm:text-3xl font-semibold text-[var(--theme-text)] leading-[1.15]">
                        {product.title[locale]}
                      </h1>

                      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                        <div className="flex items-center text-amber-400" aria-hidden="true">
                          {[0, 1, 2, 3, 4].map((s) => (
                            <Star key={s} className="h-3.5 w-3.5 fill-current" />
                          ))}
                        </div>
                        <span className="font-theme-mono font-bold text-[var(--theme-text)] tabular-nums">
                          {formatNumerals(product.rating.toFixed(1), general.useArabicNumerals)}
                        </span>
                        <span className="text-[var(--theme-text-muted)]">
                          ({formatNumerals(product.reviewCount, general.useArabicNumerals)}{' '}
                          {locale === 'ar' ? 'تقييم' : 'reviews'})
                        </span>
                        <span className="opacity-35">|</span>
                        <span className="font-medium text-[var(--theme-text-muted)]">
                          {formatNumerals(product.reviewCount * 14, general.useArabicNumerals)}{' '}
                          {locale === 'ar' ? 'تم بيعها' : 'sold'}
                        </span>
                      </div>

                      <p className="mt-2.5 text-xs sm:text-sm text-[var(--theme-text-muted)] leading-relaxed">
                        {product.subtitle[locale]}
                      </p>
                    </div>

                    {/* Prominent Global-Themed Price Row (ON/OFF Toggleable) */}
                    {pdpCfg.showPriceSummaryBox && (
                      <div className="flex flex-wrap items-center gap-3 py-1">
                        <span className="font-theme-mono text-2xl sm:text-[30px] font-bold text-[var(--theme-primary)] tabular-nums">
                          {formatCurrency(product.priceSar, currency, locale, general.useArabicNumerals)}
                        </span>
                        {product.compareAtSar && (
                          <span className="font-theme-mono text-sm sm:text-base text-[var(--theme-text-muted)] line-through tabular-nums">
                            {formatCurrency(product.compareAtSar, currency, locale, general.useArabicNumerals)}
                          </span>
                        )}
                        {discountPct && (
                          <span className="rounded-full bg-[#E11D48] px-3 py-0.5 font-theme-mono text-xs font-bold text-white tabular-nums">
                            -{formatNumerals(discountPct, general.useArabicNumerals)}%
                          </span>
                        )}
                      </div>
                    )}

                    {/* Color Swatches */}
                    {(product.colors ?? []).length > 0 && (
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="text-xs font-semibold text-[var(--theme-text)]">
                          {locale === 'ar' ? 'اللون:' : 'Color:'}
                        </span>
                        <div className="flex items-center gap-2">
                          {(product.colors ?? []).map((c, i) => (
                            <button
                              key={c.hex}
                              type="button"
                              onClick={() => setSelectedColorIdx(i)}
                              aria-label={c.name[locale]}
                              className={`h-7 w-7 rounded-full border-2 p-0.5 transition-transform cursor-pointer ${
                                i === selectedColorIdx
                                  ? 'border-[var(--theme-primary)] scale-110'
                                  : 'border-transparent hover:scale-105'
                              }`}
                            >
                              <span
                                className="block h-full w-full rounded-full border border-black/15"
                                style={{ backgroundColor: c.hex }}
                              />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Sizes */}
                    {product.sizes.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-[var(--theme-text)] me-1">
                          {locale === 'ar' ? 'المقاس:' : 'Size:'}
                        </span>
                        {product.sizes.map((size) => (
                          <button
                            key={size}
                            type="button"
                            onClick={() => setSelectedSize(size)}
                            className={`min-w-[40px] h-8 rounded-lg border px-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                              selectedSize === size
                                ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)] text-white'
                                : 'border-[var(--theme-border)] bg-[var(--theme-bg)] text-[var(--theme-text)] hover:border-[var(--theme-primary)]'
                            }`}
                          >
                            {size}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Quantity Stepper */}
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-semibold text-[var(--theme-text)]">
                        {locale === 'ar' ? 'الكمية:' : 'Quantity:'}
                      </span>
                      <div className="inline-flex h-9 items-center rounded-full border border-[var(--theme-border)] bg-[var(--theme-bg)] px-1.5">
                        <button
                          type="button"
                          onClick={() => setQty((q) => Math.max(1, q - 1))}
                          aria-label={locale === 'ar' ? 'إنقاص الكمية' : 'Decrease quantity'}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-full hover:bg-[var(--theme-bg-secondary)] cursor-pointer"
                        >
                          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <span className="min-w-[30px] text-center font-theme-mono text-xs font-bold tabular-nums">
                          {formatNumerals(qty, general.useArabicNumerals)}
                        </span>
                        <button
                          type="button"
                          onClick={() => setQty((q) => Math.min(50, q + 1))}
                          aria-label={locale === 'ar' ? 'زيادة الكمية' : 'Increase quantity'}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-full hover:bg-[var(--theme-bg-secondary)] cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    {/* Side-by-Side Primary Actions: Add to Cart + Buy Now (Matches Reference 3) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => onAddToCart(product, activeColor?.name[locale], composedSizeLabel, qty)}
                        className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[var(--theme-primary)] px-5 text-xs font-semibold text-white shadow-md hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer"
                      >
                        <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                        <span>{locale === 'ar' ? 'أضف إلى الحقيبة' : 'Add to Cart'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onBuyNow(product, activeColor?.name[locale], composedSizeLabel, qty)}
                        className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border-2 border-[var(--theme-primary)] bg-transparent px-5 text-xs font-semibold text-[var(--theme-primary)] hover:bg-[var(--theme-primary)] hover:text-white transition-colors cursor-pointer"
                      >
                        <Zap className="h-4 w-4" aria-hidden="true" />
                        <span>{locale === 'ar' ? 'اشترِ الآن' : 'Buy Now'}</span>
                      </button>
                    </div>

                    {/* 3 Sleek Utility Actions Row: Wishlist | Share Product | Notify Me */}
                    <div className="grid grid-cols-3 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onToggleWishlist(product)}
                        className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border px-2.5 text-[11px] font-medium transition-colors cursor-pointer ${
                          isWishlisted
                            ? 'border-rose-400 bg-rose-500/10 text-rose-500'
                            : 'border-[var(--theme-border)] bg-[var(--theme-bg)] text-[var(--theme-text)] hover:border-[var(--theme-primary)]'
                        }`}
                      >
                        <Heart className={`h-3.5 w-3.5 shrink-0 ${isWishlisted ? 'fill-current' : ''}`} aria-hidden="true" />
                        <span className="truncate">{locale === 'ar' ? 'المفضلة' : 'Wishlist'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const shareUrl = window.location.href;
                          navigator.clipboard?.writeText(shareUrl).catch(() => {});
                          onNotify?.(
                            'success',
                            locale === 'ar' ? 'تم نسخ الرابط' : 'Product Link Copied',
                            locale === 'ar'
                              ? `تم نسخ رابط "${product.title.ar}" للمشاركة الفورية.`
                              : `Share link for "${product.title.en}" copied to clipboard.`
                          );
                        }}
                        className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] px-2.5 text-[11px] font-medium text-[var(--theme-text)] hover:border-[var(--theme-primary)] transition-colors cursor-pointer"
                      >
                        <Share2 className="h-3.5 w-3.5 shrink-0 text-[var(--theme-primary)]" aria-hidden="true" />
                        <span className="truncate">{locale === 'ar' ? 'مشاركة' : 'Share'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onNotifyMe(product)}
                        className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border px-2.5 text-[11px] font-medium transition-colors cursor-pointer ${
                          isNotified
                            ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                            : 'border-[var(--theme-border)] bg-[var(--theme-bg)] text-[var(--theme-text)] hover:border-[var(--theme-primary)]'
                        }`}
                      >
                        <Bell className="h-3.5 w-3.5 shrink-0 text-[var(--theme-primary)]" aria-hidden="true" />
                        <span className="truncate">{locale === 'ar' ? 'نبهني' : 'Notify Me'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Far-Right Vertical Selling Feature Highlights Card (Matches Reference 3) */}
                  {pdpCfg.showMarketingIcons && (
                    <div
                      className={`${
                        isMobilePreview ? 'grid grid-cols-2 gap-2.5' : 'xl:col-span-4 grid grid-cols-2 xl:grid-cols-1 gap-3'
                      } rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-bg-secondary)]/55 p-3.5 shadow-xs`}
                    >
                      {[
                        {
                          icon: ShieldCheck,
                          en: '100% Authentic Craft',
                          ar: 'حرفية أصلية 100%',
                        },
                        {
                          icon: Truck,
                          en: '24h Riyadh Express',
                          ar: 'توصيل الرياض 24 ساعة',
                        },
                        {
                          icon: CreditCard,
                          en: '4× Split Tabby/Tamara',
                          ar: 'تقسيط 4 دفعات 0%',
                        },
                        {
                          icon: RefreshCw,
                          en: '14-Day Free Return',
                          ar: 'استرجاع مجاني 14 يوم',
                        },
                      ].map((feat) => {
                        const FeatIcon = feat.icon;
                        return (
                          <div key={feat.en} className="flex items-center gap-2.5">
                            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--theme-header-bg)] text-[var(--theme-primary)] border border-[var(--theme-border)] shadow-2xs">
                              <FeatIcon className="h-4 w-4" aria-hidden="true" />
                            </span>
                            <span className="text-[11px] font-semibold text-[var(--theme-text)] leading-snug">
                              {locale === 'ar' ? feat.ar : feat.en}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ===================================================================
         * DESIGN 02: STACKED CARDS GALLERY (Pixel-Perfect Ref 1 · 5-Card Fanned Deck + Bottom 4-Mode Dock)
         * ================================================================= */}
        {template === 'pdp_stacked_cards_gallery' && (
          <div className="rounded-[28px] border border-[var(--theme-border)] bg-[var(--theme-header-bg)] p-4 sm:p-6 lg:p-9 shadow-[0_26px_68px_-34px_rgba(36,22,26,0.22)]">
            <div className={`grid grid-cols-1 ${isMobilePreview ? 'gap-7' : 'lg:grid-cols-12 gap-8 lg:gap-10 items-center'}`}>
              {/* Left 7 Cols: 5-Card 3D Stacked Fanned Gallery + Bottom Media Dock */}
              <div className={isMobilePreview ? '' : 'lg:col-span-7'}>
                {/* Fanned Stacked Deck Stage */}
                <div className="relative flex items-center justify-center py-4 sm:py-6 min-h-[300px] sm:min-h-[400px] select-none overflow-hidden">
                  {/* Left Arrow */}
                  <button
                    type="button"
                    onClick={prevGalleryImage}
                    aria-label={locale === 'ar' ? 'الصورة السابقة' : 'Previous photo'}
                    className="absolute start-1 sm:start-2 top-1/2 -translate-y-1/2 z-40 inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--theme-border)] bg-[var(--theme-header-bg)]/95 text-[var(--theme-text)] shadow-lg hover:bg-[var(--theme-primary)] hover:text-white hover:border-[var(--theme-primary)] transition-colors cursor-pointer"
                  >
                    <ChevronLeft className={`h-5 w-5 ${locale === 'ar' ? 'rotate-180' : ''}`} aria-hidden="true" />
                  </button>

                  {/* 5 Overlapping Depth Cards (-2, -1, 0, +1, +2) */}
                  <div className="relative flex w-full max-w-[560px] items-center justify-center h-[280px] sm:h-[370px]">
                    {[-2, -1, 1, 2, 0].map((offset) => {
                      const idx = (activeImgIdx + offset + gallery.length) % gallery.length;
                      const isCenter = offset === 0;
                      const dirSign = locale === 'ar' ? -1 : 1;
                      const absOff = Math.abs(offset);
                      const translateX =
                        offset === 0
                          ? 0
                          : offset === -1
                            ? -34 * dirSign
                            : offset === 1
                              ? 34 * dirSign
                              : offset === -2
                                ? -56 * dirSign
                                : 56 * dirSign;
                      const scaleVal = isCenter ? 1 : absOff === 1 ? 0.85 : 0.72;
                      const zVal = isCenter ? 30 : absOff === 1 ? 20 : 10;
                      const opacityVal = isCenter ? 1 : absOff === 1 ? 0.92 : 0.78;
                      const skewVal =
                        isCenter && mediaMode === 'photos' && !isMobilePreview
                          ? locale === 'ar'
                            ? 2.5
                            : -2.5
                          : 0;
                      const centerExtraTransform =
                        isCenter && mediaMode === '3d'
                          ? ' perspective(900px) rotateY(-10deg) scale(1.03)'
                          : isCenter && mediaMode === '360'
                            ? ` rotate(${Math.sin((spinAngle * Math.PI) / 180) * 3}deg) scale(1.02)`
                            : '';

                      return (
                        <button
                          key={`stack-slot-${offset}`}
                          type="button"
                          onClick={() => {
                            if (!isCenter) {
                              setActiveImgIdx(idx);
                            } else if (mediaMode === '360') {
                              setSpinAngle((a) => a + 36);
                              nextGalleryImage();
                            } else {
                              setZoomed((z) => !z);
                            }
                          }}
                          aria-label={`${product.title[locale]} ${idx + 1}/${gallery.length}`}
                          style={{
                            zIndex: zVal,
                            opacity: opacityVal,
                            transform: `translateX(${translateX}%) scale(${scaleVal}) skewX(${skewVal}deg)${centerExtraTransform}`,
                          }}
                          className={`absolute top-1/2 -translate-y-1/2 overflow-hidden rounded-[22px] border-[3px] border-white dark:border-neutral-800 bg-[var(--theme-bg-secondary)] transition-all duration-500 ease-out cursor-pointer ${
                            isCenter
                              ? 'w-[64%] sm:w-[54%] h-[270px] sm:h-[360px] shadow-[0_26px_52px_-16px_rgba(15,23,42,0.34)]'
                              : absOff === 1
                                ? 'w-[54%] sm:w-[46%] h-[240px] sm:h-[320px] shadow-xl hover:brightness-105'
                                : 'w-[44%] sm:w-[38%] h-[205px] sm:h-[275px] shadow-md hidden xs:block sm:block'
                          }`}
                        >
                          <img
                            src={gallery[idx] ?? product.primaryImage}
                            alt={`${product.title[locale]} ${idx + 1}`}
                            referrerPolicy="no-referrer"
                            loading="eager"
                            decoding="async"
                            className={`h-full w-full object-cover object-top transition-transform duration-500 ${
                              isCenter && zoomed ? 'scale-120' : 'scale-100'
                            }`}
                          />

                          {/* Center Card Floating Counter Badge (1/5) */}
                          {isCenter && (
                            <span className="absolute top-3 end-3 rounded-full bg-black/65 px-2.5 py-1 font-theme-mono text-[11px] font-bold text-white backdrop-blur-sm tabular-nums">
                              {formatNumerals(activeImgIdx + 1, general.useArabicNumerals)}/
                              {formatNumerals(gallery.length, general.useArabicNumerals)}
                            </span>
                          )}

                          {/* Center Card Interactive Mode Overlays */}
                          {isCenter && mediaMode === 'video' && (
                            <span className="absolute inset-0 flex items-center justify-center bg-black/25">
                              <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-white/95 text-[var(--theme-primary)] shadow-xl">
                                <Play className="h-6 w-6 fill-current ms-0.5" aria-hidden="true" />
                              </span>
                            </span>
                          )}

                          {isCenter && mediaMode === '360' && (
                            <span className="absolute bottom-3 left-1/2 -translate-x-1/2 inline-flex items-center gap-1.5 rounded-full bg-black/65 px-3 py-1 text-[11px] font-bold text-white backdrop-blur-sm whitespace-nowrap">
                              <Rotate3d className="h-3.5 w-3.5" aria-hidden="true" />
                              {locale === 'ar' ? 'اضغط للتدوير 360°' : 'Tap to Spin 360°'}
                            </span>
                          )}

                          {isCenter && mediaMode === '3d' && (
                            <span className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/65 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-sm whitespace-nowrap">
                              {locale === 'ar' ? 'عرض ثلاثي الأبعاد' : '3D Depth View'}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Right Arrow */}
                  <button
                    type="button"
                    onClick={nextGalleryImage}
                    aria-label={locale === 'ar' ? 'الصورة التالية' : 'Next photo'}
                    className="absolute end-1 sm:end-2 top-1/2 -translate-y-1/2 z-40 inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--theme-border)] bg-[var(--theme-header-bg)]/95 text-[var(--theme-text)] shadow-lg hover:bg-[var(--theme-primary)] hover:text-white hover:border-[var(--theme-primary)] transition-colors cursor-pointer"
                  >
                    <ChevronRight className={`h-5 w-5 ${locale === 'ar' ? 'rotate-180' : ''}`} aria-hidden="true" />
                  </button>
                </div>

                {/* Bottom Centered 4-Mode Media Dock (Photos | Video | 360° | 3D — Matches Ref 1) */}
                <div className="mt-2 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
                  {(
                    [
                      { id: 'photos', icon: Camera, en: 'Photos', ar: 'الصور' },
                      { id: 'video', icon: Play, en: 'Video', ar: 'فيديو' },
                      { id: '360', icon: Rotate3d, en: '360°', ar: '360°' },
                      { id: '3d', icon: Box, en: '3D', ar: '3D' },
                    ] as const
                  ).map((mode) => {
                    const ModeIcon = mode.icon;
                    const isActive = mediaMode === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => {
                          setMediaMode(mode.id);
                          if (mode.id === '360') setSpinAngle((a) => (a + 24) % 360);
                        }}
                        className={`flex min-w-[68px] sm:min-w-[78px] flex-col items-center justify-center gap-1 rounded-2xl px-3 py-2.5 text-center transition-all cursor-pointer ${
                          isActive
                            ? 'bg-[var(--theme-primary)] text-white shadow-[0_14px_26px_-10px_var(--theme-primary)] scale-[1.03]'
                            : 'border border-[var(--theme-border)] bg-[var(--theme-bg)] text-[var(--theme-text)] hover:border-[var(--theme-primary)] hover:text-[var(--theme-primary)]'
                        }`}
                      >
                        <ModeIcon className="h-4 w-4" aria-hidden="true" />
                        <span className="text-[11px] font-semibold leading-none">
                          {locale === 'ar' ? mode.ar : mode.en}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right 5 Cols: Crisp Conversion Panel Matching Ref 1 */}
              <div className={`${isMobilePreview ? '' : 'lg:col-span-5'} space-y-4`}>
                {/* Crown Bestseller Pill + Title + Stars & Sold */}
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 border border-amber-400/40 px-3 py-1 text-[11px] font-bold text-amber-800 dark:text-amber-300 mb-2.5">
                    <Crown className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{locale === 'ar' ? 'الأكثر مبيعاً' : 'Bestseller'}</span>
                  </span>

                  <h1 className="font-theme-display text-2xl sm:text-[30px] font-bold text-[var(--theme-text)] leading-[1.15]">
                    {product.title[locale]}
                  </h1>

                  <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
                    <div className="flex items-center text-amber-400" aria-hidden="true">
                      {[0, 1, 2, 3, 4].map((s) => (
                        <Star key={s} className="h-3.5 w-3.5 fill-current" />
                      ))}
                    </div>
                    <span className="font-theme-mono font-bold text-[var(--theme-text)] tabular-nums">
                      {formatNumerals(product.rating.toFixed(1), general.useArabicNumerals)}
                    </span>
                    <span className="text-[var(--theme-text-muted)]">
                      ({formatNumerals(product.reviewCount, general.useArabicNumerals)}{' '}
                      {locale === 'ar' ? 'تقييم' : 'reviews'})
                    </span>
                    <span className="opacity-30">|</span>
                    <span className="font-medium text-[var(--theme-text-muted)] tabular-nums">
                      {formatNumerals(product.reviewCount * 14, general.useArabicNumerals)}{' '}
                      {locale === 'ar' ? 'تم بيعها' : 'sold'}
                    </span>
                  </div>
                </div>

                {/* Bold Global-Themed Price + Compare Price + Rose -% Pill */}
                {pdpCfg.showPriceSummaryBox && (
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <span className="font-theme-mono text-2xl sm:text-[32px] font-bold text-[var(--theme-primary)] tabular-nums">
                      {formatCurrency(product.priceSar, currency, locale, general.useArabicNumerals)}
                    </span>
                    {product.compareAtSar && (
                      <span className="font-theme-mono text-sm sm:text-base text-[var(--theme-text-muted)] line-through tabular-nums">
                        {formatCurrency(product.compareAtSar, currency, locale, general.useArabicNumerals)}
                      </span>
                    )}
                    {discountPct && (
                      <span className="rounded-full bg-[#F43F5E] px-3 py-0.5 font-theme-mono text-xs font-bold text-white tabular-nums">
                        -{formatNumerals(discountPct, general.useArabicNumerals)}%
                      </span>
                    )}
                  </div>
                )}

                {/* Color Swatches */}
                {(product.colors ?? []).length > 0 && (
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <span className="text-xs font-semibold text-[var(--theme-text)] min-w-[62px]">
                      {locale === 'ar' ? 'اللون:' : 'Color:'}
                    </span>
                    <div className="flex items-center gap-2.5">
                      {(product.colors ?? []).map((c, i) => (
                        <button
                          key={c.hex}
                          type="button"
                          onClick={() => setSelectedColorIdx(i)}
                          aria-label={c.name[locale]}
                          className={`h-7 w-7 rounded-full border-2 p-0.5 transition-transform cursor-pointer ${
                            i === selectedColorIdx
                              ? 'border-[var(--theme-primary)] scale-115 shadow-xs'
                              : 'border-transparent hover:scale-105'
                          }`}
                        >
                          <span
                            className="block h-full w-full rounded-full border border-black/15"
                            style={{ backgroundColor: c.hex }}
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Sizes */}
                {product.sizes.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-[var(--theme-text)] min-w-[62px]">
                      {locale === 'ar' ? 'المقاس:' : 'Size:'}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {product.sizes.map((size) => (
                        <button
                          key={size}
                          type="button"
                          onClick={() => setSelectedSize(size)}
                          className={`min-w-[38px] h-8 rounded-lg border px-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                            selectedSize === size
                              ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)] text-white'
                              : 'border-[var(--theme-border)] bg-[var(--theme-bg)] text-[var(--theme-text)] hover:border-[var(--theme-primary)]'
                          }`}
                        >
                          {size}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Quantity Pill Stepper */}
                <div className="flex items-center gap-3">
                  <span className="text-xs font-semibold text-[var(--theme-text)] min-w-[62px]">
                    {locale === 'ar' ? 'الكمية:' : 'Quantity:'}
                  </span>
                  <div className="inline-flex h-10 items-center rounded-full border border-[var(--theme-border)] bg-[var(--theme-bg)] px-1.5">
                    <button
                      type="button"
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      aria-label={locale === 'ar' ? 'إنقاص الكمية' : 'Decrease quantity'}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full hover:bg-[var(--theme-bg-secondary)] cursor-pointer"
                    >
                      <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <span className="min-w-[34px] text-center font-theme-mono text-xs font-bold tabular-nums">
                      {formatNumerals(qty, general.useArabicNumerals)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQty((q) => Math.min(50, q + 1))}
                      aria-label={locale === 'ar' ? 'زيادة الكمية' : 'Increase quantity'}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full hover:bg-[var(--theme-bg-secondary)] cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* Stacked Full-Width Solid Add to Cart + Outlined Buy Now (Matches Ref 1) */}
                <div className="space-y-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => onAddToCart(product, activeColor?.name[locale], composedSizeLabel, qty)}
                    className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[var(--theme-primary)] px-6 text-sm font-semibold text-white shadow-[0_14px_28px_-12px_var(--theme-primary)] hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer"
                  >
                    <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                    <span>{locale === 'ar' ? 'أضف إلى الحقيبة' : 'Add to Cart'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onBuyNow(product, activeColor?.name[locale], composedSizeLabel, qty)}
                    className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full border-2 border-[var(--theme-primary)] bg-transparent px-6 text-sm font-semibold text-[var(--theme-primary)] hover:bg-[var(--theme-primary)] hover:text-white transition-colors cursor-pointer"
                  >
                    <Zap className="h-4 w-4" aria-hidden="true" />
                    <span>{locale === 'ar' ? 'اشترِ الآن' : 'Buy Now'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ===================================================================
         * DESIGN 03: 3D PODIUM SHOWCASE (Pixel-Perfect Ref 2 · Glowing 3D Ring Podium + Glass Wings + 5 Pill Tabs)
         * ================================================================= */}
        {template === 'pdp_hologram_podium' && (
          <div className="rounded-[28px] border border-[var(--theme-border)] bg-[var(--theme-header-bg)] overflow-hidden shadow-[0_28px_72px_-36px_rgba(36,22,26,0.24)]">
            <div className="p-4 sm:p-6 lg:p-8">
              <div className={`grid grid-cols-1 ${isMobilePreview ? 'gap-7' : 'lg:grid-cols-12 gap-8 lg:gap-9 items-center'}`}>
                {/* Left 7 Cols: Luminous 3D Podium Studio Stage + Angled Wing Panels */}
                <div className={isMobilePreview ? '' : 'lg:col-span-7'}>
                  <div className="relative overflow-hidden rounded-[24px] bg-gradient-to-b from-[var(--theme-primary)]/[0.06] via-[var(--theme-bg-secondary)]/55 to-[var(--theme-primary)]/[0.13] border border-[var(--theme-border)]/70 px-3 sm:px-6 pt-6 pb-5">
                    {/* Ambient Studio Halo */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-64 w-64 rounded-full blur-3xl opacity-25"
                      style={{ background: 'radial-gradient(circle, var(--theme-primary) 0%, transparent 72%)' }}
                    />

                    {/* Prev / Next Floating Circular Arrows */}
                    <button
                      type="button"
                      onClick={prevGalleryImage}
                      aria-label={locale === 'ar' ? 'الصورة السابقة' : 'Previous view'}
                      className="absolute start-2.5 sm:start-4 top-1/2 -translate-y-1/2 z-30 inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--theme-border)] bg-[var(--theme-header-bg)]/95 text-[var(--theme-text)] shadow-md hover:bg-[var(--theme-primary)] hover:text-white transition-colors cursor-pointer"
                    >
                      <ChevronLeft className={`h-5 w-5 ${locale === 'ar' ? 'rotate-180' : ''}`} aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={nextGalleryImage}
                      aria-label={locale === 'ar' ? 'الصورة التالية' : 'Next view'}
                      className="absolute end-2.5 sm:end-4 top-1/2 -translate-y-1/2 z-30 inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--theme-border)] bg-[var(--theme-header-bg)]/95 text-[var(--theme-text)] shadow-md hover:bg-[var(--theme-primary)] hover:text-white transition-colors cursor-pointer"
                    >
                      <ChevronRight className={`h-5 w-5 ${locale === 'ar' ? 'rotate-180' : ''}`} aria-hidden="true" />
                    </button>

                    {/* 3D Podium Visual Assembly: Left Wings + Floating Center Hero + Right Wings */}
                    <div className="relative flex items-center justify-center min-h-[270px] sm:min-h-[345px] pb-7">
                      {/* Left Angled Glass Wing Panels (Hidden on narrow mobile for zero crowding) */}
                      {!isMobilePreview && (
                        <div className="hidden sm:flex items-center -me-6 z-10" style={{ perspective: '900px' }}>
                          <button
                            type="button"
                            onClick={() => setActiveImgIdx((activeImgIdx + 3) % gallery.length)}
                            className="h-36 w-20 overflow-hidden rounded-2xl border-2 border-white/85 dark:border-white/15 bg-white/30 shadow-lg transition-transform hover:scale-105 cursor-pointer opacity-85"
                            style={{ transform: 'rotateY(26deg) translateX(12px)' }}
                            aria-label="Angle 4"
                          >
                            <img
                              src={gallery[(activeImgIdx + 3) % gallery.length]}
                              alt=""
                              referrerPolicy="no-referrer"
                              loading="eager"
                              decoding="async"
                              className="h-full w-full object-cover object-top"
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveImgIdx((activeImgIdx + 1) % gallery.length)}
                            className="h-44 w-24 overflow-hidden rounded-2xl border-2 border-white/90 dark:border-white/20 bg-white/40 shadow-xl transition-transform hover:scale-105 cursor-pointer"
                            style={{ transform: 'rotateY(18deg)' }}
                            aria-label="Angle 2"
                          >
                            <img
                              src={gallery[(activeImgIdx + 1) % gallery.length]}
                              alt=""
                              referrerPolicy="no-referrer"
                              loading="eager"
                              decoding="async"
                              className="h-full w-full object-cover object-top"
                            />
                          </button>
                        </div>
                      )}

                      {/* Center Floating Hero Frame above 3D Luminous Concentric Ring Podium */}
                      <div className="relative z-20 flex flex-col items-center">
                        <button
                          type="button"
                          onClick={() => {
                            if (mediaMode === '360') {
                              setSpinAngle((a) => a + 45);
                              nextGalleryImage();
                            } else {
                              setZoomed((z) => !z);
                            }
                          }}
                          className="relative h-[225px] w-[195px] sm:h-[280px] sm:w-[245px] overflow-hidden rounded-[26px] border-[3px] border-white dark:border-neutral-800 bg-[var(--theme-header-bg)] shadow-[0_28px_50px_-18px_rgba(15,23,42,0.38)] cursor-pointer transition-transform duration-500"
                          style={
                            mediaMode === '3d'
                              ? { transform: 'perspective(900px) rotateY(-10deg) translateY(-6px)' }
                              : mediaMode === '360'
                                ? { transform: `translateY(-4px) rotate(${Math.sin((spinAngle * Math.PI) / 180) * 3}deg)` }
                                : undefined
                          }
                        >
                          <img
                            src={gallery[activeImgIdx] ?? product.primaryImage}
                            alt={product.title[locale]}
                            referrerPolicy="no-referrer"
                            loading="eager"
                            decoding="async"
                            className={`h-full w-full object-cover object-top transition-transform duration-500 ${
                              zoomed ? 'scale-120' : 'scale-100'
                            }`}
                          />
                          {mediaMode === 'video' && (
                            <span className="absolute inset-0 flex items-center justify-center bg-black/25">
                              <span className="inline-flex h-13 w-13 items-center justify-center rounded-full bg-white/95 text-[var(--theme-primary)] shadow-xl">
                                <Play className="h-5 w-5 fill-current ms-0.5" aria-hidden="true" />
                              </span>
                            </span>
                          )}
                        </button>

                        {/* Luminous Double Concentric 3D Light-Ring Podium (Matches Ref 2) */}
                        <div aria-hidden="true" className="relative -mt-4 flex items-center justify-center w-[260px] sm:w-[340px] h-14 pointer-events-none">
                          {/* Outer Glowing Ring */}
                          <div className="absolute inset-x-0 bottom-0 h-11 rounded-[100%] border-2 border-[var(--theme-primary)]/35 bg-gradient-to-r from-transparent via-[var(--theme-primary)]/12 to-transparent shadow-[0_0_24px_rgba(255,255,255,0.65)]" />
                          {/* Inner Bright Specular Ring */}
                          <div className="absolute inset-x-8 bottom-1.5 h-8 rounded-[100%] border-2 border-white/90 dark:border-white/40 bg-[var(--theme-primary)]/[0.08] shadow-[0_4px_20px_var(--theme-primary)]" />
                          {/* Specular Warm Light Nodes on Ring Rim */}
                          <span className="absolute bottom-1 left-[26%] h-2 w-6 rounded-full bg-amber-200 blur-[2px] opacity-90" />
                          <span className="absolute bottom-1 right-[26%] h-2 w-6 rounded-full bg-amber-200 blur-[2px] opacity-90" />
                        </div>
                      </div>

                      {/* Right Angled Glass Wing Panels */}
                      {!isMobilePreview && (
                        <div className="hidden sm:flex items-center -ms-6 z-10" style={{ perspective: '900px' }}>
                          <button
                            type="button"
                            onClick={() => setActiveImgIdx((activeImgIdx + 2) % gallery.length)}
                            className="h-44 w-24 overflow-hidden rounded-2xl border-2 border-white/90 dark:border-white/20 bg-white/40 shadow-xl transition-transform hover:scale-105 cursor-pointer"
                            style={{ transform: 'rotateY(-18deg)' }}
                            aria-label="Angle 3"
                          >
                            <img
                              src={gallery[(activeImgIdx + 2) % gallery.length]}
                              alt=""
                              referrerPolicy="no-referrer"
                              loading="eager"
                              decoding="async"
                              className="h-full w-full object-cover object-top"
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveImgIdx((activeImgIdx + 4) % gallery.length)}
                            className="h-36 w-20 overflow-hidden rounded-2xl border-2 border-white/85 dark:border-white/15 bg-white/30 shadow-lg transition-transform hover:scale-105 cursor-pointer opacity-85"
                            style={{ transform: 'rotateY(-26deg) translateX(-12px)' }}
                            aria-label="Angle 5"
                          >
                            <img
                              src={gallery[(activeImgIdx + 4) % gallery.length]}
                              alt=""
                              referrerPolicy="no-referrer"
                              loading="eager"
                              decoding="async"
                              className="h-full w-full object-cover object-top"
                            />
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Bottom Centered 4 Squircle Media Dock Buttons (Photos | 360° | 3D | Video — Matches Ref 2) */}
                    <div className="relative z-20 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 pt-1">
                      {(
                        [
                          { id: 'photos', icon: Camera, en: 'Photos', ar: 'الصور' },
                          { id: '360', icon: Rotate3d, en: '360°', ar: '360°' },
                          { id: '3d', icon: Box, en: '3D', ar: '3D' },
                          { id: 'video', icon: Play, en: 'Video', ar: 'فيديو' },
                        ] as const
                      ).map((mode) => {
                        const ModeIcon = mode.icon;
                        const isActive = mediaMode === mode.id;
                        return (
                          <button
                            key={mode.id}
                            type="button"
                            onClick={() => {
                              setMediaMode(mode.id);
                              if (mode.id === '360') setSpinAngle((a) => (a + 30) % 360);
                            }}
                            className={`flex h-[62px] min-w-[68px] sm:min-w-[74px] flex-col items-center justify-center gap-1 rounded-[20px] px-3 text-center transition-all cursor-pointer ${
                              isActive
                                ? 'bg-[var(--theme-primary)] text-white shadow-[0_14px_26px_-10px_var(--theme-primary)] scale-[1.04]'
                                : 'border border-[var(--theme-border)] bg-[var(--theme-header-bg)]/95 text-[var(--theme-text)] hover:border-[var(--theme-primary)] hover:text-[var(--theme-primary)] shadow-xs'
                            }`}
                          >
                            <ModeIcon className="h-4 w-4" aria-hidden="true" />
                            <span className="text-[11px] font-semibold leading-none">
                              {locale === 'ar' ? mode.ar : mode.en}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Right 5 Cols: Conversion Details + 3-Icon Trust Mini-Row (Matches Ref 2) */}
                <div className={`${isMobilePreview ? '' : 'lg:col-span-5'} space-y-4`}>
                  <div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 border border-amber-400/40 px-3 py-1 text-[11px] font-bold text-amber-800 dark:text-amber-300 mb-2">
                      <Crown className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{locale === 'ar' ? 'الأكثر مبيعاً' : 'Bestseller'}</span>
                    </span>

                    <h1 className="font-theme-display text-2xl sm:text-[30px] font-bold text-[var(--theme-text)] leading-[1.15]">
                      {product.title[locale]}
                    </h1>

                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                      <div className="flex items-center text-amber-400" aria-hidden="true">
                        {[0, 1, 2, 3, 4].map((s) => (
                          <Star key={s} className="h-3.5 w-3.5 fill-current" />
                        ))}
                      </div>
                      <span className="font-theme-mono font-bold text-[var(--theme-text)] tabular-nums">
                        {formatNumerals(product.rating.toFixed(1), general.useArabicNumerals)}
                      </span>
                      <span className="text-[var(--theme-text-muted)]">
                        ({formatNumerals(product.reviewCount, general.useArabicNumerals)}{' '}
                        {locale === 'ar' ? 'تقييم' : 'reviews'})
                      </span>
                      <span className="opacity-30">|</span>
                      <span className="font-medium text-[var(--theme-text-muted)] tabular-nums">
                        {formatNumerals(product.reviewCount * 14, general.useArabicNumerals)}{' '}
                        {locale === 'ar' ? 'تم بيعها' : 'sold'}
                      </span>
                    </div>
                  </div>

                  {/* Price Row */}
                  {pdpCfg.showPriceSummaryBox && (
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="font-theme-mono text-2xl sm:text-[32px] font-bold text-[var(--theme-primary)] tabular-nums">
                        {formatCurrency(product.priceSar, currency, locale, general.useArabicNumerals)}
                      </span>
                      {product.compareAtSar && (
                        <span className="font-theme-mono text-sm sm:text-base text-[var(--theme-text-muted)] line-through tabular-nums">
                          {formatCurrency(product.compareAtSar, currency, locale, general.useArabicNumerals)}
                        </span>
                      )}
                      {discountPct && (
                        <span className="rounded-full bg-[#F43F5E] px-3 py-0.5 font-theme-mono text-xs font-bold text-white tabular-nums">
                          -{formatNumerals(discountPct, general.useArabicNumerals)}%
                        </span>
                      )}
                    </div>
                  )}

                  {/* Colors */}
                  {(product.colors ?? []).length > 0 && (
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="text-xs font-semibold text-[var(--theme-text)] min-w-[62px]">
                        {locale === 'ar' ? 'اللون:' : 'Color:'}
                      </span>
                      <div className="flex items-center gap-2.5">
                        {(product.colors ?? []).map((c, i) => (
                          <button
                            key={c.hex}
                            type="button"
                            onClick={() => setSelectedColorIdx(i)}
                            aria-label={c.name[locale]}
                            className={`h-7 w-7 rounded-full border-2 p-0.5 transition-transform cursor-pointer ${
                              i === selectedColorIdx
                                ? 'border-[var(--theme-primary)] scale-115 shadow-xs'
                                : 'border-transparent hover:scale-105'
                            }`}
                          >
                            <span
                              className="block h-full w-full rounded-full border border-black/15"
                              style={{ backgroundColor: c.hex }}
                            />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Sizes */}
                  {product.sizes.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-[var(--theme-text)] min-w-[62px]">
                        {locale === 'ar' ? 'المقاس:' : 'Size:'}
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {product.sizes.map((size) => (
                          <button
                            key={size}
                            type="button"
                            onClick={() => setSelectedSize(size)}
                            className={`min-w-[38px] h-8 rounded-lg border px-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                              selectedSize === size
                                ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)] text-white'
                                : 'border-[var(--theme-border)] bg-[var(--theme-bg)] text-[var(--theme-text)] hover:border-[var(--theme-primary)]'
                            }`}
                          >
                            {size}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Quantity */}
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-semibold text-[var(--theme-text)] min-w-[62px]">
                      {locale === 'ar' ? 'الكمية:' : 'Quantity:'}
                    </span>
                    <div className="inline-flex h-10 items-center rounded-full border border-[var(--theme-border)] bg-[var(--theme-bg)] px-1.5">
                      <button
                        type="button"
                        onClick={() => setQty((q) => Math.max(1, q - 1))}
                        aria-label={locale === 'ar' ? 'إنقاص الكمية' : 'Decrease quantity'}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-full hover:bg-[var(--theme-bg-secondary)] cursor-pointer"
                      >
                        <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <span className="min-w-[34px] text-center font-theme-mono text-xs font-bold tabular-nums">
                        {formatNumerals(qty, general.useArabicNumerals)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setQty((q) => Math.min(50, q + 1))}
                        aria-label={locale === 'ar' ? 'زيادة الكمية' : 'Increase quantity'}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-full hover:bg-[var(--theme-bg-secondary)] cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {/* Add to Cart + Buy Now Stacked Pills */}
                  <div className="space-y-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => onAddToCart(product, activeColor?.name[locale], composedSizeLabel, qty)}
                      className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-[var(--theme-primary)] px-6 text-sm font-semibold text-white shadow-[0_14px_28px_-12px_var(--theme-primary)] hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer"
                    >
                      <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                      <span>{locale === 'ar' ? 'أضف إلى الحقيبة' : 'Add to Cart'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onBuyNow(product, activeColor?.name[locale], composedSizeLabel, qty)}
                      className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full border-2 border-[var(--theme-primary)] bg-transparent px-6 text-sm font-semibold text-[var(--theme-primary)] hover:bg-[var(--theme-primary)] hover:text-white transition-colors cursor-pointer"
                    >
                      <Zap className="h-4 w-4" aria-hidden="true" />
                      <span>{locale === 'ar' ? 'اشترِ الآن' : 'Buy Now'}</span>
                    </button>
                  </div>

                  {/* 3-Column Trust Mini-Row (Free Shipping | Easy Returns | Secure Payment — Matches Ref 2) */}
                  {pdpCfg.showMarketingIcons && (
                    <div className="grid grid-cols-3 divide-x rtl:divide-x-reverse divide-[var(--theme-border)] pt-2">
                      {[
                        { icon: Truck, en: 'Free Shipping', ar: 'شحن مجاني' },
                        { icon: ShieldCheck, en: 'Easy Returns', ar: 'استرجاع ميسّر' },
                        { icon: Lock, en: 'Secure Payment', ar: 'دفع آمن' },
                      ].map((trust) => {
                        const TrustIcon = trust.icon;
                        return (
                          <div key={trust.en} className="flex flex-col items-center justify-center gap-1.5 px-2 text-center">
                            <TrustIcon className="h-5 w-5 text-[var(--theme-primary)]" aria-hidden="true" />
                            <span className="text-[11px] font-semibold text-[var(--theme-text)] leading-tight">
                              {locale === 'ar' ? trust.ar : trust.en}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Bottom Full-Width 5-Pill Tab Bar (Overview | Specifications | Features | Reviews | Q&A — Matches Ref 2) */}
            <div className="border-t border-[var(--theme-border)] bg-[var(--theme-bg-secondary)]/55 px-3 sm:px-6 py-3.5">
              <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0 sm:grid sm:grid-cols-5">
                {(
                  [
                    { id: 'overview', icon: ShoppingBag, en: 'Overview', ar: 'نظرة عامة' },
                    { id: 'specs', icon: Settings, en: 'Specifications', ar: 'المواصفات' },
                    { id: 'features', icon: Star, en: 'Features', ar: 'المميزات' },
                    { id: 'reviews', icon: Award, en: 'Reviews', ar: 'التقييمات' },
                    { id: 'qa', icon: MessageSquare, en: 'Q&A', ar: 'الأسئلة' },
                  ] as const
                ).map((tab) => {
                  const TabIcon = tab.icon;
                  const active = podiumTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setPodiumTab(tab.id)}
                      className={`inline-flex items-center justify-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                        active
                          ? 'bg-[var(--theme-primary)] text-white shadow-md'
                          : 'bg-transparent text-[var(--theme-text)] hover:bg-[var(--theme-header-bg)]'
                      }`}
                    >
                      <TabIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{locale === 'ar' ? tab.ar : tab.en}</span>
                    </button>
                  );
                })}
              </div>

              {/* Interactive Tab Content Panel */}
              <div className="mt-4 rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-header-bg)] p-4 sm:p-5 text-xs sm:text-sm text-[var(--theme-text-muted)] leading-relaxed">
                {pdpTabContent(podiumTab)}
              </div>
            </div>
          </div>
        )}

        {/* Shared Optional Conversion Power-Tools (Bulk Tiers, Shipping Meter, Coupon & Size Guide) */}
        {renderOptionalConversionTools()}

        {/* ===================================================================
         * HIGH-CONVERTING UPSELL BUNDLE ("Frequently Bought Together")
         * ================================================================= */}
        {pdpCfg.showUpsellBundle && bundleCandidates.length > 0 && (
          <div className="mt-12 rounded-[26px] border border-[var(--theme-border)] bg-gradient-to-br from-[var(--theme-bg-secondary)]/85 via-[var(--theme-header-bg)] to-[var(--theme-bg-secondary)]/60 p-5 sm:p-8 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--theme-primary)]">
                  {locale === 'ar' ? 'تنسيق فاخر بلمسة واحدة' : 'Frequently Bought Together · Upsell Bundle'}
                </p>
                <h2 className="font-theme-display text-2xl sm:text-3xl font-semibold text-[var(--theme-text)] mt-0.5">
                  {locale === 'ar' ? 'أكملي إطلالتك واحصلي على شحن مجاني فوري' : 'Complete the Ensemble & Save 10%'}
                </h2>
              </div>
              <span className="rounded-full bg-[var(--theme-primary)] px-3.5 py-1 text-[11px] font-bold text-white">
                {locale === 'ar' ? 'خصم الباقة 10%' : 'Bundle Privilege -10%'}
              </span>
            </div>

            <div className={`grid grid-cols-1 ${isMobilePreview ? 'gap-4' : 'lg:grid-cols-12 gap-6 items-center'}`}>
              <div className={`${isMobilePreview ? '' : 'lg:col-span-8'} grid grid-cols-1 sm:grid-cols-3 gap-3`}>
                {/* Anchor Current Product */}
                <div className="flex sm:flex-col items-center gap-3 rounded-2xl border-2 border-[var(--theme-primary)] bg-[var(--theme-header-bg)] p-3">
                  <img
                    src={product.primaryImage}
                    alt={product.title[locale]}
                    referrerPolicy="no-referrer"
                    className="h-20 w-16 sm:h-28 sm:w-full rounded-xl object-cover object-top shrink-0"
                  />
                  <div className="min-w-0 flex-1 sm:w-full">
                    <span className="text-[10px] font-bold uppercase text-[var(--theme-primary)]">
                      {locale === 'ar' ? 'القطعة الحالية' : 'This Piece'}
                    </span>
                    <p className="text-xs font-semibold line-clamp-1">{product.title[locale]}</p>
                    <p className="font-theme-mono text-xs font-bold text-[var(--theme-primary)] tabular-nums mt-0.5">
                      {formatCurrency(product.priceSar, currency, locale, general.useArabicNumerals)}
                    </p>
                  </div>
                </div>

                {/* Companion Upsell Checkboxes */}
                {bundleCandidates.map((cand) => {
                  const checked = selectedBundleIds.includes(cand.id);
                  return (
                    <label
                      key={cand.id}
                      className={`flex sm:flex-col items-center gap-3 rounded-2xl border p-3 cursor-pointer transition-all ${
                        checked
                          ? 'border-[var(--theme-primary)] bg-[var(--theme-header-bg)] shadow-xs'
                          : 'border-[var(--theme-border)] bg-[var(--theme-bg)]/60 opacity-70'
                      }`}
                    >
                      <div className="relative h-20 w-16 sm:h-28 sm:w-full shrink-0 overflow-hidden rounded-xl">
                        <img
                          src={cand.primaryImage}
                          alt={cand.title[locale]}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover object-top"
                        />
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedBundleIds((prev) =>
                              prev.includes(cand.id)
                                ? prev.filter((id) => id !== cand.id)
                                : [...prev, cand.id]
                            )
                          }
                          className="absolute top-2 end-2 h-4 w-4 accent-[var(--theme-primary)] cursor-pointer"
                        />
                      </div>
                      <div className="min-w-0 flex-1 sm:w-full">
                        <p className="text-xs font-semibold line-clamp-1">{cand.title[locale]}</p>
                        <p className="font-theme-mono text-xs font-bold text-[var(--theme-primary)] tabular-nums mt-0.5">
                          {formatCurrency(cand.priceSar, currency, locale, general.useArabicNumerals)}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>

              {/* Bundle Total & 1-Click CTA */}
              <div className={`${isMobilePreview ? '' : 'lg:col-span-4'} rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-header-bg)] p-5 space-y-3`}>
                {(() => {
                  const selectedExtras = bundleCandidates.filter((b) => selectedBundleIds.includes(b.id));
                  const sum = product.priceSar + selectedExtras.reduce((s, x) => s + x.priceSar, 0);
                  const bundleTotal = Math.round(sum * 0.9);
                  const saved = sum - bundleTotal;
                  return (
                    <>
                      <p className="text-xs text-[var(--theme-text-muted)]">
                        {locale === 'ar'
                          ? `إجمالي الباقة (${1 + selectedExtras.length} قطع):`
                          : `Bundle Total (${1 + selectedExtras.length} pieces):`}
                      </p>
                      <div className="flex items-baseline gap-2.5">
                        <span className="font-theme-mono text-2xl font-bold text-[var(--theme-primary)] tabular-nums">
                          {formatCurrency(bundleTotal, currency, locale, general.useArabicNumerals)}
                        </span>
                        <span className="font-theme-mono text-xs text-[var(--theme-text-muted)] line-through tabular-nums">
                          {formatCurrency(sum, currency, locale, general.useArabicNumerals)}
                        </span>
                      </div>
                      <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                        {locale === 'ar'
                          ? `توفرين ${formatCurrency(saved, currency, locale, general.useArabicNumerals)} + شحن سريع مجاني`
                          : `You save ${formatCurrency(saved, currency, locale, general.useArabicNumerals)} + Free Express Shipping`}
                      </p>
                      <button
                        type="button"
                        onClick={handleAddBundleToCart}
                        className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[var(--theme-primary)] px-5 text-xs font-semibold text-white shadow-md hover:brightness-110 cursor-pointer"
                      >
                        <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                        <span>
                          {locale === 'ar' ? 'إضافة الباقة كاملة للسلة' : 'Add Complete Look to Bag'}
                        </span>
                      </button>
                    </>
                  );
                })()}
              </div>
            </div>
          </div>
        )}

        {String(product.description?.[locale] || product.description?.ar || product.description?.en || '').trim() ? (
          <div className="mt-12 pt-10 border-t border-[var(--theme-border)]">
            <h2 className="font-theme-display text-2xl sm:text-3xl font-semibold text-[var(--theme-text)] mb-4">
              {locale === 'ar' ? 'تفاصيل المنتج' : 'Product details'}
            </h2>
            <p className="text-sm sm:text-base leading-relaxed text-[var(--theme-text)] whitespace-pre-wrap">
              {String(product.description?.[locale] || product.description?.ar || product.description?.en || '').trim()}
            </p>
          </div>
        ) : null}

        {/* ===================================================================
         * PRODUCT CUSTOMER REVIEWS & VERIFIED REVIEW COMPOSER
         * ================================================================= */}
        {pdpCfg.showReviewsTab && (
        <div className="mt-12 pt-10 border-t border-[var(--theme-border)]">
          <div className={`grid grid-cols-1 ${isMobilePreview ? 'gap-6' : 'lg:grid-cols-12 gap-8'}`}>
            <div className={`${isMobilePreview ? '' : 'lg:col-span-7'} space-y-4`}>
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-theme-display text-2xl sm:text-3xl font-semibold text-[var(--theme-text)]">
                  {locale === 'ar' ? 'تقييمات عميلات هذه القطعة' : 'Verified Client Reviews'}
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/15 px-3 py-1 font-theme-mono text-xs font-bold text-amber-700 dark:text-amber-300">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  {formatNumerals(product.rating.toFixed(1), general.useArabicNumerals)} / 5.0
                </span>
              </div>

              <div className="space-y-3">
                {productReviews.length === 0 ? (
                  <p className="text-xs sm:text-sm text-[var(--theme-text-muted)]">
                    {locale === 'ar' ? 'لا توجد تقييمات بعد' : 'No reviews yet'}
                  </p>
                ) : null}
                {productReviews.map((rev) => (
                  <article
                    key={rev.id}
                    className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-header-bg)] p-4 shadow-2xs"
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div>
                        <p className="text-xs font-bold text-[var(--theme-text)]">{rev.author}</p>
                        <p className="text-[11px] text-[var(--theme-text-muted)]">{rev.city[locale]}</p>
                      </div>
                      <div className="flex items-center gap-0.5 text-amber-400">
                        {Array.from({ length: rev.rating }).map((_, s) => (
                          <Star key={s} className="h-3.5 w-3.5 fill-current" />
                        ))}
                      </div>
                    </div>
                    <p className="text-xs sm:text-sm leading-relaxed text-[var(--theme-text-muted)]">
                      {rev.comment}
                    </p>
                  </article>
                ))}
              </div>
            </div>

            <form
              onSubmit={handleSubmitReview}
              className={`${isMobilePreview ? '' : 'lg:col-span-5'} rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-header-bg)] p-5 space-y-3.5 self-start`}
            >
              <h3 className="font-theme-display text-xl font-semibold text-[var(--theme-text)]">
                {locale === 'ar' ? 'أضيفي تقييمك للقطعة' : 'Write a Client Review'}
              </h3>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((starVal) => (
                  <button
                    key={starVal}
                    type="button"
                    onClick={() => setNewReviewRating(starVal)}
                    aria-label={`${starVal} stars`}
                    className="p-0.5 cursor-pointer"
                  >
                    <Star
                      className={`h-5 w-5 ${
                        starVal <= newReviewRating
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-[var(--theme-border)]'
                      }`}
                    />
                  </button>
                ))}
              </div>
              <textarea
                rows={3}
                required
                value={newReviewText}
                onChange={(e) => setNewReviewText(e.target.value)}
                placeholder={
                  locale === 'ar'
                    ? 'شاركي تجربتك مع القماش والمقاس وسرعة التوصيل...'
                    : 'Share your impression of the silk drape, fit, and delivery...'
                }
                className="w-full rounded-xl border border-[var(--theme-border)] bg-transparent p-3 text-xs focus:border-[var(--theme-primary)] focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex min-h-[42px] w-full items-center justify-center rounded-full bg-[var(--theme-primary)] text-xs font-semibold text-white shadow-sm hover:brightness-110 cursor-pointer"
              >
                {locale === 'ar' ? 'نشر التقييم' : 'Publish Verified Review'}
              </button>
            </form>
          </div>
        </div>
        )}

        {/* ===================================================================
         * GOOGLE MAPS PLATFORM BOUTIQUE STORE LOCATOR ON PRODUCT PAGE
         * ================================================================= */}
        <div className="mt-12 pt-10 border-t border-[var(--theme-border)]">
          <BoutiqueLocatorMap locale={locale} isMobilePreview={isMobilePreview} compact />
        </div>

        {/* Related Pieces */}
        <div className="mt-14 pt-10 border-t border-[var(--theme-border)]">
          <h2 className="font-theme-display text-2xl sm:text-3xl font-semibold text-[var(--theme-text)] mb-6">
            {locale === 'ar' ? 'قطع قد تنال إعجابك' : 'Related Couture Pieces'}
          </h2>
          <div className={`grid ${isMobilePreview ? 'grid-cols-2' : 'grid-cols-2 lg:grid-cols-4'} gap-4`}>
            {related.map((item) => (
              <div
                key={item.id}
                className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-header-bg)] p-2.5 hover:shadow-md transition-shadow"
              >
                <button
                  type="button"
                  onClick={() => onOpenProduct(item)}
                  className="text-start cursor-pointer"
                >
                  <div className="aspect-[4/4.5] overflow-hidden rounded-xl bg-[var(--theme-bg-secondary)] mb-2.5">
                    <img
                      src={item.primaryImage}
                      alt={item.title[locale]}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
                    />
                  </div>
                  <p className="text-xs font-semibold line-clamp-1">{item.title[locale]}</p>
                  <p className="font-theme-mono text-xs font-bold text-[var(--theme-primary)] mt-0.5 tabular-nums">
                    {formatCurrency(item.priceSar, currency, locale, general.useArabicNumerals)}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => onAddToCart(item, (item.colors ?? [])[0]?.name[locale], item.sizes[0], 1)}
                  className="mt-2.5 inline-flex min-h-[34px] w-full items-center justify-center gap-1.5 rounded-full border border-[var(--theme-primary)]/40 text-[11px] font-semibold text-[var(--theme-primary)] hover:bg-[var(--theme-primary)] hover:text-white transition-colors cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{locale === 'ar' ? 'إضافة سريعة' : 'Quick Add'}</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
});

/* ============================================================================
 * 3. FULL SHOPPING CART PAGE
 * ========================================================================== */
export const CartPage: React.FC<{
  config: ThemeConfig;
  locale: Locale;
  currency: CurrencyCode;
  isMobilePreview: boolean;
  items: CartItem[];
  onUpdateQty: (id: string, delta: number) => void;
  onNavigate: (route: StorePageRoute) => void;
  onApplyPromoCode?: (code: string) => void;
  onNotify?: (variant: PopupAlertVariant, title: string, message: string) => void;
}> = memo(function CartPage({
  config,
  locale,
  currency,
  isMobilePreview,
  items,
  onUpdateQty,
  onNavigate,
  onApplyPromoCode,
  onNotify,
}) {
  const [promoCode, setPromoCode] = useState('');
  const [validatingPromo, setValidatingPromo] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discountSar: number } | null>(null);
  const { general } = config;

  const subtotal = items.reduce((s, i) => s + i.priceSar * i.qty, 0);
  const discount = appliedCoupon ? Math.min(appliedCoupon.discountSar, subtotal) : 0;
  // Never invent SAR fees — live zone quote happens on Checkout for this store_id
  const shipping = 0;
  const total = Math.max(0, subtotal - discount + shipping);
  const freeShipProgress = 0;

  const handleValidateCartCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = promoCode.trim().toUpperCase();
    if (!code) return;
    setValidatingPromo(true);
    try {
      const resp = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, subtotalSar: subtotal }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.valid) {
        setAppliedCoupon(null);
        onNotify?.(
          resp.status === 422 ? 'warning' : 'error',
          locale === 'ar' ? 'كوبون غير مفعل' : 'Coupon Rejected',
          locale === 'ar' ? data.errorAr || data.error : data.error || 'Coupon code invalid.'
        );
        return;
      }
      setAppliedCoupon({ code: data.code, discountSar: data.discountSar });
      onApplyPromoCode?.(data.code);
      onNotify?.(
        'success',
        locale === 'ar' ? 'تم تطبيق الكوبون بنجاح' : 'Live Coupon Applied',
        locale === 'ar'
          ? `خصم ${formatCurrency(data.discountSar, currency, locale, general.useArabicNumerals)} باستخدام ${data.code}`
          : `Saved ${formatCurrency(data.discountSar, currency, locale, general.useArabicNumerals)} using ${data.code}`
      );
    } catch {
      onNotify?.('error', 'Network Error', 'Unable to validate coupon right now.');
    } finally {
      setValidatingPromo(false);
    }
  };

  return (
    <div className="min-h-[70vh] bg-[var(--theme-bg)]">
      <PageHeaderBar
        locale={locale}
        title={locale === 'ar' ? 'حقيبة التسوق' : 'Your Shopping Bag'}
        subtitle={
          locale === 'ar'
            ? 'منتجات سلة التسوق ورمز الخصم من خادم هذا المتجر.'
            : 'Cart items and coupon codes from this store server.'
        }
        onNavigate={onNavigate}
      />

      <div className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8 py-8">
        {items.length === 0 ? (
          <div className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-header-bg)] p-12 text-center">
            <ShoppingBag className="mx-auto h-10 w-10 text-[var(--theme-text-muted)] mb-3" />
            <p className="text-base font-semibold mb-2">
              {locale === 'ar' ? 'حقيبة التسوق فارغة حالياً' : 'Your shopping bag is empty'}
            </p>
            <button
              type="button"
              onClick={() => onNavigate('shop')}
              className="mt-3 inline-flex min-h-[44px] items-center rounded-full bg-[var(--theme-primary)] px-6 text-xs font-semibold text-white cursor-pointer"
            >
              {locale === 'ar' ? 'تصفح المتجر' : 'Explore Collection'}
            </button>
          </div>
        ) : (
          <div className={`grid grid-cols-1 ${isMobilePreview ? 'gap-6' : 'lg:grid-cols-12 gap-8'}`}>
            {/* Items */}
            <div className={`${isMobilePreview ? '' : 'lg:col-span-8'} space-y-4`}>
              <div className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-header-bg)] p-4">
                <p className="text-xs font-medium text-[var(--theme-text-muted)]">
                  {locale === 'ar'
                    ? 'رسوم الشحن تُحسب عند إتمام الطلب حسب مدينة التوصيل ومناطق المتجر.'
                    : 'Shipping is calculated at checkout from this store’s zones for your city.'}
                </p>
              </div>

              <div className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-header-bg)] divide-y divide-[var(--theme-border)]">
                {items.map((item) => (
                  <div key={item.id} className="flex items-center gap-4 p-4 sm:p-5">
                    <img
                      src={item.image}
                      alt={item.title[locale]}
                      referrerPolicy="no-referrer"
                      className="h-24 w-20 rounded-xl object-cover object-top shrink-0 bg-[var(--theme-bg-secondary)]"
                    />
                    <div className="flex-1 min-w-0">
                      <h3 className="text-sm font-semibold truncate">{item.title[locale]}</h3>
                      <p className="text-xs text-[var(--theme-text-muted)] mt-0.5 truncate">
                        {item.subtitle[locale]}
                      </p>
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                        <div className="inline-flex items-center rounded-full border border-[var(--theme-border)]">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.id, -1)}
                            className="inline-flex h-8 w-8 items-center justify-center hover:bg-[var(--theme-bg-secondary)] rounded-s-full cursor-pointer"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="px-3 font-theme-mono text-xs font-semibold tabular-nums">
                            {formatNumerals(item.qty, general.useArabicNumerals)}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.id, 1)}
                            className="inline-flex h-8 w-8 items-center justify-center hover:bg-[var(--theme-bg-secondary)] rounded-e-full cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <span className="font-theme-mono text-sm font-bold text-[var(--theme-primary)] tabular-nums">
                          {formatCurrency(item.priceSar * item.qty, currency, locale, general.useArabicNumerals)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Summary */}
            <div className={isMobilePreview ? '' : 'lg:col-span-4'}>
              <div className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-header-bg)] p-6 space-y-4 sticky top-24">
                <h2 className="font-theme-display text-xl font-semibold">
                  {locale === 'ar' ? 'ملخص الطلب' : 'Order Summary'}
                </h2>

                <form onSubmit={handleValidateCartCoupon} className="flex gap-2">
                  <input
                    type="text"
                    value={promoCode}
                    onChange={(e) => setPromoCode(e.target.value)}
                    placeholder={locale === 'ar' ? 'كود الخصم' : 'Promo code'}
                    className="flex-1 rounded-xl border border-[var(--theme-border)] bg-transparent px-3 py-2 font-theme-mono text-xs uppercase focus:outline-none focus:border-[var(--theme-primary)]"
                  />
                  <button
                    type="submit"
                    disabled={validatingPromo}
                    className="rounded-xl border border-[var(--theme-primary)] px-3.5 text-xs font-semibold text-[var(--theme-primary)] hover:bg-[var(--theme-primary)] hover:text-white transition-colors cursor-pointer"
                  >
                    {validatingPromo ? '...' : locale === 'ar' ? 'تطبيق' : 'Apply'}
                  </button>
                </form>

                {appliedCoupon && (
                  <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    {locale === 'ar'
                      ? `تم تفعيل ${appliedCoupon.code} بخصم ${formatCurrency(discount, currency, locale, general.useArabicNumerals)}`
                      : `${appliedCoupon.code} verified — saving ${formatCurrency(discount, currency, locale, general.useArabicNumerals)}`}
                  </p>
                )}

                <div className="space-y-2.5 border-y border-[var(--theme-border)] py-4 text-xs sm:text-sm">
                  <div className="flex justify-between">
                    <span className="text-[var(--theme-text-muted)]">{locale === 'ar' ? 'المجموع الفرعي' : 'Subtotal'}</span>
                    <span className="font-theme-mono tabular-nums">
                      {formatCurrency(subtotal, currency, locale, general.useArabicNumerals)}
                    </span>
                  </div>
                  {discount > 0 && appliedCoupon && (
                    <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                      <span>{appliedCoupon.code}</span>
                      <span className="font-theme-mono tabular-nums">
                        -{formatCurrency(discount, currency, locale, general.useArabicNumerals)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-[var(--theme-text-muted)]">{locale === 'ar' ? 'الشحن' : 'Shipping'}</span>
                    <span className="font-theme-mono tabular-nums text-[var(--theme-text-muted)]">
                      {locale === 'ar' ? 'يُحسب عند الدفع' : 'At checkout'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between text-base font-bold">
                  <span>{locale === 'ar' ? 'الإجمالي (شامل الضريبة)' : 'Total (Incl. VAT)'}</span>
                  <span className="font-theme-mono text-[var(--theme-primary)] tabular-nums">
                    {formatCurrency(total, currency, locale, general.useArabicNumerals)}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigate('checkout')}
                  className="w-full min-h-[48px] rounded-full bg-[var(--theme-primary)] text-xs font-semibold text-white shadow-md hover:brightness-110 cursor-pointer"
                >
                  {locale === 'ar' ? 'المتابعة لإتمام الدفع الآمن' : 'Proceed to Secure Checkout'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
});

/* ============================================================================
 * 4. HIGH-SECURITY REAL-API SAUDI CHECKOUT PAGE (Mandatory Auth + Real DB)
 * ========================================================================== */
export const CheckoutPage: React.FC<{
  storeId: string;
  config: ThemeConfig;
  locale: Locale;
  currency: CurrencyCode;
  isMobilePreview: boolean;
  items: CartItem[];
  authUser: AuthUser | null;
  authToken: string | null;
  loyaltyWallet: LoyaltyWalletData | null;
  initialCouponCode?: string;
  initialGiftCardCode?: string;
  commerceStatus: CommerceApiStatus | null;
  onNavigate: (route: StorePageRoute) => void;
  onRequireLogin: (reason?: string) => void;
  onNotify: (variant: PopupAlertVariant, title: string, message: string) => void;
  onCompleteOrder: (order: CustomerOrder, updatedLoyaltyPoints?: number) => void;
}> = memo(function CheckoutPage({
  storeId,
  config,
  locale,
  currency,
  isMobilePreview,
  items,
  authUser,
  authToken,
  loyaltyWallet,
  initialCouponCode,
  initialGiftCardCode,
  commerceStatus,
  onNavigate,
  onRequireLogin,
  onNotify,
  onCompleteOrder,
}) {
  const [customerName, setCustomerName] = useState(authUser?.name ?? '');
  const [phone, setPhone] = useState(authUser?.phone ?? '+966 5');
  const [cityIdx, setCityIdx] = useState(0);
  const [shipCities, setShipCities] = useState<{ en: string; ar: string }[]>([]);
  const [address, setAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodId>('cod');
  const [acceptedTerms, setAcceptedTerms] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [guestCheckout, setGuestCheckout] = useState(false);

  // Real Server Shipping Quote
  const [shippingQuote, setShippingQuote] = useState<{
    rateSar: number;
    carrier: string;
    eta: { en: string; ar: string };
  }>({
    rateSar: 0,
    carrier: 'Aramex / SMSA KSA Express',
    eta: { en: 'Within 24 Hours (Riyadh Express)', ar: 'خلال 24 ساعة (توصيل الرياض السريع)' },
  });

  // Real Coupon, Gift Card & Loyalty Redemption
  const [couponInput, setCouponInput] = useState(initialCouponCode ?? '');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discountSar: number } | null>(null);
  const [giftCardInput, setGiftCardInput] = useState(initialGiftCardCode ?? '');
  const [appliedGiftCard, setAppliedGiftCard] = useState<{ code: string; remainingBalanceSar: number } | null>(null);
  const [redeemLoyalty, setRedeemLoyalty] = useState(false);

  useEffect(() => {
    if (authUser) {
      setCustomerName((prev) => prev || authUser.name);
      setPhone((prev) => (prev === '+966 5' || !prev ? authUser.phone : prev));
    }
  }, [authUser]);

  const { general } = config;
  const subtotal = items.reduce((s, i) => s + i.priceSar * i.qty, 0);

  useEffect(() => {
    let cancelled = false;
    void fetchShipping(storeId)
      .then((rows) => {
        if (cancelled) return;
        const next = (rows || [])
          .filter((z) => z.status !== 'inactive')
          .map((z) => {
            const label = String(z.cityName || '').trim();
            return { en: label, ar: label };
          })
          .filter((z) => z.en);
        setShipCities(next);
        setCityIdx(0);
      })
      .catch(() => {
        if (!cancelled) setShipCities([]);
      });
    return () => {
      cancelled = true;
    };
  }, [storeId]);

  // Live zone shipping — Hostinger /shipping/calculate (empty zone = 0, never invent)
  useEffect(() => {
    const cityObj = shipCities[cityIdx];
    if (!cityObj) {
      setShippingQuote({
        rateSar: 0,
        carrier: locale === 'ar' ? 'بانتظار بيانات الشحن' : 'Waiting for shipping data',
        eta: { en: '—', ar: '—' },
      });
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const data = await calculateShippingRates(storeId, {
          city: cityObj.ar || cityObj.en,
          order_total: subtotal,
        });
        if (cancelled) return;
        const fee = Number(data.calculated_shipping_fee ?? 0) || 0;
        const method = data.available_methods?.[0];
        const zoneName =
          data.matched_zone?.name ||
          method?.name ||
          (locale === 'ar' ? 'الشحن' : 'Shipping');
        setShippingQuote({
          rateSar: fee,
          carrier: String(zoneName),
          eta: {
            en: String(method?.estimated_delivery || '1–3 business days'),
            ar: String(method?.estimated_delivery || '1–3 أيام عمل'),
          },
        });
      } catch {
        if (!cancelled) {
          setShippingQuote({
            rateSar: 0,
            carrier: locale === 'ar' ? 'بانتظار بيانات الشحن' : 'Waiting for shipping data',
            eta: { en: '—', ar: '—' },
          });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [cityIdx, shipCities, subtotal, storeId, locale]);

  const availablePoints = loyaltyWallet?.points ?? authUser?.loyaltyPoints ?? 0;
  const couponDiscSar = appliedCoupon ? Math.min(appliedCoupon.discountSar, subtotal) : 0;
  const maxLoyaltySar = Math.floor(availablePoints / 10);
  const loyaltyDiscSar = redeemLoyalty ? Math.min(maxLoyaltySar, Math.max(0, subtotal - couponDiscSar)) : 0;
  const giftCardDiscSar = appliedGiftCard
    ? Math.min(appliedGiftCard.remainingBalanceSar, Math.max(0, subtotal - couponDiscSar - loyaltyDiscSar))
    : 0;
  const shipping = subtotal === 0 ? 0 : shippingQuote.rateSar;
  const total = Math.max(0, subtotal - couponDiscSar - loyaltyDiscSar - giftCardDiscSar + shipping);
  const qtr = Math.round((total / 4) * 100) / 100;

  const handleApplyCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    try {
      const resp = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, subtotalSar: subtotal }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.valid) {
        setAppliedCoupon(null);
        onNotify(
          resp.status === 422 ? 'warning' : 'error',
          locale === 'ar' ? 'كود الخصم' : 'Coupon Code',
          locale === 'ar' ? data.errorAr || data.error : data.error || 'Invalid coupon.'
        );
        return;
      }
      setAppliedCoupon({ code: data.code, discountSar: data.discountSar });
      onNotify(
        'success',
        locale === 'ar' ? 'تم تطبيق الكوبون' : 'Coupon Applied',
        locale === 'ar'
          ? `تم خصم ${formatCurrency(data.discountSar, currency, locale, general.useArabicNumerals)}`
          : `Discount ${formatCurrency(data.discountSar, currency, locale, general.useArabicNumerals)} applied.`
      );
    } catch {
      onNotify('error', 'Error', 'Failed to verify coupon.');
    }
  };

  const handleApplyGiftCard = async () => {
    const code = giftCardInput.trim().toUpperCase();
    if (!code) return;
    try {
      const resp = await fetch('/api/gift-cards/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        setAppliedGiftCard(null);
        onNotify(
          resp.status === 422 ? 'warning' : 'error',
          locale === 'ar' ? 'بطاقة الإهداء' : 'Gift Card',
          locale === 'ar' ? data.errorAr || data.error : data.error || 'Invalid gift card.'
        );
        return;
      }
      setAppliedGiftCard({ code: data.code, remainingBalanceSar: data.remainingBalanceSar });
      onNotify(
        'success',
        locale === 'ar' ? 'بطاقة الإهداء مفعلة' : 'Gift Card Verified',
        locale === 'ar'
          ? `الرصيد المتاح ${formatCurrency(data.remainingBalanceSar, currency, locale, general.useArabicNumerals)}`
          : `Available balance ${formatCurrency(data.remainingBalanceSar, currency, locale, general.useArabicNumerals)} ready.`
      );
    } catch {
      onNotify('error', 'Error', 'Failed to verify gift card.');
    }
  };

  const paymentOptions: {
    id: PaymentMethodId;
    labelEn: string;
    labelAr: string;
    noteEn: string;
    noteAr: string;
    ready: boolean;
  }[] = [
    {
      id: 'cod',
      labelEn: 'Cash on Delivery (Live KSA Courier)',
      labelAr: 'الدفع عند الاستلام (مفعل مباشرة داخل السعودية)',
      noteEn: 'Verified order persisted to database — pay courier on arrival',
      noteAr: 'طلب حقيقي محفوظ بقاعدة البيانات — ادفع للمندوب عند الاستلام',
      ready: Boolean(commerceStatus?.payments?.cod),
    },
    {
      id: 'mada',
      labelEn: 'Mada / Credit Card (Moyasar / Stripe API)',
      labelAr: 'مدى / فيزا وماستركارد (بوابة Moyasar / Stripe)',
      noteEn: 'Requires MOYASAR_SECRET_KEY or STRIPE_SECRET_KEY in server env',
      noteAr: 'تعمل عبر ربط مفاتيح بوابة الدفع الحقيقية في الخادم',
      ready: Boolean(commerceStatus?.payments?.moyasar || commerceStatus?.payments?.stripe),
    },
    {
      id: 'apple_pay',
      labelEn: 'Apple Pay Express (Moyasar / Stripe API)',
      labelAr: 'الدفع السريع عبر Apple Pay',
      noteEn: 'Real tokenized Apple Pay gateway',
      noteAr: 'بوابة Apple Pay المشفرة الحقيقية',
      ready: Boolean(commerceStatus?.payments?.moyasar || commerceStatus?.payments?.stripe),
    },
    {
      id: 'tabby',
      labelEn: 'Tabby — 4 Interest-Free Payments',
      labelAr: 'تابي — 4 دفعات بدون فوائد',
      noteEn: `${formatCurrency(qtr, currency, locale, general.useArabicNumerals)} × 4 via live Tabby API`,
      noteAr: `${formatCurrency(qtr, currency, locale, general.useArabicNumerals)} × 4 عبر ربط Tabby الحقيقي`,
      ready: Boolean(commerceStatus?.payments?.tabby),
    },
    {
      id: 'tamara',
      labelEn: 'Tamara — Split in 4',
      labelAr: 'تمارا — قسّمها على 4 دفعات',
      noteEn: 'Zero hidden fees via live Tamara API',
      noteAr: 'بدون رسوم خفية عبر ربط Tamara الحقيقي',
      ready: Boolean(commerceStatus?.payments?.tamara),
    },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0 || !acceptedTerms || submitting) return;
    if (!authUser && !guestCheckout) {
      markStorefrontCheckoutReturn(storeId);
      onRequireLogin(
        locale === 'ar' ? 'سجّلي الدخول لإتمام طلبك' : 'Sign in to unlock secure checkout.',
      );
      return;
    }
    if (!customerName.trim() || !phone.trim() || !address.trim()) {
      onNotify(
        'warning',
        locale === 'ar' ? 'أكمل بيانات الشحن' : 'Complete shipping details',
        locale === 'ar'
          ? 'الاسم والجوال والعنوان مطلوبة لإتمام الطلب.'
          : 'Name, phone, and address are required.',
      );
      return;
    }

    setSubmitting(true);
    try {
      const cityObj = shipCities[cityIdx];
      if (!cityObj) {
        onNotify(
          'warning',
          locale === 'ar' ? 'الشحن غير متاح' : 'Shipping unavailable',
          locale === 'ar' ? 'لا توجد مناطق شحن لهذا المتجر.' : 'This store has no shipping zones.',
        );
        setSubmitting(false);
        return;
      }
      const payMap: Record<string, string> = {
        cod: 'COD',
        mada: 'Mada',
        apple_pay: 'Apple Pay',
        tabby: 'Tabby',
        tamara: 'Tamara',
      };
      const { order } = await createStorefrontOrder(storeId, {
        customer_name: customerName.trim(),
        customer_phone: phone.trim(),
        customer_email: authUser?.email || undefined,
        customer_id: authUser?.id || undefined,
        total_amount: total,
        delivery_location: `${cityObj.ar || cityObj.en} — ${address.trim()}`,
        status: 'pending',
        payment_method: payMap[paymentMethod] || paymentMethod,
        payment_status: 'pending',
        shipping_cost: shipping,
        coupon_code: appliedCoupon?.code || undefined,
        gift_card_code: appliedGiftCard?.code || undefined,
        loyalty_points_redeem: redeemLoyalty ? loyaltyDiscSar * 10 : undefined,
        items: items.map((it) => ({
          product_id: it.id,
          name: it.title?.[locale] || it.title?.en || it.id,
          quantity: it.qty,
          price: it.priceSar,
          image_url: it.image,
        })),
      });

      const mapped: CustomerOrder = {
        orderId: String(order.orderNumber || order.id || ''),
        createdAt: order.date || new Date().toISOString(),
        customerName: customerName.trim(),
        phone: phone.trim(),
        city: { en: cityObj.en, ar: cityObj.ar },
        address: address.trim(),
        items: items.map((it) => ({ ...it })),
        subtotalSar: subtotal,
        shippingSar: shipping,
        discountSar: couponDiscSar + loyaltyDiscSar + giftCardDiscSar,
        totalSar: total,
        paymentMethod,
        paymentStatus: paymentMethod === 'cod' ? 'pending_cod' : 'paid',
        transactionRef: String(order.id || ''),
        shipmentStep: 1,
        courierName: shippingQuote.carrier,
        trackingCode: '',
        estimatedDelivery: shippingQuote.eta,
      };

      onNotify(
        'success',
        locale === 'ar' ? 'تم تأكيد طلبك بنجاح' : 'Order placed successfully',
        locale === 'ar'
          ? `رقم الطلب ${mapped.orderId} محفوظ في قاعدة البيانات.`
          : `Order ${mapped.orderId} saved to Hostinger MySQL.`,
      );
      onCompleteOrder(mapped);
    } catch (err) {
      onNotify(
        'error',
        locale === 'ar' ? 'تعذر إتمام الطلب' : 'Order Could Not Be Placed',
        err instanceof Error
          ? err.message
          : locale === 'ar'
            ? 'تعذر الوصول لخادم الطلبات.'
            : 'Could not reach the checkout API.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[75vh] bg-[var(--theme-bg)]">
      <PageHeaderBar
        locale={locale}
        title={locale === 'ar' ? 'إتمام الطلب والدفع الآمن الحقيقي' : 'Secure Real-API Checkout'}
        subtitle={
          locale === 'ar'
            ? 'تسعير معتمد من الخادم، شحن حقيقي، كوبونات وبطاقات إهداء. تسجيل الدخول اختياري لتتبع الطلب ونقاط الولاء.'
            : 'Server-authoritative pricing, real shipping, coupons & gift cards. Sign-in is optional for order tracking and loyalty.'
        }
        onNavigate={onNavigate}
      />

      <div className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8 py-8">
        {/* Sign-in optional — guest checkout allowed */}
        {!authUser && !guestCheckout && (
          <div className="mb-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-header-bg)] p-5">
            <div className="flex items-start gap-3">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--theme-primary)] text-white">
                <Lock className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-sm font-bold">
                  {locale === 'ar' ? 'تسجيل الدخول أو المتابعة كزائر' : 'Sign in or continue as guest'}
                </h2>
                <p className="text-xs text-[var(--theme-text-muted)] mt-0.5">
                  {locale === 'ar'
                    ? 'يمكنك إتمام الطلب كزائر، أو تسجيل الدخول لتتبع الطلب ونقاط الولاء.'
                    : 'You can place the order as a guest, or sign in to track orders and earn loyalty points.'}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  markStorefrontCheckoutReturn(storeId);
                  onRequireLogin(
                    locale === 'ar' ? 'سجّلي الدخول لإتمام طلبك' : 'Sign in to unlock secure checkout.',
                  );
                }}
                className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-full bg-[var(--theme-primary)] px-5 text-xs font-semibold text-white shadow-md hover:brightness-110 cursor-pointer"
              >
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{locale === 'ar' ? 'تسجيل الدخول' : 'Sign In'}</span>
              </button>
              <button
                type="button"
                onClick={() => setGuestCheckout(true)}
                className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-full border border-[var(--theme-border)] px-5 text-xs font-semibold cursor-pointer"
              >
                <span>{locale === 'ar' ? 'متابعة كزائر' : 'Continue as Guest'}</span>
              </button>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className={`grid grid-cols-1 ${isMobilePreview ? 'gap-6' : 'lg:grid-cols-12 gap-8'}`}>
            {/* Shipping + Payment Form */}
            <div className={`${isMobilePreview ? '' : 'lg:col-span-7'} space-y-6`}>
              <section className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-header-bg)] p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <MapPin className="h-4 w-4 text-[var(--theme-primary)]" />
                    <h2>{locale === 'ar' ? '1. عنوان التوصيل (SMSA / أرامكس)' : '1. Delivery Address & Real Shipping'}</h2>
                  </div>
                  <span className="rounded-full bg-[var(--theme-primary)]/10 px-2.5 py-0.5 text-[10.5px] font-semibold text-[var(--theme-primary)]">
                    {shippingQuote.carrier}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs text-[var(--theme-text-muted)] mb-1">
                      {locale === 'ar' ? 'الاسم الكامل' : 'Full Name'}
                    </label>
                    <input
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder={locale === 'ar' ? 'الاسم الكامل' : 'Your full name'}
                      className="w-full rounded-xl border border-[var(--theme-border)] bg-transparent px-3.5 py-2.5 text-xs focus:border-[var(--theme-primary)] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[var(--theme-text-muted)] mb-1">
                      {locale === 'ar' ? 'رقم الجوال السعودي' : 'Mobile Number'}
                    </label>
                    <input
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+966 55 123 4567"
                      className="w-full rounded-xl border border-[var(--theme-border)] bg-transparent px-3.5 py-2.5 text-xs font-theme-mono focus:border-[var(--theme-primary)] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs text-[var(--theme-text-muted)] mb-1">
                      {locale === 'ar' ? 'المدينة والحي' : 'City & District'}
                    </label>
                    <select
                      value={cityIdx}
                      onChange={(e) => setCityIdx(Number(e.target.value))}
                      className="w-full rounded-xl border border-[var(--theme-border)] bg-[var(--theme-header-bg)] px-3.5 py-2.5 text-xs focus:border-[var(--theme-primary)] focus:outline-none cursor-pointer"
                    >
                      {shipCities.length === 0 ? (
                        <option value={0} className="text-neutral-900">
                          {locale === 'ar' ? 'بانتظار مناطق الشحن' : 'Waiting for shipping zones'}
                        </option>
                      ) : (
                        shipCities.map((c, idx) => (
                          <option key={`${c.en}-${idx}`} value={idx} className="text-neutral-900">
                            {c[locale]}
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-[var(--theme-text-muted)] mb-1">
                      {locale === 'ar' ? 'العنوان التفصيلي' : 'Street & Villa / Apartment'}
                    </label>
                    <input
                      required
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder={locale === 'ar' ? 'الشارع، رقم المبنى، الحي' : 'Street, Building / Villa, District'}
                      className="w-full rounded-xl border border-[var(--theme-border)] bg-transparent px-3.5 py-2.5 text-xs focus:border-[var(--theme-primary)] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-xl bg-[var(--theme-bg-secondary)]/70 px-3.5 py-2.5 text-xs">
                  <span className="inline-flex items-center gap-1.5 text-[var(--theme-text-muted)]">
                    <Truck className="h-3.5 w-3.5 text-[var(--theme-primary)]" />
                    <span>{shippingQuote.eta[locale]}</span>
                  </span>
                  <span className="font-theme-mono font-bold text-[var(--theme-primary)]">
                    {shipping === 0
                      ? locale === 'ar'
                        ? 'مجاني'
                        : 'FREE'
                      : formatCurrency(shipping, currency, locale, general.useArabicNumerals)}
                  </span>
                </div>
              </section>

              {/* Payment Selection */}
              <section className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-header-bg)] p-6 space-y-3.5">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <CreditCard className="h-4 w-4 text-[var(--theme-primary)]" />
                  <h2>{locale === 'ar' ? '2. طريقة الدفع الحقيقية' : '2. Real Payment Method'}</h2>
                </div>

                <div className="space-y-2.5">
                  {paymentOptions.filter((opt) => opt.ready).length === 0 ? (
                    <p className="text-xs text-[var(--theme-text-muted)]">
                      {locale === 'ar' ? 'لا توجد طريقة دفع متصلة' : 'No connected payment method'}
                    </p>
                  ) : null}
                  {paymentOptions.filter((opt) => opt.ready).map((opt) => {
                    const active = paymentMethod === opt.id;
                    return (
                      <label
                        key={opt.id}
                        className={`flex items-start gap-3 rounded-xl border p-3.5 cursor-pointer transition-colors ${
                          active
                            ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)]/6'
                            : 'border-[var(--theme-border)] hover:bg-[var(--theme-bg-secondary)]/50'
                        }`}
                      >
                        <input
                          type="radio"
                          name="payment_method"
                          checked={active}
                          onChange={() => setPaymentMethod(opt.id)}
                          className="mt-0.5 accent-[var(--theme-primary)]"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-xs sm:text-sm font-semibold">
                              {locale === 'ar' ? opt.labelAr : opt.labelEn}
                            </p>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[9.5px] font-bold uppercase ${
                                opt.ready
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-orange-500/15 text-orange-700 dark:text-orange-300'
                              }`}
                            >
                              {opt.ready
                                ? locale === 'ar'
                                  ? 'جاهز'
                                  : 'Live Ready'
                                : locale === 'ar'
                                  ? 'يتطلب API Key'
                                  : 'Needs API Key'}
                            </span>
                          </div>
                          <p className="text-[11px] text-[var(--theme-text-muted)] mt-0.5">
                            {locale === 'ar' ? opt.noteAr : opt.noteEn}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>

                <div className="pt-2">
                  <PaymentAndCarrierBadges locale={locale} />
                </div>

                <label className="flex items-center gap-2 pt-2 text-xs text-[var(--theme-text-muted)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={acceptedTerms}
                    onChange={(e) => setAcceptedTerms(e.target.checked)}
                    className="accent-[var(--theme-primary)]"
                  />
                  <span>
                    {locale === 'ar' ? 'أوافق على ' : 'I agree to the '}
                    <button
                      type="button"
                      onClick={() => onNavigate('policy_terms')}
                      className="text-[var(--theme-primary)] underline cursor-pointer"
                    >
                      {locale === 'ar' ? 'الشروط والأحكام' : 'Terms & Conditions'}
                    </button>{' '}
                    {locale === 'ar' ? 'و' : 'and '}
                    <button
                      type="button"
                      onClick={() => onNavigate('policy_refund')}
                      className="text-[var(--theme-primary)] underline cursor-pointer"
                    >
                      {locale === 'ar' ? 'سياسة الاسترجاع' : 'Refund Policy'}
                    </button>
                    .
                  </span>
                </label>
              </section>
            </div>

            {/* Right Summary: Coupons, Gift Cards, Loyalty & Submit */}
            <div className={isMobilePreview ? '' : 'lg:col-span-5'}>
              <div className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-header-bg)] p-6 space-y-4 sticky top-24">
                <h2 className="font-theme-display text-xl font-semibold">
                  {locale === 'ar' ? 'ملخص الطلب والفاتورة' : 'Order & Billing Summary'} ({formatNumerals(items.length, general.useArabicNumerals)})
                </h2>

                <div className="divide-y divide-[var(--theme-border)] max-h-56 overflow-y-auto">
                  {items.map((item) => (
                    <div key={item.id} className="flex items-center gap-3 py-2.5">
                      <img
                        src={item.image}
                        alt={item.title[locale]}
                        referrerPolicy="no-referrer"
                        className="h-14 w-12 rounded-lg object-cover object-top shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold truncate">{item.title[locale]}</p>
                        <p className="text-[11px] text-[var(--theme-text-muted)] truncate">
                          {item.subtitle[locale]} · x{formatNumerals(item.qty, general.useArabicNumerals)}
                        </p>
                      </div>
                      <span className="font-theme-mono text-xs font-semibold tabular-nums">
                        {formatCurrency(item.priceSar * item.qty, currency, locale, general.useArabicNumerals)}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Live Coupon + Gift Card + Loyalty Inputs */}
                <div className="space-y-2.5 border-t border-[var(--theme-border)] pt-3.5">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      placeholder={locale === 'ar' ? 'كود الخصم' : 'Coupon code'}
                      className="flex-1 rounded-xl border border-[var(--theme-border)] bg-transparent px-3 py-2 font-theme-mono text-xs uppercase focus:border-[var(--theme-primary)] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleApplyCoupon}
                      className="rounded-xl border border-[var(--theme-primary)] px-3 text-xs font-semibold text-[var(--theme-primary)] hover:bg-[var(--theme-primary)] hover:text-white cursor-pointer"
                    >
                      {locale === 'ar' ? 'تطبيق' : 'Apply'}
                    </button>
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={giftCardInput}
                      onChange={(e) => setGiftCardInput(e.target.value)}
                      placeholder={locale === 'ar' ? 'بطاقة إهداء (SLIA-...)' : 'Gift Card (SLIA-...)'}
                      className="flex-1 rounded-xl border border-[var(--theme-border)] bg-transparent px-3 py-2 font-theme-mono text-xs uppercase focus:border-[var(--theme-primary)] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleApplyGiftCard}
                      className="rounded-xl border border-[var(--theme-border)] px-3 text-xs font-semibold hover:border-[var(--theme-primary)] hover:text-[var(--theme-primary)] cursor-pointer"
                    >
                      <Gift className="h-3.5 w-3.5 inline me-1" />
                      {locale === 'ar' ? 'خصم' : 'Redeem'}
                    </button>
                  </div>

                  {authUser && availablePoints >= 10 && (
                    <label className="flex items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/8 px-3 py-2 text-xs cursor-pointer">
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={redeemLoyalty}
                          onChange={(e) => setRedeemLoyalty(e.target.checked)}
                          className="accent-[var(--theme-primary)]"
                        />
                        <span className="font-medium">
                          {locale === 'ar'
                            ? `استبدال ${availablePoints} نقطة ولاء`
                            : `Redeem ${availablePoints} Loyalty Points`}
                        </span>
                      </span>
                      <span className="font-theme-mono font-bold text-amber-700 dark:text-amber-300">
                        -{formatCurrency(maxLoyaltySar, currency, locale, general.useArabicNumerals)}
                      </span>
                    </label>
                  )}
                </div>

                {/* Totals */}
                <div className="space-y-2 border-t border-[var(--theme-border)] pt-3.5 text-xs sm:text-sm">
                  <div className="flex justify-between">
                    <span className="text-[var(--theme-text-muted)]">{locale === 'ar' ? 'المجموع' : 'Subtotal'}</span>
                    <span className="font-theme-mono tabular-nums">
                      {formatCurrency(subtotal, currency, locale, general.useArabicNumerals)}
                    </span>
                  </div>
                  {couponDiscSar > 0 && (
                    <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                      <span>{locale === 'ar' ? `كوبون (${appliedCoupon?.code})` : `Coupon (${appliedCoupon?.code})`}</span>
                      <span className="font-theme-mono tabular-nums">
                        -{formatCurrency(couponDiscSar, currency, locale, general.useArabicNumerals)}
                      </span>
                    </div>
                  )}
                  {loyaltyDiscSar > 0 && (
                    <div className="flex justify-between text-amber-600 dark:text-amber-400">
                      <span>{locale === 'ar' ? 'نقاط الولاء' : 'Loyalty Points'}</span>
                      <span className="font-theme-mono tabular-nums">
                        -{formatCurrency(loyaltyDiscSar, currency, locale, general.useArabicNumerals)}
                      </span>
                    </div>
                  )}
                  {giftCardDiscSar > 0 && (
                    <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                      <span>{locale === 'ar' ? 'بطاقة الإهداء' : 'Gift Card'}</span>
                      <span className="font-theme-mono tabular-nums">
                        -{formatCurrency(giftCardDiscSar, currency, locale, general.useArabicNumerals)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-[var(--theme-text-muted)]">{locale === 'ar' ? 'الشحن' : 'Courier'}</span>
                    <span className="font-theme-mono tabular-nums">
                      {shipping === 0
                        ? locale === 'ar'
                          ? 'مجاني'
                          : 'Free'
                        : formatCurrency(shipping, currency, locale, general.useArabicNumerals)}
                    </span>
                  </div>
                  <div className="flex justify-between text-base font-bold pt-2 border-t border-[var(--theme-border)]">
                    <span>{locale === 'ar' ? 'الإجمالي المستحق' : 'Total Due'}</span>
                    <span className="font-theme-mono text-[var(--theme-primary)] tabular-nums">
                      {formatCurrency(total, currency, locale, general.useArabicNumerals)}
                    </span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={items.length === 0 || !acceptedTerms || submitting}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[var(--theme-primary)] text-xs font-semibold text-white shadow-md hover:brightness-110 disabled:opacity-40 cursor-pointer"
                >
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {submitting
                      ? locale === 'ar'
                        ? 'جارٍ إتمام الطلب...'
                        : 'Placing order...'
                      : authUser
                        ? locale === 'ar'
                          ? 'تأكيد وإتمام الطلب الآمن'
                          : 'Confirm & Place Verified Order'
                        : guestCheckout
                          ? locale === 'ar'
                            ? 'تأكيد وإتمام الطلب كزائر'
                            : 'Confirm & Place Guest Order'
                          : locale === 'ar'
                            ? 'سجّل الدخول لإتمام الطلب'
                            : 'Sign In to Place Order'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
});

/* ============================================================================
 * 5. THANK YOU / ORDER CONFIRMATION PAGE
 * ========================================================================== */
export const ThankYouPage: React.FC<{
  order: CustomerOrder | null;
  config: ThemeConfig;
  locale: Locale;
  currency: CurrencyCode;
  onNavigate: (route: StorePageRoute) => void;
  onTrackOrder: (orderId: string) => void;
}> = memo(function ThankYouPage({ order, config, locale, currency, onNavigate, onTrackOrder }) {
  const prefersReducedMotion = useReducedMotion();
  const motionEnabled = config.general.enableAnimations && !prefersReducedMotion;

  return (
    <div className="min-h-[70vh] bg-[var(--theme-bg)] py-14 px-4">
      <motion.div
        initial={motionEnabled ? { opacity: 0, y: 18 } : false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: PAGE_EASE }}
        className="mx-auto max-w-2xl rounded-[26px] border border-[var(--theme-border)] bg-[var(--theme-header-bg)] p-7 sm:p-10 text-center shadow-xl"
      >
        <div className="mx-auto mb-5 inline-flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 className="h-9 w-9" aria-hidden="true" />
        </div>

        <p className="text-xs font-semibold tracking-[0.14em] uppercase text-[var(--theme-primary)] mb-2">
          {locale === 'ar' ? 'تم استلام طلبك بنجاح' : 'Order Confirmed'}
        </p>
        <h1 className="font-theme-display text-3xl sm:text-4xl font-semibold text-[var(--theme-text)] mb-3">
          {locale === 'ar'
            ? `شكراً لاختيارك ${seliaStoreName(config, locale)}`
            : 'Thank You for Your Order'}
        </h1>
        <p className="text-sm text-[var(--theme-text-muted)] max-w-md mx-auto mb-6">
          {locale === 'ar'
            ? 'تم استلام طلبك. يمكنك تتبع حالة الشحن والدفع من هذه الصفحة.'
            : 'Your order was received. Track delivery and payment from this page.'}
        </p>

        {order && (
          <div className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-bg-secondary)]/65 p-5 text-start mb-7 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--theme-border)]">
              <div>
                <p className="text-[11px] text-[var(--theme-text-muted)]">
                  {locale === 'ar' ? 'رقم الطلب' : 'Order Number'}
                </p>
                <p className="font-theme-mono text-base font-bold text-[var(--theme-primary)]">
                  {order.orderId}
                </p>
              </div>
              <div className="text-end">
                <p className="text-[11px] text-[var(--theme-text-muted)]">
                  {locale === 'ar' ? 'الإجمالي' : 'Total Paid / Scheduled'}
                </p>
                <p className="font-theme-mono text-base font-bold tabular-nums">
                  {formatCurrency(order.totalSar, currency, locale, config.general.useArabicNumerals)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <p className="text-[var(--theme-text-muted)]">{locale === 'ar' ? 'طريقة الدفع' : 'Payment Method'}</p>
                <p className="font-semibold uppercase mt-0.5">
                  {order.paymentMethod} · {order.transactionRef}
                </p>
              </div>
              <div>
                <p className="text-[var(--theme-text-muted)]">{locale === 'ar' ? 'التوصيل المتوقع' : 'Estimated Delivery'}</p>
                <p className="font-semibold mt-0.5">{order.estimatedDelivery[locale]}</p>
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-3">
          {order && (
            <button
              type="button"
              onClick={() => onTrackOrder(order.orderId)}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[var(--theme-primary)] px-6 text-xs font-semibold text-white shadow-md hover:brightness-110 cursor-pointer"
            >
              <Truck className="h-4 w-4" aria-hidden="true" />
              <span>{locale === 'ar' ? 'تتبع الطلب والدفع' : 'Track Order & Payment'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('shop')}
            className="inline-flex min-h-[46px] items-center rounded-full border border-[var(--theme-border)] px-6 text-xs font-semibold hover:bg-[var(--theme-bg-secondary)] cursor-pointer"
          >
            {locale === 'ar' ? 'مواصلة التسوق' : 'Continue Shopping'}
          </button>
        </div>
      </motion.div>
    </div>
  );
});

/* ============================================================================
 * 6. ORDER TRACKING & PAYMENT TRACKING PAGE
 * ========================================================================== */
export const OrderTrackingPage: React.FC<{
  orders: CustomerOrder[];
  initialOrderId: string;
  config: ThemeConfig;
  locale: Locale;
  currency: CurrencyCode;
  isMobilePreview: boolean;
  onNavigate: (route: StorePageRoute) => void;
}> = memo(function OrderTrackingPage({
  orders,
  initialOrderId,
  config,
  locale,
  currency,
  isMobilePreview,
  onNavigate,
}) {
  const [searchInput, setSearchInput] = useState(initialOrderId || orders[0]?.orderId || '');
  const [selectedId, setSelectedId] = useState(initialOrderId || orders[0]?.orderId || '');
  const { general } = config;

  const activeOrder = useMemo(
    () =>
      orders.find(
        (o) =>
          o.orderId.toLowerCase() === selectedId.trim().toLowerCase() ||
          o.trackingCode.toLowerCase() === selectedId.trim().toLowerCase()
      ) ?? orders[0],
    [orders, selectedId]
  );

  const stages = [
    { labelEn: 'Confirmed', labelAr: 'تم التأكيد', icon: CheckCircle2 },
    { labelEn: 'Atelier Packing', labelAr: 'التجهيز والتغليف', icon: Package },
    { labelEn: 'Courier Dispatched', labelAr: 'تم الشحن', icon: Truck },
    { labelEn: 'Out for Delivery', labelAr: 'في طريقه إليك', icon: Clock },
    { labelEn: 'Delivered', labelAr: 'تم التسليم', icon: BadgeCheck },
  ];

  return (
    <div className="min-h-[75vh] bg-[var(--theme-bg)]">
      <PageHeaderBar
        locale={locale}
        title={locale === 'ar' ? 'تتبع الطلبات والدفعات المالية' : 'Order & Payment Tracking'}
        subtitle={
          locale === 'ar'
            ? 'تابعي مسار شحنتك في السعودية والخليج مع كشف فوري لحالة الدفع وأقساط تابي وتمارا.'
            : 'Live Saudi courier shipment milestones alongside full Mada, Tabby & Tamara payment tracking.'
        }
        onNavigate={onNavigate}
      />

      <div className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Search Bar + Quick Select Order Pills */}
        <div className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-header-bg)] p-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setSelectedId(searchInput);
            }}
            className="flex flex-col sm:flex-row gap-3 mb-4"
          >
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={
                locale === 'ar'
                  ? 'أدخلي رقم الطلب (مثال: SL-2026-8412)...'
                  : 'Enter Order ID or Tracking Code (e.g. SL-2026-8412)...'
              }
              className="flex-1 rounded-xl border border-[var(--theme-border)] bg-transparent px-4 py-2.5 text-xs font-theme-mono focus:border-[var(--theme-primary)] focus:outline-none"
            />
            <button
              type="submit"
              className="min-h-[42px] rounded-xl bg-[var(--theme-primary)] px-6 text-xs font-semibold text-white hover:brightness-110 cursor-pointer"
            >
              {locale === 'ar' ? 'تتبع الآن' : 'Track Shipment'}
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] text-[var(--theme-text-muted)]">
              {locale === 'ar' ? 'طلباتك المسجلة:' : 'Your Orders:'}
            </span>
            {orders.map((o) => (
              <button
                key={o.orderId}
                type="button"
                onClick={() => {
                  setSearchInput(o.orderId);
                  setSelectedId(o.orderId);
                }}
                className={`rounded-full px-3 py-1 font-theme-mono text-[11px] font-semibold cursor-pointer ${
                  activeOrder?.orderId === o.orderId
                    ? 'bg-[var(--theme-primary)] text-white'
                    : 'border border-[var(--theme-border)] text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
                }`}
              >
                {o.orderId}
              </button>
            ))}
          </div>
        </div>

        {activeOrder && (
          <div className={`grid grid-cols-1 ${isMobilePreview ? 'gap-6' : 'lg:grid-cols-12 gap-6'}`}>
            {/* Shipment Timeline (7 cols) */}
            <div className={`${isMobilePreview ? '' : 'lg:col-span-7'} rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-header-bg)] p-6 space-y-6`}>
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--theme-border)]">
                <div>
                  <p className="text-[11px] text-[var(--theme-text-muted)]">
                    {locale === 'ar' ? 'شركة الشحن والمرجع' : 'Courier & Airwaybill'}
                  </p>
                  <p className="text-sm font-semibold mt-0.5">
                    {activeOrder.courierName} ·{' '}
                    <span className="font-theme-mono text-[var(--theme-primary)]">
                      {activeOrder.trackingCode}
                    </span>
                  </p>
                </div>
                <span className="rounded-full bg-[var(--theme-primary)]/12 px-3.5 py-1 text-xs font-semibold text-[var(--theme-primary)]">
                  {activeOrder.estimatedDelivery[locale]}
                </span>
              </div>

              {/* 5-Stage Progress */}
              <div className="space-y-4">
                {stages.map((stage, idx) => {
                  const Icon = stage.icon;
                  const completed = idx <= activeOrder.shipmentStep;
                  const isCurrent = idx === activeOrder.shipmentStep;
                  return (
                    <div key={stage.labelEn} className="flex items-center gap-3.5">
                      <div
                        className={`flex h-10 w-10 items-center justify-center rounded-full shrink-0 border transition-colors ${
                          completed
                            ? 'bg-[var(--theme-primary)] border-[var(--theme-primary)] text-white'
                            : 'border-[var(--theme-border)] bg-[var(--theme-bg)] text-[var(--theme-text-muted)]'
                        }`}
                      >
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className={`text-sm font-semibold ${completed ? 'text-[var(--theme-text)]' : 'text-[var(--theme-text-muted)]'}`}>
                          {locale === 'ar' ? stage.labelAr : stage.labelEn}
                        </p>
                        <p className="text-[11px] text-[var(--theme-text-muted)]">
                          {isCurrent
                            ? locale === 'ar'
                              ? 'المرحلة الحالية للشحنة'
                              : 'Current active milestone'
                            : completed
                              ? locale === 'ar'
                                ? 'مكتمل'
                                : 'Completed'
                              : locale === 'ar'
                                ? 'قيد الانتظار'
                                : 'Upcoming'}
                        </p>
                      </div>
                      {completed && <Check className="h-4 w-4 text-emerald-500 shrink-0" />}
                    </div>
                  );
                })}
              </div>

              <div className="rounded-xl bg-[var(--theme-bg-secondary)]/70 p-4 text-xs">
                <p className="font-semibold mb-1">{locale === 'ar' ? 'وجهة التسليم' : 'Destination'}</p>
                <p className="text-[var(--theme-text-muted)]">
                  {activeOrder.customerName} · {activeOrder.city[locale]} — {activeOrder.address}
                </p>
              </div>
            </div>

            {/* Dedicated Payment Tracking Card (5 cols) */}
            <div className={`${isMobilePreview ? '' : 'lg:col-span-5'} rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-header-bg)] p-6 space-y-5`}>
              <div className="flex items-center justify-between gap-2 pb-4 border-b border-[var(--theme-border)]">
                <div className="flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-[var(--theme-primary)]" />
                  <h2 className="text-base font-semibold">
                    {locale === 'ar' ? 'تتبع الدفع والفاتورة' : 'Payment Tracking'}
                  </h2>
                </div>
                <span
                  className={`rounded-full px-3 py-0.5 text-[11px] font-semibold ${
                    activeOrder.paymentStatus === 'paid'
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      : activeOrder.paymentStatus === 'installments_active'
                        ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                        : 'bg-neutral-500/15 text-[var(--theme-text-muted)]'
                  }`}
                >
                  {activeOrder.paymentStatus === 'paid'
                    ? locale === 'ar'
                      ? 'مدفوع بالكامل'
                      : 'Paid in Full'
                    : activeOrder.paymentStatus === 'installments_active'
                      ? locale === 'ar'
                        ? 'أقساط نشطة'
                        : 'Installments Active'
                      : locale === 'ar'
                        ? 'عند الاستلام'
                        : 'Cash on Delivery'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-[var(--theme-border)] p-3">
                  <p className="text-[var(--theme-text-muted)]">{locale === 'ar' ? 'البوابة' : 'Method'}</p>
                  <p className="font-semibold uppercase mt-0.5">{activeOrder.paymentMethod}</p>
                </div>
                <div className="rounded-xl border border-[var(--theme-border)] p-3">
                  <p className="text-[var(--theme-text-muted)]">{locale === 'ar' ? 'المرجع البنكي' : 'Reference'}</p>
                  <p className="font-theme-mono font-semibold mt-0.5 truncate">{activeOrder.transactionRef}</p>
                </div>
              </div>

              {activeOrder.installments && activeOrder.installments.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold">
                    {locale === 'ar' ? 'جدول الدفعات (4 أقساط)' : '4-Installment Payment Schedule'}
                  </p>
                  {activeOrder.installments.map((inst) => (
                    <div
                      key={inst.number}
                      className="flex items-center justify-between rounded-xl border border-[var(--theme-border)] px-3.5 py-2.5 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--theme-bg-secondary)] font-theme-mono text-[11px] font-bold">
                          {formatNumerals(inst.number, general.useArabicNumerals)}
                        </span>
                        <div>
                          <p className="font-medium">{inst.dueDate}</p>
                          <p className="text-[10px] text-[var(--theme-text-muted)]">
                            {inst.status === 'paid'
                              ? locale === 'ar'
                                ? 'تم الخصم بنجاح'
                                : 'Paid & Verified'
                              : locale === 'ar'
                                ? 'مجدول تلقائياً'
                                : 'Auto-Scheduled'}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`font-theme-mono font-semibold tabular-nums ${
                          inst.status === 'paid' ? 'text-emerald-600 dark:text-emerald-400' : 'text-[var(--theme-text)]'
                        }`}
                      >
                        {formatCurrency(inst.amountSar, currency, locale, general.useArabicNumerals)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-2 border-t border-[var(--theme-border)] pt-4 text-xs">
                <div className="flex justify-between">
                  <span className="text-[var(--theme-text-muted)]">{locale === 'ar' ? 'قيمة المنتجات' : 'Items Subtotal'}</span>
                  <span className="font-theme-mono tabular-nums">
                    {formatCurrency(activeOrder.subtotalSar, currency, locale, general.useArabicNumerals)}
                  </span>
                </div>
                {activeOrder.discountSar > 0 && (
                  <div className="flex justify-between text-emerald-600">
                    <span>{locale === 'ar' ? 'خصم' : 'Privilege Discount'}</span>
                    <span className="font-theme-mono tabular-nums">
                      -{formatCurrency(activeOrder.discountSar, currency, locale, general.useArabicNumerals)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-bold pt-2 border-t border-[var(--theme-border)]">
                  <span>{locale === 'ar' ? 'الإجمالي' : 'Order Total'}</span>
                  <span className="font-theme-mono text-[var(--theme-primary)] tabular-nums">
                    {formatCurrency(activeOrder.totalSar, currency, locale, general.useArabicNumerals)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
});

/* ============================================================================
 * 7. CUSTOMER PROFILE PAGE (Orders, Wishlist, Addresses, Role Switch)
 * ========================================================================== */
export const ProfilePage: React.FC<{
  config: ThemeConfig;
  locale: Locale;
  currency: CurrencyCode;
  isMobilePreview: boolean;
  orders: CustomerOrder[];
  wishlistIds: string[];
  role: UserRole;
  authUser: AuthUser | null;
  loyaltyWallet: LoyaltyWalletData | null;
  myGiftCards: RealGiftCard[];
  onRequireLogin: (reason?: string) => void;
  onSignOut: () => void;
  onChangeRole: (role: UserRole) => void;
  onNavigate: (route: StorePageRoute) => void;
  onTrackOrder: (orderId: string) => void;
  onOpenProduct: (product: ProductItem) => void;
}> = memo(function ProfilePage({
  config,
  locale,
  currency,
  isMobilePreview,
  orders,
  wishlistIds,
  role,
  authUser,
  loyaltyWallet,
  myGiftCards,
  onRequireLogin,
  onSignOut,
  onChangeRole,
  onNavigate,
  onTrackOrder,
  onOpenProduct,
}) {
  const savedProducts = config.catalog.filter((p) => wishlistIds.includes(p.id));
  const { general } = config;
  const livePoints = loyaltyWallet?.points ?? authUser?.loyaltyPoints ?? 0;

  return (
    <div className="min-h-[75vh] bg-[var(--theme-bg)]">
      <PageHeaderBar
        locale={locale}
        title={locale === 'ar' ? 'الملف الشخصي وحساب العميل الموثق' : 'Verified Client Account & Orders'}
        subtitle={
          locale === 'ar'
            ? 'إدارة طلباتك الحقيقية، نقاط الولاء، بطاقات الإهداء، والمفضلة.'
            : 'Manage your real database orders, loyalty points, issued gift cards, and wishlist.'
        }
        onNavigate={onNavigate}
      />

      <div className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        <div className={`grid grid-cols-1 ${isMobilePreview ? 'gap-6' : 'lg:grid-cols-12 gap-6'}`}>
          {/* Member Profile Card */}
          <div className={`${isMobilePreview ? '' : 'lg:col-span-4'} space-y-5`}>
            <div className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-header-bg)] p-6">
              {authUser ? (
                <>
                  <div className="flex items-center gap-3.5 mb-5">
                    <div className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-[var(--theme-primary)] text-white">
                      <User className="h-6 w-6" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-base font-semibold truncate">{authUser.name}</h2>
                      <p className="text-xs text-[var(--theme-text-muted)] truncate">{authUser.email}</p>
                      <span className="mt-1 inline-block rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                        {locale === 'ar' ? 'حساب موثّق' : 'Verified Member'}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2 border-t border-[var(--theme-border)] pt-4 text-xs">
                    <div className="flex justify-between">
                      <span className="text-[var(--theme-text-muted)]">{locale === 'ar' ? 'الجوال' : 'Phone'}</span>
                      <span className="font-theme-mono">{authUser.phone}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--theme-text-muted)]">{locale === 'ar' ? 'نقاط الولاء' : 'Loyalty Points'}</span>
                      <span className="font-theme-mono font-bold text-[var(--theme-primary)]">
                        {formatNumerals(livePoints, general.useArabicNumerals)} pts
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--theme-text-muted)]">{locale === 'ar' ? 'بطاقات الإهداء' : 'Gift Cards'}</span>
                      <span className="font-theme-mono font-semibold">{myGiftCards.length}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={onSignOut}
                    className="mt-5 inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-full border border-rose-500/35 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{locale === 'ar' ? 'تسجيل الخروج' : 'Sign Out'}</span>
                  </button>
                </>
              ) : (
                <div className="text-center py-4 space-y-3">
                  <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full bg-[var(--theme-primary)]/12 text-[var(--theme-primary)]">
                    <Lock className="h-5 w-5" />
                  </div>
                  <h2 className="text-base font-semibold">
                    {locale === 'ar' ? 'أنت تتصفح كزائر' : 'You Are Browsing as Guest'}
                  </h2>
                  <p className="text-xs text-[var(--theme-text-muted)]">
                    {locale === 'ar'
                      ? 'سجّل الدخول لعرض طلباتك الحقيقية ونقاط الولاء وبطاقات الإهداء.'
                      : 'Sign in to access your real database orders, loyalty points & gift cards.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => onRequireLogin()}
                    className="inline-flex min-h-[42px] w-full items-center justify-center rounded-full bg-[var(--theme-primary)] text-xs font-semibold text-white cursor-pointer"
                  >
                    {locale === 'ar' ? 'تسجيل الدخول / حساب جديد' : 'Sign In / Create Account'}
                  </button>
                </div>
              )}
            </div>

            {/* Merchant-only role preview — never on customer profile */}
            {role !== 'customer' && onChangeRole ? (
              <div className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-header-bg)] p-5 space-y-2.5">
                <p className="text-xs font-semibold">
                  {locale === 'ar' ? 'معاينة دور التاجر' : 'Merchant role preview'}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {(['merchant_admin', 'store_editor', 'customer'] as UserRole[]).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => onChangeRole(r)}
                      className={`rounded-xl border px-2.5 py-2 text-[11px] font-semibold capitalize cursor-pointer ${
                        role === r
                          ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)] text-white'
                          : 'border-[var(--theme-border)] text-[var(--theme-text-muted)]'
                      }`}
                    >
                      {r.replace('_', ' ')}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </div>

          {/* Orders & Wishlist */}
          <div className={`${isMobilePreview ? '' : 'lg:col-span-8'} space-y-6`}>
            {/* Recent Orders */}
            <div className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-header-bg)] p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-theme-display text-2xl font-semibold">
                  {locale === 'ar' ? 'سجل الطلبات الحقيقية' : 'Verified Order History'}
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('tracking')}
                  className="text-xs font-semibold text-[var(--theme-primary)] hover:underline cursor-pointer"
                >
                  {locale === 'ar' ? 'فتح صفحة التتبع' : 'Open Tracking Center'}
                </button>
              </div>

              {orders.length === 0 ? (
                <p className="text-xs text-[var(--theme-text-muted)] py-4">
                  {locale === 'ar'
                    ? 'لا توجد طلبات مؤكدة بعد. أكملي طلبك الأول وسيظهر هنا مباشرة.'
                    : 'No verified orders yet. Place your first order to see it tracked here in real time.'}
                </p>
              ) : (
                <div className="space-y-3">
                  {orders.map((order) => (
                    <div
                      key={order.orderId}
                      className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--theme-border)] p-4"
                    >
                      <div>
                        <p className="font-theme-mono text-sm font-bold text-[var(--theme-primary)]">
                          {order.orderId}
                        </p>
                        <p className="text-xs text-[var(--theme-text-muted)] mt-0.5">
                          {order.items.length} {locale === 'ar' ? 'قطع' : 'pieces'} · {order.city[locale]} ·{' '}
                          <span className="uppercase">{order.paymentMethod}</span>
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-theme-mono text-sm font-bold tabular-nums">
                          {formatCurrency(order.totalSar, currency, locale, general.useArabicNumerals)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onTrackOrder(order.orderId)}
                          className="rounded-full border border-[var(--theme-primary)] px-4 py-1.5 text-xs font-semibold text-[var(--theme-primary)] hover:bg-[var(--theme-primary)] hover:text-white transition-colors cursor-pointer"
                        >
                          {locale === 'ar' ? 'تتبع' : 'Track'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Wishlist */}
            <div className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-header-bg)] p-6">
              <h2 className="font-theme-display text-2xl font-semibold mb-4">
                {locale === 'ar' ? 'القطع المحفوظة في المفضلة' : 'Saved Wishlist'} (
                {formatNumerals(savedProducts.length, general.useArabicNumerals)})
              </h2>
              {savedProducts.length === 0 ? (
                <p className="text-xs text-[var(--theme-text-muted)]">
                  {locale === 'ar' ? 'لم تقومي بحفظ أي قطعة بعد.' : 'No saved pieces yet.'}
                </p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  {savedProducts.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onOpenProduct(item)}
                      className="text-start rounded-xl border border-[var(--theme-border)] p-2.5 hover:shadow-sm cursor-pointer"
                    >
                      <img
                        src={item.primaryImage}
                        alt={item.title[locale]}
                        referrerPolicy="no-referrer"
                        className="aspect-[4/4.5] w-full rounded-lg object-cover object-top mb-2"
                      />
                      <p className="text-xs font-semibold line-clamp-1">{item.title[locale]}</p>
                      <p className="font-theme-mono text-xs font-bold text-[var(--theme-primary)] mt-0.5 tabular-nums">
                        {formatCurrency(item.priceSar, currency, locale, general.useArabicNumerals)}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

/* ============================================================================
 * 8. LEGAL & POLICY PAGES (Refund Policy, Privacy Policy, Terms & Conditions)
 * ========================================================================== */
export const PolicyPage: React.FC<{
  activePolicy: 'policy_refund' | 'policy_privacy' | 'policy_terms';
  config: ThemeConfig;
  locale: Locale;
  onNavigate: (route: StorePageRoute) => void;
}> = memo(function PolicyPage({ activePolicy, config, locale, onNavigate }) {
  const storeName = config.identity.storeName[locale];

  const policyContent = {
    policy_refund: {
      icon: RefreshCw,
      title: { en: 'Refund & Return Policy', ar: 'سياسة الاستبدال والاسترجاع' },
      sections: [
        {
          h: { en: '14-Day Complimentary Saudi Returns', ar: 'استرجاع مجاني خلال 14 يوماً داخل المملكة' },
          p: {
            en: `${storeName} offers complimentary return pickup across Riyadh, Jeddah, Dammam, and all KSA regions within 14 calendar days of delivery for unworn garments with original tags and luxury presentation packaging intact.`,
            ar: `تقدم ${storeName} خدمة الاستلام المجاني للاسترجاع أو الاستبدال خلال 14 يوماً من تاريخ الاستلام في جميع مدن المملكة، بشرط أن تكون القطعة بحالتها الأصلية وغير مستخدمة مع كامل البطاقات والتغليف الفاخر.`,
          },
        },
        {
          h: { en: 'Refund Processing & Tabby / Tamara Adjustment', ar: 'استرداد المبالغ وتعديل أقساط تابي وتمارا' },
          p: {
            en: 'Mada, Apple Pay, and card refunds are processed within 3–5 business days after Riyadh quality inspection. For Tabby and Tamara 4-installment orders, remaining scheduled installments are automatically canceled and paid installments refunded.',
            ar: 'يتم رد المبالغ لبطاقات مدى وApple Pay خلال 3 إلى 5 أيام عمل بعد فحص الجودة. لطلبات تابي وتمارا يتم إلغاء الأقساط المتبقية تلقائياً واسترداد الدفعات المسددة.',
          },
        },
      ],
    },
    policy_privacy: {
      icon: ShieldCheck,
      title: { en: 'Privacy & Data Protection Policy', ar: 'سياسة الخصوصية وحماية البيانات' },
      sections: [
        {
          h: { en: 'KSA PDPL Compliant Data Handling', ar: 'الالتزام بنظام حماية البيانات الشخصية السعودي' },
          p: {
            en: `We strictly adhere to the Saudi Personal Data Protection Law (PDPL). Your name, Riyadh/GCC delivery address, and phone number are encrypted and used exclusively for order fulfillment, courier updates, and private concierge support at ${storeName}.`,
            ar: `نلتزم التزاماً كاملاً بنظام حماية البيانات الشخصية في المملكة العربية السعودية. تُستخدم بياناتك وعنوان التوصيل حصرياً لتنفيذ الطلبات وتحديثات الشحن وخدمة العملاء في ${storeName}.`,
          },
        },
        {
          h: { en: 'Zero Payment Card Storage', ar: 'عدم تخزين بيانات البطاقات البنكية' },
          p: {
            en: 'All Mada, Visa, Mastercard, Apple Pay, Tabby, and Tamara payments are tokenized directly through PCI-DSS Level 1 certified Saudi gateways. We never store raw card credentials on our servers.',
            ar: 'تتم جميع عمليات الدفع عبر مدى وApple Pay وتابي وتمارا من خلال بوابات دفع سعودية مرخصة ومشفرة بالكامل، ولا يتم تخزين بيانات بطاقتك على خوادمنا مطلقاً.',
          },
        },
      ],
    },
    policy_terms: {
      icon: FileText,
      title: { en: 'Terms & Conditions', ar: 'الشروط والأحكام' },
      sections: [
        {
          h: { en: 'Storefront Pricing & Saudi VAT', ar: 'الأسعار وضريبة القيمة المضافة السعودية' },
          p: {
            en: `All displayed prices on ${storeName} (${config.identity.crNumber}) include 15% Kingdom of Saudi Arabia Value Added Tax (VAT). Orders placed before 3:00 PM AST qualify for same-day Riyadh courier dispatch.`,
            ar: `جميع الأسعار المعروضة في ${storeName} (سجل تجاري: ${config.identity.crNumber}) شاملة لضريبة القيمة المضافة بنسبة 15% في المملكة العربية السعودية. الطلبات المؤكدة قبل الساعة 3 عصراً تُشحن في نفس اليوم داخل الرياض.`,
          },
        },
        {
          h: { en: 'Authenticity & Craftsmanship Guarantee', ar: 'ضمان الأصالة وجودة التصنيع' },
          p: {
            en: `Products listed on ${storeName} are fulfilled by this store. Contact the store for authenticity or warranty questions on a specific item.`,
            ar: `المنتجات المعروضة في ${storeName} ينفّذها هذا المتجر. لأي سؤال عن الأصالة أو الضمان تواصل مع المتجر بخصوص المنتج المحدد.`,
          },
        },
      ],
    },
  };

  const current = policyContent[activePolicy];
  const PolicyIcon = current.icon;

  return (
    <div className="min-h-[70vh] bg-[var(--theme-bg)]">
      <PageHeaderBar
        locale={locale}
        title={current.title[locale]}
        subtitle={`${storeName} · ${config.identity.crNumber}`}
        onNavigate={onNavigate}
      />

      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'policy_refund', en: 'Refund Policy', ar: 'سياسة الاسترجاع' },
              { id: 'policy_privacy', en: 'Privacy Policy', ar: 'سياسة الخصوصية' },
              { id: 'policy_terms', en: 'Terms & Conditions', ar: 'الشروط والأحكام' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onNavigate(tab.id)}
              className={`rounded-full px-4 py-2 text-xs font-semibold cursor-pointer ${
                activePolicy === tab.id
                  ? 'bg-[var(--theme-primary)] text-white'
                  : 'border border-[var(--theme-border)] bg-[var(--theme-header-bg)] text-[var(--theme-text-muted)]'
              }`}
            >
              {locale === 'ar' ? tab.ar : tab.en}
            </button>
          ))}
        </div>

        <div className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-header-bg)] p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-3 pb-4 border-b border-[var(--theme-border)]">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--theme-primary)]/12 text-[var(--theme-primary)]">
              <PolicyIcon className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-theme-display text-2xl font-semibold">{current.title[locale]}</h2>
              <p className="text-xs text-[var(--theme-text-muted)]">
                {config.identity.email} · {config.identity.phone}
              </p>
            </div>
          </div>

          {current.sections.map((sec) => (
            <div key={sec.h.en} className="space-y-2">
              <h3 className="text-base font-semibold text-[var(--theme-text)]">{sec.h[locale]}</h3>
              <p className="text-sm leading-relaxed text-[var(--theme-text-muted)]">{sec.p[locale]}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
});
