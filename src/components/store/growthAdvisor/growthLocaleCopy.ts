/** Legacy + action_key Arabic copy for Growth Advisor (no-language-mix). */

const NO_SALES_AR = 'بدون ضمان نسبة مبيعات';
const ESTIMATE_AR = 'تقدير فقط — بدون ضمان';
const OPS_AR = `عمليات أوضح من البيانات الحقيقية (${NO_SALES_AR})`;

/** True when string has Latin letters and no Arabic script (API EN leak). */
export function growthLooksLatinOnly(text: string): boolean {
  const t = (text || '').trim();
  if (!t) return false;
  if (/[\u0600-\u06FF]/.test(t)) return false;
  return /[A-Za-z]/.test(t);
}

/** Blanket AR fallback from harden — treat as empty so action_key / EN maps can win. */
export function isGrowthGenericTitleAr(text: string): boolean {
  const t = (text || '').trim();
  return t === '' || t === 'إشارة المتجر' || t === 'إجراء المتجر';
}

export function isGrowthGenericBodyAr(text: string): boolean {
  const t = (text || '').trim();
  return (
    t === '' ||
    t === 'إعداد ناقص أو فرصة لهذا المتجر.' ||
    t === 'إعداد ناقص أو فرصة لهذا المتجر'
  );
}

export const GROWTH_BENEFIT_AR_BY_ACTION: Record<string, string> = {
  fix_payment_gateway_connection: `يعيد مسار إتمام الشراء (${NO_SALES_AR})`,
  connect_payment_gateway: `يتيح إتمام الشراء بالدفع الإلكتروني (${NO_SALES_AR})`,
  setup_shipping_basics: `يزيل عائق خطوة الشحن (${NO_SALES_AR})`,
  process_stale_orders: `يحمي ثقة العميل (${NO_SALES_AR})`,
  publish_first_products: `يتيح التصفح وإتمام الشراء (${NO_SALES_AR})`,
  add_missing_product_images: `يعزز ثقة الكتالوج (${NO_SALES_AR})`,
  complete_basic_seo_fields: 'يمكن إكمال الإعداد الآن؛ الترتيب في البحث يبقى خارج المنصة (بدون ضمان)',
  configure_whatsapp_channel: `يحسّن التواصل بعد الطلب (${NO_SALES_AR})`,
  complete_shipping_setup: `تسعير الشحن حسب المدينة يعمل (${NO_SALES_AR})`,
  restock_out_of_stock: `يعيد صفوف الكتالوج القابلة للشراء (${NO_SALES_AR})`,
  top_up_low_stock: `يقلل مخاطر نفاد المخزون (${NO_SALES_AR})`,
  create_store_categories: `تنقل أوضح في الكتالوج (${NO_SALES_AR})`,
  setup_homepage_hero: `انطباع أول أقوى (${NO_SALES_AR})`,
  feature_top_seller: `قد يحسّن اكتشاف المنتجات المثبتة (${ESTIMATE_AR})`,
  raise_basket_value: `تحسين قيمة السلة (${ESTIMATE_AR})`,
  improve_repeat_purchase: `زيادة إعادة الشراء (${ESTIMATE_AR})`,
  create_simple_welcome_offer: `أثر العرض (${ESTIMATE_AR})`,
  connect_social_channel: 'يتيح النشر والإحصاءات الحقيقية في مركز السوشال (بدون ضمان وصول)',
  recover_unpaid_checkouts: `أثر استرداد الطلبات غير المكتملة (${ESTIMATE_AR})`,
  consider_bnpl_gateway: `خيار تقسيط اختياري عند الشراء (${NO_SALES_AR})`,
  complete_missing_product_names: OPS_AR,
  fix_negative_stock: OPS_AR,
  review_abandoned_carts: OPS_AR,
  complete_missing_descriptions: OPS_AR,
  resolve_duplicate_products: OPS_AR,
  fix_invalid_product_prices: OPS_AR,
  clear_expired_product_discounts: OPS_AR,
  review_below_cost_prices: OPS_AR,
  review_slow_moving_stock: OPS_AR,
  review_views_without_sales: OPS_AR,
  deactivate_expired_coupons: OPS_AR,
  resolve_duplicate_coupon_codes: OPS_AR,
  fix_order_total_mismatch: OPS_AR,
  complete_missing_order_info: OPS_AR,
  review_possible_duplicate_orders: OPS_AR,
  review_stale_pending_payments: OPS_AR,
  review_declined_payments: OPS_AR,
  fix_payment_amount_mismatch: OPS_AR,
  review_cancellation_spike: OPS_AR,
  process_preparing_overdue: OPS_AR,
  add_missing_shipment_tracking: OPS_AR,
  follow_overdue_deliveries: OPS_AR,
  fix_status_shipping_mismatch: OPS_AR,
  process_pending_returns: OPS_AR,
  process_pending_refunds: OPS_AR,
  review_failed_deliveries: OPS_AR,
  review_high_return_products: OPS_AR,
  review_open_support_tickets: OPS_AR,
  review_orders_drop: OPS_AR,
  review_negative_recorded_profit: OPS_AR,
  review_low_ratings: OPS_AR,
};

