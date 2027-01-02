export type Locale = 'en' | 'ar';
export type UserRole = 'super_admin' | 'merchant_admin' | 'store_editor' | 'customer';
export type ViewportMode = 'desktop' | 'tablet' | 'mobile';
export type CurrencyCode = 'SAR';

export type TopBarTemplateId = 'topbar_minimal' | 'topbar_marquee_countdown';
export type HeaderTemplateId = 'header_centered' | 'header_split';
export type HeroTemplateId =
  | 'hero_layered_glass'
  | 'hero_stacked_cards'
  | 'hero_carousel_multi'
  | 'hero_transparent_editorial';
export type TrustStripTemplateId =
  | 'trust_arch_cards'
  | 'trust_boutique_bag_strip';

export type TrustStripIconKey =
  | 'truck'
  | 'shield'
  | 'box'
  | 'headset'
  | 'card'
  | 'clock'
  | 'sparkles'
  | 'gift';
export type FeaturedCategoriesTemplateId =
  | 'categories_rolling_3d'
  | 'categories_lifestyle_banner'
  | 'categories_vertical_explore'
  /** Flowers / high-count: circular icon rail carousel (40–50+ categories). */
  | 'categories_circle_carousel';
export type ProductShowcaseTemplateId =
  | 'products_top_selling'
  | 'products_new_arrivals'
  | 'products_deals_of_day'
  /** Design 04 — boutique editorial magazine rail (distinct from arch / diamond / 3D). */
  | 'products_boutique_rail';
export type OfferBannerTemplateId =
  | 'offers_diagonal_panels'
  | 'offers_capsule_arches'
  | 'offers_countdown_cinema';
export type ProductVideosTemplateId =
  | 'videos_reels_stage'
  | 'videos_split_shop'
  | 'videos_story_banner';
export type ProductDetailTemplateId =
  | 'pdp_360_media_studio'
  | 'pdp_stacked_cards_gallery'
  | 'pdp_hologram_podium';
export type ShopPageTemplateId = 'shop_classic_grid' | 'shop_luxury_atelier';

export interface ShopPageConfig {
  selectedTemplate: ShopPageTemplateId;
  layoutMode: 'sidebar' | 'no_sidebar';
  desktopColumns: 2 | 3 | 4;
  showSearchBox: boolean;
  showCategoryFilter: boolean;
  showColorFilter: boolean;
  showPriceRange: boolean;
  showInStockToggle: boolean;
  showGridSwitcher: boolean;
}

export interface ProductDetailConfig {
  showMarketingIcons: boolean;
  showPriceSummaryBox: boolean;
  showBulkTiers: boolean;
  showShippingMeter: boolean;
  showCouponBox: boolean;
  showSizeGuide: boolean;
  showCustomNote: boolean;
  showUpsellBundle: boolean;
  showReviewsTab: boolean;
}
export type StorePageRoute =
  | 'home'
  | 'shop'
  | 'category'
  | 'brand'
  | 'product'
  | 'cart'
  | 'checkout'
  | 'thank_you'
  | 'profile'
  | 'tracking'
  | 'policy_refund'
  | 'policy_privacy'
  | 'policy_terms';
export type PaymentMethodId =
  | 'mada'
  | 'apple_pay'
  | 'card'
  | 'tabby'
  | 'tamara'
  | 'cod'
  | 'bank_transfer';

export type CartIconStyle = 'bag' | 'cart' | 'basket';
export type TransitionEffect =
  | 'fade'
  | 'slide'
  | 'cube_3d'
  | 'flip_3d'
  | 'zoom_depth'
  | 'parallax_curtain';
export type SectionMotionEffect =
  | 'reveal'
  | 'zoom_in'
  | 'zoom_out'
  | 'scale'
  | 'slide_up'
  | 'fade'
  | 'none';
export type ImageFitMode = 'cover' | 'contain';
export type VideoAspectRatio = 'portrait' | 'square' | 'landscape';

export interface LocalizedText {
  en: string;
  ar: string;
}

export interface NavItem {
  id: string;
  label: LocalizedText;
  href: string;
  visible: boolean;
}

