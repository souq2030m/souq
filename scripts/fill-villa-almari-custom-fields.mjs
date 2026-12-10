#!/usr/bin/env node
/**
 * Fill KSA Dual-Door Villa Coffee Almari with ALL purchase custom-field TYPES
 * (dropdown list) + Learn More / Specs — store-coffee only.
 *
 *   node scripts/fill-villa-almari-custom-fields.mjs
 *   API_BASE=https://mieraf-ksa.com/api node scripts/fill-villa-almari-custom-fields.mjs
 */
import http from 'node:http';
import https from 'node:https';

const API_BASE = String(process.env.API_BASE || 'http://localhost:3011/api').replace(/\/$/, '');
const STORE_ID = 'store-coffee';
const PRODUCT_ID = 'hb-almari-dual-door-villa';

/** Prefer Hostinger-live isolated webp (cutout PNGs were 404 until allowlisted). */
const IMG = {
  kit: '/images/hibrew_barista_kit_isolated.webp',
  scale: '/images/hibrew_scale_isolated.webp',
  cup: '/images/hibrew_ceramic_cup_isolated.webp',
  grinder: '/images/hibrew_grinder_isolated.webp',
  espresso: '/images/hibrew_espresso_isolated.webp',
};

/** Learn More + Specs (Content) keep product story; purchase = every dropdown type. */
const LEARN_AND_SPECS = [
  {
    id: 'learn-more-villa-led',
    name: 'Warm LED Cove Lighting',
    nameAr: 'إضاءة LED دافئة مخفية',
    type: 'Content',
    required: false,
    hidden: false,
    contentEn:
      'Recessed warm LED cove lighting softens the hospitality niche so cups, glassware, and the espresso machine glow without harsh glare.',
    contentAr:
      'إضاءة LED دافئة مخفية تبرز ركن الضيافة بهدوء؛ تضيء الأكواب والماكينة دون وهج مزعج.',
    options: [],
    extraPrice: 0,
  },
  {
    id: 'learn-more-villa-storage',
    name: 'Dual-Door Storage for Full Espresso Setup',
    nameAr: 'تخزين ببابين لمحطة إسبريسو كاملة',
    type: 'Content',
    required: false,
    hidden: false,
    contentEn:
      'Tall dual glass doors display cups and syrups while deep lower cabinets hide the knock box, spare beans, and filters.',
    contentAr:
      'أبواب زجاجية مزدوجة لعرض الأكواب، وخزائن سفلية تخفي صندوق الطرق والبن والفلاتر.',
    options: [],
    extraPrice: 0,
  },
  {
    id: 'learn-more-villa-marble',
    name: 'Scratch-Resistant Marble Worktop',
    nameAr: 'سطح رخامي مقاوم للخدش',
    type: 'Content',
    required: false,
    hidden: false,
    contentEn: 'Marble-look worktop handles hot portafilters and milk pitchers daily.',
    contentAr: 'سطح رخامي يتحمل حرارة البورتافلتر وبتشر الحليب يومياً.',
    options: [],
    extraPrice: 0,
  },
  {
    id: 'learn-more-villa-power',
    name: 'Hidden Power Track & Cable Management',
    nameAr: 'مسار كهرباء مخفي وتنظيم الأسلاك',
    type: 'Content',
    required: false,
    hidden: false,
    contentEn: 'Recessed power track keeps machine and grinder cables tidy behind the niche.',
    contentAr: 'مسار كهرباء مخفي يحافظ على ترتيب أسلاك الماكينة والمطحنة.',
    options: [],
    extraPrice: 0,
  },
  {
    id: 'catalog-spec-width',
    name: 'Overall Width',
    nameAr: 'العرض الإجمالي',
    type: 'Content',
    required: false,
    hidden: false,
    contentEn: '120 cm',
    contentAr: '١٢٠ سم',
    options: [],
    extraPrice: 0,
  },
  {
    id: 'catalog-spec-depth',
    name: 'Depth',
    nameAr: 'العمق',
    type: 'Content',
    required: false,
    hidden: false,
    contentEn: '55 cm',
    contentAr: '٥٥ سم',
    options: [],
    extraPrice: 0,
  },
  {
    id: 'catalog-spec-height',
    name: 'Height',
    nameAr: 'الارتفاع',
    type: 'Content',
    required: false,
    hidden: false,
    contentEn: '185 cm',
    contentAr: '١٨٥ سم',
    options: [],
    extraPrice: 0,
  },
  {
    id: 'catalog-spec-worktop',
    name: 'Worktop',
    nameAr: 'سطح العمل',
    type: 'Content',
    required: false,
    hidden: false,
    contentEn: 'Marble-look sintered stone',
    contentAr: 'حجر ملبّد بمظهر رخامي',
    options: [],
    extraPrice: 0,
  },
  {
    id: 'catalog-spec-finish',
    name: 'Cabinet Finish',
    nameAr: 'تشطيب الخزانة',
    type: 'Content',
    required: false,
    hidden: false,
    contentEn: 'Warm walnut veneer + dual glass doors',
    contentAr: 'قشرة جوز دافئة + أبواب زجاجية مزدوجة',
    options: [],
    extraPrice: 0,
  },
  {
    id: 'catalog-spec-lighting',
    name: 'Lighting',
    nameAr: 'الإضاءة',
    type: 'Content',
    required: false,
    hidden: false,
    contentEn: 'Warm LED cove (switchable)',
    contentAr: 'إضاءة LED دافئة (قابلة للتشغيل)',
    options: [],
    extraPrice: 0,
  },
  {
    id: 'catalog-spec-power',
    name: 'Power',
    nameAr: 'الكهرباء',
    type: 'Content',
    required: false,
    hidden: false,
    contentEn: 'Hidden dual-outlet track · 220V KSA',
    contentAr: 'مسار مخرجين مخفي · ٢٢٠ فولت السعودية',
    options: [],
    extraPrice: 0,
  },
  {
    id: 'catalog-spec-weight',
    name: 'Shipping Weight',
    nameAr: 'وزن الشحن',
    type: 'Content',
    required: false,
    hidden: false,
    contentEn: '85 kg',
    contentAr: '٨٥ كجم',
    options: [],
    extraPrice: 0,
  },
  {
    id: 'catalog-spec-warranty',
    name: 'Warranty',
    nameAr: 'الضمان',
    type: 'Content',
    required: false,
    hidden: false,
    contentEn: '2-year structure & hardware (KSA)',
    contentAr: 'سنتان على الهيكل والمفاصل (السعودية)',
    options: [],
    extraPrice: 0,
  },
];