/** All known action_key → Arabic title (covers legacy rows missing title_ar). */
export const GROWTH_TITLE_AR_BY_ACTION: Record<string, string> = {
  fix_payment_gateway_connection: 'عاجل: بوابة الدفع تحتاج إعادة ربط',
  connect_payment_gateway: 'عاجل: استقبال المدفوعات غير مكتمل',
  setup_shipping_basics: 'عاجل: إعداد التوصيل مطلوب لإتمام الطلب',
  process_stale_orders: 'عاجل: طلبات بانتظار المعالجة',
  publish_first_products: 'خطوة جاهزة: إضافة منتجات للمتجر',
  add_missing_product_images: 'صور أوضح تساعد قرار الشراء',
  complete_basic_seo_fields: 'تحسين الظهور يبدأ من وصف واضح',
  configure_whatsapp_channel: 'واتساب غير مربوط',
  complete_shipping_setup: 'إكمال إعداد الشحن (طرق + مناطق)',
  restock_out_of_stock: 'منتجات نفد مخزونها',
  top_up_low_stock: 'مخزون منخفض يحتاج متابعة',
  create_store_categories: 'أضف تصنيفات للمنتجات',
  setup_homepage_hero: 'إعداد الصفحة الرئيسية (بانر/أقسام)',
  feature_top_seller: 'فرصة: إبراز منتجك الأقوى مبيعاً',
  raise_basket_value: 'فرصة: رفع قيمة السلة',
  improve_repeat_purchase: 'فرصة: إعادة شراء العملاء',
  create_simple_welcome_offer: 'فرصة: عرض أول طلب بسيط',
  connect_social_channel: 'ربط قناة سوشال حقيقية',
  recover_unpaid_checkouts: 'فرصة: متابعة الطلبات غير المكتملة',
  consider_bnpl_gateway: 'فرصة: تابي أو تمارا للتقسيط',
  complete_missing_product_names: 'أسماء منتجات ناقصة',
  fix_negative_stock: 'عاجل: مخزون بالسالب',
  review_abandoned_carts: 'سلال متروكة تحتاج متابعة',
  complete_missing_descriptions: 'أوصاف منتجات ناقصة',
  resolve_duplicate_products: 'أسماء منتجات مكررة',
  fix_invalid_product_prices: 'عاجل: أسعار غير صالحة',
  clear_expired_product_discounts: 'خصومات منتهية',
  review_below_cost_prices: 'سعر أقل من التكلفة',
  review_slow_moving_stock: 'منتجات راكدة',
  review_views_without_sales: 'مشاهدات بلا مبيعات',
  deactivate_expired_coupons: 'كوبونات منتهية نشطة',
  resolve_duplicate_coupon_codes: 'أكواد كوبون مكررة',
  fix_order_total_mismatch: 'عاجل: فرق إجمالي الطلب',
  complete_missing_order_info: 'طلبات ناقصة البيانات',
  review_possible_duplicate_orders: 'طلبات قد تكون مكررة',
  review_stale_pending_payments: 'مدفوعات معلّقة',
  review_declined_payments: 'عاجل: دفع مرفوض',
  fix_payment_amount_mismatch: 'عاجل: مبلغ مدفوع غير مطابق',
  review_cancellation_spike: 'ارتفاع الإلغاء',
  process_preparing_overdue: 'تجهيز متأخر',
  add_missing_shipment_tracking: 'شحن بلا تتبع',
  follow_overdue_deliveries: 'عاجل: تسليم متأخر',
  fix_status_shipping_mismatch: 'تعارض حالة الشحن',
  process_pending_returns: 'مرتجعات معلّقة',
  process_pending_refunds: 'استرداد معلّق',
  review_failed_deliveries: 'عاجل: توصيل لم يكتمل',
  review_high_return_products: 'منتجات عليها إرجاع متكرر',
  review_open_support_tickets: 'رسائل عملاء مفتوحة',
  review_orders_drop: 'الطلبات أقل من الفترة السابقة',
  review_negative_recorded_profit: 'التكلفة المسجّلة أعلى من المبيعات المدفوعة',
  review_low_ratings: 'تقييمات منخفضة',
};

