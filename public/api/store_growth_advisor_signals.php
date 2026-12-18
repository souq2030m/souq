<?php

/**
 * Growth Advisor signal builder + chat/verify helpers (Hostinger dual path).
 * Matches owner spec: critical RED, calm opportunities, solution ladder, topic lock.
 */

declare(strict_types=1);

function souq_growth_signal_pack(array $data): array
{
    if (!function_exists('souq_growth_benefit_ar')) {
        require_once __DIR__ . '/store_growth_locale_copy.php';
    }
    $severity = $data['severity'] ?? 'opportunity';
    if (!function_exists('souq_growth_stage_for_key')) {
        require_once __DIR__ . '/store_growth_lifecycle.php';
    }
    $stage = (string)($data['stage'] ?? souq_growth_stage_for_key((string)($data['action_key'] ?? '')));
    $actionKey = (string)($data['action_key'] ?? '');
    $benefitEn = (string)($data['expected_benefit_en'] ?? $data['expected_benefit'] ?? '');
    $stepsEn = is_array($data['implementation_steps'] ?? null) ? $data['implementation_steps'] : [];
    $stepsAr = is_array($data['implementation_steps_ar'] ?? null)
        ? $data['implementation_steps_ar']
        : souq_growth_steps_ar($stepsEn);
    $benefitAr = (string)($data['expected_benefit_ar'] ?? souq_growth_benefit_ar($actionKey, $benefitEn));

    $titleEn = (string)($data['title_en'] ?? $data['feature_name'] ?? '');
    $titleAr = (string)($data['title_ar'] ?? '');
    if ($titleAr === '' || souq_growth_looks_latin_only($titleAr) || souq_growth_is_generic_title_ar($titleAr)) {
        $titleAr = souq_growth_title_ar($actionKey, $titleAr, $titleEn, (string)($data['category'] ?? ''));
    }
    $bodyEn = (string)($data['body_en'] ?? $data['problem_identified'] ?? '');
    $bodyAr = souq_growth_body_ar_or_default((string)($data['body_ar'] ?? ''), $actionKey, $bodyEn);

    $meta = [
        'severity' => $severity,
        'verification_type' => $data['verification_type'] ?? 'instant',
        'stage' => $stage,
        'title_ar' => $titleAr,
        'title_en' => $titleEn,
        'body_ar' => $bodyAr,
        'body_en' => $bodyEn,
        'allowed_actions' => $data['allowed_actions'] ?? [],
        'expected_benefit_en' => $benefitEn,
        'expected_benefit_ar' => $benefitAr,
        'implementation_steps_en' => $stepsEn,
        'implementation_steps_ar' => $stepsAr,
    ];
    $supporting = is_array($data['supporting_store_data'] ?? null) ? $data['supporting_store_data'] : [];
    $supporting['advisor'] = $meta;

    return [
        'category' => $data['category'],
        'feature_name' => $data['feature_name'],
        'problem_identified' => $data['problem_identified'],
        'reason' => $data['reason'],
        'supporting_store_data' => $supporting,
        'expected_benefit' => $data['expected_benefit'],
        'implementation_steps' => $data['implementation_steps'] ?? [],
        'required_credits' => (int)($data['required_credits'] ?? 0),
        'action_key' => $data['action_key'],
        'manual_config_url' => $data['manual_config_url'] ?? null,
    ];
}

