/**
 * Phase 2 — Navbar · Elementor-style menu model.
 * Doc Header 3.1–3.6 · mega / auto-pages / mobile · store_id · zero mock.
 */

export type SouqNavbarDesignOption =
  | 'option-1-classic-inline'
  | 'option-2-centered-logo-sidebar';

export type SouqNavbarCartIconStyle = 'bag' | 'cart' | 'basket';

export type SouqNavItemType = 'page' | 'category' | 'custom' | 'mega';

export type SouqNavIconName =
  | 'none'
  | 'Home'
  | 'ShoppingBag'
  | 'LayoutGrid'
  | 'Tag'
  | 'FileText'
  | 'Phone'
  | 'Info'
  | 'Gift'
  | 'Star'
  | 'Heart'
  | 'Menu'
  | 'Package'
  | 'Truck'
  | 'Percent';

export type SouqMenuAlignment = 'start' | 'center' | 'end' | 'space-between';

/** Mega panel card — image + bilingual title + link (empty image OK). */
export interface SouqMegaCard {
  id: string;
  titleEn: string;
  titleAr: string;
  imageUrl: string;
  url: string;
  active: boolean;
}

/** One Elementor-style menu row (desktop + mobile flags). */
export interface SouqNavbarMenuItem {
  id: string;
  labelEn: string;
  labelAr: string;
  url: string;
  type: SouqNavItemType;
  /** Theme page slug when type=page */
  pageSlug: string;
  icon: SouqNavIconName;
  active: boolean;
  hideDesktop: boolean;
  hideMobile: boolean;
  isMegaMenu: boolean;
  megaCards: SouqMegaCard[];
}

/** @deprecated — prefer menuItems; still read for migration */
export interface SouqNavbarNavLink {
  id: string;
  labelEn: string;
  labelAr: string;
  url: string;
  active: boolean;
}

export interface SouqNavbarSettings {
  enabled: boolean;
  designOption: SouqNavbarDesignOption;
  showLogo: boolean;
  whiteLogoUrl: string;
  logoWidth: number;
  logoHeight: number;
  centerLogo: boolean;
  sidebarMenuDesktop: boolean;
  defaultMenu: boolean;
  stickyNav: boolean;
  transparentMenu: boolean;
  moreCategoriesEnabled: boolean;
  categoriesBeforeMore: number;
  useGlobalColors: boolean;
  backgroundColor: string;
  textColor: string;
  cartIconStyle: SouqNavbarCartIconStyle;
  showSearch: boolean;
  showSearchBar: boolean;
  showAccount: boolean;
  showCart: boolean;
  showWishlist: boolean;
  mobileMenuEnabled: boolean;
  showImportantLinksInSidebar: boolean;
  showSocialInSidebar: boolean;
  moreLabelEn: string;
  moreLabelAr: string;
  /** Elementor menu alignment for category/link strip */
  menuAlignment: SouqMenuAlignment;
  /** Merge published store pages into menu when missing */
  autoPagesEnabled: boolean;
  megaColumns: 3 | 4 | 5;
  megaShowImages: boolean;
  /** Primary Elementor menu (desktop + mobile via hide flags) */
  menuItems: SouqNavbarMenuItem[];
  usefulLinks: SouqNavbarNavLink[];
  /** Legacy — migrated into menuItems when empty */
  navLinks: SouqNavbarNavLink[];
}

/** Built-in system pages for auto-pages picker (chrome labels only). */
export const SOUQ_SYSTEM_PAGES: Array<{ slug: string; labelEn: string; labelAr: string }> = [
  { slug: 'home', labelEn: 'Home', labelAr: 'الرئيسية' },
  { slug: 'shop', labelEn: 'Shop', labelAr: 'المتجر' },
  { slug: 'categories', labelEn: 'Categories', labelAr: 'التصنيفات' },
  { slug: 'cart', labelEn: 'Cart', labelAr: 'سلة التسوق' },
  { slug: 'checkout', labelEn: 'Checkout', labelAr: 'إتمام الشراء' },
  { slug: 'account', labelEn: 'Account', labelAr: 'الحساب' },
  { slug: 'track-order', labelEn: 'Track Order', labelAr: 'تتبع الطلب' },
  { slug: 'blog', labelEn: 'Blog', labelAr: 'المدونة' },
  { slug: 'about', labelEn: 'About Us', labelAr: 'من نحن' },
  { slug: 'contact', labelEn: 'Contact', labelAr: 'تواصل معنا' },
  { slug: 'privacy', labelEn: 'Privacy', labelAr: 'الخصوصية' },
  { slug: 'return', labelEn: 'Returns', labelAr: 'الإرجاع' },
];

