<?php

namespace App\Support;

/**
 * Arabic Growth Advisor copy (keep in sync with src/components/store/growthAdvisor/growthLocaleCopy.ts).
 */
final class GrowthLocaleCopy
{
    private const OPS = 'عمليات أوضح من البيانات الحقيقية (بدون ضمان نسبة مبيعات)';

    /** @var array<string, string> */
    private const BENEFIT_AR_BY_ACTION = [
        'fix_payment_gateway_connection' => 'يعيد مسار إتمام الشراء (بدون ضمان نسبة مبيعات)',
        'connect_payment_gateway' => 'يتيح إتمام الشراء بالدفع الإلكتروني (بدون ضمان نسبة مبيعات)',
        'setup_shipping_basics' => 'يزيل عائق خطوة الشحن (بدون ضمان نسبة مبيعات)',
        'process_stale_orders' => 'يحمي ثقة العميل (بدون ضمان نسبة مبيعات)',
        'publish_first_products' => 'يتيح التصفح وإتمام الشراء (بدون ضمان نسبة مبيعات)',
        'add_missing_product_images' => 'يعزز ثقة الكتالوج (بدون ضمان نسبة مبيعات)',
        'complete_basic_seo_fields' => 'يمكن إكمال الإعداد الآن؛ الترتيب في البحث يبقى خارج المنصة (بدون ضمان)',
        'configure_whatsapp_channel' => 'يحسّن التواصل بعد الطلب (بدون ضمان نسبة مبيعات)',
        'complete_shipping_setup' => 'تسعير الشحن حسب المدينة يعمل (بدون ضمان نسبة مبيعات)',
        'restock_out_of_stock' => 'يعيد صفوف الكتالوج القابلة للشراء (بدون ضمان نسبة مبيعات)',
        'top_up_low_stock' => 'يقلل مخاطر نفاد المخزون (بدون ضمان نسبة مبيعات)',
        'create_store_categories' => 'تنقل أوضح في الكتالوج (بدون ضمان نسبة مبيعات)',
        'setup_homepage_hero' => 'انطباع أول أقوى (بدون ضمان نسبة مبيعات)',
        'feature_top_seller' => 'قد يحسّن اكتشاف المنتجات المثبتة (تقدير فقط — بدون ضمان)',
        'raise_basket_value' => 'تحسين قيمة السلة (تقدير فقط — بدون ضمان)',
        'improve_repeat_purchase' => 'زيادة إعادة الشراء (تقدير فقط — بدون ضمان)',
        'create_simple_welcome_offer' => 'أثر العرض (تقدير فقط — بدون ضمان)',
        'connect_social_channel' => 'يتيح النشر والإحصاءات الحقيقية في مركز السوشال (بدون ضمان وصول)',
        'recover_unpaid_checkouts' => 'أثر استرداد الطلبات غير المكتملة (تقدير فقط — بدون ضمان)',
        'consider_bnpl_gateway' => 'خيار تقسيط اختياري عند الشراء (بدون ضمان نسبة مبيعات)',
    ];