function souq_growth_signals_build(array $s): array
{
    $catalog = $s['catalog'] ?? [];
    $commerce = $s['commerce'] ?? [];
    $ops = $s['operations'] ?? [];
    $seo = $s['seo'] ?? [];
    $marketing = $s['marketing'] ?? [];
    $storefront = $s['storefront'] ?? [];
    $customers = $s['customers'] ?? [];

    $critical = [];
    $attention = [];
    $opportunity = [];

    $connectedPay = (int)($ops['connected_payment_gateways'] ?? $ops['active_payment_gateways'] ?? 0);
    $failedPay = (int)($ops['failed_payment_gateways'] ?? 0);
    $activeProducts = (int)($catalog['active_products'] ?? 0);
    $outOfStock = (int)($catalog['out_of_stock_count'] ?? 0);
    $lowStock = (int)($catalog['low_stock_count'] ?? 0);
    $topSeller = is_array($catalog['top_seller'] ?? null) ? $catalog['top_seller'] : null;
    $categoriesCount = (int)($catalog['categories_count'] ?? 0);
    $shipMethods = (int)($ops['active_shipping_methods'] ?? 0);
    $shipZones = (int)($ops['active_shipping_zones'] ?? 0);
    $staleOrders = (int)($commerce['stale_pending_orders'] ?? 0);
    $missingImages = (int)($catalog['products_missing_images'] ?? 0);
    $missingSeo = (int)($seo['products_missing_seo'] ?? 0);
    $last30 = (int)($commerce['last_30_days_orders'] ?? 0);
    $aov = (float)($commerce['average_order_value_sar'] ?? 0);
    $abandonPct = (float)($commerce['cart_abandonment_rate_pct'] ?? 0);
    $unpaidOrders = (int)($commerce['unpaid_orders'] ?? 0);
    $socialAccounts = (int)($marketing['social_accounts'] ?? 0);
    $hasHero = !empty($storefront['has_hero_banner']);
    $homeSections = (int)($storefront['sections_count'] ?? 0);
    $hasBnpl = !empty($ops['has_bnpl_gateway']);
    $singlePct = (float)($commerce['single_item_orders_pct'] ?? 0);
    $retention = (float)($customers['retention_rate_pct'] ?? 0);

    if ($failedPay > 0) {
        $critical[] = souq_growth_signal_pack([
            'category' => 'checkout_optimization',
            'action_key' => 'fix_payment_gateway_connection',
            'severity' => 'critical',
            'verification_type' => 'instant',
            'feature_name' => 'Payment gateway needs reconnection',
            'title_ar' => 'عاجل: بوابة الدفع تحتاج إعادة ربط',
            'title_en' => 'Urgent: payment gateway needs reconnection',
            'body_ar' => 'بوابة الدفع تظهر بحالة فشل — العملاء قد لا يكملون الشراء.',
            'body_en' => 'A payment gateway shows failed/disconnected — customers may be unable to pay.',
            'problem_identified' => "{$failedPay} payment gateway row(s) failed/disconnected.",
            'reason' => 'Payment regression blocks checkout.',
            'supporting_store_data' => ['failed_payment_gateways' => $failedPay],
            'expected_benefit' => 'Restores checkout path (no sales % guarantee)',
            'implementation_steps' => ['Open Payments', 'Re-test connection'],
            'manual_config_url' => '/admin?tab=payments',
            'allowed_actions' => [
                ['id' => 'open_payments', 'tier' => 'platform', 'label_ar' => 'فتح المدفوعات', 'label_en' => 'Open Payments'],
                ['id' => 'ai_steps', 'tier' => 'ai', 'label_ar' => 'خطوات المساعدة', 'label_en' => 'AI steps'],
                ['id' => 'merchant_services', 'tier' => 'merchant_services', 'label_ar' => 'خدمات التاجر', 'label_en' => 'Merchant Services'],
                ['id' => 'custom', 'tier' => 'diy', 'label_ar' => 'خطة من عندي', 'label_en' => 'My own plan'],
            ],
        ]);
    } elseif ($connectedPay === 0 && $activeProducts > 0) {
        $critical[] = souq_growth_signal_pack([
            'category' => 'checkout_optimization',
            'action_key' => 'connect_payment_gateway',
            'severity' => 'critical',
            'verification_type' => 'instant',
            'feature_name' => 'Connect a payment gateway',
            'title_ar' => 'عاجل: استقبال المدفوعات غير مكتمل',
            'title_en' => 'Urgent: online payments not connected',
            'body_ar' => 'إعداد ناقص: بوابة الدفع غير مربوطة.',
            'body_en' => 'Settings missing: payment gateway is Not Connected.',
            'problem_identified' => 'No connected payment gateway with active products.',
            'reason' => 'Checkout needs a verified connected gateway.',
            'supporting_store_data' => ['connected_payment_gateways' => 0, 'active_products' => $activeProducts],
            'expected_benefit' => 'Unlocks paid checkout (no sales % guarantee)',
            'implementation_steps' => ['Open Payments', 'Connect and test'],
            'manual_config_url' => '/admin?tab=payments',
            'allowed_actions' => [
                ['id' => 'open_payments', 'tier' => 'platform', 'label_ar' => 'ربط بوابة', 'label_en' => 'Connect gateway'],
                ['id' => 'ai_steps', 'tier' => 'ai', 'label_ar' => 'مساعدة بالخطوات', 'label_en' => 'AI step help'],
                ['id' => 'merchant_services', 'tier' => 'merchant_services', 'label_ar' => 'خدمات التاجر', 'label_en' => 'Merchant Services'],
                ['id' => 'custom', 'tier' => 'diy', 'label_ar' => 'خطة من عندي', 'label_en' => 'My own plan'],
            ],
        ]);
    }

    if ($activeProducts > 0 && $shipMethods === 0 && $shipZones === 0) {
        $critical[] = souq_growth_signal_pack([
            'category' => 'checkout_optimization',
            'action_key' => 'setup_shipping_basics',
            'severity' => 'critical',
            'verification_type' => 'instant',
            'feature_name' => 'Set up shipping',
            'title_ar' => 'عاجل: إعداد التوصيل مطلوب',
            'title_en' => 'Urgent: shipping setup required',
            'body_ar' => 'إعداد ناقص: الشحن غير مفعّل بعد.',
            'body_en' => 'Settings missing: shipping is not set up yet.',
            'problem_identified' => 'Active catalog with zero shipping methods and zones.',
            'reason' => 'Checkout shipping step needs rates.',
            'supporting_store_data' => ['active_shipping_methods' => 0, 'active_shipping_zones' => 0],
            'expected_benefit' => 'Unblocks shipping step (no sales % guarantee)',
            'implementation_steps' => ['Open Shipping', 'Add method/zone'],
            'manual_config_url' => '/admin?tab=shipping',
            'allowed_actions' => [
                ['id' => 'open_shipping', 'tier' => 'platform', 'label_ar' => 'فتح الشحن', 'label_en' => 'Open Shipping'],
                ['id' => 'ai_steps', 'tier' => 'ai', 'label_ar' => 'اقترح إعداداً بسيطاً', 'label_en' => 'Suggest simple setup'],
                ['id' => 'merchant_services', 'tier' => 'merchant_services', 'label_ar' => 'خدمات التاجر', 'label_en' => 'Merchant Services'],
                ['id' => 'custom', 'tier' => 'diy', 'label_ar' => 'خطة من عندي', 'label_en' => 'My own plan'],
            ],
        ]);
    }

    if ($staleOrders > 0) {
        $critical[] = souq_growth_signal_pack([
            'category' => 'sales_analytics',
            'action_key' => 'process_stale_orders',
            'severity' => 'critical',
            'verification_type' => 'instant',
            'feature_name' => 'Process forgotten orders',
            'title_ar' => 'عاجل: طلبات بانتظار المعالجة',
            'title_en' => 'Urgent: unprocessed orders',
            'body_ar' => "{$staleOrders} طلب(ات) معلّقة أكثر من 3 أيام.",
            'body_en' => "{$staleOrders} order(s) stuck 3+ days.",
            'problem_identified' => "{$staleOrders} stale pending/processing orders.",
            'reason' => 'Unprocessed orders hurt trust.',
            'supporting_store_data' => ['stale_pending_orders' => $staleOrders],
            'expected_benefit' => 'Protects trust (no sales % guarantee)',
            'implementation_steps' => [
                'List stale pending/processing orders oldest first',
                'Choose a status path: preparing, shipped, completed, or cancel with reason',
                'Update each order in Orders admin after you approve the plan',
                'Optional WhatsApp update if configured',
                'Run platform verify when stale count is 0',
            ],
            'implementation_steps_ar' => [
                'اعرض الطلبات المعلّقة الأقدم أولاً',
                'اختر مسار الحالة: قيد التجهيز، تم الشحن، مكتمل، أو إلغاء مع سبب',
                'حدّث كل طلب من صفحة الطلبات بعد موافقتك على الخطة',
                'اختياري: رسالة واتساب إن كان مفعّلاً',
                'شغّل التحقق من المنصة عندما يصبح عدد المعلّق صفراً',
            ],
            'manual_config_url' => '/admin?tab=orders',
            'allowed_actions' => [
                ['id' => 'ai_prioritize_plan', 'tier' => 'ai', 'label_ar' => 'خطة أولوية للأقدم + موافقة', 'label_en' => 'Prioritize oldest orders + approve plan'],
                ['id' => 'ai_status_plan', 'tier' => 'ai', 'label_ar' => 'اقتراح مسار الحالة (تجهيز/شحن/إكمال)', 'label_en' => 'Propose status path (preparing/shipped/complete)'],
                ['id' => 'open_orders', 'tier' => 'platform', 'label_ar' => 'فتح صفحة الطلبات للمراجعة اليدوية', 'label_en' => 'Open Orders page for manual review'],
                ['id' => 'merchant_services', 'tier' => 'merchant_services', 'label_ar' => 'طلب مساعدة خدمات التاجر', 'label_en' => 'Request Merchant Services help'],
                ['id' => 'custom', 'tier' => 'diy', 'label_ar' => 'خطة من عندي', 'label_en' => 'My own plan'],
            ],
        ]);
    }

    if ($activeProducts === 0) {
        $attention[] = souq_growth_signal_pack([
            'category' => 'product_recommendations',
            'action_key' => 'publish_first_products',
            'severity' => 'attention',
            'verification_type' => 'instant',
            'feature_name' => 'Publish products',
            'title_ar' => 'خطوة جاهزة: إضافة منتجات',
            'title_en' => 'Ready step: add products',
            'body_ar' => 'لا منتجات نشطة بعد.',
            'body_en' => 'No active products yet.',
            'problem_identified' => 'Zero active products.',
            'reason' => 'Catalog required to sell.',
            'supporting_store_data' => ['active_products' => 0],
            'expected_benefit' => 'Enables storefront catalog (no sales % guarantee)',
            'implementation_steps' => ['Open Products', 'Publish at least one product'],
            'manual_config_url' => '/admin?tab=products',
            'allowed_actions' => [
                ['id' => 'open_products', 'tier' => 'platform', 'label_ar' => 'فتح المنتجات', 'label_en' => 'Open Products'],
                ['id' => 'ai_draft', 'tier' => 'ai', 'label_ar' => 'مسودة وصف', 'label_en' => 'Draft description'],
                ['id' => 'custom', 'tier' => 'diy', 'label_ar' => 'خطة من عندي', 'label_en' => 'My own plan'],
            ],
        ]);
    }

    if ($missingImages > 0) {
        $attention[] = souq_growth_signal_pack([
            'category' => 'homepage_optimization',
            'action_key' => 'add_missing_product_images',
            'severity' => 'attention',
            'verification_type' => 'instant',
            'feature_name' => 'Add product images',
            'title_ar' => 'صور أوضح تساعد قرار الشراء',
            'title_en' => 'Clearer photos help purchases',
            'body_ar' => "{$missingImages} منتج بدون صورة.",
            'body_en' => "{$missingImages} product(s) missing images.",
            'problem_identified' => "{$missingImages} active products missing image_url.",
            'reason' => 'Images improve trust.',
            'supporting_store_data' => ['products_missing_images' => $missingImages],
            'expected_benefit' => 'Improves catalog trust (no sales % guarantee)',
            'implementation_steps' => ['Open Products', 'Upload images'],
            'manual_config_url' => '/admin?tab=products',
            'allowed_actions' => [
                ['id' => 'open_products', 'tier' => 'platform', 'label_ar' => 'رفع الصور', 'label_en' => 'Upload images'],
                ['id' => 'diy_photo', 'tier' => 'diy', 'label_ar' => 'صوّر بالجوال', 'label_en' => 'Photograph on phone'],
                ['id' => 'custom', 'tier' => 'diy', 'label_ar' => 'خطة من عندي', 'label_en' => 'My own plan'],
            ],
            'required_credits' => 5,
        ]);
    }

    if (empty($seo['is_global_configured']) || $missingSeo > 0) {
        $attention[] = souq_growth_signal_pack([
            'category' => 'seo_optimization',
            'action_key' => 'complete_basic_seo_fields',
            'severity' => 'attention',
            'verification_type' => 'external_wait',
            'feature_name' => 'Complete basic SEO fields',
            'title_ar' => 'تحسين الظهور يبدأ من وصف واضح',
            'title_en' => 'Visibility starts with clear SEO fields',
            'body_ar' => 'إعداد ناقص: أكمل عنوان ووصف الظهور. أثر محركات البحث يحتاج وقتاً.',
            'body_en' => 'Settings missing: complete search title and description. Search impact takes time.',
            'problem_identified' => "SEO incomplete; {$missingSeo} products missing SEO title.",
            'reason' => 'Meta fields are setup; ranking is external.',
            'supporting_store_data' => [
                'is_global_configured' => !empty($seo['is_global_configured']),
                'products_missing_seo' => $missingSeo,
            ],
            'expected_benefit' => 'Setup now; ranking external wait (no guarantee)',
            'implementation_steps' => ['Open SEO', 'Fill titles/descriptions'],
            'manual_config_url' => '/admin?tab=seo',
            'allowed_actions' => [
                    ['id' => 'open_seo', 'tier' => 'platform', 'label_ar' => 'فتح إعدادات الظهور', 'label_en' => 'Open SEO settings'],
                ['id' => 'ai_draft', 'tier' => 'ai', 'label_ar' => 'مسودة عنوان ووصف', 'label_en' => 'Draft title & description'],
                ['id' => 'custom', 'tier' => 'diy', 'label_ar' => 'خطة من عندي', 'label_en' => 'My own plan'],
            ],
            'required_credits' => 10,
        ]);
    }

    if (empty($ops['whatsapp_configured']) && ($last30 > 0 || $activeProducts > 0)) {
        $attention[] = souq_growth_signal_pack([
            'category' => 'whatsapp_automation',
            'action_key' => 'configure_whatsapp_channel',
            'severity' => 'attention',
            'verification_type' => 'instant',
            'feature_name' => 'Configure WhatsApp',
            'title_ar' => 'واتساب غير مربوط',
            'title_en' => 'WhatsApp Not Connected',
            'body_ar' => 'إعداد ناقص: رقم واتساب هذا المتجر غير مربوط.',
            'body_en' => 'Settings missing: this store WhatsApp is Not Connected.',
            'problem_identified' => 'WhatsApp not configured with catalog/orders activity.',
            'reason' => 'KSA buyers often expect WhatsApp updates.',
            'supporting_store_data' => ['whatsapp_configured' => false, 'last_30_days_orders' => $last30],
            'expected_benefit' => 'Improves communication (no sales % guarantee)',
            'implementation_steps' => ['Open WhatsApp settings', 'Configure number/API'],
            'manual_config_url' => '/admin?tab=whatsapp',
            'allowed_actions' => [
                ['id' => 'open_whatsapp', 'tier' => 'platform', 'label_ar' => 'فتح واتساب', 'label_en' => 'Open WhatsApp'],
                ['id' => 'upgrade_if_needed', 'tier' => 'upgrade', 'label_ar' => 'ترقية الباقة إن لزم', 'label_en' => 'Upgrade if needed'],
                ['id' => 'custom', 'tier' => 'diy', 'label_ar' => 'خطة من عندي', 'label_en' => 'My own plan'],
            ],
            'required_credits' => 5,
        ]);
    }

    if ($activeProducts > 0 && (($shipMethods > 0 && $shipZones === 0) || ($shipZones > 0 && $shipMethods === 0))) {
        $attention[] = souq_growth_signal_pack([
            'category' => 'checkout_optimization',
            'action_key' => 'complete_shipping_setup',
            'severity' => 'attention',
            'verification_type' => 'instant',
            'feature_name' => 'Complete shipping methods and zones',
            'title_ar' => 'إكمال إعداد الشحن',
            'title_en' => 'Complete shipping setup',
            'body_ar' => 'يلزم طرق ومناطق شحن معاً.',
            'body_en' => 'Need both shipping methods and zones.',
            'problem_identified' => "Shipping incomplete — methods={$shipMethods}, zones={$shipZones}.",
            'reason' => 'City calculate needs methods + zones.',
            'supporting_store_data' => ['active_shipping_methods' => $shipMethods, 'active_shipping_zones' => $shipZones],
            'expected_benefit' => 'City quotes work (no sales % guarantee)',
            'implementation_steps' => ['Open Shipping', 'Add missing method/zone'],
            'manual_config_url' => '/admin?tab=shipping',
            'allowed_actions' => [
                ['id' => 'open_shipping', 'tier' => 'platform', 'label_ar' => 'فتح الشحن', 'label_en' => 'Open Shipping'],
                ['id' => 'custom', 'tier' => 'diy', 'label_ar' => 'خطة من عندي', 'label_en' => 'My own plan'],
            ],
        ]);
    }

    if ($outOfStock > 0) {
        $attention[] = souq_growth_signal_pack([
            'category' => 'sales_analytics',
            'action_key' => 'restock_out_of_stock',
            'severity' => 'attention',
            'verification_type' => 'instant',
            'feature_name' => 'Restock out-of-stock products',
            'title_ar' => 'منتجات نفد مخزونها',
            'title_en' => 'Products are out of stock',
            'body_ar' => "{$outOfStock} منتج بمخزون صفر.",
            'body_en' => "{$outOfStock} product(s) at zero stock.",
            'problem_identified' => "{$outOfStock} out-of-stock product(s).",
            'reason' => 'Zero stock blocks purchase.',
            'supporting_store_data' => ['out_of_stock_count' => $outOfStock],
            'expected_benefit' => 'Restores purchasable SKUs (no sales % guarantee)',
            'implementation_steps' => ['Open Products', 'Update stock'],
            'manual_config_url' => '/admin?tab=products',
            'allowed_actions' => [
                ['id' => 'open_products', 'tier' => 'platform', 'label_ar' => 'تحديث المخزون', 'label_en' => 'Update stock'],
                ['id' => 'custom', 'tier' => 'diy', 'label_ar' => 'خطة من عندي', 'label_en' => 'My own plan'],
            ],
        ]);
    }

    if ($lowStock > 0) {
        $attention[] = souq_growth_signal_pack([
            'category' => 'sales_analytics',
            'action_key' => 'top_up_low_stock',
            'severity' => 'attention',
            'verification_type' => 'instant',
            'feature_name' => 'Top up low stock',
            'title_ar' => 'مخزون منخفض يحتاج متابعة',
            'title_en' => 'Low stock needs attention',
            'body_ar' => "{$lowStock} منتج بمخزون 5 أو أقل.",
            'body_en' => "{$lowStock} product(s) have stock of 5 or less.",
            'problem_identified' => "{$lowStock} product(s) with low stock.",
            'reason' => 'Low stock can become out of stock quickly.',
            'supporting_store_data' => ['low_stock_count' => $lowStock],
            'expected_benefit' => 'Reduces stockout risk (no sales % guarantee)',
            'implementation_steps' => ['Open Products', 'Raise stock on low-qty items'],
            'manual_config_url' => '/admin?tab=products',
            'allowed_actions' => [
                ['id' => 'open_products', 'tier' => 'platform', 'label_ar' => 'رفع المخزون', 'label_en' => 'Raise stock'],
                ['id' => 'ai_steps', 'tier' => 'ai', 'label_ar' => 'اقترح كميات إعادة طلب', 'label_en' => 'Suggest reorder quantities'],
                ['id' => 'custom', 'tier' => 'diy', 'label_ar' => 'خطة من عندي', 'label_en' => 'My own plan'],
            ],
        ]);
    }

    if ($activeProducts > 0 && $categoriesCount === 0) {
        $attention[] = souq_growth_signal_pack([
            'category' => 'product_recommendations',
            'action_key' => 'create_store_categories',
            'severity' => 'attention',
            'verification_type' => 'instant',
            'feature_name' => 'Create product categories',
            'title_ar' => 'أضف تصنيفات للمنتجات',
            'title_en' => 'Add product categories',
            'body_ar' => 'لا تصنيفات بعد.',
            'body_en' => 'No categories yet.',
            'problem_identified' => 'Zero categories with active products.',
            'reason' => 'Navigation needs category rows.',
            'supporting_store_data' => ['categories_count' => 0],
            'expected_benefit' => 'Clearer catalog (no sales % guarantee)',
            'implementation_steps' => ['Open Categories', 'Create groups'],
            'manual_config_url' => '/admin?tab=categories',
            'allowed_actions' => [
                ['id' => 'open_categories', 'tier' => 'platform', 'label_ar' => 'فتح التصنيفات', 'label_en' => 'Open Categories'],
                ['id' => 'custom', 'tier' => 'diy', 'label_ar' => 'خطة من عندي', 'label_en' => 'My own plan'],
            ],
        ]);
    }

    if ($activeProducts > 0 && (!$hasHero || $homeSections === 0)) {
        $attention[] = souq_growth_signal_pack([
            'category' => 'homepage_optimization',
            'action_key' => 'setup_homepage_hero',
            'severity' => 'attention',
            'verification_type' => 'instant',
            'feature_name' => 'Set up homepage hero / sections',
            'title_ar' => 'إعداد الصفحة الرئيسية',
            'title_en' => 'Set up homepage',
            'body_ar' => 'إعداد ناقص: الصفحة الرئيسية بلا بانر أو أقسام واضحة.',
            'body_en' => 'Settings missing: homepage has no clear banner or sections yet.',
            'problem_identified' => 'Home missing hero or published sections.',
            'reason' => 'First paint drives trust.',
            'supporting_store_data' => ['has_hero_banner' => $hasHero, 'sections_count' => $homeSections],
            'expected_benefit' => 'Stronger first impression (no sales % guarantee)',
            'implementation_steps' => ['Open Themes', 'Add hero', 'Publish'],
            'manual_config_url' => '/admin?tab=themes',
            'allowed_actions' => [
                ['id' => 'open_themes', 'tier' => 'platform', 'label_ar' => 'فتح الثيمات', 'label_en' => 'Open Themes'],
                ['id' => 'custom', 'tier' => 'diy', 'label_ar' => 'خطة من عندي', 'label_en' => 'My own plan'],
            ],
            'required_credits' => 5,
        ]);
    }

    if (is_array($topSeller) && !empty($topSeller['name']) && $last30 > 0) {
        $opportunity[] = souq_growth_signal_pack([
            'category' => 'upselling',
            'action_key' => 'feature_top_seller',
            'severity' => 'opportunity',
            'verification_type' => 'monitoring',
            'feature_name' => 'Feature your top seller',
            'title_ar' => 'فرصة: إبراز منتجك الأقوى مبيعاً',
            'title_en' => 'Opportunity: feature your top-selling product',
            'body_ar' => 'منتج يبيع فعلاً في متجرك — أبرزه في الصفحة الرئيسية أو العروض.',
            'body_en' => 'A product already sells in your store — feature it on home or offers.',
            'problem_identified' => 'Top seller exists from this store orders.',
            'reason' => 'Feature proven products first.',
            'supporting_store_data' => ['top_seller' => $topSeller, 'last_30_days_orders' => $last30],
            'expected_benefit' => 'May improve discovery of proven products (no guarantee)',
            'implementation_steps' => ['Open Products', 'Feature the top seller'],
            'manual_config_url' => '/admin?tab=products',
            'allowed_actions' => [
                ['id' => 'open_products', 'tier' => 'platform', 'label_ar' => 'تمييز المنتج', 'label_en' => 'Feature product'],
                ['id' => 'open_themes', 'tier' => 'platform', 'label_ar' => 'إبرازه من الثيمات', 'label_en' => 'Feature via Themes'],
                ['id' => 'custom', 'tier' => 'diy', 'label_ar' => 'خطة من عندي', 'label_en' => 'My own plan'],
            ],
        ]);
    }

    if ($last30 >= 5 && $singlePct >= 60) {
        $opportunity[] = souq_growth_signal_pack([
            'category' => 'cross_selling',
            'action_key' => 'raise_basket_value',
            'severity' => 'opportunity',
            'verification_type' => 'monitoring',
            'feature_name' => 'Raise average basket value',
            'title_ar' => 'فرصة: رفع قيمة السلة',
            'title_en' => 'Opportunity: raise basket value',
            'body_ar' => "نسبة طلبات منتج واحد {$singlePct}% — متوسط {$aov} ر.س.",
            'body_en' => "Single-item share {$singlePct}% — AOV {$aov} SAR.",
            'problem_identified' => "{$singlePct}% single-item orders; AOV {$aov}.",
            'reason' => 'Bundles / free-shipping threshold can lift AOV.',
            'supporting_store_data' => ['single_item_orders_pct' => $singlePct, 'average_order_value_sar' => $aov],
            'expected_benefit' => 'Estimate only — no guarantee',
            'implementation_steps' => ['Tune free-shipping threshold', 'Suggest complements'],
            'manual_config_url' => '/admin?tab=shipping',
            'allowed_actions' => [
                ['id' => 'open_shipping', 'tier' => 'platform', 'label_ar' => 'حد الشحن المجاني', 'label_en' => 'Free-shipping threshold'],
                ['id' => 'custom', 'tier' => 'diy', 'label_ar' => 'خطة من عندي', 'label_en' => 'My own plan'],
            ],
            'required_credits' => 10,
        ]);
    }

    if ($last30 >= 10 && $retention < 20 && (int)($customers['total_customers'] ?? 0) >= 5) {
        $opportunity[] = souq_growth_signal_pack([
            'category' => 'customer_retention',
            'action_key' => 'improve_repeat_purchase',
            'severity' => 'opportunity',
            'verification_type' => 'monitoring',
            'feature_name' => 'Improve repeat purchases',
            'title_ar' => 'فرصة: إعادة شراء العملاء',
            'title_en' => 'Opportunity: improve repeat purchases',
            'body_ar' => "نسبة التكرار {$retention}%.",
            'body_en' => "Repeat rate is {$retention}%.",
            'problem_identified' => "Retention rate {$retention}%.",
            'reason' => 'Retention often costs less than acquisition.',
            'supporting_store_data' => ['retention_rate_pct' => $retention],
            'expected_benefit' => 'Estimate only — no guarantee',
            'implementation_steps' => ['Coupon or WhatsApp reorder reminder'],
            'manual_config_url' => '/admin?tab=campaigns',
            'allowed_actions' => [
                ['id' => 'open_campaigns', 'tier' => 'platform', 'label_ar' => 'كوبون / حملة', 'label_en' => 'Coupon/campaign'],
                ['id' => 'custom', 'tier' => 'diy', 'label_ar' => 'خطة من عندي', 'label_en' => 'My own plan'],
            ],
            'required_credits' => 10,
        ]);
    }

    if ((int)($marketing['active_coupons'] ?? 0) === 0 && ($last30 >= 3 || $activeProducts > 0)) {
        $opportunity[] = souq_growth_signal_pack([
            'category' => 'marketing_campaigns',
            'action_key' => 'create_simple_welcome_offer',
            'severity' => 'opportunity',
            'verification_type' => 'monitoring',
            'feature_name' => 'Simple first-order offer',
            'title_ar' => 'فرصة: عرض أول طلب بسيط',
            'title_en' => 'Opportunity: simple first-order offer',
            'body_ar' => 'لا كوبون نشط — عرض واحد واضح أفضل.',
            'body_en' => 'No active coupon — one clear offer is better.',
            'problem_identified' => 'Zero active coupons with catalog/order activity.',
            'reason' => 'Scoped offer can reduce first-purchase hesitation.',
            'supporting_store_data' => ['active_coupons' => 0, 'last_30_days_orders' => $last30],
            'expected_benefit' => 'Estimate only — no guarantee',
            'implementation_steps' => ['Open Campaigns', 'Create one limited code'],
            'manual_config_url' => '/admin?tab=campaigns',
            'allowed_actions' => [
                ['id' => 'open_campaigns', 'tier' => 'platform', 'label_ar' => 'إنشاء كوبون', 'label_en' => 'Create coupon'],
                ['id' => 'ai_copy', 'tier' => 'ai', 'label_ar' => 'صياغة نص العرض', 'label_en' => 'Draft offer copy'],
                ['id' => 'custom', 'tier' => 'diy', 'label_ar' => 'خطة من عندي', 'label_en' => 'My own plan'],
            ],
            'required_credits' => 5,
        ]);
    }

    if ($socialAccounts === 0 && $activeProducts > 0) {
        $opportunity[] = souq_growth_signal_pack([
            'category' => 'marketing_campaigns',
            'action_key' => 'connect_social_channel',
            'severity' => 'opportunity',
            'verification_type' => 'instant',
            'feature_name' => 'Connect a real social channel',
            'title_ar' => 'ربط قناة سوشال حقيقية',
            'title_en' => 'Connect a real social channel',
            'body_ar' => 'لا حساب متصل — الحالة: غير متصل.',
            'body_en' => 'No social account — Not Connected.',
            'problem_identified' => 'Zero social_accounts for this store_id.',
            'reason' => 'Publishing needs a verified Connected account.',
            'supporting_store_data' => ['social_accounts' => 0],
            'expected_benefit' => 'Enables real Social Hub (no reach guarantee)',
            'implementation_steps' => ['Open Social Hub', 'Connect live API'],
            'manual_config_url' => '/admin?tab=social',
            'allowed_actions' => [
                ['id' => 'open_social', 'tier' => 'platform', 'label_ar' => 'فتح السوشال', 'label_en' => 'Open Social Hub'],
                ['id' => 'custom', 'tier' => 'diy', 'label_ar' => 'خطة من عندي', 'label_en' => 'My own plan'],
            ],
        ]);
    }

    if ($abandonPct >= 55 && $unpaidOrders >= 3) {
        $opportunity[] = souq_growth_signal_pack([
            'category' => 'checkout_optimization',
            'action_key' => 'recover_unpaid_checkouts',
            'severity' => 'opportunity',
            'verification_type' => 'monitoring',
            'feature_name' => 'Follow up unpaid checkouts',
            'title_ar' => 'فرصة: متابعة الطلبات غير المكتملة',
            'title_en' => 'Opportunity: follow up unpaid checkouts',
            'body_ar' => "نسبة غير مدفوعة تقريباً {$abandonPct}% ({$unpaidOrders} طلب).",
            'body_en' => "Unpaid share about {$abandonPct}% ({$unpaidOrders} orders).",
            'problem_identified' => "High unpaid share {$abandonPct}%.",
            'reason' => 'Checkout friction often shows as unpaid rows.',
            'supporting_store_data' => ['cart_abandonment_rate_pct' => $abandonPct, 'unpaid_orders' => $unpaidOrders],
            'expected_benefit' => 'Estimate only — no guarantee',
            'implementation_steps' => ['Review unpaid orders', 'Confirm pay/shipping Connected'],
            'manual_config_url' => '/admin?tab=orders',
            'allowed_actions' => [
                ['id' => 'ai_steps', 'tier' => 'ai', 'label_ar' => 'خطة متابعة غير المدفوع + موافقة', 'label_en' => 'Unpaid follow-up plan + approval'],
                ['id' => 'open_orders', 'tier' => 'platform', 'label_ar' => 'فتح الطلبات للمراجعة اليدوية', 'label_en' => 'Open Orders for manual review'],
                ['id' => 'open_payments', 'tier' => 'platform', 'label_ar' => 'مراجعة مسارات المدفوعات', 'label_en' => 'Review payment paths'],
                ['id' => 'custom', 'tier' => 'diy', 'label_ar' => 'خطة من عندي', 'label_en' => 'My own plan'],
            ],
            'required_credits' => 5,
        ]);
    }

    if ($connectedPay > 0 && !$hasBnpl && $activeProducts > 0) {
        $opportunity[] = souq_growth_signal_pack([
            'category' => 'checkout_optimization',
            'action_key' => 'consider_bnpl_gateway',
            'severity' => 'opportunity',
            'verification_type' => 'instant',
            'feature_name' => 'Consider Tabby / Tamara',
            'title_ar' => 'فرصة: تابي أو تمارا',
            'title_en' => 'Opportunity: Tabby or Tamara',
            'body_ar' => 'بوابة متصلة بدون تقسيط.',
            'body_en' => 'Connected gateway without BNPL.',
            'problem_identified' => 'No Tabby/Tamara while payments connected.',
            'reason' => 'BNPL can help higher AOV when credentials are real.',
            'supporting_store_data' => ['has_bnpl_gateway' => false],
            'expected_benefit' => 'Optional — no sales % guarantee',
            'implementation_steps' => ['Open Payments', 'Connect BNPL with live test'],
            'manual_config_url' => '/admin?tab=payments',
            'allowed_actions' => [
                ['id' => 'open_payments', 'tier' => 'platform', 'label_ar' => 'فتح المدفوعات', 'label_en' => 'Open Payments'],
                ['id' => 'custom', 'tier' => 'diy', 'label_ar' => 'خطة من عندي', 'label_en' => 'My own plan'],
            ],
        ]);
    }

    if (!function_exists('souq_growth_lifecycle_signals_build')) {
        require_once __DIR__ . '/store_growth_lifecycle.php';
    }

    // Owner: show ALL real missing signals — no soft hide cap
    return array_merge($critical, $attention, $opportunity, souq_growth_lifecycle_signals_build($s));
}

