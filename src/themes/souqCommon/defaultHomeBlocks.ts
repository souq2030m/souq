import {
  SOUQ_PLACEHOLDER_BANNER,
  SOUQ_PLACEHOLDER_BLOG,
  SOUQ_PLACEHOLDER_CATEGORY,
  SOUQ_PLACEHOLDER_HERO,
  SOUQ_PLACEHOLDER_HERO_ALT,
  SOUQ_PLACEHOLDER_MEDIA,
  SOUQ_PLACEHOLDER_PRODUCT,
  SOUQ_PLACEHOLDER_VIDEO,
} from './souqMediaPlaceholders';
import { ensureSouqTopBarTemplateFilled } from './topBarConfig';
import { ensureSouqNavbarTemplateFilled } from './navbarConfig';
import { ensureSouqHeroSliderTemplateFilled } from './heroSliderConfig';
import { ensureSouqFeaturedCategoriesTemplateFilled } from './featuredCategoriesConfig';
import {
  ensureSouqTopProductsTemplateFilled,
  ensureSouqUpcomingProductsTemplateFilled,
  ensureSouqAdvancedProductsTemplateFilled,
} from './souqProductSectionsConfig';

/**
 * Default Page Builder home for ALL theme-souq-common-* / new merchants.
 * Easiest style per Theme Settings section (docs/37 · ثيمات المتجر):
 * Flagship flora/coffee/car never use this pack.
 *
 * Images = local placeholders only. Product/category sections use live catalog
 * (6 items) — empty catalog stays empty (zero mock).
 */

export type SouqHomeBlock = {
  id: string;
  type: string;
  titleEn: string;
  titleAr: string;
  visible: boolean;
  templateStyle: string;
  settings: Record<string, unknown>;
};

/** Easiest templateStyle key per Theme Settings module (PDF refs). */
export const SOUQ_SECTION_EASY_STYLES = {
  announcement: 'ann-simple-marquee',
  brandLogos: 'marquee-brand-logos',
  header: 'header-souq-common',
  hero: 'hero-classic',
  features: 'classic_cards',
  categories: 'cats-circular',
  shopByCategory: 'cats-cards-simple',
  productTabs: 'prod-tabs-slider',
  productCards: 'featured-grid',
  productCarousel: 'featured-slider',
  curatedShowcase: 'curated-showcase-grid',
  detailedProducts: 'detailed-luxury-showcase',
  productVideos: 'video-grid-gallery',
  specialOffer: 'countdown-simple',
  promoBanners: 'promo-banners-pair',
  promoWide: 'promo-banner',
  statistics: 'classic_cards',
  testimonials: 'reviews-simple',
  magazine: 'mag-editorial-magazine',
  faq: 'faq-accordion-clean',
  newsletter: 'newsletter-simple',
  footer: 'footer-souq-common',
} as const;

/** Products shown in each product section on the default home. */
export const SOUQ_DEFAULT_SECTION_PRODUCT_LIMIT = 6;

/**
 * Phase 2 — Top Bar + Navbar only (kept for migration callers).
 */
export function buildSouqFoundationPhase2Blocks(
  storeNameEn = 'Souq Default Store',
  storeNameAr = 'متجر سوق الافتراضي',
): SouqHomeBlock[] {
  const nameEn = storeNameEn || 'Souq Default Store';
  const nameAr = storeNameAr || 'متجر سوق الافتراضي';
  return [
    {
      id: 'top_bar',
      type: 'top_bar',
      titleEn: `Top Bar 1 — Phase 1 (${nameEn})`,
      titleAr: `الشريط العلوي ١ — المرحلة ١ (${nameAr})`,
      visible: true,
      templateStyle: SOUQ_SECTION_EASY_STYLES.announcement,
      settings: {
        topBar: ensureSouqTopBarTemplateFilled(null),
      },
    },
    {
      id: 'header',
      type: 'header',
      titleEn: `Navbar 1 — Phase 2 (${nameEn})`,
      titleAr: `شريط التنقل ١ — المرحلة ٢ (${nameAr})`,
      visible: true,
      templateStyle: SOUQ_SECTION_EASY_STYLES.header,
      settings: {
        stickyHeader: true,
        navbar: ensureSouqNavbarTemplateFilled(null),
      },
    },
  ];
}

/**
 * Phase 3 — Top Bar + Navbar + Advanced Slider (Owner unlocked).
 * Default: all chrome + slider elements visible · placeholders only.
 */
