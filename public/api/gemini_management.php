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

    $pdo->exec(
        "CREATE TABLE IF NOT EXISTS `ai_api_packages` (
          `id` VARCHAR(64) PRIMARY KEY,
          `code` VARCHAR(24) NOT NULL,
          `sort_order` TINYINT UNSIGNED NOT NULL DEFAULT 1,
          `label_en` VARCHAR(120) NOT NULL,
          `label_ar` VARCHAR(120) NOT NULL,
          `includes_en` TEXT NULL,
          `includes_ar` TEXT NULL,
          `list_price_sar` DECIMAL(10,2) NOT NULL DEFAULT 0,
          `price_sar` DECIMAL(10,2) NOT NULL DEFAULT 0,
          `offer_enabled` TINYINT(1) NOT NULL DEFAULT 1,
          `offer_ends_at` TIMESTAMP NULL,
          `billing` VARCHAR(24) NOT NULL DEFAULT 'monthly',
          `currency` VARCHAR(8) NOT NULL DEFAULT 'SAR',
          `is_enabled` TINYINT(1) NOT NULL DEFAULT 1,
          `payment_enabled` TINYINT(1) NOT NULL DEFAULT 1,
          `sales_enabled` TINYINT(1) NOT NULL DEFAULT 1,
          `chat_messages` INT UNSIGNED NOT NULL DEFAULT 100,
          `image_quota` INT UNSIGNED NOT NULL DEFAULT 10,
          `video_quota` INT UNSIGNED NOT NULL DEFAULT 0,
          `text_tokens` INT UNSIGNED NOT NULL DEFAULT 100000,
          `auto_questions` INT UNSIGNED NOT NULL DEFAULT 20,
          `calling_minutes` INT UNSIGNED NOT NULL DEFAULT 0,
          `credits` INT UNSIGNED NOT NULL DEFAULT 0,
          `text_model` VARCHAR(80) NULL,
          `image_model` VARCHAR(80) NULL,
          `video_model` VARCHAR(80) NULL,
          `feat_chat` TINYINT(1) NOT NULL DEFAULT 1,
          `feat_customer_support` TINYINT(1) NOT NULL DEFAULT 0,
          `feat_images` TINYINT(1) NOT NULL DEFAULT 1,
          `feat_video` TINYINT(1) NOT NULL DEFAULT 0,
          `feat_voice` TINYINT(1) NOT NULL DEFAULT 0,
          `feat_video_coming_soon` TINYINT(1) NOT NULL DEFAULT 1,
          `feat_voice_coming_soon` TINYINT(1) NOT NULL DEFAULT 1,
          `feat_fix_assistant` TINYINT(1) NOT NULL DEFAULT 0,
          `feat_automation` TINYINT(1) NOT NULL DEFAULT 0,
          `feat_product_copy` TINYINT(1) NOT NULL DEFAULT 0,
          `expiry_days` INT UNSIGNED NOT NULL DEFAULT 30,
          `created_at` TIMESTAMP NULL,
          `updated_at` TIMESTAMP NULL,
          UNIQUE KEY `ai_api_packages_code_unique` (`code`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"
    );

    souq_gemini_ensure_package_offer_columns($pdo);
    souq_gemini_ensure_store_gates_table($pdo);
    souq_gemini_seed_api_packages($pdo);
}

function souq_gemini_ensure_package_offer_columns(PDO $pdo): void
{
    $cols = [];
    try {
        $cols = $pdo->query('SHOW COLUMNS FROM ai_api_packages')->fetchAll(PDO::FETCH_COLUMN) ?: [];
    } catch (Throwable $e) {
        return;
    }
    $add = [
        'list_price_sar' => "ALTER TABLE ai_api_packages ADD COLUMN `list_price_sar` DECIMAL(10,2) NOT NULL DEFAULT 0 AFTER `includes_ar`",
        'offer_enabled' => "ALTER TABLE ai_api_packages ADD COLUMN `offer_enabled` TINYINT(1) NOT NULL DEFAULT 1 AFTER `price_sar`",
        'offer_ends_at' => "ALTER TABLE ai_api_packages ADD COLUMN `offer_ends_at` TIMESTAMP NULL AFTER `offer_enabled`",
        'payment_enabled' => "ALTER TABLE ai_api_packages ADD COLUMN `payment_enabled` TINYINT(1) NOT NULL DEFAULT 1 AFTER `is_enabled`",
        'sales_enabled' => "ALTER TABLE ai_api_packages ADD COLUMN `sales_enabled` TINYINT(1) NOT NULL DEFAULT 1 AFTER `payment_enabled`",
        'feat_video_coming_soon' => "ALTER TABLE ai_api_packages ADD COLUMN `feat_video_coming_soon` TINYINT(1) NOT NULL DEFAULT 1 AFTER `feat_voice`",
        'feat_voice_coming_soon' => "ALTER TABLE ai_api_packages ADD COLUMN `feat_voice_coming_soon` TINYINT(1) NOT NULL DEFAULT 1 AFTER `feat_video_coming_soon`",
    ];
    foreach ($add as $col => $sql) {
        if (!in_array($col, $cols, true)) {
            try {
                $pdo->exec($sql);
            } catch (Throwable $e) {
                // ignore
            }
        }
    }
}