function souq_growth_present_recommendation(array $rec): array
{
    $support = is_array($rec['supporting_store_data'] ?? null) ? $rec['supporting_store_data'] : [];
    $advisor = is_array($support['advisor'] ?? null) ? $support['advisor'] : [];
    if (!function_exists('souq_growth_benefit_ar')) {
        require_once __DIR__ . '/store_growth_locale_copy.php';
    }
    $actionKey = (string)($rec['action_key'] ?? '');
    $rec['severity'] = $advisor['severity'] ?? 'opportunity';
    $rec['verification_type'] = $advisor['verification_type'] ?? 'instant';
    $rec['stage'] = $advisor['stage'] ?? (function_exists('souq_growth_stage_for_key')
        ? souq_growth_stage_for_key($actionKey)
        : 'pre_order');
    $titleEn = (string)($advisor['title_en'] ?? $rec['feature_name'] ?? '');
    $rec['title_ar'] = souq_growth_title_ar(
        $actionKey,
        (string)($advisor['title_ar'] ?? ''),
        $titleEn,
        (string)($rec['category'] ?? '')
    );
    $rec['title_en'] = $titleEn !== '' ? $titleEn : (string)($rec['feature_name'] ?? '');
    $bodyEn = (string)($advisor['body_en'] ?? $rec['problem_identified'] ?? '');
    $rec['body_ar'] = souq_growth_body_ar_or_default(
        (string)($advisor['body_ar'] ?? ''),
        $actionKey,
        $bodyEn
    );
    $rec['body_en'] = $bodyEn !== '' ? $bodyEn : (string)($rec['problem_identified'] ?? '');
    $rec['allowed_actions'] = $advisor['allowed_actions'] ?? [];
    $rec['accepted_plan'] = $support['accepted_plan'] ?? null;
    $rec['expected_benefit_en'] = (string)($advisor['expected_benefit_en'] ?? $rec['expected_benefit'] ?? '');
    $benefitArRaw = (string)($advisor['expected_benefit_ar'] ?? '');
    $rec['expected_benefit_ar'] = ($benefitArRaw !== '' && !souq_growth_looks_latin_only($benefitArRaw))
        ? $benefitArRaw
        : souq_growth_benefit_ar($actionKey, $rec['expected_benefit_en']);
    $stepsAr = is_array($advisor['implementation_steps_ar'] ?? null)
        ? $advisor['implementation_steps_ar']
        : (is_array($rec['implementation_steps'] ?? null) ? $rec['implementation_steps'] : []);
    $rec['implementation_steps_ar'] = souq_growth_steps_ar(array_values(array_filter(
        array_map(static fn ($s) => is_string($s) ? $s : '', $stepsAr),
        static fn ($s) => $s !== ''
    )));

    return $rec;
}