/** Known English title / feature_name → unique Arabic (when action_key missing or title_ar was generic). */
export const GROWTH_TITLE_AR_BY_EN_PHRASE: Record<string, string> = {
  'Urgent: payment gateway needs reconnect': GROWTH_TITLE_AR_BY_ACTION.fix_payment_gateway_connection,
  'Urgent: payment receiving incomplete': GROWTH_TITLE_AR_BY_ACTION.connect_payment_gateway,
  'Urgent: delivery setup required to complete orders': GROWTH_TITLE_AR_BY_ACTION.setup_shipping_basics,
  'Urgent: orders waiting for processing': GROWTH_TITLE_AR_BY_ACTION.process_stale_orders,
  'Ready step: add products to the store': GROWTH_TITLE_AR_BY_ACTION.publish_first_products,
  'Clearer images help purchase decisions': GROWTH_TITLE_AR_BY_ACTION.add_missing_product_images,
  'Visibility starts with a clear description': GROWTH_TITLE_AR_BY_ACTION.complete_basic_seo_fields,
  'WhatsApp is not connected': GROWTH_TITLE_AR_BY_ACTION.configure_whatsapp_channel,
  'Complete shipping setup (methods + zones)': GROWTH_TITLE_AR_BY_ACTION.complete_shipping_setup,
  'Out of stock products': GROWTH_TITLE_AR_BY_ACTION.restock_out_of_stock,
  'Low stock needs follow-up': GROWTH_TITLE_AR_BY_ACTION.top_up_low_stock,
  'Add product categories': GROWTH_TITLE_AR_BY_ACTION.create_store_categories,
  'Set up homepage hero / sections': GROWTH_TITLE_AR_BY_ACTION.setup_homepage_hero,
  'Opportunity: feature your top-selling product': GROWTH_TITLE_AR_BY_ACTION.feature_top_seller,
  'Feature your top seller': GROWTH_TITLE_AR_BY_ACTION.feature_top_seller,
  'Opportunity: raise basket value': GROWTH_TITLE_AR_BY_ACTION.raise_basket_value,
  'Raise average basket value': GROWTH_TITLE_AR_BY_ACTION.raise_basket_value,
  'Opportunity: improve repeat purchases': GROWTH_TITLE_AR_BY_ACTION.improve_repeat_purchase,
  'Improve repeat purchases': GROWTH_TITLE_AR_BY_ACTION.improve_repeat_purchase,
  'Opportunity: simple first-order offer': GROWTH_TITLE_AR_BY_ACTION.create_simple_welcome_offer,
  'Create a simple first-order offer': GROWTH_TITLE_AR_BY_ACTION.create_simple_welcome_offer,
  'Connect a real social channel': GROWTH_TITLE_AR_BY_ACTION.connect_social_channel,
  'Opportunity: follow up unpaid checkouts': GROWTH_TITLE_AR_BY_ACTION.recover_unpaid_checkouts,
  'Review unpaid / abandoned checkouts': GROWTH_TITLE_AR_BY_ACTION.recover_unpaid_checkouts,
  'Opportunity: Tabby or Tamara (BNPL)': GROWTH_TITLE_AR_BY_ACTION.consider_bnpl_gateway,
  'Consider Tabby / Tamara (BNPL)': GROWTH_TITLE_AR_BY_ACTION.consider_bnpl_gateway,
  'Add missing product names': GROWTH_TITLE_AR_BY_ACTION.complete_missing_product_names,
  'Missing product names': GROWTH_TITLE_AR_BY_ACTION.complete_missing_product_names,
  'Fix negative stock quantities': GROWTH_TITLE_AR_BY_ACTION.fix_negative_stock,
  'Urgent: negative stock': GROWTH_TITLE_AR_BY_ACTION.fix_negative_stock,
  'Review abandoned carts': GROWTH_TITLE_AR_BY_ACTION.review_abandoned_carts,
  'Abandoned carts to review': GROWTH_TITLE_AR_BY_ACTION.review_abandoned_carts,
  'Complete missing product descriptions': GROWTH_TITLE_AR_BY_ACTION.complete_missing_descriptions,
  'Missing product descriptions': GROWTH_TITLE_AR_BY_ACTION.complete_missing_descriptions,
  'Review duplicate product names': GROWTH_TITLE_AR_BY_ACTION.resolve_duplicate_products,
  'Duplicate product names': GROWTH_TITLE_AR_BY_ACTION.resolve_duplicate_products,
  'Fix zero or invalid product prices': GROWTH_TITLE_AR_BY_ACTION.fix_invalid_product_prices,
  'Urgent: invalid product prices': GROWTH_TITLE_AR_BY_ACTION.fix_invalid_product_prices,
  'Clear expired product discounts': GROWTH_TITLE_AR_BY_ACTION.clear_expired_product_discounts,
  'Expired product discounts': GROWTH_TITLE_AR_BY_ACTION.clear_expired_product_discounts,
  'Review prices below recorded cost': GROWTH_TITLE_AR_BY_ACTION.review_below_cost_prices,
  'Price below recorded cost': GROWTH_TITLE_AR_BY_ACTION.review_below_cost_prices,
  'Review slow-moving in-stock products': GROWTH_TITLE_AR_BY_ACTION.review_slow_moving_stock,
  'Slow-moving in-stock products': GROWTH_TITLE_AR_BY_ACTION.review_slow_moving_stock,
  'Review products viewed but not sold': GROWTH_TITLE_AR_BY_ACTION.review_views_without_sales,
  'Views without sales': GROWTH_TITLE_AR_BY_ACTION.review_views_without_sales,
  'Deactivate expired coupons': GROWTH_TITLE_AR_BY_ACTION.deactivate_expired_coupons,
  'Expired coupons still active': GROWTH_TITLE_AR_BY_ACTION.deactivate_expired_coupons,
  'Resolve duplicate coupon codes': GROWTH_TITLE_AR_BY_ACTION.resolve_duplicate_coupon_codes,
  'Duplicate coupon codes': GROWTH_TITLE_AR_BY_ACTION.resolve_duplicate_coupon_codes,
  'Review order total mismatches': GROWTH_TITLE_AR_BY_ACTION.fix_order_total_mismatch,
  'Urgent: order total mismatch': GROWTH_TITLE_AR_BY_ACTION.fix_order_total_mismatch,
  'Complete missing order contact details': GROWTH_TITLE_AR_BY_ACTION.complete_missing_order_info,
  'Orders missing name or phone': GROWTH_TITLE_AR_BY_ACTION.complete_missing_order_info,
  'Review possible duplicate orders': GROWTH_TITLE_AR_BY_ACTION.review_possible_duplicate_orders,
  'Possible duplicate orders': GROWTH_TITLE_AR_BY_ACTION.review_possible_duplicate_orders,
  'Review stale pending payments': GROWTH_TITLE_AR_BY_ACTION.review_stale_pending_payments,
  'Pending payments older than a day': GROWTH_TITLE_AR_BY_ACTION.review_stale_pending_payments,
  'Review declined payment orders': GROWTH_TITLE_AR_BY_ACTION.review_declined_payments,
  'Urgent: declined payments': GROWTH_TITLE_AR_BY_ACTION.review_declined_payments,
  'Review paid amount vs order total': GROWTH_TITLE_AR_BY_ACTION.fix_payment_amount_mismatch,
  'Urgent: paid amount mismatch': GROWTH_TITLE_AR_BY_ACTION.fix_payment_amount_mismatch,
  'Review elevated cancellations': GROWTH_TITLE_AR_BY_ACTION.review_cancellation_spike,
  'Elevated cancellations in 30 days': GROWTH_TITLE_AR_BY_ACTION.review_cancellation_spike,
  'Process overdue preparation orders': GROWTH_TITLE_AR_BY_ACTION.process_preparing_overdue,
  'Overdue preparation orders': GROWTH_TITLE_AR_BY_ACTION.process_preparing_overdue,
  'Add missing shipment tracking': GROWTH_TITLE_AR_BY_ACTION.add_missing_shipment_tracking,
  'Shipments missing tracking': GROWTH_TITLE_AR_BY_ACTION.add_missing_shipment_tracking,
  'Follow overdue deliveries': GROWTH_TITLE_AR_BY_ACTION.follow_overdue_deliveries,
  'Urgent: delivery past expected date': GROWTH_TITLE_AR_BY_ACTION.follow_overdue_deliveries,
  'Fix order vs shipping status mismatch': GROWTH_TITLE_AR_BY_ACTION.fix_status_shipping_mismatch,
  'Order vs shipping status mismatch': GROWTH_TITLE_AR_BY_ACTION.fix_status_shipping_mismatch,
  'Process pending returns': GROWTH_TITLE_AR_BY_ACTION.process_pending_returns,
  'Pending returns': GROWTH_TITLE_AR_BY_ACTION.process_pending_returns,
  'Process pending refunds': GROWTH_TITLE_AR_BY_ACTION.process_pending_refunds,
  'Pending refunds': GROWTH_TITLE_AR_BY_ACTION.process_pending_refunds,
  'Review failed deliveries': GROWTH_TITLE_AR_BY_ACTION.review_failed_deliveries,
  'Urgent: delivery not completed': GROWTH_TITLE_AR_BY_ACTION.review_failed_deliveries,
  'Review products with repeat returns': GROWTH_TITLE_AR_BY_ACTION.review_high_return_products,
  'Products with repeat returns': GROWTH_TITLE_AR_BY_ACTION.review_high_return_products,
  'Review open customer messages': GROWTH_TITLE_AR_BY_ACTION.review_open_support_tickets,
  'Open customer messages': GROWTH_TITLE_AR_BY_ACTION.review_open_support_tickets,
  'Review lower orders vs last period': GROWTH_TITLE_AR_BY_ACTION.review_orders_drop,
  'Orders lower than previous period': GROWTH_TITLE_AR_BY_ACTION.review_orders_drop,
  'Review recorded cost vs paid sales': GROWTH_TITLE_AR_BY_ACTION.review_negative_recorded_profit,
  'Recorded cost is above paid sales': GROWTH_TITLE_AR_BY_ACTION.review_negative_recorded_profit,
  'Review low product ratings': GROWTH_TITLE_AR_BY_ACTION.review_low_ratings,
  'Recorded low ratings': GROWTH_TITLE_AR_BY_ACTION.review_low_ratings,
};

