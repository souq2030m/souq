/**
 * HiBrew KSA Coffee Store (`store-coffee`) ONLY — strict store_id isolation.
 * - Updates store logo to new custom HiBrew KSA logo (`/images/hibrew_ksa_logo_dark.svg`)
 * - Seeds 6 coffee categories with verified high-res images
 * - Seeds 15 active published coffee products (5 + 5 + 5 across 3 homepage showcase designs)
 * - Soft-archives old 0 SAR / test coffee rows (preserves order history)
 *
 * Usage: node scripts/_seed-coffee-full-catalog.mjs
 */
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(root, '.env') });
dotenv.config({ path: path.join(root, 'apps/api/.env') });

const STORE_ID = 'store-coffee';
const NEW_LOGO_DARK = '/images/hibrew_ksa_logo_dark.png';

const CATEGORIES = [
  {
    id: 'cat-hb-cabinets',
    name: 'Luxury Coffee Cabinets & Stations',
    name_ar: 'دواليب وأركان القهوة الفاخرة',
    slug: 'cabinets',
    image_url: '/images/hero_coffee_corner_cabinet_1791217199146.webp',
    sort_order: 1,
  },
  {
    id: 'cat-hb-espresso',
    name: 'Espresso Machines',
    name_ar: 'مكائن الإسبريسو الاحترافية',
    slug: 'espresso-machines',
    image_url: '/images/hero_hibrew_espresso_1791217182679.webp',
    sort_order: 2,
  },
  {
    id: 'cat-hb-grinders',
    name: 'Coffee Grinders & Mills',
    name_ar: 'مطاحن القهوة المختصة',
    slug: 'coffee-grinders',
    image_url: '/images/coffee_grinder_mill_banner_1791218928342.webp',
    sort_order: 3,
  },
  {
    id: 'cat-hb-pourover',
    name: 'Pour-Over & Drip Brewers',
    name_ar: 'أدوات الترشيح والتقطير',
    slug: 'pour-over-brewers',
    image_url: '/images/saudi_national_day_coffee_hero_1791364192381.webp',
    sort_order: 4,
  },
  {
    id: 'cat-hb-barista',
    name: 'Barista Tools & Accessories',
    name_ar: 'أدوات وإكسسوارات الباريستا',
    slug: 'barista-tools',
    image_url: '/images/coffee_barista_accessories_set_1791219198302.webp',
    sort_order: 5,
  },
  {
    id: 'cat-hb-cups',
    name: 'Specialty Cups & Gift Sets',
    name_ar: 'الأكواب وأطقم الضيافة',
    slug: 'cups-gift-sets',
    image_url: '/images/product_ceramic_cups_set_1791217230149.webp',
    sort_order: 6,
  },
];

/**
 * 15 products ordered into 3 crisp groups of 5 (5 + 5 + 5) for the 3 homepage designs:
 * - Slice 1 (newest 5): Luxury Coffee Cabinets & Stations
 * - Slice 2 (middle 5): Flagship Espresso Machines & Grinders
 * - Slice 3 (deals 5): Pour-Over, Barista Tools & Specialty Ceramic Cups
 */
