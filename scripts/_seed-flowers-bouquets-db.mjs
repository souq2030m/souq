/**
 * Insert/update 14 FL-BQ bouquet products into store-1 (central live DB).
 * Images already at /images/flowers_fl-bq-XX.jpg on giftshop.
 */
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(root, '.env') });
dotenv.config({ path: path.join(root, 'apps/api/.env') });

const PRODUCTS = [
  { row: 1, sku: 'FL-BQ-01', slug: 'luxury-rose-juices-arabic-card', name: 'Luxury Rose Bouquet with Juices & Arabic Card', name_ar: 'باقة ورد فاخرة مع عصائر وبطاقة عربية', price: 289, original: 349, featured: 1 },
  { row: 1, sku: 'FL-BQ-02', slug: 'luxury-rose-drinks-gift-cup', name: 'Luxury Rose Bouquet with Drinks & Gift Cup', name_ar: 'باقة ورد فاخرة مع مشروبات وفنجان هدية', price: 279, original: 339, featured: 1 },
  { row: 1, sku: 'FL-BQ-03', slug: 'romantic-roses-drinks', name: 'Romantic Roses Bouquet with Drinks', name_ar: 'باقة ورود ومشروبات رومانسية', price: 259, original: 319, featured: 1 },
  { row: 1, sku: 'FL-BQ-04', slug: 'red-rose-specialty-drinks', name: 'Red Rose Bouquet with Specialty Drinks', name_ar: 'بوكيه ورد أحمر مع مشروبات مميزة', price: 249, original: 299, featured: 1 },
  { row: 1, sku: 'FL-BQ-05', slug: 'rose-premium-juices', name: 'Rose Bouquet with Premium Juices', name_ar: 'باقة ورد وعصائر فاخرة', price: 239, original: 289, featured: 1 },
  { row: 2, sku: 'FL-BQ-06', slug: 'rose-apricot-juice', name: 'Rose Bouquet with Apricot Juice', name_ar: 'باقة ورد وزجاجة عصير مشمشي', price: 199, original: 249, featured: 0 },
  { row: 2, sku: 'FL-BQ-07', slug: 'rose-juice-elegant-touch', name: 'Rose Bouquet with Juice — Elegant Touch', name_ar: 'باقة ورد وعصير بلمسة أنيقة', price: 209, original: 259, featured: 0 },
  { row: 2, sku: 'FL-BQ-08', slug: 'gift-arrangement-roses-fruit', name: 'Gift Arrangement with Roses & Fruit', name_ar: 'تنسيق هدايا بالورود والفواكه', price: 269, original: 329, featured: 0 },
  { row: 2, sku: 'FL-BQ-09', slug: 'yellow-roses-juice-wellness', name: 'Yellow Roses with Juice & Wellness', name_ar: 'تنسيق ورود صفراء مع عصير ودواء', price: 229, original: 279, featured: 0 },
  { row: 2, sku: 'FL-BQ-10', slug: 'get-well-roses-gifts', name: 'Get-Well Roses Bouquet with Gifts', name_ar: 'باقة ورود وهدايا للشفاء العاجل', price: 249, original: 309, featured: 0 },
  { row: 3, sku: 'FL-BQ-11', slug: 'gift-basket-flowers-fruit-juice', name: 'Gift Basket with Flowers, Fruit & Juice', name_ar: 'سلة هدايا بالزهور والفواكه والعصير', price: 299, original: 369, featured: 0 },
  { row: 3, sku: 'FL-BQ-12', slug: 'gift-basket-coffee-white-roses', name: 'Gift Basket with Coffee & White Roses', name_ar: 'سلة هدية بالقهوة والورود البيضاء', price: 279, original: 339, featured: 0 },
  { row: 3, sku: 'FL-BQ-13', slug: 'luxury-gift-box-fruit-flowers', name: 'Luxury Gift Box with Fruit & Flowers', name_ar: 'صندوق هدايا فاخر بالفواكه والزهور', price: 319, original: 399, featured: 1 },
  { row: 3, sku: 'FL-BQ-14', slug: 'morning-gift-fruit-roses', name: 'Morning Gift with Fruit & Roses', name_ar: 'هدية صباحية بالفواكه والورد', price: 219, original: 269, featured: 0 },
];

