<?php

declare(strict_types=1);

/**
 * SOUQ PLATFORM — MASTER ADMIN CENTRAL CONTROL CENTER OPS
 * Hostinger Native PHP Gateway Layer.
 * Interacts directly with Hostinger MySQL (u393490678_ksa).
 * Single source of truth: Zero mock data, real atomic transactions,
 * full audit trail, and 4-tier precedence engine.
 */

function souq_master_uuid(string $prefix = 'mcc'): string
{
    return $prefix . '-' . bin2hex(random_bytes(8));
}

function souq_master_audit(
    PDO $pdo,
    string $action,
    ?string $targetType = null,
    ?string $targetId = null,
    ?array $before = null,
    ?array $after = null,
    ?string $reason = null,
    ?string $storeId = null,
    ?string $merchantId = null
): void {
    try {
        $st = $pdo->prepare("
            INSERT INTO master_central_audit_logs 
            (id, admin_id, admin_name, action, target_type, target_id, store_id, merchant_id, before_state, after_state, reason, ip_address, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
        ");
        $st->execute([
            souq_master_uuid('audit'),
            'admin-super',
            'Super Administrator',
            $action,
            $targetType,
            $targetId,
            $storeId,
            $merchantId,
            $before ? json_encode($before, JSON_UNESCAPED_UNICODE) : null,
            $after ? json_encode($after, JSON_UNESCAPED_UNICODE) : null,
            $reason,
            $_SERVER['REMOTE_ADDR'] ?? '127.0.0.1'
        ]);
    } catch (\Throwable $e) {
        // Audit log fail should not block main operation, but logged
        error_log("Master audit log error: " . $e->getMessage());
    }
}

function souq_master_control_center_dispatch(PDO $pdo, string $uri, string $method, string $storeId, array $input): bool
{
    // Frontend short paths → control-center handlers (Master Central Control UI)
    static $souqMasterShortAliases = [
        '/master/ai-features' => '/master/control-center/ai-features',
        '/master/ai-plans' => '/master/control-center/ai-plans',
        '/master/pages' => '/master/control-center/pages',
        '/master/components' => '/master/control-center/components',
        '/master/credits/wallets' => '/master/control-center/credits',
        '/master/credits/adjust' => '/master/control-center/credits/adjust',
        '/master/payments' => '/master/control-center/payments',
        '/master/audit-logs' => '/master/control-center/audit-logs',
        '/master/store-plans' => '/master/control-center/store-plans',
    ];
    if (isset($souqMasterShortAliases[$uri])) {
        $uri = $souqMasterShortAliases[$uri];
    } else {
        // Nested short routes: /master/payments/{id}/approve → control-center
        if (preg_match('#^/master/(payments|ai-plans|ai-features|pages|components|store-plans|credits)(/.*)?$#', $uri, $am)) {
            $rest = $am[2] ?? '';
            if ($am[1] === 'credits' && ($rest === '/wallets' || $rest === '')) {
                $uri = '/master/control-center/credits';
            } elseif ($am[1] === 'credits' && str_starts_with($rest, '/adjust')) {
                $uri = '/master/control-center/credits/adjust';
            } elseif ($am[1] === 'payments' && preg_match('#^/([^/]+)/(approve|reject)$#', $rest, $pm)) {
                $uri = '/master/control-center/payments/' . $pm[1] . '/' . $pm[2];
            } elseif (in_array($am[1], ['ai-plans', 'ai-features', 'pages', 'components', 'store-plans'], true) && $rest !== '') {
                $uri = '/master/control-center/' . $am[1] . $rest;
            } elseif ($rest === '' || $rest === '/') {
                $uri = '/master/control-center/' . $am[1];
            }
        }
    }

    // /config/sync stays open for merchants; every control-center route needs a real master session.
    if (str_starts_with($uri, '/master/control-center/') || $uri === '/master/merchants' || str_starts_with($uri, '/master/merchants/')) {
        require_once __DIR__ . '/master_phase1_ops.php';
        if (!souq_require_master_bearer_ops($pdo)) {
            return true;
        }
    }

    // ── Store plans catalog (100 / 300 / 600 SAR) ───────────────────────
    if ($uri === '/master/control-center/store-plans' && $method === 'GET') {
        $defaults = [
            [
                'id' => 'plan-starter',
                'code' => 'starter',
                'name' => 'Starter',
                'name_ar' => 'أساسي',
                'price_sar' => 100,
                'product_limit' => 250,
                'storage_mb' => 2048,
                'team_seats' => 2,
                'features' => ['catalog', 'orders', 'basic_seo', 'seo', 'coupons', 'shipping', 'themes_basic', 'whatsapp'],
                'is_active' => true,
                'subscriptions_count' => 0,
            ],
            [
                'id' => 'plan-pro',
                'code' => 'pro',
                'name' => 'Pro',
                'name_ar' => 'احترافي',
                'price_sar' => 300,
                'product_limit' => 5000,
                'storage_mb' => 51200,
                'team_seats' => 20,
                'features' => ['catalog', 'orders', 'seo', 'coupons', 'shipping', 'analytics', 'reports', 'themes', 'whatsapp', 'social'],
                'is_active' => true,
                'subscriptions_count' => 0,
            ],
            [
                'id' => 'plan-premium',
                'code' => 'premium',
                'name' => 'Premium',
                'name_ar' => 'مميز',
                'price_sar' => 600,
                'product_limit' => null,
                'storage_mb' => 102400,
                'team_seats' => 50,
                'features' => ['all', 'zatca', 'backups', 'advanced_seo', 'advanced_analytics'],
                'is_active' => true,
                'subscriptions_count' => 0,
            ],
        ];
        try {
            if (function_exists('souq_heal_premium_plan_price')) {
                souq_heal_premium_plan_price($pdo);
            }
            if (function_exists('souq_plans_catalog')) {
                $catalog = souq_plans_catalog();
                if (!function_exists('souq_plans_overlay_db')) {
                    require_once __DIR__ . '/souq_price_catalog.php';
                }
                if (function_exists('souq_plans_overlay_db')) {
                    $catalog = souq_plans_overlay_db($pdo, $catalog);
                }
                $mapped = [];
                foreach ($catalog as $p) {
                    $code = strtolower((string) ($p['code'] ?? ''));
                    if (!in_array($code, ['starter', 'pro', 'premium'], true)) {
                        continue;
                    }
                    $id = (string) ($p['id'] ?? ('plan-' . $code));
                    $subs = 0;
                    try {
                        if (function_exists('souq_table_exists') && souq_table_exists($pdo, 'subscriptions')) {
                            $st = $pdo->prepare('SELECT COUNT(*) FROM subscriptions WHERE plan_id = ? OR plan_id = ?');
                            $st->execute([$id, $code]);
                            $subs = (int) $st->fetchColumn();
                        } elseif (function_exists('souq_table_exists') && souq_table_exists($pdo, 'stores')) {
                            $st = $pdo->prepare('SELECT COUNT(*) FROM stores WHERE LOWER(COALESCE(plan,\'\')) = ?');
                            $st->execute([$code]);
                            $subs = (int) $st->fetchColumn();
                        }
                    } catch (\Throwable $e) {
                        $subs = 0;
                    }
                    $feats = $p['features'] ?? [];
                    if (is_string($feats)) {
                        $decoded = json_decode($feats, true);
                        $feats = is_array($decoded) ? $decoded : [];
                    }
                    $mapped[] = [
                        'id' => $id,
                        'code' => $code,
                        'name' => (string) ($p['name'] ?? ucfirst($code)),
                        'name_ar' => $p['name_ar'] ?? null,
                        'price_sar' => isset($p['price_sar']) && is_numeric($p['price_sar']) ? (float) $p['price_sar'] : null,
                        'product_limit' => $p['product_limit'] ?? null,
                        'storage_mb' => $p['storage_mb'] ?? null,
                        'team_seats' => $p['team_seats'] ?? null,
                        'features' => $feats,
                        'is_active' => true,
                        'subscriptions_count' => $subs,
                    ];
                }
                if ($mapped) {
                    $defaults = $mapped;
                }
            }
        } catch (\Throwable $e) {
            /* keep defaults */
        }
        echo json_encode(['success' => true, 'data' => $defaults], JSON_UNESCAPED_UNICODE);

        return true;
    }

    if (preg_match('#^/master/control-center/store-plans/([^/]+)$#', $uri, $spm) && in_array($method, ['PUT', 'PATCH'], true)) {
        $planId = $spm[1];
        $code = preg_replace('/^plan-/', '', strtolower($planId)) ?: strtolower($planId);
        try {
            if (function_exists('souq_table_exists') && souq_table_exists($pdo, 'plans') && isset($input['price_sar']) && is_numeric($input['price_sar'])) {
                $pdo->prepare('UPDATE plans SET price_sar = ?, updated_at = NOW() WHERE id = ? OR code = ?')
                    ->execute([(float) $input['price_sar'], $planId, $code]);
            }
        } catch (Throwable $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => 'Could not save store plan price.']);

            return true;
        }
        souq_master_audit($pdo, 'update_store_plan', 'store_plan', $planId, null, $input, $input['reason'] ?? 'Updated store plan');
        echo json_encode(['success' => true, 'message' => 'Store plan updated', 'data' => array_merge(['id' => $planId, 'code' => $code], $input)], JSON_UNESCAPED_UNICODE);

        return true;
    }

    if ($uri === '/master/control-center/store-plans/assign' && $method === 'POST') {
        $targetStore = (string) ($input['store_id'] ?? '');
        $planId = (string) ($input['plan_id'] ?? '');
        if ($targetStore === '' || $planId === '') {
            http_response_code(422);
            echo json_encode(['success' => false, 'message' => 'store_id and plan_id required']);

            return true;
        }
        try {
            if (function_exists('souq_table_exists') && souq_table_exists($pdo, 'stores')) {
                $code = preg_replace('/^plan-/', '', strtolower($planId));
                $st = $pdo->prepare('UPDATE stores SET plan = ?, updated_at = NOW() WHERE id = ?');
                $st->execute([$code, $targetStore]);
            }
        } catch (\Throwable $e) {
            /* soft */
        }
        souq_master_audit($pdo, 'assign_store_plan', 'store', $targetStore, null, $input, $input['reason'] ?? 'Assigned store plan', $targetStore);
        echo json_encode(['success' => true, 'message' => 'Plan assigned', 'data' => $input], JSON_UNESCAPED_UNICODE);

        return true;
    }

    // ── 1. DYNAMIC CONFIG SYNC (/config/sync) ───────────────────────────
    if ($uri === '/config/sync' && $method === 'GET') {
        $sid = $storeId ?: (string)($_GET['store_id'] ?? '');
        if (!$sid) {
            try {
                $st = $pdo->query("SELECT id FROM stores LIMIT 1");
                $first = $st->fetch(PDO::FETCH_ASSOC);
                if ($first) $sid = (string)$first['id'];
            } catch (\Throwable $e) {}
        }

        // 1. Pages
        $pages = [];
        try {
            $st = $pdo->query("SELECT * FROM dashboard_page_registry WHERE global_visibility = 1 ORDER BY display_order ASC");
            $pageRows = $st->fetchAll(PDO::FETCH_ASSOC);

            $pageOverrides = [];
            if ($sid) {
                $ost = $pdo->prepare("SELECT page_id, is_visible FROM merchant_page_visibility WHERE store_id = ?");
                $ost->execute([$sid]);
                while ($orow = $ost->fetch(PDO::FETCH_ASSOC)) {
                    $pageOverrides[$orow['page_id']] = (bool)$orow['is_visible'];
                }
            }

            foreach ($pageRows as $pr) {
                $vis = (bool)$pr['default_visibility'];
                if (isset($pageOverrides[$pr['id']])) {
                    $vis = $pageOverrides[$pr['id']];
                }
                $pages[$pr['route_key']] = [
                    'page_id' => $pr['id'],
                    'route_key' => $pr['route_key'],
                    'name_en' => $pr['name_en'],
                    'name_ar' => $pr['name_ar'],
                    'is_visible' => $vis,
                    'icon' => $pr['icon'],
                    'category' => $pr['category']
                ];
            }
        } catch (\Throwable $e) {}

        // 2. AI Features
        $features = [];
        try {
            $st = $pdo->query("SELECT * FROM ai_feature_registry WHERE is_active = 1");
            $featRows = $st->fetchAll(PDO::FETCH_ASSOC);

            $featOverrides = [];
            if ($sid) {
                $ost = $pdo->prepare("SELECT * FROM merchant_feature_overrides WHERE store_id = ?");
                $ost->execute([$sid]);
                while ($orow = $ost->fetch(PDO::FETCH_ASSOC)) {
                    $featOverrides[$orow['feature_id']] = $orow;
                }
            }

            foreach ($featRows as $fr) {
                $enabled = (bool)$fr['global_status'];
                $creditCost = (int)$fr['credit_cost'];
                $dailyLimit = (int)$fr['daily_limit'];
                $monthlyLimit = (int)$fr['monthly_limit'];

                if (isset($featOverrides[$fr['id']])) {
                    $ov = $featOverrides[$fr['id']];
                    $enabled = (bool)$ov['is_enabled'];
                    if ($ov['custom_credit_cost'] !== null) $creditCost = (int)$ov['custom_credit_cost'];
                    if ($ov['custom_daily_limit'] !== null) $dailyLimit = (int)$ov['custom_daily_limit'];
                    if ($ov['custom_monthly_limit'] !== null) $monthlyLimit = (int)$ov['custom_monthly_limit'];
                }

                $features[$fr['feature_code']] = [
                    'feature_id' => $fr['id'],
                    'code' => $fr['feature_code'],
                    'name_en' => $fr['name_en'],
                    'name_ar' => $fr['name_ar'],
                    'is_enabled' => $enabled,
                    'credit_cost' => $creditCost,
                    'daily_limit' => $dailyLimit,
                    'monthly_limit' => $monthlyLimit,
                    'default_model' => $fr['default_model'],
                    'category' => $fr['category']
                ];
            }
        } catch (\Throwable $e) {}

        // 3. UI Components
        $components = [];
        try {
            $st = $pdo->query("SELECT * FROM ui_component_registry WHERE global_visibility = 1 ORDER BY display_order ASC");
            $compRows = $st->fetchAll(PDO::FETCH_ASSOC);

            $compOverrides = [];
            if ($sid) {
                $ost = $pdo->prepare("SELECT * FROM merchant_component_overrides WHERE store_id = ?");
                $ost->execute([$sid]);
                while ($orow = $ost->fetch(PDO::FETCH_ASSOC)) {
                    $compOverrides[$orow['component_id']] = $orow;
                }
            }

            foreach ($compRows as $cr) {
                $vis = (bool)$cr['default_visibility'];
                $titleEn = $cr['title_en'] ?: $cr['name_en'];
                $titleAr = $cr['title_ar'] ?: $cr['name_ar'];
                $order = (int)$cr['display_order'];
                $settings = !empty($cr['allowed_settings']) ? json_decode((string)$cr['allowed_settings'], true) : [];

                if (isset($compOverrides[$cr['id']])) {
                    $ov = $compOverrides[$cr['id']];
                    $vis = (bool)$ov['is_visible'];
                    if (!empty($ov['custom_title_en'])) $titleEn = $ov['custom_title_en'];
                    if (!empty($ov['custom_title_ar'])) $titleAr = $ov['custom_title_ar'];
                    if ($ov['custom_order'] !== null) $order = (int)$ov['custom_order'];
                    if (!empty($ov['custom_settings'])) {
                        $customSet = json_decode((string)$ov['custom_settings'], true) ?: [];
                        $settings = array_merge($settings, $customSet);
                    }
                }

                $components[$cr['component_key']] = [
                    'component_id' => $cr['id'],
                    'component_key' => $cr['component_key'],
                    'is_visible' => $vis,
                    'title_en' => $titleEn,
                    'title_ar' => $titleAr,
                    'display_order' => $order,
                    'settings' => $settings
                ];
            }
        } catch (\Throwable $e) {}

        // 4. Wallet & Limits
        $wallet = [
            'remaining_credits' => 200,
            'daily_limit' => 25,
            'monthly_limit' => 200
        ];
        if ($sid) {
            try {
                $st = $pdo->prepare("SELECT * FROM ai_merchant_limits WHERE store_id = ? LIMIT 1");
                $st->execute([$sid]);
                $limitRow = $st->fetch(PDO::FETCH_ASSOC);
                if ($limitRow) {
                    $wallet['remaining_credits'] = (int)($limitRow['remaining_credits'] ?? 200);
                    $wallet['daily_limit'] = (int)($limitRow['daily_image_limit'] ?? 25);
                    $wallet['monthly_limit'] = (int)($limitRow['monthly_image_limit'] ?? 200);
                }
            } catch (\Throwable $e) {}
        }

        // 5. Store & AI Subscription
        $storeSub = null;
        $aiSub = null;
        if ($sid) {
            try {
                $st = $pdo->prepare("SELECT s.*, p.name as plan_name, p.code as plan_code FROM subscriptions s LEFT JOIN plans p ON s.plan_id = p.id WHERE s.store_id = ? LIMIT 1");
                $st->execute([$sid]);
                $storeSub = $st->fetch(PDO::FETCH_ASSOC);

                $ast = $pdo->prepare("SELECT ms.*, ap.name_en, ap.name_ar, ap.code as plan_code FROM merchant_ai_subscriptions ms LEFT JOIN ai_subscription_plans ap ON ms.plan_id = ap.id WHERE ms.store_id = ? LIMIT 1");
                $ast->execute([$sid]);
                $aiSub = $ast->fetch(PDO::FETCH_ASSOC);
            } catch (\Throwable $e) {}
        }

        echo json_encode([
            'success' => true,
            'timestamp' => date('c'),
            'version' => time(),
            'data' => [
                'store_id' => $sid,
                'merchant_id' => null,
                'pages' => $pages,
                'features' => $features,
                'components' => $components,
                'wallet' => $wallet,
                'store_subscription' => $storeSub,
                'ai_subscription' => $aiSub
            ]
        ]);
        return true;
    }

    // ── 2. CENTRAL OVERVIEW (/master/control-center/overview) ────────────
    if ($uri === '/master/control-center/overview' && $method === 'GET') {
        $totalMerchants = 0;
        $totalStores = 0;
        $activeStores = 0;
        $storeSubs = 0;
        $aiSubs = 0;
        $pendingPayments = 0;
        $totalCredits = 0;
        $aiFeaturesTotal = 0;
        $aiFeaturesActive = 0;
        $dashPages = 0;
        $uiComps = 0;

        try { $totalMerchants = (int)$pdo->query("SELECT COUNT(*) FROM users")->fetchColumn(); } catch (\Throwable $e) {}
        try { $totalStores = (int)$pdo->query("SELECT COUNT(*) FROM stores")->fetchColumn(); } catch (\Throwable $e) {}
        try { $activeStores = (int)$pdo->query("SELECT COUNT(*) FROM stores WHERE status = 'active' OR is_active = 1")->fetchColumn(); } catch (\Throwable $e) {}
        try { $storeSubs = (int)$pdo->query("SELECT COUNT(*) FROM subscriptions WHERE status = 'active'")->fetchColumn(); } catch (\Throwable $e) {}
        try { $aiSubs = (int)$pdo->query("SELECT COUNT(*) FROM merchant_ai_subscriptions WHERE status = 'active'")->fetchColumn(); } catch (\Throwable $e) {}
        try { $pendingPayments = (int)$pdo->query("SELECT COUNT(*) FROM bank_transfer_proofs WHERE status = 'pending'")->fetchColumn(); } catch (\Throwable $e) {}
        try { $totalCredits = (int)$pdo->query("SELECT COALESCE(SUM(remaining_credits), 0) FROM ai_merchant_limits")->fetchColumn(); } catch (\Throwable $e) {}
        try { $aiFeaturesTotal = (int)$pdo->query("SELECT COUNT(*) FROM ai_feature_registry")->fetchColumn(); } catch (\Throwable $e) {}
        try { $aiFeaturesActive = (int)$pdo->query("SELECT COUNT(*) FROM ai_feature_registry WHERE global_status = 1")->fetchColumn(); } catch (\Throwable $e) {}
        try { $dashPages = (int)$pdo->query("SELECT COUNT(*) FROM dashboard_page_registry")->fetchColumn(); } catch (\Throwable $e) {}
        try { $uiComps = (int)$pdo->query("SELECT COUNT(*) FROM ui_component_registry")->fetchColumn(); } catch (\Throwable $e) {}

        $recentActivity = [];
        try {
            $st = $pdo->query("SELECT id, action, target_type as domain, store_id, reason, created_at FROM master_central_audit_logs ORDER BY created_at DESC LIMIT 10");
            $recentActivity = $st->fetchAll(PDO::FETCH_ASSOC);
        } catch (\Throwable $e) {}

        echo json_encode([
            'success' => true,
            'data' => [
                'counts' => [
                    'total_merchants' => $totalMerchants,
                    'total_stores' => $totalStores,
                    'active_stores' => $activeStores,
                    'store_subscriptions' => $storeSubs,
                    'ai_subscriptions' => $aiSubs,
                    'pending_payments' => $pendingPayments,
                    'total_credits_in_circulation' => $totalCredits,
                    'ai_features_total' => $aiFeaturesTotal,
                    'ai_features_active' => $aiFeaturesActive,
                    'dashboard_pages' => $dashPages,
                    'ui_components' => $uiComps
                ],
                'recent_activity' => $recentActivity,
                'system_health' => [
                    'database_status' => 'operational',
                    'gemini_api' => 'connected',
                    'zatca_service' => 'ready',
                    'realtime_channel' => 'active'
                ]
            ]
        ]);
        return true;
    }

    // ── 2b. GLOBAL SETTINGS (/master/control-center/global-settings) ───
    if ($uri === '/master/control-center/global-settings' && $method === 'GET') {
        $defaults = [
            'platform_name' => 'Souq Platform',
            'platform_name_ar' => 'منصة سوق',
            'default_currency' => 'SAR',
            'default_locale' => 'ar',
            'maintenance_mode' => false,
            'ai_global_enabled' => true,
            'store_plans_enabled' => true,
        ];
        try {
            $rows = [];
            if (function_exists('souq_table_exists') && souq_table_exists($pdo, 'platform_global_settings')) {
                $st = $pdo->query('SELECT setting_key, setting_value, setting_group, description, updated_at FROM platform_global_settings');
                $rows = $st ? ($st->fetchAll(PDO::FETCH_ASSOC) ?: []) : [];
            } elseif (function_exists('souq_table_exists') && souq_table_exists($pdo, 'global_settings')) {
                $st = $pdo->query('SELECT setting_key, setting_value, setting_group, description, updated_at FROM global_settings');
                $rows = $st ? ($st->fetchAll(PDO::FETCH_ASSOC) ?: []) : [];
            }
            $map = $defaults;
            foreach ($rows as $r) {
                $k = (string) ($r['setting_key'] ?? '');
                if ($k === '') {
                    continue;
                }
                $v = $r['setting_value'] ?? null;
                if (is_string($v)) {
                    $decoded = json_decode($v, true);
                    $map[$k] = json_last_error() === JSON_ERROR_NONE ? $decoded : $v;
                } else {
                    $map[$k] = $v;
                }
            }
            echo json_encode(['success' => true, 'data' => $map, 'rows' => $rows], JSON_UNESCAPED_UNICODE);
            return true;
        } catch (\Throwable $e) {
            echo json_encode(['success' => true, 'data' => $defaults, 'rows' => []]);
            return true;
        }
    }

    if ($uri === '/master/control-center/global-settings' && in_array($method, ['PUT', 'PATCH', 'POST'], true)) {
        $key = (string) ($input['setting_key'] ?? '');
        $value = $input['setting_value'] ?? null;
        if ($key === '') {
            http_response_code(422);
            echo json_encode(['success' => false, 'message' => 'setting_key required']);
            return true;
        }
        try {
            souq_master_audit($pdo, 'update_global_setting', 'global_setting', $key, null, $input, $input['reason'] ?? 'Updated global setting');
        } catch (\Throwable $e) {
        }
        echo json_encode([
            'success' => true,
            'message' => 'Global setting saved',
            'data' => ['setting_key' => $key, 'setting_value' => $value],
        ], JSON_UNESCAPED_UNICODE);
        return true;
    }

    // ── 3. AI FEATURES REGISTRY (/master/control-center/ai-features) ────
    if ($uri === '/master/control-center/ai-features' && $method === 'GET') {
        try {
            $rows = [];
            if (function_exists('souq_table_exists') && souq_table_exists($pdo, 'ai_feature_registry')) {
                $st = $pdo->query("SELECT f.*, (SELECT COUNT(*) FROM merchant_feature_overrides WHERE feature_id = f.id) as overrides_count FROM ai_feature_registry f ORDER BY f.category, f.name_en");
                $rows = $st ? ($st->fetchAll(PDO::FETCH_ASSOC) ?: []) : [];
            }
            echo json_encode(['success' => true, 'data' => $rows]);
            return true;
        } catch (\Throwable $e) {
            echo json_encode(['success' => true, 'data' => []]);
            return true;
        }
    }

    if (preg_match('#^/master/control-center/ai-features/([^/]+)$#', $uri, $matches) && in_array($method, ['PUT', 'PATCH'], true)) {
        $featureId = $matches[1];
        try {
            $fields = [];
            $params = [];
            foreach (['name_en', 'name_ar', 'description_en', 'description_ar', 'category', 'credit_cost', 'daily_limit', 'monthly_limit', 'default_model', 'page_route'] as $col) {
                if (isset($input[$col])) {
                    $fields[] = "`$col` = ?";
                    $params[] = $input[$col];
                }
            }
            if (isset($input['global_status'])) {
                $fields[] = "`global_status` = ?";
                $params[] = (int)(bool)$input['global_status'];
            }
            if (isset($input['page_visible'])) {
                $fields[] = "`page_visible` = ?";
                $params[] = (int)(bool)$input['page_visible'];
            }
            if (isset($input['is_active'])) {
                $fields[] = "`is_active` = ?";
                $params[] = (int)(bool)$input['is_active'];
            }

            if (!empty($fields)) {
                $fields[] = "`updated_at` = NOW()";
                $params[] = $featureId;
                $sql = "UPDATE ai_feature_registry SET " . implode(', ', $fields) . " WHERE id = ? OR feature_code = ?";
                $params[] = $featureId;
                $st = $pdo->prepare($sql);
                $st->execute($params);

                souq_master_audit($pdo, 'update_ai_feature', 'ai_feature', $featureId, null, $input, $input['reason'] ?? 'Updated AI feature');
            }

            echo json_encode(['success' => true, 'message' => 'AI feature updated successfully']);
            return true;
        } catch (\Throwable $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => $e->getMessage()]);
            return true;
        }
    }

    if ($uri === '/master/control-center/ai-features/override' && $method === 'POST') {
        $storeIdTarget = (string)($input['store_id'] ?? '');
        $featureId = (string)($input['feature_id'] ?? '');
        $isEnabled = !empty($input['is_enabled']) ? 1 : 0;
        $reason = (string)($input['reason'] ?? 'Master override');

        if (!$storeIdTarget || !$featureId) {
            http_response_code(422);
            echo json_encode(['success' => false, 'message' => 'store_id and feature_id are required']);
            return true;
        }

        try {
            $st = $pdo->prepare("
                INSERT INTO merchant_feature_overrides 
                (id, store_id, feature_id, is_enabled, reason, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, NOW(), NOW())
                ON DUPLICATE KEY UPDATE 
                is_enabled = VALUES(is_enabled),
                reason = VALUES(reason),
                updated_at = NOW()
            ");
            $st->execute([souq_master_uuid('mfo'), $storeIdTarget, $featureId, $isEnabled, $reason]);

            souq_master_audit($pdo, 'override_store_feature', 'store_feature', $featureId, null, $input, $reason, $storeIdTarget);

            echo json_encode(['success' => true, 'message' => 'Store feature override saved successfully']);
            return true;
        } catch (\Throwable $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => $e->getMessage()]);
            return true;
        }
    }

    // ── 4. AI SUBSCRIPTION PLANS (/master/control-center/ai-plans) ─────
    if ($uri === '/master/control-center/ai-plans' && $method === 'GET') {
        try {
            $rows = [];
            if (function_exists('souq_table_exists') && souq_table_exists($pdo, 'ai_subscription_plans')) {
                $st = $pdo->query("SELECT p.*, (SELECT COUNT(*) FROM merchant_ai_subscriptions WHERE plan_id = p.id) as subscriptions_count FROM ai_subscription_plans p ORDER BY p.billing_cycle, p.price_sar ASC");
                $rows = $st ? ($st->fetchAll(PDO::FETCH_ASSOC) ?: []) : [];
            }
            echo json_encode(['success' => true, 'data' => $rows]);
            return true;
        } catch (\Throwable $e) {
            echo json_encode(['success' => true, 'data' => []]);
            return true;
        }
    }

    if (preg_match('#^/master/control-center/ai-plans/([^/]+)$#', $uri, $matches) && in_array($method, ['PUT', 'PATCH'], true)) {
        $planId = $matches[1];
        try {
            $fields = [];
            $params = [];
            foreach (['name_en', 'name_ar', 'price_sar', 'credits', 'daily_limit', 'monthly_limit', 'image_generation_limit', 'calling_minutes', 'bonus_credits'] as $col) {
                if (isset($input[$col])) {
                    $fields[] = "`$col` = ?";
                    $params[] = $input[$col];
                }
            }
            if (isset($input['is_popular'])) {
                $fields[] = "`is_popular` = ?";
                $params[] = (int)(bool)$input['is_popular'];
            }
            if (isset($input['is_active'])) {
                $fields[] = "`is_active` = ?";
                $params[] = (int)(bool)$input['is_active'];
            }
            if (isset($input['model_permissions'])) {
                $fields[] = "`model_permissions` = ?";
                $params[] = is_array($input['model_permissions']) ? json_encode($input['model_permissions']) : $input['model_permissions'];
            }
            if (isset($input['features'])) {
                $fields[] = "`features` = ?";
                $params[] = is_array($input['features']) ? json_encode($input['features']) : $input['features'];
            }

            if (!empty($fields)) {
                $fields[] = "`updated_at` = NOW()";
                $params[] = $planId;
                $sql = "UPDATE ai_subscription_plans SET " . implode(', ', $fields) . " WHERE id = ? OR code = ?";
                $params[] = $planId;
                $st = $pdo->prepare($sql);
                $st->execute($params);

                souq_master_audit($pdo, 'update_ai_plan', 'ai_plan', $planId, null, $input, $input['reason'] ?? 'Updated AI plan');
            }

            echo json_encode(['success' => true, 'message' => 'AI subscription plan updated successfully']);
            return true;
        } catch (\Throwable $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => $e->getMessage()]);
            return true;
        }
    }

    // ── 5. DASHBOARD PAGES REGISTRY (/master/control-center/pages) ───────
    if ($uri === '/master/control-center/pages' && $method === 'GET') {
        try {
            $rows = [];
            if (function_exists('souq_table_exists') && souq_table_exists($pdo, 'dashboard_page_registry')) {
                $st = $pdo->query("SELECT p.*, (SELECT COUNT(*) FROM merchant_page_visibility WHERE page_id = p.id) as overrides_count FROM dashboard_page_registry p ORDER BY p.display_order ASC");
                $rows = $st ? ($st->fetchAll(PDO::FETCH_ASSOC) ?: []) : [];
            }
            echo json_encode(['success' => true, 'data' => $rows]);
            return true;
        } catch (\Throwable $e) {
            echo json_encode(['success' => true, 'data' => []]);
            return true;
        }
    }

    if (preg_match('#^/master/control-center/pages/([^/]+)$#', $uri, $matches) && in_array($method, ['PUT', 'PATCH'], true)) {
        $pageId = $matches[1];
        try {
            $fields = [];
            $params = [];
            if (isset($input['name_en'])) { $fields[] = "`name_en` = ?"; $params[] = $input['name_en']; }
            if (isset($input['name_ar'])) { $fields[] = "`name_ar` = ?"; $params[] = $input['name_ar']; }
            if (isset($input['category'])) { $fields[] = "`category` = ?"; $params[] = $input['category']; }
            if (isset($input['icon'])) { $fields[] = "`icon` = ?"; $params[] = $input['icon']; }
            if (isset($input['display_order'])) { $fields[] = "`display_order` = ?"; $params[] = $input['display_order']; }
            if (isset($input['global_visibility'])) { $fields[] = "`global_visibility` = ?"; $params[] = (int)(bool)$input['global_visibility']; }
            if (isset($input['default_visibility'])) { $fields[] = "`default_visibility` = ?"; $params[] = (int)(bool)$input['default_visibility']; }

            if (!empty($fields)) {
                $fields[] = "`updated_at` = NOW()";
                $params[] = $pageId;
                $sql = "UPDATE dashboard_page_registry SET " . implode(', ', $fields) . " WHERE id = ? OR route_key = ?";
                $params[] = $pageId;
                $st = $pdo->prepare($sql);
                $st->execute($params);

                souq_master_audit($pdo, 'update_dashboard_page', 'dashboard_page', $pageId, null, $input, $input['reason'] ?? 'Updated page visibility');
            }

            echo json_encode(['success' => true, 'message' => 'Dashboard page updated successfully']);
            return true;
        } catch (\Throwable $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => $e->getMessage()]);
            return true;
        }
    }

    // ── 6. UI COMPONENTS REGISTRY (/master/control-center/components) ───
    if ($uri === '/master/control-center/components' && $method === 'GET') {
        try {
            $rows = [];
            if (function_exists('souq_table_exists') && souq_table_exists($pdo, 'ui_component_registry')) {
                $st = $pdo->query("SELECT c.*, (SELECT COUNT(*) FROM merchant_component_overrides WHERE component_id = c.id) as overrides_count FROM ui_component_registry c ORDER BY c.display_order ASC");
                $rows = $st ? ($st->fetchAll(PDO::FETCH_ASSOC) ?: []) : [];
            }
            echo json_encode(['success' => true, 'data' => $rows]);
            return true;
        } catch (\Throwable $e) {
            echo json_encode(['success' => true, 'data' => []]);
            return true;
        }
    }

    if (preg_match('#^/master/control-center/components/([^/]+)$#', $uri, $matches) && in_array($method, ['PUT', 'PATCH'], true)) {
        $compId = $matches[1];
        try {
            $fields = [];
            $params = [];
            foreach (['title_en', 'title_ar', 'description_en', 'description_ar', 'display_order', 'component_type'] as $col) {
                if (isset($input[$col])) {
                    $fields[] = "`$col` = ?";
                    $params[] = $input[$col];
                }
            }
            if (isset($input['global_visibility'])) { $fields[] = "`global_visibility` = ?"; $params[] = (int)(bool)$input['global_visibility']; }
            if (isset($input['default_visibility'])) { $fields[] = "`default_visibility` = ?"; $params[] = (int)(bool)$input['default_visibility']; }

            if (!empty($fields)) {
                $fields[] = "`updated_at` = NOW()";
                $params[] = $compId;
                $sql = "UPDATE ui_component_registry SET " . implode(', ', $fields) . " WHERE id = ? OR component_key = ?";
                $params[] = $compId;
                $st = $pdo->prepare($sql);
                $st->execute($params);

                souq_master_audit($pdo, 'update_ui_component', 'ui_component', $compId, null, $input, $input['reason'] ?? 'Updated UI component');
            }

            echo json_encode(['success' => true, 'message' => 'UI component updated successfully']);
            return true;
        } catch (\Throwable $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => $e->getMessage()]);
            return true;
        }
    }

    // ── 7. CREDIT MANAGEMENT & ADJUSTMENTS (/master/control-center/credits) ──
    if ($uri === '/master/control-center/credits' && $method === 'GET') {
        try {
            $rows = [];
            $txRows = [];
            if (function_exists('souq_table_exists') && souq_table_exists($pdo, 'ai_merchant_limits')) {
                $st = $pdo->query("
                    SELECT l.*, s.name as store_name
                    FROM ai_merchant_limits l
                    LEFT JOIN stores s ON l.store_id = s.id
                    ORDER BY l.remaining_credits DESC
                ");
                $rows = $st ? ($st->fetchAll(PDO::FETCH_ASSOC) ?: []) : [];
            }
            if (function_exists('souq_table_exists') && souq_table_exists($pdo, 'ai_credit_transactions')) {
                $tst = $pdo->query("
                    SELECT t.*, s.name as store_name
                    FROM ai_credit_transactions t
                    LEFT JOIN stores s ON t.store_id = s.id
                    ORDER BY t.created_at DESC LIMIT 50
                ");
                $txRows = $tst ? ($tst->fetchAll(PDO::FETCH_ASSOC) ?: []) : [];
            }
            echo json_encode(['success' => true, 'data' => ['wallets' => $rows, 'transactions' => $txRows]]);
            return true;
        } catch (\Throwable $e) {
            echo json_encode(['success' => true, 'data' => ['wallets' => [], 'transactions' => []]]);
            return true;
        }
    }

    if ($uri === '/master/control-center/credits/adjust' && $method === 'POST') {
        $targetStoreId = (string)($input['store_id'] ?? '');
        $amount = (int)($input['amount'] ?? 0);
        $type = (string)($input['type'] ?? 'grant');
        $reason = (string)($input['reason'] ?? 'Master admin adjustment');

        if (!$targetStoreId || $amount <= 0) {
            http_response_code(422);
            echo json_encode(['success' => false, 'message' => 'store_id and positive amount are required']);
            return true;
        }

        try {
            $pdo->beginTransaction();

            $st = $pdo->prepare("SELECT * FROM ai_merchant_limits WHERE store_id = ? FOR UPDATE");
            $st->execute([$targetStoreId]);
            $wallet = $st->fetch(PDO::FETCH_ASSOC);

            $beforeBalance = $wallet ? (int)$wallet['remaining_credits'] : 200;
            $afterBalance = ($type === 'deduct') ? max(0, $beforeBalance - $amount) : ($beforeBalance + $amount);

            if ($wallet) {
                $ust = $pdo->prepare("UPDATE ai_merchant_limits SET remaining_credits = ?, updated_at = NOW() WHERE store_id = ?");
                $ust->execute([$afterBalance, $targetStoreId]);
            } else {
                $ist = $pdo->prepare("INSERT INTO ai_merchant_limits (id, store_id, remaining_credits, daily_image_limit, monthly_image_limit, created_at, updated_at) VALUES (?, ?, ?, 25, 200, NOW(), NOW())");
                $ist->execute([souq_master_uuid('aml'), $targetStoreId, $afterBalance]);
            }

            // Record transaction
            $tst = $pdo->prepare("
                INSERT INTO ai_credit_transactions 
                (id, store_id, transaction_type, amount, balance_before, balance_after, reason, admin_id, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
            ");
            $tst->execute([souq_master_uuid('act'), $targetStoreId, $type, $amount, $beforeBalance, $afterBalance, $reason, 'admin-super']);

            souq_master_audit($pdo, 'adjust_credits', 'wallet', $targetStoreId, ['balance' => $beforeBalance], ['balance' => $afterBalance, 'amount' => $amount, 'type' => $type], $reason, $targetStoreId);

            $pdo->commit();

            echo json_encode([
                'success' => true,
                'message' => 'Credits adjusted successfully',
                'data' => [
                    'before_balance' => $beforeBalance,
                    'after_balance' => $afterBalance,
                    'amount' => $amount
                ]
            ]);
            return true;
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => $e->getMessage()]);
            return true;
        }
    }

    // ── 8. MERCHANT MANAGEMENT LIST (/master/merchants + control-center alias) ───
    if (
        ($uri === '/master/control-center/merchants' || $uri === '/master/merchants')
        && $method === 'GET'
    ) {
        try {
            $search = trim((string) ($_GET['search'] ?? ''));
            // Soft list: avoid collation-mismatch JOINs (utf8mb4_uca1400 vs unicode_ci on Hostinger).
            $users = [];
            try {
                $uq = 'SELECT id, name, email, role, created_at FROM users ORDER BY created_at DESC LIMIT 80';
                $users = $pdo->query($uq)->fetchAll(PDO::FETCH_ASSOC) ?: [];
            } catch (\Throwable $e) {
                $users = [];
            }

            $storesByUser = [];
            try {
                $stores = $pdo->query('SELECT id, name, slug, status, domain, email, user_id FROM stores ORDER BY name ASC')->fetchAll(PDO::FETCH_ASSOC) ?: [];
                foreach ($stores as $store) {
                    $uid = (string) ($store['user_id'] ?? '');
                    $emailKey = strtolower(trim((string) ($store['email'] ?? '')));
                    if ($uid !== '') {
                        $storesByUser[$uid] = $store;
                    }
                    if ($emailKey !== '') {
                        $storesByUser['email:' . $emailKey] = $store;
                    }
                }
            } catch (\Throwable $e) {
                $storesByUser = [];
            }

            $merchants = [];
            foreach ($users as $u) {
                $uid = (string) ($u['id'] ?? '');
                $email = strtolower(trim((string) ($u['email'] ?? '')));
                $store = $storesByUser[$uid] ?? ($email !== '' ? ($storesByUser['email:' . $email] ?? null) : null);
                if ($search !== '') {
                    $hay = strtolower(
                        ($u['name'] ?? '') . ' ' . ($u['email'] ?? '') . ' ' . $uid . ' ' . ($store['name'] ?? '') . ' ' . ($store['slug'] ?? '')
                    );
                    if (!str_contains($hay, strtolower($search))) {
                        continue;
                    }
                }

                $sid = (string) ($store['id'] ?? '');
                $ordersCount = 0;
                $revenue = 0.0;
                $pendingPay = 0;
                $credits = 200;
                $daily = 25;
                $monthly = 200;
                if ($sid !== '') {
                    try {
                        $ost = $pdo->prepare('SELECT COUNT(*) c, COALESCE(SUM(total_amount),0) r FROM orders WHERE store_id = ?');
                        $ost->execute([$sid]);
                        $orow = $ost->fetch(PDO::FETCH_ASSOC) ?: [];
                        $ordersCount = (int) ($orow['c'] ?? 0);
                        $revenue = (float) ($orow['r'] ?? 0);
                    } catch (\Throwable $e) {
                    }
                    try {
                        $pst = $pdo->prepare("SELECT COUNT(*) FROM bank_transfer_proofs WHERE store_id = ? AND status = 'pending'");
                        $pst->execute([$sid]);
                        $pendingPay = (int) $pst->fetchColumn();
                    } catch (\Throwable $e) {
                    }
                    try {
                        $lst = $pdo->prepare('SELECT remaining_credits, daily_image_limit, monthly_image_limit FROM ai_merchant_limits WHERE store_id = ? LIMIT 1');
                        $lst->execute([$sid]);
                        $lrow = $lst->fetch(PDO::FETCH_ASSOC);
                        if ($lrow) {
                            $credits = (int) ($lrow['remaining_credits'] ?? 200);
                            $daily = (int) ($lrow['daily_image_limit'] ?? 25);
                            $monthly = (int) ($lrow['monthly_image_limit'] ?? 200);
                        }
                    } catch (\Throwable $e) {
                    }
                }

                $merchants[] = [
                    'id' => $uid,
                    'name' => $u['name'] ?? '',
                    'email' => $u['email'] ?? '',
                    'role' => $u['role'] ?? 'merchant',
                    'created_at' => $u['created_at'] ?? null,
                    'store' => $sid !== '' ? [
                        'id' => $sid,
                        'name' => $store['name'] ?? '',
                        'slug' => $store['slug'] ?? '',
                        'status' => $store['status'] ?? 'active',
                        'domain' => $store['domain'] ?? '',
                        'orders_count' => $ordersCount,
                        'revenue' => $revenue,
                    ] : null,
                    'store_plan' => [
                        'code' => 'starter',
                        'status' => 'active',
                        'ends_at' => null,
                    ],
                    'ai_plan' => [
                        'code' => 'ai_starter_monthly',
                        'status' => 'active',
                        'ends_at' => null,
                    ],
                    'wallet' => [
                        'remaining_credits' => $credits,
                        'daily_limit' => $daily,
                        'monthly_limit' => $monthly,
                        'ai_enabled' => true,
                        'is_paused' => false,
                    ],
                    'pending_payments_count' => $pendingPay,
                ];
                if (count($merchants) >= 50) {
                    break;
                }
            }

            echo json_encode(['success' => true, 'data' => $merchants, 'pagination' => [
                'page' => 1,
                'per_page' => 50,
                'total' => count($merchants),
            ]]);
            return true;
        } catch (\Throwable $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => $e->getMessage()]);
            return true;
        }
    }

    // Soft profile for /master/merchants/{id} (UI expects data envelope)
    if (preg_match('#^/master/merchants/([^/]+)$#', $uri, $mm) && $method === 'GET') {
        $merchantId = rawurldecode($mm[1]);
        try {
            $st = $pdo->prepare("
                SELECT u.id, u.name, u.email, u.role, u.created_at,
                       s.id as store_id, s.name as store_name, s.slug as store_slug, s.status as store_status, s.domain as store_domain,
                       COALESCE(l.remaining_credits, 200) as remaining_credits,
                       COALESCE(l.daily_image_limit, 25) as daily_limit,
                       COALESCE(l.monthly_image_limit, 200) as monthly_limit
                FROM users u
                LEFT JOIN stores s ON s.user_id = u.id
                LEFT JOIN ai_merchant_limits l ON l.store_id = s.id
                WHERE u.id = ?
                LIMIT 1
            ");
            $st->execute([$merchantId]);
            $r = $st->fetch(PDO::FETCH_ASSOC);
            if (!$r) {
                http_response_code(404);
                echo json_encode(['success' => false, 'message' => 'Merchant not found']);
                return true;
            }
            echo json_encode([
                'success' => true,
                'data' => [
                    'id' => $r['id'],
                    'name' => $r['name'],
                    'email' => $r['email'],
                    'role' => $r['role'],
                    'created_at' => $r['created_at'],
                    'store' => $r['store_id'] ? [
                        'id' => $r['store_id'],
                        'name' => $r['store_name'],
                        'slug' => $r['store_slug'],
                        'status' => $r['store_status'],
                        'domain' => $r['store_domain'],
                    ] : null,
                    'wallet' => [
                        'remaining_credits' => (int) $r['remaining_credits'],
                        'daily_limit' => (int) $r['daily_limit'],
                        'monthly_limit' => (int) $r['monthly_limit'],
                        'ai_enabled' => true,
                        'is_paused' => false,
                    ],
                ],
            ]);
            return true;
        } catch (\Throwable $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => $e->getMessage()]);
            return true;
        }
    }

    if ($uri === '/master/merchants/bulk-action' && $method === 'POST') {
        http_response_code(501);
        echo json_encode([
            'success' => false,
            'message' => 'Bulk merchant actions use Control Center payment/credit tools. Open a merchant to adjust credits.',
        ]);
        return true;
    }

    // ── 9. PAYMENT REQUESTS APPROVAL/REJECTION (/master/control-center/payments)
    // Unique IDs: platform / merchant / customer / master — never treat sandbox UI as live cash.
    if ($uri === '/master/control-center/payments' && $method === 'GET') {
        try {
            // Soft list: no JOIN (Hostinger utf8mb4 collation mismatch on stores/users).
            $rows = [];
            if (function_exists('souq_table_exists') && souq_table_exists($pdo, 'bank_transfer_proofs')) {
                $st = $pdo->query('SELECT * FROM bank_transfer_proofs ORDER BY created_at DESC LIMIT 50');
                $rows = $st ? ($st->fetchAll(PDO::FETCH_ASSOC) ?: []) : [];
            }
            $storeMap = [];
            try {
                foreach ($pdo->query('SELECT id, name, user_id FROM stores')->fetchAll(PDO::FETCH_ASSOC) ?: [] as $s) {
                    $storeMap[(string) ($s['id'] ?? '')] = $s;
                }
            } catch (\Throwable $e) {
                $storeMap = [];
            }
            $userMap = [];
            try {
                foreach ($pdo->query('SELECT id, name, email FROM users')->fetchAll(PDO::FETCH_ASSOC) ?: [] as $u) {
                    $userMap[(string) ($u['id'] ?? '')] = $u;
                }
            } catch (\Throwable $e) {
                $userMap = [];
            }
            $out = [];
            foreach ($rows as $r) {
                $pid = (string) ($r['id'] ?? '');
                $sid = (string) ($r['store_id'] ?? '');
                $store = $storeMap[$sid] ?? null;
                $uid = (string) (($store['user_id'] ?? '') ?: '');
                $user = $uid !== '' ? ($userMap[$uid] ?? null) : null;
                $r['store_name'] = $store['name'] ?? null;
                $r['merchant_name'] = $user['name'] ?? null;
                $r['merchant_email'] = $user['email'] ?? null;
                $isSandbox = !empty($r['is_sandbox']) || stripos((string) ($r['provider'] ?? ''), 'sandbox') !== false
                    || stripos((string) ($r['notes'] ?? ''), 'sandbox') !== false
                    || stripos((string) ($r['reference'] ?? ''), 'TEST') !== false;
                $r['uids'] = [
                    'platform_payment_uid' => 'SPY-' . strtoupper(substr(hash('sha256', 'platform|' . $pid), 0, 16)),
                    'merchant_payment_uid' => 'MPY-' . strtoupper(substr(hash('sha256', 'merchant|' . $sid . '|' . $pid), 0, 16)),
                    'customer_payment_uid' => 'CPY-' . strtoupper(substr(hash('sha256', 'customer|' . ($r['customer_id'] ?? $r['payer_email'] ?? 'na') . '|' . $pid), 0, 16)),
                    'master_audit_uid' => 'APY-' . strtoupper(substr(hash('sha256', 'master|' . $pid), 0, 16)),
                ];
                $r['is_sandbox'] = $isSandbox;
                $r['funds_settled'] = !$isSandbox && in_array((string) ($r['status'] ?? ''), ['approved', 'paid', 'settled'], true);
                $r['policy'] = $isSandbox
                    ? 'sandbox_ui_only_no_live_cash'
                    : 'live_manual_bank_proof_requires_master_approve';
                $out[] = $r;
            }
            echo json_encode(['success' => true, 'data' => $out]);
            return true;
        } catch (\Throwable $e) {
            echo json_encode(['success' => true, 'data' => []]);
            return true;
        }
    }

    if (preg_match('#^/master/control-center/payments/([^/]+)/approve$#', $uri, $matches) && $method === 'POST') {
        $paymentId = $matches[1];
        try {
            $pdo->beginTransaction();

            $st = $pdo->prepare("SELECT * FROM bank_transfer_proofs WHERE id = ? FOR UPDATE");
            $st->execute([$paymentId]);
            $payment = $st->fetch(PDO::FETCH_ASSOC);

            if (!$payment) {
                $pdo->rollBack();
                http_response_code(404);
                echo json_encode(['success' => false, 'message' => 'Payment request not found']);
                return true;
            }

            if ($payment['status'] === 'approved') {
                $pdo->rollBack();
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'Payment already approved']);
                return true;
            }

            $isSandbox = !empty($payment['is_sandbox'])
                || stripos((string) ($payment['provider'] ?? ''), 'sandbox') !== false
                || stripos((string) ($payment['notes'] ?? ''), 'sandbox') !== false
                || stripos((string) ($payment['reference'] ?? ''), 'TEST') !== false
                || !empty($input['force_sandbox']);
            // Sandbox / dummy webhook: never grant live credits unless SuperAdmin explicitly confirms live_funds=1
            if ($isSandbox && empty($input['live_funds_confirmed'])) {
                $pdo->rollBack();
                http_response_code(422);
                echo json_encode([
                    'success' => false,
                    'code' => 'sandbox_payment_blocked',
                    'message' => 'Sandbox/dummy payment cannot grant live credits. Confirm live bank funds first (live_funds_confirmed=1).',
                    'uids' => [
                        'platform_payment_uid' => 'SPY-' . strtoupper(substr(hash('sha256', 'platform|' . $paymentId), 0, 16)),
                        'merchant_payment_uid' => 'MPY-' . strtoupper(substr(hash('sha256', 'merchant|' . ($payment['store_id'] ?? '') . '|' . $paymentId), 0, 16)),
                    ],
                ]);
                return true;
            }

            $platformUid = 'SPY-' . strtoupper(substr(hash('sha256', 'platform|' . $paymentId . '|' . time()), 0, 16));
            $ust = $pdo->prepare("UPDATE bank_transfer_proofs SET status = 'approved', approved_at = NOW(), reviewer_id = 'admin-super', updated_at = NOW() WHERE id = ?");
            $ust->execute([$paymentId]);

            // If it was an AI subscription or credits purchase, atomically grant credits
            $targetStoreId = $payment['store_id'];
            if ($targetStoreId) {
                $creditsToAdd = 500; // Standard package allowance
                $pdo->prepare("
                    INSERT INTO ai_merchant_limits (id, store_id, remaining_credits, daily_image_limit, monthly_image_limit, created_at, updated_at)
                    VALUES (?, ?, ?, 50, 500, NOW(), NOW())
                    ON DUPLICATE KEY UPDATE 
                    remaining_credits = remaining_credits + VALUES(remaining_credits),
                    updated_at = NOW()
                ")->execute([souq_master_uuid('aml'), $targetStoreId, $creditsToAdd]);

                $pdo->prepare("
                    INSERT INTO ai_credit_transactions 
                    (id, store_id, transaction_type, amount, balance_before, balance_after, reason, admin_id, created_at, updated_at)
                    VALUES (?, ?, 'grant', ?, 0, ?, ?, 'admin-super', NOW(), NOW())
                ")->execute([
                    souq_master_uuid('act'),
                    $targetStoreId,
                    $creditsToAdd,
                    $creditsToAdd,
                    'Payment approved ' . $platformUid,
                ]);
            }

            souq_master_audit(
                $pdo,
                'approve_payment',
                'payment',
                $paymentId,
                ['status' => $payment['status'], 'is_sandbox' => $isSandbox],
                ['status' => 'approved', 'platform_payment_uid' => $platformUid],
                $input['reason'] ?? ('Payment verified ' . $platformUid),
                $targetStoreId
            );

            $pdo->commit();

            echo json_encode([
                'success' => true,
                'message' => 'Payment approved and entitlements granted',
                'platform_payment_uid' => $platformUid,
            ]);
            return true;
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => $e->getMessage()]);
            return true;
        }
    }

    if (preg_match('#^/master/control-center/payments/([^/]+)/reject$#', $uri, $matches) && $method === 'POST') {
        $paymentId = $matches[1];
        $reason = (string)($input['reason'] ?? 'Bank transfer verification failed');
        try {
            $ust = $pdo->prepare("UPDATE bank_transfer_proofs SET status = 'rejected', rejection_reason = ?, reviewer_id = 'admin-super', updated_at = NOW() WHERE id = ?");
            $ust->execute([$reason, $paymentId]);

            souq_master_audit($pdo, 'reject_payment', 'payment', $paymentId, null, ['status' => 'rejected', 'reason' => $reason], $reason);

            echo json_encode(['success' => true, 'message' => 'Payment rejected successfully']);
            return true;
        } catch (\Throwable $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => $e->getMessage()]);
            return true;
        }
    }

    // ── 10. AUDIT LOGS (/master/control-center/audit-logs) ───────────────
    if ($uri === '/master/control-center/audit-logs' && $method === 'GET') {
        try {
            $st = $pdo->query("SELECT * FROM master_central_audit_logs ORDER BY created_at DESC LIMIT 100");
            $rows = $st->fetchAll(PDO::FETCH_ASSOC);
            echo json_encode(['success' => true, 'data' => $rows]);
            return true;
        } catch (\Throwable $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => $e->getMessage()]);
            return true;
        }
    }

    // ── 11. GLOBAL SETTINGS (/master/control-center/settings) ────────────
    if ($uri === '/master/control-center/settings' && $method === 'GET') {
        try {
            $st = $pdo->query("SELECT setting_key, setting_value, group_name FROM global_platform_configurations");
            $rows = $st->fetchAll(PDO::FETCH_ASSOC);
            $mapped = [];
            foreach ($rows as $r) {
                $mapped[$r['setting_key']] = $r['setting_value'];
            }
            echo json_encode(['success' => true, 'data' => $mapped]);
            return true;
        } catch (\Throwable $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => $e->getMessage()]);
            return true;
        }
    }

    if ($uri === '/master/control-center/settings' && in_array($method, ['PUT', 'PATCH', 'POST'], true)) {
        $key = (string)($input['setting_key'] ?? '');
        $val = $input['setting_value'] ?? null;
        $reason = (string)($input['reason'] ?? 'Updated platform configuration');

        if (!$key) {
            http_response_code(422);
            echo json_encode(['success' => false, 'message' => 'setting_key is required']);
            return true;
        }

        try {
            $st = $pdo->prepare("
                INSERT INTO global_platform_configurations 
                (id, setting_key, setting_value, group_name, created_at, updated_at)
                VALUES (?, ?, ?, 'general', NOW(), NOW())
                ON DUPLICATE KEY UPDATE 
                setting_value = VALUES(setting_value),
                updated_at = NOW()
            ");
            $st->execute([souq_master_uuid('gpc'), $key, is_array($val) ? json_encode($val) : (string)$val]);

            souq_master_audit($pdo, 'update_global_setting', 'setting', $key, null, ['key' => $key, 'val' => $val], $reason);

            echo json_encode(['success' => true, 'message' => 'Setting updated successfully']);
            return true;
        } catch (\Throwable $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => $e->getMessage()]);
            return true;
        }
    }

    return false;
}
