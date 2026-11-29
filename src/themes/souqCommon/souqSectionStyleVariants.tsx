/**
 * Per-section layout variants (Page Builder · templateStyle).
 * Provision installs the **easiest** style; merchant swaps in builder.
 * Source: docs/37 + ثيمات المتجر.docx
 */
import React from 'react';

/** Mirrors SectionTemplate — kept local to avoid circular import with sectionTemplates.tsx */
export type SouqSectionTemplateCard = {
  key: string;
  nameEn: string;
  nameAr: string;
  badge: string;
  descEn: string;
  descAr: string;
  previewSvg: React.ReactNode;
  presetSettings?: Record<string, unknown>;
};

export type SouqSectionVariant = {
  key: string;
  labelEn: string;
  labelAr: string;
  easiest?: boolean;
  descEn?: string;
  descAr?: string;
};

/** Keys match Page Builder block.type */
export const SOUQ_SECTION_VARIANTS: Record<string, SouqSectionVariant[]> = {
  header: [
    {
      key: 'header-souq-common',
      labelEn: 'Souq retail header',
      labelAr: 'ترويسة سوق التجزئة',
      easiest: true,
      descEn: 'White sticky header with logo, nav, and bag cart',
      descAr: 'ترويسة بيضاء ثابتة مع الشعار والقائمة وسلة التسوق',
    },
    {
      key: 'header-transparent',
      labelEn: 'Transparent over hero',
      labelAr: 'شفافة فوق الواجهة',
      descEn: 'Transparent nav that sits over the hero slider',
      descAr: 'قائمة شفافة فوق شريط الواجهة الرئيسي',
    },
    {
      key: 'header-sidebar-desktop',
      labelEn: 'Sidebar on desktop',
      labelAr: 'قائمة جانبية على سطح المكتب',
      descEn: 'Desktop sidebar menu with useful links',
      descAr: 'قائمة جانبية لسطح المكتب مع روابط مفيدة',
    },
  ],
  brand_logos: [
    {
      key: 'marquee-brand-logos',
      labelEn: 'Marquee strip',
      labelAr: 'شريط متحرك',
      easiest: true,
      descEn: 'Scrolling offers and trust badges',
      descAr: 'شريط متحرك للعروض والضمانات',
    },
    {
      key: 'brand-static-row',
      labelEn: 'Static row',
      labelAr: 'صف ثابت',
      descEn: 'Fixed row of brand / trust icons',
      descAr: 'صف ثابت لأيقونات العلامات والضمانات',
    },
  ],
  featured_categories: [
    {
      key: 'cats-hero-grid',
      labelEn: '01 Hero Categories',
      labelAr: '٠١ تصنيفات البطل',
      easiest: true,
      descEn: 'Large hero + 3 stacked side cards',
      descAr: 'بطاقة كبيرة مع ٣ بطاقات جانبية',
    },
    {
      key: 'cats-circular-icons',
      labelEn: '02 Circular Icons',
      labelAr: '٠٢ أيقونات دائرية',
      descEn: 'Round images with icon + label',
      descAr: 'صور دائرية مع أيقونة واسم',
    },
    {
      key: 'cats-lifestyle-strips',
      labelEn: '03 Lifestyle Strips',
      labelAr: '٠٣ شرائط نمط الحياة',
      descEn: 'Full-height vertical category panels',
      descAr: 'لوحات عمودية لكل تصنيف',
    },
  ],
  /** Phase 3 Owner Top-2 only — Classic Full + Split Content (+ alias). */
  hero_slider: [
    {
      key: 'hero-classic',
      labelEn: '01 Classic Full',
      labelAr: '٠١ كلاسيكي كامل',
      easiest: true,
      descEn: 'Full-bleed image with overlay title, text and CTA',
      descAr: 'صورة بعرض كامل مع عنوان ونص وزر فوقها',
    },
    {
      key: 'hero-split-content',
      labelEn: '02 Split Content',
      labelAr: '٠٢ محتوى منقسم',
      descEn: 'Image + content side by side',
      descAr: 'صورة ومحتوى جنباً إلى جنب',
    },
    {
      key: 'hero-souq-common',
      labelEn: 'Classic Hero (alias)',
      labelAr: 'كلاسيكي (مرادف)',
      descEn: 'Same as Classic Full — kept for existing stores',
      descAr: 'نفس التصميم الكلاسيكي للمتاجر الحالية',
    },
  ],
  store_features_bar: [
    {
      key: 'classic_cards',
      labelEn: '01 Classic Cards',
      labelAr: '01 بطاقات كلاسيكية',
      easiest: true,
      descEn: 'Icon + title cards in a row',
      descAr: 'بطاقات بأيقونة وعنوان في صف واحد',
    },
    {
      key: 'icons-inline',
      labelEn: '02 Minimal Inline',
      labelAr: '02 أيقونات متجاورة',
      descEn: 'Compact icon strip',
      descAr: 'شريط أيقونات مضغوط',
    },
    {
      key: 'features-floating',
      labelEn: '03 Floating Icons',
      labelAr: '03 أيقونات عائمة',
      descEn: 'Soft circular icons with labels',
      descAr: 'أيقونات دائرية ناعمة مع عناوين',
    },
    {
      key: 'features-glass',
      labelEn: '04 Glass Style',
      labelAr: '04 زجاجي',
      descEn: 'Glassmorphism feature cards',
      descAr: 'بطاقات مميزات بتأثير زجاجي',
    },
    {
      key: 'features-timeline',
      labelEn: '05 Timeline Style',
      labelAr: '05 خط زمني',
      descEn: 'Features on a timeline',
      descAr: 'المميزات على خط زمني',
    },
    {
      key: 'bordered-strip',
      labelEn: '06 Bordered strip',
      labelAr: '06 شريط بحدود',
      descEn: 'Outlined feature strip',
      descAr: 'شريط مميزات بحدود واضحة',
    },
    {
      key: 'features-soft-pastel',
      labelEn: '07 Soft Pastel',
      labelAr: '07 باستيل ناعم',
      descEn: 'Pastel icon cards',
      descAr: 'بطاقات أيقونات بألوان باستيل',
    },
    {
      key: 'features-horizontal-bar',
      labelEn: '08 Horizontal Bar',
      labelAr: '08 شريط أفقي',
      descEn: 'One-row trust bar',
      descAr: 'شريط ثقة في صف واحد',
    },
    {
      key: 'features-dark-teal',
      labelEn: '09 Dark Teal Stats Bar',
      labelAr: '09 شريط إحصائيات داكن',
      descEn: 'Dark teal stats strip',
      descAr: 'شريط إحصائيات بالأخضر الداكن',
    },
    {
      key: 'features-asymmetric',
      labelEn: '10 Asymmetric Mosaic',
      labelAr: '10 فسيفساء غير متماثلة',
      descEn: 'Mixed-size feature mosaic',
      descAr: 'فسيفساء مميزات بأحجام مختلفة',
    },
  ],
  circle_categories: [
    {
      key: 'cats-circular',
      labelEn: '05 Circular Category',
      labelAr: '05 تصنيفات دائرية',
      easiest: true,
      descEn: 'Circular thumbnails with labels',
      descAr: 'صور دائرية مع أسماء التصنيفات',
    },
    {
      key: 'cats-souq-common',
      labelEn: 'Circular (alias)',
      labelAr: 'دائري (مرادف)',
      descEn: 'Same as circular — kept for existing stores',
      descAr: 'نفس التصميم الدائري للمتاجر الحالية',
    },
    {
      key: 'cats-full-banner',
      labelEn: '01 Full Banner',
      labelAr: '01 بانر كامل',
      descEn: 'Wide category banner with CTA',
      descAr: 'بانر تصنيف عريض مع زر',
    },
    {
      key: 'cats-split',
      labelEn: '02 Split Fashion',
      labelAr: '02 تقسيم',
      descEn: 'Image and category list side by side',
      descAr: 'صورة وقائمة تصنيفات جنباً إلى جنب',
    },
    {
      key: 'cats-collection-grid',
      labelEn: '03 Collection Grid',
      labelAr: '03 شبكة تشكيلات',
      descEn: 'Icon grid of collections',
      descAr: 'شبكة أيقونات للتشكيلات',
    },
    {
      key: 'cats-overlay',
      labelEn: '04 Category Overlay',
      labelAr: '04 طبقة فوق الصورة',
      descEn: 'Photo cards with name overlay',
      descAr: 'بطاقات صور مع اسم فوقها',
    },
    {
      key: 'cats-highlight',
      labelEn: '06 Highlight Category',
      labelAr: '06 تصنيف مميز',
      descEn: 'One featured category with side list',
      descAr: 'تصنيف مميز مع قائمة جانبية',
    },
    {
      key: 'cats-carousel',
      labelEn: '07 Carousel Banner',
      labelAr: '07 بانر متحرك',
      descEn: 'Swipeable category banners',
      descAr: 'بانرات تصنيفات قابلة للتمرير',
    },
    {
      key: 'cats-cards-simple',
      labelEn: '08 Modern Card',
      labelAr: '08 بطاقة عصرية',
      descEn: 'Rectangular category cards',
      descAr: 'بطاقات تصنيفات مستطيلة',
    },
    {
      key: 'cats-minimal-icon',
      labelEn: '09 Minimal Icon',
      labelAr: '09 أيقونة بسيطة',
      descEn: 'Icon row with labels',
      descAr: 'صف أيقونات مع أسماء',
    },
  ],
  shop_by_category: [
    {
      key: 'cats-cards-simple',
      labelEn: 'Modern cards',
      labelAr: 'بطاقات عصرية',
      easiest: true,
      descEn: 'Rectangular collection cards',
      descAr: 'بطاقات تشكيلات مستطيلة',
    },
    {
      key: 'cats-overlay',
      labelEn: 'Overlay photos',
      labelAr: 'صور بطبقة',
      descEn: 'Photo cards with name overlay',
      descAr: 'بطاقات صور مع اسم فوقها',
    },
    {
      key: 'cats-carousel',
      labelEn: 'Carousel',
      labelAr: 'عرض متحرك',
      descEn: 'Swipeable collection cards',
      descAr: 'بطاقات قابلة للتمرير',
    },
  ],
  product_tabs: [
    {
      key: 'prod-tabs-slider',
      labelEn: 'Tabs + slider',
      labelAr: 'تبويبات ومنزلق',
      easiest: true,
      descEn: 'Category tabs with product slider',
      descAr: 'تبويبات مع منزلق منتجات',
    },
    {
      key: 'prod-tabs-grid',
      labelEn: 'Tabs + grid',
      labelAr: 'تبويبات وشبكة',
      descEn: 'Tabs with product grid',
      descAr: 'تبويبات مع شبكة منتجات',
    },
  ],
  featured_products: [
    {
      key: 'featured-grid',
      labelEn: 'Featured grid',
      labelAr: 'شبكة مميزة',
      easiest: true,
      descEn: '4-column product grid',
      descAr: 'شبكة منتجات من 4 أعمدة',
    },
    {
      key: 'featured-slider',
      labelEn: 'Slider',
      labelAr: 'منزلق',
      descEn: 'Horizontal product slider',
      descAr: 'منزلق منتجات أفقي',
    },
    {
      key: 'featured-masonry',
      labelEn: 'Masonry',
      labelAr: 'متعدد الارتفاعات',
      descEn: 'Mixed-height product cards',
      descAr: 'بطاقات منتجات بارتفاعات مختلفة',
    },
  ],
  curated_showcase: [
    {
      key: 'curated-showcase-grid',
      labelEn: 'Curated grid',
      labelAr: 'شبكة مختارة',
      easiest: true,
      descEn: 'Hand-picked collection grid',
      descAr: 'شبكة تشكيلات مختارة',
    },
    {
      key: 'curated-showcase-split',
      labelEn: 'Split showcase',
      labelAr: 'عرض منقسم',
      descEn: 'Large feature + side items',
      descAr: 'عنصر كبير مع عناصر جانبية',
    },
  ],
  product_videos: [
    {
      key: 'video-grid-gallery',
      labelEn: '03 Video Grid Gallery',
      labelAr: '03 شبكة فيديو',
      easiest: true,
      descEn: 'Multiple videos with name, price and actions',
      descAr: 'عدة فيديوهات مع الاسم والسعر والأزرار',
    },
    {
      key: 'social-video-reels',
      labelEn: 'Vertical reels',
      labelAr: 'مقاطع رأسية',
      descEn: 'Vertical lifestyle reels row',
      descAr: 'صف مقاطع رأسية للمنتجات',
    },
    {
      key: 'video-full-details',
      labelEn: '01 Video with Full Details',
      labelAr: '01 فيديو مع التفاصيل',
      descEn: 'Large video plus product details',
      descAr: 'فيديو كبير مع تفاصيل المنتج',
    },
    {
      key: 'video-carousel-options',
      labelEn: '02 Product Carousel with Options',
      labelAr: '02 كاروسيل مع خيارات',
      descEn: 'Carousel video with variants',
      descAr: 'فيديو متحرك مع خيارات المنتج',
    },
    {
      key: 'video-detailed-product',
      labelEn: '04 Detailed Video Product',
      labelAr: '04 فيديو تفصيلي',
      descEn: 'Promotional title, price and options',
      descAr: 'عنوان ترويجي وسعر وخيارات',
    },
    {
      key: 'video-cinema',
      labelEn: 'Cinema row',
      labelAr: 'صف سينمائي',
      descEn: 'Wide video cards',
      descAr: 'بطاقات فيديو عريضة',
    },
  ],
  detailed_products: [
    {
      key: 'detailed-luxury-showcase',
      labelEn: '01 Luxury Showcase',
      labelAr: '01 عرض فاخر',
      easiest: true,
      descEn: 'Gallery thumbnails beside product details',
      descAr: 'صور مصغرة بجانب تفاصيل المنتج',
    },
    {
      key: 'detailed-fashion-editorial',
      labelEn: '02 Fashion Editorial',
      labelAr: '02 افتتاحية أزياء',
      descEn: 'Editorial layout with collection label',
      descAr: 'تخطيط افتتاحي مع تسمية التشكيلة',
    },
    {
      key: 'detailed-interactive',
      labelEn: '03 Interactive Detail',
      labelAr: '03 تفاصيل تفاعلية',
      descEn: 'Hotspots on fabric and details',
      descAr: 'نقاط تفاعل على القماش والتفاصيل',
    },
    {
      key: 'detailed-size-chart',
      labelEn: '04 Size Chart',
      labelAr: '04 جدول المقاسات',
      descEn: 'Product with size chart panel',
      descAr: 'منتج مع لوحة جدول المقاسات',
    },
    {
      key: 'detailed-video-gallery',
      labelEn: '05 Video & Gallery',
      labelAr: '05 فيديو ومعرض',
      descEn: 'Video plus image gallery',
      descAr: 'فيديو مع معرض صور',
    },
    {
      key: 'detailed-premium-tabs',
      labelEn: '06 Premium Tabs',
      labelAr: '06 تبويبات فاخرة',
      descEn: 'Details in premium tabs',
      descAr: 'تفاصيل داخل تبويبات فاخرة',
    },
    {
      key: 'detailed-fabric',
      labelEn: '07 Fabric & Craftsmanship',
      labelAr: '07 القماش والحرفة',
      descEn: 'Close-up fabric story',
      descAr: 'قصة القماش عن قرب',
    },
    {
      key: 'detailed-complete',
      labelEn: '08 Complete Experience',
      labelAr: '08 تجربة كاملة',
      descEn: 'Full gallery, options and CTA',
      descAr: 'معرض كامل وخيارات وزر شراء',
    },
  ],
  promo_countdown_banner: [
    {
      key: 'countdown-simple',
      labelEn: 'Simple countdown',
      labelAr: 'عداد بسيط',
      easiest: true,
      descEn: 'Offer title with countdown timer',
      descAr: 'عنوان العرض مع عداد تنازلي',
    },
    {
      key: 'countdown-full-banner',
      labelEn: 'Full banner countdown',
      labelAr: 'بانر كامل مع عداد',
      descEn: 'Wide promo with timer overlay',
      descAr: 'بانر عريض مع عداد فوقه',
    },
  ],
  promo_banners_pair: [
    {
      key: 'promo-banners-pair',
      labelEn: 'Twin banners',
      labelAr: 'بانران توأم',
      easiest: true,
      descEn: 'Two side-by-side promo banners',
      descAr: 'بانران ترويجيان جنباً إلى جنب',
    },
    {
      key: 'promo-banner',
      labelEn: 'Single promo',
      labelAr: 'بانر واحد',
      descEn: 'One full-width promo banner',
      descAr: 'بانر ترويجي بعرض كامل',
    },
  ],
  metrics_section: [
    {
      key: 'classic_cards',
      labelEn: 'Classic stats cards',
      labelAr: 'بطاقات إحصائيات',
      easiest: true,
      descEn: 'Real store counts in cards',
      descAr: 'إحصائيات حقيقية في بطاقات',
    },
    {
      key: 'stats-inline',
      labelEn: 'Inline stats',
      labelAr: 'إحصائيات متجاورة',
      descEn: 'Compact numbers in one row',
      descAr: 'أرقام مضغوطة في صف واحد',
    },
  ],
  testimonials: [
    {
      key: 'reviews-simple',
      labelEn: 'Simple reviews',
      labelAr: 'تقييمات بسيطة',
      easiest: true,
      descEn: 'Basic customer review cards',
      descAr: 'بطاقات تقييمات بسيطة',
    },
    {
      key: 'reviews-carousel',
      labelEn: 'Carousel',
      labelAr: 'عرض متحرك',
      descEn: 'Swipeable reviews',
      descAr: 'تقييمات قابلة للتمرير',
    },
    {
      key: 'reviews-cards',
      labelEn: 'Large cards',
      labelAr: 'بطاقات كبيرة',
      descEn: 'Emphasis cards with quote',
      descAr: 'بطاقات اقتباس كبيرة',
    },
  ],
  magazine_section: [
    {
      key: 'mag-editorial-magazine',
      labelEn: '01 Editorial Magazine',
      labelAr: '01 مجلة افتتاحية',
      easiest: true,
      descEn: 'Magazine-style blog grid',
      descAr: 'شبكة مدونة بأسلوب مجلة',
    },
    {
      key: 'mag-editorial-4col',
      labelEn: 'Editorial 4-col (alias)',
      labelAr: '4 أعمدة (مرادف)',
      descEn: 'Same as editorial magazine',
      descAr: 'نفس تصميم المجلة الافتتاحية',
    },
    {
      key: 'mag-accordion',
      labelEn: '02 Accordion Blog',
      labelAr: '02 مدونة أكورديون',
      descEn: 'Expandable article list',
      descAr: 'قائمة مقالات قابلة للفتح',
    },
    {
      key: 'mag-horizontal',
      labelEn: '03 Horizontal Stories',
      labelAr: '03 قصص أفقية',
      descEn: 'Horizontal story cards',
      descAr: 'بطاقات قصص أفقية',
    },
    {
      key: 'mag-fullwidth-hero',
      labelEn: '04 Fullwidth Hero Blog',
      labelAr: '04 مدونة بواجهة كاملة',
      descEn: 'Large hero article plus cards',
      descAr: 'مقال واجهة كبير مع بطاقات',
    },
    {
      key: 'mag-flipbook',
      labelEn: '05 Flipbook Magazine',
      labelAr: '05 مجلة ورقية',
      descEn: 'Page-flip magazine look',
      descAr: 'مظهر مجلة قابلة للتقليب',
    },
    {
      key: 'mag-coverflow',
      labelEn: '06 Coverflow Carousel',
      labelAr: '06 كاروسيل أغلفة',
      descEn: 'Coverflow of featured posts',
      descAr: 'عرض أغلفة للمقالات المميزة',
    },
    {
      key: 'mag-timeline',
      labelEn: '07 Vertical Timeline',
      labelAr: '07 خط زمني عمودي',
      descEn: 'Articles on a vertical timeline',
      descAr: 'مقالات على خط زمني عمودي',
    },
    {
      key: 'mag-columns',
      labelEn: '08 Magazine Columns',
      labelAr: '08 أعمدة مجلة',
      descEn: 'Multi-column magazine layout',
      descAr: 'تخطيط مجلة متعددة الأعمدة',
    },
    {
      key: 'mag-category-explorer',
      labelEn: '09 Category Explorer',
      labelAr: '09 مستكشف التصنيفات',
      descEn: 'Browse articles by category chips',
      descAr: 'تصفح المقالات عبر شرائح التصنيف',
    },
    {
      key: 'mag-immersive',
      labelEn: '10 Immersive Story',
      labelAr: '10 قصة غامرة',
      descEn: 'Full-bleed immersive article',
      descAr: 'مقال غامر بعرض كامل',
    },
    {
      key: 'mag-featured-list',
      labelEn: 'Featured list',
      labelAr: 'قائمة مميزة',
      descEn: 'One featured + list',
      descAr: 'مقال مميز مع قائمة',
    },
  ],
  faq: [
    {
      key: 'faq-accordion-clean',
      labelEn: 'Clean accordion',
      labelAr: 'أكورديون نظيف',
      easiest: true,
      descEn: 'Expandable FAQ list',
      descAr: 'أسئلة شائعة قابلة للفتح',
    },
    {
      key: 'faq-two-col',
      labelEn: 'Two columns',
      labelAr: 'عمودان',
      descEn: 'FAQ split into two columns',
      descAr: 'أسئلة على عمودين',
    },
  ],
  newsletter: [
    {
      key: 'newsletter-simple',
      labelEn: 'Simple form',
      labelAr: 'نموذج بسيط',
      easiest: true,
      descEn: 'Email capture with CTA',
      descAr: 'حقل بريد مع زر اشتراك',
    },
    {
      key: 'newsletter-split',
      labelEn: 'Split image',
      labelAr: 'صورة منقسمة',
      descEn: 'Form beside media placeholder',
      descAr: 'نموذج بجانب صورة تجريبية',
    },
  ],
  footer: [
    {
      key: 'footer-souq-common',
      labelEn: 'Souq footer',
      labelAr: 'تذييل سوق',
      easiest: true,
      descEn: 'Logo, links, contact, social',
      descAr: 'شعار وروابط وتواصل ووسائل التواصل',
    },
    {
      key: 'footer-minimal',
      labelEn: 'Minimal',
      labelAr: 'مختصر',
      descEn: 'Compact legal + copyright row',
      descAr: 'صف مختصر للحقوق والروابط',
    },
    {
      key: 'footer-mega',
      labelEn: 'Mega links',
      labelAr: 'روابط موسعة',
      descEn: 'Multi-column link footer',
      descAr: 'تذييل متعدد الأعمدة',
    },
  ],
  // Aliases used by some builder widgets
  hero: [],
  navbar: [],
  promotions: [
    {
      key: 'promo-banner',
      labelEn: 'Promo banner',
      labelAr: 'بانر ترويجي',
      easiest: true,
    },
    {
      key: 'promo-banners-pair',
      labelEn: 'Twin banners',
      labelAr: 'بانران',
    },
  ],
};