export interface HeroSlide {
  id: string;
  kicker: LocalizedText;
  title: LocalizedText;
  subtitle: LocalizedText;
  priceHook: LocalizedText;
  ctaText: LocalizedText;
  secondaryCtaText: LocalizedText;
  ctaHref: string;
  secondaryCtaHref?: string;
  buttonStyle: 'filled' | 'outline';
  backgroundMode?: 'image' | 'color' | 'image_with_tint';
  backgroundColor?: string;
  overlayColor?: string;
  overlayOpacity?: number;
  textColor?: string;
  accentColor?: string;
  primaryButtonBg?: string;
  primaryButtonText?: string;
  desktopImage: string;
  mobileImage: string;
  desktopImageFit?: ImageFitMode;
  mobileImageFit?: ImageFitMode;
  desktopImagePosition?: ResponsiveImagePosition;
  mobileImagePosition?: ResponsiveImagePosition;
  imageAlt: LocalizedText;
  locationLabel?: LocalizedText;
  linkedProductId?: string;
  enabled: boolean;
  showOnDesktop: boolean;
  showOnMobile: boolean;
}

export interface FeaturedCategoryItem {
  id: string;
  slug: string;
  /** MySQL `categories.parent_id` — null/empty = parent category. */
  parentId?: string | null;
  iconKey?: 'abaya' | 'dress' | 'bag' | 'shoes' | 'accessories';
  title: LocalizedText;
  subtitle: LocalizedText;
  itemCount: number;
  startingPriceSar: number;
  image: string;
  /** Optional mobile-only image (falls back to `image`). */
  mobileImage?: string;
  ctaText: LocalizedText;
  enabled: boolean;
}

/** Home Featured Categories rail: parents / subs / both / custom picks. */
export type FeaturedCategoriesRailMode =
  | 'categories'
  | 'subcategories'
  | 'both'
  | 'custom';

/** How many enabled categories to show (custom 1–50; presets 10/20/30/40 still in UI). */
export type FeaturedCategoriesMaxDisplay = number;
/** Columns per row on mobile / desktop category grids (1–4). */
export type FeaturedCategoriesColumns = 1 | 2 | 3 | 4;
/** Circle-rail icon size (Design 04). Default lg = slightly larger than old fixed circles. */
export type FeaturedCategoriesRailIconSize = 'sm' | 'md' | 'lg' | 'xl';
/** Circle-rail icon shape (Design 04). */
export type FeaturedCategoriesRailIconShape = 'circle' | 'rounded' | 'soft' | 'square';

export interface FeaturedCategoriesConfig {
  enabled: boolean;
  selectedTemplate: FeaturedCategoriesTemplateId;
  /**
   * Home rail contents:
   * `categories` = parents only · `subcategories` = children only ·
   * `both` = all · `custom` = only items with `enabled: true`.
   */
  railMode: FeaturedCategoriesRailMode;
  sectionKicker: LocalizedText;
  sectionTitle: LocalizedText;
  sectionSubtitle: LocalizedText;
  /** Cap visible categories on desktop (custom 1–50). */
  maxDisplayCount: FeaturedCategoriesMaxDisplay;
  /** Cap visible categories on mobile (custom 1–50). Falls back to maxDisplayCount. */
  maxDisplayCountMobile: FeaturedCategoriesMaxDisplay;
  /** Category grid / rail columns on desktop. */
  desktopColumns: FeaturedCategoriesColumns;
  /** Category grid / rail columns on mobile (1 / 2 / 3 / 4). */
  mobileColumns: FeaturedCategoriesColumns;
  /** Design 04 rail — icon size. */
  railIconSize: FeaturedCategoriesRailIconSize;
  /** Design 04 rail — icon shape. */
  railIconShape: FeaturedCategoriesRailIconShape;
  hideButtonsFullClickable: boolean;
  imageFit: ImageFitMode;
  hoverZoom: boolean;
  items: FeaturedCategoryItem[];
}

export interface ProductColorVariant {
  name: LocalizedText;
  hex: string;
}