/** Category → unique AR title when action_key + EN phrase both miss (never blanket «إشارة المتجر»). */
export const GROWTH_TITLE_AR_BY_CATEGORY: Record<string, string> = {
  checkout_optimization: 'تحسين إتمام الشراء',
  sales_analytics: 'فرصة في الطلبات والمخزون',
  product_recommendations: 'تحسين المنتجات',
  homepage_optimization: 'إعداد الصفحة الرئيسية',
  seo_optimization: 'تحسين الظهور في البحث',
  whatsapp_automation: 'إعداد واتساب',
  marketing_campaigns: 'فرصة تسويق وسوشال',
  social_automation: 'ربط قناة سوشال',
  upselling: 'فرصة نمو المبيعات',
  cross_selling: 'فرصة رفع قيمة السلة',
  customer_retention: 'فرصة إعادة الشراء',
  abandoned_cart: 'سلال متروكة تحتاج متابعة',
  loyalty_programs: 'فرصة برنامج الولاء',
  ai_chatbot: 'مساعد المحادثة',
  ai_calling: 'المكالمات الذكية',
};

/** Short unique body when body_ar collapsed to generic. */
export const GROWTH_BODY_AR_BY_ACTION: Record<string, string> = {
  fix_payment_gateway_connection: 'بوابة الدفع تحتاج إعادة ربط واختبار اتصال حي لهذا المتجر.',
  connect_payment_gateway: 'استقبال المدفوعات الإلكترونية غير مكتمل لهذا المتجر.',
  setup_shipping_basics: 'إعداد التوصيل مطلوب قبل إتمام الطلب.',
  process_stale_orders: 'طلبات معلّقة منذ عدة أيام تحتاج معالجة.',
  publish_first_products: 'لا منتجات منشورة بعد — أضف منتجاً واحداً على الأقل.',
  add_missing_product_images: 'بعض المنتجات بلا صور واضحة.',
  complete_basic_seo_fields: 'إعداد الظهور أو عناوين المنتجات غير مكتمل.',
  configure_whatsapp_channel: 'واتساب غير مربوط لهذا المتجر.',
  complete_shipping_setup: 'طرق أو مناطق الشحن غير مكتملة.',
  restock_out_of_stock: 'منتجات نفد مخزونها وما زالت ظاهرة.',
  top_up_low_stock: 'مخزون منخفض يحتاج متابعة.',
  create_store_categories: 'لا تصنيفات كافية لتنقل الكتالوج.',
  setup_homepage_hero: 'الصفحة الرئيسية بلا بانر أو أقسام واضحة.',
  feature_top_seller: 'منتج يبيع فعلاً — أبرزه في الصفحة الرئيسية أو العروض.',
  raise_basket_value: 'نسبة عالية من الطلبات بمنتج واحد — فرصة لرفع قيمة السلة.',
  improve_repeat_purchase: 'نسبة إعادة الشراء منخفضة — ركّز على العملاء الحاليين.',
  create_simple_welcome_offer: 'لا يوجد كوبون نشط — عرض أول طلب بسيط مفيد.',
  connect_social_channel: 'لا حساب سوشال مربوط للنشر والإحصاءات الحقيقية.',
  recover_unpaid_checkouts: 'طلبات غير مكتملة/غير مدفوعة تحتاج متابعة.',
  consider_bnpl_gateway: 'بوابة متصلة بدون تقسيط — تابي/تمارا اختياري.',
  review_abandoned_carts: 'سلال محفوظة لم تكتمل كطلب.',
  complete_missing_product_names: 'أسماء منتجات ناقصة في الكتالوج.',
  fix_negative_stock: 'مخزون بالسالب يحتاج تصحيحاً عاجلاً.',
  complete_missing_descriptions: 'أوصاف منتجات ناقصة.',
  resolve_duplicate_products: 'أسماء منتجات مكررة في الكتالوج.',
  fix_invalid_product_prices: 'أسعار صفر أو غير صالحة.',
  clear_expired_product_discounts: 'خصومات منتهية ما زالت ظاهرة.',
  review_below_cost_prices: 'سعر أقل من التكلفة المسجّلة.',
  review_slow_moving_stock: 'منتجات راكدة مع مخزون.',
  review_views_without_sales: 'مشاهدات بلا مبيعات مسجّلة.',
  deactivate_expired_coupons: 'كوبونات منتهية ما زالت نشطة.',
  resolve_duplicate_coupon_codes: 'أكواد كوبون مكررة.',
  fix_order_total_mismatch: 'فرق بين مجموع الطلب والإجمالي.',
  complete_missing_order_info: 'طلبات بلا اسم أو جوال.',
  review_possible_duplicate_orders: 'طلبات قد تكون مكررة بنفس الجوال والمبلغ.',
  review_stale_pending_payments: 'مدفوعات معلّقة لأكثر من يوم.',
  review_declined_payments: 'مدفوعات مرفوضة تحتاج مراجعة.',
  fix_payment_amount_mismatch: 'المبلغ المدفوع لا يطابق الإجمالي.',
  review_cancellation_spike: 'ارتفاع نسبة الإلغاء.',
  process_preparing_overdue: 'طلبات تجهيز متأخرة.',
  add_missing_shipment_tracking: 'شحنات بلا رقم تتبع.',
  follow_overdue_deliveries: 'تسليم متأخر عن الموعد المتوقع.',
  fix_status_shipping_mismatch: 'تعارض حالة الطلب والشحن.',
  process_pending_returns: 'مرتجعات بانتظار المعالجة.',
  process_pending_refunds: 'استرداد معلّق.',
  review_failed_deliveries: 'توصيل لم يكتمل.',
  review_high_return_products: 'منتجات عليها إرجاع متكرر.',
  review_open_support_tickets: 'رسائل عملاء مفتوحة.',
  review_orders_drop: 'الطلبات أقل من الفترة السابقة.',
  review_negative_recorded_profit: 'التكلفة المسجّلة أعلى من المبيعات المدفوعة.',
  review_low_ratings: 'تقييمات منخفضة مسجّلة.',
};