const storeId = 'store-1';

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
console.log('cols', {
  image: !!cols.image,
  image_url: !!cols.image_url,
  sort_order: !!cols.sort_order,
  gallery_urls: !!cols.gallery_urls,
});

const [cats] = await c.query(
  `SELECT id, name, name_ar, slug FROM categories
   WHERE store_id = ?
     AND (slug LIKE '%bouquet%' OR name LIKE '%Bouquet%' OR name_ar LIKE '%باق%')
   LIMIT 5`,
  [storeId],
);
let cat = cats[0];
if (!cat) {
  const [any] = await c.query(
    'SELECT id, name, name_ar FROM categories WHERE store_id = ? ORDER BY sort_order ASC LIMIT 1',
    [storeId],
  );
  cat = any[0];
}
console.log('category', cat);

let created = 0;
let updated = 0;
const now = new Date().toISOString().slice(0, 19).replace('T', ' ');

for (let i = 0; i < PRODUCTS.length; i += 1) {
  const p = PRODUCTS[i];
  const id = `prod-fl-bq-${String(i + 1).padStart(2, '0')}`;
  const image = `/images/flowers_${p.sku.toLowerCase()}.jpg`;
  const [ex] = await c.query(
    'SELECT id FROM products WHERE store_id = ? AND (sku = ? OR slug = ? OR id = ?) LIMIT 1',
    [storeId, p.sku, p.slug, id],
  );

  const fields = {
    id: ex[0]?.id || id,
    store_id: storeId,
    name: p.name,
    name_ar: p.name_ar,
    slug: p.slug,
    sku: p.sku,
    price: p.price,
    stock: 25,
    status: 'published',
    is_active: 1,
  };
  if (cols.category_id && cat) fields.category_id = cat.id;
  if (cols.category && cat) fields.category = cat.name;
  if (cols.category_ar && cat) fields.category_ar = cat.name_ar || cat.name;
  if (cols.image_url) fields.image_url = image;
  if (cols.image) fields.image = image;
  if (cols.gallery_urls) fields.gallery_urls = JSON.stringify([image]);
  if (cols.original_price) fields.original_price = p.original;
  if (cols.is_featured) fields.is_featured = p.featured;
  if (cols.description) fields.description = p.name;
  if (cols.description_ar) fields.description_ar = p.name_ar;
  if (cols.published_at) fields.published_at = now;
  if (cols.updated_at) fields.updated_at = now;
  if (cols.image_version) fields.image_version = String(Math.floor(Date.now() / 1000));
  if (cols.sort_order) fields.sort_order = p.row * 100 + (i + 1);

  if (ex[0]) {
    const keys = Object.keys(fields).filter((k) => k !== 'id' && k !== 'store_id');
    const sets = keys.map((k) => `\`${k}\`=?`);
    const vals = keys.map((k) => fields[k]);
    vals.push(ex[0].id, storeId);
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

const [cnt] = await c.query('SELECT COUNT(*) c FROM products WHERE store_id=?', [storeId]);
const [bq] = await c.query(
  `SELECT id, sku, name_ar, image_url FROM products WHERE store_id=? AND sku LIKE 'FL-BQ-%' ORDER BY sku`,
  [storeId],
);

// optional stores.products_count
try {
  await c.query('UPDATE stores SET products_count = ? WHERE id = ?', [cnt[0].c, storeId]);
} catch {
  /* ignore */
}

console.log(
  JSON.stringify(
    {
      ok: true,
      created,
      updated,
      total: cnt[0].c,
      bouquets: bq.length,
      split: { row1: 5, row2: 5, row3: 4 },
      sample: bq.slice(0, 3),
    },
    null,
    2,
  ),
);

await c.end();
