/**
 * Fix Flowers store-1 Selia local≠live: rewrite settings.selia.published + draft
 * hero slides (flower copy + AI optimized slider images) + flower nav labels.
 *
 * Usage: node scripts/_patch-flowers-selia-hero-ai.mjs
 */
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(root, '.env') });
dotenv.config({ path: path.join(root, 'apps/api/.env') });

const STORE_ID = 'store-1';
const v = String(Math.floor(Date.now() / 1000));

const SLIDES = [
  {
    id: 'slide_flowers_ai_01',
    kicker: { en: 'Makkah Fresh Flowers', ar: 'زهور مكة الطازجة' },
    title: { en: 'Natural Rose Bouquets & Gift Sets', ar: 'باقات ورد طبيعي وتنسيقات هدايا' },
    subtitle: {
      en: 'Fresh roses with juices, coffee and chocolate — gift-ready same-day style.',
      ar: 'ورود طازجة مع عصائر وقهوة وشوكولاتة — تنسيق هدايا جاهز للتوصيل.',
    },
    priceHook: { en: 'From 198 SAR', ar: 'ابتداءً من ١٩٨ ريال' },
    ctaText: { en: 'Shop Bouquets', ar: 'تسوق الباقات' },
    secondaryCtaText: { en: 'View Categories', ar: 'عرض الأقسام' },
    ctaHref: '#products',
    secondaryCtaHref: '#categories',
    desktopImage: `/images/flowers_slider_ai_01.jpg?v=${v}`,
    mobileImage: `/images/flowers_slider_ai_01.jpg?v=${v}`,
    imageAlt: {
      en: 'Luxury red and blush rose bouquet for Makkah Fresh Flowers',
      ar: 'باقة ورود حمراء وزهرية فاخرة لمتجر زهور مكة',
    },
  },
  {
    id: 'slide_flowers_ai_02',
    kicker: { en: 'Roses · Coffee · Sweets', ar: 'ورد · قهوة · حلا' },
    title: { en: 'Flower Gifts with Coffee & Sweets', ar: 'هدايا ورد مع قهوة وحلا' },
    subtitle: {
      en: 'Elegant white roses paired with coffee cups and hospitality treats.',
      ar: 'ورود بيضاء أنيقة مع قهوة وضيافة فاخرة.',
    },
    priceHook: { en: 'From 219 SAR', ar: 'ابتداءً من ٢١٩ ريال' },
    ctaText: { en: 'Shop Coffee Sets', ar: 'تسوق تقديمات القهوة' },
    secondaryCtaText: { en: 'WhatsApp Order', ar: 'اطلب عبر واتساب' },
    ctaHref: '#products',
    secondaryCtaHref: '#products',
    desktopImage: `/images/flowers_slider_ai_02.jpg?v=${v}`,
    mobileImage: `/images/flowers_slider_ai_02.jpg?v=${v}`,
    imageAlt: {
      en: 'White rose bouquet with coffee gift set',
      ar: 'باقة ورود بيضاء مع تقديمة قهوة',
    },
  },
  {
    id: 'slide_flowers_ai_03',
    kicker: { en: 'Peonies · Chocolate · Juice', ar: 'فاونيا · شوكولاتة · عصير' },
    title: { en: 'Romantic Peony Arrangements', ar: 'تنسيقات فاونيا رومانسية' },
    subtitle: {
      en: 'Pink peonies and roses with chocolate and juices for special moments.',
      ar: 'فاونيا وورود وردية مع شوكولاتة وعصائر للحظات المميزة.',
    },
    priceHook: { en: 'From 249 SAR', ar: 'ابتداءً من ٢٤٩ ريال' },
    ctaText: { en: 'Shop Romantic', ar: 'تسوق الرومانسية' },
    secondaryCtaText: { en: 'Track Order', ar: 'تتبع الطلب' },
    ctaHref: '#products',
    secondaryCtaHref: '#track',
    desktopImage: `/images/flowers_slider_ai_03.jpg?v=${v}`,
    mobileImage: `/images/flowers_slider_ai_03.jpg?v=${v}`,
    imageAlt: {
      en: 'Pink peony and rose arrangement with gifts',
      ar: 'تنسيق فاونيا وورود مع هدايا',
    },
  },
];