const PRODUCTS = [
  // === GROUP 1 (Design 01 — Top Selling Horizontal Carousel) ===
  {
    id: 'hb-almari-fluted-oak',
    sku: 'HB-ALM-OAK-01',
    slug: 'riyadh-fluted-oak-coffee-almari',
    category_id: 'cat-hb-cabinets',
    name: 'Riyadh Fluted Oak Coffee Almari',
    name_ar: 'دولاب قهوة بلوط محزّز للرياض',
    subtitle: 'American fluted oak · sintered stone top · hidden power track',
    subtitle_ar: 'بلوط أمريكي محزّز · سطح حجر ملبّد · توصيل كهرباء مخفي',
    description: 'Handcrafted fluted American oak coffee almari tailored for modern Saudi homes and majlis lounges. Features sintered stone worktop, soft-close drawers, espresso niche, and concealed power track.',
    price: 2890,
    original_price: 3290,
    stock: 14,
    is_featured: 1,
    brand: 'HiBrew KSA',
    badge: 'الأكثر مبيعاً',
    badge_en: 'Best Seller',
    image_url: '/images/ksa_almari_fluted_oak.png',
    gallery_urls: ['/images/ksa_almari_fluted_oak.png', '/images/coffee_corner_luxury_station_1791219182840.webp'],
  },
  {
    id: 'hb-almari-dual-door-villa',
    sku: 'HB-ALM-VIL-05',
    slug: 'ksa-dual-door-villa-coffee-almari',
    category_id: 'cat-hb-cabinets',
    name: 'KSA Dual-Door Villa Coffee Almari',
    name_ar: 'دولاب قهوة فاخر ببابين للفلل',
    subtitle: 'Full villa hospitality bar · dual-door storage · warm LED cove',
    subtitle_ar: 'ركن ضيافة متكامل للفلل · تخزين مزدوج · إضاءة LED دافئة',
    description: 'Statement dual-door villa coffee cabinet engineered for full espresso machine and grinder setups, featuring warm recessed ambient lighting and scratch-resistant marble worktop.',
    price: 3490,
    original_price: 3990,
    stock: 9,
    is_featured: 1,
    brand: 'HiBrew KSA',
    badge: 'فاخر للفلل',
    badge_en: 'Villa Edition',
    image_url: '/images/ksa_almari_dual_door_villa.png',
    gallery_urls: ['/images/ksa_almari_dual_door_villa.png', '/images/hero_coffee_corner_cabinet_1791217199146.webp'],
  },
  {
    id: 'hb-almari-najdi-heritage',
    sku: 'HB-ALM-NJD-04',
    slug: 'najdi-heritage-walnut-coffee-station',
    category_id: 'cat-hb-cabinets',
    name: 'Najdi Heritage Walnut Coffee Station',
    name_ar: 'ركن قهوة خشب الجوز التراثي النجدي',
    subtitle: 'Rich walnut veneer · brushed brass accents · majlis ready',
    subtitle_ar: 'خشب جوز فاخر · لمسات نحاسية · تصميم يليق بالمجلس السعودي',
    description: 'Inspired by Najdi architectural warmth, this walnut coffee station pairs classic geometric detailing with modern barista ergonomics and ample mug and bean storage.',
    price: 3190,
    original_price: 3590,
    stock: 11,
    is_featured: 1,
    brand: 'HiBrew KSA',
    badge: 'إصدار نجدي',
    badge_en: 'Heritage Craft',
    image_url: '/images/ksa_almari_najdi_heritage.png',
    gallery_urls: ['/images/ksa_almari_najdi_heritage.png', '/images/ramadan_coffee_corner_hero_1791364235712.webp'],
  },
  {
    id: 'hb-almari-white-marble',
    sku: 'HB-ALM-MRB-02',
    slug: 'jeddah-black-gold-coffee-almari',
    category_id: 'cat-hb-cabinets',
    name: 'Jeddah Black Gold Coffee Almari',
    name_ar: 'دولاب قهوة جدة أسود وذهبي فاخر',
    subtitle: 'Matte obsidian finish · brushed gold trim · marble surface',
    subtitle_ar: 'تشطيب أسود مطفي · إطارات ذهبية · سطح رخامي فاخر',
    description: 'Contemporary matte black and champagne gold coffee almari built for sleek Jeddah apartments and executive offices, complete with cable management and cup shelves.',
    price: 2490,
    original_price: 2790,
    stock: 16,
    is_featured: 1,
    brand: 'HiBrew KSA',
    badge: 'تصميم عصري',
    badge_en: 'Modern Gold',
    image_url: '/images/ksa_almari_black_gold.png',
    gallery_urls: ['/images/ksa_almari_black_gold.png', '/images/ksa_almari_white_marble.png'],
  },
  {
    id: 'hb-almari-makkah-corner',
    sku: 'HB-ALM-MKK-03',
    slug: 'makkah-compact-corner-coffee-almari',
    category_id: 'cat-hb-cabinets',
    name: 'Makkah Compact Corner Coffee Almari',
    name_ar: 'دولاب ركن القهوة المدمج مكة',
    subtitle: 'Space-saving 90cm width · warm oak & travertine finish',
    subtitle_ar: 'عرض مدمج 90 سم · بلوط دافئ وسطح ترافرتين أنيق',
    description: 'Compact luxury coffee corner cabinet designed to elevate smaller living rooms and suites without sacrificing espresso machine workspace or hidden capsule drawers.',
    price: 1990,
    original_price: 2290,
    stock: 18,
    is_featured: 1,
    brand: 'HiBrew KSA',
    badge: 'مقاس مدمج',
    badge_en: 'Compact Luxe',
    image_url: '/images/ksa_almari_makkah_corner.png',
    gallery_urls: ['/images/ksa_almari_makkah_corner.png', '/images/ksa_almari_golden.png'],
  },

  // === GROUP 2 (Design 02 — New Arrivals Pastel Cards) ===
  {
    id: 'hb-mach-h7a-pro',
    sku: 'HB-MCH-H7A-06',
    slug: 'hibrew-h7a-dual-boiler-espresso-machine',
    category_id: 'cat-hb-espresso',
    name: 'HiBrew H7A Dual-Boiler Espresso Machine',
    name_ar: 'ماكينة إسبريسو هاي برو H7A غلاية مزدوجة',
    subtitle: 'PID temperature control · dual pressure gauges · 58mm commercial group',
    subtitle_ar: 'تحكم حراري PID · عدادات ضغط مزدوجة · بورتافلتر 58 مم',
    description: 'Flagship stainless steel dual-boiler espresso machine with walnut portafilter handle, digital PID shot timer, and commercial dry-steam wand for café-grade lattes at home.',
    price: 2650,
    original_price: 3150,
    stock: 12,
    is_featured: 1,
    brand: 'HiBrew',
    badge: 'وصل حديثاً',
    badge_en: 'New Arrival',
    image_url: '/images/hibrew_h7a_flagship_machine.png',
    gallery_urls: ['/images/hibrew_h7a_flagship_machine.png', '/images/hibrew_barista_pro_details_showcase_1791364980884.webp'],
  },
  {
    id: 'hb-mach-h10a-barista',
    sku: 'HB-MCH-H10A-07',
    slug: 'hibrew-h10a-semi-automatic-espresso-machine',
    category_id: 'cat-hb-espresso',
    name: 'HiBrew H10A PID Semi-Automatic Espresso',
    name_ar: 'ماكينة إسبريسو هاي برو H10A نصف أوتوماتيك',
    subtitle: '20-Bar Italian pump · pre-infusion · programmable cup volume',
    subtitle_ar: 'مضخة إيطالية 20 بار · ترطيب مسبق · برمجة حجم الكوب',
    description: 'Precision semi-automatic espresso machine with adjustable extraction temperature, pre-infusion control, and brushed steel chassis built for everyday home baristas.',
    price: 1390,
    original_price: 1690,
    stock: 22,
    is_featured: 1,
    brand: 'HiBrew',
    badge: 'الأكثر طلباً',
    badge_en: 'Top Rated',
    image_url: '/images/hibrew_espresso_cutout.png',
    gallery_urls: ['/images/hibrew_espresso_cutout.png', '/images/coffee_hero_flagship_machine_1791218907782.webp'],
  },
  {
    id: 'hb-mach-h4a-portable',
    sku: 'HB-MCH-H4A-08',
    slug: 'hibrew-h4a-portable-3in1-espresso-maker',
    category_id: 'cat-hb-espresso',
    name: 'HiBrew H4A Portable 3-in-1 Espresso Maker',
    name_ar: 'ماكينة إسبريسو متنقلة 3 في 1 هاي برو H4A',
    subtitle: 'Travel & car ready · Nespresso, Dolce Gusto & ground coffee',
    subtitle_ar: 'مثالية للسفر والسيارة · تدعم الكبسولات والبن المطحون',
    description: 'Ultra-compact 15-bar portable espresso maker with USB/car adapter heating. Brew rich crema espresso anywhere across road trips, desert camps, or office desks.',
    price: 449,
    original_price: 549,
    stock: 35,
    is_featured: 0,
    brand: 'HiBrew',
    badge: 'للسفر والرحلات',
    badge_en: 'Travel Pick',
    image_url: '/images/hibrew_h4a_portable_cutout.png',
    gallery_urls: ['/images/hibrew_h4a_portable_cutout.png', '/images/hero_multicapsule_portable_1791217213863.webp'],
  },
  {
    id: 'hb-grinder-g5-conical',
    sku: 'HB-GRD-G5-09',
    slug: 'hibrew-g5-precision-conical-burr-grinder',
    category_id: 'cat-hb-grinders',
    name: 'HiBrew G5 Precision Conical Burr Grinder',
    name_ar: 'مطحنة قهوة مختصة هاي برو G5 بتروس مخروطية',
    subtitle: '36 grind settings · 48mm CNC steel burrs · anti-static walnut tray',
    subtitle_ar: '36 درجة طحن · تروس فولاذية 48 مم · قاعدة خشب جوز',
    description: 'Single-dose precision conical burr grinder featuring low-retention vertical chute, magnetic dosing cup, and walnut base tray for espresso through pour-over.',
    price: 649,
    original_price: 790,
    stock: 25,
    is_featured: 1,
    brand: 'HiBrew',
    badge: 'دقة احترافية',
    badge_en: 'Pro Grinder',
    image_url: '/images/hibrew_grinder_g5_cutout.png',
    gallery_urls: ['/images/hibrew_grinder_g5_cutout.png', '/images/coffee_grinder_mill_banner_1791218928342.webp'],
  },
  {
    id: 'hb-grinder-g7-silver',
    sku: 'HB-GRD-G7-10',
    slug: 'hibrew-g7-commercial-silver-burr-mill',
    category_id: 'cat-hb-grinders',
    name: 'HiBrew G7 Commercial Silver Burr Mill',
    name_ar: 'مطحنة هاي برو G7 الاحترافية الفضية',
    subtitle: '64mm flat burrs · digital touch timer · brushed aluminum body',
    subtitle_ar: 'تروس مسطحة 64 مم · مؤقت رقمي باللمس · هيكل ألمنيوم فاخر',
    description: 'High-clarity flat-burr coffee mill built for specialty espresso dialing with digital timed dosing, direct portafilter fork, and ultra-quiet commercial motor.',
    price: 890,
    original_price: 1090,
    stock: 15,
    is_featured: 0,
    brand: 'HiBrew',
    badge: 'تروس مسطحة',
    badge_en: 'Flat Burr',
    image_url: '/images/hibrew_grinder_g7_cutout.png',
    gallery_urls: ['/images/hibrew_grinder_g7_cutout.png', '/images/coffee_grinder_mill_banner_1791218928342.webp'],
  },

  // === GROUP 3 (Design 03 — Rolling 3D Coverflow Deals) ===
  {
    id: 'hb-v60-pour-over-set',
    sku: 'HB-V60-SET-11',
    slug: 'artisan-v60-pour-over-gooseneck-kettle-set',
    category_id: 'cat-hb-pourover',
    name: 'Artisan V60 Pour-Over & Gooseneck Kettle Set',
    name_ar: 'طقم تقطير القهوة V60 مع غلاية الترشيح',
    subtitle: 'Matte black gooseneck kettle · glass dripper · walnut collar server',
    subtitle_ar: 'غلاية ترشيح سوداء · قمع زجاجي · سيرفر بطوق خشب جوز',
    description: 'Complete specialty pour-over kit combining a balanced matte black gooseneck kettle with borosilicate V60 dripper and walnut-collared 600ml glass carafe.',
    price: 389,
    original_price: 490,
    stock: 28,
    is_featured: 1,
    brand: 'HiBrew',
    badge: 'عرض خاص',
    badge_en: 'Save 21%',
    image_url: '/images/hibrew_v60_cutout.png',
    gallery_urls: ['/images/hibrew_v60_cutout.png', '/images/saudi_national_day_coffee_hero_1791364192381.webp'],
  },
  {
    id: 'hb-drip-thermal-brewer',
    sku: 'HB-MCH-E61-12',
    slug: 'hibrew-e61-walnut-dual-gauge-espresso',
    category_id: 'cat-hb-espresso',
    name: 'HiBrew E61 Walnut Dual-Gauge Espresso',
    name_ar: 'ماكينة إسبريسو E61 الاحترافية بمقبض الجوز',
    subtitle: 'Commercial E61 chrome group · dual gauges · walnut steam knob',
    subtitle_ar: 'مجموعة استخلاص E61 كروم · عدادان للضغط · مقبض خشب جوز',
    description: 'Boutique brushed-steel E61 espresso machine crafted with solid walnut lever accents, commercial steam wand, and cup-warming rail for luxury Saudi home cafés.',
    price: 3250,
    original_price: 3790,
    stock: 10,
    is_featured: 1,
    brand: 'HiBrew',
    badge: 'إصدار خاص',
    badge_en: 'Save 14%',
    image_url: '/images/flagship_coffee_machine_5th.png',
    gallery_urls: ['/images/flagship_coffee_machine_5th.png', '/images/hibrew_portafilter_cutout.png'],
  },
  {
    id: 'hb-barista-tamper-kit',
    sku: 'HB-BAR-KIT-13',
    slug: 'pro-58mm-barista-tamper-distributor-kit',
    category_id: 'cat-hb-barista',
    name: 'Pro 58mm Barista Tamper & Distributor Kit',
    name_ar: 'طقم باريستا احترافي مكبس وموزع 58 مم',
    subtitle: 'Calibrated spring tamper · walnut dosing station · milk pitcher & knock box',
    subtitle_ar: 'مكبس معاير · موزع خشب جوز · بتشر حليب وصندوق طرق',
    description: 'All-in-one 58mm espresso puck-prep toolkit with walnut distributor, calibrated steel tamper, stainless knock box, and precision 600ml latte pitcher.',
    price: 279,
    original_price: 350,
    stock: 32,
    is_featured: 1,
    brand: 'HiBrew',
    badge: 'طقم متكامل',
    badge_en: 'Barista Kit',
    image_url: '/images/hibrew_barista_kit_cutout.png',
    gallery_urls: ['/images/hibrew_barista_kit_cutout.png', '/images/hibrew_portafilter_cutout.png'],
  },
  {
    id: 'hb-scale-precision-pro',
    sku: 'HB-BAR-SCL-14',
    slug: 'precision-digital-espresso-scale-auto-timer',
    category_id: 'cat-hb-barista',
    name: 'Precision Digital Espresso Scale & Timer',
    name_ar: 'ميزان إسبريسو رقمي دقيق مع مؤقت تلقائي',
    subtitle: '0.1g accuracy · auto-tare flow timer · USB-C rechargeable waterproof pad',
    subtitle_ar: 'دقة 0.1 جرام · مؤقت استخلاص تلقائي · شحن USB-C مقاوم للماء',
    description: 'Ultra-responsive 0.1g digital coffee scale with hidden LED display, automatic shot timer, and heat-resistant silicone mat sized for espresso drip trays and V60 servers.',
    price: 219,
    original_price: 280,
    stock: 40,
    is_featured: 0,
    brand: 'HiBrew',
    badge: 'خصم 22%',
    badge_en: 'Best Deal',
    image_url: '/images/hibrew_scale_cutout.png',
    gallery_urls: ['/images/hibrew_scale_cutout.png', '/images/hibrew_portafilter_cutout.png'],
  },
  {
    id: 'hb-cups-artisan-ceramic',
    sku: 'HB-CUP-CER-15',
    slug: 'handcrafted-ceramic-espresso-latte-cups-set',
    category_id: 'cat-hb-cups',
    name: 'Handcrafted Ceramic Espresso & Latte Cups Set',
    name_ar: 'طقم أكواب إسبريسو ولاتيه سيراميك فاخر',
    subtitle: 'Kiln-glazed stoneware duo · matching saucers · heat-retaining walls',
    subtitle_ar: 'سيراميك فاخر مطلي يدوياً · صحون متناسقة · حفظ مثالي للحرارة',
    description: 'Artisan kiln-glazed stoneware espresso and flat-white cup duo with matching saucers, designed to highlight velvety microfoam and elevate your home coffee ritual.',
    price: 195,
    original_price: 250,
    stock: 45,
    is_featured: 1,
    brand: 'HiBrew KSA',
    badge: 'هدية فاخرة',
    badge_en: 'Gift Choice',
    image_url: '/images/hibrew_ceramic_cup_cutout.png',
    gallery_urls: ['/images/hibrew_ceramic_cup_cutout.png', '/images/product_ceramic_cups_set_1791217230149.webp'],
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

const now = new Date();
const fmtDate = (d) => d.toISOString().slice(0, 19).replace('T', ' ');
const nowStr = fmtDate(now);
const imgVer = String(Math.floor(Date.now() / 1000));

// 1. Update ONLY store-coffee logo in stores table
await c.query(
  'UPDATE stores SET logo = ?, updated_at = ? WHERE id = ?',
  [NEW_LOGO_DARK, nowStr, STORE_ID],
);

// 2. Upsert 6 categories for store-coffee ONLY
const [catColsRows] = await c.query('SHOW COLUMNS FROM categories');
const catCols = Object.fromEntries(catColsRows.map((r) => [r.Field, true]));

let catsCreated = 0;
let catsUpdated = 0;
for (const cat of CATEGORIES) {
  const [ex] = await c.query(
    'SELECT id FROM categories WHERE store_id = ? AND (id = ? OR slug = ?) LIMIT 1',
    [STORE_ID, cat.id, cat.slug],
  );
  const fields = {
    id: ex[0]?.id || cat.id,
    store_id: STORE_ID,
    parent_id: null,
    name: cat.name,
    name_ar: cat.name_ar,
    slug: cat.slug,
    image_url: cat.image_url,
    sort_order: cat.sort_order,
    is_active: 1,
    updated_at: nowStr,
  };
  if (ex[0]) {
    const keys = Object.keys(fields).filter((k) => k !== 'id' && k !== 'store_id' && catCols[k]);
    await c.query(
      `UPDATE categories SET ${keys.map((k) => `\`${k}\`=?`).join(',')} WHERE id=? AND store_id=?`,
      [...keys.map((k) => fields[k]), ex[0].id, STORE_ID],
    );
    catsUpdated += 1;
  } else {
    if (catCols.created_at) fields.created_at = nowStr;
    const keys = Object.keys(fields).filter((k) => catCols[k]);
    await c.query(
      `INSERT INTO categories (\`${keys.join('`,`')}\`) VALUES (${keys.map(() => '?').join(',')})`,
      keys.map((k) => fields[k]),
    );
    catsCreated += 1;
  }
}

// Re-fetch categories to bind exact IDs
const [catRows] = await c.query(
  'SELECT id, name, name_ar, slug FROM categories WHERE store_id = ? AND is_active = 1 ORDER BY sort_order ASC',
  [STORE_ID],
);
const catById = Object.fromEntries(catRows.map((r) => [r.id, r]));

// 3. Upsert 15 products for store-coffee ONLY with staggered created_at (newest first = index 0..14 -> 5 + 5 + 5)
const [prodColsRows] = await c.query('SHOW COLUMNS FROM products');
const prodCols = Object.fromEntries(prodColsRows.map((r) => [r.Field, true]));

const keepIds = new Set();
let prodsCreated = 0;
let prodsUpdated = 0;

for (let i = 0; i < PRODUCTS.length; i += 1) {
  const p = PRODUCTS[i];
  const cat = catById[p.category_id] || catRows[0];
  // Stagger created_at so index 0 is newest, index 14 is oldest -> guaranteed 5 / 5 / 5 split
  const createdTime = new Date(now.getTime() - i * 3600 * 1000);
  const createdStr = fmtDate(createdTime);

  const [ex] = await c.query(
    'SELECT id FROM products WHERE store_id = ? AND (id = ? OR sku = ? OR slug = ?) LIMIT 1',
    [STORE_ID, p.id, p.sku, p.slug],
  );
  const targetId = ex[0]?.id || p.id;
  keepIds.add(targetId);

  const fields = {
    id: targetId,
    store_id: STORE_ID,
    category_id: cat?.id || p.category_id,
    name: p.name,
    name_ar: p.name_ar,
    slug: p.slug,
    sku: p.sku,
    subtitle: p.subtitle,
    subtitle_ar: p.subtitle_ar,
    description: p.description,
    description_en: p.description,
    price: p.price,
    original_price: p.original_price,
    stock: p.stock,
    category: cat?.name || 'Coffee',
    category_ar: cat?.name_ar || 'القهوة',
    category_list: JSON.stringify([cat?.id || p.category_id]),
    brand: p.brand,
    product_type: 'physical',
    image_url: p.image_url,
    image_version: imgVer,
    gallery_urls: JSON.stringify(p.gallery_urls),
    badge: p.badge,
    badge_en: p.badge_en,
    status: 'published',
    published_at: createdStr,
    is_active: 1,
    is_featured: p.is_featured,
    created_at: createdStr,
    updated_at: nowStr,
  };

  if (ex[0]) {
    const keys = Object.keys(fields).filter((k) => k !== 'id' && k !== 'store_id' && prodCols[k]);
    await c.query(
      `UPDATE products SET ${keys.map((k) => `\`${k}\`=?`).join(',')} WHERE id=? AND store_id=?`,
      [...keys.map((k) => fields[k]), targetId, STORE_ID],
    );
    prodsUpdated += 1;
  } else {
    const keys = Object.keys(fields).filter((k) => prodCols[k]);
    await c.query(
      `INSERT INTO products (\`${keys.join('`,`')}\`) VALUES (${keys.map(() => '?').join(',')})`,
      keys.map((k) => fields[k]),
    );
    prodsCreated += 1;
  }
}

