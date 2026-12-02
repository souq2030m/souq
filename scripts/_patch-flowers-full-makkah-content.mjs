/**
 * Flowers store-1 FULL Selia content → Makkah Gifts flower theme
 * (offers · reels · blog · FAQ · topBar) using giftshop absolute flower media.
 *
 * Usage: node scripts/_patch-flowers-full-makkah-content.mjs
 */
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(root, '.env') });
dotenv.config({ path: path.join(root, 'apps/api/.env') });

const STORE_ID = 'store-1';
const G = 'https://giftshop-sa.com';
const v = String(Math.floor(Date.now() / 1000));
const img = (name) => `${G}/images/${name}?v=${v}`;

const OFFER_ITEMS = [
  {
    id: 'offer_bouquets',
    badge: { en: 'UP TO 35% OFF', ar: 'خصم حتى ٣٥٪' },
    kicker: { en: 'NEW · MAKKAH BLOOMS', ar: 'جديد · زهور مكة' },
    title: { en: 'NATURAL ROSE BOUQUETS', ar: 'باقات ورد طبيعي' },
    subtitle: {
      en: 'Fresh rose bouquets with juice & gift wrap — Makkah & Jumum delivery.',
      ar: 'باقات ورد طازج مع عصير وتغليف — توصيل مكة والجموم.',
    },
    ctaText: { en: 'SHOP NOW', ar: 'تسوق الآن' },
    targetCategorySlug: 'cat-nat-bouquets',
    promoCode: 'MG10',
    image: img('flowers_slider_ai_01.jpg'),
    enabled: true,
  },
  {
    id: 'offer_patchi',
    badge: { en: 'BEST SELLER', ar: 'الأكثر مبيعاً' },
    kicker: { en: 'ROSES + PATCHI', ar: 'ورد + باتشي' },
    title: { en: 'ROSES & PATCHI CHOCOLATE', ar: 'ورد وشوكولاتة باتشي' },
    subtitle: {
      en: 'Romantic flower gifts with premium chocolate for someone special.',
      ar: 'هدايا ورد رومانسية مع شوكولاتة فاخرة لمن تحب.',
    },
    ctaText: { en: 'EXPLORE', ar: 'استكشف' },
    targetCategorySlug: 'cat-roses-patchi',
    image: img('flowers_trust_arch_05.jpg'),
    enabled: true,
  },
  {
    id: 'offer_coffee',
    badge: { en: 'HOSPITALITY', ar: 'ضيافة' },
    kicker: { en: 'ROSES · COFFEE · SWEETS', ar: 'ورد · قهوة · حلا' },
    title: { en: 'FLOWERS WITH COFFEE GIFTS', ar: 'ورد مع تقديمات القهوة' },
    subtitle: {
      en: 'White roses with coffee cups and sweets — perfect hospitality set.',
      ar: 'ورود بيضاء مع قهوة وحلا — تقديمة ضيافة مثالية.',
    },
    ctaText: { en: 'VIEW SETS', ar: 'عرض التقديمات' },
    targetCategorySlug: 'cat-roses-coffee',
    image: img('flowers_slider_ai_02.jpg'),
    enabled: true,
  },
  {
    id: 'offer_vases',
    badge: { en: 'NEW ARRIVALS', ar: 'وصل حديثاً' },
    kicker: { en: 'NATURAL VASES', ar: 'فازات طبيعية' },
    title: { en: 'FLOWER VASE ARRANGEMENTS', ar: 'فازات ورد طبيعي' },
    subtitle: {
      en: 'Elegant vase designs for home gifts and celebrations.',
      ar: 'تصاميم فازات أنيقة لهدايا المنزل والمناسبات.',
    },
    ctaText: { en: 'SHOP VASES', ar: 'تسوق الفازات' },
    targetCategorySlug: 'cat-flower-vases',
    image: img('flowers_fl-bq-13.jpg'),
    enabled: true,
  },
  {
    id: 'offer_fruit',
    badge: { en: 'GIFT BOX', ar: 'بوكس هدية' },
    kicker: { en: 'FRUIT · JUICE · FLOWERS', ar: 'فواكه · عصير · ورد' },
    title: { en: 'FRUIT & FLOWER GIFT BOXES', ar: 'بوكسات ورد وفواكه' },
    subtitle: {
      en: 'Luxury gift boxes with roses, fruit and juices — ready to surprise.',
      ar: 'بوكسات فاخرة بالورد والفواكه والعصائر — جاهزة للمفاجأة.',
    },
    ctaText: { en: 'DISCOVER', ar: 'اكتشف' },
    targetCategorySlug: 'cat-nat-bouquets',
    image: img('flowers_slider_ai_03.jpg'),
    enabled: true,
  },
];