    /** @var array<string, string> */
    private const TITLE_AR_BY_ACTION = [
        'fix_payment_gateway_connection' => 'عاجل: بوابة الدفع تحتاج إعادة ربط',
        'connect_payment_gateway' => 'عاجل: استقبال المدفوعات غير مكتمل',
        'setup_shipping_basics' => 'عاجل: إعداد التوصيل مطلوب لإتمام الطلب',
        'process_stale_orders' => 'عاجل: طلبات بانتظار المعالجة',
        'publish_first_products' => 'خطوة جاهزة: إضافة منتجات للمتجر',
        'add_missing_product_images' => 'صور أوضح تساعد قرار الشراء',
        'complete_basic_seo_fields' => 'تحسين الظهور يبدأ من وصف واضح',
        'configure_whatsapp_channel' => 'واتساب غير مربوط',
        'complete_shipping_setup' => 'إكمال إعداد الشحن (طرق + مناطق)',
        'restock_out_of_stock' => 'منتجات نفد مخزونها',
        'top_up_low_stock' => 'مخزون منخفض يحتاج متابعة',
        'create_store_categories' => 'أضف تصنيفات للمنتجات',
        'setup_homepage_hero' => 'إعداد الصفحة الرئيسية (بانر/أقسام)',
        'feature_top_seller' => 'فرصة: إبراز منتجك الأقوى مبيعاً',
        'raise_basket_value' => 'فرصة: رفع قيمة السلة',
        'improve_repeat_purchase' => 'فرصة: إعادة شراء العملاء',
        'create_simple_welcome_offer' => 'فرصة: عرض أول طلب بسيط',
        'connect_social_channel' => 'ربط قناة سوشال حقيقية',
        'recover_unpaid_checkouts' => 'فرصة: متابعة الطلبات غير المكتملة',
        'consider_bnpl_gateway' => 'فرصة: تابي أو تمارا للتقسيط',
        'complete_missing_product_names' => 'أسماء منتجات ناقصة',
        'fix_negative_stock' => 'عاجل: مخزون بالسالب',
        'review_abandoned_carts' => 'سلال متروكة تحتاج متابعة',
        'complete_missing_descriptions' => 'أوصاف منتجات ناقصة',
        'resolve_duplicate_products' => 'أسماء منتجات مكررة',
        'fix_invalid_product_prices' => 'عاجل: أسعار غير صالحة',
        'clear_expired_product_discounts' => 'خصومات منتهية',
        'review_below_cost_prices' => 'سعر أقل من التكلفة',
        'review_slow_moving_stock' => 'منتجات راكدة',
        'review_views_without_sales' => 'مشاهدات بلا مبيعات',
        'deactivate_expired_coupons' => 'كوبونات منتهية نشطة',
        'resolve_duplicate_coupon_codes' => 'أكواد كوبون مكررة',
        'fix_order_total_mismatch' => 'عاجل: فرق إجمالي الطلب',
        'complete_missing_order_info' => 'طلبات ناقصة البيانات',
        'review_possible_duplicate_orders' => 'طلبات قد تكون مكررة',
        'review_stale_pending_payments' => 'مدفوعات معلّقة',
        'review_declined_payments' => 'عاجل: دفع مرفوض',
        'fix_payment_amount_mismatch' => 'عاجل: مبلغ مدفوع غير مطابق',
        'review_cancellation_spike' => 'ارتفاع الإلغاء',
        'process_preparing_overdue' => 'تجهيز متأخر',
        'add_missing_shipment_tracking' => 'شحن بلا تتبع',
        'follow_overdue_deliveries' => 'عاجل: تسليم متأخر',
        'fix_status_shipping_mismatch' => 'تعارض حالة الشحن',
        'process_pending_returns' => 'مرتجعات معلّقة',
        'process_pending_refunds' => 'استرداد معلّق',
        'review_failed_deliveries' => 'عاجل: توصيل لم يكتمل',
        'review_high_return_products' => 'منتجات عليها إرجاع متكرر',
        'review_open_support_tickets' => 'رسائل عملاء مفتوحة',
        'review_orders_drop' => 'الطلبات أقل من الفترة السابقة',
        'review_negative_recorded_profit' => 'التكلفة المسجّلة أعلى من المبيعات المدفوعة',
        'review_low_ratings' => 'تقييمات منخفضة',
    ];

    public static function looksLatinOnly(string $text): bool
    {
        $t = trim($text);
        if ($t === '') {
            return false;
        }
        if (preg_match('/[\x{0600}-\x{06FF}]/u', $t)) {
            return false;
        }

        return (bool) preg_match('/[A-Za-z]/', $t);
    }

    public static function isGenericTitleAr(string $text): bool
    {
        $t = trim($text);

        return $t === '' || $t === 'إشارة المتجر' || $t === 'إجراء المتجر';
    }

    public static function isGenericBodyAr(string $text): bool
    {
        $t = trim($text);

        return $t === '' || $t === 'إعداد ناقص أو فرصة لهذا المتجر.' || $t === 'إعداد ناقص أو فرصة لهذا المتجر';
    }