/** English benefit phrase → Arabic (stored DB rows before re-audit). */
export const GROWTH_BENEFIT_AR_BY_EN_PHRASE: Record<string, string> = {
  'Restores checkout completion path (no sales % guarantee)': GROWTH_BENEFIT_AR_BY_ACTION.fix_payment_gateway_connection,
  'Restores checkout path (no sales % guarantee)': GROWTH_BENEFIT_AR_BY_ACTION.fix_payment_gateway_connection,
  'Unlocks paid checkout (no sales % guarantee)': GROWTH_BENEFIT_AR_BY_ACTION.connect_payment_gateway,
  'Unblocks shipping step (no sales % guarantee)': GROWTH_BENEFIT_AR_BY_ACTION.setup_shipping_basics,
  'Protects customer trust (no sales % guarantee)': GROWTH_BENEFIT_AR_BY_ACTION.process_stale_orders,
  'Protects trust (no sales % guarantee)': GROWTH_BENEFIT_AR_BY_ACTION.process_stale_orders,
  'Enables browsing and checkout (no sales % guarantee)': GROWTH_BENEFIT_AR_BY_ACTION.publish_first_products,
  'Enables storefront catalog (no sales % guarantee)': GROWTH_BENEFIT_AR_BY_ACTION.publish_first_products,
  'Improves catalog trust (no sales % guarantee)': GROWTH_BENEFIT_AR_BY_ACTION.add_missing_product_images,
  'Setup can complete now; ranking remains external wait (no guarantee)':
    GROWTH_BENEFIT_AR_BY_ACTION.complete_basic_seo_fields,
  'Setup now; ranking external wait (no guarantee)': GROWTH_BENEFIT_AR_BY_ACTION.complete_basic_seo_fields,
  'Improves post-order communication (no sales % guarantee)': GROWTH_BENEFIT_AR_BY_ACTION.configure_whatsapp_channel,
  'Improves communication (no sales % guarantee)': GROWTH_BENEFIT_AR_BY_ACTION.configure_whatsapp_channel,
  'City shipping quotes work (no sales % guarantee)': GROWTH_BENEFIT_AR_BY_ACTION.complete_shipping_setup,
  'City quotes work (no sales % guarantee)': GROWTH_BENEFIT_AR_BY_ACTION.complete_shipping_setup,
  'Restores purchasable catalog rows (no sales % guarantee)': GROWTH_BENEFIT_AR_BY_ACTION.restock_out_of_stock,
  'Restores purchasable SKUs (no sales % guarantee)': GROWTH_BENEFIT_AR_BY_ACTION.restock_out_of_stock,
  'Reduces stockout risk (no sales % guarantee)': GROWTH_BENEFIT_AR_BY_ACTION.top_up_low_stock,
  'Clearer catalog navigation (no sales % guarantee)': GROWTH_BENEFIT_AR_BY_ACTION.create_store_categories,
  'Clearer catalog (no sales % guarantee)': GROWTH_BENEFIT_AR_BY_ACTION.create_store_categories,
  'Stronger first impression (no sales % guarantee)': GROWTH_BENEFIT_AR_BY_ACTION.setup_homepage_hero,
  'May improve discovery of proven SKUs (estimate only — no guarantee)':
    GROWTH_BENEFIT_AR_BY_ACTION.feature_top_seller,
  'May improve discovery of proven products (no guarantee)': GROWTH_BENEFIT_AR_BY_ACTION.feature_top_seller,
  'Basket-size improvement is an estimate only — no guarantee': GROWTH_BENEFIT_AR_BY_ACTION.raise_basket_value,
  'Repeat-rate lift is an estimate only — no guarantee': GROWTH_BENEFIT_AR_BY_ACTION.improve_repeat_purchase,
  'Offer impact is estimate only — no guarantee': GROWTH_BENEFIT_AR_BY_ACTION.create_simple_welcome_offer,
  'Estimate only — no guarantee': ESTIMATE_AR,
  'Enables real Social Hub post/insights (no reach guarantee)': GROWTH_BENEFIT_AR_BY_ACTION.connect_social_channel,
  'Enables real Social Hub (no reach guarantee)': GROWTH_BENEFIT_AR_BY_ACTION.connect_social_channel,
  'Recovery impact is estimate only — no guarantee': GROWTH_BENEFIT_AR_BY_ACTION.recover_unpaid_checkouts,
  'Optional checkout choice — no sales % guarantee': GROWTH_BENEFIT_AR_BY_ACTION.consider_bnpl_gateway,
  'Optional — no sales % guarantee': GROWTH_BENEFIT_AR_BY_ACTION.consider_bnpl_gateway,
  'Clearer operations from real data (no sales % guarantee)': OPS_AR,
};

