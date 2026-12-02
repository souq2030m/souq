/**
 * Add 14 bouquet gift products from ../flowersproducutsimg to store-1 (Flowers).
 * - Compress PNG → JPG in public/images
 * - FTP upload images to flowers Hostinger
 * - Upload + run one-shot PHP seeder on flowers (local MySQL)
 *
 * Usage: node scripts/_seed-flowers-bouquet-products.mjs
 */
import * as ftp from 'basic-ftp';
import dotenv from 'dotenv';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
dotenv.config({ path: path.join(root, '.env') });

const SRC_DIR = path.resolve(root, '..', 'flowersproducutsimg');
const OUT_DIR = path.join(root, 'public', 'images');
const STORE_ID = 'store-1';

/** Even 3-row split: 5 + 5 + 4 (Selia StackedProductShowcases). */
const PRODUCTS = [
  // Row 01 — Top Selling
  {
    row: 1,
    file: 'باقة ورد فاخرة مع عصائر وبطاقة عربية.png',
    slug: 'luxury-rose-juices-arabic-card',
    sku: 'FL-BQ-01',
    name: 'Luxury Rose Bouquet with Juices & Arabic Card',
    name_ar: 'باقة ورد فاخرة مع عصائر وبطاقة عربية',
    price: 289,
    original: 349,
    featured: true,
  },
  {
    row: 1,
    file: 'باقة ورد فاخرة مع مشروبات وفنجان هدية.png',
    slug: 'luxury-rose-drinks-gift-cup',
    sku: 'FL-BQ-02',
    name: 'Luxury Rose Bouquet with Drinks & Gift Cup',
    name_ar: 'باقة ورد فاخرة مع مشروبات وفنجان هدية',
    price: 279,
    original: 339,
    featured: true,
  },
  {
    row: 1,
    file: 'باقة ورود ومشروبات رومانسية.png',
    slug: 'romantic-roses-drinks',
    sku: 'FL-BQ-03',
    name: 'Romantic Roses Bouquet with Drinks',
    name_ar: 'باقة ورود ومشروبات رومانسية',
    price: 259,
    original: 319,
    featured: true,
  },
  {
    row: 1,
    file: 'بوكيه ورد أحمر مع مشروبات مميزة.png',
    slug: 'red-rose-specialty-drinks',
    sku: 'FL-BQ-04',
    name: 'Red Rose Bouquet with Specialty Drinks',
    name_ar: 'بوكيه ورد أحمر مع مشروبات مميزة',
    price: 249,
    original: 299,
    featured: true,
  },
  {
    row: 1,
    file: 'باقة ورد وعصائر فاخرة.png',
    slug: 'rose-premium-juices',
    sku: 'FL-BQ-05',
    name: 'Rose Bouquet with Premium Juices',
    name_ar: 'باقة ورد وعصائر فاخرة',
    price: 239,
    original: 289,
    featured: true,
  },
  // Row 02 — New Arrivals
  {
    row: 2,
    file: 'باقة ورد وزجاجة عصير مشمشي.png',
    slug: 'rose-apricot-juice',
    sku: 'FL-BQ-06',
    name: 'Rose Bouquet with Apricot Juice',
    name_ar: 'باقة ورد وزجاجة عصير مشمشي',
    price: 199,
    original: 249,
    featured: false,
  },
  {
    row: 2,
    file: 'باقة ورد وعصير بلمسة أنيقة.png',
    slug: 'rose-juice-elegant-touch',
    sku: 'FL-BQ-07',
    name: 'Rose Bouquet with Juice — Elegant Touch',
    name_ar: 'باقة ورد وعصير بلمسة أنيقة',
    price: 209,
    original: 259,
    featured: false,
  },
  {
    row: 2,
    file: 'تنسيق هدايا بالورود والفواكه.png',
    slug: 'gift-arrangement-roses-fruit',
    sku: 'FL-BQ-08',
    name: 'Gift Arrangement with Roses & Fruit',
    name_ar: 'تنسيق هدايا بالورود والفواكه',
    price: 269,
    original: 329,
    featured: false,
  },
  {
    row: 2,
    file: 'تنسيق ورود صفراء مع عصير ودواء vel.png',
    slug: 'yellow-roses-juice-wellness',
    sku: 'FL-BQ-09',
    name: 'Yellow Roses with Juice & Wellness',
    name_ar: 'تنسيق ورود صفراء مع عصير ودواء',
    price: 229,
    original: 279,
    featured: false,
  },
  {
    row: 2,
    file: 'باقة ورود وهدايا للشفاء العاجل.png',
    slug: 'get-well-roses-gifts',
    sku: 'FL-BQ-10',
    name: 'Get-Well Roses Bouquet with Gifts',
    name_ar: 'باقة ورود وهدايا للشفاء العاجل',
    price: 249,
    original: 309,
    featured: false,
  },
  // Row 03 — Deals / baskets
  {
    row: 3,
    file: 'سلة هدايا بالزهور والفواكه والعصير.png',
    slug: 'gift-basket-flowers-fruit-juice',
    sku: 'FL-BQ-11',
    name: 'Gift Basket with Flowers, Fruit & Juice',
    name_ar: 'سلة هدايا بالزهور والفواكه والعصير',
    price: 299,
    original: 369,
    featured: false,
  },
  {
    row: 3,
    file: 'سلة هدية بالقهوة والورود البيضاء.png',
    slug: 'gift-basket-coffee-white-roses',
    sku: 'FL-BQ-12',
    name: 'Gift Basket with Coffee & White Roses',
    name_ar: 'سلة هدية بالقهوة والورود البيضاء',
    price: 279,
    original: 339,
    featured: false,
  },
  {
    row: 3,
    file: 'صندوق هدايا فاخر بالفواكه والزهور.png',
    slug: 'luxury-gift-box-fruit-flowers',
    sku: 'FL-BQ-13',
    name: 'Luxury Gift Box with Fruit & Flowers',
    name_ar: 'صندوق هدايا فاخر بالفواكه والزهور',
    price: 319,
    original: 399,
    featured: true,
  },
  {
    row: 3,
    file: 'هدية صباحية بالفواكه والورد.png',
    slug: 'morning-gift-fruit-roses',
    sku: 'FL-BQ-14',
    name: 'Morning Gift with Fruit & Roses',
    name_ar: 'هدية صباحية بالفواكه والورد',
    price: 219,
    original: 269,
    featured: false,
  },
];

