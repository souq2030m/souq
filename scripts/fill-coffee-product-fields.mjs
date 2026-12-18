#!/usr/bin/env node
/**
 * Fill store-coffee product catalog fields with real bilingual merchant content
 * (not random lorem). Targets local Vite proxy or live Hostinger API.
 *
 * Usage:
 *   node scripts/fill-coffee-product-fields.mjs
 *   API_BASE=https://mieraf-ksa.com/api node scripts/fill-coffee-product-fields.mjs
 */
import http from 'node:http';
import https from 'node:https';

const API_BASE = String(process.env.API_BASE || 'http://localhost:3011/api').replace(/\/$/, '');
const STORE_ID = 'store-coffee';

const TAX = {
  cabinet: 'Furniture > Tables > Accent Tables > Coffee Tables',
  espresso: 'Home & Garden > Kitchen & Dining > Kitchen Appliances > Coffee Makers & Espresso Machines > Espresso Machines',
  grinder:
    'Home & Garden > Kitchen & Dining > Kitchen Appliance Accessories > Coffee Maker & Espresso Machine Accessories > Coffee Grinders',
  accessory:
    'Home & Garden > Kitchen & Dining > Kitchen Appliance Accessories > Coffee Maker & Espresso Machine Accessories',
  pourover:
    'Home & Garden > Kitchen & Dining > Kitchen Appliances > Coffee Makers & Espresso Machines > Drip Coffee Makers',
  coffee: 'Food, Beverages & Tobacco > Beverages > Coffee',
  kettle:
    'Home & Garden > Kitchen & Dining > Kitchen Appliances > Coffee Makers & Espresso Machines',
};