const STEP_PHRASES: Array<{ en: RegExp; ar: string }> = [
  { en: /^Open Orders$/i, ar: 'افتح الطلبات' },
  { en: /^Open Products$/i, ar: 'افتح المنتجات' },
  { en: /^Open Payments/i, ar: 'افتح المدفوعات' },
  { en: /^Open Coupons$/i, ar: 'افتح الكوبونات' },
  { en: /^Open Shipping$/i, ar: 'افتح الشحن' },
  { en: /^Connect a supported gateway/i, ar: 'اربط بوابة مدعومة واجتز اختبار الاتصال الحي' },
  { en: /^Re-enter credentials/i, ar: 'أعد إدخال بيانات الاعتماد وشغّل اختبار الاتصال' },
  { en: /^Confirm status becomes connected/i, ar: 'تأكد أن الحالة تصبح متصلة لهذا المتجر فقط' },
  { en: /^Optionally enable COD/i, ar: 'اختياري: فعّل الدفع عند الاستلام إن كان مفعّلاً في إعداداتك' },
  { en: /^Add at least one method/i, ar: 'أضف طريقة و/أو منطقة لمدنك' },
  { en: /^Test calculate for a common city/i, ar: 'اختبر حساب الشحن لمدينة شائعة (مثل مكة)' },
  { en: /^Update status/i, ar: 'حدّث الحالة' },
  { en: /^Update oldest first$/i, ar: 'عالج الأقدم أولاً' },
  { en: /^Message customer on WhatsApp/i, ar: 'راسل العميل عبر واتساب إن كان مفعّلاً' },
  { en: /^Create\/publish at least one product/i, ar: 'أنشئ/انشر منتجاً واحداً على الأقل بسعر وصورة' },
  { en: /^Publish at least one product$/i, ar: 'انشر منتجاً واحداً على الأقل' },
  { en: /^Upload images from Media Library/i, ar: 'ارفع الصور من مكتبة الوسائط' },
  { en: /^Save$/i, ar: 'احفظ' },
  { en: /^Fix the detected rows$/i, ar: 'صحّح الصفوف المكتشفة' },
  { en: /^Run platform verify$/i, ar: 'شغّل التحقق من المنصة' },
  { en: /^List stale pending\/processing orders oldest first$/i, ar: 'اعرض الطلبات المعلّقة الأقدم أولاً' },
  { en: /^Choose a status path/i, ar: 'اختر مسار الحالة: قيد التجهيز، تم الشحن، مكتمل، أو إلغاء مع سبب' },
  { en: /^Update each order in Orders admin after you approve/i, ar: 'حدّث كل طلب من صفحة الطلبات بعد موافقتك على الخطة' },
  { en: /^Optional WhatsApp update if configured$/i, ar: 'اختياري: رسالة واتساب إن كان مفعّلاً' },
  { en: /^Run platform verify when stale count is 0$/i, ar: 'شغّل التحقق من المنصة عندما يصبح عدد المعلّق صفراً' },
];

