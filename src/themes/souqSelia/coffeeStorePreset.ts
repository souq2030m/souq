import type { ThemeConfig } from './types/theme';
import { DEFAULT_THEME_CONFIG } from './data/defaultTheme';

/**
 * HiBrew KSA Coffee Store (`store-coffee`) — complete coffee content & fast WebP/AI media preset.
 * Only fills sections that still have generic/placeholder SVG images; any custom merchant edit
 * saved in Studio or Dashboard always takes priority.
 */
export const COFFEE_AI_PRODUCT_IMAGES: Record<string, string> = {
  'hb-almari-fluted-oak': '/images/ksa_almari_fluted_oak.png',
  'hb-almari-makkah-corner': '/images/ksa_almari_makkah_corner.png',
  'hb-almari-najdi-heritage': '/images/ksa_almari_najdi_heritage.png',
  'hb-almari-white-marble': '/images/ksa_almari_black_gold.png',
  'hb-almari-dual-door-villa': '/images/ksa_almari_dual_door_villa.png',
  'hb-mach-h7a-pro': '/images/hibrew_h7a_flagship_machine.png',
  'hb-mach-h10a-barista': '/images/hibrew_espresso_cutout.png',
  'hb-mach-h4a-portable': '/images/hibrew_h4a_portable_cutout.png',
  'hb-grinder-g5-conical': '/images/hibrew_grinder_g5_cutout.png',
  'hb-grinder-g7-silver': '/images/hibrew_grinder_g7_cutout.png',
  'hb-v60-pour-over-set': '/images/hibrew_v60_cutout.png',
  'hb-drip-thermal-brewer': '/images/flagship_coffee_machine_5th.png',
  'hb-barista-tamper-kit': '/images/hibrew_barista_kit_cutout.png',
  'hb-scale-precision-pro': '/images/hibrew_scale_cutout.png',
  'hb-cups-artisan-ceramic': '/images/hibrew_ceramic_cup_cutout.png',
};

export const COFFEE_AI_CATEGORY_IMAGES: Record<string, string> = {
  'cat-hb-cabinets': '/images/hero_coffee_corner_cabinet_1791217199146.webp',
  cabinets: '/images/hero_coffee_corner_cabinet_1791217199146.webp',
  'cat-hb-espresso': '/images/hero_hibrew_espresso_1791217182679.webp',
  'espresso-machines': '/images/hero_hibrew_espresso_1791217182679.webp',
  'cat-hb-grinders': '/images/coffee_grinder_mill_banner_1791218928342.webp',
  'coffee-grinders': '/images/coffee_grinder_mill_banner_1791218928342.webp',
  'cat-hb-pourover': '/images/saudi_national_day_coffee_hero_1791364192381.webp',
  'pour-over-brewers': '/images/saudi_national_day_coffee_hero_1791364192381.webp',
  'cat-hb-barista': '/images/coffee_barista_accessories_set_1791219198302.webp',
  'barista-tools': '/images/coffee_barista_accessories_set_1791219198302.webp',
  'cat-hb-cups': '/images/product_ceramic_cups_set_1791217230149.webp',
  'cups-gift-sets': '/images/product_ceramic_cups_set_1791217230149.webp',
};

export function isCoffeePlaceholderImage(url: unknown): boolean {
  const s = String(url || '').trim();
  return !s || /souq-placeholder/i.test(s) || /\/images\/souq-selia\//i.test(s);
}

export function isMerchantUploadedMedia(url: unknown): boolean {
  const s = String(url || '').trim();
  return /\/images\/uploads\//i.test(s) || /^data:image\//i.test(s);
}

function isPlaceholderImage(url: unknown): boolean {
  const s = String(url || '').trim();
  return !s || /souq-placeholder/i.test(s) || /\/images\/souq-selia\//i.test(s);
}

export function hasCustomHeroImages(hero?: ThemeConfig['hero'] | null): boolean {
  const slides = hero?.slides;
  if (!Array.isArray(slides) || slides.length === 0) return false;
  return slides.some((s) => {
    const img = String(s?.desktopImage || s?.mobileImage || '').trim();
    return Boolean(img) && !isPlaceholderImage(img);
  });
}

