import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PACK = path.join(ROOT, 'data/pptx-studio-pack');

function loadEnvFile(p) {
  if (!fs.existsSync(p)) return {};
  const out = {};
  for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const i = t.indexOf('=');
    if (i < 0) continue;
    let v = t.slice(i + 1).trim();
    if (
      (v.startsWith('"') && v.endsWith('"')) ||
      (v.startsWith("'") && v.endsWith("'"))
    ) {
      v = v.slice(1, -1);
    }
    out[t.slice(0, i).trim()] = v;
  }
  return out;
}

const index = JSON.parse(fs.readFileSync(path.join(PACK, 'index.json'), 'utf8'));
console.log('PACK_ITEMS', index.items.length);

for (const item of index.items) {
  const pack = JSON.parse(fs.readFileSync(path.join(PACK, item.file), 'utf8'));
  const layers = Array.isArray(pack.layers) ? pack.layers : [];
  const types = {};
  const fonts = new Set();
  let emptyImg = 0;
  let emptyText = 0;
  for (const L of layers) {
    const t = String(L.type || L.kind || 'unknown');
    types[t] = (types[t] || 0) + 1;
    if (L.fontFamily) fonts.add(String(L.fontFamily));
    if (t.includes('image')) {
      const src = String(L.src || L.url || L.imageUrl || L.dataUrl || '');
      if (!src) emptyImg += 1;
    }
    if (t.includes('text') || t === 'headline' || t === 'custom_text') {
      if (!String(L.text || '').trim()) emptyText += 1;
    }
  }
  const ok =
    layers.length > 0 &&
    emptyImg === 0 &&
    Boolean(pack.previewDataUrl) &&
    (types.image || 0) + (types.shape || 0) + (types.headline || 0) + (types.custom_text || 0) > 0;
  console.log('---');
  console.log('OK?', ok ? 'YES' : 'NO');
  console.log('name:', pack.name);
  console.log('size:', `${pack.width}x${pack.height}`, 'layers:', layers.length);
  console.log('types:', JSON.stringify(types));
  console.log('fonts:', [...fonts].join(' | ') || '(none on layers)');
  console.log('preview:', pack.previewDataUrl ? 'YES' : 'NO', 'emptyImg:', emptyImg, 'emptyText:', emptyText);
}

const env = {
  ...loadEnvFile(path.join(ROOT, '.env')),
  ...loadEnvFile(path.join(ROOT, 'apps/api/.env')),
};
const mysql = require('mysql2/promise');
const conn = await mysql.createConnection({
  host: env.DB_HOST || env.MYSQL_HOST,
  user: env.DB_USERNAME || env.DB_USER || env.MYSQL_USER,
  password: env.DB_PASSWORD || env.MYSQL_PASSWORD || '',
  database: env.DB_DATABASE || env.MYSQL_DATABASE,
  port: Number(env.DB_PORT || 3306),
});

const [byStore] = await conn.query(
  `SELECT store_id, COUNT(*) AS c
   FROM store_studio_designs
   WHERE id LIKE 'dsd-pptx-%'
   GROUP BY store_id
   ORDER BY store_id`,
);
console.log('---DB---');
for (const r of byStore) console.log(r.store_id, 'rows=', r.c);

const [coffee] = await conn.query(
  `SELECT title, JSON_LENGTH(JSON_EXTRACT(design_json, '$.layers')) AS lc
   FROM store_studio_designs
   WHERE id LIKE 'dsd-pptx-%' AND store_id = 'store-coffee'
   ORDER BY title`,
);
console.log('COFFEE:');
for (const r of coffee) console.log(`  layers=${r.lc}  ${String(r.title).slice(0, 60)}`);

await conn.end();
console.log('VERIFY_DONE');
