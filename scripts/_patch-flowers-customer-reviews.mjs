/**
 * Flowers store-1: customer review photos + Makkah Gifts style quotes.
 * Then ready for ultra-fast flowers deploy.
 */
import sharp from 'sharp';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import * as ftp from 'basic-ftp';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(root, '.env') });
dotenv.config({ path: path.join(root, 'apps/api/.env') });

const STORE_ID = 'store-1';
const G = 'https://giftshop-sa.com';
const v = String(Math.floor(Date.now() / 1000));
const assets =
  'C:/Users/saad/.grok/agent-host-daemon/projects/D-sueman-unityteck-multi-store-e-commerce-saas-unityteck-multi-store-e-commerce-saas/assets';
const outDir = path.join(root, 'public', 'images');

const FILES = [
  ['flowers_review_customer_01.jpg', 'flowers_review_customer_01.jpg'],
  ['flowers_review_customer_02.jpg', 'flowers_review_customer_02.jpg'],
  ['flowers_review_customer_03.jpg', 'flowers_review_customer_03.jpg'],
  ['flowers_review_customer_04.jpg', 'flowers_review_customer_04.jpg'],
];

fs.mkdirSync(outDir, { recursive: true });
for (const [srcName, outName] of FILES) {
  const src = path.join(assets, srcName);
  const dest = path.join(outDir, outName);
  await sharp(src)
    .rotate()
    .resize({ width: 720, height: 960, fit: 'cover' })
    .jpeg({ quality: 78, mozjpeg: true, progressive: true })
    .toFile(dest);
  console.log('opt', outName, fs.statSync(dest).size);
}

const client = new ftp.Client(180000);
await client.access({
  host: process.env.FTP_FLOWERS_HOST || process.env.FTP_HOST,
  user: process.env.FTP_FLOWERS_USER || process.env.FTP_USER,
  password: process.env.FTP_FLOWERS_PASSWORD || process.env.FTP_PASSWORD,
  secure: false,
});
try {
  await client.ensureDir('/images');
  for (const [, outName] of FILES) {
    await client.uploadFrom(path.join(outDir, outName), `/images/${outName}`);
    console.log('ftp', outName);
  }
} finally {
  client.close();
}

