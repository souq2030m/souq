/**
 * Flowers store-1: ensure 18 active FL-BQ products (makkah-gifts style names/prices)
 * + soft-hide non FL-BQ + patch Selia hero slides to flower wallpapers.
 *
 * Usage: node scripts/_seed-flowers-catalog-18.mjs
 */
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(root, '.env') });
dotenv.config({ path: path.join(root, 'apps/api/.env') });

const STORE_ID = 'store-1';

/** 18 products — first 14 keep Owner bouquet pack; 15–18 from makkah-gifts bouquet names/prices. */
const PRODUCTS = [
  { sku: 'FL-BQ-01', slug: 'luxury-rose-juices-arabic-card', name: 'Luxury Rose Bouquet with Juices & Arabic Card', name_ar: 'باقة ورد فاخرة مع عصائر وبطاقة عربية', price: 289, original: 349, featured: 1, image: '/images/flowers_fl-bq-01.jpg', category: 'cat-nat-bouquets' },
  { sku: 'FL-BQ-02', slug: 'luxury-rose-drinks-gift-cup', name: 'Luxury Rose Bouquet with Drinks & Gift Cup', name_ar: 'باقة ورد فاخرة مع مشروبات وفنجان هدية', price: 279, original: 339, featured: 1, image: '/images/flowers_fl-bq-02.jpg', category: 'cat-nat-bouquets' },
  { sku: 'FL-BQ-03', slug: 'romantic-roses-drinks', name: 'Romantic Roses Bouquet with Drinks', name_ar: 'باقة ورود ومشروبات رومانسية', price: 259, original: 319, featured: 1, image: '/images/flowers_fl-bq-03.jpg', category: 'cat-nat-bouquets' },
  { sku: 'FL-BQ-04', slug: 'red-rose-specialty-drinks', name: 'Red Rose Bouquet with Specialty Drinks', name_ar: 'بوكيه ورد أحمر مع مشروبات مميزة', price: 249, original: 299, featured: 1, image: '/images/flowers_fl-bq-04.jpg', category: 'cat-nat-bouquets' },
  { sku: 'FL-BQ-05', slug: 'rose-premium-juices', name: 'Rose Bouquet with Premium Juices', name_ar: 'باقة ورد وعصائر فاخرة', price: 239, original: 289, featured: 1, image: '/images/flowers_fl-bq-05.jpg', category: 'cat-nat-bouquets' },
  { sku: 'FL-BQ-06', slug: 'rose-apricot-juice', name: 'Rose Bouquet with Apricot Juice', name_ar: 'باقة ورد وزجاجة عصير مشمشي', price: 199, original: 249, featured: 0, image: '/images/flowers_fl-bq-06.jpg', category: 'cat-nat-bouquets' },
  { sku: 'FL-BQ-07', slug: 'rose-juice-elegant-touch', name: 'Rose Bouquet with Juice — Elegant Touch', name_ar: 'باقة ورد وعصير بلمسة أنيقة', price: 209, original: 259, featured: 0, image: '/images/flowers_fl-bq-07.jpg', category: 'cat-nat-bouquets' },
  { sku: 'FL-BQ-08', slug: 'gift-arrangement-roses-fruit', name: 'Gift Arrangement with Roses & Fruit', name_ar: 'تنسيق هدايا بالورود والفواكه', price: 269, original: 329, featured: 0, image: '/images/flowers_fl-bq-08.jpg', category: 'cat-nat-bouquets' },
  { sku: 'FL-BQ-09', slug: 'yellow-roses-juice-wellness', name: 'Yellow Roses with Juice & Wellness', name_ar: 'تنسيق ورود صفراء مع عصير ودواء', price: 229, original: 279, featured: 0, image: '/images/flowers_fl-bq-09.jpg', category: 'cat-nat-bouquets' },
  { sku: 'FL-BQ-10', slug: 'get-well-roses-gifts', name: 'Get-Well Roses Bouquet with Gifts', name_ar: 'باقة ورود وهدايا للشفاء العاجل', price: 249, original: 309, featured: 0, image: '/images/flowers_fl-bq-10.jpg', category: 'cat-nat-bouquets' },
  { sku: 'FL-BQ-11', slug: 'gift-basket-flowers-fruit-juice', name: 'Gift Basket with Flowers, Fruit & Juice', name_ar: 'سلة هدايا بالزهور والفواكه والعصير', price: 299, original: 369, featured: 0, image: '/images/flowers_fl-bq-11.jpg', category: 'cat-nat-bouquets' },
  { sku: 'FL-BQ-12', slug: 'gift-basket-coffee-white-roses', name: 'Gift Basket with Coffee & White Roses', name_ar: 'سلة هدية بالقهوة والورود البيضاء', price: 279, original: 339, featured: 0, image: '/images/flowers_fl-bq-12.jpg', category: 'cat-roses-coffee' },
  { sku: 'FL-BQ-13', slug: 'luxury-gift-box-fruit-flowers', name: 'Luxury Gift Box with Fruit & Flowers', name_ar: 'صندوق هدايا فاخر بالفواكه والزهور', price: 319, original: 399, featured: 1, image: '/images/flowers_fl-bq-13.jpg', category: 'cat-nat-bouquets' },
  { sku: 'FL-BQ-14', slug: 'morning-gift-fruit-roses', name: 'Morning Gift with Fruit & Roses', name_ar: 'هدية صباحية بالفواكه والورد', price: 219, original: 269, featured: 0, image: '/images/flowers_fl-bq-14.jpg', category: 'cat-nat-bouquets' },
  // makkah-gifts.com bouquet category (باقة ورد طبيعي) — names + SAR prices from live storefront
  { sku: 'FL-BQ-15', slug: 'baby-rose-red-mikasa-wrap', name: 'Natural Red Baby Roses — Mikasa Wrap', name_ar: 'بيبي روز أحمر طبيعي مغلف بشال ميكاسا', price: 286, original: 340, featured: 1, image: '/images/flowers_fl-bq-15.jpg', category: 'cat-nat-bouquets' },
  { sku: 'FL-BQ-16', slug: 'luxury-red-jari-bouquet-20', name: 'Luxury Red Jari Rose Bouquet (20 stems)', name_ar: 'بوكيه ورد جوري أحمر فاخر عدد 20', price: 297, original: 360, featured: 1, image: '/images/flowers_fl-bq-16.jpg', category: 'cat-nat-bouquets' },
  { sku: 'FL-BQ-17', slug: 'mini-rose-pinky-bouquet', name: 'Mini Rose Pinky Bouquet', name_ar: 'باقة ورد ميني روز بينكي', price: 198, original: 240, featured: 0, image: '/images/flowers_fl-bq-17.jpg', category: 'cat-nat-bouquets' },
  { sku: 'FL-BQ-18', slug: 'white-roses-with-lisianthus', name: 'White Rose Bouquet with Lisianthus', name_ar: 'بوكيه ورد أبيض مع استوموريا', price: 219, original: 269, featured: 0, image: '/images/flowers_fl-bq-18.jpg', category: 'cat-nat-bouquets' },
];

