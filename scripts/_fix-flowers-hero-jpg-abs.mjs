/**
 * Force Flowers hero slides to absolute giftshop JPG URLs (local Vite returns HTML for /images/*.jpg).
 */
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(root, '.env') });
dotenv.config({ path: path.join(root, 'apps/api/.env') });

const STORE_ID = 'store-1';
const ORIGIN = 'https://giftshop-sa.com';
const v = String(Math.floor(Date.now() / 1000));

function fix(u) {
  if (!u) return u;
  let x = String(u).trim();
  x = x.replace(/[?&]v=[^&]*/g, '').replace(/\?$/, '');
  x = x.replace(/\.webp$/i, '.jpg');
  if (x.startsWith('/images/')) x = ORIGIN + x;
  x = x.replace('https://mieraf-ksa.com/images/', `${ORIGIN}/images/`);
  const m = x.match(/flowers_slider_ai_0(\d+)\.(jpg|webp)/i);
  if (m) x = `${ORIGIN}/images/flowers_slider_ai_0${m[1]}.jpg`;
  return `${x}?v=${v}`;
}

const bump = (slides) =>
  (slides || []).map((sl) => ({
    ...sl,
    desktopImage: fix(sl.desktopImage),
    mobileImage: fix(sl.mobileImage || sl.desktopImage),
  }));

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
const s =
  typeof rows[0].settings === 'string' ? JSON.parse(rows[0].settings) : rows[0].settings;

s.selia.published.hero.slides = bump(s.selia.published.hero.slides);
s.selia.draft.hero.slides = bump(s.selia.draft.hero.slides);
s.hero.slides = bump(s.hero.slides);
s.draft = {
  ...(s.draft || {}),
  selia: structuredClone(s.selia),
  hero: structuredClone(s.hero),
};

await c.query('UPDATE store_themes SET settings = ?, updated_at = ? WHERE id = ? AND store_id = ?', [
  JSON.stringify(s),
  new Date().toISOString().slice(0, 19).replace('T', ' '),
  rows[0].id,
  STORE_ID,
]);

console.log(JSON.stringify(s.selia.published.hero.slides.map((x) => x.desktopImage), null, 2));
await c.end();