export function buildCoffeeFullBleedHero(base?: ThemeConfig['hero']): ThemeConfig['hero'] {
  const src = base || DEFAULT_THEME_CONFIG.hero;
  return {
    ...src,
    enabled: true,
    selectedTemplate: 'hero_transparent_editorial',
    transitionEffect: 'cube_3d',
    autoPlay: true,
    slideDurationSeconds: 6,
    pauseOnHover: true,
    showArrows: true,
    showDots: true,
    preloadFirstSlide: true,
    desktopHeightPx: 680,
    mobileHeightPx: 540,
    transparentHeaderOverlay: true,
    slides: [
      {
        id: 'slide_coffee_full_01',
        kicker: { en: 'HiBrew KSA · Flagship Barista', ar: 'هاي برو السعودية · إسبريسو احترافي' },
        title: { en: 'Artisan Espresso Machines & Coffee Stations', ar: 'مكائن الإسبريسو الاحترافية وأركان القهوة' },
        subtitle: {
          en: 'Precision Italian-style extraction, walnut-accented craftsmanship, and luxury coffee corners delivered across Saudi Arabia.',
          ar: 'استخلاص دقيق بمعايير احترافية، وتصميم فاخر مع دواليب وأركان القهوة وتوصيل سريع لجميع مناطق المملكة.',
        },
        priceHook: { en: 'Fast KSA Delivery · Official Warranty', ar: 'توصيل سريع بالمملكة · ضمان رسمي' },
        ctaText: { en: 'Shop Collection', ar: 'تسوق المجموعة' },
        secondaryCtaText: { en: 'Browse Categories', ar: 'تصفح الأقسام' },
        ctaHref: '#products',
        secondaryCtaHref: '#categories',
        buttonStyle: 'filled',
        backgroundMode: 'image',
        backgroundColor: '#F6F3EE',
        overlayColor: 'transparent',
        overlayOpacity: 0,
        textColor: '#1B100A',
        accentColor: '#7A4424',
        primaryButtonBg: '#23140D',
        primaryButtonText: '#FFFDF9',
        desktopImage: '/images/coffee_banner_white_gray_1.webp',
        mobileImage: '/images/coffee_banner_white_gray_1.webp',
        desktopImageFit: 'cover',
        mobileImageFit: 'cover',
        desktopImagePosition: 'center',
        mobileImagePosition: 'center',
        locationLabel: { en: 'Espresso Craft', ar: 'فن الإسبريسو' },
        imageAlt: { en: 'Artisan espresso machine with latte art cup', ar: 'ماكينة إسبريسو احترافية مع كوب لاتيه' },
        enabled: true,
        showOnDesktop: true,
        showOnMobile: true,
      },
      {
        id: 'slide_coffee_full_02',
        kicker: { en: 'Precision Pour-Over & Grinders', ar: 'الترشيح والمطاحن الاحترافية' },
        title: { en: 'Burr Grinders & Temperature-Control Kettles', ar: 'مطاحن القهوة المختصة وغلايات الترشيح' },
        subtitle: {
          en: 'Unlock every roast note with calibrated precision grinders and gooseneck kettles built for specialty coffee lovers.',
          ar: 'استخرج أدق نكهات القهوة المختصة مع مطاحن دقيقة وغلايات تحكم بدرجة الحرارة لعشاق التقطير.',
        },
        priceHook: { en: 'Specialty Barista Gear · KSA', ar: 'معدات باريستا مختصة · السعودية' },
        ctaText: { en: 'Explore Grinders', ar: 'استكشف المطاحن' },
        secondaryCtaText: { en: 'Shop All', ar: 'تسوق الكل' },
        ctaHref: '#products',
        secondaryCtaHref: '/shop',
        buttonStyle: 'filled',
        backgroundMode: 'image',
        backgroundColor: '#F6F3EE',
        overlayColor: 'transparent',
        overlayOpacity: 0,
        textColor: '#1B100A',
        accentColor: '#7A4424',
        primaryButtonBg: '#23140D',
        primaryButtonText: '#FFFDF9',
        desktopImage: '/images/coffee_banner_white_gray_2.webp',
        mobileImage: '/images/coffee_banner_white_gray_2.webp',
        desktopImageFit: 'cover',
        mobileImageFit: 'cover',
        desktopImagePosition: 'center',
        mobileImagePosition: 'center',
        locationLabel: { en: 'Specialty Brewing', ar: 'القهوة المختصة' },
        imageAlt: { en: 'Specialty coffee grinder and gooseneck kettle', ar: 'مطحنة قهوة مختصة وغلاية ترشيح' },
        enabled: true,
        showOnDesktop: true,
        showOnMobile: true,
      },
      {
        id: 'slide_coffee_full_03',
        kicker: { en: 'Luxury Home & Majlis Corners', ar: 'أركان القهوة الفاخرة للمنزل والمجلس' },
        title: { en: 'Complete Barista Setup & Luxury Cabinets', ar: 'تجهيز ركن القهوة الكامل والدواليب الفاخرة' },
        subtitle: {
          en: 'Pair statement espresso machines with custom Saudi walnut, oak, and marble coffee cabinets designed for modern villas.',
          ar: 'اجمع بين مكائن القهوة الفاخرة ودواليب القهوة المصممة من البلوط والرخام لتناسب المجالس والفلل العصرية.',
        },
        priceHook: { en: 'Custom Coffee Corners · Riyadh & Makkah', ar: 'أركان قهوة فاخرة · الرياض ومكة' },
        ctaText: { en: 'Shop Coffee Corners', ar: 'تسوق أركان القهوة' },
        secondaryCtaText: { en: 'View Categories', ar: 'عرض الأقسام' },
        ctaHref: '#products',
        secondaryCtaHref: '#categories',
        buttonStyle: 'filled',
        backgroundMode: 'image',
        backgroundColor: '#F6F3EE',
        overlayColor: 'transparent',
        overlayOpacity: 0,
        textColor: '#1B100A',
        accentColor: '#7A4424',
        primaryButtonBg: '#23140D',
        primaryButtonText: '#FFFDF9',
        desktopImage: '/images/coffee_banner_white_gray_3.webp',
        mobileImage: '/images/coffee_banner_white_gray_3.webp',
        desktopImageFit: 'cover',
        mobileImageFit: 'cover',
        desktopImagePosition: 'center',
        mobileImagePosition: 'center',
        locationLabel: { en: 'Coffee Corners', ar: 'أركان القهوة' },
        imageAlt: { en: 'Cream espresso machine with ceramic cups and milk pitcher', ar: 'ماكينة إسبريسو كريمية مع أكواب خزفية وبتشر حليب' },
        enabled: true,
        showOnDesktop: true,
        showOnMobile: true,
      },
    ],
  };
}