const VIDEO_ITEMS = [
  {
    id: 'vid_fl_1',
    productId: 'prod-fl-bq-01',
    categoryLabel: { en: 'Bouquets', ar: 'الباقات' },
    title: { en: 'Luxury Rose Bouquet with Juices & Arabic Card', ar: 'باقة ورد فاخرة مع عصائر وبطاقة عربية' },
    subtitle: { en: 'Fresh roses ready for Makkah gift delivery', ar: 'ورود طازجة جاهزة لتوصيل هدايا مكة' },
    promoTag: { en: 'Reel 01 · New In', ar: 'ريلز 01 · جديد' },
    duration: '0:28',
    likesCount: '0',
    posterImage: img('flowers_fl-bq-01.jpg'),
    enabled: true,
  },
  {
    id: 'vid_fl_2',
    productId: 'prod-fl-bq-02',
    categoryLabel: { en: 'Bouquets', ar: 'الباقات' },
    title: { en: 'Luxury Rose Bouquet with Drinks & Gift Cup', ar: 'باقة ورد فاخرة مع مشروبات وفنجان هدية' },
    subtitle: { en: 'Romantic bouquet with drinks gift set', ar: 'باقة رومانسية مع مشروبات هدية' },
    promoTag: { en: 'Reel 02 · Best Seller', ar: 'ريلز 02 · الأكثر مبيعاً' },
    duration: '0:30',
    likesCount: '0',
    posterImage: img('flowers_fl-bq-02.jpg'),
    enabled: true,
  },
  {
    id: 'vid_fl_3',
    productId: 'prod-fl-bq-12',
    categoryLabel: { en: 'Coffee Gifts', ar: 'تقديمات القهوة' },
    title: { en: 'Gift Basket with Coffee & White Roses', ar: 'سلة هدية بالقهوة والورود البيضاء' },
    subtitle: { en: 'Hospitality roses with coffee presentation', ar: 'ورد ضيافة مع تقديمة قهوة' },
    promoTag: { en: 'Reel 03 · Coffee', ar: 'ريلز 03 · قهوة' },
    duration: '0:26',
    likesCount: '0',
    posterImage: img('flowers_fl-bq-12.jpg'),
    enabled: true,
  },
  {
    id: 'vid_fl_4',
    productId: 'prod-fl-bq-15',
    categoryLabel: { en: 'Bouquets', ar: 'الباقات' },
    title: { en: 'Natural Red Baby Roses — Mikasa Wrap', ar: 'بيبي روز أحمر طبيعي مغلف بشال ميكاسا' },
    subtitle: { en: 'Inspired by Makkah Gifts bouquet style', ar: 'بأسلوب باقات هدايا مكة' },
    promoTag: { en: 'Reel 04 · Romantic', ar: 'ريلز 04 · رومانسي' },
    duration: '0:24',
    likesCount: '0',
    posterImage: img('flowers_fl-bq-15.jpg'),
    enabled: true,
  },
  {
    id: 'vid_fl_5',
    productId: 'prod-fl-bq-11',
    categoryLabel: { en: 'Gift Boxes', ar: 'بوكسات الهدايا' },
    title: { en: 'Gift Basket with Flowers, Fruit & Juice', ar: 'سلة هدايا بالزهور والفواكه والعصير' },
    subtitle: { en: 'Full surprise box for celebrations', ar: 'بوكس مفاجأة كامل للمناسبات' },
    promoTag: { en: 'Reel 05 · Gift Box', ar: 'ريلز 05 · بوكس' },
    duration: '0:27',
    likesCount: '0',
    posterImage: img('flowers_fl-bq-11.jpg'),
    enabled: true,
  },
];