const FLOWER_NAV = [
  { id: 'nav_shop', label: { en: 'Shop', ar: 'المتجر' }, href: '#products', visible: true },
  { id: 'nav_bouquets', label: { en: 'Bouquets', ar: 'الباقات' }, href: '#products', visible: true },
  { id: 'nav_categories', label: { en: 'Categories', ar: 'الأقسام' }, href: '#categories', visible: true },
  { id: 'nav_gifts', label: { en: 'Gift Sets', ar: 'تقديمات الهدايا' }, href: '#products', visible: true },
  { id: 'nav_track', label: { en: 'Track Order', ar: 'تتبع الطلب' }, href: '#track', visible: true },
];

function applyHeroToConfig(cfg) {
  const next = cfg && typeof cfg === 'object' ? structuredClone(cfg) : {};
  if (!next.hero) next.hero = {};
  next.hero.enabled = true;
  next.hero.slides = SLIDES.map((s) => ({
    ...s,
    buttonStyle: 'filled',
    backgroundMode: 'image_with_tint',
    backgroundColor: '#2B2118',
    overlayColor: '#1A1210',
    overlayOpacity: 42,
    textColor: '#FFFDF9',
    accentColor: '#DDB677',
    primaryButtonBg: '#DDB677',
    primaryButtonText: '#1A1410',
    desktopImageFit: 'cover',
    mobileImageFit: 'cover',
    desktopImagePosition: 'center',
    mobileImagePosition: 'center',
    enabled: true,
    showOnDesktop: true,
    showOnMobile: true,
    showHotspots: false,
  }));

  if (!next.header) next.header = {};
  next.header.navItems = FLOWER_NAV;
  next.header.menuItems = FLOWER_NAV;

  if (!next.identity) next.identity = {};
  next.identity.storeName = {
    en: 'Makkah Fresh Flowers',
    ar: 'زهور مكة الطازجة',
  };
  next.identity.tagline = {
    en: 'Natural roses & gift arrangements — Makkah delivery.',
    ar: 'ورود طبيعية وتنسيقات هدايا — توصيل مكة.',
  };

  if (!next.topBar) next.topBar = {};
  next.topBar.textEn = 'Free Makkah & Jumum delivery on flower gifts over 350 SAR.';
  next.topBar.textAr = 'توصيل مجاني في مكة والجموم لطلبات الورود فوق ٣٥٠ ريال.';
  if (next.topBar.message) {
    next.topBar.message = {
      en: next.topBar.textEn,
      ar: next.topBar.textAr,
    };
  }
  if (next.footer?.tagline) {
    next.footer.tagline = {
      en: 'Natural roses, chocolate, coffee & cake gift sets — Makkah Fresh Flowers.',
      ar: 'باقات ورد طبيعي مع شوكولاتة وقهوة وكيك — زهور مكة الطازجة.',
    };
  }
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

const [rows] = await c.query(
  `SELECT id, settings FROM store_themes WHERE store_id = ? ORDER BY updated_at DESC LIMIT 1`,
  [STORE_ID],
);
if (!rows[0]) {
  console.error('No store_themes row for', STORE_ID);
  process.exit(1);
}

let settings =
  typeof rows[0].settings === 'string' ? JSON.parse(rows[0].settings || '{}') : rows[0].settings || {};

if (!settings.selia || typeof settings.selia !== 'object') settings.selia = {};

const pub = applyHeroToConfig(settings.selia.published || settings.selia.draft || {});
const draft = applyHeroToConfig(settings.selia.draft || settings.selia.published || {});

settings.selia = {
  ...settings.selia,
  published: pub,
  draft,
  hasUnpublishedChanges: false,
  publishedVersion: (Number(settings.selia.publishedVersion) || 1) + 1,
};

// Keep top-level hero in sync (legacy readers)
settings.hero = {
  ...(settings.hero && typeof settings.hero === 'object' ? settings.hero : {}),
  enabled: true,
  slides: pub.hero.slides,
};

// CRITICAL: public/api merges settings.draft OVER base — stale draft.selia
// was keeping fashion Abayas/Swiss Watches on live while selia.published was flowers.
settings.draft = {
  ...(settings.draft && typeof settings.draft === 'object' ? settings.draft : {}),
  selia: structuredClone(settings.selia),
  hero: structuredClone(settings.hero),
};

const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
await c.query(`UPDATE store_themes SET settings = ?, updated_at = ? WHERE id = ? AND store_id = ?`, [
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
      theme_row: rows[0].id,
      publishedVersion: settings.selia.publishedVersion,
      slides: pub.hero.slides.map((s) => ({
        id: s.id,
        title: s.title.en,
        img: s.desktopImage,
      })),
      nav: FLOWER_NAV.map((n) => n.label.en),
    },
    null,
    2,
  ),
);

await c.end();