export const SOUQ_NAV_ICON_OPTIONS: Array<{ value: SouqNavIconName; labelEn: string; labelAr: string }> = [
  { value: 'none', labelEn: 'No icon', labelAr: 'بدون أيقونة' },
  { value: 'Home', labelEn: 'Home', labelAr: 'الرئيسية' },
  { value: 'ShoppingBag', labelEn: 'Shop', labelAr: 'تسوق' },
  { value: 'LayoutGrid', labelEn: 'Grid', labelAr: 'شبكة' },
  { value: 'Tag', labelEn: 'Tag', labelAr: 'وسم' },
  { value: 'FileText', labelEn: 'Page', labelAr: 'صفحة' },
  { value: 'Phone', labelEn: 'Phone', labelAr: 'هاتف' },
  { value: 'Info', labelEn: 'Info', labelAr: 'معلومات' },
  { value: 'Gift', labelEn: 'Gift', labelAr: 'هدية' },
  { value: 'Star', labelEn: 'Star', labelAr: 'نجمة' },
  { value: 'Heart', labelEn: 'Heart', labelAr: 'مفضلة' },
  { value: 'Menu', labelEn: 'Menu', labelAr: 'قائمة' },
  { value: 'Package', labelEn: 'Package', labelAr: 'طرد' },
  { value: 'Truck', labelEn: 'Shipping', labelAr: 'شحن' },
  { value: 'Percent', labelEn: 'Offers', labelAr: 'عروض' },
];

/** Chrome-only starter pages (not fake commerce) — shows until merchant edits menu. */
export const SOUQ_STARTER_MENU_ITEMS: SouqNavbarMenuItem[] = [
  {
    id: 'starter-home',
    labelEn: 'Home',
    labelAr: 'الرئيسية',
    url: '/',
    type: 'page',
    pageSlug: 'home',
    icon: 'Home',
    active: true,
    hideDesktop: false,
    hideMobile: false,
    isMegaMenu: false,
    megaCards: [],
  },
  {
    id: 'starter-shop',
    labelEn: 'Shop',
    labelAr: 'المتجر',
    url: '/shop',
    type: 'page',
    pageSlug: 'shop',
    icon: 'ShoppingBag',
    active: true,
    hideDesktop: false,
    hideMobile: false,
    isMegaMenu: false,
    megaCards: [],
  },
  {
    id: 'starter-categories',
    labelEn: 'Categories',
    labelAr: 'التصنيفات',
    url: '/categories',
    type: 'page',
    pageSlug: 'categories',
    icon: 'LayoutGrid',
    active: true,
    hideDesktop: false,
    hideMobile: false,
    isMegaMenu: false,
    megaCards: [],
  },
  {
    id: 'starter-offers',
    labelEn: 'Offers',
    labelAr: 'العروض',
    url: '/shop',
    type: 'page',
    pageSlug: 'offers',
    icon: 'Percent',
    active: true,
    hideDesktop: false,
    hideMobile: false,
    isMegaMenu: false,
    megaCards: [],
  },
  {
    id: 'starter-about',
    labelEn: 'About',
    labelAr: 'من نحن',
    url: '/about',
    type: 'page',
    pageSlug: 'about',
    icon: 'Info',
    active: true,
    hideDesktop: false,
    hideMobile: false,
    isMegaMenu: false,
    megaCards: [],
  },
  {
    id: 'starter-contact',
    labelEn: 'Contact',
    labelAr: 'تواصل معنا',
    url: '/contact',
    type: 'page',
    pageSlug: 'contact',
    icon: 'Phone',
    active: true,
    hideDesktop: false,
    hideMobile: false,
    isMegaMenu: false,
    megaCards: [],
  },
];