function souq_growth_chat_reply(array $rec, string $message, string $locale, array $history = []): array
{
    $support = is_array($rec['supporting_store_data'] ?? null) ? $rec['supporting_store_data'] : [];
    $advisor = is_array($support['advisor'] ?? null) ? $support['advisor'] : [];
    $allowed = is_array($advisor['allowed_actions'] ?? null) ? $advisor['allowed_actions'] : [];
    $msg = mb_strtolower($message);
    $key = mb_strtolower((string)(($rec['action_key'] ?? '') . ' ' . ($rec['category'] ?? '')));

    $paymentWords = ['payment', 'gateway', 'دفع', 'بوابة'];
    $shippingWords = ['shipping', 'شحن', 'توصيل'];
    $isPaymentSignal = str_contains($key, 'payment') || str_contains($key, 'checkout');
    $isShippingSignal = str_contains($key, 'shipping');

    $mentionsShipping = false;
    foreach ($shippingWords as $w) {
        if (str_contains($msg, $w)) {
            $mentionsShipping = true;
            break;
        }
    }
    $mentionsPayment = false;
    foreach ($paymentWords as $w) {
        if (str_contains($msg, $w)) {
            $mentionsPayment = true;
            break;
        }
    }

    if (($isPaymentSignal && $mentionsShipping && !$mentionsPayment) || ($isShippingSignal && $mentionsPayment && !$mentionsShipping)) {
        return [
            'ok' => true,
            'reply' => $locale === 'ar'
                ? 'هذه المحادثة مخصصة لهذه الإشارة فقط. لموضوع آخر افتح بطاقته من مستشار النمو.'
                : 'This chat is locked to this signal only. Open the other card for a different topic.',
            'refused_off_topic' => true,
        ];
    }

    $optionPlan = souq_growth_match_option_plan($rec, $allowed, $message, $locale);
    if ($optionPlan !== '') {
        return ['ok' => true, 'reply' => $optionPlan, 'refused_off_topic' => false];
    }

    $fallback = souq_growth_chat_fallback_lines($rec, $advisor, $allowed, $locale);
    $aiReply = souq_growth_chat_ai_reply($rec, $advisor, $allowed, $message, $locale, $history);
    if ($aiReply !== '') {
        return ['ok' => true, 'reply' => $aiReply, 'refused_off_topic' => false];
    }

    return ['ok' => true, 'reply' => implode("\n", $fallback), 'refused_off_topic' => false];
}