const HERO_WALLPAPERS = [
  {
    id: 'slide_flowers_hero_01',
    desktopImage: '/images/flowers_hero_wallpaper_01.jpg',
    mobileImage: '/images/flowers_hero_wallpaper_01.jpg',
    kickerEn: 'Makkah Fresh Flowers',
    kickerAr: 'زهور مكة الطازجة',
    titleEn: 'Natural Rose Bouquets & Gift Sets',
    titleAr: 'باقات ورد طبيعي وتنسيقات هدايا',
    subEn: 'Same-day gift delivery style — roses, juice, coffee & chocolate arrangements.',
    subAr: 'تنسيقات ورد مع عصائر وقهوة وشوكولاتة — توصيل هدايا بأسلوب مكة.',
  },
  {
    id: 'slide_flowers_hero_02',
    desktopImage: '/images/flowers_hero_wallpaper_02.jpg',
    mobileImage: '/images/flowers_hero_wallpaper_02.jpg',
    kickerEn: 'Wedding & Occasions',
    kickerAr: 'حفلات ومناسبات',
    titleEn: 'Royal Wedding Flower Arrangements',
    titleAr: 'تنسيقات ورد فاخرة للزواج والمناسبات',
    subEn: 'Premium floral designs for celebrations across Makkah & Jumum.',
    subAr: 'تصاميم زهور فاخرة لمناسباتكم في مكة والجموم.',
  },
  {
    id: 'slide_flowers_hero_03',
    desktopImage: '/images/flowers_hero_wallpaper_03.jpg',
    mobileImage: '/images/flowers_hero_wallpaper_03.jpg',
    kickerEn: 'Saudi Luxury Blooms',
    kickerAr: 'زهور فاخرة سعودية',
    titleEn: 'Luxury Bouquet Gifts for Someone Special',
    titleAr: 'باقات هدايا فاخرة لمن تحب',
    subEn: 'Unique wallpaper looks + real catalog products from this store only.',
    subAr: 'خلفيات مميزة مع منتجات حقيقية من متجركم فقط.',
  },
];

