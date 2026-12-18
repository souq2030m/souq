<?php

namespace App\Services\Growth;

use App\Support\GrowthLocaleCopy;

/**
 * Builds Growth Advisor signals per owner spec:
 * calm opportunities + RED critical, timed eligibility, solution ladder, no fake guarantees.
 */
class StoreGrowthSignalBuilder
{
    /**
     * @param  array<string, mixed>  $s  Store snapshot from StoreDataCollectorService
     * @return array<int, array<string, mixed>>
     */
    public function build(array $s): array
    {
        $catalog = $s['catalog'] ?? [];
        $commerce = $s['commerce'] ?? [];
        $ops = $s['operations'] ?? [];
        $seo = $s['seo'] ?? [];
        $customers = $s['customers'] ?? [];
        $marketing = $s['marketing'] ?? [];
        $storefront = $s['storefront'] ?? [];

        $critical = [];
        $attention = [];
        $opportunity = [];

        $connectedPay = (int) ($ops['connected_payment_gateways'] ?? 0);
        $failedPay = (int) ($ops['failed_payment_gateways'] ?? 0);
        $activeProducts = (int) ($catalog['active_products'] ?? 0);
        $outOfStock = (int) ($catalog['out_of_stock_count'] ?? 0);
        $lowStock = (int) ($catalog['low_stock_count'] ?? 0);
        $categoriesCount = (int) ($catalog['categories_count'] ?? 0);
        $shipMethods = (int) ($ops['active_shipping_methods'] ?? 0);
        $shipZones = (int) ($ops['active_shipping_zones'] ?? 0);
        $staleOrders = (int) ($commerce['stale_pending_orders'] ?? 0);
        $missingImages = (int) ($catalog['products_missing_images'] ?? 0);
        $missingSeo = (int) ($seo['products_missing_seo'] ?? 0);
        $aov = (float) ($commerce['average_order_value_sar'] ?? 0);
        $abandonPct = (float) ($commerce['cart_abandonment_rate_pct'] ?? 0);
        $unpaidOrders = (int) ($commerce['unpaid_orders'] ?? 0);
        $topSeller = $catalog['top_seller'] ?? null;
        $last30 = (int) ($commerce['last_30_days_orders'] ?? 0);
        $socialAccounts = (int) ($marketing['social_accounts'] ?? 0);
        $hasHero = (bool) ($storefront['has_hero_banner'] ?? false);
        $homeSections = (int) ($storefront['sections_count'] ?? 0);
        $hasBnpl = (bool) ($ops['has_bnpl_gateway'] ?? false);

        // ——— CRITICAL (RED) ———
        if ($failedPay > 0) {
            $critical[] = $this->signal([
                'category' => 'checkout_optimization',
                'action_key' => 'fix_payment_gateway_connection',
                'severity' => 'critical',
                'verification_type' => 'instant',
                'feature_name' => 'Payment gateway needs reconnection',
                'title_ar' => 'عاجل: بوابة الدفع تحتاج إعادة ربط',
                'title_en' => 'Urgent: payment gateway needs reconnection',
                'body_ar' => 'بوابة الدفع كانت مربوطة وتظهر الآن بحالة فشل — العملاء قد لا يكملون الشراء.',
                'body_en' => 'A payment gateway shows a failed/disconnected state — customers may be unable to pay.',
                'problem_identified' => "{$failedPay} payment gateway row(s) are failed/disconnected for this store.",
                'reason' => 'Sudden payment regression blocks live checkout revenue.',
                'supporting_store_data' => ['failed_payment_gateways' => $failedPay],
                'expected_benefit' => 'Restores checkout completion path (no sales % guarantee)',
                'implementation_steps' => [
                    'Open Payments in admin',
                    'Re-enter credentials and run live connection test',
                    'Confirm status becomes connected for this store_id only',
                ],
                'manual_config_url' => '/admin?tab=payments',
                'allowed_actions' => [
                    ['id' => 'open_payments', 'tier' => 'platform', 'label_ar' => 'فتح صفحة المدفوعات وإعادة الربط', 'label_en' => 'Open Payments and reconnect'],
                    ['id' => 'ai_steps', 'tier' => 'ai', 'label_ar' => 'خطوات الربط خطوة بخطوة من المستشار', 'label_en' => 'Get step-by-step reconnect guidance'],
                    ['id' => 'merchant_services', 'tier' => 'merchant_services', 'label_ar' => 'طلب خدمات التاجر للمساعدة', 'label_en' => 'Request Merchant Services help'],
                    ['id' => 'custom', 'tier' => 'diy', 'label_ar' => 'أكتب خطة من عندي', 'label_en' => 'Write my own plan'],
                ],
                'required_credits' => 0,
            ]);
        } elseif ($connectedPay === 0 && $activeProducts > 0) {
            $critical[] = $this->signal([
                'category' => 'checkout_optimization',
                'action_key' => 'connect_payment_gateway',
                'severity' => 'critical',
                'verification_type' => 'instant',
                'feature_name' => 'Connect a payment gateway',
                'title_ar' => 'عاجل: استقبال المدفوعات غير مكتمل',
                'title_en' => 'Urgent: online payments not connected',
                'body_ar' => 'إعداد ناقص: بوابة الدفع غير مربوطة. العملاء قد لا يكملون الشراء.',
                'body_en' => 'Settings missing: payment gateway is Not Connected. Buyers may not finish checkout.',
                'problem_identified' => 'No connected payment gateway while active catalog products exist.',
                'reason' => 'Checkout cannot collect electronic payment without a verified connected gateway.',
                'supporting_store_data' => [
                    'connected_payment_gateways' => 0,
                    'active_products' => $activeProducts,
                ],
                'expected_benefit' => 'Unlocks paid checkout (no sales % guarantee)',
                'implementation_steps' => [
                    'Open Payments',
                    'Connect a supported gateway and pass the live test',
                    'Optionally enable COD only if that method exists in your store settings',
                ],
                'manual_config_url' => '/admin?tab=payments',
                'allowed_actions' => [
                    ['id' => 'open_payments', 'tier' => 'platform', 'label_ar' => 'ربط بوابة من صفحة المدفوعات', 'label_en' => 'Connect gateway in Payments'],
                    ['id' => 'ai_steps', 'tier' => 'ai', 'label_ar' => 'مساعدة بالخطوات الآن', 'label_en' => 'AI step-by-step help now'],
                    ['id' => 'upgrade_if_needed', 'tier' => 'upgrade', 'label_ar' => 'ترقية الباقة إن كانت البوابة ضمن خطة أعلى', 'label_en' => 'Upgrade plan if gateway is gated'],
                    ['id' => 'merchant_services', 'tier' => 'merchant_services', 'label_ar' => 'خدمات التاجر', 'label_en' => 'Merchant Services'],
                    ['id' => 'custom', 'tier' => 'diy', 'label_ar' => 'خطة من عندي', 'label_en' => 'My own plan'],
                ],
                'required_credits' => 0,
            ]);
        }

        if ($activeProducts > 0 && $shipMethods === 0 && $shipZones === 0) {
            $critical[] = $this->signal([
                'category' => 'checkout_optimization',
                'action_key' => 'setup_shipping_basics',
                'severity' => 'critical',
                'verification_type' => 'instant',
                'feature_name' => 'Set up shipping so checkout can complete',
                'title_ar' => 'عاجل: إعداد التوصيل مطلوب لإتمام الطلب',
                'title_en' => 'Urgent: shipping setup required to complete orders',
                'body_ar' => 'لا توجد طرق/مناطق شحن نشطة — العميل قد يتوقف عند خطوة الشحن.',
                'body_en' => 'No active shipping methods/zones — customers may stall at shipping.',
                'problem_identified' => 'Active catalog with zero active shipping methods and zones.',
                'reason' => 'Checkout shipping step needs a real store_id rate path.',
                'supporting_store_data' => [
                    'active_shipping_methods' => 0,
                    'active_shipping_zones' => 0,
                ],
                'expected_benefit' => 'Unblocks shipping step (no sales % guarantee)',
                'implementation_steps' => [
                    'Open Shipping',
                    'Add at least one method and/or zone for your cities',
                    'Test calculate for a common city (e.g. Makkah)',
                ],
                'manual_config_url' => '/admin?tab=shipping',
                'allowed_actions' => [
                    ['id' => 'open_shipping', 'tier' => 'platform', 'label_ar' => 'فتح الشحن وإضافة منطقة/طريقة', 'label_en' => 'Open Shipping and add zone/method'],
                    ['id' => 'ai_steps', 'tier' => 'ai', 'label_ar' => 'اقترح لي إعداد مناطق بسيط', 'label_en' => 'Suggest a simple zones setup'],
                    ['id' => 'merchant_services', 'tier' => 'merchant_services', 'label_ar' => 'خدمات التاجر', 'label_en' => 'Merchant Services'],
                    ['id' => 'custom', 'tier' => 'diy', 'label_ar' => 'خطة من عندي', 'label_en' => 'My own plan'],
                ],
                'required_credits' => 0,
            ]);
        }

        if ($staleOrders > 0) {
            $critical[] = $this->signal([
                'category' => 'sales_analytics',
                'action_key' => 'process_stale_orders',
                'severity' => 'critical',
                'verification_type' => 'instant',
                'feature_name' => 'Process forgotten orders',
                'title_ar' => 'عاجل: طلبات بانتظار المعالجة منذ عدة أيام',
                'title_en' => 'Urgent: orders waiting unprocessed for several days',
                'body_ar' => "لديك {$staleOrders} طلب(ات) معلّقة لأكثر من 3 أيام — قد يضعف ثقة العميل.",
                'body_en' => "You have {$staleOrders} order(s) stuck pending/processing for 3+ days — trust risk.",
                'problem_identified' => "{$staleOrders} order(s) older than 3 days still pending/processing.",
                'reason' => 'Unprocessed orders damage retention and increase cancellations.',
                'supporting_store_data' => ['stale_pending_orders' => $staleOrders],
                'expected_benefit' => 'Protects customer trust (no sales % guarantee)',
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
                'required_credits' => 0,
            ]);
        }

        // ——— ATTENTION ———
        if ($activeProducts === 0) {
            $attention[] = $this->signal([
                'category' => 'product_recommendations',
                'action_key' => 'publish_first_products',
                'severity' => 'attention',
                'verification_type' => 'instant',
                'feature_name' => 'Publish products to start selling',
                'title_ar' => 'خطوة جاهزة: إضافة منتجات للمتجر',
                'title_en' => 'Ready step: add products to your store',
                'body_ar' => 'لا توجد منتجات نشطة بعد — ابدأ برفع منتجات حقيقية لمتجرك.',
                'body_en' => 'No active products yet — publish real catalog items for this store.',
                'problem_identified' => 'Zero active products for this store_id.',
                'reason' => 'Storefront cannot convert without a catalog.',
                'supporting_store_data' => ['active_products' => 0],
                'expected_benefit' => 'Enables browsing and checkout (no sales % guarantee)',
                'implementation_steps' => ['Open Products', 'Create/publish at least one product with price and image'],
                'manual_config_url' => '/admin?tab=products',
                'allowed_actions' => [
                    ['id' => 'open_products', 'tier' => 'platform', 'label_ar' => 'فتح المنتجات', 'label_en' => 'Open Products'],
                    ['id' => 'ai_draft', 'tier' => 'ai', 'label_ar' => 'مسودة وصف منتج', 'label_en' => 'Draft a product description'],
                    ['id' => 'custom', 'tier' => 'diy', 'label_ar' => 'خطة من عندي', 'label_en' => 'My own plan'],
                ],
                'required_credits' => 0,
            ]);
        }

        if ($missingImages > 0) {
            $attention[] = $this->signal([
                'category' => 'homepage_optimization',
                'action_key' => 'add_missing_product_images',
                'severity' => 'attention',
                'verification_type' => 'instant',
                'feature_name' => 'Add missing product images',
                'title_ar' => 'صور أوضح تساعد قرار الشراء',
                'title_en' => 'Clearer photos help purchase decisions',
                'body_ar' => "{$missingImages} منتج(ات) نشطة بدون صورة رئيسية.",
                'body_en' => "{$missingImages} active product(s) are missing a main image.",
                'problem_identified' => "{$missingImages} active products missing image_url.",
                'reason' => 'Products without images reduce trust and conversion.',
                'supporting_store_data' => ['products_missing_images' => $missingImages],
                'expected_benefit' => 'Improves catalog trust (no sales % guarantee)',
                'implementation_steps' => ['Open Products', 'Upload images from Media Library', 'Save'],
                'manual_config_url' => '/admin?tab=products',
                'allowed_actions' => [
                    ['id' => 'open_products', 'tier' => 'platform', 'label_ar' => 'رفع الصور من المنتجات', 'label_en' => 'Upload images in Products'],
                    ['id' => 'diy_photo', 'tier' => 'diy', 'label_ar' => 'صوّر المنتج بالجوال ثم ارفعه', 'label_en' => 'Photograph on phone then upload'],
                    ['id' => 'ai_steps', 'tier' => 'ai', 'label_ar' => 'قائمة أولوية للمنتجات بدون صور', 'label_en' => 'Prioritize which products to photograph first'],
                    ['id' => 'custom', 'tier' => 'diy', 'label_ar' => 'خطة من عندي', 'label_en' => 'My own plan'],
                ],
                'required_credits' => 5,
            ]);
        }

        if (!($seo['is_global_configured'] ?? false) || $missingSeo > 0) {
            $attention[] = $this->signal([
                'category' => 'seo_optimization',
                'action_key' => 'complete_basic_seo_fields',
                'severity' => 'attention',
                'verification_type' => 'external_wait',
                'feature_name' => 'Complete basic SEO fields',
                'title_ar' => 'تحسين الظهور يبدأ من وصف واضح',
                'title_en' => 'Visibility starts with clear SEO fields',
                'body_ar' => 'إعداد ناقص: أكمل عنوان ووصف الظهور. أثر محركات البحث يحتاج وقتاً.',
                'body_en' => 'Settings missing: complete search title and description. Search impact takes time.',
                'problem_identified' => (!$seo['is_global_configured'] ? 'Store SEO incomplete. ' : '') . "{$missingSeo} product(s) missing SEO title.",
                'reason' => 'Search engines need filled meta fields; ranking is external.',
                'supporting_store_data' => [
                    'is_global_configured' => (bool) ($seo['is_global_configured'] ?? false),
                    'products_missing_seo' => $missingSeo,
                ],
                'expected_benefit' => 'Setup can complete now; ranking remains external wait (no guarantee)',
                'implementation_steps' => [
                    'Open SEO settings',
                    'Fill store title/description',
                    'Fill product meta for top sellers first',
                    'Expect indexing/ranking over weeks',
                ],
                'manual_config_url' => '/admin?tab=seo',
                'allowed_actions' => [
                    ['id' => 'open_seo', 'tier' => 'platform', 'label_ar' => 'فتح إعدادات الظهور', 'label_en' => 'Open SEO settings'],
                    ['id' => 'ai_draft', 'tier' => 'ai', 'label_ar' => 'اكتب مسودة عنوان ووصف', 'label_en' => 'Draft title & description'],
                    ['id' => 'custom', 'tier' => 'diy', 'label_ar' => 'خطة من عندي', 'label_en' => 'My own plan'],
                ],
                'required_credits' => 10,
            ]);
        }

        if (!($ops['whatsapp_configured'] ?? false) && ($last30 > 0 || $activeProducts > 0)) {
            $attention[] = $this->signal([
                'category' => 'whatsapp_automation',
                'action_key' => 'configure_whatsapp_channel',
                'severity' => 'attention',
                'verification_type' => 'instant',
                'feature_name' => 'Configure WhatsApp for order updates',
                'title_ar' => 'واتساب غير مربوط',
                'title_en' => 'WhatsApp Not Connected',
                'body_ar' => 'إعداد ناقص: رقم واتساب هذا المتجر غير مربوط.',
                'body_en' => 'Settings missing: this store WhatsApp is Not Connected.',
                'problem_identified' => 'WhatsApp channel not configured while store has catalog/orders activity.',
                'reason' => 'KSA shoppers often expect WhatsApp updates.',
                'supporting_store_data' => [
                    'whatsapp_configured' => false,
                    'last_30_days_orders' => $last30,
                    'active_products' => $activeProducts,
                ],
                'expected_benefit' => 'Improves post-order communication (no sales % guarantee)',
                'implementation_steps' => ['Open WhatsApp / messaging settings', 'Add number or Cloud API credentials', 'Test a template if available'],
                'manual_config_url' => '/admin?tab=whatsapp',
                'allowed_actions' => [
                    ['id' => 'open_whatsapp', 'tier' => 'platform', 'label_ar' => 'فتح إعداد واتساب', 'label_en' => 'Open WhatsApp settings'],
                    ['id' => 'ai_steps', 'tier' => 'ai', 'label_ar' => 'خطوات التفعيل', 'label_en' => 'Activation steps'],
                    ['id' => 'upgrade_if_needed', 'tier' => 'upgrade', 'label_ar' => 'ترقية الباقة إن لزم', 'label_en' => 'Upgrade plan if required'],
                    ['id' => 'custom', 'tier' => 'diy', 'label_ar' => 'خطة من عندي', 'label_en' => 'My own plan'],
                ],
                'required_credits' => 5,
            ]);
        }

        // Incomplete shipping (methods XOR zones)
        if ($activeProducts > 0 && (($shipMethods > 0 && $shipZones === 0) || ($shipZones > 0 && $shipMethods === 0))) {
            $attention[] = $this->signal([
                'category' => 'checkout_optimization',
                'action_key' => 'complete_shipping_setup',
                'severity' => 'attention',
                'verification_type' => 'instant',
                'feature_name' => 'Complete shipping methods and zones',
                'title_ar' => 'إكمال إعداد الشحن (طرق + مناطق)',
                'title_en' => 'Complete shipping (methods + zones)',
                'body_ar' => 'الشحن ناقص: يلزم طرق ومناطق معاً حتى يحسب السعر حسب المدينة.',
                'body_en' => 'Shipping is incomplete: methods and zones together power city pricing.',
                'problem_identified' => "Shipping incomplete — methods={$shipMethods}, zones={$shipZones}.",
                'reason' => 'Checkout calculate needs both store_id methods and matching zones.',
                'supporting_store_data' => [
                    'active_shipping_methods' => $shipMethods,
                    'active_shipping_zones' => $shipZones,
                ],
                'expected_benefit' => 'City shipping quotes work (no sales % guarantee)',
                'implementation_steps' => [
                    'Open Shipping',
                    'Add missing methods and/or city zones',
                    'Test calculate for Makkah / Riyadh',
                ],
                'manual_config_url' => '/admin?tab=shipping',
                'allowed_actions' => [
                    ['id' => 'open_shipping', 'tier' => 'platform', 'label_ar' => 'فتح الشحن', 'label_en' => 'Open Shipping'],
                    ['id' => 'ai_steps', 'tier' => 'ai', 'label_ar' => 'اقترح مناطق بسيطة', 'label_en' => 'Suggest simple zones'],
                    ['id' => 'custom', 'tier' => 'diy', 'label_ar' => 'خطة من عندي', 'label_en' => 'My own plan'],
                ],
                'required_credits' => 0,
            ]);
        }

        if ($outOfStock > 0) {
            $attention[] = $this->signal([
                'category' => 'sales_analytics',
                'action_key' => 'restock_out_of_stock',
                'severity' => 'attention',
                'verification_type' => 'instant',
                'feature_name' => 'Restock out-of-stock products',
                'title_ar' => 'منتجات نفد مخزونها',
                'title_en' => 'Products are out of stock',
                'body_ar' => "{$outOfStock} منتج(ات) بمخزون صفر — العملاء لا يشترونها.",
                'body_en' => "{$outOfStock} product(s) at zero stock — buyers cannot purchase them.",
                'problem_identified' => "{$outOfStock} product(s) with stock <= 0.",
                'reason' => 'Out-of-stock SKUs block conversion on live catalog.',
                'supporting_store_data' => ['out_of_stock_count' => $outOfStock],
                'expected_benefit' => 'Restores purchasable catalog rows (no sales % guarantee)',
                'implementation_steps' => ['Open Products / Inventory', 'Update stock for zero-qty SKUs', 'Save'],
                'manual_config_url' => '/admin?tab=products',
                'allowed_actions' => [
                    ['id' => 'open_products', 'tier' => 'platform', 'label_ar' => 'تحديث المخزون', 'label_en' => 'Update stock in Products'],
                    ['id' => 'ai_steps', 'tier' => 'ai', 'label_ar' => 'رتّب أولوية إعادة التخزين', 'label_en' => 'Prioritize which SKUs to restock'],
                    ['id' => 'custom', 'tier' => 'diy', 'label_ar' => 'خطة من عندي', 'label_en' => 'My own plan'],
                ],
                'required_credits' => 0,
            ]);
        }

        if ($lowStock > 0) {
            $attention[] = $this->signal([
                'category' => 'sales_analytics',
                'action_key' => 'top_up_low_stock',
                'severity' => 'attention',
                'verification_type' => 'instant',
                'feature_name' => 'Top up low stock',
                'title_ar' => 'مخزون منخفض يحتاج متابعة',
                'title_en' => 'Low stock needs attention',
                'body_ar' => "{$lowStock} منتج(ات) بمخزون ≤ 5.",
                'body_en' => "{$lowStock} product(s) have stock ≤ 5.",
                'problem_identified' => "{$lowStock} product(s) with stock between 1 and 5.",
                'reason' => 'Low stock risks stockouts during campaigns.',
                'supporting_store_data' => ['low_stock_count' => $lowStock],
                'expected_benefit' => 'Reduces stockout risk (no sales % guarantee)',
                'implementation_steps' => ['Open Products', 'Raise stock on low-qty SKUs'],
                'manual_config_url' => '/admin?tab=products',
                'allowed_actions' => [
                    ['id' => 'open_products', 'tier' => 'platform', 'label_ar' => 'رفع المخزون', 'label_en' => 'Raise stock'],
                    ['id' => 'ai_steps', 'tier' => 'ai', 'label_ar' => 'اقترح كميات إعادة طلب', 'label_en' => 'Suggest reorder quantities'],
                    ['id' => 'custom', 'tier' => 'diy', 'label_ar' => 'خطة من عندي', 'label_en' => 'My own plan'],
                ],
                'required_credits' => 0,
            ]);
        }

        if ($activeProducts > 0 && $categoriesCount === 0) {
            $attention[] = $this->signal([
                'category' => 'product_recommendations',
                'action_key' => 'create_store_categories',
                'severity' => 'attention',
                'verification_type' => 'instant',
                'feature_name' => 'Create product categories',
                'title_ar' => 'أضف تصنيفات للمنتجات',
                'title_en' => 'Add product categories',
                'body_ar' => 'لا توجد تصنيفات — التنظيم يساعد العميل والتنقل.',
                'body_en' => 'No categories yet — grouping helps shoppers navigate.',
                'problem_identified' => 'Zero categories with active products.',
                'reason' => 'Category rails and filters need real category rows.',
                'supporting_store_data' => ['categories_count' => 0, 'active_products' => $activeProducts],
                'expected_benefit' => 'Clearer catalog navigation (no sales % guarantee)',
                'implementation_steps' => ['Open Categories', 'Create groups', 'Assign products'],
                'manual_config_url' => '/admin?tab=categories',
                'allowed_actions' => [
                    ['id' => 'open_categories', 'tier' => 'platform', 'label_ar' => 'فتح التصنيفات', 'label_en' => 'Open Categories'],
                    ['id' => 'ai_draft', 'tier' => 'ai', 'label_ar' => 'اقترح أسماء تصنيفات', 'label_en' => 'Suggest category names'],
                    ['id' => 'custom', 'tier' => 'diy', 'label_ar' => 'خطة من عندي', 'label_en' => 'My own plan'],
                ],
                'required_credits' => 0,
            ]);
        }

        if ($activeProducts > 0 && (!$hasHero || $homeSections === 0)) {
            $attention[] = $this->signal([
                'category' => 'homepage_optimization',
                'action_key' => 'setup_homepage_hero',
                'severity' => 'attention',
                'verification_type' => 'instant',
                'feature_name' => 'Set up homepage hero / sections',
                'title_ar' => 'إعداد الصفحة الرئيسية (بانر/أقسام)',
                'title_en' => 'Set up homepage hero / sections',
                'body_ar' => 'إعداد ناقص: الصفحة الرئيسية بلا بانر أو أقسام واضحة.',
                'body_en' => 'Settings missing: homepage has no clear banner or sections yet.',
                'problem_identified' => 'Home layout missing hero/banner or published sections.',
                'reason' => 'First paint drives trust; empty home hurts conversion.',
                'supporting_store_data' => [
                    'has_hero_banner' => $hasHero,
                    'sections_count' => $homeSections,
                ],
                'expected_benefit' => 'Stronger first impression (no sales % guarantee)',
                'implementation_steps' => ['Open Themes / Page Builder', 'Add hero or slider', 'Publish'],
                'manual_config_url' => '/admin?tab=themes',
                'allowed_actions' => [
                    ['id' => 'open_themes', 'tier' => 'platform', 'label_ar' => 'فتح الثيمات', 'label_en' => 'Open Themes'],
                    ['id' => 'open_builder', 'tier' => 'platform', 'label_ar' => 'فتح منشئ الصفحات', 'label_en' => 'Open Page Builder'],
                    ['id' => 'ai_steps', 'tier' => 'ai', 'label_ar' => 'اقترح تخطيطاً بسيطاً', 'label_en' => 'Suggest a simple layout'],
                    ['id' => 'custom', 'tier' => 'diy', 'label_ar' => 'خطة من عندي', 'label_en' => 'My own plan'],
                ],
                'required_credits' => 5,
            ]);
        }

        // ——— OPPORTUNITIES (all real DB signals — no invent cap hiding issues) ———
        if (is_array($topSeller) && !empty($topSeller['name']) && $last30 > 0) {
            $opportunity[] = $this->signal([
                'category' => 'upselling',
                'action_key' => 'feature_top_seller',
                'severity' => 'opportunity',
                'verification_type' => 'monitoring',
                'feature_name' => 'Feature your top seller',
                'title_ar' => 'فرصة: إبراز منتجك الأقوى مبيعاً',
                'title_en' => 'Opportunity: feature your top-selling product',
                'body_ar' => 'منتج يبيع فعلاً في متجرك — أبرزه في الصفحة الرئيسية أو العروض.',
                'body_en' => 'A product already sells in your store — feature it on home or offers.',
                'problem_identified' => 'Top seller exists but may not be prominently featured.',
                'reason' => 'Product-led growth: push proven SKUs before inventing new traffic.',
                'supporting_store_data' => ['top_seller' => $topSeller, 'last_30_days_orders' => $last30],
                'expected_benefit' => 'May improve discovery of proven SKUs (estimate only — no guarantee)',
                'implementation_steps' => ['Mark product featured', 'Place in homepage featured section via Themes', 'Monitor orders for 14 days'],
                'manual_config_url' => '/admin?tab=products',
                'allowed_actions' => [
                    ['id' => 'open_products', 'tier' => 'platform', 'label_ar' => 'تمييز المنتج من المنتجات', 'label_en' => 'Feature product in Products'],
                    ['id' => 'open_themes', 'tier' => 'platform', 'label_ar' => 'إبرازه من الثيمات', 'label_en' => 'Feature via Themes'],
                    ['id' => 'ai_copy', 'tier' => 'ai', 'label_ar' => 'اكتب نص عرض قصير', 'label_en' => 'Draft short promo copy'],
                    ['id' => 'custom', 'tier' => 'diy', 'label_ar' => 'خطة من عندي', 'label_en' => 'My own plan'],
                ],
                'required_credits' => 5,
            ]);
        }

        $singlePct = (float) ($commerce['single_item_orders_pct'] ?? 0);
        if ($last30 >= 5 && $singlePct >= 60) {
            $opportunity[] = $this->signal([
                'category' => 'cross_selling',
                'action_key' => 'raise_basket_value',
                'severity' => 'opportunity',
                'verification_type' => 'monitoring',
                'feature_name' => 'Raise average basket value',
                'title_ar' => 'فرصة: رفع قيمة السلة',
                'title_en' => 'Opportunity: raise basket value',
                'body_ar' => "نسبة عالية من الطلبات بمنتج واحد ({$singlePct}%) — متوسط السلة {$aov} ر.س.",
                'body_en' => "High single-item order share ({$singlePct}%) — AOV is {$aov} SAR.",
                'problem_identified' => "{$singlePct}% paid orders are single-item; AOV {$aov} SAR.",
                'reason' => 'Complementary offers and free-shipping thresholds can lift AOV when data supports it.',
                'supporting_store_data' => [
                    'single_item_orders_pct' => $singlePct,
                    'average_order_value_sar' => $aov,
                ],
                'expected_benefit' => 'Basket-size improvement is an estimate only — no guarantee',
                'implementation_steps' => [
                    'Identify complementary products',
                    'Optional: free shipping threshold slightly above current AOV',
                    'Monitor AOV for 14–30 days',
                ],
                'manual_config_url' => '/admin?tab=shipping',
                'allowed_actions' => [
                    ['id' => 'open_shipping', 'tier' => 'platform', 'label_ar' => 'ضبط حد الشحن المجاني', 'label_en' => 'Tune free-shipping threshold'],
                    ['id' => 'ai_bundle', 'tier' => 'ai', 'label_ar' => 'اقترح منتجات مكملة', 'label_en' => 'Suggest complementary products'],
                    ['id' => 'custom', 'tier' => 'diy', 'label_ar' => 'خطة من عندي', 'label_en' => 'My own plan'],
                ],
                'required_credits' => 10,
            ]);
        }

        $retention = (float) ($customers['retention_rate_pct'] ?? 0);
        if ($last30 >= 10 && $retention < 20 && (int) ($customers['total_customers'] ?? 0) >= 5) {
            $opportunity[] = $this->signal([
                'category' => 'customer_retention',
                'action_key' => 'improve_repeat_purchase',
                'severity' => 'opportunity',
                'verification_type' => 'monitoring',
                'feature_name' => 'Improve repeat purchases',
                'title_ar' => 'فرصة: إعادة شراء العملاء',
                'title_en' => 'Opportunity: improve repeat purchases',
                'body_ar' => "نسبة التكرار الحالية {$retention}% — ركّز على العملاء الحاليين.",
                'body_en' => "Repeat rate is {$retention}% — focus on existing customers.",
                'problem_identified' => "Retention rate {$retention}% with enough order history.",
                'reason' => 'Retention often costs less than new acquisition.',
                'supporting_store_data' => [
                    'retention_rate_pct' => $retention,
                    'repeat_customers' => $customers['repeat_customers'] ?? 0,
                ],
                'expected_benefit' => 'Repeat-rate lift is an estimate only — no guarantee',
                'implementation_steps' => [
                    'Enable a simple coupon or loyalty tool if available on your plan',
                    'Or DIY: WhatsApp reorder reminder after delivery',
                    'Monitor repeat rate next month',
                ],
                'manual_config_url' => '/admin?tab=campaigns',
                'allowed_actions' => [
                    ['id' => 'open_campaigns', 'tier' => 'platform', 'label_ar' => 'كوبون / حملة من اللوحة', 'label_en' => 'Coupon/campaign in admin'],
                    ['id' => 'diy_whatsapp', 'tier' => 'diy', 'label_ar' => 'تذكير واتساب يدوي', 'label_en' => 'Manual WhatsApp reminder'],
                    ['id' => 'upgrade_if_needed', 'tier' => 'upgrade', 'label_ar' => 'ترقية باقة الولاء إن لزم', 'label_en' => 'Upgrade for loyalty tools if needed'],
                    ['id' => 'ai_copy', 'tier' => 'ai', 'label_ar' => 'نص تذكير مهذب', 'label_en' => 'Draft a polite reminder'],
                    ['id' => 'custom', 'tier' => 'diy', 'label_ar' => 'خطة من عندي', 'label_en' => 'My own plan'],
                ],
                'required_credits' => 10,
            ]);
        }

        if (($marketing['active_coupons'] ?? 0) === 0 && ($last30 >= 3 || $activeProducts > 0)) {
            $opportunity[] = $this->signal([
                'category' => 'marketing_campaigns',
                'action_key' => 'create_simple_welcome_offer',
                'severity' => 'opportunity',
                'verification_type' => 'monitoring',
                'feature_name' => 'Create a simple first-order offer',
                'title_ar' => 'فرصة: عرض أول طلب بسيط',
                'title_en' => 'Opportunity: simple first-order offer',
                'body_ar' => 'لا يوجد كوبون نشط — عرض واحد واضح أفضل من خصومات عشوائية كثيرة.',
                'body_en' => 'No active coupon — one clear offer beats many random discounts.',
                'problem_identified' => 'Zero active coupons with catalog/order activity.',
                'reason' => 'A single well-scoped offer can reduce first-purchase hesitation.',
                'supporting_store_data' => ['active_coupons' => 0, 'last_30_days_orders' => $last30],
                'expected_benefit' => 'Offer impact is estimate only — no guarantee',
                'implementation_steps' => ['Open Campaigns/Coupons', 'Create one limited welcome code', 'Track redemptions for 30 days'],
                'manual_config_url' => '/admin?tab=campaigns',
                'allowed_actions' => [
                    ['id' => 'open_campaigns', 'tier' => 'platform', 'label_ar' => 'إنشاء كوبون', 'label_en' => 'Create a coupon'],
                    ['id' => 'ai_copy', 'tier' => 'ai', 'label_ar' => 'صياغة نص العرض', 'label_en' => 'Draft offer copy'],
                    ['id' => 'custom', 'tier' => 'diy', 'label_ar' => 'خطة من عندي', 'label_en' => 'My own plan'],
                ],
                'required_credits' => 5,
            ]);
        }

        if ($socialAccounts === 0 && $activeProducts > 0) {
            $opportunity[] = $this->signal([
                'category' => 'marketing_campaigns',
                'action_key' => 'connect_social_channel',
                'severity' => 'opportunity',
                'verification_type' => 'instant',
                'feature_name' => 'Connect a real social channel',
                'title_ar' => 'ربط قناة سوشال حقيقية',
                'title_en' => 'Connect a real social channel',
                'body_ar' => 'إعداد ناقص: لا حساب سوشال مربوط لهذا المتجر.',
                'body_en' => 'Settings missing: no social account is connected for this store.',
                'problem_identified' => 'Zero social_accounts rows for this store_id.',
                'reason' => 'Publishing / insights need a verified Connected account.',
                'supporting_store_data' => ['social_accounts' => 0],
                'expected_benefit' => 'Enables real Social Hub post/insights (no reach guarantee)',
                'implementation_steps' => ['Open Social Hub', 'Connect Instagram/Facebook via live API', 'Confirm Connected badge'],
                'manual_config_url' => '/admin?tab=social',
                'allowed_actions' => [
                    ['id' => 'open_social', 'tier' => 'platform', 'label_ar' => 'فتح مركز السوشال', 'label_en' => 'Open Social Hub'],
                    ['id' => 'ai_steps', 'tier' => 'ai', 'label_ar' => 'خطوات الربط', 'label_en' => 'Connection steps'],
                    ['id' => 'custom', 'tier' => 'diy', 'label_ar' => 'خطة من عندي', 'label_en' => 'My own plan'],
                ],
                'required_credits' => 0,
            ]);
        }

        if ($abandonPct >= 55 && $unpaidOrders >= 3) {
            $opportunity[] = $this->signal([
                'category' => 'checkout_optimization',
                'action_key' => 'recover_unpaid_checkouts',
                'severity' => 'opportunity',
                'verification_type' => 'monitoring',
                'feature_name' => 'Review unpaid / abandoned checkouts',
                'title_ar' => 'فرصة: متابعة الطلبات غير المكتملة',
                'title_en' => 'Opportunity: follow up unpaid checkouts',
                'body_ar' => "نسبة الطلبات غير المدفوعة تقريباً {$abandonPct}% ({$unpaidOrders} طلب).",
                'body_en' => "Unpaid share is about {$abandonPct}% ({$unpaidOrders} orders).",
                'problem_identified' => "High unpaid share {$abandonPct}% with {$unpaidOrders} unpaid orders.",
                'reason' => 'Checkout friction or payment/shipping gaps often show as unpaid rows.',
                'supporting_store_data' => [
                    'cart_abandonment_rate_pct' => $abandonPct,
                    'unpaid_orders' => $unpaidOrders,
                ],
                'expected_benefit' => 'Recovery impact is estimate only — no guarantee',
                'implementation_steps' => [
                    'Review unpaid orders',
                    'Confirm payment + shipping Connected paths',
                    'Optional WhatsApp follow-up if configured',
                ],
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
            $opportunity[] = $this->signal([
                'category' => 'checkout_optimization',
                'action_key' => 'consider_bnpl_gateway',
                'severity' => 'opportunity',
                'verification_type' => 'instant',
                'feature_name' => 'Consider Tabby / Tamara (BNPL)',
                'title_ar' => 'فرصة: تابي أو تمارا للتقسيط',
                'title_en' => 'Opportunity: Tabby or Tamara (BNPL)',
                'body_ar' => 'لديك بوابة متصلة بدون تقسيط — مفيد لبعض عملاء السعودية.',
                'body_en' => 'You have a connected gateway but no BNPL — useful for some KSA shoppers.',
                'problem_identified' => 'Connected payments without Tabby/Tamara enabled.',
                'reason' => 'BNPL can reduce cart drop for higher AOV when credentials are real.',
                'supporting_store_data' => [
                    'connected_payment_gateways' => $connectedPay,
                    'has_bnpl_gateway' => false,
                ],
                'expected_benefit' => 'Optional checkout choice — no sales % guarantee',
                'implementation_steps' => ['Open Payments', 'Connect Tabby or Tamara with live test', 'Confirm Connected'],
                'manual_config_url' => '/admin?tab=payments',
                'allowed_actions' => [
                    ['id' => 'open_payments', 'tier' => 'platform', 'label_ar' => 'فتح المدفوعات', 'label_en' => 'Open Payments'],
                    ['id' => 'ai_steps', 'tier' => 'ai', 'label_ar' => 'خطوات الربط', 'label_en' => 'Setup steps'],
                    ['id' => 'custom', 'tier' => 'diy', 'label_ar' => 'خطة من عندي', 'label_en' => 'My own plan'],
                ],
                'required_credits' => 0,
            ]);
        }

        $lifecycle = (new StoreLifecycleSignalBuilder())->build($s);

        // Owner order: show ALL real missing signals (manual + AI fixable) — no soft hide cap
        return array_merge($critical, $attention, $opportunity, $lifecycle);
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function signal(array $data): array
    {
        $severity = $data['severity'] ?? 'opportunity';
        $verification = $data['verification_type'] ?? 'instant';
        $stage = (string) ($data['stage'] ?? $this->stageForKey((string) ($data['action_key'] ?? '')));
        $actionKey = (string) ($data['action_key'] ?? '');
        $benefitEn = (string) ($data['expected_benefit_en'] ?? $data['expected_benefit'] ?? '');
        $stepsEn = is_array($data['implementation_steps'] ?? null) ? $data['implementation_steps'] : [];
        $stepsAr = is_array($data['implementation_steps_ar'] ?? null)
            ? $data['implementation_steps_ar']
            : GrowthLocaleCopy::stepsAr($stepsEn);
        $benefitAr = (string) ($data['expected_benefit_ar'] ?? GrowthLocaleCopy::benefitAr($actionKey, $benefitEn));

        $titleEn = (string) ($data['title_en'] ?? $data['feature_name'] ?? '');
        $titleAr = (string) ($data['title_ar'] ?? '');
        if ($titleAr === ''
            || \App\Support\GrowthLocaleCopy::looksLatinOnly($titleAr)
            || \App\Support\GrowthLocaleCopy::isGenericTitleAr($titleAr)) {
            $titleAr = \App\Support\GrowthLocaleCopy::titleAr(
                $actionKey,
                $titleAr,
                $titleEn,
                (string) ($data['category'] ?? '')
            );
        }
        $bodyEn = (string) ($data['body_en'] ?? $data['problem_identified'] ?? '');
        $bodyAr = \App\Support\GrowthLocaleCopy::bodyArOrDefault(
            (string) ($data['body_ar'] ?? ''),
            $actionKey,
            $bodyEn
        );

        $meta = [
            'severity' => $severity,
            'verification_type' => $verification,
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
            'implementation_steps' => $data['implementation_steps'],
            'required_credits' => (int) ($data['required_credits'] ?? 0),
            'action_key' => $data['action_key'],
            'manual_config_url' => $data['manual_config_url'] ?? null,
        ];
    }

    private function stageForKey(string $key): string
    {
        $during = [
            'process_stale_orders', 'recover_unpaid_checkouts', 'fix_order_total_mismatch',
            'complete_missing_order_info', 'review_possible_duplicate_orders', 'review_stale_pending_payments',
            'review_declined_payments', 'fix_payment_amount_mismatch', 'review_cancellation_spike',
        ];
        $post = [
            'feature_top_seller', 'raise_basket_value', 'improve_repeat_purchase',
            'process_preparing_overdue', 'add_missing_shipment_tracking', 'follow_overdue_deliveries',
            'fix_status_shipping_mismatch', 'process_pending_returns', 'process_pending_refunds', 'review_low_ratings',
        ];
        if (in_array($key, $during, true)) {
            return 'during_order';
        }
        if (in_array($key, $post, true)) {
            return 'post_order';
        }

        return 'pre_order';
    }
}