const FAQ_ITEMS = [
  {
    id: 'faq_mg_1',
    category: 'privacy',
    question: {
      en: 'Will the recipient see my name or phone number?',
      ar: 'هل يتم اخبار اسمي أو رقمي للمستلم؟',
    },
    answer: {
      en: 'No — but you can add your name at the end of the gift card message so the recipient is surprised when the gift arrives.',
      ar: 'لا لكن يمكنك إضافة اسمك نهاية العبارة على الكرت لكي يفاجئ المستلم عند وصول الهدية.',
    },
    enabled: true,
  },
  {
    id: 'faq_mg_2',
    category: 'payments',
    question: {
      en: 'Does the recipient see the payment method or invoice?',
      ar: 'هل يظهر للمستلم طريقة الدفع أو الفاتورة؟',
    },
    answer: { en: 'No.', ar: 'لا' },
    enabled: true,
  },
  {
    id: 'faq_mg_3',
    category: 'shipping',
    question: {
      en: 'When are gifts usually delivered?',
      ar: 'متى يتم التوصيل الهدية غالباً؟',
    },
    answer: {
      en: 'Gifts are usually delivered in the evening between 6–11 PM, coordinated with the recipient.',
      ar: 'يتم التوصيل الهدايا غالباً بالفترة المسائية 6 - 11 بالتنسيق مع المستلم.',
    },
    enabled: true,
  },
  {
    id: 'faq_mg_4',
    category: 'orders',
    question: {
      en: 'Can I see a photo of the arrangement before delivery?',
      ar: 'هل ممكن اشوف صورة التنسيق؟',
    },
    answer: {
      en: 'Yes — contact customer care on WhatsApp to request a photo after preparation.',
      ar: 'نعم بإمكانك التحدث مع خدمة العملاء عبر الواتساب لطلب صورة التنسيق بعد التجهيز.',
    },
    enabled: true,
  },
  {
    id: 'faq_mg_5',
    category: 'orders',
    question: {
      en: 'Can I choose the flower color?',
      ar: 'اقدر اختار لون الورد؟',
    },
    answer: {
      en: 'Yes — please write your color preference in the order notes.',
      ar: 'اي نعم نرجو الكتابه بخيارات الطلب.',
    },
    enabled: true,
  },
  {
    id: 'faq_mg_6',
    category: 'orders',
    question: {
      en: 'Can I edit my order after placing it?',
      ar: 'هل ممكن اعدل على الطلب؟',
    },
    answer: {
      en: 'Yes, before preparation starts — please message us on WhatsApp.',
      ar: 'نعم قبل ما يتجهز الطلب نرجو التحدث معنا على الواتساب.',
    },
    enabled: true,
  },
];