export function translateGrowthStepToAr(step: string): string {
  const t = step.trim();
  if (!t) return t;
  for (const row of STEP_PHRASES) {
    if (row.en.test(t)) return row.ar;
  }
  if (growthLooksLatinOnly(t)) {
    return 'راجع الإعداد في لوحة التحكم ثم شغّل التحقق من المنصة';
  }
  return t;
}

export function resolveGrowthBenefitAr(actionKey: string, enBenefit: string): string {
  const key = actionKey.trim();
  if (key && GROWTH_BENEFIT_AR_BY_ACTION[key]) return GROWTH_BENEFIT_AR_BY_ACTION[key];
  const exact = enBenefit.trim();
  if (exact && GROWTH_BENEFIT_AR_BY_EN_PHRASE[exact]) return GROWTH_BENEFIT_AR_BY_EN_PHRASE[exact];
  if (/no sales % guarantee/i.test(exact) || /no guarantee/i.test(exact)) {
    return `تحسين تشغيلي من بيانات المتجر (${NO_SALES_AR})`;
  }
  if (!exact || growthLooksLatinOnly(exact)) {
    return 'تحسين من بيانات المتجر الحقيقية';
  }
  return exact;
}

/**
 * AR title priority:
 * 1) real Arabic title (not generic fallback)
 * 2) action_key map
 * 3) known English title / feature_name phrase
 * 4) category-unique title
 * 5) descriptive last resort from action_key — never blanket «إشارة المتجر» for distinct keys
 */