export function buildCoffeeTrustStrip(base?: ThemeConfig['trustStrip']): ThemeConfig['trustStrip'] {
  const src = base || DEFAULT_THEME_CONFIG.trustStrip;
  return {
    ...src,
    enabled: true,
    heading: {
      en: 'Brew with Confidence',
      ar: 'ثقة وجودة في كل كوب قهوة',
    },
    subtitle: {
      en: 'Official KSA warranty, fast protected delivery for coffee cabinets & machines, and dedicated barista care.',
      ar: 'ضمان رسمي بالمملكة، توصيل سريع وآمن لدواليب ومكائن القهوة، وخدمة عملاء متخصصة للباريستا.',
    },
    showcaseImage: '/images/coffee_corner_luxury_station_1791219182840.webp',
    items: [
      {
        id: 'trust_shipping',
        icon: 'truck',
        title: { en: 'Fast KSA Delivery', ar: 'شحن سريع بالمملكة' },
        desc: {
          en: 'White-glove delivery for coffee cabinets and espresso machines across Riyadh, Jeddah & Makkah',
          ar: 'توصيل آمن وسريع لدواليب ومكائن القهوة في الرياض وجدة ومكة وجميع المدن',
        },
        meta: { en: 'Express Delivery', ar: 'توصيل سريع' },
        image: '/images/coffee_corner_luxury_station_1791219182840.webp',
        enabled: true,
      },
      {
        id: 'trust_payment',
        icon: 'shield',
        title: { en: 'Secure Payment', ar: 'دفع إلكتروني آمن' },
        desc: {
          en: 'Mada, Apple Pay, Tabby & Tamara installments with encrypted checkout',
          ar: 'مدى، Apple Pay، وتقسيط مريح مع دفع مشفّر وآمن بالكامل',
        },
        meta: { en: 'Encrypted Checkout', ar: 'دفع آمن' },
        image: '/images/coffee_hero_flagship_machine_1791218907782.webp',
        enabled: true,
      },
      {
        id: 'trust_returns',
        icon: 'box',
        title: { en: '2-Year Official Warranty', ar: 'ضمان رسمي سنتين' },
        desc: {
          en: 'Guaranteed authenticity, easy returns, and genuine HiBrew spare parts support',
          ar: 'منتجات أصلية مضمونة مع استبدال ميسّر ودعم قطع الغيار الأصلية',
        },
        meta: { en: 'Official Warranty', ar: 'ضمان معتمد' },
        image: '/images/hibrew_barista_pro_details_showcase_1791364980884.webp',
        enabled: true,
      },
      {
        id: 'trust_support',
        icon: 'headset',
        title: { en: 'Barista Support', ar: 'دعم خبراء القهوة' },
        desc: {
          en: 'Arabic & English coffee specialists to help you size your cabinet and dial in espresso',
          ar: 'فريق متخصص بالعربية والإنجليزية لمساعدتك في اختيار ركن القهوة وضبط الاستخلاص',
        },
        meta: { en: 'Direct Assistance', ar: 'استشارة فورية' },
        image: '/images/barista_tamping_shot_1791363346824.webp',
        enabled: true,
      },
      {
        id: 'trust_offers',
        icon: 'gift',
        title: { en: 'Coffee Corner Bundles', ar: 'عروض أركان القهوة' },
        desc: {
          en: 'Exclusive savings on espresso machine + luxury almari cabinet bundles',
          ar: 'خصومات حصرية على باقات مكائن الإسبريسو مع دواليب القهوة الفاخرة',
        },
        meta: { en: 'Seasonal Deals', ar: 'باقات حصرية' },
        image: '/images/coffee_barista_accessories_set_1791219198302.webp',
        enabled: true,
      },
    ],
  };
}

export function buildCoffeeOfferBanners(base?: ThemeConfig['offerBanners']): ThemeConfig['offerBanners'] {
  const src = base || DEFAULT_THEME_CONFIG.offerBanners;
  return {
    ...src,
    enabled: true,
    items: [
      {
        id: 'offer_banner_1',
        badge: { en: 'SIGNATURE CORNERS', ar: 'أركان فاخرة' },
        kicker: { en: 'LUXURY COFFEE CABINETS', ar: 'دواليب القهوة الفاخرة' },
        title: {
          en: 'SAUDI VILLA COFFEE STATIONS',
          ar: 'أركان القهوة للفلل والمجالس',
        },
        subtitle: {
          en: 'Fluted oak, Najdi walnut, and Calacatta marble coffee cabinets crafted for modern Saudi hospitality.',
          ar: 'دواليب قهوة من البلوط المحزّز والجوز النجدي والرخام المصممة للضيافة السعودية العصرية.',
        },
        ctaText: { en: 'SHOP CABINETS', ar: 'تسوق الدواليب' },
        targetCategorySlug: 'cabinets',
        promoCode: 'BREW10',
        image: '/images/coffee_corner_luxury_station_1791219182840.webp',
        enabled: true,
      },
      {
        id: 'offer_banner_2',
        badge: { en: 'BARISTA GRADE', ar: 'أداء احترافي' },
        kicker: { en: 'ESPRESSO & GRINDERS', ar: 'الإسبريسو والمطاحن' },
        title: {
          en: 'PRECISION BREWING GEAR',
          ar: 'معدات تحضير القهوة المختصة',
        },
        subtitle: {
          en: 'Calibrated burr grinders, dual-boiler espresso machines, and accessories for café-quality cups at home.',
          ar: 'مطاحن دقيقة ومكائن إسبريسو وإكسسوارات باريستا لتحضير قهوة بجودة المقاهي في منزلك.',
        },
        ctaText: { en: 'EXPLORE GEAR', ar: 'استكشف المعدات' },
        targetCategorySlug: 'coffee-grinders',
        promoCode: 'GRIND15',
        image: '/images/coffee_grinder_mill_banner_1791218928342.webp',
        enabled: true,
      },
      {
        id: 'offer_banner_3',
        badge: { en: 'BUNDLE & SAVE', ar: 'باقات التوفير' },
        kicker: { en: 'COMPLETE SETUP', ar: 'تجهيز متكامل' },
        title: {
          en: 'MAJLIS COFFEE BAR SETS',
          ar: 'باقات ركن القهوة المتكامل',
        },
        subtitle: {
          en: 'Combine a luxury coffee almari with flagship barista tools and enjoy exclusive bundle pricing.',
          ar: 'اجمع بين دولاب القهوة الفاخر وأدوات الباريستا المختصة بأسعار باقات حصرية.',
        },
        ctaText: { en: 'VIEW BUNDLES', ar: 'عرض الباقات' },
        targetCategorySlug: 'espresso-machines',
        image: '/images/ramadan_coffee_corner_hero_1791364235712.webp',
        enabled: true,
      },
      {
        id: 'offer_banner_4',
        badge: { en: 'FLAGSHIP ESPRESSO', ar: 'مكائن احترافية' },
        kicker: { en: '20-BAR PID EXTRACTION', ar: 'استخلاص دقيق 20 بار' },
        title: {
          en: 'FLAGSHIP ESPRESSO SERIES',
          ar: 'سلسلة مكائن الإسبريسو الاحترافية',
        },
        subtitle: {
          en: 'Dual-boiler stainless machines and portable 3-in-1 brewers backed by our 2-year official KSA warranty.',
          ar: 'مكائن إسبريسو بغلاية مزدوجة ومكائن متنقلة بضمان رسمي لمدة سنتين داخل المملكة.',
        },
        ctaText: { en: 'SHOP MACHINES', ar: 'تسوق المكائن' },
        targetCategorySlug: 'espresso-machines',
        image: '/images/coffee_hero_flagship_machine_1791218907782.webp',
        enabled: true,
      },
      {
        id: 'offer_banner_5',
        badge: { en: 'ARTISAN TOOLS', ar: 'أدوات الباريستا' },
        kicker: { en: 'POUR-OVER & ACCESSORIES', ar: 'الترشيح والإكسسوارات' },
        title: {
          en: 'SPECIALTY BARISTA ESSENTIALS',
          ar: 'مستلزمات الباريستا وأطقم التقطير',
        },
        subtitle: {
          en: 'Calibrated 58mm tampers, digital espresso scales, V60 kits, and handcrafted stoneware cups.',
          ar: 'مكابس معايرة 58 مم وموازين رقمية وأطقم تقطير V60 وأكواب سيراميك فاخرة.',
        },
        ctaText: { en: 'SHOP TOOLS', ar: 'تسوق الأدوات' },
        targetCategorySlug: 'barista-tools',
        image: '/images/coffee_barista_accessories_set_1791219198302.webp',
        enabled: true,
      },
    ],
  };
}