    /** @var array<string, string> */
    private const TITLE_AR_BY_EN = [
        'Set up homepage hero / sections' => 'إعداد الصفحة الرئيسية (بانر/أقسام)',
        'Opportunity: feature your top-selling product' => 'فرصة: إبراز منتجك الأقوى مبيعاً',
        'Feature your top seller' => 'فرصة: إبراز منتجك الأقوى مبيعاً',
        'Opportunity: raise basket value' => 'فرصة: رفع قيمة السلة',
        'Raise average basket value' => 'فرصة: رفع قيمة السلة',
        'Opportunity: improve repeat purchases' => 'فرصة: إعادة شراء العملاء',
        'Improve repeat purchases' => 'فرصة: إعادة شراء العملاء',
        'Connect a real social channel' => 'ربط قناة سوشال حقيقية',
        'WhatsApp is not connected' => 'واتساب غير مربوط',
        'Visibility starts with a clear description' => 'تحسين الظهور يبدأ من وصف واضح',
        'Review abandoned carts' => 'سلال متروكة تحتاج متابعة',
        'Abandoned carts to review' => 'سلال متروكة تحتاج متابعة',
        'Out of stock products' => 'منتجات نفد مخزونها',
        'Review possible duplicate orders' => 'طلبات قد تكون مكررة',
        'Possible duplicate orders' => 'طلبات قد تكون مكررة',
        'Create a simple first-order offer' => 'فرصة: عرض أول طلب بسيط',
        'Opportunity: simple first-order offer' => 'فرصة: عرض أول طلب بسيط',
        'Opportunity: follow up unpaid checkouts' => 'فرصة: متابعة الطلبات غير المكتملة',
        'Review unpaid / abandoned checkouts' => 'فرصة: متابعة الطلبات غير المكتملة',
        'Opportunity: Tabby or Tamara (BNPL)' => 'فرصة: تابي أو تمارا للتقسيط',
        'Consider Tabby / Tamara (BNPL)' => 'فرصة: تابي أو تمارا للتقسيط',
    ];

    /** @var array<string, string> */
    private const TITLE_AR_BY_CATEGORY = [
        'checkout_optimization' => 'تحسين إتمام الشراء',
        'sales_analytics' => 'فرصة في الطلبات والمخزون',
        'product_recommendations' => 'تحسين المنتجات',
        'homepage_optimization' => 'إعداد الصفحة الرئيسية',
        'seo_optimization' => 'تحسين الظهور في البحث',
        'whatsapp_automation' => 'إعداد واتساب',
        'marketing_campaigns' => 'فرصة تسويق وسوشال',
        'social_automation' => 'ربط قناة سوشال',
        'upselling' => 'فرصة نمو المبيعات',
        'cross_selling' => 'فرصة رفع قيمة السلة',
        'customer_retention' => 'فرصة إعادة الشراء',
        'abandoned_cart' => 'سلال متروكة تحتاج متابعة',
    ];

    /** @var array<string, string> */
    private const BODY_AR_BY_ACTION = [
        'configure_whatsapp_channel' => 'واتساب غير مربوط لهذا المتجر.',
        'setup_homepage_hero' => 'الصفحة الرئيسية بلا بانر أو أقسام واضحة.',
        'complete_basic_seo_fields' => 'إعداد الظهور أو عناوين المنتجات غير مكتمل.',
        'connect_social_channel' => 'لا حساب سوشال مربوط للنشر والإحصاءات الحقيقية.',
        'raise_basket_value' => 'نسبة عالية من الطلبات بمنتج واحد — فرصة لرفع قيمة السلة.',
        'feature_top_seller' => 'منتج يبيع فعلاً — أبرزه في الصفحة الرئيسية أو العروض.',
        'review_abandoned_carts' => 'سلال محفوظة لم تكتمل كطلب.',
        'improve_repeat_purchase' => 'نسبة إعادة الشراء منخفضة — ركّز على العملاء الحاليين.',
        'restock_out_of_stock' => 'منتجات نفد مخزونها وما زالت ظاهرة.',
    ];