export function resolveGrowthTitleAr(
  actionKey: string,
  fallback?: string,
  enTitle?: string,
  category?: string
): string {
  const fb = (fallback || '').trim();
  if (fb && !growthLooksLatinOnly(fb) && !isGrowthGenericTitleAr(fb)) return fb;

  const key = (actionKey || '').trim();
  if (key && GROWTH_TITLE_AR_BY_ACTION[key]) return GROWTH_TITLE_AR_BY_ACTION[key];

  const en = (enTitle || fb || '').trim();
  if (en && GROWTH_TITLE_AR_BY_EN_PHRASE[en]) return GROWTH_TITLE_AR_BY_EN_PHRASE[en];
  const enLower = en.toLowerCase();
  for (const [phrase, ar] of Object.entries(GROWTH_TITLE_AR_BY_EN_PHRASE)) {
    if (phrase.toLowerCase() === enLower) return ar;
  }

  const cat = (category || '').trim();
  if (cat && GROWTH_TITLE_AR_BY_CATEGORY[cat]) return GROWTH_TITLE_AR_BY_CATEGORY[cat];

  if (key) {
    return `فرصة: ${key.replace(/_/g, ' ')}`;
  }
  if (en && !growthLooksLatinOnly(en)) return en;
  // Last resort only when nothing distinct is known
  return 'فرصة تحسين المتجر';
}

export function resolveGrowthBodyAr(
  actionKey: string,
  bodyAr?: string,
  bodyEn?: string
): string {
  const ar = (bodyAr || '').trim();
  if (ar && !growthLooksLatinOnly(ar) && !isGrowthGenericBodyAr(ar)) return ar;

  const key = (actionKey || '').trim();
  if (key && GROWTH_BODY_AR_BY_ACTION[key]) return GROWTH_BODY_AR_BY_ACTION[key];

  const en = (bodyEn || '').trim();
  if (en && !growthLooksLatinOnly(en)) return en;
  if (en && growthLooksLatinOnly(en)) {
    return 'فرصة أو إعداد ناقص مبني على سجلات هذا المتجر فقط.';
  }
  return 'إعداد ناقص أو فرصة لهذا المتجر.';
}