function souq_growth_chat_fallback_lines(array $rec, array $advisor, array $allowed, string $locale): array
{
    if (!function_exists('souq_growth_title_ar')) {
        require_once __DIR__ . '/store_growth_locale_copy.php';
    }
    $actionKey = (string)($rec['action_key'] ?? '');
    $lines = [];
    $lines[] = $locale === 'ar'
        ? ('الموضوع: ' . souq_growth_title_ar(
            $actionKey,
            (string)($advisor['title_ar'] ?? ''),
            (string)($advisor['title_en'] ?? $rec['feature_name'] ?? ''),
            (string)($rec['category'] ?? '')
        ))
        : ('Topic: ' . (string)($advisor['title_en'] ?? $rec['feature_name'] ?? ''));
    $lines[] = $locale === 'ar'
        ? souq_growth_body_ar_or_default((string)($advisor['body_ar'] ?? ''))
        : (string)($advisor['body_en'] ?? $rec['problem_identified'] ?? '');
    $lines[] = $locale === 'ar' ? 'الخيارات المتاحة:' : 'Available options:';
    $tierAr = [
        'platform' => 'المنصة',
        'diy' => 'بنفسك',
        'ai' => 'مساعدة ذكية',
        'upgrade' => 'ترقية الباقة',
        'merchant_services' => 'خدمات التاجر',
    ];
    $i = 1;
    foreach ($allowed as $opt) {
        $rawAr = (string)($opt['label_ar'] ?? '');
        $label = $locale === 'ar'
            ? (($rawAr !== '' && !souq_growth_looks_latin_only($rawAr)) ? $rawAr : 'خيار من المنصة')
            : ($opt['label_en'] ?? $opt['id'] ?? '');
        $tier = (string)($opt['tier'] ?? 'platform');
        $tierLabel = $locale === 'ar' ? ($tierAr[$tier] ?? 'المنصة') : $tier;
        $lines[] = "{$i}. [{$tierLabel}] {$label}";
        $i++;
    }
    $lines[] = $locale === 'ar'
        ? 'اختر رقماً أو اكتب خطتك. لن يُنفَّذ شيء بدون موافقتك (نعم). الاكتمال بعد فحص المنصة فقط.'
        : 'Pick a number or write your plan. Nothing runs without your Yes approval. Completion only after platform verification.';

    return $lines;
}