export function buildCoffeeCustomerReviews(): NonNullable<ThemeConfig['customerReviews']> {
  return {
    enabled: true,
    items: [
      {
        id: 'rev_coffee_1',
        author: { en: 'Faisal Al-Otaibi', ar: 'فيصل العتيبي' },
        city: { en: 'Riyadh', ar: 'الرياض' },
        role: { en: 'Home Barista · Verified Buyer', ar: 'باريستا منزلي · مشتري موثق' },
        productId: 'hb-almari-fluted-oak',
        productTitle: {
          en: 'Riyadh Fluted Oak Coffee Almari',
          ar: 'دولاب قهوة بلوط محزّز للرياض',
        },
        image: '/images/ksa_almari_fluted_oak.jpg',
        rating: 5,
        fitRating: { en: 'Luxury Craftsmanship', ar: 'حرفية فاخرة' },
        fabricScore: '5.0 / 5.0',
        dateLabel: { en: 'Verified Purchase', ar: 'شراء موثق' },
        quote: {
          en: 'The fluted oak coffee cabinet transformed our majlis corner. Heavy sintered stone top, hidden power strip, and fast white-glove delivery to Riyadh.',
          ar: 'دولاب القهوة البلوط غيّر شكل ركن المجلس بالكامل. سطح حجري فخم وتوصيل كهرباء مخفي وتوصيل سريع وآمن للرياض.',
        },
        verifiedBadge: { en: 'Verified Riyadh Order', ar: 'طلب موثق · الرياض' },
        enabled: true,
      },
      {
        id: 'rev_coffee_2',
        author: { en: 'Noura Al-Qahtani', ar: 'نورة القحطاني' },
        city: { en: 'Jeddah', ar: 'جدة' },
        role: { en: 'Specialty Coffee Lover', ar: 'عاشقة القهوة المختصة' },
        productId: 'hb-mach-h7a-pro',
        productTitle: {
          en: 'HiBrew H7A Dual-Boiler Espresso Machine',
          ar: 'ماكينة إسبريسو هاي برو H7A غلاية مزدوجة',
        },
        image: '/images/hibrew_h7a_flagship_machine.webp',
        rating: 5,
        fitRating: { en: 'Café-Grade Crema', ar: 'كريما بجودة المقاهي' },
        fabricScore: '5.0 / 5.0',
        dateLabel: { en: 'Verified Purchase', ar: 'شراء موثق' },
        quote: {
          en: 'Rich golden crema from the first shot and silky steam power for flat whites. Official 2-year warranty and responsive Arabic support gave me total peace of mind.',
          ar: 'كريما ذهبية غنية من أول استخلاص وتبخير حليب مخملي ممتاز. الضمان الرسمي والدعم الفني السريع تجربة رائعة جداً.',
        },
        verifiedBadge: { en: 'Verified Jeddah Order', ar: 'طلب موثق · جدة' },
        enabled: true,
      },
      {
        id: 'rev_coffee_3',
        author: { en: 'Khalid Al-Harbi', ar: 'خالد الحربي' },
        city: { en: 'Makkah', ar: 'مكة المكرمة' },
        role: { en: 'Verified Customer', ar: 'عميل موثق' },
        productId: 'hb-grinder-g5-conical',
        productTitle: {
          en: 'HiBrew G5 Precision Conical Burr Grinder',
          ar: 'مطحنة قهوة مختصة هاي برو G5 بتروس مخروطية',
        },
        image: '/images/hibrew_grinder_isolated.webp',
        rating: 5,
        fitRating: { en: 'Ultra-Consistent Grind', ar: 'طحنة متناسقة بدقة' },
        fabricScore: '5.0 / 5.0',
        dateLabel: { en: 'Verified Purchase', ar: 'شراء موثق' },
        quote: {
          en: 'Zero retention, quiet motor, and the walnut base matches our coffee station beautifully. Easily dials in both espresso and V60 pour-over.',
          ar: 'بدون بقايا بن وبصوت هادئ وقاعدة الجوز متناسقة مع ركن القهوة. تضبط طحنة الإسبريسو والترشيح V60 بكل سهولة.',
        },
        verifiedBadge: { en: 'Verified Makkah Order', ar: 'طلب موثق · مكة' },
        enabled: true,
      },
      {
        id: 'rev_coffee_4',
        author: { en: 'Sara Al-Dosari', ar: 'سارة الدوسري' },
        city: { en: 'Al-Khobar', ar: 'الخبر' },
        role: { en: 'Interior Designer', ar: 'مصممة ديكور داخلي' },
        productId: 'hb-v60-pour-over-set',
        productTitle: {
          en: 'Artisan V60 Pour-Over & Gooseneck Kettle Set',
          ar: 'طقم تقطير القهوة V60 مع غلاية الترشيح',
        },
        image: '/images/hibrew_v60_isolated.webp',
        rating: 5,
        fitRating: { en: 'Gift-Ready Packaging', ar: 'تغليف فاخر للهدايا' },
        fabricScore: '5.0 / 5.0',
        dateLabel: { en: 'Verified Purchase', ar: 'شراء موثق' },
        quote: {
          en: 'Ordered the V60 pour-over kit and ceramic espresso cups for my studio lounge. Stunning matte black kettle balance and super neat delivery.',
          ar: 'طلبت طقم تقطير V60 وأكواب السيراميك لمكتبي. الغلاية السوداء متوازنة جداً والتغليف والتوصيل في قمة الأناقة.',
        },
        verifiedBadge: { en: 'Verified Eastern Order', ar: 'طلب موثق · الشرقية' },
        enabled: true,
      },
    ],
  };
}