export interface ProductItem {
  id: string;
  sku: string;
  categorySlug: string;
  categoryLabel: LocalizedText;
  categoryId?: string;
  categoryIds?: string[];
  parentCategorySlug?: string;
  brand?: string;
  weightKg?: number;
  isFeatured?: boolean;
  createdAt?: string;
  title: LocalizedText;
  subtitle: LocalizedText;
  description: LocalizedText;
  priceSar: number;
  compareAtSar?: number;
  rating: number;
  reviewCount: number;
  inStock: boolean;
  stockLeft: number;
  tag?: LocalizedText;
  colors: ProductColorVariant[];
  sizes: string[];
  primaryImage: string;
  hoverImage: string;
  /** This product's own gallery URLs only (never other catalog products). */
  galleryImages?: string[];
  discountEndsAt?: string;
  /** Hostinger `store_id` — purchase custom fields merge (ALL Selia tenants). */
  storeId?: string;
  /** Dashboard custom fields / options — storefront ProductDynamicPurchase. */
  customFields?: import('../../../types').ProductCustomField[];
  productOptions?: import('../../../types').ProductOptionDefinition[];
  conditionalRules?: import('../../../types').ProductConditionalRuleDefinition[];
  variations?: import('../../../types').ProductVariation[];
}

export type ProductShowcasePool =
  | 'auto'
  | 'all'
  | 'top_selling'
  | 'best_selling'
  | 'new_arrivals'
  | 'upcoming'
  | 'deals';

export type ProductShowcaseDisplayMode = 'grid' | 'carousel';
export type ProductCardShapeId = 'rounded' | 'sharp' | 'arch' | 'pill' | 'angled';
export type ProductShowcaseCategoryMode = 'all' | 'one' | 'brand';
export type ProductShowcaseSortBy =
  | 'id'
  | 'id_desc'
  | 'newest'
  | 'featured'
  | 'price_asc'
  | 'price_desc';

export interface ProductShowcaseConfig {
  enabled: boolean;
  selectedTemplate: ProductShowcaseTemplateId;
  productDetailTemplate: ProductDetailTemplateId;
  sectionKicker: LocalizedText;
  sectionTitle: LocalizedText;
  sectionSubtitle: LocalizedText;
  /** Dashboard catalog pool: new / upcoming / top / best / deals (auto = follow design). */
  productPool: ProductShowcasePool;
  /** Grid cards vs carousel strip. */
  displayMode: ProductShowcaseDisplayMode;
  /** Product card corner/silhouette shape across all 4 designs (isolated per store). */
  cardShape?: ProductCardShapeId;
  /** Max products shown in this row (real catalog only). */
  maxProducts: number;
  productsPerRowDesktop: 2 | 3 | 4 | 5 | 6;
  /** Products per row on mobile (1 / 2 / 3 / 4). */
  productsPerRowMobile: 1 | 2 | 3 | 4;
  /** all categories · one category · brand filter */
  categoryMode: ProductShowcaseCategoryMode;
  categorySlug: string;
  includeSubcategories: boolean;
  brandFilter: string;
  sortBy: ProductShowcaseSortBy;
  equalCardHeight: boolean;
  imageFit: ImageFitMode;
  hoverZoom: boolean;
  hoverImageSwap: boolean;
  showRatings: boolean;
  showVariants: boolean;
  showWhatsAppButton: boolean;
  showNotifyMeOutOfStock: boolean;
  autoPlaySlider: boolean;
  showViewAllLink: boolean;
  /** Independent Top Selling Banner controls (isolated per store_id). */
  showTopSellingBanner?: boolean;
  showTopSellingProducts?: boolean;
  topSellingBannerBgColor?: string;
  topSellingBannerBgImage?: string;
  topSellingBannerOverlayOpacity?: number;
}

export interface LookbookVideoItem {
  id: string;
  productId: string;
  categoryLabel?: LocalizedText;
  title: LocalizedText;
  subtitle: LocalizedText;
  promoTag: LocalizedText;
  duration: string;
  likesCount?: string;
  posterImage: string;
  enabled: boolean;
}

export interface OfferBannerItem {
  id: string;
  badge: LocalizedText;
  kicker: LocalizedText;
  title: LocalizedText;
  subtitle: LocalizedText;
  ctaText: LocalizedText;
  targetCategorySlug: string;
  promoCode?: string;
  image: string;
  mobileImage?: string;
  enabled: boolean;
}

export interface OfferBannersConfig {
  enabled: boolean;
  selectedTemplate: OfferBannerTemplateId;
  showCountdown: boolean;
  countdownEndsAt: string;
  items: OfferBannerItem[];
}