/**
 * @param array<int, mixed> $allowed
 */
function souq_growth_match_option_plan(array $rec, array $allowed, string $message, string $locale): string
{
    $trim = trim($message);
    if ($trim === '') {
        return '';
    }
    $lower = mb_strtolower($trim);
    $optionId = '';
    foreach ($allowed as $idx => $opt) {
        if (!is_array($opt)) {
            continue;
        }
        $id = (string)($opt['id'] ?? '');
        if ($id !== '' && ($lower === mb_strtolower($id) || str_contains($lower, mb_strtolower($id)))) {
            $optionId = $id;
            break;
        }
        $labelAr = trim((string)($opt['label_ar'] ?? ''));
        $labelEn = trim((string)($opt['label_en'] ?? ''));
        if ($labelAr !== '' && (str_contains($trim, $labelAr) || mb_strtolower($trim) === mb_strtolower($labelAr))) {
            $optionId = $id;
            break;
        }
        if ($labelEn !== '' && str_contains($lower, mb_strtolower($labelEn))) {
            $optionId = $id;
            break;
        }
        $n = $idx + 1;
        if (preg_match('/^(?:الحل\s*)?' . $n . '$/u', $trim) || preg_match('/^(?:solution\s*)?' . $n . '$/i', $trim)) {
            $optionId = $id;
            break;
        }
    }
    if ($optionId === '') {
        return '';
    }

    return souq_growth_option_plan_text($rec, $optionId, $locale);
}