export const DEFAULT_SOUQ_NAVBAR_SETTINGS: SouqNavbarSettings = {
  enabled: true,
  designOption: 'option-1-classic-inline',
  showLogo: true,
  whiteLogoUrl: '',
  logoWidth: 0,
  logoHeight: 48,
  centerLogo: false,
  sidebarMenuDesktop: false,
  defaultMenu: true,
  stickyNav: true,
  transparentMenu: false,
  moreCategoriesEnabled: true,
  categoriesBeforeMore: 8,
  useGlobalColors: true,
  backgroundColor: '#ffffff',
  textColor: '#272a32',
  cartIconStyle: 'bag',
  showSearch: true,
  /** Desktop: icon → click expands bar. Mobile: search never shows as bar. */
  showSearchBar: false,
  showAccount: true,
  showCart: true,
  showWishlist: false,
  mobileMenuEnabled: true,
  showImportantLinksInSidebar: true,
  showSocialInSidebar: true,
  moreLabelEn: 'More',
  moreLabelAr: 'المزيد',
  menuAlignment: 'start',
  autoPagesEnabled: true,
  megaColumns: 4,
  megaShowImages: true,
  menuItems: [...SOUQ_STARTER_MENU_ITEMS],
  usefulLinks: [],
  navLinks: [],
};