export type ResponsiveTextScale = 'compact' | 'normal' | 'large';
export type ResponsiveImagePosition = 'model_focus' | 'center' | 'top' | 'right' | 'left' | 'bottom';
export type ResponsiveHeroHeight = 'compact' | 'standard' | 'tall';

export interface DeviceDisplayConfig {
  textScale: ResponsiveTextScale;
  imageFit: 'cover' | 'contain';
  imagePosition: ResponsiveImagePosition;
  heroHeight: ResponsiveHeroHeight;
  showSections: {
    topBar: boolean;
    hero: boolean;
    trustStrip: boolean;
    categories: boolean;
    products: boolean;
    offers: boolean;
    videos: boolean;
    giftCardsLoyalty: boolean;
    clientsBrands: boolean;
    blogArticles?: boolean;
  };
}

export interface RecentOrdersPopupConfig {
  enabled: boolean;
  position: 'start' | 'end';
  maxVisible: 1 | 2 | 3;
  intervalSeconds: number;
}

export interface ProductVideosConfig {
  enabled: boolean;
  selectedTemplate: ProductVideosTemplateId;
  sectionKicker: LocalizedText;
  sectionTitle: LocalizedText;
  sectionSubtitle: LocalizedText;
  aspectRatio: VideoAspectRatio;
  displayProductOverlay: boolean;
  items: LookbookVideoItem[];
}

export interface ThemeColorPalette {
  primary: string;
  background: string;
  secondaryBackground: string;
  text: string;
  mutedText: string;
  headerBackground: string;
  headerText: string;
  promoAccent: string;
  /** Optional overrides — default to each store's global `primary` color. */
  skeletonColor?: string;
  scrollbarColor?: string;
}

export interface TypographyConfig {
  enDisplayFont: string;
  enBodyFont: string;
  arFont: string;
}

export interface StoreIdentity {
  tenantId: string;
  storeName: LocalizedText;
  tagline: LocalizedText;
  logoUrl: string | null;
  altWhiteLogoUrl: string | null;
  faviconUrl?: string | null;
  logoType: 'text' | 'image';
  logoHeightPx: number;
  email: string;
  phone: string;
  crNumber: string;
}

export interface TopBarConfig {
  enabled: boolean;
  selectedTemplate: TopBarTemplateId;
  stickyOnScroll: boolean;
  showCloseButton: boolean;
  hideOnMobile: boolean;
  darkMode: boolean;
  messages: { id: string; text: LocalizedText; link: string }[];
  countdownEnabled: boolean;
  countdownEndsAt: string;
  marqueeSpeedSeconds: number;
  pauseOnHover: boolean;
}

export interface HeaderConfig {
  selectedTemplate: HeaderTemplateId;
  sticky: boolean;
  mergeWithHero: boolean;
  darkHeroOverlay: boolean;
  useAltLogoOnHero: boolean;
  showSearch: boolean;
  showAccount: boolean;
  showCart: boolean;
  cartIconStyle: CartIconStyle;
  groupExtraCategories: boolean;
  categoriesBeforeMore: number;
  navItems: NavItem[];
}

export interface HeroSliderConfig {
  enabled: boolean;
  selectedTemplate: HeroTemplateId;
  transitionEffect: TransitionEffect;
  autoPlay: boolean;
  slideDurationSeconds: number;
  pauseOnHover: boolean;
  showArrows: boolean;
  showDots: boolean;
  showHotspots: boolean;
  preloadFirstSlide: boolean;
  desktopHeightPx?: number;
  mobileHeightPx?: number;
  transparentHeaderOverlay?: boolean;
  slides: HeroSlide[];
}

export type WhatsAppIconStyle = 'whatsapp' | 'phone' | 'chat' | 'link' | 'sparkles' | 'custom';

export interface WhatsAppConfig {
  enabled: boolean;
  phoneNumber: string;
  position: 'end' | 'start';
  linkMode?: 'whatsapp' | 'custom_url';
  customUrl?: string;
  iconStyle?: WhatsAppIconStyle;
  customIconUrl?: string | null;
  buttonLabel?: LocalizedText;
  prefillMessage: LocalizedText;
}

export type FaqTemplateId =
  | 'faq_editorial_concierge'
  | 'faq_luxury_cards'
  | 'faq_minimal_showcase';