function souq_growth_option_plan_text(array $rec, string $optionId, string $locale): string
{
    $ar = $locale === 'ar';
    $support = is_array($rec['supporting_store_data'] ?? null) ? $rec['supporting_store_data'] : [];
    $stale = (int)($support['stale_pending_orders'] ?? 0);
    $actionKey = (string)($rec['action_key'] ?? '');

    if ($actionKey === 'process_stale_orders') {
        if ($optionId === 'ai_prioritize_plan') {
            return $ar
                ? "خطة الأولوية المقترحة (بدون تنفيذ تلقائي):\n"
                    . "1) افتح الطلبات المعلّقة/قيد المعالجة الأقدم أولاً"
                    . ($stale > 0 ? " (حوالي {$stale} طلب معلّق)." : ".") . "\n"
                    . "2) راجع حالة الدفع لكل طلب قبل تغيير الحالة.\n"
                    . "3) عالج الأقدم: حدّث إلى قيد التجهيز أو تم الشحن أو مكتمل — أو ألغِ مع سبب واضح.\n"
                    . "4) إن كان واتساب مفعّلاً، أبلغ العميل بالتحديث.\n"
                    . "5) بعد المعالجة شغّل التحقق من المنصة.\n\n"
                    . "هل توافق على هذه الخطة؟ اكتب «نعم» للموافقة — لن يُنفَّذ شيء بدون موافقتك."
                : "Proposed priority plan (no auto-execute):\n"
                    . "1) Open oldest pending/processing orders first"
                    . ($stale > 0 ? " (~{$stale} stale)." : ".") . "\n"
                    . "2) Check payment status before changing order status.\n"
                    . "3) Handle oldest: set preparing, shipped, or completed — or cancel with a clear reason.\n"
                    . "4) If WhatsApp is configured, notify the customer.\n"
                    . "5) Run platform verify after processing.\n\n"
                    . "Do you approve? Reply Yes — nothing runs without your approval.";
        }
        if ($optionId === 'ai_status_plan') {
            return $ar
                ? "مسارات الحالة المتاحة في المنصة (اختر مساراً):\n"
                    . "• قيد التجهيز (preparing) — الطلب مدفوع ويُجهَّز\n"
                    . "• تم الشحن (shipped) / خرج للتسليم — بعد تسليم للشحن\n"
                    . "• مكتمل (completed/delivered) — عند وصول الطلب\n"
                    . "• إلغاء (cancelled) — مع سبب واضح للعميل\n\n"
                    . "خطوات التنفيذ بعد موافقتك:\n"
                    . "1) افتح صفحة الطلبات وفلتر المعلّق/قيد المعالجة.\n"
                    . "2) لكل طلب قديم: اختر المسار المناسب يدوياً (لا تغيير جماعي تلقائي).\n"
                    . "3) احفظ ثم شغّل التحقق من مستشار النمو.\n\n"
                    . "أي مسار تريد اعتماده أولاً؟ أو اكتب «نعم» لاعتماد خطة المراجعة اليدوية أعلاه — بدون موافقة لا تنفيذ."
                : "Available status paths on the platform (pick a path):\n"
                    . "• preparing — paid order being prepared\n"
                    . "• shipped / out_for_delivery — after handover to courier\n"
                    . "• completed / delivered — when fulfilled\n"
                    . "• cancelled — with a clear customer reason\n\n"
                    . "Steps after your approval:\n"
                    . "1) Open Orders and filter pending/processing.\n"
                    . "2) For each stale order: pick the right status manually (no silent bulk auto-change).\n"
                    . "3) Save, then run Growth Advisor verify.\n\n"
                    . "Which path first? Or reply Yes to adopt this guided review plan — nothing executes without approval.";
        }
        if ($optionId === 'open_orders') {
            return $ar
                ? "سأفتح لك مسار صفحة الطلبات للمراجعة اليدوية.\n1) راجع الأقدم أولاً.\n2) حدّث الحالة يدوياً.\n3) ارجع للتحقق من المنصة.\n\nاكتب «نعم» لحفظ هذه الخطة — التنفيذ اليدوي من صفحة الطلبات فقط."
                : "I will guide you to the Orders page for manual review.\n1) Review oldest first.\n2) Update status manually.\n3) Return for platform verify.\n\nReply Yes to save this plan — execution stays manual on Orders.";
        }
    }

    if (in_array($optionId, ['ai_review_plan', 'ai_steps', 'ai_draft', 'ai_prioritize_plan', 'ai_status_plan'], true)) {
        $steps = is_array($rec['implementation_steps'] ?? null) ? $rec['implementation_steps'] : [];
        $lines = [];
        $lines[] = $ar ? 'الخطة المقترحة (بدون تنفيذ تلقائي):' : 'Proposed plan (no auto-execute):';
        if ($steps === []) {
            $lines[] = $ar ? '1) افتح شاشة المنصة المرتبطة.' : '1) Open the linked admin screen.';
            $lines[] = $ar ? '2) صحّح الصفوف الناقصة من بيانات هذا المتجر فقط.' : '2) Fix missing rows from this store_id only.';
            $lines[] = $ar ? '3) شغّل التحقق من المنصة.' : '3) Run platform verify.';
        } else {
            $n = 1;
            foreach ($steps as $step) {
                if (!is_string($step) || trim($step) === '') {
                    continue;
                }
                $lines[] = "{$n}) " . trim($step);
                $n++;
            }
        }
        $lines[] = '';
        $lines[] = $ar
            ? 'هل توافق؟ اكتب «نعم» للموافقة — لن يُنفَّذ شيء بدون موافقتك.'
            : 'Do you approve? Reply Yes — nothing runs without your approval.';

        return implode("\n", $lines);
    }

    if (str_starts_with($optionId, 'open_')) {
        return $ar
            ? "مسار المنصة: افتح الشاشة المرتبطة، طبّق الإعداد يدوياً، ثم شغّل التحقق.\nاكتب «نعم» لحفظ الخطة."
            : "Platform path: open the linked screen, apply settings manually, then verify.\nReply Yes to save the plan.";
    }

    if ($optionId === 'merchant_services') {
        return $ar
            ? "خدمات التاجر: يمكن لفريق الخدمات مساعدتك على هذه الإشارة بعد اعتمادك.\nاكتب «نعم» لحفظ طلب المساعدة في الخطة — بدون موافقة لا يُسجَّل تنفيذ."
            : "Merchant Services can help on this signal after you approve.\nReply Yes to save the help request in the plan — nothing is recorded as done without approval.";
    }

    if ($optionId === 'custom') {
        return $ar
            ? 'اكتب خطتك في المربع، ثم اضغط اعتماد خطتي — أو أرسل التفاصيل هنا واكتب «نعم» بعد التوضيح.'
            : 'Write your plan in the box, then Accept my plan — or send details here and reply Yes after clarifying.';
    }

    return $ar
        ? "تم اختيار «{$optionId}». اكتب «نعم» للموافقة على حفظ الخطة — بدون موافقة لا تنفيذ تلقائي."
        : "Option «{$optionId}» selected. Reply Yes to approve saving the plan — no auto-execute without approval.";
}

function souq_growth_chat_ai_reply(array $rec, array $advisor, array $allowed, string $message, string $locale, array $history): string
{
    $topic = (string)(($rec['action_key'] ?? '') ?: ($rec['category'] ?? ''));
    $approvalRule = $locale === 'ar'
        ? ' اقترح خطوات مرقّمة واضحة واطلب موافقة التاجر (نعم) قبل أي تنفيذ. لا تنفّذ تلقائياً ولا تخترع Connected أو نسب مبيعات.'
        : ' Propose numbered concrete steps and ask for merchant Yes approval before any execution. Never auto-execute; never invent Connected or sales %.';
    $system = $locale === 'ar'
        ? "أنت مستشار نمو متجر سعودي. التزم بموضوع الإشارة فقط ({$topic}). استخدم كلمات واضحة مثل إعداد ناقص أو غير مربوط. لا تخترع Connected ولا نسب مبيعات مضمونة. اعرض خيارات من القائمة فقط." . $approvalRule
        : "You are a Saudi store growth advisor. Stay ONLY on signal topic ({$topic}). Use clear words like settings missing or Not Connected. Never invent Connected or guaranteed sales %. Offer options only from the allowed list." . $approvalRule;
    $context = [
        'signal' => [
            'action_key' => $rec['action_key'] ?? '',
            'category' => $rec['category'] ?? '',
            'feature_name' => $rec['feature_name'] ?? '',
            'problem' => $rec['problem_identified'] ?? '',
            'advisor' => $advisor,
            'evidence' => $rec['supporting_store_data'] ?? [],
        ],
        'allowed_actions' => $allowed,
        'store_id' => $rec['store_id'] ?? '',
    ];

    $env = function_exists('souq_load_root_env') ? souq_load_root_env() : [];
    $openAi = trim((string)($env['OPENAI_API_KEY'] ?? ''));
    $openAi = trim($openAi, "\"'");
    if ($openAi !== '') {
        $messages = [
            ['role' => 'system', 'content' => $system],
            ['role' => 'system', 'content' => 'CONTEXT_JSON: ' . json_encode($context, JSON_UNESCAPED_UNICODE)],
        ];
        foreach (array_slice($history, -8) as $row) {
            if (!is_array($row)) {
                continue;
            }
            $role = (($row['role'] ?? '') === 'assistant') ? 'assistant' : 'user';
            $content = trim((string)($row['content'] ?? ''));
            if ($content !== '') {
                $messages[] = ['role' => $role, 'content' => $content];
            }
        }
        $messages[] = ['role' => 'user', 'content' => $message];
        $model = trim((string)($env['OPENAI_TEXT_MODEL'] ?? 'gpt-4o-mini'));
        $payload = json_encode([
            'model' => $model !== '' ? $model : 'gpt-4o-mini',
            'messages' => $messages,
            'max_tokens' => 900,
            'temperature' => 0.3,
        ], JSON_UNESCAPED_UNICODE);
        try {
            $ch = curl_init('https://api.openai.com/v1/chat/completions');
            curl_setopt_array($ch, [
                CURLOPT_POST => true,
                CURLOPT_HTTPHEADER => ['Content-Type: application/json', 'Authorization: Bearer ' . $openAi],
                CURLOPT_POSTFIELDS => $payload,
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_TIMEOUT => 20,
                CURLOPT_IPRESOLVE => CURL_IPRESOLVE_V4,
            ]);
            $raw = curl_exec($ch);
            curl_close($ch);
            $json = is_string($raw) ? json_decode($raw, true) : null;
            $reply = trim((string)($json['choices'][0]['message']['content'] ?? ''));
            if ($reply !== '') {
                return $reply;
            }
        } catch (Throwable $e) {
            /* fallback Gemini / canned */
        }
    }

    if (function_exists('souq_gemini_api_key') && function_exists('souq_gemini_curl_json') && function_exists('souq_gemini_resolve_text_model')) {
        $geminiKey = souq_gemini_api_key();
        if ($geminiKey !== '') {
            $histText = '';
            foreach (array_slice($history, -8) as $row) {
                if (!is_array($row)) {
                    continue;
                }
                $histText .= (($row['role'] ?? '') === 'assistant' ? 'Assistant: ' : 'User: ') . trim((string)($row['content'] ?? '')) . "\n";
            }
            $prompt = $system . "\nCONTEXT_JSON: " . json_encode($context, JSON_UNESCAPED_UNICODE) . "\n" . $histText . "USER: " . $message;
            $model = souq_gemini_resolve_text_model();
            $url = 'https://generativelanguage.googleapis.com/v1beta/models/' . rawurlencode($model) . ':generateContent?key=' . rawurlencode($geminiKey);
            $res = souq_gemini_curl_json($url, [
                'contents' => [['parts' => [['text' => $prompt]]]],
                'generationConfig' => ['temperature' => 0.3, 'maxOutputTokens' => 900],
            ], 20, $geminiKey);
            $decoded = [];
            if (is_array($res) && isset($res['raw']) && is_string($res['raw'])) {
                $decoded = json_decode($res['raw'], true) ?: [];
            } elseif (is_array($res)) {
                $decoded = $res;
            }
            $reply = trim((string)($decoded['candidates'][0]['content']['parts'][0]['text'] ?? ''));
            if ($reply !== '') {
                return $reply;
            }
        }
    }

    return '';
}