function asObj(v: unknown): Record<string, unknown> {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

function str(v: unknown, fallback = ''): string {
  return typeof v === 'string' ? v : fallback;
}

function bool(v: unknown, fallback: boolean): boolean {
  return typeof v === 'boolean' ? v : fallback;
}

function num(v: unknown, fallback: number): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function clampCategoriesBeforeMore(n: number): number {
  return Math.min(20, Math.max(3, Math.round(n) || 8));
}

function normalizeMegaCard(raw: unknown, idx: number): SouqMegaCard | null {
  const o = asObj(raw);
  const titleEn = str(o.titleEn || o.title_en || o.title);
  const titleAr = str(o.titleAr || o.title_ar || o.title);
  if (!titleEn.trim() && !titleAr.trim() && !str(o.imageUrl || o.image_url).trim()) return null;
  return {
    id: str(o.id) || `mega-${idx + 1}`,
    titleEn,
    titleAr,
    imageUrl: str(o.imageUrl || o.image_url),
    url: str(o.url || o.href || '#'),
    active: o.active === false ? false : true,
  };
}

function normalizeMenuItem(raw: unknown, idx: number): SouqNavbarMenuItem | null {
  const o = asObj(raw);
  const labelEn = str(o.labelEn || o.label_en || o.label);
  const labelAr = str(o.labelAr || o.label_ar || o.label);
  if (!labelEn.trim() && !labelAr.trim()) return null;
  const typeRaw = str(o.type, 'custom');
  const type: SouqNavItemType =
    typeRaw === 'page' || typeRaw === 'category' || typeRaw === 'mega' ? typeRaw : 'custom';
  const iconRaw = str(o.icon, 'none') as SouqNavIconName;
  const icon = SOUQ_NAV_ICON_OPTIONS.some((x) => x.value === iconRaw) ? iconRaw : 'none';
  const megaRaw = Array.isArray(o.megaCards) ? o.megaCards : Array.isArray(o.mega_cards) ? o.mega_cards : [];
  const megaCards = megaRaw
    .map((row, i) => normalizeMegaCard(row, i))
    .filter((x): x is SouqMegaCard => Boolean(x));
  const isMega = bool(o.isMegaMenu ?? o.is_mega_menu, type === 'mega') || megaCards.length > 0;
  return {
    id: str(o.id) || `menu-${idx + 1}`,
    labelEn,
    labelAr,
    url: str(o.url || o.href || (o.pageSlug ? `/${o.pageSlug}` : '#')),
    type: isMega ? 'mega' : type,
    pageSlug: str(o.pageSlug || o.page_slug || (type === 'page' ? o.url : '')),
    icon,
    active: o.active === false ? false : true,
    hideDesktop: bool(o.hideDesktop ?? o.hide_desktop, false),
    hideMobile: bool(o.hideMobile ?? o.hide_mobile, false),
    isMegaMenu: isMega,
    megaCards,
  };
}

function normalizeLink(raw: unknown, idx: number): SouqNavbarNavLink | null {
  const o = asObj(raw);
  const labelEn = str(o.labelEn || o.label_en || o.label);
  const labelAr = str(o.labelAr || o.label_ar || o.label);
  if (!labelEn.trim() && !labelAr.trim()) return null;
  return {
    id: str(o.id) || `nav-${idx + 1}`,
    labelEn,
    labelAr,
    url: str(o.url || o.href || '#'),
    active: o.active === false ? false : true,
  };
}

function normalizeLinkList(raw: unknown): SouqNavbarNavLink[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((row, i) => normalizeLink(row, i)).filter((x): x is SouqNavbarNavLink => Boolean(x));
}

function legacyNavToMenuItems(links: SouqNavbarNavLink[]): SouqNavbarMenuItem[] {
  return links.map((l, i) => ({
    id: l.id || `menu-legacy-${i}`,
    labelEn: l.labelEn,
    labelAr: l.labelAr,
    url: l.url,
    type: 'custom' as const,
    pageSlug: '',
    icon: 'none' as const,
    active: l.active !== false,
    hideDesktop: false,
    hideMobile: false,
    isMegaMenu: false,
    megaCards: [],
  }));
}

export function createEmptyMenuItem(partial?: Partial<SouqNavbarMenuItem>): SouqNavbarMenuItem {
  return {
    id: `menu-${Date.now()}`,
    labelEn: 'New item',
    labelAr: 'عنصر جديد',
    url: '/',
    type: 'custom',
    pageSlug: '',
    icon: 'none',
    active: true,
    hideDesktop: false,
    hideMobile: false,
    isMegaMenu: false,
    megaCards: [],
    ...partial,
  };
}

export function createEmptyMegaCard(partial?: Partial<SouqMegaCard>): SouqMegaCard {
  return {
    id: `mega-${Date.now()}`,
    titleEn: 'Card',
    titleAr: 'بطاقة',
    imageUrl: '',
    url: '/',
    active: true,
    ...partial,
  };
}

/**
 * Merge system + theme pages into menu when autoPagesEnabled and menu empty of that slug.
 * Never invent commerce — only real page titles from API / system chrome list.
 */
export function mergeAutoPagesIntoMenu(
  items: SouqNavbarMenuItem[],
  pages: Array<{ slug: string; titleEn?: string; titleAr?: string }>,
): SouqNavbarMenuItem[] {
  const have = new Set(
    items.map((i) => (i.pageSlug || i.url.replace(/^\//, '') || '').toLowerCase()).filter(Boolean),
  );
  const next = [...items];
  for (const p of pages) {
    const slug = String(p.slug || '').trim();
    if (!slug || have.has(slug.toLowerCase())) continue;
    have.add(slug.toLowerCase());
    next.push(
      createEmptyMenuItem({
        id: `auto-${slug}`,
        labelEn: p.titleEn || slug,
        labelAr: p.titleAr || p.titleEn || slug,
        url: slug === 'home' ? '/' : `/${slug}`,
        type: 'page',
        pageSlug: slug,
        icon: 'FileText',
      }),
    );
  }
  return next;
}

export function normalizeSouqNavbarSettings(
  root: Record<string, unknown> | SouqNavbarSettings | null | undefined,
): SouqNavbarSettings {
  const d = DEFAULT_SOUQ_NAVBAR_SETTINGS;
  const rawRoot = asObj(root);
  const nb = asObj(rawRoot.navbar);
  const hdr = asObj(rawRoot.header);
  const src =
    Object.keys(nb).length > 0
      ? nb
      : Object.keys(rawRoot).some((k) => k === 'designOption' || k === 'navLinks' || k === 'menuItems')
        ? rawRoot
        : { ...hdr, ...nb };

  const designRaw = str(src.designOption, d.designOption);
  const designOption: SouqNavbarDesignOption =
    designRaw === 'option-2-centered-logo-sidebar'
      ? 'option-2-centered-logo-sidebar'
      : 'option-1-classic-inline';

  const cartRaw = str(src.cartIconStyle, d.cartIconStyle);
  const cartIconStyle: SouqNavbarCartIconStyle =
    cartRaw === 'cart' || cartRaw === 'basket' ? cartRaw : 'bag';

  const alignRaw = str(src.menuAlignment, d.menuAlignment);
  const menuAlignment: SouqMenuAlignment =
    alignRaw === 'center' || alignRaw === 'end' || alignRaw === 'space-between'
      ? alignRaw
      : 'start';

  const cols = num(src.megaColumns, d.megaColumns);
  const megaColumns = (cols === 3 || cols === 5 ? cols : 4) as 3 | 4 | 5;

  const isCentered = designOption === 'option-2-centered-logo-sidebar';

  const menuRaw = Array.isArray(src.menuItems) ? src.menuItems : [];
  let menuItems = menuRaw
    .map((row, i) => normalizeMenuItem(row, i))
    .filter((x): x is SouqNavbarMenuItem => Boolean(x));

  const navLinks = normalizeLinkList(src.navLinks);
  if (menuItems.length === 0 && navLinks.length > 0) {
    menuItems = legacyNavToMenuItems(navLinks);
  }
  if (menuItems.length === 0) {
    menuItems = SOUQ_STARTER_MENU_ITEMS.map((row) => ({ ...row }));
  }

  return {
    enabled: bool(src.enabled, d.enabled),
    designOption,
    showLogo: bool(src.showLogo, d.showLogo),
    whiteLogoUrl: str(src.whiteLogoUrl || src.white_logo_url, d.whiteLogoUrl),
    logoWidth: num(src.logoWidth, d.logoWidth),
    logoHeight: Math.min(120, Math.max(24, num(src.logoHeight, d.logoHeight))),
    centerLogo: bool(src.centerLogo, isCentered ? true : d.centerLogo),
    sidebarMenuDesktop: bool(
      src.sidebarMenuDesktop,
      isCentered ? true : d.sidebarMenuDesktop,
    ),
    defaultMenu: bool(src.defaultMenu, isCentered ? false : d.defaultMenu),
    stickyNav: bool(src.stickyNav ?? src.stickyHeader, d.stickyNav),
    transparentMenu: bool(src.transparentMenu, d.transparentMenu),
    moreCategoriesEnabled: bool(src.moreCategoriesEnabled, d.moreCategoriesEnabled),
    categoriesBeforeMore: clampCategoriesBeforeMore(
      num(src.categoriesBeforeMore, d.categoriesBeforeMore),
    ),
    useGlobalColors: bool(src.useGlobalColors, d.useGlobalColors),
    backgroundColor: str(src.backgroundColor ?? src.bgColor, d.backgroundColor),
    textColor: str(src.textColor, d.textColor),
    cartIconStyle,
    showSearch: bool(src.showSearch, d.showSearch),
    /** Legacy always-open bar retired — icon-click expand is the live UX. */
    showSearchBar: false,
    showAccount: bool(src.showAccount, d.showAccount),
    showCart: bool(src.showCart, d.showCart),
    showWishlist: bool(src.showWishlist, d.showWishlist),
    mobileMenuEnabled: bool(src.mobileMenuEnabled, d.mobileMenuEnabled),
    showImportantLinksInSidebar: bool(
      src.showImportantLinksInSidebar,
      d.showImportantLinksInSidebar,
    ),
    showSocialInSidebar: bool(src.showSocialInSidebar, d.showSocialInSidebar),
    moreLabelEn: str(src.moreLabelEn, d.moreLabelEn) || d.moreLabelEn,
    moreLabelAr: str(src.moreLabelAr, d.moreLabelAr) || d.moreLabelAr,
    menuAlignment,
    autoPagesEnabled: bool(src.autoPagesEnabled, d.autoPagesEnabled),
    megaColumns,
    megaShowImages: bool(src.megaShowImages, d.megaShowImages),
    menuItems,
    usefulLinks: normalizeLinkList(src.usefulLinks),
    navLinks,
  };
}

export function ensureSouqNavbarTemplateFilled(
  raw: Record<string, unknown> | SouqNavbarSettings | null | undefined,
): SouqNavbarSettings {
  return normalizeSouqNavbarSettings(raw);
}

export function navbarToHeaderPatch(nb: SouqNavbarSettings): Record<string, unknown> {
  return {
    showLogo: nb.showLogo,
    whiteLogoUrl: nb.whiteLogoUrl,
    logoWidth: nb.logoWidth,
    logoHeight: nb.logoHeight,
    centerLogo: nb.centerLogo,
    sidebarMenuDesktop: nb.sidebarMenuDesktop,
    defaultMenu: nb.defaultMenu,
    stickyNav: nb.stickyNav,
    transparentMenu: nb.transparentMenu,
    moreCategoriesEnabled: nb.moreCategoriesEnabled,
    categoriesBeforeMore: nb.categoriesBeforeMore,
    backgroundColor: nb.backgroundColor,
    textColor: nb.textColor,
    cartIconStyle: nb.cartIconStyle,
  };
}