export function buildCoffeeProductVideos(base?: ThemeConfig['productVideos']): ThemeConfig['productVideos'] {
  const src = base || DEFAULT_THEME_CONFIG.productVideos;
  return {
    ...src,
    enabled: true,
    sectionKicker: { en: 'Barista Stories · Video', ar: 'عالم الباريستا · فيديو' },
    sectionTitle: { en: 'Coffee Craft in Motion', ar: 'تفاصيل تحضير القهوة عن قرب' },
    sectionSubtitle: {
      en: 'Explore golden crema extraction, velvety milk steaming, and Saudi coffee cabinet craftsmanship.',
      ar: 'شاهد لحظات استخلاص الإسبريسو وتبخير الحليب وتفاصيل صناعة دواليب القهوة الفاخرة.',
    },
    items: [
      {
        id: 'vid_coffee_1',
        productId: 'hb-almari-fluted-oak',
        categoryLabel: { en: 'Espresso Craft', ar: 'فن الإسبريسو' },
        title: { en: 'Golden Crema Extraction', ar: 'استخلاص الكريما الذهبية' },
        subtitle: {
          en: '9-bar pressure precision for rich specialty espresso shots',
          ar: 'ضغط استخلاص دقيق 9 بار لإسبريسو غني بالكريما',
        },
        promoTag: { en: 'Barista 01', ar: 'باريستا 01' },
        duration: '0:28',
        likesCount: '',
        posterImage: '/images/barista_crema_macro_1791363328316.webp',
        enabled: true,
      },
      {
        id: 'vid_coffee_2',
        productId: 'hb-almari-makkah-corner',
        categoryLabel: { en: 'Latte Art', ar: 'فن اللاتيه' },
        title: { en: 'Silky Microfoam & Pouring', ar: 'تبخير الحليب المخملي' },
        subtitle: {
          en: 'Dry steam power for café-grade cappuccinos & flat whites',
          ar: 'قوة تبخير مثالية للكابتشينو والفلات وايت في المنزل',
        },
        promoTag: { en: 'Barista 02', ar: 'باريستا 02' },
        duration: '0:34',
        likesCount: '',
        posterImage: '/images/barista_milk_steaming_1791363367164.webp',
        enabled: true,
      },
      {
        id: 'vid_coffee_3',
        productId: 'hb-almari-dual-door-villa',
        categoryLabel: { en: 'Coffee Corners', ar: 'أركان القهوة' },
        title: { en: 'Luxury Saudi Almari Craft', ar: 'حرفية دواليب القهوة الفاخرة' },
        subtitle: {
          en: 'Fluted oak, walnut & marble stations built for modern homes',
          ar: 'البلوط المحزّز والرخام بتصميم يليق بالمجالس والفلل العصرية',
        },
        promoTag: { en: 'Craft 03', ar: 'تصميم 03' },
        duration: '0:42',
        likesCount: '',
        posterImage: '/images/coffee_machine_story_craft_1791221163767.webp',
        enabled: true,
      },
      {
        id: 'vid_coffee_4',
        productId: 'hb-mach-h7a-pro',
        categoryLabel: { en: 'Flagship Machines', ar: 'المكائن الاحترافية' },
        title: { en: 'HiBrew H7A Dual-Boiler Demo', ar: 'استعراض ماكينة هاي برو H7A' },
        subtitle: {
          en: 'PID temperature stability and precision 58mm walnut portafilter',
          ar: 'ثبات حراري PID مع بورتافلتر احترافي 58 مم بمقبض خشب الجوز',
        },
        promoTag: { en: 'Barista 04', ar: 'باريستا 04' },
        duration: '0:36',
        likesCount: '',
        posterImage: '/images/barista_tamping_shot_1791363346824.webp',
        enabled: true,
      },
    ],
  };
}