const BLOG_ITEMS = [
  {
    id: 'blog_fl_1',
    category: { en: 'Flower Care', ar: 'العناية بالورد' },
    title: {
      en: 'How to Keep Natural Rose Bouquets Fresh After Delivery in Makkah',
      ar: 'كيف تحافظ على باقة الورد الطبيعي طازجة بعد التوصيل في مكة',
    },
    excerpt: {
      en: 'Simple steps for water, shade and vase care so your Makkah flower gift lasts longer.',
      ar: 'خطوات بسيطة للماء والظل والفازة لتبقى هدية ورد مكة أطول.',
    },
    content: {
      en: 'Trim stems at an angle, use clean cool water, keep away from direct AC blast and hot sunlight. Change water daily and remove wilted petals. For juice & chocolate gift sets, store chocolate cool and serve flowers in a clean vase.',
      ar: 'قص السيقان بزاوية واستخدم ماءً نظيفاً بارداً وابتعد عن تيار المكيف وأشعة الشمس القوية. غيّر الماء يومياً وأزل البتلات الذابلة. مع هدايا العصير والشوكولاتة احفظ الشوكولاتة في مكان بارد وضع الورد في فازة نظيفة.',
    },
    author: { en: 'Makkah Fresh Flowers', ar: 'زهور مكة الطازجة' },
    publishedAt: 'Dec 2026',
    readTimeMinutes: 3,
    coverImage: img('flowers_hero_wallpaper_01.jpg'),
    linkedProductId: 'prod-fl-bq-01',
    enabled: true,
  },
  {
    id: 'blog_fl_2',
    category: { en: 'Gift Ideas', ar: 'أفكار هدايا' },
    title: {
      en: 'Roses with Patchi, Coffee or Cake — Choosing the Perfect Makkah Gift',
      ar: 'ورد مع باتشي أو قهوة أو كيك — اختيار هدية مكة المثالية',
    },
    excerpt: {
      en: 'Match occasion and personality: romantic Patchi, hospitality coffee, or celebration cake sets.',
      ar: 'ناسب المناسبة والشخصية: باتشي رومانسي، قهوة للضيافة، أو كيك للاحتفال.',
    },
    content: {
      en: 'For romance pick red roses with Patchi. For family visits choose white roses with coffee and sweets. For birthdays combine flowers with cake or fruit juice boxes. Always add a short Arabic card message.',
      ar: 'للرومانسية اختر ورداً أحمر مع باتشي. للزيارات العائلية اختر وروداً بيضاء مع قهوة وحلا. لأعياد الميلاد اجمع الورد مع كيك أو بوكس فواكه وعصير. ولا تنسَ عبارة قصيرة على الكرت.',
    },
    author: { en: 'Makkah Fresh Flowers', ar: 'زهور مكة الطازجة' },
    publishedAt: 'Dec 2026',
    readTimeMinutes: 3,
    coverImage: img('flowers_trust_arch_05.jpg'),
    linkedProductId: 'prod-fl-bq-12',
    enabled: true,
  },
  {
    id: 'blog_fl_3',
    category: { en: 'Delivery Tips', ar: 'نصائح التوصيل' },
    title: {
      en: 'Same-Day Flower Delivery in Makkah & Jumum — What Recipients Should Know',
      ar: 'توصيل ورد في نفس اليوم بمكة والجموم — ماذا يجب أن يعرف المستلم',
    },
    excerpt: {
      en: 'Evening delivery windows, WhatsApp coordination, and privacy of sender details.',
      ar: 'فترات التوصيل المسائية والتنسيق عبر واتساب وخصوصية بيانات المرسل.',
    },
    content: {
      en: 'Most gifts arrive 6–11 PM after coordinating with the recipient. The recipient does not see payment or invoice. You can request an arrangement photo on WhatsApp after preparation.',
      ar: 'غالباً تصل الهدايا بين ٦ و١١ مساء بعد التنسيق مع المستلم. لا يرى المستلم الدفع أو الفاتورة. ويمكن طلب صورة التنسيق عبر واتساب بعد التجهيز.',
    },
    author: { en: 'Makkah Fresh Flowers', ar: 'زهور مكة الطازجة' },
    publishedAt: 'Nov 2026',
    readTimeMinutes: 2,
    coverImage: img('flowers_trust_arch_01.jpg'),
    linkedProductId: 'prod-fl-bq-08',
    enabled: true,
  },
  {
    id: 'blog_fl_4',
    category: { en: 'Occasions', ar: 'المناسبات' },
    title: {
      en: 'Wedding, Get-Well & Welcome Baby Flower Gift Ideas from Makkah',
      ar: 'أفكار هدايا ورد للزواج والشفاء والمواليد من مكة',
    },
    excerpt: {
      en: 'Pick soft peonies for congratulations, yellow roses for get-well, and gentle pastels for newborns.',
      ar: 'اختر فاونيا ناعمة للتهنئة، ورود صفراء للشفاء، وألوان هادئة للمواليد.',
    },
    content: {
      en: 'Celebrate with vase arrangements for homes, fruit & flower boxes for hospitals, and soft bouquet wraps for baby welcome gifts. Add a personal card line for a warmer surprise.',
      ar: 'احتفل بفازات للمنازل وبوكسات ورد وفواكه للمستشفيات وباقات ناعمة لهدايا المواليد. وأضف سطراً شخصياً على الكرت لمفاجأة أجمل.',
    },
    author: { en: 'Makkah Fresh Flowers', ar: 'زهور مكة الطازجة' },
    publishedAt: 'Nov 2026',
    readTimeMinutes: 3,
    coverImage: img('flowers_fl-bq-10.jpg'),
    linkedProductId: 'prod-fl-bq-10',
    enabled: true,
  },
];

