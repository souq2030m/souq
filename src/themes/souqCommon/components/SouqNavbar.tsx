import React, { useEffect, useMemo, useState } from 'react';
import {
  FileText,
  Gift,
  Heart,
  Home,
  Info,
  Instagram,
  LayoutGrid,
  Menu,
  Package,
  Percent,
  Phone,
  Search,
  ShoppingBag,
  ShoppingCart,
  Star,
  Tag,
  Truck,
  User,
  X,
  ChevronDown,
  type LucideIcon,
} from 'lucide-react';
import type { SouqNavIconName, SouqNavbarMenuItem, SouqNavbarSettings } from '../navbarConfig';
import { DEFAULT_SOUQ_NAVBAR_SETTINGS } from '../navbarConfig';
import { SouqFoundationShellSkeleton } from './SouqFoundationShellSkeleton';

export type SouqNavbarBuilderRegion = 'logo' | 'nav' | 'icons' | 'mobile' | 'search' | 'mega';

const NAV_ICONS: Record<Exclude<SouqNavIconName, 'none'>, LucideIcon> = {
  Home,
  ShoppingBag,
  LayoutGrid,
  Tag,
  FileText,
  Phone,
  Info,
  Gift,
  Star,
  Heart,
  Menu,
  Package,
  Truck,
  Percent,
};

function NavIcon({ name, className }: { name: SouqNavIconName; className?: string }) {
  if (!name || name === 'none') return null;
  const Comp = NAV_ICONS[name];
  return Comp ? <Comp className={className || 'w-3.5 h-3.5 opacity-80'} /> : null;
}

export interface SouqNavbarCategory {
  id: string;
  nameEn: string;
  nameAr: string;
  url: string;
  imageUrl?: string;
}

export interface SouqNavbarSocialUrls {
  instagram?: string;
  x?: string;
  snapchat?: string;
  tiktok?: string;
}

interface SouqNavbarProps {
  storeId: string;
  settings: SouqNavbarSettings;
  locale: 'ar' | 'en';
  storeName: string;
  logoUrl?: string;
  categories?: SouqNavbarCategory[];
  cartCount?: number;
  isDark?: boolean;
  globalHeaderBg?: string;
  globalHeaderText?: string;
  globalIcon?: string;
  globalPrimary?: string;
  socialUrls?: SouqNavbarSocialUrls;
  forceVisible?: boolean;
  litePreview?: boolean;
  onSelectRegion?: (region: SouqNavbarBuilderRegion) => void;
  focusRegion?: SouqNavbarBuilderRegion | null;
  onSearchClick?: () => void;
  onAccountClick?: () => void;
  onCartClick?: () => void;
  onWishlistClick?: () => void;
}

type MenuItem = { id: string; label: string; url: string; imageUrl?: string };

function CartGlyph({ style, className }: { style: string; className?: string }) {
  if (style === 'cart') return <ShoppingCart className={className || 'w-[22px] h-[22px]'} />;
  return <ShoppingBag className={className || 'w-[22px] h-[22px]'} strokeWidth={1.75} />;
}