export type FaqCategoryId = 'shipping' | 'payments' | 'sizing' | 'returns';

export interface FaqItemConfig {
  id: string;
  category: FaqCategoryId;
  question: LocalizedText;
  answer: LocalizedText;
  enabled: boolean;
}

export interface FaqConfig {
  enabled: boolean;
  selectedTemplate: FaqTemplateId;
  kicker: LocalizedText;
  heading: LocalizedText;
  subtitle: LocalizedText;
  items: FaqItemConfig[];
}

export type BlogTemplateId = 'blog_magazine_featured' | 'blog_editorial_grid';

export interface BlogArticleItem {
  id: string;
  category: LocalizedText;
  title: LocalizedText;
  excerpt: LocalizedText;
  content: LocalizedText;
  author: LocalizedText;
  publishedAt: string;
  readTimeMinutes: number;
  coverImage: string;
  linkedProductId?: string;
  enabled: boolean;
}

export interface BlogConfig {
  enabled: boolean;
  selectedTemplate: BlogTemplateId;
  kicker: LocalizedText;
  heading: LocalizedText;
  subtitle: LocalizedText;
  items: BlogArticleItem[];
}

export interface GeneralInteractionConfig {
  useArabicNumerals: boolean;
  enableDarkModeSwitch: boolean;
  forceDarkMode: boolean;
  enableAnimations: boolean;
  defaultSectionAnimation?: SectionMotionEffect;
  preventImageDownload: boolean;
  preventTextCopy: boolean;
  forceDarkFooter: boolean;
  showDesignSwitchersOnStorefront?: boolean;
  customCss: string;
}

export interface RolePolicy {
  platformLockBrandColors: boolean;
  autoSyncOnRoleChange: boolean;
  lastSyncedAt: string;
}

export interface TrustStripItem {
  id: string;
  icon: TrustStripIconKey;
  title: LocalizedText;
  desc: LocalizedText;
  meta: LocalizedText;
  image: string;
  enabled: boolean;
}

export interface TrustStripConfig {
  enabled: boolean;
  selectedTemplate: TrustStripTemplateId;
  showIndexNumbers: boolean;
  badgeNumber: string;
  heading: LocalizedText;
  subtitle: LocalizedText;
  accentColor: string;
  surfaceColor: string;
  showcaseImage?: string;
  showSecondaryDesignToo: boolean;
  secondaryTemplate: TrustStripTemplateId;
  secondaryBadgeNumber: string;
  secondaryHeading: LocalizedText;
  secondarySubtitle: LocalizedText;
  items: TrustStripItem[];
}

export interface GlobalComponentLocks {
  topBarLocked: boolean;
  headerLocked: boolean;
  footerLocked: boolean;
}

export interface FooterConfig {
  enabled: boolean;
  backgroundColor: string;
  textColor: string;
  showPaymentBadges: boolean;
  showPolicyLinks: boolean;
  copyrightText: LocalizedText;
  tagline: LocalizedText;
}

export type HomeSectionType =
  | 'hero'
  | 'trust_strip'
  | 'categories'
  | 'products'
  | 'offers'
  | 'videos'
  | 'gift_cards'
  | 'reviews'
  | 'faq'
  | 'blog_articles'
  | 'brands_clients'
  | 'boutique_map'
  | 'custom_editorial';

export interface PageSectionStyle {
  backgroundColor?: string;
  textColor?: string;
  /** Optional per-section accent (icons / links). */
  iconColor?: string;
  /** Optional per-section CTA button colors. */
  buttonBg?: string;
  buttonText?: string;
  /** Optional per-section font family override. */
  fontFamily?: string;
  /** Optional corner radius (CSS length, e.g. `12px` / `1rem`). */
  borderRadius?: string;
  /** Optional box-shadow CSS value (empty = none / inherit). */
  boxShadow?: string;
  /** Elementor-style shape divider on section top edge. */
  shapeDividerTop?: string;
  /** Elementor-style shape divider on section bottom edge. */
  shapeDividerBottom?: string;
  /** Shape divider fill (defaults to page/section background). */
  shapeDividerColor?: string;
  /** Shape divider height in px (default 56). */
  shapeDividerHeight?: number;
  paddingY: 'compact' | 'normal' | 'spacious';
  textAlign: 'start' | 'center' | 'end';
  motionEffect?: SectionMotionEffect;
}