const c = await mysql.createConnection({
  host: process.env.DB_HOST,
  user: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,
  port: Number(process.env.DB_PORT || 3306),
  ssl: { rejectUnauthorized: false },
});

const [colsRows] = await c.query('SHOW COLUMNS FROM products');
const cols = Object.fromEntries(colsRows.map((r) => [r.Field, true]));
const now = new Date().toISOString().slice(0, 19).replace('T', ' ');

const [catRows] = await c.query('SELECT id, name, name_ar FROM categories WHERE store_id = ?', [STORE_ID]);
const catById = Object.fromEntries(catRows.map((r) => [r.id, r]));

let created = 0;
let updated = 0;

for (let i = 0; i < PRODUCTS.length; i += 1) {
  const p = PRODUCTS[i];
  const id = `prod-fl-bq-${String(i + 1).padStart(2, '0')}`;
  const cat = catById[p.category] || catById['cat-nat-bouquets'] || catRows[0];
  const [ex] = await c.query(
    'SELECT id FROM products WHERE store_id = ? AND (sku = ? OR slug = ? OR id = ?) LIMIT 1',
    [STORE_ID, p.sku, p.slug, id],
  );

  const fields = {
    id: ex[0]?.id || id,
    store_id: STORE_ID,
    name: p.name,
    name_ar: p.name_ar,
    slug: p.slug,
    sku: p.sku,
    price: p.price,
    stock: 30,
    status: 'published',
    is_active: 1,
  };
  if (cols.category_id && cat) fields.category_id = cat.id;
  if (cols.category && cat) fields.category = cat.name;
  if (cols.category_ar && cat) fields.category_ar = cat.name_ar || cat.name;
  if (cols.image_url) fields.image_url = p.image;
  if (cols.image) fields.image = p.image;
  if (cols.gallery_urls) fields.gallery_urls = JSON.stringify([p.image]);
  if (cols.original_price) fields.original_price = p.original;
  if (cols.is_featured) fields.is_featured = p.featured;
  if (cols.description) fields.description = `${p.name} — Makkah gifts style flower arrangement.`;
  if (cols.description_ar) fields.description_ar = `${p.name_ar} — تنسيق ورد بأسلوب هدايا مكة.`;
  if (cols.published_at) fields.published_at = now;
  if (cols.updated_at) fields.updated_at = now;
  if (cols.image_version) fields.image_version = String(Math.floor(Date.now() / 1000));
  if (cols.sort_order) fields.sort_order = i + 1;

  if (ex[0]) {
    const keys = Object.keys(fields).filter((k) => k !== 'id' && k !== 'store_id');
    const sets = keys.map((k) => `\`${k}\`=?`);
    const vals = keys.map((k) => fields[k]);
    vals.push(ex[0].id, STORE_ID);
    await c.query(`UPDATE products SET ${sets.join(',')} WHERE id=? AND store_id=?`, vals);
    updated += 1;
  } else {
    if (cols.created_at) fields.created_at = now;
    const keys = Object.keys(fields);
    await c.query(
      `INSERT INTO products (\`${keys.join('`,`')}\`) VALUES (${keys.map(() => '?').join(',')})`,
      keys.map((k) => fields[k]),
    );
    created += 1;
  }
}