/** Every dropdown field type for buy-page demo on this product. */
const ALL_TYPE_PURCHASE_FIELDS = [
  {
    id: 'cf-finish-choice',
    name: 'Cabinet Finish',
    nameAr: 'تشطيب الخزانة',
    type: 'Single Choice',
    required: true,
    hidden: false,
    description: 'Single Choice – Text: veneer finish for delivery.',
    descriptionAr: 'اختيار واحد – نص: تشطيب القشرة عند التسليم.',
    extraPrice: 0,
    options: [
      { label: 'Warm Walnut (default)', labelAr: 'جوز دافئ (افتراضي)', price: 0 },
      { label: 'Fluted Oak upgrade', labelAr: 'ترقية بلوط محزّز', price: 350 },
      { label: 'Matte Black & Gold', labelAr: 'أسود مطفي وذهبي', price: 450 },
    ],
  },
  {
    id: 'cf-care-warranty',
    name: 'Care & Warranty Plan',
    nameAr: 'خطة الرعاية والضمان',
    type: 'Single Choice',
    required: true,
    hidden: false,
    description: 'Official KSA coverage for structure, hinges, and LED cove.',
    descriptionAr: 'تغطية رسمية في السعودية للهيكل والمفاصل وإضاءة LED.',
    extraPrice: 0,
    options: [
      { label: '2-Year Standard Agency Warranty', labelAr: 'ضمان وكيل سنتين قياسي', price: 0 },
      { label: 'HiBrew Care+ 3 Years (extended)', labelAr: 'هاي برو كير+ ٣ سنوات', price: 299 },
    ],
  },
  {
    id: 'cf-install-note',
    name: 'Installation Notes',
    nameAr: 'ملاحظات التركيب',
    type: 'Short Text',
    required: false,
    hidden: false,
    description: 'Short Text: floor type, elevator, or villa floor number.',
    descriptionAr: 'نص قصير: نوع الأرضية أو المصعد أو رقم الطابق.',
    extraPrice: 0,
    options: [],
  },
  {
    id: 'cf-gift-wrap',
    name: 'Gift Message Card',
    nameAr: 'بطاقة إهداء',
    type: 'Long Text',
    required: false,
    hidden: false,
    description: 'Long Text: optional Arabic/English message inside the niche.',
    descriptionAr: 'نص طويل: رسالة اختيارية داخل ركن الخزانة.',
    extraPrice: 25,
    options: [],
  },
  {
    id: 'cf-demo-number',
    name: 'Extra Shelf Units',
    nameAr: 'وحدات رف إضافية',
    type: 'Number',
    required: false,
    hidden: false,
    description: 'Number: how many optional inner shelves to add (0–4).',
    descriptionAr: 'رقم: عدد الرفوف الداخلية الإضافية (٠–٤).',
    extraPrice: 75,
    options: [],
  },
  {
    id: 'cf-demo-single-image',
    name: 'Barista Welcome Kit',
    nameAr: 'طقم ترحيب باريستا',
    type: 'Single Choice Image',
    required: false,
    hidden: false,
    description: 'Single Choice – Image: pick one welcome kit.',
    descriptionAr: 'اختيار واحد – صورة: اختر طقم ترحيب واحد.',
    extraPrice: 0,
    options: [
      {
        label: 'Starter Kit',
        labelAr: 'طقم البداية',
        imageUrl: IMG.kit,
        price: 99,
        compareAtPrice: 149,
      },
      {
        label: 'Scale Bundle',
        labelAr: 'باقة الميزان',
        imageUrl: IMG.scale,
        price: 129,
        compareAtPrice: 179,
      },
    ],
  },
  {
    id: 'cf-demo-single-color',
    name: 'Hardware Accent Color',
    nameAr: 'لون لمسات المعدن',
    type: 'Single Choice Color',
    required: false,
    hidden: false,
    description: 'Single Choice – Color: handle / trim accent.',
    descriptionAr: 'اختيار واحد – لون: لون المقابض والإطار.',
    extraPrice: 0,
    options: [
      { label: '#8B5A2B', labelAr: 'نحاسي دافئ', price: 0 },
      { label: '#171717', labelAr: 'أسود مطفي', price: 49 },
      { label: '#C9A227', labelAr: 'ذهبي', price: 79 },
    ],
  },
  {
    id: 'cf-demo-multi-text',
    name: 'Extra Accessories',
    nameAr: 'إكسسوارات إضافية',
    type: 'Multiple Choice',
    required: false,
    hidden: false,
    description: 'Multiple Choice – Text: select any add-ons.',
    descriptionAr: 'اختيار متعدد – نص: اختر أي إضافات.',
    extraPrice: 0,
    options: [
      { label: 'Soft-close drawer kit', labelAr: 'طقم أدراج إغلاق ناعم', price: 120 },
      { label: 'Anti-tip wall anchors', labelAr: 'مثبتات جدارية', price: 45 },
      { label: 'Spare LED strip', labelAr: 'شريط LED احتياطي', price: 89 },
    ],
  },
  {
    id: 'cf-demo-multi-image',
    name: 'Gift Cup / Gear Packs',
    nameAr: 'باقات أكواب وأدوات',
    type: 'Multiple Choice Image',
    required: false,
    hidden: false,
    description: 'Multiple Choice – Image: add gift packs.',
    descriptionAr: 'اختيار متعدد – صورة: أضف باقات هدية.',
    extraPrice: 0,
    options: [
      {
        label: 'Ceramic cups set',
        labelAr: 'طقم أكواب سيراميك',
        imageUrl: IMG.cup,
        price: 95,
        compareAtPrice: 140,
      },
      {
        label: 'Espresso demo gear',
        labelAr: 'أدوات عرض إسبريسو',
        imageUrl: IMG.espresso,
        price: 149,
        compareAtPrice: 199,
      },
      {
        label: 'Grinder care pack',
        labelAr: 'باقة عناية المطحنة',
        imageUrl: IMG.grinder,
        price: 79,
        compareAtPrice: 110,
      },
    ],
  },
  {
    id: 'cf-demo-multi-color',
    name: 'Interior LED Mood Colors',
    nameAr: 'ألوان إضاءة داخلية',
    type: 'Multiple Choice Color',
    required: false,
    hidden: false,
    description: 'Multiple Choice – Color: optional LED moods (multi).',
    descriptionAr: 'اختيار متعدد – لون: أوضاع إضاءة اختيارية.',
    extraPrice: 35,
    options: [
      { label: '#F5E6C8', labelAr: 'دافئ', price: 0 },
      { label: '#9EC5FE', labelAr: 'بارد', price: 0 },
      { label: '#E8B4B8', labelAr: 'وردي خفيف', price: 0 },
    ],
  },
  {
    id: 'cf-demo-image-upload',
    name: 'Villa Placement Photo',
    nameAr: 'صورة مكان التركيب',
    type: 'Image Upload',
    required: false,
    hidden: false,
    description: 'Image Upload: photo of the wall / niche for install team.',
    descriptionAr: 'رفع صورة: صورة الجدار أو الركن لفريق التركيب.',
    extraPrice: 0,
    options: [],
  },
  {
    id: 'cf-demo-file-upload',
    name: 'Floor Plan / PDF',
    nameAr: 'مخطط الأرضية / PDF',
    type: 'File Upload',
    required: false,
    hidden: false,
    description: 'File Upload: optional floor plan or PDF notes.',
    descriptionAr: 'رفع ملف: مخطط أو ملاحظات PDF اختيارية.',
    extraPrice: 0,
    options: [],
  },
  {
    id: 'cf-demo-date',
    name: 'Preferred Delivery Date',
    nameAr: 'تاريخ التوصيل المفضل',
    type: 'Date',
    required: false,
    hidden: false,
    description: 'Date: preferred delivery day in KSA.',
    descriptionAr: 'تاريخ: يوم التوصيل المفضل في السعودية.',
    extraPrice: 0,
    options: [],
  },
  {
    id: 'cf-demo-time',
    name: 'Preferred Time Window',
    nameAr: 'الوقت المفضل',
    type: 'Time',
    required: false,
    hidden: false,
    description: 'Time: preferred delivery window start.',
    descriptionAr: 'وقت: بداية نافذة التوصيل المفضلة.',
    extraPrice: 0,
    options: [],
  },
  {
    id: 'cf-demo-datetime',
    name: 'Install Appointment',
    nameAr: 'موعد التركيب',
    type: 'Date and Time',
    required: false,
    hidden: false,
    description: 'Date and Time: on-site install appointment.',
    descriptionAr: 'تاريخ ووقت: موعد التركيب في الموقع.',
    extraPrice: 0,
    options: [],
  },
  {
    id: 'cf-demo-location',
    name: 'Villa District / City',
    nameAr: 'الحي / المدينة',
    type: 'Location',
    required: false,
    hidden: false,
    description: 'Location: district or city for logistics.',
    descriptionAr: 'موقع: الحي أو المدينة للشحن.',
    extraPrice: 0,
    options: [],
  },
  {
    id: 'cf-demo-color-picker',
    name: 'Custom Accent HEX',
    nameAr: 'لون مخصص HEX',
    type: 'Color Selector',
    required: false,
    hidden: false,
    description: 'Color Picker: free HEX for a custom accent stripe.',
    descriptionAr: 'محدد اللون: أي HEX لشريط لوني مخصص.',
    extraPrice: 120,
    options: [],
  },
  {
    id: 'cf-demo-size',
    name: 'Niche Width Fit',
    nameAr: 'عرض الركن المناسب',
    type: 'Size Selector',
    required: false,
    hidden: false,
    description: 'Size Selector: niche width fit option.',
    descriptionAr: 'محدد المقاس: خيار عرض الركن.',
    extraPrice: 0,
    options: [
      { label: '110 cm niche', labelAr: 'ركن ١١٠ سم', price: 0 },
      { label: '120 cm standard', labelAr: 'قياسي ١٢٠ سم', price: 0 },
      { label: '130 cm wide', labelAr: 'واسع ١٣٠ سم', price: 180 },
    ],
  },
  {
    id: 'cf-demo-divider',
    name: 'Gift & Personalization',
    nameAr: 'الإهداء والتخصيص',
    type: 'Divider',
    required: false,
    hidden: false,
    description: '',
    descriptionAr: '',
    extraPrice: 0,
    options: [],
  },
  {
    id: 'cf-demo-content-note',
    name: 'Install Reminder',
    nameAr: 'تذكير التركيب',
    type: 'Content',
    required: false,
    hidden: false,
    contentEn: 'Content block: white-glove install is scheduled after payment confirmation in your city.',
    contentAr: 'محتوى: يتم جدولة التركيب الفاخر بعد تأكيد الدفع في مدينتك.',
    description: '',
    descriptionAr: '',
    extraPrice: 0,
    options: [],
  },
  // Conditional Visibility demo: gift card only after Care+ selected (rule stored; UI may use conditions)
  {
    id: 'cf-demo-conditional-note',
    name: 'Care+ Priority Slot Note',
    nameAr: 'ملاحظة أولوية كير+',
    type: 'Short Text',
    required: false,
    hidden: false,
    description: 'Shows when Care+ is selected (conditional visibility).',
    descriptionAr: 'يظهر عند اختيار كير+ (ظهور شرطي).',
    conditionalRule: 'cf-care-warranty equals HiBrew Care+ 3 Years (extended)',
    conditions: [
      {
        fieldId: 'cf-care-warranty',
        operator: 'equals',
        value: 'HiBrew Care+ 3 Years (extended)',
      },
    ],
    conditionJoin: 'AND',
    extraPrice: 0,
    options: [],
  },
];