export const SouqNavbar: React.FC<SouqNavbarProps> = ({
  storeId,
  settings: raw,
  locale,
  storeName,
  logoUrl = '',
  categories = [],
  cartCount = 0,
  isDark = false,
  globalHeaderBg,
  globalHeaderText,
  globalIcon,
  globalPrimary,
  socialUrls,
  forceVisible = false,
  litePreview = false,
  onSelectRegion,
  focusRegion = null,
  onSearchClick,
  onAccountClick,
  onCartClick,
  onWishlistClick,
}) => {
  const settings = raw || DEFAULT_SOUQ_NAVBAR_SETTINGS;
  const isAr = locale === 'ar';
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [megaOpenId, setMegaOpenId] = useState<string | null>(null);
  const [sidebarTab, setSidebarTab] = useState<'menu' | 'useful' | 'service'>('menu');
  const [searchQ, setSearchQ] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    if (!moreOpen && !megaOpenId && !searchOpen) return;
    let attached = false;
    const close = () => {
      setMoreOpen(false);
      setMegaOpenId(null);
      setSearchOpen(false);
    };
    /** Defer so the opening click does not immediately close the panel. */
    const timer = window.setTimeout(() => {
      attached = true;
      window.addEventListener('click', close);
    }, 0);
    return () => {
      window.clearTimeout(timer);
      if (attached) window.removeEventListener('click', close);
    };
  }, [moreOpen, megaOpenId, searchOpen]);

  const isOption2 = settings.designOption === 'option-2-centered-logo-sidebar';
  const useSidebar = isOption2 || settings.sidebarMenuDesktop;
  const showInlineNav = !useSidebar && settings.defaultMenu !== false;

  const bg = settings.transparentMenu
    ? 'transparent'
    : settings.useGlobalColors
      ? globalHeaderBg || (isDark ? '#0e0f0f' : '#ffffff')
      : settings.backgroundColor || '#ffffff';
  const fg = settings.useGlobalColors
    ? globalHeaderText || (isDark ? '#ffffff' : '#272a32')
    : settings.textColor || '#272a32';
  const iconColor = globalIcon || globalPrimary || fg;
  const primary = globalPrimary || '#0f172a';
  const borderSoft = 'color-mix(in srgb, currentColor 10%, transparent)';
  const muted = 'color-mix(in srgb, currentColor 55%, transparent)';

  const logoSrc =
    (isDark && settings.whiteLogoUrl.trim() ? settings.whiteLogoUrl.trim() : '') ||
    logoUrl.trim();
  const logoH = Math.min(120, Math.max(28, settings.logoHeight || 48));
  const logoW = settings.logoWidth > 0 ? Math.min(300, settings.logoWidth) : undefined;

  /** Elementor menuItems first; else legacy navLinks; else live categories. */
  const menuItems: SouqNavbarMenuItem[] = useMemo(() => {
    const raw = (settings.menuItems || []).filter((l) => l.active !== false);
    if (raw.length > 0) return raw;
    const legacy = (settings.navLinks || []).filter((l) => l.active !== false);
    if (legacy.length > 0) {
      return legacy.map((l) => ({
        id: l.id,
        labelEn: l.labelEn,
        labelAr: l.labelAr,
        url: l.url || '#',
        type: 'custom' as const,
        pageSlug: '',
        icon: 'none' as const,
        active: true,
        hideDesktop: false,
        hideMobile: false,
        isMegaMenu: false,
        megaCards: [],
      }));
    }
    return categories
      .filter((c) => c.id && (c.nameEn || c.nameAr))
      .map((c) => ({
        id: c.id,
        labelEn: c.nameEn,
        labelAr: c.nameAr,
        url: c.url || `/category/${encodeURIComponent(c.id)}`,
        type: 'category' as const,
        pageSlug: '',
        icon: 'LayoutGrid' as const,
        active: true,
        hideDesktop: false,
        hideMobile: false,
        isMegaMenu: false,
        megaCards: [],
      }));
  }, [settings.menuItems, settings.navLinks, categories]);

  const desktopMenu = menuItems.filter((m) => !m.hideDesktop);
  const mobileMenu = menuItems.filter((m) => !m.hideMobile);

  const allLinks: MenuItem[] = useMemo(
    () =>
      desktopMenu.map((l) => ({
        id: l.id,
        label: isAr ? l.labelAr || l.labelEn : l.labelEn || l.labelAr,
        url: l.url || '#',
      })),
    [desktopMenu, isAr],
  );

  const usefulItems: MenuItem[] = useMemo(
    () =>
      (settings.usefulLinks || [])
        .filter((l) => l.active !== false)
        .map((l) => ({
          id: l.id,
          label: isAr ? l.labelAr || l.labelEn : l.labelEn || l.labelAr,
          url: l.url || '#',
        })),
    [settings.usefulLinks, isAr],
  );

  const beforeMore = settings.moreCategoriesEnabled
    ? desktopMenu.slice(0, settings.categoriesBeforeMore)
    : desktopMenu;
  const moreLinks = settings.moreCategoriesEnabled
    ? desktopMenu.slice(settings.categoriesBeforeMore)
    : [];
  const moreLabel = isAr ? settings.moreLabelAr : settings.moreLabelEn;
  const align =
    settings.menuAlignment === 'center'
      ? 'center'
      : settings.menuAlignment === 'end'
        ? 'flex-end'
        : settings.menuAlignment === 'space-between'
          ? 'space-between'
          : 'flex-start';

  if (!forceVisible && !settings.enabled) return null;

  const regionRing = (r: SouqNavbarBuilderRegion) =>
    focusRegion === r ? 'ring-2 ring-offset-1 ring-teal-500 rounded-lg' : '';

  const select = (r: SouqNavbarBuilderRegion) => (e: React.MouseEvent) => {
    if (!onSelectRegion) return;
    e.preventDefault();
    e.stopPropagation();
    onSelectRegion(r);
  };

  const openDrawer = () => setDrawerOpen(true);

  const LogoBlock = (
    <a
      href="/"
      className={`flex items-center gap-2 min-w-0 flex-1 md:flex-none md:shrink-0 overflow-hidden ${regionRing('logo')}`}
      onClick={select('logo')}
      data-store-id={storeId}
      aria-label={storeName || (isAr ? 'المتجر' : 'Store')}
    >
      {settings.showLogo && logoSrc ? (
        <img
          src={logoSrc}
          alt={storeName || ''}
          className="object-contain max-w-[140px] sm:max-w-[200px]"
          style={{ height: logoH, width: logoW || 'auto' }}
          loading="eager"
        />
      ) : settings.showLogo ? (
        <span
          className="font-black text-[14px] sm:text-base tracking-tight truncate max-w-[52vw] sm:max-w-[200px]"
          style={{ color: fg }}
        >
          {storeName || (isAr ? 'المتجر' : 'Store')}
        </span>
      ) : null}
    </a>
  );

  const IconBtn: React.FC<{
    label: string;
    onClick?: () => void;
    children: React.ReactNode;
    badge?: number;
  }> = ({ label, onClick, children, badge }) => (
    <button
      type="button"
      className="relative p-2.5 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
      style={{ color: iconColor }}
      aria-label={label}
      onClick={(e) => {
        select('icons')(e);
        onClick?.();
      }}
    >
      {children}
      {badge && badge > 0 ? (
        <span
          className="absolute top-1 end-1 min-w-[16px] h-4 px-1 rounded-full text-[9px] font-black text-white flex items-center justify-center"
          style={{ background: primary }}
        >
          {badge > 99 ? '99+' : badge}
        </span>
      ) : null}
    </button>
  );

  const toggleSearch = () => {
    setSearchOpen((v) => !v);
    setMoreOpen(false);
    setMegaOpenId(null);
  };

  const IconRow = (
    <div
      className={`flex items-center gap-0.5 sm:gap-1 shrink-0 ${regionRing('icons')}`}
      onClick={select('icons')}
    >
      {/* Desktop only — icon click opens search bar; never as permanent bar on mobile */}
      {settings.showSearch ? (
        <span className="hidden md:inline-flex">
          <IconBtn
            label={isAr ? 'بحث' : 'Search'}
            onClick={() => {
              toggleSearch();
              onSearchClick?.();
            }}
          >
            <Search className="w-[22px] h-[22px]" />
          </IconBtn>
        </span>
      ) : null}
      {settings.showWishlist ? (
        <IconBtn label={isAr ? 'المفضلة' : 'Wishlist'} onClick={onWishlistClick}>
          <Heart className="w-[22px] h-[22px]" />
        </IconBtn>
      ) : null}
      {settings.showAccount ? (
        <IconBtn label={isAr ? 'الحساب' : 'Account'} onClick={onAccountClick}>
          <User className="w-[22px] h-[22px]" />
        </IconBtn>
      ) : null}
      {settings.showCart ? (
        <IconBtn label={isAr ? 'سلة التسوق' : 'Cart'} onClick={onCartClick} badge={cartCount}>
          <CartGlyph style={settings.cartIconStyle} />
        </IconBtn>
      ) : null}
    </div>
  );

  /** Spacer keeps logo/icons balanced when search is collapsed (Modern Hover). */
  const SearchSpacer = <div className="flex-1 min-w-[8px] hidden md:block" />;

  /** Icon click opens bar (desktop). Mobile never shows search bar. */
  const SearchExpandPanel =
    settings.showSearch && searchOpen ? (
      <div
        className={`hidden md:block border-t ${regionRing('search')}`}
        style={{ borderColor: borderSoft }}
        onClick={(e) => {
          e.stopPropagation();
          select('search')(e);
        }}
        data-souq-search-panel
      >
        <div className="mx-auto max-w-7xl px-3 sm:px-4 py-2.5">
          <div
            className="flex items-center gap-2 rounded-2xl border px-3.5 py-2.5"
            style={{
              borderColor: borderSoft,
              background: 'color-mix(in srgb, currentColor 4%, transparent)',
              boxShadow: 'none',
            }}
          >
            <Search className="w-4 h-4 shrink-0 opacity-60" style={{ color: iconColor }} />
            <input
              autoFocus
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') onSearchClick?.();
                if (e.key === 'Escape') setSearchOpen(false);
              }}
              placeholder={isAr ? 'ابحث في المتجر…' : 'Search the store…'}
              className="w-full bg-transparent text-xs outline-none min-w-0 shadow-none"
              style={{ color: fg, boxShadow: 'none' }}
              aria-label={isAr ? 'بحث' : 'Search'}
            />
            <button
              type="button"
              className="p-1.5 rounded-lg opacity-70 hover:opacity-100"
              aria-label={isAr ? 'إغلاق' : 'Close'}
              onClick={(e) => {
                e.stopPropagation();
                setSearchOpen(false);
              }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    ) : null;

  const renderMenuLabel = (l: SouqNavbarMenuItem) =>
    isAr ? l.labelAr || l.labelEn : l.labelEn || l.labelAr;

  const MegaPanel: React.FC<{ item: SouqNavbarMenuItem }> = ({ item }) => {
    const cards = (item.megaCards || []).filter((c) => c.active !== false);
    const cols = settings.megaColumns || 4;
    return (
      <div
        className="absolute top-full inset-x-0 z-50 border-b shadow-xl"
        style={{ background: bg === 'transparent' ? '#fff' : bg, borderColor: borderSoft, color: fg }}
        onClick={(e) => e.stopPropagation()}
        data-souq-mega
      >
        <div className="mx-auto max-w-7xl px-4 py-5">
          {cards.length === 0 ? (
            <p className="text-xs opacity-60 text-center py-6">
              {isAr ? 'لا توجد سجلات' : 'No records found'}
            </p>
          ) : (
            <div
              className="grid gap-3"
              style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
            >
              {cards.map((card) => (
                <a
                  key={card.id}
                  href={card.url || '#'}
                  className="group rounded-2xl overflow-hidden border hover:opacity-95 transition-opacity"
                  style={{ borderColor: borderSoft }}
                >
                  {settings.megaShowImages !== false ? (
                    card.imageUrl ? (
                      <img
                        src={card.imageUrl}
                        alt=""
                        className="w-full h-28 object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <div
                        className="w-full h-28 flex items-center justify-center text-[10px]"
                        style={{ background: 'color-mix(in srgb, currentColor 6%, transparent)', color: muted }}
                      >
                        {isAr ? 'لا توجد صورة' : 'No image'}
                      </div>
                    )
                  ) : null}
                  <div className="px-3 py-2.5 text-xs font-bold">
                    {isAr ? card.titleAr || card.titleEn : card.titleEn || card.titleAr}
                  </div>
                </a>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  const navLinkClass =
    'group relative px-3 py-2.5 text-[13px] font-bold whitespace-nowrap inline-flex items-center gap-1.5 transition-colors';

  /** Empty menu = hide strip entirely (no "No records" under search / no ghost shadow). */
  const CategoryStrip =
    showInlineNav && desktopMenu.length > 0 ? (
    <div
      className={`border-t relative ${regionRing('nav')}`}
      style={{ borderColor: borderSoft }}
      onClick={select('nav')}
      data-souq-nav-style="modern-hover"
    >
      <nav
        className="mx-auto max-w-7xl px-3 sm:px-4 hidden md:flex items-center gap-0.5 overflow-x-auto min-h-[48px]"
        style={{ justifyContent: align }}
        aria-label={isAr ? 'القائمة الرئيسية' : 'Main navigation'}
      >
        {beforeMore.map((l) =>
          l.isMegaMenu ? (
            <div key={l.id} className="relative" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                className={`${navLinkClass} rounded-lg ${regionRing('mega')}`}
                style={{ color: fg }}
                onClick={(e) => {
                  select('mega')(e);
                  setMegaOpenId((id) => (id === l.id ? null : l.id));
                  setMoreOpen(false);
                  setSearchOpen(false);
                }}
              >
                <span className="opacity-70 group-hover:opacity-100 transition-opacity" style={{ color: iconColor }}>
                  <NavIcon name={l.icon} />
                </span>
                {renderMenuLabel(l)}
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${megaOpenId === l.id ? 'rotate-180' : ''}`} />
                <span
                  className="pointer-events-none absolute inset-x-2 bottom-1 h-0.5 rounded-full scale-x-0 group-hover:scale-x-100 transition-transform origin-center"
                  style={{ background: primary }}
                />
              </button>
            </div>
          ) : (
            <a
              key={l.id}
              href={l.url}
              className={`${navLinkClass} rounded-lg`}
              style={{ color: fg }}
            >
              <span className="opacity-70 group-hover:opacity-100 transition-opacity" style={{ color: iconColor }}>
                <NavIcon name={l.icon} />
              </span>
              {renderMenuLabel(l)}
              <span
                className="pointer-events-none absolute inset-x-2 bottom-1 h-0.5 rounded-full scale-x-0 group-hover:scale-x-100 transition-transform origin-center"
                style={{ background: primary }}
              />
            </a>
          ),
        )}
        {moreLinks.length > 0 ? (
          <div className="relative" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className={`${navLinkClass} rounded-lg`}
              style={{ color: fg }}
              onClick={() => {
                setMoreOpen((v) => !v);
                setMegaOpenId(null);
                setSearchOpen(false);
              }}
            >
              {moreLabel}
              <ChevronDown className="w-3.5 h-3.5" />
              <span
                className="pointer-events-none absolute inset-x-2 bottom-1 h-0.5 rounded-full scale-x-0 group-hover:scale-x-100 transition-transform origin-center"
                style={{ background: primary }}
              />
            </button>
            {moreOpen ? (
              <div
                className="absolute top-full start-0 mt-1 min-w-[200px] max-h-[320px] overflow-y-auto rounded-2xl border shadow-lg py-2 z-50"
                style={{ background: bg === 'transparent' ? '#fff' : bg, borderColor: borderSoft, color: fg }}
              >
                {moreLinks.map((l) => (
                  <a
                    key={l.id}
                    href={l.url}
                    className="flex items-center gap-2 px-4 py-2.5 text-xs font-semibold hover:opacity-80"
                  >
                    <NavIcon name={l.icon} />
                    {renderMenuLabel(l)}
                  </a>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </nav>
      {megaOpenId
        ? (() => {
            const megaItem = desktopMenu.find((m) => m.id === megaOpenId && m.isMegaMenu);
            return megaItem ? <MegaPanel item={megaItem} /> : null;
          })()
        : null}
    </div>
  ) : null;

  const MenuToggle = (useSidebar || settings.mobileMenuEnabled) && (
    <button
      type="button"
      className={
        useSidebar
          ? `p-2.5 rounded-xl hover:bg-black/5 ${regionRing('mobile')}`
          : `p-2.5 rounded-xl hover:bg-black/5 md:hidden ${regionRing('mobile')}`
      }
      style={{ color: iconColor }}
      aria-label={isAr ? 'القائمة' : 'Menu'}
      onClick={(e) => {
        select('mobile')(e);
        openDrawer();
      }}
    >
      <Menu className="w-[22px] h-[22px]" />
    </button>
  );

  /** Mobile: do NOT sticky under Top Bar (both top-0 = overlap glitch). Desktop sticky OK. */
  const shellClass = [
    'w-full max-w-full overflow-x-clip border-b relative z-20',
    settings.stickyNav && !litePreview ? 'md:sticky md:top-0 md:z-30' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const socialList = [
    { key: 'ig', url: socialUrls?.instagram, label: 'Instagram' },
    { key: 'x', url: socialUrls?.x, label: 'X' },
    { key: 'snap', url: socialUrls?.snapchat, label: 'Snapchat' },
    { key: 'tt', url: socialUrls?.tiktok, label: 'TikTok' },
  ].filter((s) => s.url);

  return (
    <>
      <header
        className={shellClass}
        data-souq-navbar
        data-design={settings.designOption}
        data-store-id={storeId}
        style={{
          backgroundColor: bg,
          color: fg,
          borderColor: borderSoft,
          boxShadow: 'none',
        }}
      >
        {/* ── Option 1: Modern Hover + Icons ── */}
        {!isOption2 ? (
          <>
            <div className="mx-auto max-w-7xl px-3 sm:px-4">
              <div className="flex items-center gap-2 sm:gap-3 min-h-[56px] sm:min-h-[64px] py-1.5 sm:py-2">
                <div className="flex items-center gap-1 shrink-0 min-w-0 flex-1">
                  {MenuToggle}
                  {LogoBlock}
                </div>
                {SearchSpacer}
                <div className="shrink-0">{IconRow}</div>
              </div>
            </div>
            {SearchExpandPanel}
            {CategoryStrip}
          </>
        ) : (
          /* ── Option 2: Premium Centered + sidebar ── */
          <>
            <div
              className="mx-auto max-w-7xl px-3 sm:px-4"
              data-souq-nav-style="premium"
            >
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 min-h-[72px] py-2.5">
                <div className="flex items-center gap-1 justify-self-start">
                  {MenuToggle}
                </div>
                <div className="justify-self-center tracking-tight">{LogoBlock}</div>
                <div className="justify-self-end flex items-center">
                  {IconRow}
                </div>
              </div>
            </div>
            {SearchExpandPanel}
            <div
              className="h-px w-full"
              style={{
                background: `linear-gradient(90deg, transparent, ${primary}55, transparent)`,
              }}
              aria-hidden
            />
          </>
        )}
      </header>

      {/* Drawer / desktop sidebar */}
      {drawerOpen && settings.mobileMenuEnabled ? (
        <div className="fixed inset-0 z-[90]" role="dialog" aria-modal="true">
          <button
            type="button"
            className="absolute inset-0 bg-black/45"
            aria-label={isAr ? 'إغلاق' : 'Close'}
            onClick={() => setDrawerOpen(false)}
          />
          <aside
            className={`absolute top-0 ${isAr ? 'right-0' : 'left-0'} h-full w-[min(100%,340px)] shadow-2xl flex flex-col`}
            style={{ background: bg === 'transparent' ? '#fff' : bg, color: fg }}
          >
            <div
              className="flex items-center justify-between px-4 py-3.5 border-b"
              style={{ borderColor: borderSoft }}
            >
              <span className="text-sm font-black">{isAr ? 'القائمة' : 'Menu'}</span>
              <button type="button" className="p-2 rounded-xl" onClick={() => setDrawerOpen(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>

            {(useSidebar || settings.showImportantLinksInSidebar || settings.showSocialInSidebar) && (
              <div className="flex gap-1 p-2 border-b" style={{ borderColor: borderSoft }}>
                {(
                  [
                    { id: 'menu' as const, en: 'Categories', ar: 'التصنيفات' },
                    ...(settings.showImportantLinksInSidebar
                      ? [{ id: 'useful' as const, en: 'Useful Links', ar: 'روابط مفيدة' }]
                      : []),
                    ...(settings.showSocialInSidebar
                      ? [{ id: 'service' as const, en: 'Customer Service', ar: 'خدمة العملاء' }]
                      : []),
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSidebarTab(t.id)}
                    className={`flex-1 px-2 py-2 rounded-xl text-[10px] font-black ${
                      sidebarTab === t.id ? 'text-white' : ''
                    }`}
                    style={
                      sidebarTab === t.id
                        ? { background: primary }
                        : { background: 'color-mix(in srgb, currentColor 6%, transparent)', color: fg }
                    }
                  >
                    {isAr ? t.ar : t.en}
                  </button>
                ))}
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-3 space-y-1">
              {sidebarTab === 'menu' ? (
                mobileMenu.length === 0 ? (
                  <p className="text-xs px-2 py-6 text-center" style={{ color: muted }}>
                    {isAr ? 'لا توجد سجلات' : 'No records found'}
                  </p>
                ) : (
                  mobileMenu.map((l) => (
                    <div key={l.id} className="space-y-1">
                      <a
                        href={l.url}
                        className="flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-bold hover:opacity-80"
                        style={{ color: fg }}
                        onClick={() => setDrawerOpen(false)}
                      >
                        <NavIcon name={l.icon} className="w-4 h-4 shrink-0" />
                        <span className="truncate">{renderMenuLabel(l)}</span>
                        {l.isMegaMenu ? (
                          <span className="ms-auto text-[9px] font-black" style={{ color: primary }}>
                            {isAr ? 'موسّعة' : 'Mega'}
                          </span>
                        ) : null}
                      </a>
                      {l.isMegaMenu
                        ? (l.megaCards || [])
                            .filter((c) => c.active !== false)
                            .map((card) => (
                              <a
                                key={card.id}
                                href={card.url || '#'}
                                className="ms-6 me-2 flex items-center gap-2 px-2 py-2 rounded-xl text-xs font-semibold"
                                style={{ color: fg }}
                                onClick={() => setDrawerOpen(false)}
                              >
                                {settings.megaShowImages !== false && card.imageUrl ? (
                                  <img src={card.imageUrl} alt="" className="w-10 h-10 rounded-lg object-cover shrink-0" />
                                ) : null}
                                <span className="truncate">
                                  {isAr ? card.titleAr || card.titleEn : card.titleEn || card.titleAr}
                                </span>
                              </a>
                            ))
                        : null}
                    </div>
                  ))
                )
              ) : null}

              {sidebarTab === 'useful' ? (
                usefulItems.length === 0 ? (
                  <p className="text-xs px-2 py-6 text-center" style={{ color: muted }}>
                    {isAr ? 'لا توجد سجلات' : 'No records found'}
                  </p>
                ) : (
                  usefulItems.map((l) => (
                    <a
                      key={l.id}
                      href={l.url}
                      className="block px-3 py-3 rounded-xl text-sm font-bold"
                      style={{ color: fg }}
                      onClick={() => setDrawerOpen(false)}
                    >
                      {l.label}
                    </a>
                  ))
                )
              ) : null}

              {sidebarTab === 'service' ? (
                socialList.length === 0 ? (
                  <p className="text-xs px-2 py-6 text-center" style={{ color: muted }}>
                    {isAr ? 'غير متصل' : 'Not Connected'}
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2 p-2">
                    {socialList.map((s) => (
                      <a
                        key={s.key}
                        href={s.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-bold"
                        style={{ borderColor: borderSoft, color: fg }}
                      >
                        <Instagram className="w-4 h-4" />
                        {s.label}
                      </a>
                    ))}
                  </div>
                )
              ) : null}
            </div>
          </aside>
        </div>
      ) : null}
    </>
  );
};

/** Matches live Modern Hover navbar bones (logo · icons · menu strip). */
export const SouqNavbarSkeleton: React.FC<{ locale?: 'ar' | 'en' }> = ({ locale = 'ar' }) => (
  <SouqFoundationShellSkeleton locale={locale} showTopBar={false} showNavbar showHero={false} />
);
