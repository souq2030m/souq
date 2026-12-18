<?php

/**
 * Hostinger dual path — Pre / During / Post-order metrics + signals.
 * store_id only · missing table/column = 0 · never invent.
 */

declare(strict_types=1);

function souq_growth_table_exists(PDO $pdo, string $table): bool
{
    try {
        $st = $pdo->query('SHOW TABLES LIKE ' . $pdo->quote($table));

        return $st && (bool) $st->fetchColumn();
    } catch (Throwable $e) {
        return false;
    }
}

function souq_growth_column_exists(PDO $pdo, string $table, string $column): bool
{
    try {
        $st = $pdo->query('SHOW COLUMNS FROM `' . str_replace('`', '', $table) . '` LIKE ' . $pdo->quote($column));

        return $st && (bool) $st->fetch(PDO::FETCH_ASSOC);
    } catch (Throwable $e) {
        return false;
    }
}

function souq_growth_safe_count(PDO $pdo, string $sql, array $params = []): int
{
    try {
        return function_exists('souq_growth_count') ? souq_growth_count($pdo, $sql, $params) : 0;
    } catch (Throwable $e) {
        return 0;
    }
}

function souq_growth_collect_lifecycle(PDO $pdo, string $storeId): array
{
    $out = [
        'missing_descriptions' => 0,
        'duplicate_name_groups' => 0,
        'invalid_prices' => 0,
        'expired_discounts' => 0,
        'below_cost_prices' => 0,
        'slow_moving_products' => 0,
        'views_without_sales' => 0,
        'views_available' => false,
        'expired_active_coupons' => 0,
        'duplicate_coupon_codes' => 0,
        'order_total_mismatches' => 0,
        'orders_missing_info' => 0,
        'possible_duplicate_orders' => 0,
        'stale_pending_payments' => 0,
        'declined_payments' => 0,
        'payment_amount_mismatches' => 0,
        'cancel_rate_pct_30d' => 0.0,
        'cancelled_orders_30d' => 0,
        'orders_30d' => 0,
        'preparing_overdue' => 0,
        'shipped_missing_tracking' => 0,
        'shipped_undelivered_overdue' => 0,
        'status_shipping_mismatches' => 0,
        'pending_returns' => 0,
        'returns_30d' => 0,
        'pending_refunds' => 0,
        'low_rating_reviews' => 0,
        'reviews_available' => false,
        'avg_rating' => null,
        'missing_product_names' => 0,
        'negative_stock' => 0,
        'abandoned_carts' => 0,
        'open_support_tickets' => 0,
        'cancel_reasons_recorded' => 0,
        'return_reasons_recorded' => 0,
        'failed_deliveries' => 0,
        'high_return_products' => 0,
        'orders_prev_30d' => 0,
        'orders_drop_pct' => 0.0,
        'net_profit_available' => false,
        'net_profit_sar' => null,
    ];

    try {
        if (souq_growth_table_exists($pdo, 'products')) {
            $out['missing_descriptions'] = souq_growth_safe_count(
                $pdo,
                "SELECT COUNT(*) FROM products WHERE store_id = ? AND (is_active = 1 OR status = 'active')
                 AND (description IS NULL OR description = '') AND (description_ar IS NULL OR description_ar = '')",
                [$storeId]
            );
            $out['missing_product_names'] = souq_growth_safe_count(
                $pdo,
                "SELECT COUNT(*) FROM products WHERE store_id = ? AND (is_active = 1 OR status = 'active') AND (name IS NULL OR name = '')",
                [$storeId]
            );
            $out['negative_stock'] = souq_growth_safe_count(
                $pdo,
                'SELECT COUNT(*) FROM products WHERE store_id = ? AND stock < 0',
                [$storeId]
            );
            try {
                $st = $pdo->prepare(
                    "SELECT COUNT(*) FROM (
                        SELECT LOWER(TRIM(name)) n FROM products
                        WHERE store_id = ? AND name IS NOT NULL AND name != ''
                        GROUP BY LOWER(TRIM(name)) HAVING COUNT(*) > 1
                     ) t"
                );
                $st->execute([$storeId]);
                $out['duplicate_name_groups'] = (int) $st->fetchColumn();
            } catch (Throwable $e) {
                $out['duplicate_name_groups'] = 0;
            }
            $out['invalid_prices'] = souq_growth_safe_count(
                $pdo,
                "SELECT COUNT(*) FROM products WHERE store_id = ? AND (is_active = 1 OR status = 'active') AND (price IS NULL OR price <= 0)",
                [$storeId]
            );
            if (souq_growth_column_exists($pdo, 'products', 'discount_end_at') && souq_growth_column_exists($pdo, 'products', 'original_price')) {
                $out['expired_discounts'] = souq_growth_safe_count(
                    $pdo,
                    'SELECT COUNT(*) FROM products WHERE store_id = ? AND discount_end_at IS NOT NULL AND discount_end_at < NOW() AND original_price > price',
                    [$storeId]
                );
            }
            if (souq_growth_column_exists($pdo, 'products', 'cost_price')) {
                $out['below_cost_prices'] = souq_growth_safe_count(
                    $pdo,
                    'SELECT COUNT(*) FROM products WHERE store_id = ? AND cost_price > 0 AND price < cost_price',
                    [$storeId]
                );
            }
            $viewsCol = souq_growth_column_exists($pdo, 'products', 'views_count')
                ? 'views_count'
                : (souq_growth_column_exists($pdo, 'products', 'view_count') ? 'view_count' : null);
            if ($viewsCol) {
                $out['views_available'] = true;
                $out['views_without_sales'] = souq_growth_safe_count(
                    $pdo,
                    "SELECT COUNT(*) FROM products p WHERE p.store_id = ? AND p.`{$viewsCol}` >= 10
                     AND NOT EXISTS (
                        SELECT 1 FROM order_items oi INNER JOIN orders o ON o.id = oi.order_id
                        WHERE o.store_id = p.store_id AND oi.product_id = p.id
                          AND (o.payment_status = 'paid' OR o.status IN ('completed','processing','delivered'))
                     )",
                    [$storeId]
                );
            }
            if (souq_growth_table_exists($pdo, 'orders') && souq_growth_table_exists($pdo, 'order_items')) {
                $out['slow_moving_products'] = souq_growth_safe_count(
                    $pdo,
                    "SELECT COUNT(*) FROM products p WHERE p.store_id = ? AND p.stock > 0 AND (p.is_active = 1 OR p.status = 'active')
                     AND NOT EXISTS (
                        SELECT 1 FROM order_items oi INNER JOIN orders o ON o.id = oi.order_id
                        WHERE o.store_id = p.store_id AND oi.product_id = p.id
                          AND o.created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
                     )",
                    [$storeId]
                );
            }
        }

        if (souq_growth_table_exists($pdo, 'coupons')) {
            $out['expired_active_coupons'] = souq_growth_safe_count(
                $pdo,
                'SELECT COUNT(*) FROM coupons WHERE store_id = ? AND is_active = 1 AND expires_at IS NOT NULL AND expires_at < NOW()',
                [$storeId]
            );
            try {
                $st = $pdo->prepare(
                    "SELECT COUNT(*) FROM (
                        SELECT LOWER(TRIM(code)) c FROM coupons
                        WHERE store_id = ? AND is_active = 1 AND code IS NOT NULL
                        GROUP BY LOWER(TRIM(code)) HAVING COUNT(*) > 1
                     ) t"
                );
                $st->execute([$storeId]);
                $out['duplicate_coupon_codes'] = (int) $st->fetchColumn();
            } catch (Throwable $e) {
                $out['duplicate_coupon_codes'] = 0;
            }
        }

        if (souq_growth_table_exists($pdo, 'orders')) {
            $out['orders_30d'] = souq_growth_safe_count(
                $pdo,
                'SELECT COUNT(*) FROM orders WHERE store_id = ? AND created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)',
                [$storeId]
            );
            $out['orders_prev_30d'] = souq_growth_safe_count(
                $pdo,
                'SELECT COUNT(*) FROM orders WHERE store_id = ? AND created_at >= DATE_SUB(NOW(), INTERVAL 60 DAY) AND created_at < DATE_SUB(NOW(), INTERVAL 30 DAY)',
                [$storeId]
            );
            if ($out['orders_prev_30d'] >= 5) {
                $out['orders_drop_pct'] = round((($out['orders_prev_30d'] - $out['orders_30d']) / $out['orders_prev_30d']) * 100, 1);
            }
            if (souq_growth_column_exists($pdo, 'orders', 'cancel_reason')) {
                $out['cancel_reasons_recorded'] = souq_growth_safe_count(
                    $pdo,
                    "SELECT COUNT(*) FROM orders WHERE store_id = ? AND status IN ('cancelled','cancellation_requested') AND cancel_reason IS NOT NULL AND cancel_reason != ''",
                    [$storeId]
                );
            }
            if (souq_growth_column_exists($pdo, 'orders', 'shipping_status')) {
                $out['failed_deliveries'] = souq_growth_safe_count(
                    $pdo,
                    "SELECT COUNT(*) FROM orders WHERE store_id = ? AND (
                        status IN ('failed_delivery','delivery_failed','returned_to_sender')
                        OR shipping_status IN ('failed','failed_delivery','undeliverable')
                     )",
                    [$storeId]
                );
            } else {
                $out['failed_deliveries'] = souq_growth_safe_count(
                    $pdo,
                    "SELECT COUNT(*) FROM orders WHERE store_id = ? AND status IN ('failed_delivery','delivery_failed','returned_to_sender')",
                    [$storeId]
                );
            }
            $out['cancelled_orders_30d'] = souq_growth_safe_count(
                $pdo,
                "SELECT COUNT(*) FROM orders WHERE store_id = ? AND created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY) AND status IN ('cancelled','cancellation_requested')",
                [$storeId]
            );
            $out['cancel_rate_pct_30d'] = $out['orders_30d'] > 0
                ? round(($out['cancelled_orders_30d'] / $out['orders_30d']) * 100, 1)
                : 0.0;
            $out['orders_missing_info'] = souq_growth_safe_count(
                $pdo,
                "SELECT COUNT(*) FROM orders WHERE store_id = ? AND status NOT IN ('cancelled','deleted','draft')
                 AND ((customer_name IS NULL OR customer_name = '') OR (customer_phone IS NULL OR customer_phone = ''))",
                [$storeId]
            );
            $out['stale_pending_payments'] = souq_growth_safe_count(
                $pdo,
                "SELECT COUNT(*) FROM orders WHERE store_id = ? AND payment_status IN ('pending','unpaid')
                 AND status NOT IN ('cancelled','deleted','draft')
                 AND (payment_method IS NULL OR payment_method NOT IN ('cod','cash','cash_on_delivery'))
                 AND created_at <= DATE_SUB(NOW(), INTERVAL 1 DAY)",
                [$storeId]
            );
            $out['declined_payments'] = souq_growth_safe_count(
                $pdo,
                "SELECT COUNT(*) FROM orders WHERE store_id = ? AND payment_status IN ('failed','declined','rejected','error')",
                [$storeId]
            );
            if (souq_growth_column_exists($pdo, 'orders', 'amount_paid')) {
                $out['payment_amount_mismatches'] = souq_growth_safe_count(
                    $pdo,
                    "SELECT COUNT(*) FROM orders WHERE store_id = ? AND payment_status = 'paid' AND amount_paid > 0 AND ABS(amount_paid - total_amount) > 0.05",
                    [$storeId]
                );
            }
            $out['preparing_overdue'] = souq_growth_safe_count(
                $pdo,
                "SELECT COUNT(*) FROM orders WHERE store_id = ? AND status IN ('processing','preparing','approved','confirmed') AND created_at <= DATE_SUB(NOW(), INTERVAL 2 DAY)",
                [$storeId]
            );
            if (souq_growth_column_exists($pdo, 'orders', 'tracking_number')) {
                $awb = souq_growth_column_exists($pdo, 'orders', 'awb_number')
                    ? " AND (awb_number IS NULL OR awb_number = '')"
                    : '';
                $out['shipped_missing_tracking'] = souq_growth_safe_count(
                    $pdo,
                    "SELECT COUNT(*) FROM orders WHERE store_id = ? AND status IN ('shipped','out_for_delivery') AND (tracking_number IS NULL OR tracking_number = ''){$awb}",
                    [$storeId]
                );
            }
            if (souq_growth_column_exists($pdo, 'orders', 'estimated_delivery_at')) {
                $out['shipped_undelivered_overdue'] = souq_growth_safe_count(
                    $pdo,
                    "SELECT COUNT(*) FROM orders WHERE store_id = ? AND status IN ('shipped','out_for_delivery') AND estimated_delivery_at IS NOT NULL AND estimated_delivery_at < NOW()",
                    [$storeId]
                );
            } else {
                $out['shipped_undelivered_overdue'] = souq_growth_safe_count(
                    $pdo,
                    "SELECT COUNT(*) FROM orders WHERE store_id = ? AND status IN ('shipped','out_for_delivery') AND updated_at <= DATE_SUB(NOW(), INTERVAL 7 DAY)",
                    [$storeId]
                );
            }
            if (souq_growth_column_exists($pdo, 'orders', 'shipping_status')) {
                $out['status_shipping_mismatches'] = souq_growth_safe_count(
                    $pdo,
                    "SELECT COUNT(*) FROM orders WHERE store_id = ? AND (
                        (status = 'delivered' AND shipping_status IS NOT NULL AND shipping_status != '' AND shipping_status NOT IN ('delivered','completed'))
                        OR (shipping_status IN ('delivered','completed') AND status NOT IN ('delivered','completed'))
                     )",
                    [$storeId]
                );
            }
            if (souq_growth_column_exists($pdo, 'orders', 'refund_status')) {
                $out['pending_refunds'] = souq_growth_safe_count(
                    $pdo,
                    "SELECT COUNT(*) FROM orders WHERE store_id = ? AND refund_status IN ('pending','requested','processing')",
                    [$storeId]
                );
            }
            if (souq_growth_table_exists($pdo, 'order_items') && souq_growth_column_exists($pdo, 'order_items', 'price')) {
                try {
                    $st = $pdo->prepare(
                        "SELECT o.id, o.total_amount, o.shipping_cost, COALESCE(SUM(oi.price * oi.quantity),0) AS items_sum
                         FROM orders o
                         LEFT JOIN order_items oi ON oi.order_id = o.id
                         WHERE o.store_id = ? AND o.status NOT IN ('cancelled','deleted','draft')
                         GROUP BY o.id, o.total_amount, o.shipping_cost"
                    );
                    $st->execute([$storeId]);
                    $mismatch = 0;
                    while ($row = $st->fetch(PDO::FETCH_ASSOC)) {
                        $expected = (float) $row['items_sum'] + (float) ($row['shipping_cost'] ?? 0);
                        if ($expected > 0 && abs((float) $row['total_amount'] - $expected) > 1.0) {
                            $mismatch++;
                        }
                    }
                    $out['order_total_mismatches'] = $mismatch;
                } catch (Throwable $e) {
                    $out['order_total_mismatches'] = 0;
                }
            }
            try {
                $st = $pdo->prepare(
                    "SELECT COALESCE(SUM(c - 1),0) FROM (
                        SELECT COUNT(*) c FROM orders
                        WHERE store_id = ? AND customer_phone IS NOT NULL AND customer_phone != ''
                          AND created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)
                        GROUP BY customer_phone, total_amount HAVING COUNT(*) > 1
                     ) t"
                );
                $st->execute([$storeId]);
                $out['possible_duplicate_orders'] = (int) $st->fetchColumn();
            } catch (Throwable $e) {
                $out['possible_duplicate_orders'] = 0;
            }
        }

        foreach (['abandoned_carts', 'cart_intercepts', 'abandoned_checkouts'] as $cartTable) {
            if (souq_growth_table_exists($pdo, $cartTable) && souq_growth_column_exists($pdo, $cartTable, 'store_id')) {
                if (souq_growth_column_exists($pdo, $cartTable, 'status')) {
                    $out['abandoned_carts'] = souq_growth_safe_count(
                        $pdo,
                        "SELECT COUNT(*) FROM `{$cartTable}` WHERE store_id = ? AND status IN ('abandoned','open','pending','saved')",
                        [$storeId]
                    );
                } else {
                    $out['abandoned_carts'] = souq_growth_safe_count(
                        $pdo,
                        "SELECT COUNT(*) FROM `{$cartTable}` WHERE store_id = ?",
                        [$storeId]
                    );
                }
                break;
            }
        }

        if (souq_growth_table_exists($pdo, 'support_tickets') && souq_growth_column_exists($pdo, 'support_tickets', 'store_id')) {
            $out['open_support_tickets'] = souq_growth_safe_count(
                $pdo,
                "SELECT COUNT(*) FROM support_tickets WHERE store_id = ? AND status IN ('open','in_progress','pending')",
                [$storeId]
            );
        }

        if (souq_growth_table_exists($pdo, 'order_returns')) {
            if (souq_growth_column_exists($pdo, 'order_returns', 'reason')) {
                $out['return_reasons_recorded'] = souq_growth_safe_count(
                    $pdo,
                    "SELECT COUNT(*) FROM order_returns WHERE store_id = ? AND reason IS NOT NULL AND reason != ''",
                    [$storeId]
                );
            }
            if (souq_growth_column_exists($pdo, 'order_returns', 'product_id')) {
                try {
                    $stHigh = $pdo->prepare(
                        'SELECT COUNT(*) FROM (
                            SELECT product_id FROM order_returns
                            WHERE store_id = ? AND product_id IS NOT NULL
                            GROUP BY product_id HAVING COUNT(*) >= 2
                         ) t'
                    );
                    $stHigh->execute([$storeId]);
                    $out['high_return_products'] = (int) $stHigh->fetchColumn();
                } catch (Throwable $e) {
                    $out['high_return_products'] = 0;
                }
            }
            $out['pending_returns'] = souq_growth_safe_count(
                $pdo,
                "SELECT COUNT(*) FROM order_returns WHERE store_id = ? AND status IN ('pending','requested','approved','in_progress','return_in_progress')",
                [$storeId]
            );
            $out['returns_30d'] = souq_growth_safe_count(
                $pdo,
                'SELECT COUNT(*) FROM order_returns WHERE store_id = ? AND created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)',
                [$storeId]
            );
        }

        if (souq_growth_table_exists($pdo, 'order_items') && souq_growth_column_exists($pdo, 'products', 'cost_price')) {
            try {
                $stProfit = $pdo->prepare(
                    "SELECT SUM((oi.price - p.cost_price) * oi.quantity) AS profit
                     FROM order_items oi
                     INNER JOIN orders o ON o.id = oi.order_id
                     INNER JOIN products p ON p.id = oi.product_id
                     WHERE o.store_id = ? AND o.payment_status = 'paid' AND p.cost_price > 0"
                );
                $stProfit->execute([$storeId]);
                $profit = $stProfit->fetchColumn();
                if ($profit !== false && $profit !== null) {
                    $out['net_profit_available'] = true;
                    $out['net_profit_sar'] = round((float) $profit, 2);
                }
            } catch (Throwable $e) {
                $out['net_profit_available'] = false;
            }
        }

        $reviewTable = souq_growth_table_exists($pdo, 'reviews')
            ? 'reviews'
            : (souq_growth_table_exists($pdo, 'product_reviews') ? 'product_reviews' : null);
        if ($reviewTable && souq_growth_column_exists($pdo, $reviewTable, 'rating') && souq_growth_column_exists($pdo, $reviewTable, 'store_id')) {
            $out['reviews_available'] = true;
            $cnt = souq_growth_safe_count($pdo, "SELECT COUNT(*) FROM `{$reviewTable}` WHERE store_id = ?", [$storeId]);
            if ($cnt > 0) {
                try {
                    $st = $pdo->prepare("SELECT AVG(rating) FROM `{$reviewTable}` WHERE store_id = ?");
                    $st->execute([$storeId]);
                    $avg = $st->fetchColumn();
                    $out['avg_rating'] = $avg !== null ? round((float) $avg, 2) : null;
                } catch (Throwable $e) {
                    $out['avg_rating'] = null;
                }
                $out['low_rating_reviews'] = souq_growth_safe_count(
                    $pdo,
                    "SELECT COUNT(*) FROM `{$reviewTable}` WHERE store_id = ? AND rating <= 2",
                    [$storeId]
                );
            }
        }
    } catch (Throwable $e) {
        /* keep zeros */
    }

    return $out;
}

