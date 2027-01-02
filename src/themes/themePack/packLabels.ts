/** Arabic labels for schema keys and options shown in the customizer. */
const AR: Record<string, string> = {
  productDelivery: 'تكلفة التوصيل في صفحة المنتج', productPayments: 'طرق الدفع في صفحة المنتج', productTogether: 'أكمل طلبك', productReviews: 'تقييمات المنتج', productTrust: 'شريط المزايا في صفحة المنتج',
  mobileBackgroundImage: 'صورة خلفية الجوال',
  countdown: 'العد التنازلي للعروض', payments: 'طرق الدفع المفعّلة', flow: 'طريقة العرض', scroll: 'صف واحد متحرك', bannerButton: 'أزرار اللافتات', frame: 'عرض اللافتات', full: 'كامل العرض',
  endsAt: 'نهاية العد التنازلي', dropdown: 'قائمة منسدلة', social: 'حسابات التواصل', network: 'الشبكة', instagram: 'إنستغرام', facebook: 'فيسبوك', youtube: 'يوتيوب', tiktok: 'تيك توك', snapchat: 'سناب شات', x: 'إكس',
  style: 'المظهر', brand: 'الشعار', topBar: 'الشريط العلوي', header: 'الرأس', footer: 'التذييل', pages: 'صفحات المتجر',
  colors: 'الألوان', fonts: 'الخطوط', primary: 'اللون الأساسي', onPrimary: 'نص الزر', accent: 'لون التمييز', background: 'الخلفية',
  surface: 'لون البطاقات', text: 'النص', muted: 'نص ثانوي', border: 'الحدود', headingEn: 'خط العناوين الإنجليزية',
  bodyEn: 'خط النص الإنجليزي', headingAr: 'خط العناوين العربية', bodyAr: 'خط النص العربي', radius: 'استدارة الحواف',
  spacing: 'المسافات', buttonShape: 'شكل الأزرار', productCard: 'بطاقة المنتج', contentWidth: 'عرض المحتوى', logo: 'الشعار',
  visible: 'ظاهر', link: 'الرابط', layout: 'التخطيط', sticky: 'تثبيت عند التمرير', about: 'نبذة', shopLayout: 'تصميم المتجر',
  shopFilters: 'فلاتر جانبية', shopColumns: 'أعمدة المتجر', productLayout: 'تصميم صفحة المنتج', title: 'العنوان',
  subtitle: 'العنوان الفرعي', slides: 'الشرائح', items: 'العناصر', image: 'الصورة', mobileImage: 'صورة الجوال', button: 'الزر',
  label: 'نص الزر', align: 'المحاذاة', icon: 'الأيقونة', limit: 'العدد', columns: 'الأعمدة', source: 'المنتجات المعروضة',
  body: 'المحتوى', question: 'السؤال', answer: 'الإجابة', root: 'المحتوى', children: 'العناصر', gap: 'التباعد', padding: 'الحشو',
  backgroundImage: 'صورة الخلفية', grow: 'نسبة العرض', stackOnMobile: 'ترتيب عمودي على الجوال', mobileColumns: 'أعمدة الجوال',
  size: 'الحجم', color: 'اللون', alt: 'وصف الصورة', ratio: 'الأبعاد', variant: 'النمط', hideOn: 'إخفاء على',
  hero: 'الواجهة الرئيسية', trust_strip: 'شريط المزايا', categories: 'الفئات', products: 'المنتجات', offers: 'العروض',
  editorial: 'صورة ونص', faq: 'الأسئلة الشائعة', reviews: 'آراء العملاء', blog: 'المدونة', custom: 'قسم مخصص',
  row: 'صف', column: 'عمود', grid: 'شبكة', heading: 'عنوان', start: 'البداية', center: 'الوسط', end: 'النهاية',
  latest: 'الأحدث', featured: 'المميزة', on_sale: 'المخفّضة', mobile: 'الجوال', desktop: 'الحاسوب', sm: 'صغير', md: 'متوسط',
  lg: 'كبير', xl: 'كبير جداً', solid: 'ممتلئ', outline: 'محدد', slider: 'شرائح متحركة', split: 'مقسوم', fullscreen: 'ملء الشاشة',
  boxed: 'داخل إطار', cards: 'بطاقات', circles: 'دوائر', carousel: 'شريط متحرك', tiles: 'مربعات', spotlight: 'منتج بارز',
  banners: 'لافتات', bento: 'فسيفساء', strip: 'شريط عريض', 'image-start': 'الصورة أولاً', 'image-end': 'الصورة أخيراً',
  overlay: 'نص فوق الصورة', accordion: 'قائمة منسدلة', 'two-column': 'عمودان', list: 'قائمة', compact: 'متقارب', normal: 'عادي',
  airy: 'واسع', square: 'مربع', rounded: 'مستدير', pill: 'بيضاوي', minimal: 'بسيط', bordered: 'بإطار', elevated: 'بظل',
  classic: 'كلاسيكي', centered: 'في الوسط', 'two-row': 'صفان', luxury: 'فاخر', studio: 'استوديو', stacked: 'متراص', podium: 'منصة',
  motion: 'الحركة', reveal: 'ظهور الأقسام', animation: 'حركة الظهور', speed: 'السرعة', hover: 'تأثير المرور', heroEffect: 'تأثير الواجهة',
  parallax: 'عمق عند التمرير', smoothScroll: 'تمرير سلس', none: 'بدون', fade: 'تلاشٍ', 'fade-up': 'ظهور للأعلى', zoom: 'تكبير',
  slide: 'انزلاق', stagger: 'ظهور متتابع', slow: 'بطيء', fast: 'سريع', lift: 'ارتفاع', swap: 'تبديل الصورة', marquee: 'شريط نص متحرك',
  magazine: 'مجلة', sidebar: 'شريط جانبي', gallery: 'معرض صور', wide: 'عريض', inMenu: 'إظهار في القائمة', sections: 'الأقسام',
  banner: 'لافتة', highlight: 'نص بارز', valign: 'الموضع العمودي', top: 'أعلى', middle: 'المنتصف', bottom: 'أسفل', shade: 'تعتيم الصورة',
  textColor: 'لون النص', bubbles: 'فقاعات', tabs: 'تبويبات الفئات', bar: 'شريط العنوان', headingAlign: 'محاذاة العناوين', headingSize: 'حجم العناوين',
  cardButton: 'زر البطاقة', cardRatio: 'أبعاد صورة المنتج', hidden: 'مخفي', mega: 'شعار في الوسط وقائمة', searchBar: 'شريط البحث',
  showCategories: 'إظهار الفئات', menu: 'القائمة', help: 'شريط المساعدة', groups: 'أعمدة الروابط', links: 'الروابط',
  truck: 'توصيل', shield: 'ضمان', refresh: 'استرجاع', headset: 'دعم', gift: 'هدية', card: 'دفع', star: 'نجمة', clock: 'وقت',
};

const EN: Record<string, string> = { productDelivery: 'Delivery cost on product page', productPayments: 'Payment methods on product page', productTogether: 'Complete your order', productReviews: 'Product reviews', productTrust: 'Trust strip on product page', mobileBackgroundImage: 'Mobile background image', brand: 'Logo', onPrimary: 'Button text', surface: 'Cards', muted: 'Secondary text', limit: 'Number shown', ratio: 'Image shape', countdown: 'Offer countdown', payments: 'Connected payment methods', flow: 'Display', scroll: 'One scrolling row', bannerButton: 'Banner buttons', frame: 'Banner width', full: 'Full width', endsAt: 'Countdown ends', network: 'Network', social: 'Social links', valign: 'Vertical position', bar: 'Title bar', mega: 'Centered logo with menu', help: 'Help bar', groups: 'Link columns' };

export function packLabel(key: string, ar: boolean): string {
  if (ar && AR[key]) return AR[key];
  if (!ar && EN[key]) return EN[key];
  if (/^[A-Z0-9]/.test(key)) return key;
  const words = key.replace(/([A-Z])/g, ' $1').replace(/[_-]/g, ' ').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}