function souq_gemini_ensure_store_gates_table(PDO $pdo): void
{
    $pdo->exec(
        "CREATE TABLE IF NOT EXISTS `ai_api_store_gates` (
          `id` VARCHAR(64) PRIMARY KEY,
          `store_id` VARCHAR(64) NOT NULL,
          `packages_enabled` TINYINT(1) NOT NULL DEFAULT 1,
          `payment_enabled` TINYINT(1) NOT NULL DEFAULT 1,
          `ai_usage_enabled` TINYINT(1) NOT NULL DEFAULT 1,
          `disabled_reason` VARCHAR(255) NULL,
          `disabled_by` VARCHAR(64) NULL,
          `created_at` TIMESTAMP NULL,
          `updated_at` TIMESTAMP NULL,
          UNIQUE KEY `ai_api_store_gates_store_unique` (`store_id`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"
    );
}

function souq_gemini_default_api_packages(): array
{
    $ends = date('c', strtotime('+14 days'));

    return [
        [
            'id' => 'ai_basic', 'code' => 'basic', 'sort_order' => 1,
            'label_en' => 'AI Basic', 'label_ar' => 'الذكاء الأساسي',
            'includes_en' => 'Offer 70→50 SAR · 230 images · 3000 chat+bug fix · Video/Voice Coming Soon',
            'includes_ar' => 'عرض ٧٠←٥٠ ر.س · ٢٣٠ صورة · ٣٠٠٠ دردشة+إصلاح · فيديو/صوت قريباً',
            'list_price_sar' => 70, 'price_sar' => 50, 'offer_enabled' => 1, 'offer_ends_at' => $ends,
            'payment_enabled' => 1, 'sales_enabled' => 1,
            'chat_messages' => 3000, 'image_quota' => 230, 'video_quota' => 0,
            'text_tokens' => 2500000, 'auto_questions' => 100, 'calling_minutes' => 0, 'credits' => 3000,
            'text_model' => 'gemini-3.1-flash-lite', 'image_model' => 'gemini-3.1-flash-lite-image', 'video_model' => null,
            'feat_chat' => 1, 'feat_customer_support' => 0, 'feat_images' => 1, 'feat_video' => 0,
            'feat_voice' => 0, 'feat_video_coming_soon' => 1, 'feat_voice_coming_soon' => 1,
            'feat_fix_assistant' => 1, 'feat_automation' => 0, 'feat_product_copy' => 1,
            'expiry_days' => 30,
        ],
        [
            'id' => 'ai_pro', 'code' => 'pro', 'sort_order' => 2,
            'label_en' => 'AI Pro', 'label_ar' => 'الذكاء الاحترافي',
            'includes_en' => 'Offer 150→120 SAR · 550 images · 7200 chat+bug fix · Support · Automation · Soon',
            'includes_ar' => 'عرض ١٥٠←١٢٠ ر.س · ٥٥٠ صورة · ٧٢٠٠ دردشة+إصلاح · دعم · أتمتة · قريباً',
            'list_price_sar' => 150, 'price_sar' => 120, 'offer_enabled' => 1, 'offer_ends_at' => $ends,
            'payment_enabled' => 1, 'sales_enabled' => 1,
            'chat_messages' => 7200, 'image_quota' => 550, 'video_quota' => 0,
            'text_tokens' => 6000000, 'auto_questions' => 300, 'calling_minutes' => 0, 'credits' => 7200,
            'text_model' => 'gemini-3.1-flash-lite', 'image_model' => 'gemini-3.1-flash-lite-image', 'video_model' => null,
            'feat_chat' => 1, 'feat_customer_support' => 1, 'feat_images' => 1, 'feat_video' => 0,
            'feat_voice' => 0, 'feat_video_coming_soon' => 1, 'feat_voice_coming_soon' => 1,
            'feat_fix_assistant' => 1, 'feat_automation' => 1, 'feat_product_copy' => 1,
            'expiry_days' => 30,
        ],
        [
            'id' => 'ai_ultra', 'code' => 'ultra', 'sort_order' => 3,
            'label_en' => 'AI Ultra', 'label_ar' => 'الذكاء الفائق',
            'includes_en' => 'Offer 250→200 SAR · 920 images · 12000 chat+bug fix · Full tools · Coming Soon',
            'includes_ar' => 'عرض ٢٥٠←٢٠٠ ر.س · ٩٢٠ صورة · ١٢٠٠٠ دردشة+إصلاح · كل الأدوات · قريباً',
            'list_price_sar' => 250, 'price_sar' => 200, 'offer_enabled' => 1, 'offer_ends_at' => $ends,
            'payment_enabled' => 1, 'sales_enabled' => 1,
            'chat_messages' => 12000, 'image_quota' => 920, 'video_quota' => 0,
            'text_tokens' => 10000000, 'auto_questions' => 600, 'calling_minutes' => 0, 'credits' => 12000,
            'text_model' => 'gemini-3.1-flash-lite', 'image_model' => 'gemini-3.1-flash-lite-image', 'video_model' => null,
            'feat_chat' => 1, 'feat_customer_support' => 1, 'feat_images' => 1, 'feat_video' => 0,
            'feat_voice' => 0, 'feat_video_coming_soon' => 1, 'feat_voice_coming_soon' => 1,
            'feat_fix_assistant' => 1, 'feat_automation' => 1, 'feat_product_copy' => 1,
            'expiry_days' => 30,
        ],
    ];
}

function souq_gemini_seed_api_packages(PDO $pdo): void
{
    $now = souq_gemini_now();
    foreach (souq_gemini_default_api_packages() as $row) {
        $st = $pdo->prepare('SELECT id, price_sar, list_price_sar, label_en, video_quota, feat_voice, chat_messages, calling_minutes FROM ai_api_packages WHERE id = ? LIMIT 1');
        $st->execute([$row['id']]);
        $existing = $st->fetch(PDO::FETCH_ASSOC);
        if ($existing) {
            $oldPrice = (float) ($existing['price_sar'] ?? 0);
            $oldLabel = (string) ($existing['label_en'] ?? '');
            // Legacy flat prices / Starter·Growth·Enterprise labels → limited-offer ladder
            $needsSync = in_array($oldPrice, [99.0, 199.0, 249.0, 399.0, 499.0], true)
                || str_contains($oldLabel, 'Starter')
                || str_contains($oldLabel, 'Growth Pro')
                || str_contains($oldLabel, 'Enterprise')
                || ($row['id'] === 'ai_basic' && (
                    (int) ($existing['chat_messages'] ?? 0) < 2500
                    || (int) ($existing['calling_minutes'] ?? 0) > 0
                    || (int) ($existing['video_quota'] ?? 0) > 0
                    || !empty($existing['feat_voice'])
                ))
                || ($row['id'] === 'ai_pro' && $oldPrice >= 199)
                || ($row['id'] === 'ai_ultra' && ($oldPrice >= 399 || (int) ($existing['video_quota'] ?? 0) > 0));
            if ($needsSync) {
                $upd = $pdo->prepare(
                    'UPDATE ai_api_packages SET label_en=?, label_ar=?, includes_en=?, includes_ar=?,
                     list_price_sar=?, price_sar=?, offer_enabled=?, offer_ends_at=?, payment_enabled=?, sales_enabled=?,
                     chat_messages=?, image_quota=?, video_quota=?, text_tokens=?, auto_questions=?, calling_minutes=?, credits=?,
                     text_model=?, image_model=?, video_model=?,
                     feat_chat=?, feat_customer_support=?, feat_images=?, feat_video=?, feat_voice=?,
                     feat_video_coming_soon=?, feat_voice_coming_soon=?,
                     feat_fix_assistant=?, feat_automation=?, feat_product_copy=?,
                     expiry_days=?, updated_at=? WHERE id=?'
                );
                $upd->execute([
                    $row['label_en'], $row['label_ar'], $row['includes_en'], $row['includes_ar'],
                    $row['list_price_sar'], $row['price_sar'], $row['offer_enabled'], $row['offer_ends_at'],
                    $row['payment_enabled'], $row['sales_enabled'],
                    $row['chat_messages'], $row['image_quota'], $row['video_quota'], $row['text_tokens'],
                    $row['auto_questions'], $row['calling_minutes'], $row['credits'],
                    $row['text_model'], $row['image_model'], $row['video_model'],
                    $row['feat_chat'], $row['feat_customer_support'], $row['feat_images'], $row['feat_video'],
                    $row['feat_voice'], $row['feat_video_coming_soon'], $row['feat_voice_coming_soon'],
                    $row['feat_fix_assistant'], $row['feat_automation'], $row['feat_product_copy'],
                    $row['expiry_days'], $now, $row['id'],
                ]);
            }
            continue;
        }
        $ins = $pdo->prepare(
            'INSERT INTO ai_api_packages
            (id, code, sort_order, label_en, label_ar, includes_en, includes_ar,
             list_price_sar, price_sar, offer_enabled, offer_ends_at, billing, currency, is_enabled, payment_enabled, sales_enabled,
             chat_messages, image_quota, video_quota, text_tokens, auto_questions, calling_minutes, credits,
             text_model, image_model, video_model,
             feat_chat, feat_customer_support, feat_images, feat_video, feat_voice,
             feat_video_coming_soon, feat_voice_coming_soon,
             feat_fix_assistant, feat_automation, feat_product_copy,
             expiry_days, created_at, updated_at)
             VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)'
        );
        $ins->execute([
            $row['id'], $row['code'], $row['sort_order'], $row['label_en'], $row['label_ar'],
            $row['includes_en'], $row['includes_ar'],
            $row['list_price_sar'], $row['price_sar'], $row['offer_enabled'], $row['offer_ends_at'],
            'monthly', 'SAR', 1, $row['payment_enabled'], $row['sales_enabled'],
            $row['chat_messages'], $row['image_quota'], $row['video_quota'], $row['text_tokens'],
            $row['auto_questions'], $row['calling_minutes'], $row['credits'],
            $row['text_model'], $row['image_model'], $row['video_model'],
            $row['feat_chat'], $row['feat_customer_support'], $row['feat_images'], $row['feat_video'],
            $row['feat_voice'], $row['feat_video_coming_soon'], $row['feat_voice_coming_soon'],
            $row['feat_fix_assistant'], $row['feat_automation'], $row['feat_product_copy'],
            $row['expiry_days'], $now, $now,
        ]);
    }
    // Hide legacy Starter/Growth/Enterprise SKUs so UI only shows Basic/Pro/Ultra.
    try {
        $pdo->exec(
            "UPDATE ai_api_packages SET is_enabled=0, sales_enabled=0, payment_enabled=0, updated_at=NOW()
             WHERE id IN ('ai_low','ai_medium','ai_high','ai_starter','ai_growth_pro','ai_enterprise')"
        );
    } catch (Throwable $e) {
        // ignore
    }
}