function souq_growth_lifecycle_card(array $data): array
{
    if (!function_exists('souq_growth_signal_pack')) {
        require_once __DIR__ . '/store_growth_advisor_signals.php';
    }

    return souq_growth_signal_pack($data);
}

function souq_growth_lifecycle_signals_build(array $s): array
{
    $life = is_array($s['lifecycle'] ?? null) ? $s['lifecycle'] : [];
    $commerce = is_array($s['commerce'] ?? null) ? $s['commerce'] : [];
    $last30 = (int) ($commerce['last_30_days_orders'] ?? 0);
    $signals = [];

    $base = static function (string $stage, string $severity, string $category, string $key, string $feature, string $titleAr, string $titleEn, string $bodyAr, string $bodyEn, string $url, array $support, string $v = 'instant'): array {
        $tab = str_contains($url, 'tab=products') ? 'products' : (str_contains($url, 'tab=coupons') ? 'coupons' : 'orders');
        $openAr = $tab === 'products' ? 'فتح المنتجات' : ($tab === 'coupons' ? 'فتح الكوبونات' : 'فتح الطلبات');
        $openEn = $tab === 'products' ? 'Open Products' : ($tab === 'coupons' ? 'Open Coupons' : 'Open Orders');

        return souq_growth_lifecycle_card([
            'category' => $category,
            'action_key' => $key,
            'severity' => $severity,
            'verification_type' => $v,
            'stage' => $stage,
            'feature_name' => $feature,
            'title_ar' => $titleAr,
            'title_en' => $titleEn,
            'body_ar' => $bodyAr,
            'body_en' => $bodyEn,
            'problem_identified' => $bodyEn,
            'reason' => 'Detected from this store_id live records only.',
            'supporting_store_data' => $support,
            'expected_benefit' => 'Clearer operations from real data (no sales % guarantee)',
            'implementation_steps' => [$openEn, 'Fix the detected rows', 'Run platform verify'],
            'manual_config_url' => $url,
            'allowed_actions' => [
                ['id' => 'ai_review_plan', 'tier' => 'ai', 'label_ar' => 'خطة مراجعة متعددة الخطوات + موافقة', 'label_en' => 'Multi-step review plan + approval'],
                ['id' => 'open_' . $tab, 'tier' => 'platform', 'label_ar' => $openAr . ' للمراجعة اليدوية', 'label_en' => $openEn . ' for manual review'],
                ['id' => 'custom', 'tier' => 'diy', 'label_ar' => 'خطة من عندي', 'label_en' => 'My own plan'],
            ],
        ]);
    };

    $n = (int) ($life['missing_product_names'] ?? 0);
    if ($n > 0) {
        $signals[] = $base('pre_order', 'attention', 'product_recommendations', 'complete_missing_product_names', 'Add missing product names', 'أسماء منتجات ناقصة', 'Missing product names', "{$n} منتج نشط بلا اسم واضح.", "{$n} active product(s) are missing a clear name.", '/admin?tab=products', ['missing_product_names' => $n]);
    }
    $n = (int) ($life['negative_stock'] ?? 0);
    if ($n > 0) {
        $signals[] = $base('pre_order', 'critical', 'sales_analytics', 'fix_negative_stock', 'Fix negative stock quantities', 'عاجل: مخزون بالسالب', 'Urgent: negative stock', "{$n} منتج بمخزون أقل من صفر.", "{$n} product(s) have stock below zero.", '/admin?tab=products', ['negative_stock' => $n]);
    }
    $n = (int) ($life['abandoned_carts'] ?? 0);
    if ($n > 0) {
        $signals[] = $base('pre_order', 'opportunity', 'checkout_optimization', 'review_abandoned_carts', 'Review abandoned carts', 'سلال متروكة تحتاج متابعة', 'Abandoned carts to review', "{$n} سلة محفوظة لم تكتمل كطلب.", "{$n} saved cart(s) did not become an order.", '/admin?tab=abandoned-carts', ['abandoned_carts' => $n], 'monitoring');
    }

    $n = (int) ($life['missing_descriptions'] ?? 0);
    if ($n > 0) {
        $signals[] = $base('pre_order', 'attention', 'product_recommendations', 'complete_missing_descriptions', 'Complete missing product descriptions', 'أوصاف منتجات ناقصة', 'Missing product descriptions', "{$n} منتج نشط بلا وصف.", "{$n} active product(s) have no description.", '/admin?tab=products', ['missing_descriptions' => $n]);
    }
    $n = (int) ($life['duplicate_name_groups'] ?? 0);
    if ($n > 0) {
        $signals[] = $base('pre_order', 'attention', 'product_recommendations', 'resolve_duplicate_products', 'Review duplicate product names', 'أسماء منتجات مكررة', 'Duplicate product names', "{$n} مجموعة أسماء مكررة.", "{$n} duplicate name group(s).", '/admin?tab=products', ['duplicate_name_groups' => $n]);
    }
    $n = (int) ($life['invalid_prices'] ?? 0);
    if ($n > 0) {
        $signals[] = $base('pre_order', 'critical', 'product_recommendations', 'fix_invalid_product_prices', 'Fix invalid product prices', 'عاجل: أسعار غير صالحة', 'Urgent: invalid prices', "{$n} منتج بسعر صفر أو فارغ.", "{$n} product(s) with zero/empty price.", '/admin?tab=products', ['invalid_prices' => $n]);
    }
    $n = (int) ($life['expired_discounts'] ?? 0);
    if ($n > 0) {
        $signals[] = $base('pre_order', 'attention', 'marketing_campaigns', 'clear_expired_product_discounts', 'Clear expired discounts', 'خصومات منتهية', 'Expired discounts', "{$n} منتج بخصم منتهٍ.", "{$n} product(s) still discounted after end date.", '/admin?tab=products', ['expired_discounts' => $n]);
    }
    $n = (int) ($life['below_cost_prices'] ?? 0);
    if ($n > 0) {
        $signals[] = $base('pre_order', 'attention', 'sales_analytics', 'review_below_cost_prices', 'Review below-cost prices', 'سعر أقل من التكلفة', 'Price below cost', "{$n} منتج سعره أقل من التكلفة.", "{$n} product(s) priced below cost.", '/admin?tab=products', ['below_cost_prices' => $n]);
    }
    $n = (int) ($life['slow_moving_products'] ?? 0);
    if ($n > 0 && $last30 > 0) {
        $signals[] = $base('pre_order', 'opportunity', 'sales_analytics', 'review_slow_moving_stock', 'Review slow-moving stock', 'منتجات راكدة', 'Slow-moving stock', "{$n} منتج بمخزون بلا بيع 30 يوماً.", "{$n} in-stock product(s) unsold in 30 days.", '/admin?tab=products', ['slow_moving_products' => $n], 'monitoring');
    }
    if (!empty($life['views_available'])) {
        $n = (int) ($life['views_without_sales'] ?? 0);
        if ($n > 0) {
            $signals[] = $base('pre_order', 'opportunity', 'product_recommendations', 'review_views_without_sales', 'Review views without sales', 'مشاهدات بلا مبيعات', 'Views without sales', "{$n} منتج بمشاهدات دون بيع.", "{$n} product(s) with views and no sales.", '/admin?tab=products', ['views_without_sales' => $n], 'monitoring');
        }
    }
    $n = (int) ($life['expired_active_coupons'] ?? 0);
    if ($n > 0) {
        $signals[] = $base('pre_order', 'attention', 'marketing_campaigns', 'deactivate_expired_coupons', 'Deactivate expired coupons', 'كوبونات منتهية نشطة', 'Expired active coupons', "{$n} كوبون بعد الانتهاء.", "{$n} coupon(s) past expiry.", '/admin?tab=coupons', ['expired_active_coupons' => $n]);
    }
    $n = (int) ($life['duplicate_coupon_codes'] ?? 0);
    if ($n > 0) {
        $signals[] = $base('pre_order', 'attention', 'marketing_campaigns', 'resolve_duplicate_coupon_codes', 'Resolve duplicate coupons', 'أكواد كوبون مكررة', 'Duplicate coupon codes', "{$n} كود مكرر.", "{$n} duplicate coupon code(s).", '/admin?tab=coupons', ['duplicate_coupon_codes' => $n]);
    }
    $n = (int) ($life['order_total_mismatches'] ?? 0);
    if ($n > 0) {
        $signals[] = $base('during_order', 'critical', 'sales_analytics', 'fix_order_total_mismatch', 'Review order total mismatches', 'عاجل: فرق إجمالي الطلب', 'Urgent: order total mismatch', "{$n} طلب مجموعه لا يطابق البنود + الشحن.", "{$n} order total mismatch(es).", '/admin?tab=orders', ['order_total_mismatches' => $n]);
    }
    $n = (int) ($life['orders_missing_info'] ?? 0);
    if ($n > 0) {
        $signals[] = $base('during_order', 'attention', 'sales_analytics', 'complete_missing_order_info', 'Complete missing order info', 'طلبات ناقصة البيانات', 'Orders missing info', "{$n} طلب بلا اسم أو جوال.", "{$n} order(s) missing name or phone.", '/admin?tab=orders', ['orders_missing_info' => $n]);
    }
    $n = (int) ($life['possible_duplicate_orders'] ?? 0);
    if ($n > 0) {
        $signals[] = $base('during_order', 'attention', 'sales_analytics', 'review_possible_duplicate_orders', 'Review duplicate orders', 'طلبات قد تكون مكررة', 'Possible duplicate orders', "{$n} طلب إضافي بنفس الجوال والمبلغ.", "{$n} extra duplicate-looking order(s).", '/admin?tab=orders', ['possible_duplicate_orders' => $n]);
    }
    $n = (int) ($life['stale_pending_payments'] ?? 0);
    if ($n > 0) {
        $signals[] = $base('during_order', 'attention', 'checkout_optimization', 'review_stale_pending_payments', 'Review stale pending payments', 'مدفوعات معلّقة', 'Stale pending payments', "{$n} طلب غير الدفع عند الاستلام معلّق.", "{$n} non-COD pending payment(s).", '/admin?tab=orders', ['stale_pending_payments' => $n]);
    }
    $n = (int) ($life['declined_payments'] ?? 0);
    if ($n > 0) {
        $signals[] = $base('during_order', 'critical', 'checkout_optimization', 'review_declined_payments', 'Review declined payments', 'عاجل: دفع مرفوض', 'Urgent: declined payments', "{$n} طلب دفعه فاشل.", "{$n} declined payment order(s).", '/admin?tab=orders', ['declined_payments' => $n]);
    }
    $n = (int) ($life['payment_amount_mismatches'] ?? 0);
    if ($n > 0) {
        $signals[] = $base('during_order', 'critical', 'checkout_optimization', 'fix_payment_amount_mismatch', 'Fix payment amount mismatch', 'عاجل: مبلغ مدفوع غير مطابق', 'Urgent: paid amount mismatch', "{$n} طلب المبلغ المدفوع يختلف عن الإجمالي.", "{$n} paid-amount mismatch(es).", '/admin?tab=orders', ['payment_amount_mismatches' => $n]);
    }
    $cancelled = (int) ($life['cancelled_orders_30d'] ?? 0);
    $cancelRate = (float) ($life['cancel_rate_pct_30d'] ?? 0);
    if ($cancelled >= 3 && $cancelRate >= 15) {
        $signals[] = $base('during_order', 'attention', 'sales_analytics', 'review_cancellation_spike', 'Review cancellations', 'ارتفاع الإلغاء', 'Elevated cancellations', "{$cancelled} إلغاء ({$cancelRate}%).", "{$cancelled} cancellation(s) ({$cancelRate}%).", '/admin?tab=orders', ['cancelled_orders_30d' => $cancelled, 'cancel_rate_pct_30d' => $cancelRate], 'monitoring');
    }
    $n = (int) ($life['preparing_overdue'] ?? 0);
    if ($n > 0) {
        $signals[] = $base('post_order', 'attention', 'sales_analytics', 'process_preparing_overdue', 'Process overdue preparation', 'تجهيز متأخر', 'Overdue preparation', "{$n} طلب تجهيز لأكثر من يومين.", "{$n} preparing order(s) older than 2 days.", '/admin?tab=orders', ['preparing_overdue' => $n]);
    }
    $n = (int) ($life['shipped_missing_tracking'] ?? 0);
    if ($n > 0) {
        $signals[] = $base('post_order', 'attention', 'checkout_optimization', 'add_missing_shipment_tracking', 'Add missing tracking', 'شحن بلا تتبع', 'Missing tracking', "{$n} شحنة بلا رقم تتبع.", "{$n} shipment(s) missing tracking.", '/admin?tab=orders', ['shipped_missing_tracking' => $n]);
    }
    $n = (int) ($life['shipped_undelivered_overdue'] ?? 0);
    if ($n > 0) {
        $signals[] = $base('post_order', 'critical', 'checkout_optimization', 'follow_overdue_deliveries', 'Follow overdue deliveries', 'عاجل: تسليم متأخر', 'Urgent: overdue delivery', "{$n} شحنة بعد الموعد.", "{$n} overdue undelivered shipment(s).", '/admin?tab=orders', ['shipped_undelivered_overdue' => $n]);
    }
    $n = (int) ($life['status_shipping_mismatches'] ?? 0);
    if ($n > 0) {
        $signals[] = $base('post_order', 'attention', 'sales_analytics', 'fix_status_shipping_mismatch', 'Fix status mismatch', 'تعارض حالة الشحن', 'Shipping status mismatch', "{$n} طلب حالته لا تطابق الشحن.", "{$n} status/shipping mismatch(es).", '/admin?tab=orders', ['status_shipping_mismatches' => $n]);
    }
    $n = (int) ($life['pending_returns'] ?? 0);
    if ($n > 0) {
        $signals[] = $base('post_order', 'attention', 'customer_retention', 'process_pending_returns', 'Process pending returns', 'مرتجعات معلّقة', 'Pending returns', "{$n} إرجاع مفتوح.", "{$n} open return(s).", '/admin?tab=orders', ['pending_returns' => $n]);
    }
    $n = (int) ($life['pending_refunds'] ?? 0);
    if ($n > 0) {
        $signals[] = $base('post_order', 'attention', 'sales_analytics', 'process_pending_refunds', 'Process pending refunds', 'استرداد معلّق', 'Pending refunds', "{$n} استرداد معلّق.", "{$n} pending refund(s).", '/admin?tab=orders', ['pending_refunds' => $n]);
    }
    $n = (int) ($life['failed_deliveries'] ?? 0);
    if ($n > 0) {
        $signals[] = $base('post_order', 'critical', 'checkout_optimization', 'review_failed_deliveries', 'Review failed deliveries', 'عاجل: توصيل لم يكتمل', 'Urgent: delivery not completed', "{$n} طلب بحالة توصيل فاشلة.", "{$n} order(s) marked as failed delivery.", '/admin?tab=orders', ['failed_deliveries' => $n]);
    }
    $n = (int) ($life['high_return_products'] ?? 0);
    if ($n > 0) {
        $signals[] = $base('post_order', 'attention', 'customer_retention', 'review_high_return_products', 'Review products with repeat returns', 'منتجات عليها إرجاع متكرر', 'Products with repeat returns', "{$n} منتج عليه طلب إرجاع مرتين أو أكثر.", "{$n} product(s) have 2 or more return requests.", '/admin?tab=orders', ['high_return_products' => $n], 'monitoring');
    }
    $n = (int) ($life['open_support_tickets'] ?? 0);
    if ($n > 0) {
        $signals[] = $base('post_order', 'attention', 'customer_retention', 'review_open_support_tickets', 'Review open customer messages', 'رسائل عملاء مفتوحة', 'Open customer messages', "{$n} تذكرة دعم ما زالت مفتوحة لهذا المتجر.", "{$n} support ticket(s) still open for this store.", '/admin?tab=orders', ['open_support_tickets' => $n]);
    }
    $drop = (float) ($life['orders_drop_pct'] ?? 0);
    $prev30 = (int) ($life['orders_prev_30d'] ?? 0);
    if ($prev30 >= 5 && $drop >= 25) {
        $signals[] = $base('post_order', 'attention', 'sales_analytics', 'review_orders_drop', 'Review lower orders vs last period', 'الطلبات أقل من الفترة السابقة', 'Orders lower than previous period', "طلبات آخر 30 يوماً أقل بنسبة {$drop}% عن الـ 30 يوماً السابقة.", "Last 30 days orders are {$drop}% lower than the previous 30 days.", '/admin?tab=orders', ['orders_drop_pct' => $drop, 'orders_prev_30d' => $prev30], 'monitoring');
    }
    if (!empty($life['net_profit_available']) && isset($life['net_profit_sar']) && (float) $life['net_profit_sar'] < 0) {
        $profit = (float) $life['net_profit_sar'];
        $signals[] = $base('post_order', 'attention', 'sales_analytics', 'review_negative_recorded_profit', 'Review recorded cost vs paid sales', 'التكلفة المسجّلة أعلى من المبيعات المدفوعة', 'Recorded cost is above paid sales', "صافي الربح المسجّل {$profit} ر.س من التكلفة المحفوظة.", "Recorded net from saved cost is {$profit} SAR.", '/admin?tab=products', ['net_profit_sar' => $profit], 'monitoring');
    }

    if (!empty($life['reviews_available'])) {
        $n = (int) ($life['low_rating_reviews'] ?? 0);
        if ($n > 0) {
            $avg = $life['avg_rating'];
            $signals[] = $base('post_order', 'attention', 'customer_retention', 'review_low_ratings', 'Review low ratings', 'تقييمات منخفضة', 'Low ratings', "{$n} تقييم منخفض.", "{$n} low rating(s)" . ($avg !== null ? " · avg {$avg}" : ''), '/admin?tab=products', ['low_rating_reviews' => $n, 'avg_rating' => $avg], 'monitoring');
        }
    }

    return $signals;
}