function applyFlowerContent(cfg) {
  const next = cfg && typeof cfg === 'object' ? structuredClone(cfg) : {};

  next.identity = {
    ...(next.identity || {}),
    storeName: { en: 'Makkah Fresh Flowers', ar: 'زهور مكة الطازجة' },
    tagline: {
      en: 'Natural roses & gift arrangements — Makkah & Jumum delivery.',
      ar: 'ورود طبيعية وتنسيقات هدايا — توصيل مكة والجموم.',
    },
  };

  if (next.topBar) {
    next.topBar.textEn =
      'Pay with Mada / Apple Pay style offers when enabled · flower gifts over 350 SAR delivery perks in Makkah.';
    next.topBar.textAr =
      'عروض الدفع عند التفعيل · مزايا توصيل لهدايا الورود فوق ٣٥٠ ريال في مكة.';
    if (next.topBar.message) {
      next.topBar.message = { en: next.topBar.textEn, ar: next.topBar.textAr };
    }
  }

  if (next.footer) {
    next.footer.tagline = {
      en: 'We connect gifters with loved ones — roses with chocolate, coffee, Korean cake, cupcakes, gifts and vases. Free delivery style in Makkah & Jumum.',
      ar: 'نحن نقطة الوصل بين المتهادين، نهدي من تحب باقات ورد مع شوكليت، قهوة، كيك كوري، كوب كيك، هدايا وفازات. توصيل مكة والجموم.',
    };
    next.footer.copyrightText = {
      en: `© ${new Date().getFullYear()} Makkah Fresh Flowers. All rights reserved.`,
      ar: `© ${new Date().getFullYear()} زهور مكة الطازجة. جميع الحقوق محفوظة.`,
    };
  }

  next.offerBanners = {
    ...(next.offerBanners || {}),
    enabled: true,
    selectedTemplate: 'offers_diagonal_panels',
    showCountdown: true,
    items: OFFER_ITEMS,
  };

  next.productVideos = {
    ...(next.productVideos || {}),
    enabled: true,
    selectedTemplate: 'videos_reels_stage',
    sectionKicker: {
      en: 'Shop Through Video · Makkah Flowers',
      ar: 'تسوق عبر الفيديو · زهور مكة',
    },
    sectionTitle: {
      en: 'Product Videos — Flower Gifts',
      ar: 'فيديوهات هدايا الورود',
    },
    sectionSubtitle: {
      en: 'Preview bouquet gifts with juices, coffee and chocolate — then add to cart or WhatsApp.',
      ar: 'شاهد باقات الورود مع العصير والقهوة والشوكولاتة — ثم أضف للسلة أو واتساب.',
    },
    aspectRatio: 'portrait',
    displayProductOverlay: true,
    items: VIDEO_ITEMS,
  };

  next.faq = {
    ...(next.faq || {}),
    enabled: true,
    selectedTemplate: 'faq_editorial_concierge',
    kicker: { en: 'Makkah Gifts FAQ', ar: 'الأسئلة الشائعة · هدايا مكة' },
    heading: { en: 'Everything You Need to Know', ar: 'كل ما تحتاج معرفته قبل الطلب' },
    subtitle: {
      en: 'Real answers from Makkah flower gift delivery — privacy, evening delivery, WhatsApp arrangement photos, and order edits.',
      ar: 'إجابات حقيقية من توصيل هدايا ورد مكة — الخصوصية والتوصيل المسائي وصورة التنسيق وتعديل الطلب.',
    },
    items: FAQ_ITEMS,
  };

  next.blog = {
    ...(next.blog || {}),
    enabled: true,
    selectedTemplate: 'blog_magazine_featured',
    kicker: { en: 'Flower Journal · Gift Notes', ar: 'مجلة الورود · نصائح الهدايا' },
    heading: {
      en: 'Flower Care & Makkah Gift Notes',
      ar: 'العناية بالورد ونصائح هدايا مكة',
    },
    subtitle: {
      en: 'Care tips, gift pairing ideas, and delivery notes for Makkah & Jumum flower surprises.',
      ar: 'نصائح العناية وأفكار التنسيق وملاحظات التوصيل لمفاجآت ورد مكة والجموم.',
    },
    items: BLOG_ITEMS,
  };
  // Some Selia builds read blogArticles alias
  next.blogArticles = next.blog;

  return next;
}

const c = await mysql.createConnection({
  host: process.env.DB_HOST,
  user: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,
  port: Number(process.env.DB_PORT || 3306),
  ssl: { rejectUnauthorized: false },
});

const [rows] = await c.query('SELECT id, settings FROM store_themes WHERE store_id = ? LIMIT 1', [
  STORE_ID,
]);
const settings =
  typeof rows[0].settings === 'string' ? JSON.parse(rows[0].settings) : rows[0].settings;

settings.selia = settings.selia || {};
settings.selia.published = applyFlowerContent(settings.selia.published || settings.selia.draft || {});
settings.selia.draft = applyFlowerContent(settings.selia.draft || settings.selia.published || {});
settings.selia.hasUnpublishedChanges = false;
settings.selia.publishedVersion = (Number(settings.selia.publishedVersion) || 1) + 1;

settings.draft = {
  ...(settings.draft && typeof settings.draft === 'object' ? settings.draft : {}),
  selia: structuredClone(settings.selia),
};

const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
await c.query('UPDATE store_themes SET settings = ?, updated_at = ? WHERE id = ? AND store_id = ?', [
  JSON.stringify(settings),
  now,
  rows[0].id,
  STORE_ID,
]);

console.log(
  JSON.stringify(
    {
      ok: true,
      store_id: STORE_ID,
      ver: settings.selia.publishedVersion,
      offers: settings.selia.published.offerBanners.items.map((i) => i.title.en),
      videos: settings.selia.published.productVideos.items.map((i) => i.title.en),
      faq: settings.selia.published.faq.items.length,
      blog: settings.selia.published.blog.items.length,
    },
    null,
    2,
  ),
);

await c.end();