/** @type {Record<string, Record<string, unknown>>} */
const BY_ID = {
  'hb-almari-dual-door-villa': {
    brand: 'HiBrew',
    name: 'KSA Dual-Door Villa Coffee Almari',
    name_ar: 'دولاب قهوة فاخر ببابين للفلل',
    subtitle: 'Full villa hospitality bar · dual-door storage · warm LED cove',
    subtitle_ar: 'ركن ضيافة متكامل للفلل · تخزين مزدوج · إضاءة LED دافئة',
    description:
      'Statement dual-door villa coffee cabinet engineered for full espresso machine and grinder setups, featuring warm recessed ambient lighting and a scratch-resistant marble worktop. Tall glass doors keep cups and syrups displayed while deep lower cabinets hide knock boxes, filters, and spare beans.',
    description_ar:
      'دولاب قهوة فاخر ببابين مخصص للفلل السعودية، يتسع لماكينة إسبريسو ومطحنة كاملة مع إضاءة LED دافئة وسطح رخامي مقاوم للخدش. أبواب زجاجية لعرض الأكواب وخزائن سفلية واسعة لتخزين الأدوات والبن.',
    google_taxonomy: TAX.cabinet,
    weight_kg: 85,
    tags: ['almari', 'cabinets', 'villa', 'hibrew', 'ksa'],
    category: 'Luxury Coffee Cabinets & Stations',
    category_ar: 'دواليب وأركان القهوة الفاخرة',
    category_list: ['cat-hb-cabinets'],
    stock: 8,
    cost_price: 2164.5,
    seo_title: 'KSA Dual-Door Villa Coffee Almari | HiBrew',
    seo_description:
      'Buy the HiBrew dual-door villa coffee almari in Saudi Arabia — warm LED cove, marble worktop, and storage for a full espresso station.',
    seo_keywords: 'coffee almari, villa coffee cabinet, HiBrew, KSA coffee station',
  },
  'hb-almari-fluted-oak': {
    brand: 'HiBrew',
    name: 'Riyadh Fluted Oak Coffee Almari',
    name_ar: 'دولاب قهوة بلوط محزّز للرياض',
    subtitle: 'American fluted oak · sintered stone top · hidden power track',
    subtitle_ar: 'بلوط أمريكي محزّز · سطح حجر ملبّد · توصيل كهرباء مخفي',
    description:
      'Handcrafted fluted American oak coffee almari tailored for modern Saudi homes and offices. A sintered-stone worktop resists heat and stains, while a hidden power track keeps the espresso machine and grinder cables tidy behind the niche.',
    description_ar:
      'دولاب قهوة من خشب البلوط الأمريكي المحزّز مصمم للمنازل والمكاتب الحديثة في الرياض. سطح حجر ملبّد يقاوم الحرارة والبقع، مع مسار كهرباء مخفي يحافظ على ترتيب أسلاك الماكينة والمطحنة.',
    google_taxonomy: TAX.cabinet,
    weight_kg: 72,
    tags: ['almari', 'oak', 'riyadh', 'hibrew'],
    category: 'Luxury Coffee Cabinets & Stations',
    category_ar: 'دواليب وأركان القهوة الفاخرة',
    category_list: ['cat-hb-cabinets'],
    stock: 14,
    cost_price: 1792,
    seo_title: 'Riyadh Fluted Oak Coffee Almari | HiBrew',
    seo_description:
      'Fluted American oak coffee cabinet with sintered stone top and hidden power track — made for Riyadh villas and offices.',
    seo_keywords: 'fluted oak almari, Riyadh coffee cabinet, HiBrew',
  },
  'hb-almari-makkah-corner': {
    brand: 'HiBrew',
    name: 'Makkah Compact Corner Coffee Almari',
    name_ar: 'دولاب ركن القهوة المدمج مكة',
    subtitle: 'Space-saving 90cm width · warm oak & travertine finish',
    subtitle_ar: 'عرض مدمج 90 سم · بلوط دافئ وسطح ترافرتين أنيق',
    description:
      'Compact luxury coffee corner cabinet designed for apartments and smaller majlis spaces in Makkah. At only 90 cm wide it still fits a domestic espresso machine, grinder, and cup shelf without crowding the room.',
    description_ar:
      'دولاب ركن قهوة مدمج مصمم للشقق والمجالس الصغيرة في مكة. بعرض 90 سم فقط يستوعب ماكينة منزلية ومطحنة ورف أكواب دون إشغال المساحة.',
    google_taxonomy: TAX.cabinet,
    weight_kg: 48,
    tags: ['almari', 'corner', 'makkah', 'compact'],
    category: 'Luxury Coffee Cabinets & Stations',
    category_ar: 'دواليب وأركان القهوة الفاخرة',
    category_list: ['cat-hb-cabinets'],
    stock: 18,
    cost_price: 1234,
    seo_title: 'Makkah Compact Corner Coffee Almari | HiBrew',
    seo_description:
      '90 cm compact coffee corner almari with warm oak and travertine finish — ideal for Makkah apartments.',
    seo_keywords: 'corner coffee almari, Makkah, compact coffee station',
  },
  'hb-almari-najdi-heritage': {
    brand: 'HiBrew',
    name: 'Najdi Heritage Walnut Coffee Station',
    name_ar: 'ركن قهوة خشب الجوز التراثي النجدي',
    subtitle: 'Rich walnut veneer · brushed brass accents · majlis ready',
    subtitle_ar: 'خشب جوز فاخر · لمسات نحاسية · تصميم يليق بالمجلس السعودي',
    description:
      'Inspired by Najdi architectural warmth, this walnut coffee station pairs classic brass hardware with a deep hospitality niche for espresso gear. Built for Saudi majlis seating areas that need both beauty and daily brewing capacity.',
    description_ar:
      'مستوحى من الدفء النجدي، يجمع ركن القهوة من خشب الجوز بين مقابض نحاسية كلاسيكية ومساحة واسعة لماكينة الإسبريسو. مصمم لمجالس الضيافة السعودية التي تحتاج أناقة وسعة استخدام يومي.',
    google_taxonomy: TAX.cabinet,
    weight_kg: 78,
    tags: ['almari', 'walnut', 'najdi', 'majlis'],
    category: 'Luxury Coffee Cabinets & Stations',
    category_ar: 'دواليب وأركان القهوة الفاخرة',
    category_list: ['cat-hb-cabinets'],
    stock: 11,
    cost_price: 1978,
    seo_title: 'Najdi Heritage Walnut Coffee Station | HiBrew',
    seo_description:
      'Walnut Najdi-inspired coffee station with brushed brass accents — ready for Saudi majlis hospitality.',
    seo_keywords: 'Najdi coffee station, walnut almari, majlis coffee',
  },
  'hb-almari-white-marble': {
    brand: 'HiBrew',
    name: 'Jeddah Black Gold Coffee Almari',
    name_ar: 'دولاب قهوة جدة أسود وذهبي فاخر',
    subtitle: 'Matte obsidian finish · brushed gold trim · marble surface',
    subtitle_ar: 'تشطيب أسود مطفي · إطارات ذهبية · سطح رخامي فاخر',
    description:
      'Contemporary matte black and champagne-gold coffee almari built for sleek Jeddah apartments and coastal villas. The marble work surface handles hot portafilters and milk pitchers while gold trim frames the open machine niche.',
    description_ar:
      'دولاب قهوة عصري بتشطيب أسود مطفي وإطارات ذهبية يناسب شقق وفلل جدة الساحلية. سطح رخامي يتحمل حرارة البورتافلتر وبتشر الحليب مع إطار ذهبي لمساحة الماكينة المفتوحة.',
    google_taxonomy: TAX.cabinet,
    weight_kg: 64,
    tags: ['almari', 'jeddah', 'black-gold', 'marble'],
    category: 'Luxury Coffee Cabinets & Stations',
    category_ar: 'دواليب وأركان القهوة الفاخرة',
    category_list: ['cat-hb-cabinets'],
    stock: 16,
    cost_price: 1544,
    seo_title: 'Jeddah Black Gold Coffee Almari | HiBrew',
    seo_description:
      'Matte black and gold coffee almari with marble worktop — designed for Jeddah homes.',
    seo_keywords: 'Jeddah coffee almari, black gold cabinet, HiBrew',
  },
  'hb-barista-tamper-kit': {
    brand: 'HiBrew',
    name: 'Pro 58mm Barista Tamper & Distributor Kit',
    name_ar: 'طقم باريستا احترافي مكبس وموزع 58 مم',
    subtitle: 'Calibrated spring tamper · walnut dosing station · milk pitcher & knock box',
    subtitle_ar: 'مكبس معاير · موزع خشب جوز · بتشر حليب وصندوق طرق',
    description:
      'All-in-one 58 mm espresso puck-prep toolkit with a walnut distributor, calibrated spring tamper, stainless milk pitcher, and compact knock box. Built for home baristas dialing in HiBrew and other commercial-group machines.',
    description_ar:
      'طقم تحضير إسبريسو متكامل بمقاس 58 مم يشمل موزع خشب الجوز ومكبس زنبركي معاير وبتشر ستانلس وصندوق طرق مدمج. مناسب للباريستا المنزلي مع مكائن هاي برو والمجموعة التجارية.',
    google_taxonomy: TAX.accessory,
    weight_kg: 1.8,
    tags: ['barista', 'tamper', '58mm', 'kit'],
    category: 'Barista Tools & Accessories',
    category_ar: 'أدوات وإكسسوارات الباريستا',
    category_list: ['cat-hb-barista'],
    stock: 32,
    cost_price: 145,
    seo_title: 'Pro 58mm Barista Tamper Kit | HiBrew',
    seo_description:
      'Calibrated 58 mm tamper, walnut distributor, pitcher and knock box — complete espresso prep kit.',
    seo_keywords: '58mm tamper, barista kit, espresso distributor',
  },
  'hb-cups-artisan-ceramic': {
    brand: 'HiBrew',
    name: 'Handcrafted Ceramic Espresso & Latte Cups Set',
    name_ar: 'طقم أكواب إسبريسو ولاتيه سيراميك فاخر',
    subtitle: 'Kiln-glazed stoneware duo · matching saucers · heat-retaining walls',
    subtitle_ar: 'سيراميك فاخر مطلي يدوياً · صحون متناسقة · حفظ مثالي للحرارة',
    description:
      'Artisan kiln-glazed stoneware espresso and flat-white cup duo with matching saucers. Thick walls hold temperature for latte art practice and daily hospitality service.',
    description_ar:
      'طقم أكواب إسبريسو وفلات وايت من السيراميك المطلي يدوياً مع صحون متناسقة. جدران سميكة تحافظ على الحرارة لرسم اللاتيه وخدمة الضيافة اليومية.',
    google_taxonomy: TAX.accessory,
    weight_kg: 1.2,
    tags: ['cups', 'ceramic', 'latte', 'gift'],
    category: 'Specialty Cups & Gift Sets',
    category_ar: 'الأكواب وأطقم الضيافة',
    category_list: ['cat-hb-cups'],
    stock: 45,
    cost_price: 95,
    seo_title: 'Ceramic Espresso & Latte Cups Set | HiBrew',
    seo_description:
      'Handcrafted stoneware espresso and latte cups with saucers — heat-retaining walls for home cafés.',
    seo_keywords: 'ceramic espresso cups, latte cups, HiBrew gift set',
  },
  'hb-drip-thermal-brewer': {
    brand: 'HiBrew',
    name: 'HiBrew E61 Walnut Dual-Gauge Espresso',
    name_ar: 'ماكينة إسبريسو E61 الاحترافية بمقبض الجوز',
    subtitle: 'Commercial E61 chrome group · dual gauges · walnut steam knob',
    subtitle_ar: 'مجموعة استخلاص E61 كروم · عدادان للضغط · مقبض خشب جوز',
    description:
      'Boutique brushed-steel E61 espresso machine crafted with solid walnut lever accents and dual pressure gauges. Stable thermal group and powerful steam wand for café-quality espresso and microfoam at home.',
    description_ar:
      'ماكينة إسبريسو E61 من الستانلس المصقول مع مقابض خشب الجوز وعدادَي ضغط. مجموعة حرارية مستقرة وعصا تبخير قوية لإسبريسو ورغوة حليب بمستوى المقاهي في المنزل.',
    google_taxonomy: TAX.espresso,
    weight_kg: 22,
    tags: ['espresso', 'e61', 'walnut', 'hibrew'],
    category: 'Espresso Machines',
    category_ar: 'مكائن الإسبريسو الاحترافية',
    category_list: ['cat-hb-espresso'],
    stock: 10,
    cost_price: 2015,
    seo_title: 'HiBrew E61 Walnut Dual-Gauge Espresso Machine',
    seo_description:
      'Commercial E61 group espresso machine with dual gauges and walnut accents — HiBrew flagship for home cafés.',
    seo_keywords: 'E61 espresso, HiBrew, dual gauge, walnut',
  },
  'hb-grinder-g5-conical': {
    brand: 'HiBrew',
    name: 'HiBrew G5 Precision Conical Burr Grinder',
    name_ar: 'مطحنة قهوة مختصة هاي برو G5 بتروس مخروطية',
    subtitle: '36 grind settings · 48mm CNC steel burrs · anti-static walnut tray',
    subtitle_ar: '36 درجة طحن · تروس فولاذية 48 مم · قاعدة خشب جوز',
    description:
      'Single-dose precision conical burr grinder with low-retention vertical chute and 36 stepless-feel settings. CNC 48 mm steel burrs deliver clean espresso and filter grinds for specialty brewing.',
    description_ar:
      'مطحنة تروس مخروطية بدقة الجرعة الواحدة ومسار منخفض البقايا مع 36 درجة طحن. تروس فولاذية 48 مم تعطي طحناً نظيفاً للإسبريسو والفلتر.',
    google_taxonomy: TAX.grinder,
    weight_kg: 4.2,
    tags: ['grinder', 'g5', 'conical', 'hibrew'],
    category: 'Coffee Grinders & Mills',
    category_ar: 'مطاحن القهوة المختصة',
    category_list: ['cat-hb-grinders'],
    stock: 25,
    cost_price: 380,
    seo_title: 'HiBrew G5 Conical Burr Grinder',
    seo_description:
      'Precision conical burr grinder with 36 settings and walnut tray — built for espresso dial-in.',
    seo_keywords: 'G5 grinder, conical burr, HiBrew mill',
  },
  'hb-grinder-g7-silver': {
    brand: 'HiBrew',
    name: 'HiBrew G7 Commercial Silver Burr Mill',
    name_ar: 'مطحنة هاي برو G7 الاحترافية الفضية',
    subtitle: '64mm flat burrs · digital touch timer · brushed aluminum body',
    subtitle_ar: 'تروس مسطحة 64 مم · مؤقت رقمي باللمس · هيكل ألمنيوم فاخر',
    description:
      'High-clarity flat-burr coffee mill built for specialty espresso dialing with a digital touch timer and brushed aluminum body. 64 mm burrs keep particle distribution tight for light-roast filter and espresso.',
    description_ar:
      'مطحنة تروس مسطحة عالية الوضوح لضبط الإسبريسو المختص مع مؤقت لمس رقمي وهيكل ألمنيوم. تروس 64 مم تعطي توزيع جزيئات متجانس للفلتر والإسبريسو.',
    google_taxonomy: TAX.grinder,
    weight_kg: 6.5,
    tags: ['grinder', 'g7', 'flat-burr', 'hibrew'],
    category: 'Coffee Grinders & Mills',
    category_ar: 'مطاحن القهوة المختصة',
    category_list: ['cat-hb-grinders'],
    stock: 15,
    cost_price: 520,
    seo_title: 'HiBrew G7 Commercial Flat Burr Mill',
    seo_description:
      '64 mm flat burr grinder with digital timer — HiBrew G7 for specialty espresso and filter.',
    seo_keywords: 'G7 grinder, flat burr, commercial mill',
  },
  'hb-mach-h10a-barista': {
    brand: 'HiBrew',
    name: 'HiBrew H10A PID Semi-Automatic Espresso',
    name_ar: 'ماكينة إسبريسو هاي برو H10A نصف أوتوماتيك',
    subtitle: '20-Bar Italian pump · pre-infusion · programmable cup volume',
    subtitle_ar: 'مضخة إيطالية 20 بار · ترطيب مسبق · برمجة حجم الكوب',
    description:
      'Precision semi-automatic espresso machine with adjustable extraction temperature, gentle pre-infusion, and programmable cup volume. Ideal entry into café-style espresso for Saudi home kitchens.',
    description_ar:
      'ماكينة إسبريسو نصف أوتوماتيكية بدقة حرارية وترطيب مسبق وحجم كوب قابل للبرمجة. خيار ممتاز لبدء تجربة إسبريسو المقاهي في المطابخ السعودية.',
    google_taxonomy: TAX.espresso,
    weight_kg: 8.5,
    tags: ['espresso', 'h10a', 'pid', 'hibrew'],
    category: 'Espresso Machines',
    category_ar: 'مكائن الإسبريسو الاحترافية',
    category_list: ['cat-hb-espresso'],
    stock: 22,
    cost_price: 820,
    seo_title: 'HiBrew H10A PID Semi-Automatic Espresso',
    seo_description:
      '20-bar Italian pump espresso machine with pre-infusion and programmable volume — HiBrew H10A.',
    seo_keywords: 'H10A, PID espresso, HiBrew semi-automatic',
  },
  'hb-mach-h4a-portable': {
    brand: 'HiBrew',
    name: 'HiBrew H4A Portable 3-in-1 Espresso Maker',
    name_ar: 'ماكينة إسبريسو متنقلة 3 في 1 هاي برو H4A',
    subtitle: 'Travel & car ready · Nespresso, Dolce Gusto & ground coffee',
    subtitle_ar: 'مثالية للسفر والسيارة · تدعم الكبسولات والبن المطحون',
    description:
      'Ultra-compact 15-bar portable espresso maker with USB and car-adapter heating. Brew Nespresso-compatible pods, Dolce Gusto capsules, or fresh ground coffee anywhere you travel in the Kingdom.',
    description_ar:
      'ماكينة إسبريسو محمولة بضغط 15 بار مع تسخين USB ومقبس السيارة. تحضّر كبسولات نسبريسو ودولتشي غوستو أو البن المطحون أثناء السفر في المملكة.',
    google_taxonomy: TAX.espresso,
    weight_kg: 2.1,
    tags: ['espresso', 'portable', 'h4a', 'travel'],
    category: 'Espresso Machines',
    category_ar: 'مكائن الإسبريسو الاحترافية',
    category_list: ['cat-hb-espresso'],
    stock: 35,
    cost_price: 240,
    seo_title: 'HiBrew H4A Portable 3-in-1 Espresso Maker',
    seo_description:
      'Travel espresso maker for Nespresso, Dolce Gusto, and ground coffee — car and USB ready.',
    seo_keywords: 'portable espresso, H4A, travel coffee, HiBrew',
  },
  'hb-mach-h7a-pro': {
    brand: 'HiBrew',
    name: 'HiBrew H7A Dual-Boiler Espresso Machine',
    name_ar: 'ماكينة إسبريسو هاي برو H7A غلاية مزدوجة',
    subtitle: 'PID temperature control · dual pressure gauges · 58mm commercial group',
    subtitle_ar: 'تحكم حراري PID · عدادات ضغط مزدوجة · بورتافلتر 58 مم',
    description:
      'Flagship stainless dual-boiler espresso machine with walnut portafilter handle, independent brew and steam circuits, and dual gauges. Pull espresso and texture milk at the same time without temperature loss.',
    description_ar:
      'ماكينة إسبريسو فاخرة بغلاية مزدوجة من الستانلس ومقبض بورتافلتر خشب الجوز. دوائر استخلاص وتبخير مستقلة مع عدادات ضغط — اسحب الإسبريسو وبخّر الحليب معاً دون هبوط حراري.',
    google_taxonomy: TAX.espresso,
    weight_kg: 14.5,
    tags: ['espresso', 'h7a', 'dual-boiler', 'hibrew'],
    category: 'Espresso Machines',
    category_ar: 'مكائن الإسبريسو الاحترافية',
    category_list: ['cat-hb-espresso'],
    stock: 12,
    cost_price: 1640,
    seo_title: 'HiBrew H7A Dual-Boiler Espresso Machine',
    seo_description:
      'Dual-boiler PID espresso machine with 58 mm group and dual gauges — HiBrew H7A flagship.',
    seo_keywords: 'H7A, dual boiler, HiBrew espresso',
  },
  'hb-scale-precision-pro': {
    brand: 'HiBrew',
    name: 'Precision Digital Espresso Scale & Timer',
    name_ar: 'ميزان إسبريسو رقمي دقيق مع مؤقت تلقائي',
    subtitle: '0.1g accuracy · auto-tare flow timer · USB-C rechargeable waterproof pad',
    subtitle_ar: 'دقة 0.1 جرام · مؤقت استخلاص تلقائي · شحن USB-C مقاوم للماء',
    description:
      'Ultra-responsive 0.1 g digital coffee scale with a low-profile waterproof pad, auto-tare flow timer, and USB-C charging. Fits under most portafilters for shot timing and dose control.',
    description_ar:
      'ميزان قهوة رقمي بدقة 0.1 جرام مع سطح مقاوم للماء ومؤقت استخلاص تلقائي وشحن USB-C. يناسب أغلب البورتافلتر لضبط الجرعة ووقت الاستخلاص.',
    google_taxonomy: TAX.accessory,
    weight_kg: 0.45,
    tags: ['scale', 'timer', 'espresso', 'barista'],
    category: 'Barista Tools & Accessories',
    category_ar: 'أدوات وإكسسوارات الباريستا',
    category_list: ['cat-hb-barista'],
    stock: 40,
    cost_price: 110,
    seo_title: 'Precision Digital Espresso Scale & Timer | HiBrew',
    seo_description:
      '0.1 g espresso scale with auto-tare timer and waterproof USB-C pad — HiBrew barista tool.',
    seo_keywords: 'espresso scale, coffee timer, 0.1g scale',
  },
  'hb-v60-pour-over-set': {
    brand: 'Hario Japan',
    name: 'Artisan V60 Pour-Over & Gooseneck Kettle Set',
    name_ar: 'طقم تقطير القهوة V60 مع غلاية الترشيح',
    subtitle: 'Matte black gooseneck kettle · glass dripper · walnut collar server',
    subtitle_ar: 'غلاية ترشيح سوداء · قمع زجاجي · سيرفر بطوق خشب جوز',
    description:
      'Complete specialty pour-over kit combining a balanced matte black gooseneck kettle, heat-resistant V60 glass dripper, and walnut-collar glass server with starter filters.',
    description_ar:
      'طقم تقطير متكامل يشمل غلاية رقبة إوز سوداء متوازنة وقمع V60 زجاجي مقاوم للحرارة وسيرفر بطوق خشب الجوز مع فلاتر للبداية.',
    google_taxonomy: TAX.pourover,
    weight_kg: 2.4,
    tags: ['v60', 'pour-over', 'kettle', 'hario'],
    category: 'Pour-Over & Drip Brewers',
    category_ar: 'أدوات الترشيح والتقطير',
    category_list: ['cat-hb-pourover'],
    stock: 28,
    cost_price: 210,
    seo_title: 'V60 Pour-Over & Gooseneck Kettle Set',
    seo_description:
      'Matte gooseneck kettle, glass V60 dripper, and walnut server — complete pour-over set.',
    seo_keywords: 'V60 set, gooseneck kettle, pour over',
  },
  'hb-mill-g5-pro': {
    brand: 'HiBrew',
    name: 'HiBrew Conical Burr Coffee Mill G5',
    name_ar: 'مطحنة القهوة الكهربائية بتروس مخروطية هايبرو G5',
    subtitle: 'Home espresso & filter · low retention · quiet induction motor',
    subtitle_ar: 'للإسبريسو والفلتر · بقايا منخفضة · محرك هادئ',
    description:
      'Electric conical-burr coffee mill tuned for home espresso and filter recipes. Low-retention grinding path and a quiet induction motor keep the counter clean and the dial-in repeatable.',
    description_ar:
      'مطحنة كهربائية بتروس مخروطية مضبوطة لوصفات الإسبريسو والفلتر في المنزل. مسار طحن منخفض البقايا ومحرك هادئ لطحن ثابت ويوم بعد يوم.',
    google_taxonomy: TAX.grinder,
    weight_kg: 3.8,
    tags: ['grinder', 'g5', 'mill', 'hibrew'],
    category: 'Coffee Grinders & Mills',
    category_ar: 'مطاحن القهوة المختصة',
    category_list: ['cat-hb-grinders'],
    stock: 55,
    cost_price: 275,
    original_price: 650,
    seo_title: 'HiBrew Conical Burr Coffee Mill G5',
    seo_description:
      'Quiet conical burr mill for espresso and filter — low retention HiBrew G5 for home counters.',
    seo_keywords: 'coffee mill G5, conical burr, HiBrew grinder',
  },
  'it-c1': {
    brand: 'HiBrew',
    name: 'Colombia Geisha Reserve 200g',
    name_ar: 'كولومبيا غيشا ريزيرف فاخرة ٢٠٠ جرام',
    subtitle: 'Washed Geisha · jasmine & bergamot · light filter roast',
    subtitle_ar: 'غيشا مغسولة · ياسمين وبرجموت · تحميص فلتر فاتح',
    description:
      'Limited Colombia Geisha reserve lot roasted light for filter. Expect jasmine florals, bergamot citrus, and a tea-like finish — 200 g whole bean for specialty brewing.',
    description_ar:
      'دفعة غيشا كولومبية محدودة بتحميص فلتر فاتح. نكهات ياسمين وبرجموت ونهاية شاي خفيفة — ٢٠٠ جرام حبوب كاملة للتحضير المختص.',
    google_taxonomy: TAX.coffee,
    weight_kg: 0.22,
    tags: ['geisha', 'colombia', 'filter', 'specialty'],
    category: 'Specialty Cups & Gift Sets',
    category_ar: 'الأكواب وأطقم الضيافة',
    category_list: ['cat-hb-cups'],
    stock: 24,
    cost_price: 78,
    original_price: 160,
    seo_title: 'Colombia Geisha Reserve 200g | HiBrew',
    seo_description:
      'Washed Colombia Geisha 200 g — jasmine, bergamot, light filter roast for specialty pour-over.',
    seo_keywords: 'Colombia Geisha, specialty coffee, filter roast',
  },
  'it-c13': {
    brand: 'HiBrew',
    name: 'Colombia Geisha Reserve 200g (Batch B)',
    name_ar: 'كولومبيا غيشا ريزيرف فاخرة ٢٠٠ جرام',
    subtitle: 'Second release · floral cup · competition-ready filter',
    subtitle_ar: 'إصدار ثانٍ · كوب زهري · جاهز لمسابقات الفلتر',
    description:
      'Second release of our Colombia Geisha reserve. Same floral clarity with a slightly sweeter finish — packed as 200 g whole bean for competition-style filter brewing.',
    description_ar:
      'الإصدار الثاني من غيشا كولومبيا ريزيرف. نفس الوضوح الزهري مع نهاية أحلى قليلاً — ٢٠٠ جرام حبوب كاملة لتحضير فلتر بمستوى المسابقات.',
    google_taxonomy: TAX.coffee,
    weight_kg: 0.22,
    tags: ['geisha', 'colombia', 'filter', 'reserve'],
    category: 'Specialty Cups & Gift Sets',
    category_ar: 'الأكواب وأطقم الضيافة',
    category_list: ['cat-hb-cups'],
    stock: 18,
    cost_price: 78,
    original_price: 160,
    seo_title: 'Colombia Geisha Reserve Batch B 200g',
    seo_description:
      'Second Colombia Geisha reserve release — floral filter roast in a 200 g bag.',
    seo_keywords: 'Geisha coffee, Colombia reserve, filter beans',
  },
  'it-c14': {
    brand: 'HiBrew',
    name: 'Ethiopia Yirgacheffe Natural 250g',
    name_ar: 'إثيوبيا يرقاتشيفي - معالجة مجففة ٢٥٠ جرام',
    subtitle: 'Natural process · blueberry & cocoa · medium filter',
    subtitle_ar: 'معالجة مجففة · توت أزرق وكاكاو · تحميص فلتر متوسط',
    description:
      'Natural-process Yirgacheffe with ripe blueberry sweetness and soft cocoa. Medium filter roast in a 250 g bag — excellent for V60 and batch brew.',
    description_ar:
      'يرقاتشيفي بمعالجة مجففة بنكهة توت أزرق ناضج وكاكاو ناعم. تحميص فلتر متوسط ٢٥٠ جرام — ممتاز لـ V60 والتحضير الجماعي.',
    google_taxonomy: TAX.coffee,
    weight_kg: 0.27,
    tags: ['ethiopia', 'yirgacheffe', 'natural', 'filter'],
    category: 'Specialty Cups & Gift Sets',
    category_ar: 'الأكواب وأطقم الضيافة',
    category_list: ['cat-hb-cups'],
    stock: 40,
    cost_price: 38,
    original_price: 85,
    seo_title: 'Ethiopia Yirgacheffe Natural 250g',
    seo_description:
      'Natural Yirgacheffe 250 g — blueberry and cocoa notes for V60 and batch brew.',
    seo_keywords: 'Yirgacheffe, Ethiopia natural, filter coffee',
  },
  'it-c15': {
    brand: 'HiBrew',
    name: 'Costa Rica Tarrazu Yellow Honey 250g',
    name_ar: 'كوستاريكا تارازو - معالجة عسلية صفراء ٢٥٠ جرام',
    subtitle: 'Yellow honey · stone fruit · balanced sweetness',
    subtitle_ar: 'عسلية صفراء · فاكهة حجرية · حلاوة متوازنة',
    description:
      'Tarrazú yellow-honey lot with stone-fruit sweetness and clean acidity. 250 g whole bean roasted for filter and light espresso milk drinks.',
    description_ar:
      'دفعة تارازو بمعالجة عسلية صفراء بنكهة فاكهة حجرية وحموضة نظيفة. ٢٥٠ جرام حبوب — مناسب للفلتر ومشروبات الحليب الخفيفة.',
    google_taxonomy: TAX.coffee,
    weight_kg: 0.27,
    tags: ['costa-rica', 'honey', 'tarrazu', 'filter'],
    category: 'Specialty Cups & Gift Sets',
    category_ar: 'الأكواب وأطقم الضيافة',
    category_list: ['cat-hb-cups'],
    stock: 36,
    cost_price: 42,
    original_price: 95,
    seo_title: 'Costa Rica Tarrazu Yellow Honey 250g',
    seo_description:
      'Yellow-honey Tarrazú 250 g — stone fruit sweetness for filter and light espresso.',
    seo_keywords: 'Costa Rica coffee, yellow honey, Tarrazu',
  },
  'it-c8': {
    brand: 'HiBrew',
    name: 'Signature Espresso Blend 1kg',
    name_ar: 'خلطة إسبريسو سيغنتشر - شوكولاتة داكنة وبندق ١ كجم',
    subtitle: 'Dark chocolate & hazelnut · espresso roast · café bag',
    subtitle_ar: 'شوكولاتة داكنة وبندق · تحميص إسبريسو · كيس مقاهي ١ كجم',
    description:
      'House signature espresso blend roasted for milk drinks and straight shots. Dark chocolate and roasted hazelnut notes in a fresh 1 kg café bag.',
    description_ar:
      'خلطة إسبريسو السيغنتشر لتحضير مشروبات الحليب والإسبريسو الصافي. نكهات شوكولاتة داكنة وبندق محمص في كيس طازج ١ كجم للمقاهي والمنزل.',
    google_taxonomy: TAX.coffee,
    weight_kg: 1.05,
    tags: ['espresso', 'blend', '1kg', 'cafe'],
    category: 'Specialty Cups & Gift Sets',
    category_ar: 'الأكواب وأطقم الضيافة',
    category_list: ['cat-hb-cups'],
    stock: 50,
    cost_price: 62,
    original_price: 140,
    seo_title: 'Signature Espresso Blend 1kg | HiBrew',
    seo_description:
      'HiBrew signature espresso blend 1 kg — dark chocolate and hazelnut for café milk drinks.',
    seo_keywords: 'espresso blend, 1kg coffee, chocolate hazelnut',
  },
  'it-c16': {
    brand: 'Fellow Products',
    name: 'Fellow Stagg EKG Electric Kettle',
    name_ar: 'غلاية فلو ستاغ EKG الكهربائية الذكية',
    subtitle: 'Variable temperature · precision pour spout · hold mode',
    subtitle_ar: 'حرارة قابلة للضبط · صبّ دقيق · وضع الحفاظ على الحرارة',
    description:
      'Fellow Stagg EKG variable-temperature electric kettle with a precision pour spout and hold mode. Dial exact brew temperatures for V60, Chemex, and French press.',
    description_ar:
      'غلاية فلو ستاغ EKG الكهربائية بحرارة قابلة للضبط وفوهة صب دقيقة ووضع الحفاظ على الحرارة. اضبط درجة التحضير المثالية لـ V60 وكيمكس والكبس الفرنسي.',
    google_taxonomy: TAX.kettle,
    weight_kg: 1.6,
    tags: ['kettle', 'fellow', 'stagg', 'ekg'],
    category: 'Pour-Over & Drip Brewers',
    category_ar: 'أدوات الترشيح والتقطير',
    category_list: ['cat-hb-pourover'],
    stock: 20,
    cost_price: 380,
    original_price: 720,
    seo_title: 'Fellow Stagg EKG Electric Kettle',
    seo_description:
      'Variable-temperature Stagg EKG kettle with precision spout — ideal for pour-over brewing.',
    seo_keywords: 'Fellow Stagg EKG, electric kettle, pour over',
  },
  'it-c17': {
    brand: 'Comandante',
    name: 'Steel Conical Hand Coffee Grinder',
    name_ar: 'مطحنة قهوة يدوية بتروس فولاذية مخروطية',
    subtitle: 'Travel conical burr · stepless feel · portable body',
    subtitle_ar: 'تروس مخروطية للسفر · إحساس بلا درجات · هيكل محمول',
    description:
      'Portable steel conical hand grinder for travel and desk brewing. Smooth grind adjustment covers espresso-fine through French-press coarse.',
    description_ar:
      'مطحنة يدوية بتروس فولاذية مخروطية للسفر والمكتب. ضبط ناعم يغطي طحن الإسبريسو الناعم حتى طحن المكبس الفرنسي الخشن.',
    google_taxonomy: TAX.grinder,
    weight_kg: 0.55,
    tags: ['hand-grinder', 'conical', 'travel', 'comandante'],
    category: 'Coffee Grinders & Mills',
    category_ar: 'مطاحن القهوة المختصة',
    category_list: ['cat-hb-grinders'],
    stock: 30,
    cost_price: 125,
    original_price: 260,
    seo_title: 'Steel Conical Hand Coffee Grinder',
    seo_description:
      'Portable conical hand grinder for espresso to French press — travel-ready specialty mill.',
    seo_keywords: 'hand grinder, conical burr, travel coffee mill',
  },
  'it-c2': {
    brand: 'Hario Japan',
    name: 'Complete V60 Pour-Over Set with Server',
    name_ar: 'طقم تقطير القهوة V60 المتكامل مع السيرفر والفلاتر',
    subtitle: 'Glass dripper · server · filters · measuring scoop',
    subtitle_ar: 'قمع زجاجي · سيرفر · فلاتر · مكيال قياس',
    description:
      'Ready-to-brew V60 kit with heat-resistant glass dripper, glass server, paper filters, and measuring scoop. A clean starter set for filter coffee at home.',
    description_ar:
      'طقم V60 جاهز للتحضير يشمل قمعاً زجاجياً مقاوماً للحرارة وسيرفراً وفلاتر ورقية ومكيال قياس. بداية نظيفة لقهوة الفلتر في المنزل.',
    google_taxonomy: TAX.pourover,
    weight_kg: 1.1,
    tags: ['v60', 'hario', 'pour-over', 'set'],
    category: 'Pour-Over & Drip Brewers',
    category_ar: 'أدوات الترشيح والتقطير',
    category_list: ['cat-hb-pourover'],
    stock: 42,
    cost_price: 95,
    original_price: 210,
    seo_title: 'Complete V60 Pour-Over Set with Server',
    seo_description:
      'Hario-style V60 glass dripper set with server and filters — ready for home pour-over.',
    seo_keywords: 'V60 set, pour over kit, glass dripper',
  },
  'it-c7': {
    brand: 'HiBrew',
    name: 'Acaia Lunar Waterproof Espresso Scale',
    name_ar: 'ميزان أكايا لونار الذكي المقاوم للماء لإسبريسو احترافي',
    subtitle: '0.1g pro pad · flow-rate screen · waterproof body',
    subtitle_ar: 'دقة احترافية 0.1 جرام · شاشة تدفق · جسم مقاوم للماء',
    description:
      'Professional waterproof espresso scale with flow-rate display and 0.1 g resolution. Built for busy bars and serious home dial-in sessions under the group head.',
    description_ar:
      'ميزان إسبريسو احترافي مقاوم للماء مع عرض معدل التدفق ودقة 0.1 جرام. مناسب للمقاهي المزدحمة وجلسات الضبط المنزلية الجادة تحت مجموعة الاستخلاص.',
    google_taxonomy: TAX.accessory,
    weight_kg: 0.35,
    tags: ['acaia', 'lunar', 'scale', 'espresso'],
    category: 'Barista Tools & Accessories',
    category_ar: 'أدوات وإكسسوارات الباريستا',
    category_list: ['cat-hb-barista'],
    stock: 12,
    cost_price: 520,
    original_price: 950,
    seo_title: 'Acaia Lunar Waterproof Espresso Scale',
    seo_description:
      'Waterproof Acaia Lunar-style espresso scale with flow rate — 0.1 g for pro dial-in.',
    seo_keywords: 'Acaia Lunar, espresso scale, waterproof scale',
  },
  'it-c9': {
    brand: 'Chemex USA',
    name: 'Classic Chemex Glass Brewer 6-Cup',
    name_ar: 'أداة تحضير كيمكس الزجاجية الكلاسيكية ٦ أكواب',
    subtitle: 'Hourglass borosilicate · wood collar · 6-cup capacity',
    subtitle_ar: 'زجاج بوروسيليكات · طوق خشبي · سعة ٦ أكواب',
    description:
      'Iconic Chemex hourglass brewer in heat-resistant borosilicate glass with a polished wood collar and leather tie. Six-cup capacity for clean, bright filter coffee.',
    description_ar:
      'أداة كيمكس الكلاسيكية من زجاج البوروسيليكات المقاوم للحرارة مع طوق خشبي ورباط جلدي. سعة ٦ أكواب لقهوة فلتر نظيفة ومشرقة.',
    google_taxonomy: TAX.pourover,
    weight_kg: 0.9,
    tags: ['chemex', 'pour-over', '6-cup', 'glass'],
    category: 'Pour-Over & Drip Brewers',
    category_ar: 'أدوات الترشيح والتقطير',
    category_list: ['cat-hb-pourover'],
    stock: 26,
    cost_price: 110,
    original_price: 230,
    seo_title: 'Classic Chemex Glass Brewer 6-Cup',
    seo_description:
      'Classic 6-cup Chemex borosilicate brewer with wood collar — clean filter coffee at home.',
    seo_keywords: 'Chemex 6 cup, glass brewer, pour over',
  },
  'it-c10': {
    brand: 'HiBrew',
    name: 'Stainless Milk Pitcher 450ml with Latte Pen',
    name_ar: 'بتشر تبخير الحليب ستانلس ستيل ٤٥٠ مل مع قلم رسم',
    subtitle: '450ml frothing pitcher · sharp spout · latte art pen',
    subtitle_ar: 'بتشر ٤٥٠ مل · فوهة دقيقة · قلم رسم لاتيه',
    description:
      'Food-grade stainless milk pitcher (450 ml) with a sharp pouring spout and included latte-art pen. Sized for two cappuccinos or one large flat white.',
    description_ar:
      'بتشر حليب ستانلس غذائي سعة ٤٥٠ مل بفوهة صب دقيقة مع قلم رسم لاتيه. مناسب لكابتشينوين أو فلات وايت كبير.',
    google_taxonomy: TAX.accessory,
    weight_kg: 0.35,
    tags: ['pitcher', 'latte-art', 'barista', 'milk'],
    category: 'Barista Tools & Accessories',
    category_ar: 'أدوات وإكسسوارات الباريستا',
    category_list: ['cat-hb-barista'],
    stock: 60,
    cost_price: 38,
    original_price: 95,
    seo_title: 'Stainless Milk Pitcher 450ml with Latte Pen',
    seo_description:
      '450 ml stainless frothing pitcher with latte-art pen — sharp spout for microfoam pouring.',
    seo_keywords: 'milk pitcher, latte art, 450ml pitcher',
  },
};

