/** Starter content for the pages every store on a theme pack gets. Merchants edit their own copy. */
type Std = { slug: string; category: 'legal' | 'information' | 'support'; en: string; ar: string; bodyEn: string; bodyAr: string };

export const PAGE_ALIASES: Record<string, string> = {
  about: 'about-us', contact: 'contact-us', privacy: 'privacy-policy', terms: 'terms-and-conditions',
  refund: 'return-policy', returns: 'return-policy', 'refund-policy': 'return-policy', shipping: 'shipping-policy',
  policy_privacy: 'privacy-policy', policy_terms: 'terms-and-conditions', policy_refund: 'return-policy',
};
export const pageSlug = (s: string) => (Object.prototype.hasOwnProperty.call(PAGE_ALIASES, s) ? PAGE_ALIASES[s] : s);

export const STANDARD_PAGES: Std[] = [
  {
    slug: 'about-us', category: 'information', en: 'About us', ar: 'من نحن',
    bodyEn: `### Who we are
{STORE_NAME} is an online store serving customers in Saudi Arabia. We choose our products with care and aim to make shopping simple and clear.

### What matters to us
- Clear product details and prices.
- Careful handling of every order.
- Helpful support before and after your purchase.

### Get in touch
Questions or suggestions are always welcome through our Contact us page.`,
    bodyAr: `### من نحن
{STORE_NAME} متجر إلكتروني يخدم العملاء في المملكة العربية السعودية. نختار منتجاتنا بعناية ونسعى إلى تجربة تسوق سهلة وواضحة.

### ما يهمنا
- تفاصيل وأسعار واضحة للمنتجات.
- عناية بكل طلب.
- دعم متعاون قبل الشراء وبعده.

### تواصل معنا
نرحب دائماً بأسئلتك واقتراحاتك عبر صفحة تواصل معنا.`,
  },
  {
    slug: 'contact-us', category: 'support', en: 'Contact us', ar: 'تواصل معنا',
    bodyEn: `### We are happy to help
Contact {STORE_NAME} with any question about our products or your order. Please include your order number so we can help you faster.

You can follow your order at any time on the Track order page.`,
    bodyAr: `### يسعدنا مساعدتك
تواصل مع {STORE_NAME} لأي استفسار عن منتجاتنا أو عن طلبك. يرجى ذكر رقم الطلب لنتمكن من مساعدتك بشكل أسرع.

يمكنك متابعة طلبك في أي وقت من صفحة تتبع الطلب.`,
  },
  {
    slug: 'privacy-policy', category: 'legal', en: 'Privacy policy', ar: 'سياسة الخصوصية',
    bodyEn: `### About this policy
This policy explains how {STORE_NAME} collects and uses your personal data, in line with the Personal Data Protection Law of Saudi Arabia.

### Data we collect
- Your name, mobile number, email address and delivery address.
- Details of your orders and payments.
- Basic technical data needed to run the store.

### How we use it
- To process and deliver your orders.
- To manage your account and answer your requests.
- To meet legal and accounting duties.
- To send offers only when you have agreed. You can opt out at any time.

### Sharing
We share only what is needed with delivery and payment providers and the services that run this store, or when the law requires it. We do not sell your personal data.

### Your rights
You may ask to access, correct or delete your personal data, or withdraw your consent, by contacting us.`,
    bodyAr: `### عن هذه السياسة
توضح هذه السياسة كيف يجمع {STORE_NAME} بياناتك الشخصية ويستخدمها وفقاً لنظام حماية البيانات الشخصية في المملكة العربية السعودية.

### البيانات التي نجمعها
- الاسم ورقم الجوال والبريد الإلكتروني وعنوان التوصيل.
- تفاصيل طلباتك ومدفوعاتك.
- بيانات تقنية أساسية لازمة لتشغيل المتجر.

### كيف نستخدمها
- لمعالجة طلباتك وتوصيلها.
- لإدارة حسابك والرد على استفساراتك.
- للوفاء بالالتزامات النظامية والمحاسبية.
- لإرسال العروض فقط بعد موافقتك، ويمكنك إلغاء الاشتراك في أي وقت.

### مشاركة البيانات
نشارك القدر اللازم فقط مع مزودي التوصيل والدفع والخدمات التي تشغّل المتجر، أو عندما يتطلب النظام ذلك. ولا نبيع بياناتك الشخصية.

### حقوقك
يمكنك طلب الاطلاع على بياناتك الشخصية أو تصحيحها أو حذفها أو سحب موافقتك عبر التواصل معنا.`,
  },
  {
    slug: 'terms-and-conditions', category: 'legal', en: 'Terms and conditions', ar: 'الشروط والأحكام',
    bodyEn: `### Using this store
By browsing or ordering from {STORE_NAME} you agree to these terms.

### Products and prices
We try to show products accurately. Prices are in Saudi riyals. The final total, including delivery, is shown at checkout before you confirm.

### Orders
An order is accepted once we confirm it. We may cancel an order if a product is unavailable or a price was shown in error, and we refund any amount paid for it.

### Payment
You can pay with the methods shown at checkout.

### Your account
Please give correct details and keep access to your account secure.

### Governing law
These terms follow the laws of Saudi Arabia. Nothing in them limits your rights under the E-Commerce Law.`,
    bodyAr: `### استخدام المتجر
بتصفحك {STORE_NAME} أو الطلب منه فإنك توافق على هذه الشروط.

### المنتجات والأسعار
نحرص على عرض المنتجات بدقة. الأسعار بالريال السعودي، ويظهر الإجمالي النهائي شاملاً التوصيل في صفحة إتمام الشراء قبل التأكيد.

### الطلبات
يُقبل الطلب بعد تأكيدنا له. ويجوز لنا إلغاء الطلب إذا لم يتوفر المنتج أو ظهر سعره بشكل خاطئ، مع إعادة أي مبلغ مدفوع عنه.

### الدفع
يمكنك الدفع بإحدى الوسائل المعروضة عند إتمام الشراء.

### حسابك
يرجى تقديم بيانات صحيحة والمحافظة على أمان الدخول إلى حسابك.

### النظام المطبق
تخضع هذه الشروط لأنظمة المملكة العربية السعودية، ولا يحد أي منها من حقوقك بموجب نظام التجارة الإلكترونية.`,
  },
  {
    slug: 'return-policy', category: 'legal', en: 'Return and refund policy', ar: 'سياسة الاسترجاع والاسترداد',
    bodyEn: `### Returns
You may return a product within 7 days of receiving it, as long as it is unused and in its original condition.

### Exceptions
Some products cannot be returned, as allowed by the Saudi E-Commerce Law, such as custom-made items, perishable goods and products that cannot be resold for health reasons once opened.

### Damaged or wrong items
If an item arrives damaged, faulty or different from what you ordered, contact us with your order number and photos.

### How to return
Contact {STORE_NAME} with your order number. We will explain the next steps.

### Refunds
After we receive and check the item, we refund you through the original payment method or another method agreed with you.`,
    bodyAr: `### الاسترجاع
يمكنك إرجاع المنتج خلال 7 أيام من استلامه، بشرط ألا يكون مستخدماً وأن يكون بحالته الأصلية.

### الاستثناءات
لا يمكن إرجاع بعض المنتجات وفق ما يجيزه نظام التجارة الإلكترونية السعودي، مثل المنتجات المصنوعة حسب الطلب والمنتجات القابلة للتلف والمنتجات التي لا يمكن إعادة بيعها لأسباب صحية بعد فتحها.

### المنتجات التالفة أو الخاطئة
إذا وصلك منتج تالف أو معيب أو مختلف عما طلبته، تواصل معنا مع ذكر رقم الطلب وإرفاق صور.

### طريقة الإرجاع
تواصل مع {STORE_NAME} مع ذكر رقم الطلب، وسنوضح لك الخطوات التالية.

### استرداد المبلغ
بعد استلام المنتج وفحصه نعيد المبلغ بوسيلة الدفع الأصلية أو بوسيلة أخرى نتفق عليها معك.`,
  },
  {
    slug: 'shipping-policy', category: 'legal', en: 'Shipping policy', ar: 'سياسة الشحن',
    bodyEn: `### Delivery areas and fees
{STORE_NAME} delivers to the areas available at checkout. The delivery fee and any estimated time are shown there before you confirm your order.

### Tracking
Follow your order on the Track order page using your order number and mobile number.

### Delays
If your order is delayed, contact us and we will help.`,
    bodyAr: `### مناطق التوصيل والرسوم
يوصل {STORE_NAME} إلى المناطق المتاحة عند إتمام الشراء. وتظهر رسوم التوصيل والمدة المتوقعة إن وُجدت قبل تأكيد الطلب.

### التتبع
تابع طلبك من صفحة تتبع الطلب باستخدام رقم الطلب ورقم الجوال.

### التأخير
إذا تأخر طلبك فتواصل معنا وسنساعدك.`,
  },
];
