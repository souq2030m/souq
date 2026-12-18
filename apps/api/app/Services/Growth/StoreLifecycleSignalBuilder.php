<?php

namespace App\Services\Growth;

/**
 * Pre / During / Post-order signals from real lifecycle metrics only.
 */
class StoreLifecycleSignalBuilder
{
    /**
     * @param  array<string, mixed>  $s
     * @return array<int, array<string, mixed>>
     */
    public function build(array $s): array
    {
        $life = is_array($s['lifecycle'] ?? null) ? $s['lifecycle'] : [];
        $commerce = is_array($s['commerce'] ?? null) ? $s['commerce'] : [];
        $last30 = (int) ($commerce['last_30_days_orders'] ?? 0);
        $signals = [];

        $missDesc = (int) ($life['missing_descriptions'] ?? 0);
        if ($missDesc > 0) {
            $signals[] = $this->card('pre_order', 'attention', 'product_recommendations', 'complete_missing_descriptions',
                'Complete missing product descriptions',
                'أوصاف منتجات ناقصة', 'Missing product descriptions',
                "{$missDesc} منتج نشط بلا وصف عربي أو إنجليزي.",
                "{$missDesc} active product(s) have no Arabic or English description.",
                '/admin?tab=products',
                ['missing_descriptions' => $missDesc]);
        }

        $dups = (int) ($life['duplicate_name_groups'] ?? 0);
        if ($dups > 0) {
            $signals[] = $this->card('pre_order', 'attention', 'product_recommendations', 'resolve_duplicate_products',
                'Review duplicate product names',
                'أسماء منتجات مكررة', 'Duplicate product names',
                "{$dups} مجموعة أسماء مكررة في الكتالوج.",
                "{$dups} duplicate name group(s) in this catalog.",
                '/admin?tab=products',
                ['duplicate_name_groups' => $dups]);
        }

        $badPrice = (int) ($life['invalid_prices'] ?? 0);
        if ($badPrice > 0) {
            $signals[] = $this->card('pre_order', 'critical', 'product_recommendations', 'fix_invalid_product_prices',
                'Fix zero or invalid product prices',
                'عاجل: أسعار منتجات غير صالحة', 'Urgent: invalid product prices',
                "{$badPrice} منتج بسعر صفر أو فارغ.",
                "{$badPrice} product(s) with zero or empty price.",
                '/admin?tab=products',
                ['invalid_prices' => $badPrice]);
        }

        $expiredDisc = (int) ($life['expired_discounts'] ?? 0);
        if ($expiredDisc > 0) {
            $signals[] = $this->card('pre_order', 'attention', 'marketing_campaigns', 'clear_expired_product_discounts',
                'Clear expired product discounts',
                'خصومات منتجات منتهية', 'Expired product discounts',
                "{$expiredDisc} منتج ما زال عليه سعر مخفّض بعد انتهاء المدة.",
                "{$expiredDisc} product(s) still discounted after the end date.",
                '/admin?tab=products',
                ['expired_discounts' => $expiredDisc]);
        }

        $below = (int) ($life['below_cost_prices'] ?? 0);
        if ($below > 0) {
            $signals[] = $this->card('pre_order', 'attention', 'sales_analytics', 'review_below_cost_prices',
                'Review prices below recorded cost',
                'سعر أقل من التكلفة المسجّلة', 'Price below recorded cost',
                "{$below} منتج سعره أقل من التكلفة المحفوظة.",
                "{$below} product(s) priced below saved cost.",
                '/admin?tab=products',
                ['below_cost_prices' => $below]);
        }

        $slow = (int) ($life['slow_moving_products'] ?? 0);
        if ($slow > 0 && $last30 > 0) {
            $signals[] = $this->card('pre_order', 'opportunity', 'sales_analytics', 'review_slow_moving_stock',
                'Review slow-moving in-stock products',
                'منتجات راكدة مع مخزون', 'Slow-moving in-stock products',
                "{$slow} منتج بمخزون ولم يُبع خلال 30 يوماً.",
                "{$slow} in-stock product(s) with no sale in 30 days.",
                '/admin?tab=products',
                ['slow_moving_products' => $slow, 'last_30_days_orders' => $last30],
                'monitoring');
        }

        if (!empty($life['views_available']) && (int) ($life['views_without_sales'] ?? 0) > 0) {
            $n = (int) $life['views_without_sales'];
            $signals[] = $this->card('pre_order', 'opportunity', 'product_recommendations', 'review_views_without_sales',
                'Review products viewed but not sold',
                'مشاهدات بلا مبيعات', 'Views without sales',
                "{$n} منتج لديه مشاهدات مسجّلة دون بيع.",
                "{$n} product(s) have recorded views and no sales.",
                '/admin?tab=products',
                ['views_without_sales' => $n],
                'monitoring');
        }

        $expCoup = (int) ($life['expired_active_coupons'] ?? 0);
        if ($expCoup > 0) {
            $signals[] = $this->card('pre_order', 'attention', 'marketing_campaigns', 'deactivate_expired_coupons',
                'Deactivate expired coupons',
                'كوبونات منتهية ما زالت نشطة', 'Expired coupons still active',
                "{$expCoup} كوبون نشط بعد تاريخ الانتهاء.",
                "{$expCoup} active coupon(s) past expiry.",
                '/admin?tab=coupons',
                ['expired_active_coupons' => $expCoup]);
        }

        $dupCoup = (int) ($life['duplicate_coupon_codes'] ?? 0);
        if ($dupCoup > 0) {
            $signals[] = $this->card('pre_order', 'attention', 'marketing_campaigns', 'resolve_duplicate_coupon_codes',
                'Resolve duplicate coupon codes',
                'أكواد كوبون مكررة', 'Duplicate coupon codes',
                "{$dupCoup} كود نشط مكرر.",
                "{$dupCoup} duplicate active coupon code(s).",
                '/admin?tab=coupons',
                ['duplicate_coupon_codes' => $dupCoup]);
        }

        $totMis = (int) ($life['order_total_mismatches'] ?? 0);
        if ($totMis > 0) {
            $signals[] = $this->card('during_order', 'critical', 'sales_analytics', 'fix_order_total_mismatch',
                'Review order total mismatches',
                'عاجل: فرق بين مجموع الطلب والإجمالي', 'Urgent: order total mismatch',
                "{$totMis} طلب مجموعه لا يطابق البنود + الشحن المسجّل.",
                "{$totMis} order(s) whose total does not match items + recorded shipping.",
                '/admin?tab=orders',
                ['order_total_mismatches' => $totMis]);
        }

        $missInfo = (int) ($life['orders_missing_info'] ?? 0);
        if ($missInfo > 0) {
            $signals[] = $this->card('during_order', 'attention', 'sales_analytics', 'complete_missing_order_info',
                'Complete missing order contact details',
                'طلبات بلا اسم أو جوال', 'Orders missing name or phone',
                "{$missInfo} طلب بلا اسم عميل أو رقم جوال.",
                "{$missInfo} order(s) missing customer name or phone.",
                '/admin?tab=orders',
                ['orders_missing_info' => $missInfo]);
        }

        $dupOrd = (int) ($life['possible_duplicate_orders'] ?? 0);
        if ($dupOrd > 0) {
            $signals[] = $this->card('during_order', 'attention', 'sales_analytics', 'review_possible_duplicate_orders',
                'Review possible duplicate orders',
                'طلبات قد تكون مكررة', 'Possible duplicate orders',
                "{$dupOrd} طلب إضافي بنفس الجوال والمبلغ خلال 7 أيام.",
                "{$dupOrd} extra order(s) with the same phone and amount in 7 days.",
                '/admin?tab=orders',
                ['possible_duplicate_orders' => $dupOrd]);
        }

        $pendPay = (int) ($life['stale_pending_payments'] ?? 0);
        if ($pendPay > 0) {
            $signals[] = $this->card('during_order', 'attention', 'checkout_optimization', 'review_stale_pending_payments',
                'Review stale pending payments',
                'مدفوعات معلّقة لأكثر من يوم', 'Pending payments older than a day',
                "{$pendPay} طلب غير الدفع عند الاستلام ما زال معلّقاً.",
                "{$pendPay} non-COD order(s) still unpaid/pending after a day.",
                '/admin?tab=orders',
                ['stale_pending_payments' => $pendPay]);
        }

        $declined = (int) ($life['declined_payments'] ?? 0);
        if ($declined > 0) {
            $signals[] = $this->card('during_order', 'critical', 'checkout_optimization', 'review_declined_payments',
                'Review declined payment orders',
                'عاجل: مدفوعات مرفوضة', 'Urgent: declined payments',
                "{$declined} طلب بحالة دفع فاشلة/مرفوضة.",
                "{$declined} order(s) with failed/declined payment status.",
                '/admin?tab=orders',
                ['declined_payments' => $declined]);
        }

        $payMis = (int) ($life['payment_amount_mismatches'] ?? 0);
        if ($payMis > 0) {
            $signals[] = $this->card('during_order', 'critical', 'checkout_optimization', 'fix_payment_amount_mismatch',
                'Review paid amount vs order total',
                'عاجل: المبلغ المدفوع لا يطابق الإجمالي', 'Urgent: paid amount mismatch',
                "{$payMis} طلب مدفوع والمبلغ المحصّل يختلف عن الإجمالي.",
                "{$payMis} paid order(s) where amount paid differs from total.",
                '/admin?tab=orders',
                ['payment_amount_mismatches' => $payMis]);
        }

        $cancelRate = (float) ($life['cancel_rate_pct_30d'] ?? 0);
        $cancelled = (int) ($life['cancelled_orders_30d'] ?? 0);
        if ($cancelled >= 3 && $cancelRate >= 15) {
            $signals[] = $this->card('during_order', 'attention', 'sales_analytics', 'review_cancellation_spike',
                'Review elevated cancellations',
                'ارتفاع الإلغاء خلال 30 يوماً', 'Elevated cancellations in 30 days',
                "{$cancelled} إلغاء ({$cancelRate}% من طلبات 30 يوماً).",
                "{$cancelled} cancellation(s) ({$cancelRate}% of 30-day orders).",
                '/admin?tab=orders',
                ['cancelled_orders_30d' => $cancelled, 'cancel_rate_pct_30d' => $cancelRate],
                'monitoring');
        }

        $prep = (int) ($life['preparing_overdue'] ?? 0);
        if ($prep > 0) {
            $signals[] = $this->card('post_order', 'attention', 'sales_analytics', 'process_preparing_overdue',
                'Process overdue preparation orders',
                'طلبات تجهيز متأخرة', 'Overdue preparation orders',
                "{$prep} طلب قيد المعالجة/التجهيز لأكثر من يومين.",
                "{$prep} order(s) still preparing/processing after 2 days.",
                '/admin?tab=orders',
                ['preparing_overdue' => $prep]);
        }

        $noTrack = (int) ($life['shipped_missing_tracking'] ?? 0);
        if ($noTrack > 0) {
            $signals[] = $this->card('post_order', 'attention', 'checkout_optimization', 'add_missing_shipment_tracking',
                'Add missing shipment tracking',
                'شحنات بلا رقم تتبع', 'Shipments missing tracking',
                "{$noTrack} طلب مشحون بلا رقم تتبع أو بوليصة.",
                "{$noTrack} shipped order(s) without tracking/AWB.",
                '/admin?tab=orders',
                ['shipped_missing_tracking' => $noTrack]);
        }

        $lateDel = (int) ($life['shipped_undelivered_overdue'] ?? 0);
        if ($lateDel > 0) {
            $signals[] = $this->card('post_order', 'critical', 'checkout_optimization', 'follow_overdue_deliveries',
                'Follow overdue deliveries',
                'عاجل: تسليم متأخر عن الموعد', 'Urgent: delivery past expected date',
                "{$lateDel} شحنة لم تُسلَّم بعد الموعد المتوقع.",
                "{$lateDel} shipment(s) not delivered by the expected date.",
                '/admin?tab=orders',
                ['shipped_undelivered_overdue' => $lateDel]);
        }

        $shipMis = (int) ($life['status_shipping_mismatches'] ?? 0);
        if ($shipMis > 0) {
            $signals[] = $this->card('post_order', 'attention', 'sales_analytics', 'fix_status_shipping_mismatch',
                'Fix order vs shipping status mismatch',
                'تعارض حالة الطلب والشحن', 'Order vs shipping status mismatch',
                "{$shipMis} طلب حالته لا تطابق حالة الشحن.",
                "{$shipMis} order(s) whose status and shipping status disagree.",
                '/admin?tab=orders',
                ['status_shipping_mismatches' => $shipMis]);
        }

        $pendRet = (int) ($life['pending_returns'] ?? 0);
        if ($pendRet > 0) {
            $signals[] = $this->card('post_order', 'attention', 'customer_retention', 'process_pending_returns',
                'Process pending returns',
                'مرتجعات بانتظار المعالجة', 'Pending returns',
                "{$pendRet} طلب إرجاع ما زال مفتوحاً.",
                "{$pendRet} return request(s) still open.",
                '/admin?tab=orders',
                ['pending_returns' => $pendRet]);
        }

        $pendRef = (int) ($life['pending_refunds'] ?? 0);
        if ($pendRef > 0) {
            $signals[] = $this->card('post_order', 'attention', 'sales_analytics', 'process_pending_refunds',
                'Process pending refunds',
                'مبالغ مستردة معلّقة', 'Pending refunds',
                "{$pendRef} طلب بحالة استرداد معلّقة.",
                "{$pendRef} order(s) with pending refund status.",
                '/admin?tab=orders',
                ['pending_refunds' => $pendRef]);
        }

        $missName = (int) ($life['missing_product_names'] ?? 0);
        if ($missName > 0) {
            $signals[] = $this->card('pre_order', 'attention', 'product_recommendations', 'complete_missing_product_names',
                'Add missing product names',
                'أسماء منتجات ناقصة', 'Missing product names',
                "{$missName} منتج نشط بلا اسم واضح.",
                "{$missName} active product(s) are missing a clear name.",
                '/admin?tab=products',
                ['missing_product_names' => $missName]);
        }

        $negStock = (int) ($life['negative_stock'] ?? 0);
        if ($negStock > 0) {
            $signals[] = $this->card('pre_order', 'critical', 'sales_analytics', 'fix_negative_stock',
                'Fix negative stock quantities',
                'عاجل: مخزون بالسالب', 'Urgent: negative stock',
                "{$negStock} منتج بمخزون أقل من صفر.",
                "{$negStock} product(s) have stock below zero.",
                '/admin?tab=products',
                ['negative_stock' => $negStock]);
        }

        $abandoned = (int) ($life['abandoned_carts'] ?? 0);
        if ($abandoned > 0) {
            $signals[] = $this->card('pre_order', 'opportunity', 'checkout_optimization', 'review_abandoned_carts',
                'Review abandoned carts',
                'سلال متروكة تحتاج متابعة', 'Abandoned carts to review',
                "{$abandoned} سلة محفوظة لم تكتمل كطلب.",
                "{$abandoned} saved cart(s) did not become an order.",
                '/admin?tab=abandoned-carts',
                ['abandoned_carts' => $abandoned],
                'monitoring');
        }

        $failedDel = (int) ($life['failed_deliveries'] ?? 0);
        if ($failedDel > 0) {
            $signals[] = $this->card('post_order', 'critical', 'checkout_optimization', 'review_failed_deliveries',
                'Review failed deliveries',
                'عاجل: توصيل لم يكتمل', 'Urgent: delivery not completed',
                "{$failedDel} طلب بحالة توصيل فاشلة.",
                "{$failedDel} order(s) marked as failed delivery.",
                '/admin?tab=orders',
                ['failed_deliveries' => $failedDel]);
        }

        $highRet = (int) ($life['high_return_products'] ?? 0);
        if ($highRet > 0) {
            $signals[] = $this->card('post_order', 'attention', 'customer_retention', 'review_high_return_products',
                'Review products with repeat returns',
                'منتجات عليها إرجاع متكرر', 'Products with repeat returns',
                "{$highRet} منتج عليه طلب إرجاع مرتين أو أكثر.",
                "{$highRet} product(s) have 2 or more return requests.",
                '/admin?tab=orders',
                ['high_return_products' => $highRet],
                'monitoring');
        }

        $tickets = (int) ($life['open_support_tickets'] ?? 0);
        if ($tickets > 0) {
            $signals[] = $this->card('post_order', 'attention', 'customer_retention', 'review_open_support_tickets',
                'Review open customer messages',
                'رسائل عملاء مفتوحة', 'Open customer messages',
                "{$tickets} تذكرة دعم ما زالت مفتوحة لهذا المتجر.",
                "{$tickets} support ticket(s) still open for this store.",
                '/admin?tab=orders',
                ['open_support_tickets' => $tickets]);
        }

        $drop = (float) ($life['orders_drop_pct'] ?? 0);
        $prev30 = (int) ($life['orders_prev_30d'] ?? 0);
        if ($prev30 >= 5 && $drop >= 25) {
            $signals[] = $this->card('post_order', 'attention', 'sales_analytics', 'review_orders_drop',
                'Review lower orders vs last period',
                'الطلبات أقل من الفترة السابقة', 'Orders lower than previous period',
                "طلبات آخر 30 يوماً أقل بنسبة {$drop}% عن الـ 30 يوماً السابقة.",
                "Last 30 days orders are {$drop}% lower than the previous 30 days.",
                '/admin?tab=orders',
                ['orders_drop_pct' => $drop, 'orders_prev_30d' => $prev30],
                'monitoring');
        }

        if (!empty($life['net_profit_available']) && isset($life['net_profit_sar']) && (float) $life['net_profit_sar'] < 0) {
            $profit = (float) $life['net_profit_sar'];
            $signals[] = $this->card('post_order', 'attention', 'sales_analytics', 'review_negative_recorded_profit',
                'Review recorded cost vs paid sales',
                'التكلفة المسجّلة أعلى من المبيعات المدفوعة', 'Recorded cost is above paid sales',
                "صافي الربح المسجّل {$profit} ر.س من التكلفة المحفوظة.",
                "Recorded net from saved cost is {$profit} SAR.",
                '/admin?tab=products',
                ['net_profit_sar' => $profit],
                'monitoring');
        }

        $lowRev = (int) ($life['low_rating_reviews'] ?? 0);
        if (!empty($life['reviews_available']) && $lowRev > 0) {
            $avg = $life['avg_rating'];
            $signals[] = $this->card('post_order', 'attention', 'customer_retention', 'review_low_ratings',
                'Review low product ratings',
                'تقييمات منخفضة مسجّلة', 'Recorded low ratings',
                "{$lowRev} تقييم ≤ 2" . ($avg !== null ? " · المتوسط {$avg}" : ''),
                "{$lowRev} review(s) rated 2 or below" . ($avg !== null ? " · average {$avg}" : ''),
                '/admin?tab=products',
                ['low_rating_reviews' => $lowRev, 'avg_rating' => $avg],
                'monitoring');
        }

        return $signals;
    }