function souq_growth_stage_for_key(string $key): string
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
        'review_failed_deliveries', 'review_high_return_products', 'review_open_support_tickets',
        'review_orders_drop', 'review_negative_recorded_profit',
    ];
    if (in_array($key, $during, true)) {
        return 'during_order';
    }
    if (in_array($key, $post, true)) {
        return 'post_order';
    }

    return 'pre_order';
}

function souq_growth_verify_lifecycle_key(array $life, string $key): ?array
{
    $map = [
        'complete_missing_descriptions' => 'missing_descriptions',
        'resolve_duplicate_products' => 'duplicate_name_groups',
        'fix_invalid_product_prices' => 'invalid_prices',
        'clear_expired_product_discounts' => 'expired_discounts',
        'review_below_cost_prices' => 'below_cost_prices',
        'deactivate_expired_coupons' => 'expired_active_coupons',
        'resolve_duplicate_coupon_codes' => 'duplicate_coupon_codes',
        'fix_order_total_mismatch' => 'order_total_mismatches',
        'complete_missing_order_info' => 'orders_missing_info',
        'review_possible_duplicate_orders' => 'possible_duplicate_orders',
        'review_stale_pending_payments' => 'stale_pending_payments',
        'review_declined_payments' => 'declined_payments',
        'fix_payment_amount_mismatch' => 'payment_amount_mismatches',
        'process_preparing_overdue' => 'preparing_overdue',
        'add_missing_shipment_tracking' => 'shipped_missing_tracking',
        'follow_overdue_deliveries' => 'shipped_undelivered_overdue',
        'fix_status_shipping_mismatch' => 'status_shipping_mismatches',
        'process_pending_returns' => 'pending_returns',
        'process_pending_refunds' => 'pending_refunds',
        'complete_missing_product_names' => 'missing_product_names',
        'fix_negative_stock' => 'negative_stock',
        'review_abandoned_carts' => 'abandoned_carts',
        'review_failed_deliveries' => 'failed_deliveries',
        'review_high_return_products' => 'high_return_products',
        'review_open_support_tickets' => 'open_support_tickets',
    ];
    if (!isset($map[$key])) {
        return null;
    }
    $field = $map[$key];
    $count = (int) ($life[$field] ?? 0);

    return [
        'cleared' => $count === 0,
        'evidence' => [$field => $count],
    ];
}
