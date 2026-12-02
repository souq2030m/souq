/**
 * Flowers store-1: Arch Gallery trust cards → flower AI images + Makkah copy.
 * Absolute giftshop JPG URLs (local Vite /images SPA-fallback safe).
 *
 * Usage: node scripts/_patch-flowers-trust-arch-images.mjs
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
const ORIGIN = 'https://giftshop-sa.com';
const v = String(Math.floor(Date.now() / 1000));
const assetsDir =
  'C:/Users/saad/.grok/agent-host-daemon/projects/D-sueman-unityteck-multi-store-e-commerce-saas-unityteck-multi-store-e-commerce-saas/assets';
const outDir = path.join(root, 'public', 'images');

const CARDS = [
  {
    id: 'trust_shipping',
    src: 'flowers_trust_01_shipping.jpg',
    out: 'flowers_trust_arch_01.jpg',
    title: { en: 'Fast Shipping', ar: 'توصيل سريع' },
    desc: {
      en: 'Same-day Makkah & Jumum flower gift delivery on eligible orders',
      ar: 'توصيل ورد وهدايا في مكة والجموم في نفس اليوم للطلبات المؤهلة',
    },
    meta: { en: 'Makkah · Jumum · Same Day', ar: 'مكة · الجموم · نفس اليوم' },
  },
  {
    id: 'trust_payment',
    src: 'flowers_trust_02_payment.jpg',
    out: 'flowers_trust_arch_02.jpg',
    title: { en: 'Secure Payment', ar: 'دفع آمن' },
    desc: {
      en: 'Mada, Apple Pay, cards & Tabby / Tamara installments when enabled',
      ar: 'مدى وأبل باي والبطاقات وتقسيط تابي وتمارا عند التفعيل',
    },
    meta: { en: 'Mada · Apple Pay · Tabby', ar: 'مدى · أبل باي · تابي' },
  },
  {
    id: 'trust_returns',
    src: 'flowers_trust_03_returns.jpg',
    out: 'flowers_trust_arch_03.jpg',
    title: { en: 'Easy Returns', ar: 'استرجاع سهل' },
    desc: {
      en: 'Freshness guarantee — contact us on WhatsApp for order care',
      ar: 'ضمان جودة وتنسيق — تواصلوا واتساب لرعاية طلبكم',
    },
    meta: { en: 'Freshness Care · WhatsApp', ar: 'جودة الطازج · واتساب' },
  },
  {
    id: 'trust_support',
    src: 'flowers_trust_04_support.jpg',
    out: 'flowers_trust_arch_04.jpg',
    title: { en: '24/7 Support', ar: 'دعم على مدار الساعة' },
    desc: {
      en: 'Arabic & English flower gift help via WhatsApp concierge',
      ar: 'مساعدة هدايا الورود بالعربية والإنجليزية عبر واتساب',
    },
    meta: { en: 'WhatsApp · AR/EN Help', ar: 'واتساب · عربي / إنجليزي' },
  },
  {
    id: 'trust_offers',
    src: 'flowers_trust_05_offers.jpg',
    out: 'flowers_trust_arch_05.jpg',
    title: { en: 'Exclusive Offers', ar: 'عروض حصرية' },
    desc: {
      en: 'Seasonal bouquet deals, gift wrap & loyalty flower rewards',
      ar: 'عروض باقات موسمية وتغليف هدايا ومكافآت الولاء',
    },
    meta: { en: 'VIP Bouquets · Gift Wrap', ar: 'باقات VIP · تغليف هدايا' },
  },
];

fs.mkdirSync(outDir, { recursive: true });
const uploaded = [];

for (const card of CARDS) {
  const src = path.join(assetsDir, card.src);
  if (!fs.existsSync(src)) throw new Error(`Missing AI asset: ${src}`);
  const dest = path.join(outDir, card.out);
  await sharp(src)
    .rotate()
    .resize({ width: 720, height: 960, fit: 'cover' })
    .jpeg({ quality: 78, mozjpeg: true, progressive: true })
    .toFile(dest);
  const webp = path.join(outDir, card.out.replace(/\.jpg$/i, '.webp'));
  await sharp(src)
    .rotate()
    .resize({ width: 720, height: 960, fit: 'cover' })
    .webp({ quality: 72 })
    .toFile(webp);
  console.log('opt', card.out, fs.statSync(dest).size, 'webp', fs.statSync(webp).size);
  uploaded.push(card.out, path.basename(webp));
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
  for (const name of uploaded) {
    await client.uploadFrom(path.join(outDir, name), `/images/${name}`);
    console.log('ftp', name);
  }
} finally {
  client.close();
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

const nextItems = CARDS.map((card) => ({
  id: card.id,
  icon:
    card.id === 'trust_shipping'
      ? 'truck'
      : card.id === 'trust_payment'
        ? 'shield'
        : card.id === 'trust_returns'
          ? 'box'
          : card.id === 'trust_support'
            ? 'headset'
            : 'gift',
  title: card.title,
  desc: card.desc,
  meta: card.meta,
  image: `${ORIGIN}/images/${card.out}?v=${v}`,
  enabled: true,
}));

function patchTrust(cfg) {
  const next = cfg && typeof cfg === 'object' ? structuredClone(cfg) : {};
  if (!next.trustStrip) next.trustStrip = {};
  next.trustStrip.enabled = true;
  next.trustStrip.selectedTemplate = 'trust_arch_cards';
  next.trustStrip.heading = {
    en: 'Shop with Confidence',
    ar: 'تسوق بكل ثقة',
  };
  next.trustStrip.subtitle = {
    en: 'Fresh flowers, secure pay & Makkah gift delivery you can trust.',
    ar: 'ورود طازجة ودفع آمن وتوصيل هدايا مكة تثق به.',
  };
  next.trustStrip.items = nextItems;
  return next;
}

settings.selia = settings.selia || {};
settings.selia.published = patchTrust(settings.selia.published || settings.selia.draft || {});
settings.selia.draft = patchTrust(settings.selia.draft || settings.selia.published || {});
settings.selia.hasUnpublishedChanges = false;
settings.selia.publishedVersion = (Number(settings.selia.publishedVersion) || 1) + 1;

// Keep draft overlay in sync (API merges settings.draft over base)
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
      ver: settings.selia.publishedVersion,
      items: nextItems.map((i) => ({ id: i.id, title: i.title.en, image: i.image })),
    },
    null,
    2,
  ),
);

await c.end();