const CUSTOM_FIELDS = [...LEARN_AND_SPECS, ...ALL_TYPE_PURCHASE_FIELDS];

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
          'X-Store-Id': STORE_ID,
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
            json = { raw: text.slice(0, 400) };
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
  console.log(
    `PATCH ${PRODUCT_ID} total=${CUSTOM_FIELDS.length} purchaseTypes=${ALL_TYPE_PURCHASE_FIELDS.length}`,
  );

  const res = await request(
    'PATCH',
    `/products/${encodeURIComponent(PRODUCT_ID)}?store_id=${STORE_ID}`,
    {
      store_id: STORE_ID,
      custom_fields: CUSTOM_FIELDS,
      status: 'published',
      is_active: true,
    },
  );
  if (res.status < 200 || res.status >= 300) {
    console.error('PATCH failed', res.status, res.json?.message || res.json);
    process.exit(2);
  }

  const saved = res.json?.data || res.json || {};
  const cf = saved.custom_fields || saved.customFields || [];
  const types = {};
  for (const f of cf) {
    const t = String(f.type || 'unknown');
    types[t] = (types[t] || 0) + 1;
  }
  console.log(`OK saved=${cf.length}`);
  console.log('types:', types);
  for (const f of ALL_TYPE_PURCHASE_FIELDS) {
    const hit = cf.find((x) => x.id === f.id);
    console.log(`  ${hit ? '✓' : '✗'} ${f.type} → ${f.id}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
