import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ChevronDown,
  Menu,
  Moon,
  Search,
  ShoppingBag,
  ShoppingBasket,
  ShoppingCart,
  Sun,
  User,
  X,
} from 'lucide-react';
import { AuthUser, CurrencyCode, Locale, StorePageRoute, ThemeConfig } from '../../types/theme';
import { formatNumerals } from '../../utils/formatters';

interface HeaderProps {
  config: ThemeConfig;
  locale: Locale;
  currency: CurrencyCode;
  isDark: boolean;
  isMobilePreview: boolean;
  cartCount: number;
  activePage: StorePageRoute;
  editorTopOffset?: boolean;
  authUser?: AuthUser | null;
  onOpenAuth?: () => void;
  onNavigate: (route: StorePageRoute) => void;
  onToggleLocale: () => void;
  onChangeCurrency: (c: CurrencyCode) => void;
  onToggleDark: () => void;
  onOpenSearch: () => void;
  onOpenCart: () => void;
  onOpenAccount: () => void;
  onTrackEvent: (type: string, label: string) => void;
}

export const Header: React.FC<HeaderProps> = React.memo(function Header({
  config,
  locale,
  currency,
  isDark,
  isMobilePreview,
  cartCount,
  activePage,
  editorTopOffset = false,
  authUser,
  onOpenAuth,
  onNavigate,
  onToggleLocale,
  onChangeCurrency,
  onToggleDark,
  onOpenSearch,
  onOpenCart,
  onOpenAccount,
  onTrackEvent,
}) {
  const { header, identity, general, hero } = config;
  const [isScrolled, setIsScrolled] = useState(false);
  const scrolledRef = useRef(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      const next = window.scrollY > 40;
      if (next !== scrolledRef.current) {
        scrolledRef.current = next;
        setIsScrolled(next);
      }
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
        setMoreMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const visibleNav = header.navItems.filter((item) => {
    if (!item.visible) return false;
    // Header already renders a Shop button — skip the matching nav row so "Shop / المتجر" is not doubled.
    const id = String(item.id || '');
    const en = String(item.label?.en || '').trim().toLowerCase();
    const ar = String(item.label?.ar || '').trim();
    if (id === 'nav_shop') return false;
    if (en === 'shop' || en === 'shop all' || ar === 'المتجر' || ar === 'تصفح المتجر') return false;
    return true;
  });
  const maxInline = header.groupExtraCategories
    ? Math.max(3, Math.min(20, header.categoriesBeforeMore))
    : visibleNav.length;
  const primaryLinks = visibleNav.slice(0, maxInline);
  const overflowLinks = visibleNav.slice(maxInline);

  // Merge header transparently over Hero on Home page when Transparent Editorial (4th) or Layered Glass Hero is active & not scrolled
  const isTransparentHeroActive =
    activePage === 'home' &&
    hero.enabled &&
    !isScrolled &&
    (hero.selectedTemplate === 'hero_transparent_editorial' ||
      (header.mergeWithHero && hero.selectedTemplate === 'hero_layered_glass') ||
      Boolean(hero.transparentHeaderOverlay && header.mergeWithHero));

  const isMergedActive = isTransparentHeroActive;
  const firstActiveHeroSlide = hero.slides.find((s) => s.enabled) || hero.slides[0];
  const isLightNoShadeHero =
    hero.selectedTemplate === 'hero_transparent_editorial' &&
    Boolean(
      firstActiveHeroSlide &&
        (firstActiveHeroSlide.backgroundMode === 'image' ||
          firstActiveHeroSlide.overlayOpacity === 0),
    );
  const useInvertedText =
    isMergedActive &&
    !isLightNoShadeHero &&
    (hero.selectedTemplate === 'hero_transparent_editorial' || header.darkHeroOverlay);

  const CartIconComponent =
    header.cartIconStyle === 'cart'
      ? ShoppingCart
      : header.cartIconStyle === 'basket'
        ? ShoppingBasket
        : ShoppingBag;

  const activeLogoUrl =
    useInvertedText && header.useAltLogoOnHero && identity.altWhiteLogoUrl
      ? identity.altWhiteLogoUrl
      : isDark && identity.altWhiteLogoUrl
        ? identity.altWhiteLogoUrl
        : identity.logoUrl;

  const handleNavClick = (e: React.MouseEvent, href: string, label: string) => {
    onTrackEvent('nav_click', label);
    const lower = href.trim().toLowerCase();
    if (href === '#products' || href === '#shop') {
      e.preventDefault();
      onNavigate('shop');
      return;
    }
    if (
      lower === '/brands' ||
      lower === '/brand' ||
      lower === '#brands' ||
      lower === '#clients-brands'
    ) {
      e.preventDefault();
      onNavigate('brand');
      return;
    }
    if (href === '#categories') {
      e.preventDefault();
      if (activePage !== 'home') {
        onNavigate('home');
        window.setTimeout(() => {
          document.querySelector('#categories')?.scrollIntoView({ behavior: 'smooth' });
        }, 80);
      } else {
        document.querySelector('#categories')?.scrollIntoView({ behavior: 'smooth' });
      }
      return;
    }
    if (activePage !== 'home' && href.startsWith('#')) {
      e.preventDefault();
      onNavigate('home');
      window.setTimeout(() => {
        document.querySelector(href)?.scrollIntoView({ behavior: 'smooth' });
      }, 80);
    }
  };

  const renderBrand = () => (
    <button
      type="button"
      onClick={() => {
        onTrackEvent('nav_click', 'Store Logo');
        onNavigate('home');
      }}
      className="inline-flex items-center whitespace-nowrap shrink-0 focus-visible:outline-2 cursor-pointer max-w-[165px] sm:max-w-none overflow-hidden"
      aria-label={identity.storeName[locale]}
    >
      {identity.logoType === 'image' && activeLogoUrl ? (
        <img
          src={activeLogoUrl}
          alt={identity.storeName[locale]}
          referrerPolicy="no-referrer"
          style={{
            height: `${Math.min(isMobilePreview ? 30 : 48, Math.max(22, identity.logoHeightPx))}px`,
          }}
          className="selia-logo-img bg-transparent w-auto max-w-[155px] sm:max-w-[200px] object-contain"
        />
      ) : (
        <span
          className={`font-theme-display font-semibold whitespace-nowrap truncate ${
            isMobilePreview
              ? 'text-[15px] tracking-[0.09em]'
              : 'text-lg sm:text-2xl tracking-[0.14em]'
          }`}
        >
          {identity.storeName[locale]}
        </span>
      )}
    </button>
  );

  const renderNavLinks = (links: typeof primaryLinks, showMore: boolean) => (
    <nav
      aria-label={locale === 'ar' ? 'التنقل الرئيسي' : 'Primary Navigation'}
      className={`${isMobilePreview ? 'hidden' : 'hidden lg:flex'} items-center gap-5 text-sm font-medium`}
    >
      <button
        type="button"
        onClick={() => onNavigate('shop')}
        className={`relative py-1 whitespace-nowrap shrink-0 transition-opacity hover:opacity-100 cursor-pointer ${
          activePage === 'shop' ? 'opacity-100 text-[var(--theme-primary)] font-semibold' : 'opacity-85'
        }`}
      >
        {locale === 'ar' ? 'المتجر' : 'Shop'}
      </button>

      {links.slice(0, 3).map((item) => (
        <a
          key={item.id}
          href={item.href}
          onClick={(e) => handleNavClick(e, item.href, item.label[locale])}
          className="relative py-1 whitespace-nowrap shrink-0 opacity-85 transition-opacity hover:opacity-100 after:absolute after:inset-x-0 after:bottom-0 after:h-[1px] after:origin-center after:scale-x-0 after:bg-current after:transition-transform after:duration-200 hover:after:scale-x-100"
        >
          {item.label[locale]}
        </a>
      ))}

      <button
        type="button"
        onClick={() => onNavigate('tracking')}
        className={`relative py-1 whitespace-nowrap shrink-0 transition-opacity hover:opacity-100 cursor-pointer ${
          activePage === 'tracking' ? 'opacity-100 text-[var(--theme-primary)] font-semibold' : 'opacity-85'
        }`}
      >
        {locale === 'ar' ? 'تتبع الطلب' : 'Track Order'}
      </button>

      {showMore && overflowLinks.length > 0 && (
        <div className="relative">
          <button
            type="button"
            onClick={() => setMoreMenuOpen((prev) => !prev)}
            aria-expanded={moreMenuOpen}
            className="inline-flex items-center gap-1 py-1 whitespace-nowrap shrink-0 opacity-85 transition-opacity hover:opacity-100 cursor-pointer"
          >
            <span>{locale === 'ar' ? 'المزيد' : 'More'}</span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform duration-150 ${moreMenuOpen ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>

          {moreMenuOpen && (
            <div
              onMouseLeave={() => setMoreMenuOpen(false)}
              className="absolute top-full end-0 mt-2 min-w-[190px] rounded-md border border-[var(--theme-border)] bg-[var(--theme-header-bg)] p-1.5 text-[var(--theme-header-text)] shadow-lg z-50"
            >
              {(
                [
                  { route: 'profile', en: 'My Profile & Orders', ar: 'حسابي وطلباتي' },
                  { route: 'cart', en: 'Full Shopping Bag', ar: 'صفحة السلة' },
                  { route: 'policy_refund', en: 'Refund Policy', ar: 'سياسة الاسترجاع' },
                  { route: 'policy_privacy', en: 'Privacy Policy', ar: 'سياسة الخصوصية' },
                  { route: 'policy_terms', en: 'Terms & Conditions', ar: 'الشروط والأحكام' },
                ] as const
              ).map((entry) => (
                <button
                  key={entry.route}
                  type="button"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    onNavigate(entry.route);
                  }}
                  className="block w-full text-start rounded px-3 py-2 text-sm opacity-85 transition-colors hover:bg-[var(--theme-bg-secondary)] hover:opacity-100 whitespace-nowrap cursor-pointer"
                >
                  {locale === 'ar' ? entry.ar : entry.en}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </nav>
  );

  const renderUtilityActions = () => (
    <div className={`flex items-center ${isMobilePreview ? 'gap-0.5' : 'gap-1 sm:gap-2'} shrink-0`}>
      {header.showSearch && (
        <button
          type="button"
          onClick={onOpenSearch}
          aria-label={locale === 'ar' ? 'بحث في المتجر' : 'Search store'}
          className={`inline-flex ${
            isMobilePreview ? 'h-9 w-9' : 'h-10 w-10'
          } items-center justify-center rounded-md opacity-85 transition-opacity hover:opacity-100 cursor-pointer`}
        >
          <Search className="h-[17px] w-[17px]" aria-hidden="true" />
        </button>
      )}

      {general.enableDarkModeSwitch && !general.forceDarkMode && !isMobilePreview && (
        <button
          type="button"
          onClick={onToggleDark}
          aria-label={
            isDark
              ? locale === 'ar'
                ? 'التبديل للوضع الفاتح'
                : 'Switch to light mode'
              : locale === 'ar'
                ? 'التبديل للوضع الداكن'
                : 'Switch to dark mode'
          }
          className="hidden sm:inline-flex h-10 w-10 items-center justify-center rounded-md opacity-85 transition-opacity hover:opacity-100 cursor-pointer"
        >
          {isDark ? (
            <Sun className="h-[18px] w-[18px]" aria-hidden="true" />
          ) : (
            <Moon className="h-[18px] w-[18px]" aria-hidden="true" />
          )}
        </button>
      )}

      {header.showAccount && (
        <button
          type="button"
          onClick={authUser ? onOpenAccount : onOpenAuth ?? onOpenAccount}
          aria-label={
            authUser
              ? `${authUser.name}`
              : locale === 'ar'
                ? 'تسجيل الدخول'
                : 'Sign In'
          }
          className={`inline-flex items-center justify-center opacity-90 transition-opacity hover:opacity-100 cursor-pointer ${
            isMobilePreview
              ? 'h-9 w-9 rounded-md'
              : 'h-9 w-9 rounded-md sm:h-10 sm:w-auto sm:gap-1.5 sm:rounded-full sm:px-2.5'
          }`}
        >
          <User className="h-[17px] w-[17px] shrink-0" aria-hidden="true" />
          {!isMobilePreview && (
            <span className="hidden xl:inline text-xs font-medium max-w-[96px] truncate">
              {authUser
                ? authUser.name.split(' ')[0]
                : locale === 'ar'
                  ? 'دخول'
                  : 'Sign In'}
            </span>
          )}
        </button>
      )}

      {header.showCart && (
        <button
          type="button"
          onClick={onOpenCart}
          aria-label={locale === 'ar' ? 'سلة التسوق' : 'Shopping bag'}
          className={`inline-flex ${
            isMobilePreview ? 'h-9 px-1.5 gap-1' : 'h-10 px-2.5 gap-1.5'
          } items-center rounded-md opacity-90 transition-opacity hover:opacity-100 cursor-pointer whitespace-nowrap shrink-0`}
        >
          <CartIconComponent className="h-[17px] w-[17px]" aria-hidden="true" />
          <span className="font-theme-mono text-xs font-semibold tabular-nums">
            {formatNumerals(cartCount, general.useArabicNumerals)}
          </span>
        </button>
      )}
    </div>
  );

  const headerPositionClass = isMergedActive
    ? editorTopOffset
      ? 'absolute inset-x-0 top-[38px] z-30'
      : 'absolute inset-x-0 top-0 z-30'
    : header.sticky
      ? 'sticky top-0 z-30'
      : 'relative z-30';

  const headerSurfaceClass = isMergedActive
    ? useInvertedText
      ? 'bg-gradient-to-b from-black/55 via-black/25 to-transparent text-white border-b border-white/10'
      : 'bg-transparent text-[var(--theme-header-text)] border-b border-transparent'
    : 'bg-[var(--theme-header-bg)]/96 backdrop-blur-md text-[var(--theme-header-text)] border-b border-[var(--theme-border)] shadow-[0_8px_24px_-22px_rgba(0,0,0,0.28)]';

  return (
    <>
      <header className={`${headerPositionClass} ${headerSurfaceClass} transition-[background-color,border-color,color] duration-200`}>
        <div
          className={`mx-auto flex ${
            isMobilePreview ? 'h-14 px-3 gap-2' : 'h-16 sm:h-[72px] px-4 sm:px-6 lg:px-8 gap-3 sm:gap-6'
          } max-w-[1380px] items-center justify-between`}
        >
          {header.selectedTemplate === 'header_centered' && !isMobilePreview ? (
            /* Design 01: Luxury Editorial Centered Brand Header (Desktop) */
            <>
              <div className="flex flex-1 items-center gap-4 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen((o) => !o)}
                  aria-label={
                    mobileMenuOpen
                      ? locale === 'ar'
                        ? 'إغلاق القائمة'
                        : 'Close menu'
                      : locale === 'ar'
                        ? 'فتح القائمة'
                        : 'Open menu'
                  }
                  aria-expanded={mobileMenuOpen}
                  className="inline-flex lg:hidden h-10 w-10 items-center justify-center rounded-md opacity-90 hover:opacity-100 transition-transform active:scale-95 cursor-pointer shrink-0"
                >
                  {mobileMenuOpen ? (
                    <X className="h-5 w-5" aria-hidden="true" />
                  ) : (
                    <Menu className="h-5 w-5" aria-hidden="true" />
                  )}
                </button>
                {renderNavLinks(primaryLinks, true)}
              </div>

              <div className="flex justify-center shrink-0">{renderBrand()}</div>

              <div className="flex flex-1 justify-end">{renderUtilityActions()}</div>
            </>
          ) : (
            /* Clean Zero-Overlap Mobile Header OR Design 02 Split Header */
            <>
              <div className="flex items-center gap-2 min-w-0 shrink">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen((o) => !o)}
                  aria-label={
                    mobileMenuOpen
                      ? locale === 'ar'
                        ? 'إغلاق القائمة'
                        : 'Close menu'
                      : locale === 'ar'
                        ? 'فتح القائمة'
                        : 'Open menu'
                  }
                  aria-expanded={mobileMenuOpen}
                  className={`${
                    isMobilePreview ? 'inline-flex h-9 w-9' : 'inline-flex lg:hidden h-10 w-10'
                  } items-center justify-center rounded-md opacity-90 hover:opacity-100 transition-transform active:scale-95 cursor-pointer shrink-0`}
                >
                  {mobileMenuOpen ? (
                    <X className="h-5 w-5" aria-hidden="true" />
                  ) : (
                    <Menu className="h-5 w-5" aria-hidden="true" />
                  )}
                </button>
                {renderBrand()}
              </div>

              {!isMobilePreview && (
                <div className="flex flex-1 justify-center min-w-0">
                  {renderNavLinks(primaryLinks, true)}
                </div>
              )}

              <div className="flex items-center shrink-0">{renderUtilityActions()}</div>
            </>
          )}
        </div>
      </header>

      {/* Accessible Arabic RTL & English LTR Smooth Slide-In / Slide-Out Mobile Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            key="mobile-nav-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className="fixed inset-0 z-50 flex bg-black/55 backdrop-blur-[3px]"
            role="dialog"
            aria-modal="true"
            aria-label={locale === 'ar' ? 'قائمة التنقل' : 'Mobile navigation'}
          >
            <motion.div
              key="mobile-nav-panel"
              initial={{ x: locale === 'ar' ? '100%' : '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: locale === 'ar' ? '100%' : '-100%' }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className="relative flex h-full w-[86%] max-w-[340px] flex-col bg-[var(--theme-header-bg)] text-[var(--theme-header-text)] shadow-2xl"
            >
              <div className="flex h-16 items-center justify-between border-b border-[var(--theme-border)] px-5">
                <span className="font-theme-display text-lg font-semibold tracking-[0.12em]">
                  {identity.storeName[locale]}
                </span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label={locale === 'ar' ? 'إغلاق القائمة' : 'Close menu'}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-md hover:bg-[var(--theme-bg-secondary)] transition-colors cursor-pointer"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>

              <nav className="flex-1 overflow-y-auto px-4 py-4">
                <ul className="space-y-1">
                  {(
                    [
                      { route: 'home', en: 'Home', ar: 'الرئيسية' },
                      { route: 'shop', en: 'Shop All Pieces', ar: 'المتجر الكامل' },
                      { route: 'brand', en: 'Brands', ar: 'العلامات التجارية' },
                      { route: 'tracking', en: 'Track Order & Payment', ar: 'تتبع الطلب والدفع' },
                      { route: 'profile', en: 'Customer Profile', ar: 'الملف الشخصي' },
                      { route: 'cart', en: 'Shopping Bag', ar: 'حقيبة التسوق' },
                      { route: 'policy_refund', en: 'Refund Policy', ar: 'سياسة الاسترجاع' },
                      { route: 'policy_privacy', en: 'Privacy Policy', ar: 'سياسة الخصوصية' },
                      { route: 'policy_terms', en: 'Terms & Conditions', ar: 'الشروط والأحكام' },
                    ] as const
                  ).map((item, idx) => (
                    <motion.li
                      key={item.route}
                      initial={{ opacity: 0, x: locale === 'ar' ? 12 : -12 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.22, delay: Math.min(idx * 0.03, 0.2), ease: [0.22, 1, 0.36, 1] }}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setMobileMenuOpen(false);
                          onNavigate(item.route);
                        }}
                        className={`flex min-h-[44px] w-full items-center justify-between rounded-lg px-3 text-base font-medium transition-colors hover:bg-[var(--theme-bg-secondary)] cursor-pointer ${
                          activePage === item.route
                            ? 'bg-[var(--theme-primary)]/10 text-[var(--theme-primary)] font-semibold'
                            : ''
                        }`}
                      >
                        <span>{locale === 'ar' ? item.ar : item.en}</span>
                      </button>
                    </motion.li>
                  ))}
                </ul>
              </nav>

              <div className="border-t border-[var(--theme-border)] p-5 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={onToggleLocale}
                    className="min-h-[44px] flex-1 rounded-lg border border-[var(--theme-border)] px-3 text-sm font-medium hover:bg-[var(--theme-bg-secondary)] cursor-pointer"
                  >
                    {locale === 'ar' ? 'English' : 'العربية'}
                  </button>
                  <select
                    aria-label={locale === 'ar' ? 'العملة' : 'Currency'}
                    value={currency}
                    onChange={(e) => onChangeCurrency(e.target.value as CurrencyCode)}
                    className="min-h-[44px] rounded-lg border border-[var(--theme-border)] bg-transparent px-3 text-sm font-medium cursor-pointer"
                  >
                    <option value="SAR" className="text-neutral-900">
                      SAR
                    </option>
                  </select>
                </div>

                {general.enableDarkModeSwitch && !general.forceDarkMode && (
                  <button
                    type="button"
                    onClick={onToggleDark}
                    className="flex min-h-[44px] w-full items-center justify-between rounded-lg border border-[var(--theme-border)] px-4 text-sm font-medium hover:bg-[var(--theme-bg-secondary)] cursor-pointer"
                  >
                    <span>{locale === 'ar' ? 'المظهر' : 'Appearance'}</span>
                    <span>
                      {isDark
                        ? locale === 'ar'
                          ? 'داكن'
                          : 'Dark'
                        : locale === 'ar'
                          ? 'فاتح'
                          : 'Light'}
                    </span>
                  </button>
                )}
              </div>
            </motion.div>

            <button
              type="button"
              aria-label={locale === 'ar' ? 'إغلاق القائمة' : 'Close menu backdrop'}
              onClick={() => setMobileMenuOpen(false)}
              className="flex-1 cursor-default"
            />
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
});