// Fill aliases
SOUQ_SECTION_VARIANTS.hero = SOUQ_SECTION_VARIANTS.hero_slider;
SOUQ_SECTION_VARIANTS.navbar = SOUQ_SECTION_VARIANTS.header;

function previewForKey(key: string): React.ReactNode {
  const teal = '#0f766e';
  if (key.startsWith('header')) {
    return (
      <div
        className="w-full h-12 rounded-lg border p-2 flex items-center justify-between"
        style={{ borderColor: '#e2e8f0', background: key.includes('transparent') ? '#f1f5f9' : '#fff' }}
      >
        <div className="h-2.5 w-14 rounded-xs" style={{ background: teal }} />
        <div className="flex gap-1">
          <div className="h-1.5 w-6 rounded-xs bg-slate-200" />
          <div className="h-1.5 w-6 rounded-xs bg-slate-200" />
        </div>
        <div className="w-4 h-4 rounded-full border" style={{ borderColor: teal }} />
      </div>
    );
  }
  if (key.startsWith('hero')) {
    return (
      <div
        className="w-full h-14 rounded-lg border flex items-center px-3 gap-3"
        style={{
          borderColor: '#e2e8f0',
          background: 'linear-gradient(90deg,#f0fdfa,#e2e8f0)',
        }}
      >
        <div className="space-y-1 flex-1">
          <div className="h-2 w-20 rounded-xs" style={{ background: teal }} />
          <div className="h-1.5 w-28 rounded-xs bg-slate-300" />
          <div className="h-3 w-12 rounded-xs mt-1" style={{ background: teal, opacity: 0.85 }} />
        </div>
        <div className="w-12 h-10 rounded-md border border-dashed border-slate-300 bg-white/70" />
      </div>
    );
  }
  if (key.includes('cats') || key.includes('circle')) {
    return (
      <div className="w-full h-12 rounded-lg border border-slate-200 bg-white flex items-center justify-center gap-2 px-2">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="w-7 h-7 rounded-full border border-dashed"
            style={{ borderColor: teal, background: '#f0fdfa' }}
          />
        ))}
      </div>
    );
  }
  if (key.includes('featured') || key.includes('prod-tabs') || key.includes('curated')) {
    return (
      <div className="w-full h-12 rounded-lg border border-slate-200 bg-white grid grid-cols-4 gap-1 p-1.5">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="rounded-md bg-slate-100 border border-slate-200" />
        ))}
      </div>
    );
  }
  if (key.includes('footer')) {
    return (
      <div className="w-full h-12 rounded-lg border border-slate-200 p-2" style={{ background: '#f3f4f6' }}>
        <div className="h-2 w-10 rounded-xs mb-2" style={{ background: teal }} />
        <div className="flex gap-2">
          <div className="h-1.5 w-8 bg-slate-300 rounded-xs" />
          <div className="h-1.5 w-8 bg-slate-300 rounded-xs" />
          <div className="h-1.5 w-8 bg-slate-300 rounded-xs" />
        </div>
      </div>
    );
  }
  return (
    <div
      className="w-full h-12 rounded-lg border border-dashed flex items-center justify-center text-[10px] font-bold"
      style={{ borderColor: teal, color: teal, background: '#f0fdfa' }}
    >
      {key}
    </div>
  );
}

export function getSouqVariantsForBlockType(blockType: string): SouqSectionVariant[] {
  const t = (blockType || '').trim();
  const list = SOUQ_SECTION_VARIANTS[t];
  if (list && list.length) return list;
  // soft alias: brand_logos etc.
  return [];
}

/** Convert Souq variants → Page Builder template cards (Holst teal, no flora branding). */
export function getSouqSectionTemplates(blockType: string, _isAr: boolean): SouqSectionTemplateCard[] {
  return getSouqVariantsForBlockType(blockType).map((v) => ({
    key: v.key,
    nameEn: v.labelEn,
    nameAr: v.labelAr,
    badge: v.easiest ? (_isAr ? 'الأسهل' : 'Easiest') : (_isAr ? 'تصميم' : 'Style'),
    descEn: v.descEn || v.labelEn,
    descAr: v.descAr || v.labelAr,
    previewSvg: previewForKey(v.key),
    presetSettings: v.easiest
      ? undefined
      : {
          // keep merchant text; only mark style family for CSS hooks
          souqStyleFamily: v.key,
        },
  }));
}