/** Storefront customer AI concierge (Selia) — per store_id theme settings. */
export interface AiSupportChatConfig {
  enabled: boolean;
  name: LocalizedText;
  subtitle: LocalizedText;
  primaryColor: string;
  headerTextColor: string;
  position: 'end' | 'start';
}

export interface PageSectionInstance {
  id: string;
  type: HomeSectionType;
  label: LocalizedText;
  visible: boolean;
  visibleDesktop: boolean;
  visibleMobile: boolean;
  locked?: boolean;
  templateOverride?: string;
  style: PageSectionStyle;
  customContent?: {
    badge?: string;
    heading: LocalizedText;
    body: LocalizedText;
    ctaText: LocalizedText;
    ctaRoute?: StorePageRoute;
    customUrl?: string;
    image?: string;
  };
}

export interface DeletedSectionRecord {
  id: string;
  section: PageSectionInstance;
  originalIndex: number;
  deletedAt: string;
  deletedBy?: string;
}

export interface ReusableSectionTemplate {
  id: string;
  name: string;
  section: Omit<PageSectionInstance, 'id'>;
  savedAt: string;
}

/** Home Brands & Clients — 4 brand layouts · 4 client layouts · shapes · count filters. */
export type BrandsClientsShape = 'circle' | 'rounded' | 'soft' | 'square';
export type BrandsTemplateId =
  | 'brands_marquee'
  | 'brands_grid'
  | 'brands_spotlight'
  | 'brands_pills';
export type ClientsTemplateId =
  | 'clients_cards'
  | 'clients_carousel'
  | 'clients_quotes'
  | 'clients_avatars';

export interface BrandsClientsBrandItem {
  id: string;
  title: LocalizedText;
  subtitle?: LocalizedText;
  image: string;
  enabled: boolean;
}

export interface BrandsClientsClientItem {
  id: string;
  name: LocalizedText;
  city?: LocalizedText;
  quote: LocalizedText;
  image: string;
  productTitle?: LocalizedText;
  enabled: boolean;
}

export interface BrandsClientsConfig {
  enabled: boolean;
  brandsTemplate: BrandsTemplateId;
  clientsTemplate: ClientsTemplateId;
  brandShape: BrandsClientsShape;
  clientShape: BrandsClientsShape;
  /** How many brand logos to show (1–24). */
  maxBrands: number;
  /** How many client cards to show (1–24). */
  maxClients: number;
  /** Mobile: horizontal carousel for brands + clients. */
  mobileCarousel: boolean;
  brandsKicker: LocalizedText;
  brandsTitle: LocalizedText;
  clientsKicker: LocalizedText;
  clientsTitle: LocalizedText;
  showPaymentBadges: boolean;
  brands: BrandsClientsBrandItem[];
  clients: BrandsClientsClientItem[];
}

/** Optional per-store customer review cards (photo + quote). Empty → hide / Waiting for Data. */
export interface CustomerReviewItem {
  id: string;
  author: LocalizedText;
  city: LocalizedText;
  role: LocalizedText;
  productId: string;
  productTitle: LocalizedText;
  image: string;
  rating: number;
  fitRating: LocalizedText;
  fabricScore: string;
  dateLabel: LocalizedText;
  quote: LocalizedText;
  verifiedBadge: LocalizedText;
  enabled?: boolean;
}

export interface CustomerReviewsConfig {
  enabled: boolean;
  items: CustomerReviewItem[];
}

