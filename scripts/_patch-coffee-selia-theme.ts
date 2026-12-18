/**
 * Persist complete, isolated Selia Theme Studio config into `store_themes`
 * for `store-coffee` ONLY — preserving all existing theme keys and syncing
 * live categories, new HiBrew KSA logo, 5 offer banners, 4 video reels,
 * 4 customer reviews, 4 blog articles, trust strip, and FAQs.
 *
 * Usage: npx tsx scripts/_patch-coffee-selia-theme.ts
 */
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { DEFAULT_THEME_CONFIG } from '../src/themes/souqSelia/data/defaultTheme';
import { applyCoffeeStoreContentPreset } from '../src/themes/souqSelia/coffeeStorePreset';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(root, '.env') });
dotenv.config({ path: path.join(root, 'apps/api/.env') });

const STORE_ID = 'store-coffee';

const c = await mysql.createConnection({
  host: process.env.DB_HOST,
  user: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,
  port: Number(process.env.DB_PORT || 3306),
  ssl: { rejectUnauthorized: false },
});

const [storeRows] = await c.query<any[]>(
  'SELECT id, name, slug, phone, email, logo FROM stores WHERE id = ? LIMIT 1',
  [STORE_ID],
);
const store = storeRows[0];
if (!store) {
  throw new Error(`Store ${STORE_ID} not found`);
}

const [catRows] = await c.query<any[]>(
  'SELECT id, parent_id, name, name_ar, slug, image_url, sort_order FROM categories WHERE store_id = ? AND is_active = 1 ORDER BY sort_order ASC',
  [STORE_ID],
);

const [themeRows] = await c.query<any[]>(
  'SELECT id, theme_id, settings FROM store_themes WHERE store_id = ? ORDER BY updated_at DESC LIMIT 1',
  [STORE_ID],
);
if (!themeRows[0]) {
  throw new Error(`store_themes row for ${STORE_ID} not found`);
}

const existingSettings =
  typeof themeRows[0].settings === 'string'
    ? JSON.parse(themeRows[0].settings || '{}')
    : themeRows[0].settings || {};

// Build complete Selia config from canonical default + coffee preset + live store identity + live 6 categories
const baseSelia = structuredClone(DEFAULT_THEME_CONFIG);
baseSelia.catalog = []; // Live API owns catalog (store_id isolated)
baseSelia.identity = {
  ...baseSelia.identity,
  tenantId: STORE_ID,
  storeName: {
    en: 'HiBrew KSA Coffee Store',
    ar: 'هاي برو السعودية للقهوة',
  },
  tagline: {
    en: 'Luxury Coffee Cabinets, Artisan Espresso Machines & Specialty Barista Gear across Saudi Arabia.',
    ar: 'دواليب القهوة الفاخرة، مكائن الإسبريسو الاحترافية، ومعدات الباريستا المختصة في المملكة العربية السعودية.',
  },
  email: store.email || 'mieraf.sa8@gmail.com',
  phone: store.phone || '+966549876543',
  logoType: 'image',
  logoUrl: '/images/hibrew_ksa_logo_dark.png',
  altWhiteLogoUrl: '/images/hibrew_ksa_logo_light.png',
  logoHeightPx: 46,
};

baseSelia.whatsapp = {
  ...baseSelia.whatsapp,
  enabled: true,
  phoneNumber: String(store.phone || '966549876543').replace(/[^\d]/g, ''),
};

baseSelia.footer = {
  ...baseSelia.footer,
  enabled: true,
  tagline: {
    en: 'Luxury Saudi coffee cabinets, flagship espresso machines, precision burr grinders, and barista essentials with official 2-year warranty.',
    ar: 'دواليب قهوة سعودية فاخرة، مكائن إسبريسو احترافية، مطاحن دقيقة، ومستلزمات باريستا مع ضمان رسمي لمدة سنتين.',
  },
  copyrightText: {
    en: `© ${new Date().getFullYear()} HiBrew KSA Coffee Store. All rights reserved.`,
    ar: `© ${new Date().getFullYear()} هاي برو السعودية للقهوة. جميع الحقوق محفوظة.`,
  },
};

const coffeeSelia = applyCoffeeStoreContentPreset(baseSelia);

// Sync live 6 MySQL categories into featuredCategories.items
coffeeSelia.featuredCategories = {
  ...coffeeSelia.featuredCategories,
  enabled: true,
  selectedTemplate: 'categories_rolling_3d',
  maxDisplayCount: 12,
  maxDisplayCountMobile: 12,
  sectionKicker: { en: 'Coffee Departments', ar: 'أقسام القهوة المختصة' },
  sectionTitle: { en: 'Explore Our Categories', ar: 'تصفح أقسام القهوة' },
  sectionSubtitle: {
    en: 'Select any coffee department to browse luxury cabinets, espresso machines, grinders, and barista essentials.',
    ar: 'اختر أي قسم لتصفح دواليب القهوة، مكائن الإسبريسو، المطاحن، ومستلزمات الباريستا مباشرة.',
  },
  items: catRows.map((cat) => ({
    id: String(cat.id),
    slug: String(cat.slug || cat.id),
    parentId: cat.parent_id ?? null,
    title: {
      en: String(cat.name || ''),
      ar: String(cat.name_ar || cat.name || ''),
    },
    subtitle: { en: '', ar: '' },
    itemCount: 0,
    startingPriceSar: 0,
    image: String(cat.image_url || ''),
    ctaText: { en: 'Explore', ar: 'استكشف' },
    enabled: true,
  })),
};

const prevVersion = Number(existingSettings?.selia?.publishedVersion) || 1;
const nextVersion = prevVersion + 1;

const nextSettings = {
  ...existingSettings,
  selia: {
    published: coffeeSelia,
    draft: structuredClone(coffeeSelia),
    publishedVersion: nextVersion,
    hasUnpublishedChanges: false,
  },
};

const nowStr = new Date().toISOString().slice(0, 19).replace('T', ' ');
await c.query(
  'UPDATE store_themes SET settings = ?, updated_at = ? WHERE id = ? AND store_id = ?',
  [JSON.stringify(nextSettings), nowStr, themeRows[0].id, STORE_ID],
);

console.log(
  JSON.stringify(
    {
      ok: true,
      store_id: STORE_ID,
      theme_row_id: themeRows[0].id,
      publishedVersion: nextVersion,
      logoUrl: coffeeSelia.identity.logoUrl,
      altWhiteLogoUrl: coffeeSelia.identity.altWhiteLogoUrl,
      categoriesCount: coffeeSelia.featuredCategories.items.length,
      heroSlides: coffeeSelia.hero.slides.length,
      offerBanners: coffeeSelia.offerBanners.items.length,
      productVideos: coffeeSelia.productVideos.items.length,
      customerReviews: coffeeSelia.customerReviews?.items?.length || 0,
      blogArticles: coffeeSelia.blog.items.length,
      faqItems: coffeeSelia.faq.items.length,
    },
    null,
    2,
  ),
);

await c.end();