const items = [
  {
    id: 'rev_fl_1',
    author: { en: 'Samasim Mohammed', ar: 'سماسم محمد' },
    city: { en: 'Makkah', ar: 'مكة المكرمة' },
    role: { en: 'Verified Customer', ar: 'عميلة موثقة' },
    productId: 'prod-fl-bq-01',
    productTitle: {
      en: 'Luxury Rose Bouquet with Juices & Arabic Card',
      ar: 'باقة ورد فاخرة مع عصائر وبطاقة عربية',
    },
    image: `${G}/images/flowers_review_customer_01.jpg?v=${v}`,
    rating: 5,
    fitRating: { en: 'Fresh & Beautiful', ar: 'طازج وجميل' },
    fabricScore: 'Natural Roses',
    dateLabel: { en: 'Verified Purchase · Recent', ar: 'شراء موثق · حديث' },
    quote: {
      en: 'Truly wonderful and responsive… they reply fast and deliver fast. God willing not the last time I order from you.',
      ar: 'رائعين جدا و متفاعلين..ويردون بسرعه و يوصلون بسرعه.. ان شاءالله مو اخر مرة اتعامل معاكم',
    },
    verifiedBadge: { en: 'Verified Makkah Order', ar: 'طلب موثق · مكة' },
    enabled: true,
  },
  {
    id: 'rev_fl_2',
    author: { en: 'Fatmah Alkhatib', ar: 'فاطمة الخطيب' },
    city: { en: 'Makkah · Jumum', ar: 'مكة · الجموم' },
    role: { en: 'Verified Customer', ar: 'عميلة موثقة' },
    productId: 'prod-fl-bq-12',
    productTitle: {
      en: 'Gift Basket with Coffee & White Roses',
      ar: 'سلة هدية بالقهوة والورود البيضاء',
    },
    image: `${G}/images/flowers_review_customer_02.jpg?v=${v}`,
    rating: 5,
    fitRating: { en: 'Perfect Hospitality Gift', ar: 'تقديمة ضيافة مثالية' },
    fabricScore: 'Roses + Coffee',
    dateLabel: { en: 'Verified Purchase · Recent', ar: 'شراء موثق · حديث' },
    quote: {
      en: 'Great service and fast replies with quick delivery. Not my last order — I will recommend you to my family.',
      ar: 'ذوق في التعامل و سرعه في الرد و توصيل سريع باذن الله مو اخر مرة اشتري من عندكم و راح اوصي عليكم وميلاتي و اخواني',
    },
    verifiedBadge: { en: 'Verified Jumum Order', ar: 'طلب موثق · الجموم' },
    enabled: true,
  },
  {
    id: 'rev_fl_3',
    author: { en: 'Sami Al-Khaldi', ar: 'سامي الخالدي' },
    city: { en: 'Makkah', ar: 'مكة المكرمة' },
    role: { en: 'Verified Customer', ar: 'عميل موثق' },
    productId: 'prod-fl-bq-15',
    productTitle: {
      en: 'Natural Red Baby Roses — Mikasa Wrap',
      ar: 'بيبي روز أحمر طبيعي مغلف بشال ميكاسا',
    },
    image: `${G}/images/flowers_review_customer_03.jpg?v=${v}`,
    rating: 5,
    fitRating: { en: 'Romantic Surprise', ar: 'مفاجأة رومانسية' },
    fabricScore: 'Baby Roses',
    dateLabel: { en: 'Verified Purchase · Recent', ar: 'شراء موثق · حديث' },
    quote: {
      en: 'First experience with the store and God willing it will not be the last. Keep going.',
      ar: 'اول تجربة من المتجر و ان شاء الله ماراح تكون اخر مرة موفقين ان شاء الله',
    },
    verifiedBadge: { en: 'Verified Makkah Order', ar: 'طلب موثق · مكة' },
    enabled: true,
  },
  {
    id: 'rev_fl_4',
    author: { en: 'Ahood Al-Hathli', ar: 'عهود الهذلي' },
    city: { en: 'Makkah', ar: 'مكة المكرمة' },
    role: { en: 'Verified Customer', ar: 'عميلة موثقة' },
    productId: 'prod-fl-bq-11',
    productTitle: {
      en: 'Gift Basket with Flowers, Fruit & Juice',
      ar: 'سلة هدايا بالزهور والفواكه والعصير',
    },
    image: `${G}/images/flowers_review_customer_04.jpg?v=${v}`,
    rating: 5,
    fitRating: { en: 'Fast Delivery', ar: 'توصيل سريع' },
    fabricScore: 'Flowers + Fruit',
    dateLabel: { en: 'Verified Purchase · Recent', ar: 'شراء موثق · حديث' },
    quote: {
      en: 'Thank you for the fast delivery and completing the gift beautifully.',
      ar: 'شكرا على سرعة التوصيل وانجاز الهدية',
    },
    verifiedBadge: { en: 'Verified Makkah Order', ar: 'طلب موثق · مكة' },
    enabled: true,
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

const [rows] = await c.query('SELECT id, settings FROM store_themes WHERE store_id = ? LIMIT 1', [
  STORE_ID,
]);
const settings =
  typeof rows[0].settings === 'string' ? JSON.parse(rows[0].settings) : rows[0].settings;

function patch(cfg) {
  const next = cfg && typeof cfg === 'object' ? structuredClone(cfg) : {};
  next.customerReviews = { enabled: true, items };
  return next;
}

settings.selia = settings.selia || {};
settings.selia.published = patch(settings.selia.published || {});
settings.selia.draft = patch(settings.selia.draft || settings.selia.published || {});
settings.selia.hasUnpublishedChanges = false;
settings.selia.publishedVersion = (Number(settings.selia.publishedVersion) || 1) + 1;
settings.draft = {
  ...(settings.draft && typeof settings.draft === 'object' ? settings.draft : {}),
  selia: structuredClone(settings.selia),
};

await c.query('UPDATE store_themes SET settings = ?, updated_at = ? WHERE id = ? AND store_id = ?', [
  JSON.stringify(settings),
  new Date().toISOString().slice(0, 19).replace('T', ' '),
  rows[0].id,
  STORE_ID,
]);

console.log(
  JSON.stringify(
    {
      ok: true,
      ver: settings.selia.publishedVersion,
      reviews: items.map((i) => ({ author: i.author.en, image: i.image })),
    },
    null,
    2,
  ),
);
await c.end();