function outName(sku) {
  return `flowers_${sku.toLowerCase().replace(/_/g, '-')}.jpg`;
}

async function compressAll() {
  if (!fs.existsSync(SRC_DIR)) {
    throw new Error(`Source folder missing: ${SRC_DIR}`);
  }
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const results = [];
  for (const p of PRODUCTS) {
    const src = path.join(SRC_DIR, p.file);
    if (!fs.existsSync(src)) throw new Error(`Missing image: ${p.file}`);
    const destName = outName(p.sku);
    const dest = path.join(OUT_DIR, destName);
    await sharp(src)
      .rotate()
      .resize({ width: 1400, height: 1400, fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 82, mozjpeg: true })
      .toFile(dest);
    const st = fs.statSync(dest);
    results.push({ ...p, image: `/images/${destName}`, bytes: st.size });
    console.log('✓ compress', destName, `${Math.round(st.size / 1024)}KB`);
  }
  return results;
}

async function ftpUploadImages(rows) {
  const client = new ftp.Client(180000);
  client.ftp.verbose = false;
  await client.access({
    host: process.env.FTP_FLOWERS_HOST || process.env.FTP_HOST,
    user: process.env.FTP_FLOWERS_USER || process.env.FTP_USER,
    password: process.env.FTP_FLOWERS_PASSWORD || process.env.FTP_PASSWORD,
    secure: false,
  });
  try {
    await client.ensureDir('/images');
    for (const r of rows) {
      const local = path.join(OUT_DIR, path.basename(r.image));
      await client.uploadFrom(local, `/images/${path.basename(r.image)}`);
      console.log('✓ ftp', path.basename(r.image));
    }
  } finally {
    client.close();
  }
}

function buildPayload(rows) {
  return rows.map((r, i) => ({
    id: `prod-fl-bq-${String(i + 1).padStart(2, '0')}`,
    sku: r.sku,
    slug: r.slug,
    name: r.name,
    name_ar: r.name_ar,
    price: r.price,
    original_price: r.original,
    image: r.image,
    is_featured: r.featured ? 1 : 0,
    row: r.row,
    sort_order: r.row * 100 + (i + 1),
  }));
}

async function ftpAccess() {
  const client = new ftp.Client(180000);
  client.ftp.verbose = false;
  await client.access({
    host: process.env.FTP_FLOWERS_HOST || process.env.FTP_HOST,
    user: process.env.FTP_FLOWERS_USER || process.env.FTP_USER,
    password: process.env.FTP_FLOWERS_PASSWORD || process.env.FTP_PASSWORD,
    secure: false,
  });
  return client;
}

async function uploadAndRunSeeder(rows) {
  const localPhp = path.join(root, 'scripts', '_tmp_seed_flowers_bouquets.php');
  const localJson = path.join(root, 'scripts', '_tmp_seed_flowers_bouquets.json');
  fs.writeFileSync(localJson, JSON.stringify(buildPayload(rows), null, 0), 'utf8');

  const client = await ftpAccess();
  try {
    await client.uploadFrom(localPhp, '/_tmp_seed_flowers_bouquets.php');
    await client.uploadFrom(localJson, '/_tmp_seed_flowers_bouquets.json');
    console.log('✓ uploaded seeder + json');
  } finally {
    client.close();
  }

  const url = `https://giftshop-sa.com/_tmp_seed_flowers_bouquets.php?token=fl-bq-seed-2026-12`;
  const res = await fetch(url, { redirect: 'follow' });
  const text = await res.text();
  console.log('seeder HTTP', res.status);
  console.log(text.slice(0, 2500));

  const client2 = await ftpAccess();
  try {
    for (const remote of ['/_tmp_seed_flowers_bouquets.php', '/_tmp_seed_flowers_bouquets.json']) {
      try {
        await client2.remove(remote);
      } catch (e) {
        console.warn('cleanup warn', remote, e.message || e);
      }
    }
    console.log('✓ removed remote seeder files');
  } finally {
    client2.close();
  }
  try {
    fs.unlinkSync(localJson);
  } catch {}

  return text;
}

async function main() {
  console.log('SRC', SRC_DIR);
  const rows = await compressAll();
  console.log('Uploading', rows.length, 'images…');
  await ftpUploadImages(rows);
  console.log('Seeding MySQL via flowers host…');
  await uploadAndRunSeeder(rows);
  console.log('DONE');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