    /**
     * @param  array<string, mixed>  $support
     * @return array<string, mixed>
     */
    private function card(
        string $stage,
        string $severity,
        string $category,
        string $actionKey,
        string $feature,
        string $titleAr,
        string $titleEn,
        string $bodyAr,
        string $bodyEn,
        string $url,
        array $support,
        string $verification = 'instant'
    ): array {
        $tab = 'orders';
        if (str_contains($url, 'tab=products')) {
            $tab = 'products';
        } elseif (str_contains($url, 'tab=coupons')) {
            $tab = 'coupons';
        }
        $openAr = $tab === 'products' ? 'فتح المنتجات' : ($tab === 'coupons' ? 'فتح الكوبونات' : 'فتح الطلبات');
        $openEn = $tab === 'products' ? 'Open Products' : ($tab === 'coupons' ? 'Open Coupons' : 'Open Orders');

        $allowed = [
            ['id' => 'ai_review_plan', 'tier' => 'ai', 'label_ar' => 'خطة مراجعة متعددة الخطوات + موافقة', 'label_en' => 'Multi-step review plan + approval'],
            ['id' => 'open_' . $tab, 'tier' => 'platform', 'label_ar' => $openAr . ' للمراجعة اليدوية', 'label_en' => $openEn . ' for manual review'],
            ['id' => 'custom', 'tier' => 'diy', 'label_ar' => 'خطة من عندي', 'label_en' => 'My own plan'],
        ];
        // Pack advisor meta so presentRecommendation keeps UNIQUE Arabic titles/bodies
        $support['advisor'] = [
            'severity' => $severity,
            'verification_type' => $verification,
            'stage' => $stage,
            'title_ar' => $titleAr,
            'title_en' => $titleEn,
            'body_ar' => $bodyAr,
            'body_en' => $bodyEn,
            'allowed_actions' => $allowed,
            'expected_benefit_en' => 'Clearer operations from real data (no sales % guarantee)',
            'expected_benefit_ar' => 'عمليات أوضح من البيانات الحقيقية (بدون ضمان نسبة مبيعات)',
            'implementation_steps_en' => [$openEn, 'Fix the detected rows', 'Run platform verify'],
            'implementation_steps_ar' => [
                $openAr,
                'صحّح الصفوف المكتشفة',
                'شغّل التحقق من المنصة',
            ],
        ];

        return [
            'category' => $category,
            'feature_name' => $feature,
            'problem_identified' => $bodyEn,
            'reason' => 'Detected from this store_id live records only.',
            'supporting_store_data' => $support,
            'expected_benefit' => 'Clearer operations from real data (no sales % guarantee)',
            'implementation_steps' => [$openEn, 'Fix the detected rows', 'Run platform verify'],
            'required_credits' => 0,
            'action_key' => $actionKey,
            'manual_config_url' => $url,
            'severity' => $severity,
            'verification_type' => $verification,
            'stage' => $stage,
            'title_ar' => $titleAr,
            'title_en' => $titleEn,
            'body_ar' => $bodyAr,
            'body_en' => $bodyEn,
            'allowed_actions' => $allowed,
        ];
    }
}