// 4. Soft-archive any other coffee products (like 0 SAR prod-grp-cfdemo & old drafts) for store-coffee ONLY
const [allCoffeeProds] = await c.query('SELECT id, is_active FROM products WHERE store_id = ?', [STORE_ID]);
let archived = 0;
for (const row of allCoffeeProds) {
  if (keepIds.has(row.id)) continue;
  if (Number(row.is_active) === 0) continue;
  await c.query(
    'UPDATE products SET is_active = 0, status = ?, updated_at = ? WHERE id = ? AND store_id = ?',
    ['archived', nowStr, row.id, STORE_ID],
  );
  archived += 1;
}

// 5. Update store products_count for store-coffee ONLY
try {
  await c.query('UPDATE stores SET products_count = ? WHERE id = ?', [PRODUCTS.length, STORE_ID]);
} catch {
  /* optional */
}

// 6. Verify strict isolation across all stores
const [storeCounts] = await c.query(
  'SELECT store_id, COUNT(*) as active_products FROM products WHERE is_active = 1 GROUP BY store_id',
);
const [catCounts] = await c.query(
  'SELECT store_id, COUNT(*) as active_categories FROM categories WHERE is_active = 1 GROUP BY store_id',
);

console.log(JSON.stringify({
  ok: true,
  store_id: STORE_ID,
  logo: NEW_LOGO_DARK,
  categories: { created: catsCreated, updated: catsUpdated, total_active: catRows.length },
  products: { created: prodsCreated, updated: prodsUpdated, archived, total_active: keepIds.size },
  isolation_check_products: storeCounts,
  isolation_check_categories: catCounts,
}, null, 2));

await c.end();