export function buildSouqFoundationPhase3Blocks(
  storeNameEn = 'Souq Default Store',
  storeNameAr = 'متجر سوق الافتراضي',
): SouqHomeBlock[] {
  const nameEn = storeNameEn || 'Souq Default Store';
  const nameAr = storeNameAr || 'متجر سوق الافتراضي';
  return [
    ...buildSouqFoundationPhase2Blocks(nameEn, nameAr),
    {
      id: 'hero_slider',
      type: 'hero_slider',
      titleEn: `Slider 1 — Phase 3 (${nameEn})`,
      titleAr: `السلايدر ١ — المرحلة ٣ (${nameAr})`,
      visible: true,
      templateStyle: SOUQ_SECTION_EASY_STYLES.hero,
      settings: {
        heroSlider: ensureSouqHeroSliderTemplateFilled(null),
      },
    },
  ];
}

/**
 * Phase 5 — + Featured Categories (Owner Top-3: Hero · Circular · Lifestyle).
 */
export function buildSouqFoundationPhase5Blocks(
  storeNameEn = 'Souq Default Store',
  storeNameAr = 'متجر سوق الافتراضي',
): SouqHomeBlock[] {
  const nameEn = storeNameEn || 'Souq Default Store';
  const nameAr = storeNameAr || 'متجر سوق الافتراضي';
  return [
    ...buildSouqFoundationPhase3Blocks(nameEn, nameAr),
    {
      id: 'featured_categories',
      type: 'featured_categories',
      titleEn: `Categories 1 — Phase 5 (${nameEn})`,
      titleAr: `التصنيفات ١ — المرحلة ٥ (${nameAr})`,
      visible: true,
      templateStyle: SOUQ_SECTION_EASY_STYLES.categories,
      settings: {
        featuredCategories: ensureSouqFeaturedCategoriesTemplateFilled(null),
      },
    },
  ];
}

/**
 * Phase 4 / 6 — + Top · Upcoming · Advanced product sections (Owner Top-2 each).
 */
export function buildSouqFoundationPhase6Blocks(
  storeNameEn = 'Souq Default Store',
  storeNameAr = 'متجر سوق الافتراضي',
): SouqHomeBlock[] {
  const nameEn = storeNameEn || 'Souq Default Store';
  const nameAr = storeNameAr || 'متجر سوق الافتراضي';
  return [
    ...buildSouqFoundationPhase5Blocks(nameEn, nameAr),
    {
      id: 'top_products',
      type: 'top_products',
      titleEn: `Top Products — Phase 4 (${nameEn})`,
      titleAr: `أفضل المنتجات — المرحلة ٤ (${nameAr})`,
      visible: true,
      templateStyle: SOUQ_SECTION_EASY_STYLES.productCards,
      settings: {
        topProducts: ensureSouqTopProductsTemplateFilled(null),
      },
    },
    {
      id: 'upcoming_products',
      type: 'upcoming_products',
      titleEn: `Upcoming Products — Phase 4 (${nameEn})`,
      titleAr: `المنتجات القادمة — المرحلة ٤ (${nameAr})`,
      visible: true,
      templateStyle: SOUQ_SECTION_EASY_STYLES.productCarousel,
      settings: {
        upcomingProducts: ensureSouqUpcomingProductsTemplateFilled(null),
      },
    },
    {
      id: 'advanced_products',
      type: 'advanced_products',
      titleEn: `Advanced Product — Phase 4 (${nameEn})`,
      titleAr: `منتج متقدم — المرحلة ٤ (${nameAr})`,
      visible: true,
      templateStyle: SOUQ_SECTION_EASY_STYLES.detailedProducts,
      settings: {
        advancedProducts: ensureSouqAdvancedProductsTemplateFilled(null),
      },
    },
  ];
}

/** @deprecated Prefer Phase 6 — alias kept for older imports. */
export function buildSouqFoundationPhase1Blocks(
  storeNameEn = 'Souq Default Store',
  storeNameAr = 'متجر سوق الافتراضي',
): SouqHomeBlock[] {
  return buildSouqFoundationPhase6Blocks(storeNameEn, storeNameAr);
}

