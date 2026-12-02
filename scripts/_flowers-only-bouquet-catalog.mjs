/**
 * Flowers store-1: keep ONLY the 14 FL-BQ products (Owner images).
 * Soft-hide all other products (is_active=0, status=draft) — no hard delete.
 * Refresh FL-BQ image_url to /images/flowers_fl-bq-XX.jpg
 */
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(root, '.env') });
dotenv.config({ path: path.join(root, 'apps/api/.env') });

const STORE_ID = 'store-1';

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

const [all] = await c.query(
  'SELECT id, sku, name, status, is_active, image_url FROM products WHERE store_id = ?',
  [STORE_ID],
);

const bq = all.filter((r) => String(r.sku || '').toUpperCase().startsWith('FL-BQ'));
const old = all.filter((r) => !String(r.sku || '').toUpperCase().startsWith('FL-BQ'));

console.log('before', { total: all.length, flbq: bq.length, old: old.length });

// Soft-hide old products (keep rows for orders history)
let hidden = 0;
for (const p of old) {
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
  // Clear old images so they never decorate storefront if a query leaks drafts
  if (cols.image_url) {
    sets.push('image_url = ?');
    vals.push('');
  }
  if (cols.gallery_urls) {
    sets.push('gallery_urls = ?');
    vals.push(JSON.stringify([]));
  }
  if (cols.updated_at) {
    sets.push('updated_at = ?');
    vals.push(new Date().toISOString().slice(0, 19).replace('T', ' '));
  }
  if (sets.length === 0) continue;
  vals.push(p.id, STORE_ID);
  await c.query(`UPDATE products SET ${sets.join(', ')} WHERE id = ? AND store_id = ?`, vals);
  hidden += 1;
}

// Ensure FL-BQ images + published
let refreshed = 0;
for (const p of bq) {
  const m = String(p.sku || '').match(/FL-BQ-(\d+)/i);
  const n = m ? String(Number(m[1])).padStart(2, '0') : null;
  if (!n) continue;
  const image = `/images/flowers_fl-bq-${n}.jpg`;
  const sets = [];
  const vals = [];
  if (cols.image_url) {
    sets.push('image_url = ?');
    vals.push(image);
  }
  if (cols.gallery_urls) {
    sets.push('gallery_urls = ?');
    vals.push(JSON.stringify([image]));
  }
  if (cols.is_active) {
    sets.push('is_active = ?');
    vals.push(1);
  }
  if (cols.status) {
    sets.push('status = ?');
    vals.push('published');
  }
  if (cols.image_version) {
    sets.push('image_version = ?');
    vals.push(String(Math.floor(Date.now() / 1000)));
  }
  if (cols.updated_at) {
    sets.push('updated_at = ?');
    vals.push(new Date().toISOString().slice(0, 19).replace('T', ' '));
  }
  vals.push(p.id, STORE_ID);
  await c.query(`UPDATE products SET ${sets.join(', ')} WHERE id = ? AND store_id = ?`, vals);
  refreshed += 1;
}

const [after] = await c.query(
  `SELECT
     SUM(CASE WHEN sku LIKE 'FL-BQ-%' AND is_active=1 THEN 1 ELSE 0 END) AS live_bq,
     SUM(CASE WHEN (sku NOT LIKE 'FL-BQ-%' OR sku IS NULL) AND is_active=1 THEN 1 ELSE 0 END) AS live_old,
     COUNT(*) AS total
   FROM products WHERE store_id = ?`,
  [STORE_ID],
);

try {
  await c.query('UPDATE stores SET products_count = ? WHERE id = ?', [Number(after[0].live_bq) || 14, STORE_ID]);
} catch {
  /* optional */
}

console.log(
  JSON.stringify(
    {
      ok: true,
      store_id: STORE_ID,
      old_hidden: hidden,
      bq_refreshed: refreshed,
      after: after[0],
    },
    null,
    2,
  ),
);

await c.end();