export function buildCoffeeBlog(base?: ThemeConfig['blog']): ThemeConfig['blog'] {
  const src = base || DEFAULT_THEME_CONFIG.blog;
  return {
    ...src,
    enabled: true,
    kicker: { en: 'HiBrew Coffee Journal', ar: 'مجلة هاي برو للقهوة' },
    heading: { en: 'Coffee Guides & Corner Inspiration', ar: 'أدلة القهوة وإلهام أركان الضيافة' },
    subtitle: {
      en: 'Expert barista tips, espresso dial-in guides, and Saudi home coffee corner design ideas.',
      ar: 'نصائح خبراء الباريستا، أدلة ضبط الإسبريسو، وأفكار تصميم أركان القهوة المنزلية.',
    },
    items: [
      {
        id: 'blog_coffee_1',
        category: { en: 'Corner Design', ar: 'تصميم الركن' },
        title: {
          en: 'How to Design a Luxury Saudi Home Coffee Corner',
          ar: 'كيف تصمم ركن قهوة منزلي فاخر في السعودية',
        },
        excerpt: {
          en: 'From choosing fluted oak or walnut cabinets to lighting, marble countertops, and espresso machine placement.',
          ar: 'من اختيار دولاب البلوط المحزّز أو الجوز وحتى الإضاءة وسطح الرخام وتوزيع ماكينة الإسبريسو.',
        },
        content: {
          en: 'A memorable home coffee corner combines smart storage, a heat-resistant marble or travertine countertop, dedicated power access, and warm accent lighting. Pair a fluted oak or Najdi walnut cabinet with a precision espresso machine and burr grinder for effortless daily hosting.',
          ar: 'يجمع ركن القهوة المنزلي المثالي بين التخزين الذكي وسطح الرخام المقاوم للحرارة والإضاءة الدافئة. اختر دولاباً من البلوط المحزّز أو الجوز النجدي مع ماكينة إسبريسو ومطحنة مختصة لتجربة ضيافة يومية راقية.',
        },
        author: { en: 'HiBrew KSA Barista Team', ar: 'فريق باريستا هاي برو السعودية' },
        publishedAt: '2026',
        readTimeMinutes: 3,
        coverImage: '/images/coffee_people_luxury_lounge_1791221150246.webp',
        linkedProductId: 'hb-almari-fluted-oak',
        enabled: true,
      },
      {
        id: 'blog_coffee_2',
        category: { en: 'Barista Guide', ar: 'دليل الباريستا' },
        title: {
          en: 'Dialing In Perfect Espresso: Grind, Dose & Crema',
          ar: 'أسرار استخلاص الإسبريسو المثالي: الطحنة والجرعة والكريما',
        },
        excerpt: {
          en: 'Master the 1:2 brew ratio, 25–30 second extraction window, and freshly roasted specialty beans.',
          ar: 'أتقن نسبة الاستخلاص 1:2 وزمن 25–30 ثانية مع محاصيل القهوة المختصة الطازجة.',
        },
        content: {
          en: 'Start with 18g of freshly ground specialty coffee, distribute evenly, tamp level, and aim for 36g of rich espresso in 27 seconds at 93°C. Adjust your burr grinder finer if the shot runs too fast, or slightly coarser if it tastes bitter.',
          ar: 'ابدأ بـ 18 جرام من القهوة المختصة المطحونة طازجاً، وزّعها بالتساوي مع كبس مستقيم، واستهدف 36 جرام من الإسبريسو خلال 27 ثانية بدرجة حرارة 93 مئوية للحصول على توازن مثالي وكريما ذهبية.',
        },
        author: { en: 'HiBrew KSA Barista Team', ar: 'فريق باريستا هاي برو السعودية' },
        publishedAt: '2026',
        readTimeMinutes: 3,
        coverImage: '/images/coffee_making_crema_flow_1791221127339.webp',
        linkedProductId: 'hb-mach-h7a-pro',
        enabled: true,
      },
      {
        id: 'blog_coffee_3',
        category: { en: 'Grinder Mastery', ar: 'إتقان الطحن' },
        title: {
          en: 'Conical vs. Flat Burr Grinders: Which Suits Your Routine?',
          ar: 'المطاحن المخروطية مقابل المسطحة: أيهما يناسب قهوتك؟',
        },
        excerpt: {
          en: 'Understand flavor clarity, body, and retention when pairing a grinder with your espresso station.',
          ar: 'تعرّف على الفارق في وضوح النكهة والقوام عند اختيار المطحنة المناسبة لركن القهوة.',
        },
        content: {
          en: 'Conical burrs deliver syrupy body and forgiving dialing for milk drinks, while flat burrs highlight crisp acidity and floral clarity in light-roast specialty espresso and pour-over brews.',
          ar: 'تمنح التروس المخروطية قواماً غنياً ومثالياً لمشروبات الحليب، بينما تبرز التروس المسطحة وضوح الإيحاءات الفاكهية في القهوة المختصة والترشيح.',
        },
        author: { en: 'HiBrew KSA Barista Team', ar: 'فريق باريستا هاي برو السعودية' },
        publishedAt: '2026',
        readTimeMinutes: 4,
        coverImage: '/images/coffee_grinder_mill_banner_1791218928342.webp',
        linkedProductId: 'hb-grinder-g5-conical',
        enabled: true,
      },
      {
        id: 'blog_coffee_4',
        category: { en: 'Pour-Over Craft', ar: 'فن الترشيح' },
        title: {
          en: 'V60 Pour-Over Ritual: Water Temp, Bloom & Pour Speed',
          ar: 'طقوس تحضير V60: حرارة الماء والترطيب وسرعة الصب',
        },
        excerpt: {
          en: 'Unlock sweet aromatic filter coffee at home with a gooseneck kettle and 0.1g digital scale.',
          ar: 'استمتع بكوب قهوة مقطرة متوازن في المنزل باستخدام غلاية الترشيح والميزان الرقمي.',
        },
        content: {
          en: 'Use 15g of medium-fine specialty beans with 250ml of 92°C water. Bloom with 40ml for 35 seconds, then pour in slow concentric circles to finish extraction around 2:45.',
          ar: 'استخدم 15 جرام من البن المختص بطحنة متوسطة مع 250 مل ماء بدرجة 92 مئوية. ابدأ بالترطيب بـ 40 مل لمدة 35 ثانية ثم أكمل الصب الدائري الهادئ.',
        },
        author: { en: 'HiBrew KSA Barista Team', ar: 'فريق باريستا هاي برو السعودية' },
        publishedAt: '2026',
        readTimeMinutes: 3,
        coverImage: '/images/saudi_cafe_machine_1791363309148.webp',
        linkedProductId: 'hb-v60-pour-over-set',
        enabled: true,
      },
    ],
  };
}