// Soft-hide non FL-BQ (keep rows for order history)
const [all] = await c.query('SELECT id, sku FROM products WHERE store_id = ?', [STORE_ID]);
let hidden = 0;
for (const row of all) {
  if (String(row.sku || '').toUpperCase().startsWith('FL-BQ-')) continue;
  const sets = [];
  const vals = [];
  if (cols.is_active) {
    sets.push('is_active = ?');
    vals.push(0);
  }
  if (cols.status) {
    sets.push('status = ?');
    vals.push('draft');
  }
  if (cols.updated_at) {
    sets.push('updated_at = ?');
    vals.push(now);
  }
  if (!sets.length) continue;
  vals.push(row.id, STORE_ID);
  await c.query(`UPDATE products SET ${sets.join(', ')} WHERE id = ? AND store_id = ?`, vals);
  hidden += 1;
}

try {
  await c.query('UPDATE stores SET products_count = ? WHERE id = ?', [PRODUCTS.length, STORE_ID]);
} catch {
  /* optional */
}

// Patch theme hero wallpapers for Flowers only (store_themes.settings JSON)
let themePatched = false;
try {
  const [themes] = await c.query(
    `SELECT id, settings FROM store_themes WHERE store_id = ? ORDER BY updated_at DESC LIMIT 1`,
    [STORE_ID],
  );
  if (themes[0]) {
    let settings =
      typeof themes[0].settings === 'string'
        ? JSON.parse(themes[0].settings || '{}')
        : themes[0].settings || {};
    if (!settings.hero) settings.hero = {};
    const prevSlides = Array.isArray(settings.hero.slides) ? settings.hero.slides : [];
    settings.hero.enabled = true;
    settings.hero.slides = HERO_WALLPAPERS.map((h, idx) => {
      const base = prevSlides[idx] && typeof prevSlides[idx] === 'object' ? prevSlides[idx] : {};
      return {
        ...base,
        id: h.id,
        enabled: true,
        showOnDesktop: true,
        showOnMobile: true,
        backgroundMode: 'image_with_tint',
        desktopImage: h.desktopImage,
        mobileImage: h.mobileImage,
        kicker: { en: h.kickerEn, ar: h.kickerAr },
        title: { en: h.titleEn, ar: h.titleAr },
        subtitle: { en: h.subEn, ar: h.subAr },
        ctaText: { en: 'Shop Bouquets', ar: 'تسوق الباقات' },
        ctaHref: '#products',
        imageAlt: { en: h.titleEn, ar: h.titleAr },
      };
    });
    await c.query(
      `UPDATE store_themes SET settings = ?, updated_at = ? WHERE id = ? AND store_id = ?`,
      [JSON.stringify(settings), now, themes[0].id, STORE_ID],
    );
    themePatched = true;
  }
} catch (e) {
  console.warn('theme patch skipped', e.message || e);
}

const [live] = await c.query(
  `SELECT COUNT(*) c FROM products WHERE store_id=? AND is_active=1 AND sku LIKE 'FL-BQ-%'`,
  [STORE_ID],
);

console.log(
  JSON.stringify(
    {
      ok: true,
      store_id: STORE_ID,
      created,
      updated,
      hidden_non_bq: hidden,
      live_fl_bq: live[0].c,
      theme_hero_patched: themePatched,
      expected: 18,
    },
    null,
    2,
  ),
);

await c.end();