function souq_gemini_effective_price_sar(array $r): float
{
    $list = (float) ($r['list_price_sar'] ?? $r['price_sar'] ?? 0);
    $offer = (float) ($r['price_sar'] ?? $list);
    $enabled = !empty($r['offer_enabled']);
    $ends = $r['offer_ends_at'] ?? null;
    $active = $enabled;
    if ($ends) {
        $ts = strtotime((string) $ends);
        if ($ts !== false) {
            $active = $active && $ts > time();
        }
    }

    return $active && $offer > 0 ? $offer : ($list > 0 ? $list : $offer);
}

function souq_gemini_package_row_to_array(array $r): array
{
    $list = (float) ($r['list_price_sar'] ?? $r['price_sar'] ?? 0);
    $price = (float) ($r['price_sar'] ?? 0);
    $effective = souq_gemini_effective_price_sar($r);
    $offerActive = $effective < $list && !empty($r['offer_enabled']);

    return [
        'id' => $r['id'],
        'code' => $r['code'],
        'level' => $r['code'] === 'basic' ? 'low' : ($r['code'] === 'ultra' ? 'high' : 'medium'),
        'label_en' => $r['label_en'],
        'label_ar' => $r['label_ar'],
        'includes_en' => $r['includes_en'] ?? '',
        'includes_ar' => $r['includes_ar'] ?? '',
        'list_price_sar' => $list > 0 ? $list : $price,
        'price_sar' => $price,
        'effective_price_sar' => $effective,
        'offer_enabled' => array_key_exists('offer_enabled', $r) ? !empty($r['offer_enabled']) : true,
        'offer_ends_at' => !empty($r['offer_ends_at']) ? date('c', strtotime((string) $r['offer_ends_at'])) : null,
        'offer_active' => $offerActive,
        'billing' => $r['billing'] ?? 'monthly',
        'currency' => $r['currency'] ?? 'SAR',
        'is_enabled' => !empty($r['is_enabled']),
        'payment_enabled' => array_key_exists('payment_enabled', $r) ? !empty($r['payment_enabled']) : true,
        'sales_enabled' => array_key_exists('sales_enabled', $r) ? !empty($r['sales_enabled']) : true,
        'chat_messages' => (int) $r['chat_messages'],
        'image_quota' => (int) $r['image_quota'],
        'video_quota' => (int) $r['video_quota'],
        'text_tokens' => (int) $r['text_tokens'],
        'auto_questions' => (int) $r['auto_questions'],
        'calling_minutes' => (int) $r['calling_minutes'],
        'credits' => (int) ($r['credits'] ?? 0),
        'text_model' => $r['text_model'] ?? null,
        'image_model' => $r['image_model'] ?? null,
        'video_model' => $r['video_model'] ?? null,
        'expiry_days' => (int) ($r['expiry_days'] ?? 30),
        'feat_chat' => !empty($r['feat_chat']),
        'feat_customer_support' => !empty($r['feat_customer_support']),
        'feat_images' => !empty($r['feat_images']),
        'feat_video' => !empty($r['feat_video']),
        'feat_voice' => !empty($r['feat_voice']),
        'feat_video_coming_soon' => array_key_exists('feat_video_coming_soon', $r) ? !empty($r['feat_video_coming_soon']) : true,
        'feat_voice_coming_soon' => array_key_exists('feat_voice_coming_soon', $r) ? !empty($r['feat_voice_coming_soon']) : true,
        'feat_fix_assistant' => !empty($r['feat_fix_assistant']),
        'feat_automation' => !empty($r['feat_automation']),
        'feat_product_copy' => !empty($r['feat_product_copy']),
        'features' => [
            'chat' => !empty($r['feat_chat']),
            'customer_support' => !empty($r['feat_customer_support']),
            'images' => !empty($r['feat_images']),
            'video' => !empty($r['feat_video']),
            'voice' => !empty($r['feat_voice']),
            'fix_assistant' => !empty($r['feat_fix_assistant']),
            'automation' => !empty($r['feat_automation']),
            'product_copy' => !empty($r['feat_product_copy']),
        ],
        'coming_soon' => [
            'video' => array_key_exists('feat_video_coming_soon', $r) ? !empty($r['feat_video_coming_soon']) : true,
            'voice' => array_key_exists('feat_voice_coming_soon', $r) ? !empty($r['feat_voice_coming_soon']) : true,
            'more' => true,
        ],
        'sort_order' => (int) ($r['sort_order'] ?? 1),
    ];
}

