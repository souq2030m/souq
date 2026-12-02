<?php

/**
 * Google Gemini Master AI Management — Hostinger PHP twin (Laravel-parity).
 * Master portal only. Real MySQL + real Gemini API key from env (no mock).
 */

function souq_gemini_rid(string $prefix): string
{
    return $prefix . '-' . strtolower(bin2hex(random_bytes(6)));
}

function souq_gemini_now(): string
{
    return gmdate('Y-m-d\TH:i:s\Z');
}

function souq_gemini_ensure_tables(PDO $pdo): void
{
    if ((string) $pdo->getAttribute(PDO::ATTR_DRIVER_NAME) !== 'mysql') {
        return;
    }

    $pdo->exec(
        "CREATE TABLE IF NOT EXISTS `gemini_master_settings` (
          `id` VARCHAR(64) PRIMARY KEY,
          `provider_json` JSON NOT NULL,
          `config_json` JSON NOT NULL,
          `api_key_override` TEXT NULL,
          `updated_at` TIMESTAMP NULL,
          `created_at` TIMESTAMP NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"
    );

    $pdo->exec(
        "CREATE TABLE IF NOT EXISTS `gemini_merchant_limits` (
          `id` VARCHAR(64) PRIMARY KEY,
          `store_id` VARCHAR(64) NOT NULL,
          `plan_code` VARCHAR(32) NOT NULL DEFAULT 'free',
          `ai_enabled` TINYINT(1) NOT NULL DEFAULT 1,
          `is_paused` TINYINT(1) NOT NULL DEFAULT 0,
          `pause_reason` VARCHAR(255) NULL,
          `daily_image_limit` INT UNSIGNED NOT NULL DEFAULT 25,
          `monthly_image_limit` INT UNSIGNED NOT NULL DEFAULT 200,
          `daily_credits_allowance` INT UNSIGNED NOT NULL DEFAULT 25,
          `monthly_credits_allowance` INT UNSIGNED NOT NULL DEFAULT 200,
          `remaining_credits` INT NOT NULL DEFAULT 200,
          `max_images_per_request` TINYINT UNSIGNED NOT NULL DEFAULT 2,
          `created_at` TIMESTAMP NULL,
          `updated_at` TIMESTAMP NULL,
          UNIQUE KEY `gemini_merchant_limits_store_unique` (`store_id`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"
    );

    $pdo->exec(
        "CREATE TABLE IF NOT EXISTS `gemini_master_audit` (
          `id` VARCHAR(64) PRIMARY KEY,
          `action` VARCHAR(64) NOT NULL,
          `actor_id` VARCHAR(64) NULL,
          `meta_json` JSON NULL,
          `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          KEY `gemini_master_audit_created` (`created_at`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"
    );
}

function souq_gemini_default_provider(): array
{
    return [
        'id' => 'provider-gemini',
        'slug' => 'gemini',
        'name' => 'Google Gemini AI',
        'display_name_ar' => 'جوجل جيميني للذكاء الاصطناعي',
        'display_name_en' => 'Google Gemini AI',
        'status' => 'active',
        'is_default' => true,
        'api_endpoint' => 'https://generativelanguage.googleapis.com/v1beta',
        'connection_status' => 'untested',
        'last_connection_test_at' => null,
        'last_connection_error' => null,
    ];
}

function souq_gemini_default_config(): array
{
    return [
        'id' => 'cfg-gemini-default',
        'provider_id' => 'provider-gemini',
        'enabled' => false,
        'default_model' => 'gemini-2.5-flash-image',
        'default_text_model' => 'gemini-flash-latest',
        'default_image_model' => 'gemini-2.5-flash-image',
        'default_language' => 'ar',
        'default_image_quality' => 'balanced',
        'default_aspect_ratio' => '1:1',
        'max_image_resolution' => '2K',
        'default_generation_mode' => 'text_to_image',
        'feature_text_to_image' => true,
        'feature_image_to_image' => true,
        'feature_product_photography' => true,
        'feature_background_replacement' => true,
        'feature_lifestyle_scenes' => true,
        'feature_promotional_banners' => true,
        'feature_social_creatives' => true,
        'feature_product_variations' => true,
        'allowed_aspect_ratios' => ['1:1', '4:5', '5:4', '3:4', '4:3', '2:3', '3:2', '9:16', '16:9', '21:9'],
        'output_format' => 'webp',
        'storage_location' => 'public_disk',
        'compression_quality' => 90,
        'max_upload_size_mb' => 10,
        'all_merchants_enabled' => true,
        'default_daily_image_limit' => 25,
        'default_monthly_image_limit' => 200,
        'default_daily_credit_allowance' => 25,
        'default_monthly_credit_allowance' => 200,
        'max_images_per_request' => 2,
        'monthly_spending_limit_usd' => 100.0,
        'api_timeout_seconds' => 60,
        'retry_enabled' => true,
        'max_retries' => 3,
        'request_concurrency_limit' => 5,
        'rate_limit_per_minute' => 60,
        'provider_fallback_enabled' => true,
        'fallback_model' => 'gemini-3.1-flash-lite-image',
        'failure_alerts_enabled' => true,
        'global_maintenance_mode' => false,
        'notes' => null,
    ];
}

function souq_gemini_official_models(): array
{
    return [
        [
            'id' => 'gemini-2.5-flash-image',
            'provider_id' => 'provider-gemini',
            'model_id' => 'gemini-2.5-flash-image',
            'name_en' => 'Gemini 2.5 Flash Image',
            'name_ar' => 'جيميني ٢٫٥ فلاش صورة',
            'description_en' => 'Stable commercial image model.',
            'description_ar' => 'نموذج صور تجاري مستقر.',
            'tier' => 'standard',
            'capabilities' => ['text-to-image', 'product-photography'],
            'supports_image_generation' => true,
            'supports_image_editing' => true,
            'input_modalities' => ['text', 'image'],
            'output_modalities' => ['image'],
            'availability_status' => 'available',
            'is_enabled' => true,
            'is_default' => true,
            'priority' => 1,
            'input_token_price_per_1m_usd' => 0,
            'output_token_price_per_1m_usd' => 0,
            'image_generation_price_usd' => 0.03,
        ],
        [
            'id' => 'gemini-3.1-flash-lite-image',
            'provider_id' => 'provider-gemini',
            'model_id' => 'gemini-3.1-flash-lite-image',
            'name_en' => 'Gemini 3.1 Flash Lite Image',
            'name_ar' => 'جيميني ٣٫١ فلاش لايت',
            'description_en' => 'Fast social creatives.',
            'description_ar' => 'سريع لمنشورات التواصل.',
            'tier' => 'standard',
            'capabilities' => ['text-to-image', 'social-creatives'],
            'supports_image_generation' => true,
            'supports_image_editing' => false,
            'input_modalities' => ['text'],
            'output_modalities' => ['image'],
            'availability_status' => 'available',
            'is_enabled' => true,
            'is_default' => false,
            'priority' => 2,
            'input_token_price_per_1m_usd' => 0,
            'output_token_price_per_1m_usd' => 0,
            'image_generation_price_usd' => 0.025,
        ],
        [
            'id' => 'gemini-3.1-flash-image',
            'provider_id' => 'provider-gemini',
            'model_id' => 'gemini-3.1-flash-image',
            'name_en' => 'Gemini 3.1 Flash Image',
            'name_ar' => 'جيميني ٣٫١ فلاش صورة',
            'description_en' => 'Balanced next-gen image model.',
            'description_ar' => 'نموذج صور متوازن للجيل القادم.',
            'tier' => 'balanced',
            'capabilities' => ['text-to-image', 'image-to-image', 'product-photography'],
            'supports_image_generation' => true,
            'supports_image_editing' => true,
            'input_modalities' => ['text', 'image'],
            'output_modalities' => ['image'],
            'availability_status' => 'available',
            'is_enabled' => true,
            'is_default' => false,
            'priority' => 3,
            'input_token_price_per_1m_usd' => 0,
            'output_token_price_per_1m_usd' => 0,
            'image_generation_price_usd' => 0.035,
        ],
        [
            'id' => 'gemini-3-pro-image',
            'provider_id' => 'provider-gemini',
            'model_id' => 'gemini-3-pro-image',
            'name_en' => 'Gemini 3 Pro Image',
            'name_ar' => 'جيميني ٣ برو صورة',
            'description_en' => 'Highest quality product imagery.',
            'description_ar' => 'أعلى جودة لصور المنتجات.',
            'tier' => 'pro',
            'capabilities' => ['text-to-image', 'image-to-image', 'lifestyle', 'promotional-banners'],
            'supports_image_generation' => true,
            'supports_image_editing' => true,
            'input_modalities' => ['text', 'image'],
            'output_modalities' => ['image'],
            'availability_status' => 'available',
            'is_enabled' => true,
            'is_default' => false,
            'priority' => 4,
            'input_token_price_per_1m_usd' => 0,
            'output_token_price_per_1m_usd' => 0,
            'image_generation_price_usd' => 0.05,
        ],
    ];
}

function souq_gemini_load_bundle(PDO $pdo): array
{
    souq_gemini_ensure_tables($pdo);
    $st = $pdo->query("SELECT * FROM gemini_master_settings WHERE id = 'gemini-master' LIMIT 1");
    $row = $st ? $st->fetch(PDO::FETCH_ASSOC) : false;
    $provider = souq_gemini_default_provider();
    $config = souq_gemini_default_config();
    $override = null;
    if ($row) {
        $pj = json_decode((string) ($row['provider_json'] ?? ''), true);
        $cj = json_decode((string) ($row['config_json'] ?? ''), true);
        if (is_array($pj)) {
            $provider = array_merge($provider, $pj);
        }
        if (is_array($cj)) {
            $config = array_merge($config, $cj);
        }
        $override = trim((string) ($row['api_key_override'] ?? ''));
        if ($override === '') {
            $override = null;
        }
    } else {
        $now = date('Y-m-d H:i:s');
        $pdo->prepare(
            'INSERT INTO gemini_master_settings (id, provider_json, config_json, api_key_override, created_at, updated_at)
             VALUES (?,?,?,?,?,?)'
        )->execute([
            'gemini-master',
            json_encode($provider, JSON_UNESCAPED_UNICODE),
            json_encode($config, JSON_UNESCAPED_UNICODE),
            null,
            $now,
            $now,
        ]);
    }

    return ['provider' => $provider, 'config' => $config, 'api_key_override' => $override];
}

function souq_gemini_save_bundle(PDO $pdo, array $provider, array $config, ?string $overrideKeep = null): void
{
    souq_gemini_ensure_tables($pdo);
    $now = date('Y-m-d H:i:s');
    if ($overrideKeep === null) {
        $pdo->prepare(
            'UPDATE gemini_master_settings SET provider_json=?, config_json=?, updated_at=? WHERE id=?'
        )->execute([
            json_encode($provider, JSON_UNESCAPED_UNICODE),
            json_encode($config, JSON_UNESCAPED_UNICODE),
            $now,
            'gemini-master',
        ]);
    } else {
        $pdo->prepare(
            'UPDATE gemini_master_settings SET provider_json=?, config_json=?, api_key_override=?, updated_at=? WHERE id=?'
        )->execute([
            json_encode($provider, JSON_UNESCAPED_UNICODE),
            json_encode($config, JSON_UNESCAPED_UNICODE),
            $overrideKeep !== '' ? $overrideKeep : null,
            $now,
            'gemini-master',
        ]);
    }
}

function souq_gemini_raw_key(PDO $pdo): string
{
    $bundle = souq_gemini_load_bundle($pdo);
    if (!empty($bundle['api_key_override'])) {
        return (string) $bundle['api_key_override'];
    }
    if (function_exists('souq_gemini_api_key')) {
        return trim((string) souq_gemini_api_key());
    }
    $env = function_exists('souq_load_root_env') ? souq_load_root_env() : [];
    $k = trim((string) ($env['GEMINI_API_KEY'] ?? getenv('GEMINI_API_KEY') ?: ''));

    return ($k !== '' && $k !== 'MY_GEMINI_API_KEY') ? $k : '';
}

function souq_gemini_mask_key(string $raw): array
{
    if ($raw === '') {
        return [
            'has_key' => false,
            'masked' => '',
            'preview' => 'Not Configured',
            'length' => 0,
        ];
    }
    $len = strlen($raw);
    $masked = substr($raw, 0, 7) . str_repeat('•', max(8, $len - 11)) . substr($raw, -4);

    return [
        'has_key' => true,
        'masked' => $masked,
        'preview' => substr($raw, 0, 7) . '...' . substr($raw, -4),
        'length' => $len,
    ];
}

function souq_gemini_test_live(PDO $pdo): array
{
    $key = souq_gemini_raw_key($pdo);
    $testedAt = souq_gemini_now();
    if ($key === '') {
        return [
            'ok' => false,
            'status' => 'failed',
            'message' => 'GEMINI_API_KEY missing on server.',
            'latency_ms' => 0,
            'tested_at' => $testedAt,
        ];
    }
    $url = 'https://generativelanguage.googleapis.com/v1beta/models?key=' . rawurlencode($key);
    $t0 = microtime(true);
    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 20,
        CURLOPT_HTTPHEADER => ['Accept: application/json'],
    ]);
    $raw = curl_exec($ch);
    $http = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $err = curl_error($ch);
    curl_close($ch);
    $latency = (int) round((microtime(true) - $t0) * 1000);
    if ($raw === false || $http < 200 || $http >= 300) {
        $msg = $err !== '' ? $err : ('HTTP ' . $http . ' from Google Gemini');
        $json = json_decode((string) $raw, true);
        if (is_array($json) && isset($json['error']['message'])) {
            $msg = (string) $json['error']['message'];
        }

        return [
            'ok' => false,
            'status' => 'failed',
            'message' => $msg,
            'latency_ms' => $latency,
            'tested_at' => $testedAt,
        ];
    }
    $json = json_decode((string) $raw, true);
    $count = is_array($json['models'] ?? null) ? count($json['models']) : 0;

    return [
        'ok' => true,
        'status' => 'connected',
        'message' => 'Connected to Google Gemini.',
        'latency_ms' => $latency,
        'tested_at' => $testedAt,
        'models_count' => $count,
        'api_version' => 'v1beta',
    ];
}

function souq_gemini_usage_count(PDO $pdo, string $storeId, string $periodStart): int
{
    try {
        if (function_exists('souq_table_exists') && souq_table_exists($pdo, 'ai_generation_usage')) {
            $day = substr($periodStart, 0, 10);
            $st = $pdo->prepare('SELECT COALESCE(SUM(images_used),0) FROM ai_generation_usage WHERE store_id=? AND period_key LIKE ?');
            $st->execute([$storeId, $day . '%']);

            return (int) $st->fetchColumn();
        }
    } catch (Throwable $e) {
    }

    return 0;
}

function souq_gemini_merchant_rows(PDO $pdo): array
{
    souq_gemini_ensure_tables($pdo);
    $bundle = souq_gemini_load_bundle($pdo);
    $cfg = $bundle['config'];
    $stores = $pdo->query('SELECT id, name, plan FROM stores ORDER BY name ASC')->fetchAll(PDO::FETCH_ASSOC) ?: [];
    $out = [];
    $today = date('Y-m-d');
    $month = date('Y-m');
    foreach ($stores as $s) {
        $sid = (string) $s['id'];
        $st = $pdo->prepare('SELECT * FROM gemini_merchant_limits WHERE store_id=? LIMIT 1');
        $st->execute([$sid]);
        $lim = $st->fetch(PDO::FETCH_ASSOC);
        if (!$lim) {
            $id = souq_gemini_rid('gml');
            $now = date('Y-m-d H:i:s');
            $plan = (string) ($s['plan'] ?? 'free');
            $pdo->prepare(
                'INSERT INTO gemini_merchant_limits
                (id, store_id, plan_code, ai_enabled, is_paused, daily_image_limit, monthly_image_limit,
                 daily_credits_allowance, monthly_credits_allowance, remaining_credits, max_images_per_request, created_at, updated_at)
                 VALUES (?,?,?,?,0,?,?,?,?,?,?,?,?)'
            )->execute([
                $id,
                $sid,
                $plan,
                !empty($cfg['all_merchants_enabled']) ? 1 : 0,
                (int) ($cfg['default_daily_image_limit'] ?? 25),
                (int) ($cfg['default_monthly_image_limit'] ?? 200),
                (int) ($cfg['default_daily_credit_allowance'] ?? 25),
                (int) ($cfg['default_monthly_credit_allowance'] ?? 200),
                (int) ($cfg['default_monthly_credit_allowance'] ?? 200),
                (int) ($cfg['max_images_per_request'] ?? 2),
                $now,
                $now,
            ]);
            $st->execute([$sid]);
            $lim = $st->fetch(PDO::FETCH_ASSOC) ?: [];
        }
        $dailyUsed = 0;
        $monthlyUsed = 0;
        try {
            if (function_exists('souq_table_exists') && souq_table_exists($pdo, 'ai_generation_usage')) {
                $dst = $pdo->prepare('SELECT COALESCE(images_used,0) FROM ai_generation_usage WHERE store_id=? AND period_key=? LIMIT 1');
                $dst->execute([$sid, $today]);
                $dailyUsed = (int) $dst->fetchColumn();
                $mst = $pdo->prepare('SELECT COALESCE(SUM(images_used),0) FROM ai_generation_usage WHERE store_id=? AND period_key LIKE ?');
                $mst->execute([$sid, $month . '%']);
                $monthlyUsed = (int) $mst->fetchColumn();
            }
        } catch (Throwable $e) {
        }
        $out[] = [
            'store_id' => $sid,
            'store_name' => (string) ($s['name'] ?? $sid),
            'plan_code' => (string) ($lim['plan_code'] ?? $s['plan'] ?? 'free'),
            'ai_enabled' => !empty($lim['ai_enabled']),
            'is_paused' => !empty($lim['is_paused']),
            'pause_reason' => $lim['pause_reason'] ?? null,
            'daily_image_limit' => (int) ($lim['daily_image_limit'] ?? 25),
            'daily_used' => $dailyUsed,
            'monthly_image_limit' => (int) ($lim['monthly_image_limit'] ?? 200),
            'monthly_used' => $monthlyUsed,
            'daily_credits_allowance' => (int) ($lim['daily_credits_allowance'] ?? 25),
            'monthly_credits_allowance' => (int) ($lim['monthly_credits_allowance'] ?? 200),
            'remaining_credits' => (int) ($lim['remaining_credits'] ?? 0),
            'max_images_per_request' => (int) ($lim['max_images_per_request'] ?? 2),
        ];
    }

    return $out;
}

/**
 * @return bool true if handled
 */
function souq_gemini_dispatch(PDO $pdo, string $uri, string $method, string $storeId, array $input): bool
{
    if (!str_starts_with($uri, '/master/gemini')) {
        return false;
    }

    souq_gemini_ensure_tables($pdo);

    $portal = strtolower(trim((string) ($_SERVER['HTTP_X_PORTAL'] ?? '')));
    if ($portal !== 'master') {
        http_response_code(403);
        echo json_encode(['message' => 'Master portal required.']);

        return true;
    }
    if (!function_exists('souq_require_master_bearer_ops')) {
        require_once __DIR__ . '/master_phase1_ops.php';
    }
    if (!souq_require_master_bearer_ops($pdo)) {
        return true;
    }

    if ($uri === '/master/gemini/settings' && $method === 'GET') {
        $bundle = souq_gemini_load_bundle($pdo);
        $key = souq_gemini_raw_key($pdo);
        $provider = $bundle['provider'];
        if ($key === '') {
            $provider['status'] = $provider['status'] ?? 'disabled';
            if (($provider['connection_status'] ?? '') === 'connected') {
                $provider['connection_status'] = 'untested';
            }
        }
        echo json_encode([
            'provider' => $provider,
            'api_key' => souq_gemini_mask_key($key),
            'config' => $bundle['config'],
        ], JSON_UNESCAPED_UNICODE);

        return true;
    }

    if ($uri === '/master/gemini/settings' && $method === 'POST') {
        $bundle = souq_gemini_load_bundle($pdo);
        $provider = $bundle['provider'];
        $config = $bundle['config'];
        if (isset($input['provider_name'])) {
            $provider['name'] = trim((string) $input['provider_name']);
        }
        if (isset($input['status']) && in_array($input['status'], ['active', 'disabled', 'maintenance'], true)) {
            $provider['status'] = $input['status'];
        }
        if (isset($input['api_endpoint'])) {
            $provider['api_endpoint'] = trim((string) $input['api_endpoint']);
        }
        $boolKeys = [
            'enabled', 'feature_text_to_image', 'feature_image_to_image', 'feature_product_photography',
            'feature_background_replacement', 'feature_lifestyle_scenes', 'feature_promotional_banners',
            'feature_social_creatives', 'feature_product_variations', 'all_merchants_enabled',
            'retry_enabled', 'provider_fallback_enabled', 'failure_alerts_enabled', 'global_maintenance_mode',
        ];
        foreach ($boolKeys as $bk) {
            if (array_key_exists($bk, $input)) {
                $config[$bk] = !empty($input[$bk]);
            }
        }
        $strKeys = [
            'default_model', 'default_text_model', 'default_image_model', 'default_language',
            'default_image_quality', 'default_aspect_ratio', 'max_image_resolution',
            'default_generation_mode', 'output_format', 'storage_location', 'fallback_model', 'notes',
        ];
        foreach ($strKeys as $sk) {
            if (array_key_exists($sk, $input)) {
                $config[$sk] = $input[$sk];
            }
        }
        $intKeys = [
            'compression_quality', 'max_upload_size_mb', 'default_daily_image_limit', 'default_monthly_image_limit',
            'default_daily_credit_allowance', 'default_monthly_credit_allowance', 'max_images_per_request',
            'api_timeout_seconds', 'max_retries', 'request_concurrency_limit', 'rate_limit_per_minute',
        ];
        foreach ($intKeys as $ik) {
            if (array_key_exists($ik, $input)) {
                $config[$ik] = (int) $input[$ik];
            }
        }
        if (array_key_exists('monthly_spending_limit_usd', $input)) {
            $config['monthly_spending_limit_usd'] = (float) $input['monthly_spending_limit_usd'];
        }
        if (isset($input['allowed_aspect_ratios']) && is_array($input['allowed_aspect_ratios'])) {
            $config['allowed_aspect_ratios'] = array_values($input['allowed_aspect_ratios']);
        }
        souq_gemini_save_bundle($pdo, $provider, $config);
        echo json_encode([
            'ok' => true,
            'message' => 'Gemini settings saved successfully.',
            'config' => $config,
            'provider' => $provider,
        ], JSON_UNESCAPED_UNICODE);

        return true;
    }

    if ($uri === '/master/gemini/test-connection' && $method === 'POST') {
        $res = souq_gemini_test_live($pdo);
        $bundle = souq_gemini_load_bundle($pdo);
        $provider = $bundle['provider'];
        $provider['connection_status'] = $res['ok'] ? 'connected' : 'failed';
        $provider['last_connection_test_at'] = $res['tested_at'];
        $provider['last_connection_error'] = $res['ok'] ? null : ($res['message'] ?? 'failed');
        souq_gemini_save_bundle($pdo, $provider, $bundle['config']);
        echo json_encode($res, JSON_UNESCAPED_UNICODE);

        return true;
    }

    if ($uri === '/master/gemini/api-key' && $method === 'POST') {
        $key = trim((string) ($input['api_key'] ?? ''));
        if ($key === '' || strlen($key) < 20) {
            http_response_code(422);
            echo json_encode(['message' => 'Valid Gemini API key required.']);

            return true;
        }
        $bundle = souq_gemini_load_bundle($pdo);
        souq_gemini_save_bundle($pdo, $bundle['provider'], $bundle['config'], $key);
        $test = souq_gemini_test_live($pdo);
        $provider = $bundle['provider'];
        $provider['connection_status'] = $test['ok'] ? 'connected' : 'failed';
        $provider['last_connection_test_at'] = $test['tested_at'];
        $provider['last_connection_error'] = $test['ok'] ? null : ($test['message'] ?? null);
        if ($test['ok']) {
            $bundle['config']['enabled'] = true;
            $provider['status'] = 'active';
        }
        souq_gemini_save_bundle($pdo, $provider, $bundle['config'], $key);
        echo json_encode([
            'ok' => true,
            'message' => 'API key updated.',
            'api_key' => souq_gemini_mask_key($key),
            'connection_test' => $test,
        ], JSON_UNESCAPED_UNICODE);

        return true;
    }

    if ($uri === '/master/gemini/models' && $method === 'GET') {
        $models = souq_gemini_official_models();
        echo json_encode(['models' => $models, 'count' => count($models)], JSON_UNESCAPED_UNICODE);

        return true;
    }

    if ($uri === '/master/gemini/models/refresh' && $method === 'POST') {
        $models = souq_gemini_official_models();
        echo json_encode(['ok' => true, 'models' => $models], JSON_UNESCAPED_UNICODE);

        return true;
    }

    if (preg_match('#^/master/gemini/models/([^/]+)$#', $uri, $mm) && $method === 'PUT') {
        $id = rawurldecode($mm[1]);
        $models = souq_gemini_official_models();
        $found = null;
        foreach ($models as $m) {
            if ($m['id'] === $id || $m['model_id'] === $id) {
                $found = array_merge($m, array_intersect_key($input, array_flip([
                    'is_enabled', 'is_default', 'priority', 'image_generation_price_usd',
                    'input_token_price_per_1m_usd', 'output_token_price_per_1m_usd',
                ])));
                break;
            }
        }
        if (!$found) {
            http_response_code(404);
            echo json_encode(['message' => 'Model not found.']);

            return true;
        }
        echo json_encode(['ok' => true, 'model' => $found], JSON_UNESCAPED_UNICODE);

        return true;
    }

    if ($uri === '/master/gemini/merchant-limits' && $method === 'GET') {
        $rows = souq_gemini_merchant_rows($pdo);
        echo json_encode(['merchants' => $rows, 'count' => count($rows)], JSON_UNESCAPED_UNICODE);

        return true;
    }

    if ($uri === '/master/gemini/merchant-limits' && $method === 'POST') {
        $sid = trim((string) ($input['store_id'] ?? ''));
        if ($sid === '') {
            http_response_code(422);
            echo json_encode(['message' => 'store_id required']);

            return true;
        }
        souq_gemini_merchant_rows($pdo); // ensure row
        $fields = [];
        $vals = [];
        foreach ([
            'ai_enabled' => 'bool',
            'is_paused' => 'bool',
            'pause_reason' => 'str',
            'daily_image_limit' => 'int',
            'monthly_image_limit' => 'int',
            'max_images_per_request' => 'int',
        ] as $k => $t) {
            if (!array_key_exists($k, $input)) {
                continue;
            }
            $fields[] = "$k=?";
            if ($t === 'bool') {
                $vals[] = !empty($input[$k]) ? 1 : 0;
            } elseif ($t === 'int') {
                $vals[] = (int) $input[$k];
            } else {
                $vals[] = $input[$k];
            }
        }
        if ($fields) {
            $fields[] = 'updated_at=?';
            $vals[] = date('Y-m-d H:i:s');
            $vals[] = $sid;
            $pdo->prepare('UPDATE gemini_merchant_limits SET ' . implode(',', $fields) . ' WHERE store_id=?')->execute($vals);
        }
        $st = $pdo->prepare('SELECT * FROM gemini_merchant_limits WHERE store_id=? LIMIT 1');
        $st->execute([$sid]);
        echo json_encode([
            'ok' => true,
            'message' => 'AI limits updated.',
            'limit' => $st->fetch(PDO::FETCH_ASSOC) ?: new stdClass(),
        ], JSON_UNESCAPED_UNICODE);

        return true;
    }

    if ($uri === '/master/gemini/merchant-credits/adjust' && $method === 'POST') {
        $sid = trim((string) ($input['store_id'] ?? ''));
        $amount = (int) ($input['amount'] ?? 0);
        $reason = trim((string) ($input['reason'] ?? ''));
        if ($sid === '' || $reason === '') {
            http_response_code(422);
            echo json_encode(['message' => 'store_id, amount, reason required']);

            return true;
        }
        souq_gemini_merchant_rows($pdo);
        $pdo->prepare('UPDATE gemini_merchant_limits SET remaining_credits = remaining_credits + ?, updated_at=? WHERE store_id=?')
            ->execute([$amount, date('Y-m-d H:i:s'), $sid]);
        $st = $pdo->prepare('SELECT * FROM gemini_merchant_limits WHERE store_id=? LIMIT 1');
        $st->execute([$sid]);
        $lim = $st->fetch(PDO::FETCH_ASSOC) ?: [];
        try {
            $pdo->prepare('INSERT INTO gemini_master_audit (id, action, meta_json, created_at) VALUES (?,?,?,NOW())')
                ->execute([souq_gemini_rid('aud'), 'credit_adjust', json_encode([
                    'store_id' => $sid,
                    'amount' => $amount,
                    'reason' => $reason,
                ], JSON_UNESCAPED_UNICODE)]);
        } catch (Throwable $e) {
        }
        echo json_encode([
            'ok' => true,
            'message' => 'Credits updated. New balance: ' . (int) ($lim['remaining_credits'] ?? 0),
            'limit' => $lim,
        ], JSON_UNESCAPED_UNICODE);

        return true;
    }

    if ($uri === '/master/gemini/pricing' && $method === 'GET') {
        $bundle = souq_gemini_load_bundle($pdo);
        $limit = (float) ($bundle['config']['monthly_spending_limit_usd'] ?? 100);
        echo json_encode([
            'currency' => 'USD',
            'models' => souq_gemini_official_models(),
            'monthly_spending_limit_usd' => $limit,
            'actual_spending_this_month_usd' => 0,
            'spending_percentage' => 0,
        ], JSON_UNESCAPED_UNICODE);

        return true;
    }

    if ($uri === '/master/gemini/analytics' && $method === 'GET') {
        echo json_encode([
            'cards' => [
                'total_generated_images' => 0,
                'total_api_requests' => 0,
                'successful_requests' => 0,
                'failed_requests' => 0,
                'total_input_tokens' => 0,
                'total_output_tokens' => 0,
                'estimated_api_cost_usd' => 0,
                'monthly_usage' => 0,
            ],
            'chart_daily' => [],
            'model_breakdown' => [],
            'filter_applied' => ['period' => $input['period'] ?? ($_GET['period'] ?? '30d')],
        ], JSON_UNESCAPED_UNICODE);

        return true;
    }

    if ($uri === '/master/gemini/logs' && $method === 'GET') {
        echo json_encode([
            'data' => [],
            'total' => 0,
            'current_page' => 1,
            'per_page' => 25,
        ], JSON_UNESCAPED_UNICODE);

        return true;
    }

    if ($uri === '/master/gemini/history' && $method === 'GET') {
        echo json_encode([
            'data' => [],
            'total' => 0,
        ], JSON_UNESCAPED_UNICODE);

        return true;
    }

    http_response_code(404);
    echo json_encode(['message' => 'Gemini master route not found', 'uri' => $uri]);

    return true;
}