function request(method, path, body) {
  const url = new URL(path.startsWith('http') ? path : `${API_BASE}${path}`);
  const lib = url.protocol === 'https:' ? https : http;
  const payload = body ? Buffer.from(JSON.stringify(body), 'utf8') : null;
  return new Promise((resolve, reject) => {
    const req = lib.request(
      {
        protocol: url.protocol,
        hostname: url.hostname,
        port: url.port || (url.protocol === 'https:' ? 443 : 80),
        path: `${url.pathname}${url.search}`,
        method,
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json; charset=utf-8',
          ...(payload ? { 'Content-Length': payload.length } : {}),
        },
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          let json = null;
          try {
            json = text ? JSON.parse(text) : null;
          } catch {
            json = { raw: text.slice(0, 300) };
          }
          resolve({ status: res.statusCode || 0, json });
        });
      },
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

async function main() {
  console.log(`API_BASE=${API_BASE}`);
  const list = await request('GET', `/products?store_id=${STORE_ID}&per_page=100`);
  if (list.status >= 400 || !Array.isArray(list.json?.data)) {
    console.error('List failed', list.status, list.json);
    process.exit(1);
  }

  const rows = list.json.data;
  let ok = 0;
  let fail = 0;
  for (const row of rows) {
    const id = String(row.id);
    const patch = BY_ID[id];
    if (!patch) {
      console.warn(`SKIP (no content map): ${id}`);
      continue;
    }
    const body = {
      store_id: STORE_ID,
      ...patch,
      product_type: patch.product_type || 'physical',
      status: 'published',
      is_active: true,
    };
    const res = await request('PATCH', `/products/${encodeURIComponent(id)}?store_id=${STORE_ID}`, body);
    if (res.status >= 200 && res.status < 300) {
      ok += 1;
      const d = res.json?.data || {};
      const descAr = String(d.descriptionAr || d.description_ar || '').slice(0, 24);
      console.log(
        `OK ${id} brand=${d.brand || '-'} seo=${Boolean(d.seoTitle || d.seo_title)} descAr=${descAr ? 'yes' : 'NO'}`,
      );
    } else {
      fail += 1;
      console.error(`FAIL ${id}`, res.status, res.json?.message || res.json);
    }
  }

  console.log(`\nDone. ok=${ok} fail=${fail} total_listed=${rows.length}`);
  if (fail > 0) process.exit(2);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