export interface ThemeConfig {
  schemaVersion: string;
  identity: StoreIdentity;
  colors: {
    light: ThemeColorPalette;
    dark: ThemeColorPalette;
  };
  typography: TypographyConfig;
  globalLocks: GlobalComponentLocks;
  topBar: TopBarConfig;
  header: HeaderConfig;
  footer: FooterConfig;
  hero: HeroSliderConfig;
  trustStrip: TrustStripConfig;
  featuredCategories: FeaturedCategoriesConfig;
  productShowcase: ProductShowcaseConfig;
  offerBanners: OfferBannersConfig;
  productVideos: ProductVideosConfig;
  faq: FaqConfig;
  blog: BlogConfig;
  brandsClients: BrandsClientsConfig;
  customerReviews?: CustomerReviewsConfig;
  shopPage?: ShopPageConfig;
  productDetail?: ProductDetailConfig;
  homeSections: PageSectionInstance[];
  deletedSectionsHistory?: DeletedSectionRecord[];
  reusableTemplates: ReusableSectionTemplate[];
  catalog: ProductItem[];
  whatsapp: WhatsAppConfig;
  aiSupportChat: AiSupportChatConfig;
  recentOrdersPopup: RecentOrdersPopupConfig;
  responsive: {
    desktop: DeviceDisplayConfig;
    mobile: DeviceDisplayConfig;
  };
  general: GeneralInteractionConfig;
  rolePolicy: RolePolicy;
}

export interface SlideAnalytics {
  impressions: number;
  ctaClicks: number;
  secondaryClicks: number;
}

export interface InteractionAnalytics {
  sessionStartedAt: string;
  slideStats: Record<string, SlideAnalytics>;
  navClicks: number;
  searchOpens: number;
  cartOpens: number;
  whatsappOpens: number;
  languageSwitches: number;
  themeToggles: number;
  categoryClicks: number;
  productQuickViews: number;
  addToCarts: number;
  wishlistSaves: number;
  videoPlays: number;
  notifyRequests: number;
  recentEvents: {
    id: string;
    type: string;
    label: string;
    timestamp: string;
  }[];
}

export interface WebVitalsSnapshot {
  domReadyMs: number | null;
  fcpMs: number | null;
  clsScore: number;
  transferKb: number | null;
}

export interface CartItem {
  id: string;
  title: LocalizedText;
  subtitle: LocalizedText;
  priceSar: number;
  qty: number;
  image: string;
  productId?: string;
  variation?: string;
  chosen?: Record<string, string>;
}

export interface InstallmentStep {
  number: number;
  dueDate: string;
  amountSar: number;
  status: 'paid' | 'scheduled';
}

export interface CustomerOrder {
  orderId: string;
  createdAt: string;
  customerName: string;
  phone: string;
  city: LocalizedText;
  address: string;
  items: CartItem[];
  subtotalSar: number;
  shippingSar: number;
  discountSar: number;
  totalSar: number;
  paymentMethod: PaymentMethodId;
  paymentStatus: 'paid' | 'installments_active' | 'pending_cod' | 'refunded';
  transactionRef: string;
  installments?: InstallmentStep[];
  shipmentStep: 0 | 1 | 2 | 3 | 4; // 0 Confirmed, 1 Atelier Packing, 2 Courier Dispatched, 3 Out for Delivery, 4 Delivered
  courierName: string;
  trackingCode: string;
  estimatedDelivery: LocalizedText;
  couponCode?: string;
  giftCardCode?: string;
  loyaltyPointsUsed?: number;
  loyaltyPointsEarned?: number;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  city: string;
  address?: string;
  avatarUrl?: string;
  role: string;
  loyaltyPoints: number;
  createdAt: string;
}

export interface RealGiftCard {
  code: string;
  initialBalanceSar: number;
  remainingBalanceSar: number;
  recipientName: string;
  recipientEmail: string;
  senderName?: string;
  message?: string;
  status: string;
  createdAt: string;
}

export interface LoyaltyLedgerEntry {
  id: string;
  deltaPoints: number;
  reason: LocalizedText;
  orderId: string | null;
  createdAt: string;
}

export interface LoyaltyWalletData {
  points: number;
  sarValue: number;
  earnRule: { sarPerPoint: number; pointsPerSar: number };
  ledger: LoyaltyLedgerEntry[];
}

export interface CommerceApiStatus {
  database: {
    engine: 'mysql' | 'sqlite';
    hostingerConnected: boolean;
    message: string;
  };
  payments: {
    cod: boolean;
    moyasar: boolean;
    stripe: boolean;
    tabby: boolean;
    tamara: boolean;
  };
  shipping: {
    directCourier: boolean;
    smsa: boolean;
    aramex: boolean;
  };
  activeCoupons: {
    code: string;
    discountType: 'percent' | 'fixed';
    discountValue: number;
    minSpendSar: number;
    expiresAt: string;
    label: LocalizedText;
  }[];
}