/** @return list<array<string,mixed>> */
function souq_gemini_list_api_packages(PDO $pdo): array
{
    souq_gemini_ensure_tables($pdo);
    $rows = $pdo->query('SELECT * FROM ai_api_packages ORDER BY sort_order ASC')->fetchAll(PDO::FETCH_ASSOC) ?: [];
    if (!$rows) {
        return array_map('souq_gemini_package_row_to_array', souq_gemini_default_api_packages());
    }

    return array_map('souq_gemini_package_row_to_array', $rows);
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
        'default_text_model' => 'gemini-3.5-flash-lite',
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
        if (!function_exists('souq_ai_sell_list')) {
            require_once __DIR__ . '/ai_model_sell.php';
        }
        $models = function_exists('souq_ai_sell_list') ? souq_ai_sell_list($pdo) : souq_gemini_official_models();
        if (!function_exists('souq_openai_sell_settings')) {
            require_once __DIR__ . '/souq_price_catalog.php';
        }
        echo json_encode([
            'models' => $models,
            'count' => count($models),
            'openai_ready' => function_exists('souq_ai_openai_key_ready') ? souq_ai_openai_key_ready() : false,
            'openai_sell' => function_exists('souq_openai_sell_settings') ? souq_openai_sell_settings($pdo) : ['margin_pct' => null, 'usd_to_sar' => null],
        ], JSON_UNESCAPED_UNICODE);

        return true;
    }

    if ($uri === '/master/gemini/models/refresh' && $method === 'POST') {
        if (!function_exists('souq_ai_sell_list')) {
            require_once __DIR__ . '/ai_model_sell.php';
        }
        $models = function_exists('souq_ai_sell_list') ? souq_ai_sell_list($pdo) : souq_gemini_official_models();
        echo json_encode(['ok' => true, 'models' => $models], JSON_UNESCAPED_UNICODE);

        return true;
    }

    if (preg_match('#^/master/gemini/models/([^/]+)$#', $uri, $mm) && $method === 'PUT') {
        $id = rawurldecode($mm[1]);
        if (!function_exists('souq_ai_sell_update')) {
            require_once __DIR__ . '/ai_model_sell.php';
        }
        $found = function_exists('souq_ai_sell_update') ? souq_ai_sell_update($pdo, $id, $input) : null;
        if (!$found) {
            http_response_code(404);
            echo json_encode(['message' => 'Model not found.']);

            return true;
        }
        echo json_encode(['ok' => true, 'model' => $found], JSON_UNESCAPED_UNICODE);

        return true;
    }

    if ($uri === '/master/gemini/model-unlocks' && $method === 'GET') {
        if (!function_exists('souq_ai_sell_ensure_tables')) {
            require_once __DIR__ . '/ai_model_sell.php';
        }
        souq_ai_sell_ensure_tables($pdo);
        $rows = [];
        try {
            $st = $pdo->query("SELECT * FROM store_ai_payments WHERE package_id LIKE 'model:%' ORDER BY created_at DESC LIMIT 80");
            $rows = $st ? ($st->fetchAll(PDO::FETCH_ASSOC) ?: []) : [];
        } catch (Throwable $e) {
            $rows = [];
        }
        echo json_encode(['ok' => true, 'data' => $rows, 'count' => count($rows)], JSON_UNESCAPED_UNICODE);

        return true;
    }

    if (preg_match('#^/master/gemini/model-unlocks/([^/]+)/approve$#', $uri, $um) && $method === 'POST') {
        if (!function_exists('souq_ai_unlock_store_model')) {
            require_once __DIR__ . '/ai_model_sell.php';
        }
        $payId = rawurldecode($um[1]);
        try {
            $st = $pdo->prepare('SELECT * FROM store_ai_payments WHERE id = ? LIMIT 1');
            $st->execute([$payId]);
            $pay = $st->fetch(PDO::FETCH_ASSOC);
        } catch (Throwable $e) {
            $pay = false;
        }
        if (!$pay || !str_starts_with((string) ($pay['package_id'] ?? ''), 'model:')) {
            http_response_code(404);
            echo json_encode(['ok' => false, 'message' => 'Model payment not found.']);

            return true;
        }
        $modelId = substr((string) $pay['package_id'], 6);
        $pdo->prepare("UPDATE store_ai_payments SET status='approved', reviewed_at=NOW(), reviewed_by='Master Admin', notes=COALESCE(notes,'Master approved model unlock') WHERE id=?")
            ->execute([$payId]);
        souq_ai_unlock_store_model($pdo, (string) $pay['store_id'], $modelId, $payId);
        echo json_encode(['ok' => true, 'store_id' => $pay['store_id'], 'model_id' => $modelId], JSON_UNESCAPED_UNICODE);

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
            'packages' => souq_gemini_list_api_packages($pdo),
        ], JSON_UNESCAPED_UNICODE);

        return true;
    }

    if ($uri === '/master/gemini/addon-prices' && $method === 'GET') {
        if (!function_exists('souq_mp_addons_catalog')) {
            require_once __DIR__ . '/souq_marketplace.php';
        }
        if (!function_exists('souq_addon_catalog_with_prices')) {
            require_once __DIR__ . '/souq_price_catalog.php';
        }
        $GLOBALS['souq_price_pdo'] = $pdo;
        $addons = [];
        foreach (souq_addon_catalog_with_prices($pdo, souq_mp_addons_catalog()) as $row) {
            if (in_array((string) ($row['id'] ?? ''), ['addon-ai-calling', 'addon-ai-video'], true)) {
                $addons[] = $row;
            }
        }
        echo json_encode(['ok' => true, 'addons' => $addons], JSON_UNESCAPED_UNICODE);

        return true;
    }

    if (preg_match('#^/master/gemini/addon-prices/([^/]+)$#', $uri, $ap) && $method === 'PUT') {
        $id = rawurldecode($ap[1]);
        if (!in_array($id, ['addon-ai-calling', 'addon-ai-video'], true)) {
            http_response_code(422);
            echo json_encode(['message' => 'Only calling and video addons are priced here.']);

            return true;
        }
        if (!function_exists('souq_addon_price_save')) {
            require_once __DIR__ . '/souq_price_catalog.php';
        }
        souq_addon_price_save($pdo, $id, (float) ($input['price_sar'] ?? 0));
        $uri = '/master/gemini/addon-prices';
        $method = 'GET';

        return souq_gemini_dispatch($pdo, $uri, $method, $storeId, $input);
    }

    if ($uri === '/master/gemini/openai-sell' && $method === 'GET') {
        if (!function_exists('souq_openai_sell_settings')) {
            require_once __DIR__ . '/souq_price_catalog.php';
        }
        echo json_encode(['ok' => true, 'openai_sell' => souq_openai_sell_settings($pdo)], JSON_UNESCAPED_UNICODE);

        return true;
    }

    if ($uri === '/master/gemini/openai-sell' && $method === 'PUT') {
        if (!function_exists('souq_openai_sell_settings_save')) {
            require_once __DIR__ . '/souq_price_catalog.php';
        }
        $margin = array_key_exists('margin_pct', $input) && $input['margin_pct'] !== null && $input['margin_pct'] !== ''
            ? (float) $input['margin_pct']
            : null;
        $fx = array_key_exists('usd_to_sar', $input) && $input['usd_to_sar'] !== null && $input['usd_to_sar'] !== ''
            ? (float) $input['usd_to_sar']
            : null;
        echo json_encode(['ok' => true, 'openai_sell' => souq_openai_sell_settings_save($pdo, $margin, $fx)], JSON_UNESCAPED_UNICODE);

        return true;
    }

    if ($uri === '/master/gemini/packages' && $method === 'GET') {
        $pkgs = souq_gemini_list_api_packages($pdo);
        echo json_encode([
            'ok' => true,
            'packages' => $pkgs,
            'count' => count($pkgs),
            'master_only' => true,
        ], JSON_UNESCAPED_UNICODE);

        return true;
    }

    if ($uri === '/master/gemini/store-gates' && $method === 'GET') {
        souq_gemini_ensure_tables($pdo);
        $stores = [];
        try {
            $stores = $pdo->query('SELECT id, name FROM stores ORDER BY name ASC')->fetchAll(PDO::FETCH_ASSOC) ?: [];
        } catch (Throwable $e) {
            $stores = [];
        }
        $gates = [];
        foreach ($stores as $s) {
            $sid = (string) $s['id'];
            $st = $pdo->prepare('SELECT * FROM ai_api_store_gates WHERE store_id = ? LIMIT 1');
            $st->execute([$sid]);
            $g = $st->fetch(PDO::FETCH_ASSOC);
            $gates[] = [
                'store_id' => $sid,
                'store_name' => $s['name'] ?? $sid,
                'packages_enabled' => $g ? !empty($g['packages_enabled']) : true,
                'payment_enabled' => $g ? !empty($g['payment_enabled']) : true,
                'ai_usage_enabled' => $g ? !empty($g['ai_usage_enabled']) : true,
                'disabled_reason' => $g['disabled_reason'] ?? null,
            ];
        }
        echo json_encode(['ok' => true, 'gates' => $gates, 'count' => count($gates)], JSON_UNESCAPED_UNICODE);

        return true;
    }

    if ($uri === '/master/gemini/store-gates' && $method === 'POST') {
        souq_gemini_ensure_tables($pdo);
        $storeId = trim((string) ($input['store_id'] ?? ''));
        if ($storeId === '') {
            http_response_code(422);
            echo json_encode(['message' => 'store_id required']);

            return true;
        }
        $st = $pdo->prepare('SELECT * FROM ai_api_store_gates WHERE store_id = ? LIMIT 1');
        $st->execute([$storeId]);
        $existing = $st->fetch(PDO::FETCH_ASSOC);
        $pkgOn = array_key_exists('packages_enabled', $input) ? (!empty($input['packages_enabled']) ? 1 : 0) : ($existing ? (int) $existing['packages_enabled'] : 1);
        $payOn = array_key_exists('payment_enabled', $input) ? (!empty($input['payment_enabled']) ? 1 : 0) : ($existing ? (int) $existing['payment_enabled'] : 1);
        $useOn = array_key_exists('ai_usage_enabled', $input) ? (!empty($input['ai_usage_enabled']) ? 1 : 0) : ($existing ? (int) $existing['ai_usage_enabled'] : 1);
        $reason = array_key_exists('disabled_reason', $input) ? ($input['disabled_reason'] ?: null) : ($existing['disabled_reason'] ?? null);
        $now = souq_gemini_now();
        if ($existing) {
            $pdo->prepare('UPDATE ai_api_store_gates SET packages_enabled=?, payment_enabled=?, ai_usage_enabled=?, disabled_reason=?, updated_at=? WHERE store_id=?')
                ->execute([$pkgOn, $payOn, $useOn, $reason, $now, $storeId]);
        } else {
            $id = 'aigate-' . substr(bin2hex(random_bytes(8)), 0, 12);
            $pdo->prepare('INSERT INTO ai_api_store_gates (id, store_id, packages_enabled, payment_enabled, ai_usage_enabled, disabled_reason, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)')
                ->execute([$id, $storeId, $pkgOn, $payOn, $useOn, $reason, $now, $now]);
        }
        echo json_encode([
            'ok' => true,
            'message' => 'Store AI gate updated.',
            'gate' => [
                'store_id' => $storeId,
                'packages_enabled' => (bool) $pkgOn,
                'payment_enabled' => (bool) $payOn,
                'ai_usage_enabled' => (bool) $useOn,
                'disabled_reason' => $reason,
            ],
        ], JSON_UNESCAPED_UNICODE);

        return true;
    }

    if (preg_match('#^/master/gemini/packages/([^/]+)$#', $uri, $pm) && $method === 'PUT') {
        souq_gemini_ensure_tables($pdo);
        $pkgId = urldecode($pm[1]);
        $st = $pdo->prepare('SELECT * FROM ai_api_packages WHERE id = ? OR code = ? LIMIT 1');
        $st->execute([$pkgId, $pkgId]);
        $row = $st->fetch(PDO::FETCH_ASSOC);
        if (!$row) {
            http_response_code(404);
            echo json_encode(['message' => 'Package not found.']);

            return true;
        }
        $fields = [
            'label_en', 'label_ar', 'includes_en', 'includes_ar', 'billing',
            'text_model', 'image_model', 'video_model', 'offer_ends_at',
        ];
        $nums = [
            'list_price_sar', 'price_sar', 'chat_messages', 'image_quota', 'video_quota', 'text_tokens',
            'auto_questions', 'calling_minutes', 'credits', 'expiry_days', 'sort_order',
        ];
        $bools = [
            'is_enabled', 'offer_enabled', 'payment_enabled', 'sales_enabled',
            'feat_chat', 'feat_customer_support', 'feat_images', 'feat_video',
            'feat_voice', 'feat_video_coming_soon', 'feat_voice_coming_soon',
            'feat_fix_assistant', 'feat_automation', 'feat_product_copy',
        ];
        $sets = [];
        $vals = [];
        foreach ($fields as $f) {
            if (array_key_exists($f, $input)) {
                $sets[] = "`$f`=?";
                $vals[] = $input[$f];
            }
        }
        foreach ($nums as $f) {
            if (array_key_exists($f, $input)) {
                $sets[] = "`$f`=?";
                $vals[] = is_numeric($input[$f]) ? $input[$f] : 0;
            }
        }
        foreach ($bools as $f) {
            if (array_key_exists($f, $input)) {
                $sets[] = "`$f`=?";
                $vals[] = !empty($input[$f]) ? 1 : 0;
            }
        }
        if ($sets) {
            $sets[] = '`updated_at`=?';
            $vals[] = souq_gemini_now();
            $vals[] = $row['id'];
            $pdo->prepare('UPDATE ai_api_packages SET ' . implode(',', $sets) . ' WHERE id=?')->execute($vals);
        }
        $st2 = $pdo->prepare('SELECT * FROM ai_api_packages WHERE id = ? LIMIT 1');
        $st2->execute([$row['id']]);
        $fresh = $st2->fetch(PDO::FETCH_ASSOC) ?: $row;
        echo json_encode([
            'ok' => true,
            'message' => 'Package updated.',
            'package' => souq_gemini_package_row_to_array($fresh),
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

/**
 * Master Multi-Provider AI Hub — overview + stub keys (Grok/Cursor).
 * Keys never returned raw — masked / has_key only.
 *
 * @return bool true if handled
 */
function souq_ai_providers_dispatch(PDO $pdo, string $uri, string $method, string $storeId, array $input): bool
{
    if (!str_starts_with($uri, '/master/ai-providers')) {
        return false;
    }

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

    if (!function_exists('souq_openai_key_status')) {
        require_once __DIR__ . '/openai_management.php';
    }

    $mask = static function (string $raw): array {
        $raw = trim($raw);
        if ($raw === '') {
            return ['has_key' => false, 'masked' => '', 'preview' => 'Not Configured'];
        }
        $len = strlen($raw);
        $masked = $len <= 8
            ? str_repeat('*', $len)
            : substr($raw, 0, 3).str_repeat('*', max(4, $len - 7)).substr($raw, -4);

        return ['has_key' => true, 'masked' => $masked, 'preview' => $masked];
    };

    if ($uri === '/master/ai-providers/overview' && $method === 'GET') {
        souq_gemini_ensure_tables($pdo);
        $geminiKey = souq_gemini_raw_key($pdo);
        $geminiMasked = souq_gemini_mask_key($geminiKey);
        $openai = function_exists('souq_openai_key_status') ? souq_openai_key_status() : ['configured' => false, 'masked' => null];

        $env = function_exists('souq_load_root_env') ? souq_load_root_env() : [];
        $grokRaw = trim((string) ($env['GROK_API_KEY'] ?? getenv('GROK_API_KEY') ?: ''));
        $cursorRaw = trim((string) ($env['CURSOR_CLOUD_API_KEY'] ?? getenv('CURSOR_CLOUD_API_KEY') ?: ''));

        echo json_encode([
            'providers' => [
                [
                    'id' => 'gemini',
                    'name_en' => 'Google Gemini (AI Studio)',
                    'name_ar' => 'جوجل جيميني (AI Studio)',
                    'status' => !empty($geminiMasked['has_key']) ? 'configured' : 'missing',
                    'tier' => 'free_eligible',
                    'wired' => true,
                    'features' => ['chat', 'images', 'customer_support'],
                    'api_key' => $geminiMasked,
                    'settings_tab' => 'gemini-settings',
                    'note_en' => 'Free tier until Google/Master free window ends. Platform key for all stores.',
                    'note_ar' => 'طبقة مجانية حتى ينتهي عرض Google/الماستر. مفتاح واحد لكل المتاجر.',
                ],
                [
                    'id' => 'openai',
                    'name_en' => 'OpenAI (ChatGPT)',
                    'name_ar' => 'OpenAI (ChatGPT)',
                    'status' => !empty($openai['configured']) ? 'configured' : 'missing',
                    'tier' => 'paid',
                    'wired' => true,
                    'features' => ['chat', 'customer_support', 'product_copy'],
                    'api_key' => [
                        'has_key' => (bool) ($openai['configured'] ?? false),
                        'masked' => $openai['masked'] ?? '',
                        'preview' => $openai['masked'] ?? 'Not Configured',
                    ],
                    'settings_tab' => 'openai-ai',
                    'note_en' => 'Paid models — show real SAR package prices. Stores unlock via Master payment Done.',
                    'note_ar' => 'نماذج مدفوعة — أسعار ر.س الحقيقية. التفعيل بعد دفع الماستر.',
                ],
                [
                    'id' => 'grok',
                    'name_en' => 'Grok (xAI)',
                    'name_ar' => 'Grok (xAI)',
                    'status' => $grokRaw !== '' ? 'key_saved_unwired' : 'coming_soon',
                    'tier' => 'paid',
                    'wired' => false,
                    'features' => ['chat'],
                    'api_key' => array_merge(
                        $mask($grokRaw),
                        ['preview' => $grokRaw !== '' ? $mask($grokRaw)['masked'] : 'Coming Soon']
                    ),
                    'settings_tab' => null,
                    'note_en' => 'Coming Soon — catalog + price only until adapter is live. Never fake Connected.',
                    'note_ar' => 'قريباً — الكتالوج والسعر فقط حتى يربط المحوّل. بلا اتصال وهمي.',
                ],
                [
                    'id' => 'cursor_cloud',
                    'name_en' => 'Cursor Cloud',
                    'name_ar' => 'Cursor Cloud',
                    'status' => 'coming_soon',
                    'tier' => 'paid',
                    'wired' => false,
                    'features' => ['fix_assistant'],
                    'api_key' => array_merge($mask($cursorRaw), ['preview' => 'Coming Soon']),
                    'settings_tab' => null,
                    'note_en' => 'Coming Soon — Master vault stub only (not a merchant storefront API).',
                    'note_ar' => 'قريباً — خزنة الماستر فقط (ليست واجهة متجر للعملاء).',
                ],
            ],
            'free_gemini_active' => true,
            'policy_en' => 'Master holds all keys. Stores buy packages; Master marks payment Done to enable features + limits per store_id.',
            'policy_ar' => 'المفاتيح عند الماستر. المتجر يشتري الباقة؛ الماستر يؤكد الدفع لتفعيل الميزات والحدود لكل متجر.',
        ], JSON_UNESCAPED_UNICODE);

        return true;
    }

    if (preg_match('#^/master/ai-providers/(grok|cursor_cloud)/api-key$#', $uri, $pm) && $method === 'POST') {
        $provider = $pm[1];
        $key = trim((string) ($input['api_key'] ?? ''));
        if (strlen($key) < 8) {
            http_response_code(422);
            echo json_encode(['message' => 'Valid API key required.']);

            return true;
        }
        $envName = $provider === 'grok' ? 'GROK_API_KEY' : 'CURSOR_CLOUD_API_KEY';
        $candidates = [
            __DIR__ . '/.env',
            dirname(__DIR__) . '/.env',
            dirname(__DIR__, 2) . '/.env',
        ];
        $written = false;
        foreach ($candidates as $path) {
            if (!is_file($path) || !is_writable($path)) {
                continue;
            }
            $content = (string) file_get_contents($path);
            if (preg_match('/^'.preg_quote($envName, '/').'=/m', $content)) {
                $content = preg_replace('/^'.preg_quote($envName, '/').'=.*/m', $envName.'='.$key, $content);
            } else {
                $content = rtrim($content)."\n{$envName}={$key}\n";
            }
            file_put_contents($path, $content);
            $written = true;
            break;
        }
        echo json_encode([
            'ok' => true,
            'message' => $written
                ? 'Key saved for future wiring. Provider stays Coming Soon until adapter is enabled.'
                : 'Key accepted in-memory only (.env not writable). Provider stays Coming Soon.',
            'provider' => $provider,
            'wired' => false,
            'status' => 'coming_soon',
        ], JSON_UNESCAPED_UNICODE);

        return true;
    }

    http_response_code(404);
    echo json_encode(['message' => 'AI providers route not found', 'uri' => $uri]);

    return true;
}