export function buildSouqDefaultHomeBlocks(
  storeNameEn: string,
  storeNameAr: string,
  accent = '#2d0a4e',
): SouqHomeBlock[] {
  const nameEn = storeNameEn || 'Souq Store';
  const nameAr = storeNameAr || 'متجر سوق';

  return [
    {
      id: 'header',
      type: 'header',
      titleEn: `Store Header (${nameEn})`,
      titleAr: `رأس المتجر والقائمة (${nameAr})`,
      visible: true,
      templateStyle: SOUQ_SECTION_EASY_STYLES.header,
      settings: {
        bgColor: '#ffffff',
        textColor: '#272a32',
        accentColor: accent,
        stickyHeader: true,
      },
    },
    {
      id: 'brand_logos',
      type: 'brand_logos',
      titleEn: 'Brand Offers & Marquee Banner',
      titleAr: 'شريط العروض والضمانات المتحرك',
      visible: true,
      templateStyle: SOUQ_SECTION_EASY_STYLES.brandLogos,
      settings: {
        speed: 'normal',
      },
    },
    {
      id: 'hero_slider',
      type: 'hero_slider',
      titleEn: 'Advanced Slider — Classic Hero',
      titleAr: 'الشريط المتقدم — كلاسيكي',
      visible: true,
      templateStyle: SOUQ_SECTION_EASY_STYLES.hero,
      settings: {
        autoPlay: true,
        transition: 'fade',
        transitionDuration: 5,
        slides: [
          {
            imageUrl: SOUQ_PLACEHOLDER_HERO,
            mobileImageUrl: SOUQ_PLACEHOLDER_MEDIA,
            titleEn: `Welcome to ${nameEn}`,
            titleAr: `مرحباً بكم في ${nameAr}`,
            subtitleEn: 'Quality products with fast delivery across Saudi Arabia',
            subtitleAr: 'منتجات موثوقة وتوصيل سريع لجميع مدن المملكة',
            ctaEn: 'Shop now',
            ctaAr: 'تسوق الآن',
            ctaHref: '/shop',
            type: 'image',
          },
          {
            imageUrl: SOUQ_PLACEHOLDER_HERO_ALT,
            mobileImageUrl: SOUQ_PLACEHOLDER_BANNER,
            titleEn: 'Shop with Confidence in KSA',
            titleAr: 'تسوق بثقة في المملكة',
            subtitleEn: 'Secure payments · Nationwide shipping',
            subtitleAr: 'دفع آمن · شحن لكل مناطق المملكة',
            ctaEn: 'Browse catalog',
            ctaAr: 'تصفح الكتالوج',
            ctaHref: '/shop',
            type: 'image',
          },
        ],
      },
    },
    {
      id: 'store_features_bar',
      type: 'store_features_bar',
      titleEn: 'Store Features',
      titleAr: 'مميزات المتجر',
      visible: true,
      templateStyle: SOUQ_SECTION_EASY_STYLES.features,
      settings: {
        selected_template: 'classic_cards',
        titleEn: 'Why shop with us?',
        titleAr: 'لماذا تتسوق معنا؟',
      },
    },
    {
      id: 'circle_categories',
      type: 'circle_categories',
      titleEn: 'Categories — Circular',
      titleAr: 'التصنيفات — دائرية',
      visible: true,
      templateStyle: SOUQ_SECTION_EASY_STYLES.categories,
      settings: {
        titleEn: 'Shop by category',
        titleAr: 'تسوق حسب التصنيف',
        placeholderImage: SOUQ_PLACEHOLDER_CATEGORY,
      },
    },
    {
      id: 'shop_by_category',
      type: 'shop_by_category',
      titleEn: 'Categories — Cards',
      titleAr: 'التصنيفات — بطاقات',
      visible: true,
      templateStyle: SOUQ_SECTION_EASY_STYLES.shopByCategory,
      settings: {
        titleEn: 'Browse collections',
        titleAr: 'تصفح التشكيلات',
        placeholderImage: SOUQ_PLACEHOLDER_CATEGORY,
      },
    },
    {
      id: 'product_tabs',
      type: 'product_tabs',
      titleEn: 'Latest Products — Slider',
      titleAr: 'أحدث المنتجات — منزلق',
      visible: true,
      templateStyle: SOUQ_SECTION_EASY_STYLES.productTabs,
      settings: {
        titleEn: 'New Arrivals',
        titleAr: 'وصل حديثاً',
        subtitleEn: 'Six latest products from your catalog',
        subtitleAr: 'ستة من أحدث منتجات كتالوجك',
        limit: SOUQ_DEFAULT_SECTION_PRODUCT_LIMIT,
        layout: 'slider',
        columns: 3,
        cardVariantMode: 'mixed',
        placeholderImage: SOUQ_PLACEHOLDER_PRODUCT,
      },
    },
    {
      id: 'featured_products',
      type: 'featured_products',
      titleEn: 'Featured Products — Grid',
      titleAr: 'منتجات مميزة — شبكة',
      visible: true,
      templateStyle: SOUQ_SECTION_EASY_STYLES.productCards,
      settings: {
        titleEn: 'Featured Products',
        titleAr: 'منتجات مميزة',
        subtitleEn: 'Six products in a clean grid',
        subtitleAr: 'ستة منتجات في شبكة واضحة',
        limit: SOUQ_DEFAULT_SECTION_PRODUCT_LIMIT,
        columns: 3,
        layout: 'grid',
        cardVariantMode: 'mixed',
        placeholderImage: SOUQ_PLACEHOLDER_PRODUCT,
      },
    },
    {
      id: 'featured_products_carousel',
      type: 'featured_products',
      titleEn: 'Animated Products — Carousel',
      titleAr: 'منتجات متحركة — كاروسيل',
      visible: true,
      templateStyle: SOUQ_SECTION_EASY_STYLES.productCarousel,
      settings: {
        titleEn: 'Trending Products',
        titleAr: 'المنتجات الرائجة',
        subtitleEn: 'Carousel of six catalog products',
        subtitleAr: 'عرض متحرك لستة منتجات من الكتالوج',
        limit: SOUQ_DEFAULT_SECTION_PRODUCT_LIMIT,
        columns: 3,
        layout: 'slider',
        cardVariantMode: 'mixed',
        autoPlay: true,
        placeholderImage: SOUQ_PLACEHOLDER_PRODUCT,
      },
    },
    {
      id: 'best_sellers',
      type: 'best_sellers',
      titleEn: 'Top Selling Products',
      titleAr: 'الأكثر مبيعاً',
      visible: true,
      templateStyle: 'prod-best-sellers-grid',
      settings: {
        titleEn: 'Top selling products',
        titleAr: 'الأكثر مبيعاً',
        subtitleEn: 'Most ordered items from your catalog',
        subtitleAr: 'المنتجات الأكثر طلباً من عملائك',
        limit: SOUQ_DEFAULT_SECTION_PRODUCT_LIMIT,
        columns: 3,
        layout: 'slider',
        cardVariantMode: 'mixed',
        placeholderImage: SOUQ_PLACEHOLDER_PRODUCT,
      },
    },
    {
      id: 'trending_this_week',
      type: 'trending_this_week',
      titleEn: 'Top Trending This Week',
      titleAr: 'الأكثر رواجاً هذا الأسبوع',
      visible: true,
      templateStyle: 'trending-week-slider',
      settings: {
        titleEn: 'Trending this week',
        titleAr: 'الأكثر رواجاً هذا الأسبوع',
        subtitleEn: 'Popular picks from your store',
        subtitleAr: 'اختيارات شائعة من متجرك',
        limit: SOUQ_DEFAULT_SECTION_PRODUCT_LIMIT,
        columns: 3,
        layout: 'slider',
        cardVariantMode: 'mixed',
        placeholderImage: SOUQ_PLACEHOLDER_PRODUCT,
      },
    },
    {
      id: 'detailed_products',
      type: 'detailed_products',
      titleEn: 'Detailed Products',
      titleAr: 'المنتجات التفصيلية',
      visible: true,
      templateStyle: SOUQ_SECTION_EASY_STYLES.detailedProducts,
      settings: {
        titleEn: 'Product details showcase',
        titleAr: 'عرض تفاصيل المنتجات',
        placeholderImage: SOUQ_PLACEHOLDER_PRODUCT,
      },
    },
    {
      id: 'curated_showcase',
      type: 'curated_showcase',
      titleEn: 'Curated Showcase',
      titleAr: 'تشكيلات مختارة بعناية',
      visible: true,
      templateStyle: SOUQ_SECTION_EASY_STYLES.curatedShowcase,
      settings: {
        titleEn: 'Curated Collections',
        titleAr: 'تشكيلات مختارة بعناية',
        placeholderImage: SOUQ_PLACEHOLDER_MEDIA,
      },
    },
    {
      id: 'product_videos',
      type: 'product_videos',
      titleEn: 'Product Videos',
      titleAr: 'فيديوهات المنتجات',
      visible: true,
      templateStyle: SOUQ_SECTION_EASY_STYLES.productVideos,
      settings: {
        titleEn: 'Products in Action',
        titleAr: 'المنتجات في الحركة',
        placeholderImage: SOUQ_PLACEHOLDER_VIDEO,
      },
    },
    {
      id: 'promo_countdown_banner',
      type: 'promo_countdown_banner',
      titleEn: 'Special Offer Countdown',
      titleAr: 'عرض خاص مع عداد تنازلي',
      visible: true,
      templateStyle: SOUQ_SECTION_EASY_STYLES.specialOffer,
      settings: {
        titleEn: 'Limited-time offer',
        titleAr: 'عرض لفترة محدودة',
        bgImage: SOUQ_PLACEHOLDER_BANNER,
      },
    },
    {
      id: 'promo_banners_pair',
      type: 'promo_banners_pair',
      titleEn: 'Promotional Banners Pair',
      titleAr: 'بانرات العروض الترويجية',
      visible: true,
      templateStyle: SOUQ_SECTION_EASY_STYLES.promoBanners,
      settings: {
        banner1Image: SOUQ_PLACEHOLDER_BANNER,
        banner2Image: SOUQ_PLACEHOLDER_MEDIA,
        banner1TitleEn: 'Season collection',
        banner1TitleAr: 'تشكيلة الموسم',
        banner2TitleEn: 'New arrivals',
        banner2TitleAr: 'وصل حديثاً',
      },
    },
    {
      id: 'promo_banner_wide',
      type: 'promo_banners_pair',
      titleEn: 'Full-width Promo Banner',
      titleAr: 'بانر ترويجي بعرض كامل',
      visible: true,
      templateStyle: SOUQ_SECTION_EASY_STYLES.promoWide,
      settings: {
        banner1Image: SOUQ_PLACEHOLDER_HERO,
        banner1TitleEn: 'Shop the collection',
        banner1TitleAr: 'تسوق التشكيلة',
        single: true,
      },
    },
    {
      id: 'metrics_section',
      type: 'metrics_section',
      titleEn: 'Store Statistics',
      titleAr: 'إحصائيات وضمانات المتجر',
      visible: true,
      templateStyle: SOUQ_SECTION_EASY_STYLES.statistics,
      settings: {
        selected_template: 'classic_cards',
        titleEn: 'Store at a glance',
        titleAr: 'نظرة على المتجر',
        useRealStoreCounts: true,
      },
    },
    {
      id: 'testimonials',
      type: 'testimonials',
      titleEn: 'Customer Reviews',
      titleAr: 'آراء وتقييمات العملاء',
      visible: true,
      templateStyle: SOUQ_SECTION_EASY_STYLES.testimonials,
      settings: {},
    },
    {
      id: 'magazine_section',
      type: 'magazine_section',
      titleEn: 'Store Blog',
      titleAr: 'مدونة المتجر',
      visible: true,
      templateStyle: SOUQ_SECTION_EASY_STYLES.magazine,
      settings: {
        placeholderImage: SOUQ_PLACEHOLDER_BLOG,
      },
    },
    {
      id: 'faq',
      type: 'faq',
      titleEn: 'Frequently Asked Questions',
      titleAr: 'الأسئلة الشائعة والأجوبة',
      visible: true,
      templateStyle: SOUQ_SECTION_EASY_STYLES.faq,
      settings: {},
    },
    {
      id: 'newsletter',
      type: 'newsletter',
      titleEn: 'Newsletter',
      titleAr: 'النشرة البريدية والعروض',
      visible: true,
      templateStyle: SOUQ_SECTION_EASY_STYLES.newsletter,
      settings: {
        titleEn: 'Get offers & new arrivals',
        titleAr: 'احصل على العروض والمنتجات الجديدة',
      },
    },
    {
      id: 'footer',
      type: 'footer',
      titleEn: `Store Footer (${nameEn})`,
      titleAr: `تذييل المتجر (${nameAr})`,
      visible: true,
      templateStyle: SOUQ_SECTION_EASY_STYLES.footer,
      settings: {},
    },
  ];
}

export const SOUQ_DEFAULT_HOME_BLOCK_COUNT = 23;