function souq_growth_verify_recommendation(PDO $pdo, string $storeId, array $rec): array
{
    if (!function_exists('souq_growth_verify_lifecycle_key')) {
        require_once __DIR__ . '/store_growth_lifecycle.php';
    }
    $snapshot = souq_growth_collect_snapshot($pdo, $storeId);
    $ops = $snapshot['operations'] ?? [];
    $catalog = $snapshot['catalog'] ?? [];
    $commerce = $snapshot['commerce'] ?? [];
    $seo = $snapshot['seo'] ?? [];
    $key = (string)($rec['action_key'] ?? '');
    $support = is_array($rec['supporting_store_data'] ?? null) ? $rec['supporting_store_data'] : [];
    $advisor = is_array($support['advisor'] ?? null) ? $support['advisor'] : [];
    $vType = (string)($advisor['verification_type'] ?? 'instant');

    $cleared = false;
    $evidence = [];

    if ($key === 'connect_payment_gateway' || $key === 'fix_payment_gateway_connection') {
        $cleared = ((int)($ops['connected_payment_gateways'] ?? 0) > 0) && ((int)($ops['failed_payment_gateways'] ?? 0) === 0);
        $evidence = [
            'connected_payment_gateways' => $ops['connected_payment_gateways'] ?? 0,
            'failed_payment_gateways' => $ops['failed_payment_gateways'] ?? 0,
        ];
    } elseif ($key === 'setup_shipping_basics') {
        $cleared = ((int)($ops['active_shipping_methods'] ?? 0) > 0) || ((int)($ops['active_shipping_zones'] ?? 0) > 0);
        $evidence = [
            'active_shipping_methods' => $ops['active_shipping_methods'] ?? 0,
            'active_shipping_zones' => $ops['active_shipping_zones'] ?? 0,
        ];
    } elseif ($key === 'process_stale_orders') {
        $cleared = ((int)($commerce['stale_pending_orders'] ?? 0) === 0);
        $evidence = ['stale_pending_orders' => $commerce['stale_pending_orders'] ?? 0];
    } elseif ($key === 'publish_first_products') {
        $cleared = ((int)($catalog['active_products'] ?? 0) > 0);
        $evidence = ['active_products' => $catalog['active_products'] ?? 0];
    } elseif ($key === 'add_missing_product_images') {
        $cleared = ((int)($catalog['products_missing_images'] ?? 0) === 0);
        $evidence = ['products_missing_images' => $catalog['products_missing_images'] ?? 0];
    } elseif ($key === 'complete_basic_seo_fields') {
        $setupDone = !empty($seo['is_global_configured']) && ((int)($seo['products_missing_seo'] ?? 0) === 0);
        if ($setupDone) {
            $st = $pdo->prepare("UPDATE store_growth_recommendations SET status = 'completed', updated_at = NOW() WHERE id = ? AND store_id = ?");
            $st->execute([(string)$rec['id'], $storeId]);

            return [
                'ok' => true,
                'status' => 'waiting_external',
                'message' => 'SEO settings saved. Search ranking still takes time.',
                'evidence' => $seo,
            ];
        }
    } elseif ($key === 'configure_whatsapp_channel') {
        $cleared = !empty($ops['whatsapp_configured']);
        $evidence = ['whatsapp_configured' => !empty($ops['whatsapp_configured'])];
    } elseif ($key === 'complete_shipping_setup') {
        $cleared = ((int)($ops['active_shipping_methods'] ?? 0) > 0) && ((int)($ops['active_shipping_zones'] ?? 0) > 0);
        $evidence = [
            'active_shipping_methods' => $ops['active_shipping_methods'] ?? 0,
            'active_shipping_zones' => $ops['active_shipping_zones'] ?? 0,
        ];
    } elseif ($key === 'restock_out_of_stock') {
        $cleared = ((int)($catalog['out_of_stock_count'] ?? 0) === 0);
        $evidence = ['out_of_stock_count' => $catalog['out_of_stock_count'] ?? 0];
    } elseif ($key === 'top_up_low_stock') {
        $cleared = ((int)($catalog['low_stock_count'] ?? 0) === 0);
        $evidence = ['low_stock_count' => $catalog['low_stock_count'] ?? 0];
    } elseif ($key === 'create_store_categories') {
        $cleared = ((int)($catalog['categories_count'] ?? 0) > 0);
        $evidence = ['categories_count' => $catalog['categories_count'] ?? 0];
    } elseif ($key === 'setup_homepage_hero') {
        $sf = $snapshot['storefront'] ?? [];
        $cleared = !empty($sf['has_hero_banner']) && ((int)($sf['sections_count'] ?? 0) > 0);
        $evidence = ['has_hero_banner' => !empty($sf['has_hero_banner']), 'sections_count' => $sf['sections_count'] ?? 0];
    } elseif ($key === 'connect_social_channel') {
        $mkt = $snapshot['marketing'] ?? [];
        $cleared = ((int)($mkt['social_accounts'] ?? 0) > 0);
        $evidence = ['social_accounts' => $mkt['social_accounts'] ?? 0];
    } elseif ($key === 'consider_bnpl_gateway') {
        $cleared = !empty($ops['has_bnpl_gateway']);
        $evidence = ['has_bnpl_gateway' => !empty($ops['has_bnpl_gateway'])];
    } elseif (($lifeCheck = (function_exists('souq_growth_verify_lifecycle_key')
        ? souq_growth_verify_lifecycle_key($snapshot['lifecycle'] ?? [], $key)
        : null)) !== null) {
        $cleared = !empty($lifeCheck['cleared']);
        $evidence = $lifeCheck['evidence'] ?? [];
    } elseif ($vType === 'monitoring') {
        return [
            'ok' => true,
            'status' => 'monitoring',
            'message' => 'Plan saved. We will keep watching this store data.',
            'evidence' => ['verification_type' => 'monitoring'],
        ];
    }

    if ($cleared) {
        $st = $pdo->prepare("UPDATE store_growth_recommendations SET status = 'completed', updated_at = NOW() WHERE id = ? AND store_id = ?");
        $st->execute([(string)$rec['id'], $storeId]);

        return [
            'ok' => true,
            'status' => 'completed',
            'message' => 'Setup looks complete for this store.',
            'evidence' => $evidence,
        ];
    }

    return [
        'ok' => true,
        'status' => 'failed',
        'message' => 'This setting is still missing. Not marked complete yet.',
        'evidence' => $evidence,
    ];
}