export function buildCoffeeFaq(base?: ThemeConfig['faq']): ThemeConfig['faq'] {
  const src = base || DEFAULT_THEME_CONFIG.faq;
  return {
    ...src,
    enabled: true,
    kicker: { en: 'HiBrew KSA · Help Center', ar: 'هاي برو السعودية · مركز المساعدة' },
    heading: { en: 'Coffee Store FAQs', ar: 'الأسئلة الشائعة لمتجر القهوة' },
    subtitle: {
      en: 'Everything about coffee cabinet delivery, espresso machine warranty, and KSA payments.',
      ar: 'كل ما يخص توصيل دواليب القهوة، ضمان المكائن، وخيارات الدفع داخل المملكة.',
    },
    items: [
      {
        id: 'faq_coffee_1',
        category: 'shipping',
        question: {
          en: 'Do you deliver coffee cabinets across all Saudi cities?',
          ar: 'هل يتوفر توصيل لدواليب وأركان القهوة لجميع مدن المملكة؟',
        },
        answer: {
          en: 'Yes — we deliver coffee cabinets, espresso machines, and accessories across Riyadh, Jeddah, Makkah, Dammam, and all KSA regions with protective packaging.',
          ar: 'نعم، نوفر توصيلاً آمناً ومغلفاً بعناية لدواليب ومكائن القهوة وإكسسوارات الباريستا إلى الرياض وجدة ومكة والدمام وكافة مناطق المملكة.',
        },
        enabled: true,
      },
      {
        id: 'faq_coffee_2',
        category: 'returns',
        question: {
          en: 'What warranty is included with espresso machines & coffee stations?',
          ar: 'ما هي مدة الضمان على مكائن القهوة وأركان القهوة؟',
        },
        answer: {
          en: 'All flagship espresso machines include an official 2-year warranty, and our coffee cabinets are backed by craftsmanship quality assurance.',
          ar: 'تشمل مكائن الإسبريسو ضماناً رسمياً لمدة سنتين، كما تأتي دواليب القهوة بضمان جودة التصنيع والخامات.',
        },
        enabled: true,
      },
      {
        id: 'faq_coffee_3',
        category: 'payments',
        question: {
          en: 'Which payment methods are supported at checkout?',
          ar: 'ما هي طرق الدفع المتوفرة عند إتمام الطلب؟',
        },
        answer: {
          en: 'We support Mada, Visa/Mastercard, Apple Pay, Cash on Delivery (where enabled), and installment gateways activated in your store checkout.',
          ar: 'ندعم مدى والبطاقات الائتمانية وApple Pay والدفع عند الاستلام وخيارات التقسيط المفعّلة في صفحة الدفع.',
        },
        enabled: true,
      },
      {
        id: 'faq_coffee_4',
        category: 'shipping',
        question: {
          en: 'Can I request a custom size or wood finish for my coffee almari?',
          ar: 'هل يمكنني طلب مقاس خاص أو لون خشب محدد لدولاب القهوة؟',
        },
        answer: {
          en: 'Yes! Contact our barista & interior team via WhatsApp with your room dimensions and preferred wood or marble finish.',
          ar: 'نعم بكل سرور! تواصل مع فريقنا عبر واتساب بالمقاسات المطلوبة ولون الخشب أو الرخام المفضل لديك.',
        },
        enabled: true,
      },
    ],
  };
}

/**
 * Hydrate any generic/placeholder sections of `store-coffee` with authentic coffee content
 * and fast WebP imagery while strictly preserving custom merchant edits & uploads.
 */
