import type { PackStore } from '../../../themes/themePack/packUi';
import type { BiText, ThemePack } from '../../../themes/themePack/themePackSchema';

/** Placeholder catalog for the Master preview only. Live stores always show their own data. */
const NAMES: Record<string, string> = {
  home: 'Sofas|كنب,Beds|أسرّة,Tables|طاولات,Chairs|كراسي,Lighting|إضاءة,Decor|ديكور,Rugs|سجاد,Storage|تخزين',
  fashion: 'Dresses|فساتين,Abayas|عبايات,Shirts|قمصان,Shoes|أحذية,Bags|حقائب,Accessories|إكسسوارات',
  beauty: 'Skincare|العناية بالبشرة,Makeup|مكياج,Hair care|العناية بالشعر,Body care|العناية بالجسم,Tools|أدوات,Sets|مجموعات',
  perfume: 'Oud|عود,Musk|مسك,Incense|بخور,Oils|زيوت عطرية,Gift sets|أطقم هدايا,Home scents|معطرات المنزل',
  food: 'Dates|تمور,Coffee|قهوة,Sweets|حلويات,Nuts|مكسرات,Honey|عسل,Gift boxes|علب هدايا',
  electronics: 'Phones|هواتف,Laptops|حواسيب,Audio|صوتيات,Watches|ساعات,Cameras|كاميرات,Accessories|ملحقات',
  jewelry: 'Rings|خواتم,Necklaces|قلائد,Bracelets|أساور,Earrings|أقراط,Sets|أطقم,Watches|ساعات',
  kids: 'Toys|ألعاب,Clothing|ملابس,Books|كتب,Baby|مواليد,School|مدرسة,Games|ألعاب ذهنية',
  general: 'New in|وصل حديثاً,Best sellers|الأكثر مبيعاً,Essentials|أساسيات,Accessories|إكسسوارات,Gifts|هدايا,Collections|مجموعات',
};
const bi = (en: string, ar: string): BiText => ({ en, ar });

/** Plain photos from the pack. Pictures with a version per language carry printed text, so they are left out. */
function photos(pack: ThemePack): string[] {
  const clean = new Set<string>();
  const printed = new Set<string>();
  const walk = (v: any) => {
    if (!v || typeof v !== 'object') return;
    const img = v.image;
    if (typeof img === 'string' && img) {
      const text = v.imageAr || v.mobileImageAr || /pay|checkout/i.test(img.split('/').pop() + ' ' + (v.alt?.en || ''));
      (text ? printed : clean).add(img);
    }
    Object.values(v).forEach(walk);
  };
  walk([...pack.sections.filter((s) => s.type !== 'hero'), ...pack.sections.filter((s) => s.type === 'hero')]);
  const out = [...clean].filter((x) => !printed.has(x));
  return out.length ? out : [pack.preview].filter((x) => x && !printed.has(x));
}

export function previewSamples(pack: ThemePack, asset: (p: string) => string): PackStore {
  const pics = photos(pack).map(asset);
  const pic = (i: number) => (pics.length ? pics[i % pics.length] : '');
  const names = (NAMES[pack.category] || NAMES.general).split(',').map((n) => bi(...(n.split('|') as [string, string])));
  if (names.length < 8) names.push(bi('Offers', 'العروض'), bi('Bundles', 'باقات'));
  const categories = names.map((title, i) => ({ id: `sample-${i}`, title, image: pic(i) }));
  return {
    name: bi('Your Store', 'متجرك'), logo: '', phone: '', email: '', cartCount: 0,
    categories,
    sample: true,
    pays: [bi('Card', 'بطاقة'), bi('Apple Pay', 'أبل باي'), bi('Cash on delivery', 'الدفع عند الاستلام'), bi('Bank transfer', 'تحويل بنكي')],
    subs: categories.slice(0, 6).flatMap((c, i) => [1, 2].map((n) => ({ id: `sub-${i}-${n}`, parent: c.id, title: bi(`${c.title.en} ${n}`, `${c.title.ar} ${n}`) }))),
    products: Array.from({ length: 16 }, (_, i) => {
      const c = categories[i % categories.length];
      return {
        id: `p${i}`, title: bi(`Sample product ${i + 1}`, `منتج تجريبي ${i + 1}`), price: 100 + i * 25, compareAt: i % 3 ? undefined : 150 + i * 25,
        image: pic(i + 1), gallery: [pic(i + 1), pic(i + 2)], hover: pic(i + 2), inStock: true, featured: i < 4, endsAt: i ? undefined : new Date(Date.now() + 2 * 864e5).toISOString(),
        category: c.title, cats: [c.id, `sub-${i % categories.length}-${i < categories.length ? 1 : 2}`], stock: i ? 20 : 4,
        specs: [{ name: bi('SKU', 'رمز المنتج'), value: bi(`SKU-00${i + 1}`, `SKU-00${i + 1}`) }, { name: bi('Specification', 'مواصفة'), value: bi('From your product fields', 'من حقول منتجك') }], description: bi('Your product description appears here.', 'يظهر وصف منتجك هنا.'),
      };
    }),
    reviews: [
      bi('A real review from your customers appears here, in their own words.', 'يظهر هنا تقييم حقيقي من عملائك بكلماتهم.'),
      bi('Longer reviews wrap neatly, and every card keeps the same height.', 'التقييمات الأطول تظهر مرتبة داخل البطاقة، وتبقى جميع البطاقات بالارتفاع نفسه.'),
      bi('Each card shows the name, stars and product photo.', 'تعرض كل بطاقة الاسم والنجوم وصورة المنتج.'),
    ].map((quote, i) => ({ id: `r${i}`, rating: 5, image: pic(i + 3), author: bi(`Customer ${i + 1}`, `عميل ${i + 1}`), quote })),
    posts: [1, 2, 3].map((i) => ({ id: `b${i}`, image: pic(i), title: bi(`Article ${i}`, `مقال ${i}`), excerpt: bi('Your article summary.', 'ملخص مقالك.'), content: bi('Your article content.', 'محتوى مقالك.') })),
  };
}