    public static function titleAr(string $actionKey, string $fallback = '', string $enTitle = '', string $category = ''): string
    {
        $fb = trim($fallback);
        if ($fb !== '' && ! self::looksLatinOnly($fb) && ! self::isGenericTitleAr($fb)) {
            return $fb;
        }
        if ($actionKey !== '' && isset(self::TITLE_AR_BY_ACTION[$actionKey])) {
            return self::TITLE_AR_BY_ACTION[$actionKey];
        }
        $en = trim($enTitle !== '' ? $enTitle : $fb);
        if ($en !== '' && isset(self::TITLE_AR_BY_EN[$en])) {
            return self::TITLE_AR_BY_EN[$en];
        }
        if ($category !== '' && isset(self::TITLE_AR_BY_CATEGORY[$category])) {
            return self::TITLE_AR_BY_CATEGORY[$category];
        }
        if ($actionKey !== '') {
            return 'فرصة: ' . str_replace('_', ' ', $actionKey);
        }

        return 'فرصة تحسين المتجر';
    }

    public static function bodyArOrDefault(string $bodyAr, string $actionKey = '', string $bodyEn = ''): string
    {
        $t = trim($bodyAr);
        if ($t !== '' && ! self::looksLatinOnly($t) && ! self::isGenericBodyAr($t)) {
            return $t;
        }
        if ($actionKey !== '' && isset(self::BODY_AR_BY_ACTION[$actionKey])) {
            return self::BODY_AR_BY_ACTION[$actionKey];
        }
        $en = trim($bodyEn);
        if ($en !== '' && ! self::looksLatinOnly($en)) {
            return $en;
        }

        return 'إعداد ناقص أو فرصة لهذا المتجر.';
    }

    public static function benefitAr(string $actionKey, string $enBenefit): string
    {
        if ($actionKey !== '' && isset(self::BENEFIT_AR_BY_ACTION[$actionKey])) {
            return self::BENEFIT_AR_BY_ACTION[$actionKey];
        }
        $trim = trim($enBenefit);
        if ($trim !== '' && (stripos($trim, 'no sales % guarantee') !== false || stripos($trim, 'no guarantee') !== false)) {
            if (stripos($trim, 'Clearer operations') !== false) {
                return self::OPS;
            }
            if (stripos($trim, 'Protects') !== false && stripos($trim, 'trust') !== false) {
                return self::BENEFIT_AR_BY_ACTION['process_stale_orders'];
            }

            return 'تحسين تشغيلي من بيانات المتجر (بدون ضمان نسبة مبيعات)';
        }
        if ($trim === '' || self::looksLatinOnly($trim)) {
            return 'تحسين من بيانات المتجر الحقيقية';
        }

        return $trim;
    }

    /**
     * @param  array<int, string>  $stepsEn
     * @return array<int, string>
     */
    public static function stepsAr(array $stepsEn): array
    {
        $map = [
            'Open Orders' => 'افتح الطلبات',
            'Open Products' => 'افتح المنتجات',
            'Open Payments' => 'افتح المدفوعات',
            'Open Coupons' => 'افتح الكوبونات',
            'Open Shipping' => 'افتح الشحن',
            'Fix the detected rows' => 'صحّح الصفوف المكتشفة',
            'Run platform verify' => 'شغّل التحقق من المنصة',
            'Update oldest first' => 'عالج الأقدم أولاً',
            'Save' => 'احفظ',
            'List stale pending/processing orders oldest first' => 'اعرض الطلبات المعلّقة الأقدم أولاً',
            'Choose a status path: preparing, shipped, completed, or cancel with reason' => 'اختر مسار الحالة: قيد التجهيز، تم الشحن، مكتمل، أو إلغاء مع سبب',
            'Update each order in Orders admin after you approve the plan' => 'حدّث كل طلب من صفحة الطلبات بعد موافقتك على الخطة',
            'Optional WhatsApp update if configured' => 'اختياري: رسالة واتساب إن كان مفعّلاً',
            'Run platform verify when stale count is 0' => 'شغّل التحقق من المنصة عندما يصبح عدد المعلّق صفراً',
        ];
        $out = [];
        foreach ($stepsEn as $step) {
            if (! is_string($step) || $step === '') {
                continue;
            }
            if (isset($map[$step])) {
                $out[] = $map[$step];
                continue;
            }
            $out[] = self::looksLatinOnly($step)
                ? 'راجع الإعداد في لوحة التحكم ثم شغّل التحقق من المنصة'
                : $step;
        }

        return $out;
    }
}