export function applyCoffeeStoreContentPreset(prev: ThemeConfig): ThemeConfig {
  const trustNeedsFill =
    !Array.isArray(prev.trustStrip?.items) ||
    prev.trustStrip.items.length === 0 ||
    prev.trustStrip.items.some((it) => isPlaceholderImage(it?.image));

  const offersNeedFill =
    !Array.isArray(prev.offerBanners?.items) ||
    prev.offerBanners.items.length < 5 ||
    prev.offerBanners.items.some((it) => isPlaceholderImage(it?.image));

  const videosNeedFill =
    !Array.isArray(prev.productVideos?.items) ||
    prev.productVideos.items.length === 0 ||
    prev.productVideos.items.some((it) => isPlaceholderImage(it?.posterImage));

  const blogNeedsFill =
    !Array.isArray(prev.blog?.items) ||
    prev.blog.items.length < 4 ||
    prev.blog.items.some((it) => isPlaceholderImage(it?.coverImage));

  const reviewsNeedFill =
    !Array.isArray(prev.customerReviews?.items) ||
    prev.customerReviews.items.length === 0 ||
    prev.customerReviews.items.some((it) => isPlaceholderImage(it?.image));

  const faqNeedsFill =
    !Array.isArray(prev.faq?.items) ||
    prev.faq.items.length === 0 ||
    prev.faq.items.some((it) => String(it?.id || '').startsWith('faq_1'));

  const genericShowcaseTitle =
    /featured products/i.test(String(prev.productShowcase?.sectionTitle?.en || '')) ||
    !prev.productShowcase?.sectionTitle?.en;

  const genericCategoriesTitle =
    /explore our categories/i.test(String(prev.featuredCategories?.sectionTitle?.en || '')) ||
    !prev.featuredCategories?.sectionTitle?.en;

  const currentLogo = String(prev.identity?.logoUrl || '').trim();
  const hasCustomCoffeeLogo =
    isMerchantUploadedMedia(currentLogo) || /hibrew_ksa_logo_dark\.png/i.test(currentLogo);

  const topBarNeedsCoffeeUpgrade =
    prev.topBar?.selectedTemplate !== 'topbar_marquee_countdown' ||
    !Array.isArray(prev.topBar?.messages) ||
    prev.topBar.messages.some((m) => /welcome to our official online store/i.test(String(m?.text?.en || '')));

  const isDefaultPlumPrimary =
    String(prev.colors?.light?.primary || '').toLowerCase() === '#593342';

  return {
    ...prev,
    colors: isDefaultPlumPrimary
      ? {
          ...prev.colors,
          light: {
            ...prev.colors.light,
            primary: '#4A332A',
            promoAccent: '#92400E',
          },
          dark: {
            ...prev.colors.dark,
            primary: '#DDB677',
            promoAccent: '#D98B6C',
          },
        }
      : prev.colors,
    identity: hasCustomCoffeeLogo
      ? prev.identity
      : {
          ...prev.identity,
          logoType: 'image',
          logoUrl: '/images/hibrew_ksa_logo_dark.png',
          altWhiteLogoUrl: '/images/hibrew_ksa_logo_light.png',
          logoHeightPx: 46,
        },
    topBar: topBarNeedsCoffeeUpgrade
      ? {
          ...prev.topBar,
          enabled: true,
          selectedTemplate: 'topbar_marquee_countdown',
          stickyOnScroll: false,
          showCloseButton: true,
          hideOnMobile: false,
          darkMode: true,
          countdownEnabled: true,
          marqueeSpeedSeconds: 24,
          pauseOnHover: true,
          messages: [
            {
              id: 'coffee_msg_1',
              text: {
                en: 'HiBrew KSA · Luxury Coffee Cabinets & Artisan Espresso Machines — Fast Delivery Across Saudi Arabia',
                ar: 'هاي برو السعودية · دواليب القهوة الفاخرة ومكائن الإسبريسو — توصيل سريع لجميع مناطق المملكة',
              },
              link: '#products',
            },
            {
              id: 'coffee_msg_2',
              text: {
                en: '2-Year Official Warranty · Secure Mada, Apple Pay & Installments Checkout',
                ar: 'ضمان رسمي لمدة سنتين · دفع آمن عبر مدى وApple Pay وخيارات التقسيط',
              },
              link: '#products',
            },
            {
              id: 'coffee_msg_3',
              text: {
                en: 'Complete Home & Majlis Coffee Corner Bundles — Save on Flagship Stations',
                ar: 'باقات تجهيز ركن القهوة للمنزل والمجلس — وفر على أحدث الأركان الفاخرة',
              },
              link: '#offers',
            },
          ],
        }
      : prev.topBar,
    hero: hasCustomHeroImages(prev.hero) ? prev.hero : buildCoffeeFullBleedHero(prev.hero),
    trustStrip: trustNeedsFill ? buildCoffeeTrustStrip(prev.trustStrip) : prev.trustStrip,
    offerBanners: offersNeedFill ? buildCoffeeOfferBanners(prev.offerBanners) : prev.offerBanners,
    productVideos: videosNeedFill ? buildCoffeeProductVideos(prev.productVideos) : prev.productVideos,
    blog: blogNeedsFill ? buildCoffeeBlog(prev.blog) : prev.blog,
    customerReviews: reviewsNeedFill ? buildCoffeeCustomerReviews() : prev.customerReviews,
    faq: faqNeedsFill ? buildCoffeeFaq(prev.faq) : prev.faq,
    featuredCategories: {
      ...prev.featuredCategories,
      maxDisplayCount: Math.max(Number(prev.featuredCategories?.maxDisplayCount) || 0, 12),
      maxDisplayCountMobile: Math.max(Number(prev.featuredCategories?.maxDisplayCountMobile) || 0, 12),
      ...(genericCategoriesTitle
        ? {
            sectionKicker: { en: 'Coffee Departments', ar: 'أقسام القهوة المختصة' },
            sectionTitle: { en: 'Shop Coffee Stations & Gear', ar: 'تصفح أركان ومعدات القهوة' },
            sectionSubtitle: {
              en: 'Explore luxury Saudi coffee cabinets, espresso machines, and specialty barista essentials.',
              ar: 'تصفح دواليب القهوة الفاخرة ومكائن الإسبريسو ومستلزمات الباريستا المختصة.',
            },
          }
        : {}),
    },
    productShowcase: {
      ...prev.productShowcase,
      productsPerRowDesktop: 5,
      imageFit: 'contain',
      ...(genericShowcaseTitle
        ? {
            sectionKicker: { en: 'HiBrew KSA · Curated Collection', ar: 'هاي برو السعودية · مختارات فاخرة' },
            sectionTitle: { en: 'Luxury Coffee Cabinets & Stations', ar: 'دواليب وأركان القهوة الفاخرة' },
            sectionSubtitle: {
              en: 'Handcrafted oak, walnut, and marble coffee stations built for Saudi homes and majlis lounges.',
              ar: 'دواليب قهوة فاخرة من البلوط والجوز والرخام مصممة للمنازل والمجالس السعودية.',
            },
          }
        : {}),
      topSellingBannerBgColor:
        prev.productShowcase?.topSellingBannerBgColor !== undefined
          ? prev.productShowcase.topSellingBannerBgColor
          : '#241710',
      topSellingBannerBgImage:
        prev.productShowcase?.topSellingBannerBgImage !== undefined
          ? prev.productShowcase.topSellingBannerBgImage
          : '/images/coffee_corner_luxury_station_1791219182840.webp',
      topSellingBannerOverlayOpacity:
        prev.productShowcase?.topSellingBannerOverlayOpacity !== undefined
          ? prev.productShowcase.topSellingBannerOverlayOpacity
          : 58,
    },
  };
}
