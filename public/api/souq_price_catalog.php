<?php
/**
 * Master-owned price lists: store plans, AI packages, calling/video addons, OpenAI cost+margin.
 * Onboarding + AI surfaces read the same saved rows. Zero mock — missing Master margin/FX stays pending.
 */

function souq_price_ensure_tables(PDO $pdo): void
{
    if ((string) $pdo->getAttribute(PDO::ATTR_DRIVER_NAME) !== 'mysql') {
        return;
    }
    $pdo->exec(
        "CREATE TABLE IF NOT EXISTS `souq_addon_prices` (
          `id` VARCHAR(64) PRIMARY KEY,
          `price_sar` DECIMAL(10,2) NOT NULL,
          `updated_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"
    );
    $pdo->exec(
        "CREATE TABLE IF NOT EXISTS `openai_sell_settings` (
          `id` VARCHAR(32) PRIMARY KEY,
          `margin_pct` DECIMAL(8,2) NULL,
          `usd_to_sar` DECIMAL(10,4) NULL,
          `updated_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"
    );
    try {
        $pdo->exec('ALTER TABLE store_ai_trial_usages ADD COLUMN basic_granted_at DATETIME NULL');
    } catch (Throwable $e) {
        // column may already exist
    }
}

/** @return array<string, float> */
function souq_addon_price_map(PDO $pdo): array
{
    try {
        souq_price_ensure_tables($pdo);
        $rows = $pdo->query('SELECT id, price_sar FROM souq_addon_prices')->fetchAll(PDO::FETCH_ASSOC) ?: [];
        $out = [];
        foreach ($rows as $row) {
            $id = (string) ($row['id'] ?? '');
            if ($id !== '' && is_numeric($row['price_sar'] ?? null)) {
                $out[$id] = (float) $row['price_sar'];
            }
        }

        return $out;
    } catch (Throwable $e) {
        return [];
    }
}

/**
 * @param  list<array<string, mixed>>  $catalog
 * @return list<array<string, mixed>>
 */
function souq_addon_catalog_with_prices(PDO $pdo, array $catalog): array
{
    $map = souq_addon_price_map($pdo);
    foreach ($catalog as &$row) {
        $id = (string) ($row['id'] ?? '');
        if ($id !== '' && array_key_exists($id, $map)) {
            $row['price_sar'] = $map[$id];
        }
    }
    unset($row);

    return $catalog;
}

function souq_addon_price_save(PDO $pdo, string $id, float $price): void
{
    souq_price_ensure_tables($pdo);
    $st = $pdo->prepare('INSERT INTO souq_addon_prices (id, price_sar, updated_at) VALUES (?,?,NOW()) ON DUPLICATE KEY UPDATE price_sar=VALUES(price_sar), updated_at=NOW()');
    $st->execute([$id, max(0, $price)]);
}

/** @return array{margin_pct: float|null, usd_to_sar: float|null} */
function souq_openai_sell_settings(PDO $pdo): array
{
    try {
        souq_price_ensure_tables($pdo);
        $st = $pdo->query("SELECT margin_pct, usd_to_sar FROM openai_sell_settings WHERE id = 'global' LIMIT 1");
        $row = $st ? $st->fetch(PDO::FETCH_ASSOC) : false;
        if (!$row) {
            return ['margin_pct' => null, 'usd_to_sar' => null];
        }

        return [
            'margin_pct' => ($row['margin_pct'] === null || $row['margin_pct'] === '') ? null : (float) $row['margin_pct'],
            'usd_to_sar' => ($row['usd_to_sar'] === null || $row['usd_to_sar'] === '') ? null : (float) $row['usd_to_sar'],
        ];
    } catch (Throwable $e) {
        return ['margin_pct' => null, 'usd_to_sar' => null];
    }
}

function souq_openai_sell_settings_save(PDO $pdo, ?float $marginPct, ?float $usdToSar): array
{
    souq_price_ensure_tables($pdo);
    $st = $pdo->prepare("INSERT INTO openai_sell_settings (id, margin_pct, usd_to_sar, updated_at) VALUES ('global', ?, ?, NOW()) ON DUPLICATE KEY UPDATE margin_pct=VALUES(margin_pct), usd_to_sar=VALUES(usd_to_sar), updated_at=NOW()");
    $st->execute([$marginPct, $usdToSar]);

    return souq_openai_sell_settings($pdo);
}

/**
 * @return array<string, array<string, mixed>>
 */
function souq_openai_pricing_map(PDO $pdo): array
{
    try {
        if (!function_exists('souq_openai_ensure_tables')) {
            require_once __DIR__ . '/openai_management.php';
        }
        if (function_exists('souq_openai_ensure_tables')) {
            souq_openai_ensure_tables($pdo);
        }
        $rows = $pdo->query('SELECT model, modality, input_per_1m_usd, output_per_1m_usd, image_per_unit_usd FROM openai_model_pricings WHERE active = 1')->fetchAll(PDO::FETCH_ASSOC) ?: [];
        $out = [];
        foreach ($rows as $row) {
            $key = strtolower((string) $row['model']) . '|' . strtolower((string) $row['modality']);
            $out[$key] = $row;
        }

        return $out;
    } catch (Throwable $e) {
        return [];
    }
}

/**
 * @param  list<array<string, mixed>>  $models
 * @return list<array<string, mixed>>
 */
function souq_attach_openai_cost_margin(PDO $pdo, array $models): array
{
    $settings = souq_openai_sell_settings($pdo);
    $pricing = souq_openai_pricing_map($pdo);
    $margin = $settings['margin_pct'];
    $fx = $settings['usd_to_sar'];
    foreach ($models as &$row) {
        $provider = strtolower((string) ($row['provider'] ?? $row['provider_id'] ?? ''));
        if (!str_contains($provider, 'openai')) {
            continue;
        }
        $modelId = (string) ($row['model_id'] ?? $row['id'] ?? '');
        $modality = !empty($row['supports_image_generation']) || (($row['modality'] ?? '') === 'image') ? 'image' : 'text';
        $hit = $pricing[strtolower($modelId) . '|' . $modality] ?? null;
        $costUsd = null;
        if (is_array($hit)) {
            if ($modality === 'image' && $hit['image_per_unit_usd'] !== null && $hit['image_per_unit_usd'] !== '') {
                $costUsd = (float) $hit['image_per_unit_usd'];
            } elseif ($modality === 'text') {
                $costUsd = (float) ($hit['input_per_1m_usd'] ?? 0) + (float) ($hit['output_per_1m_usd'] ?? 0);
            }
        }
        $computed = null;
        if ($costUsd !== null && $margin !== null && $fx !== null && $fx > 0) {
            $computed = round($costUsd * $fx * (1 + ($margin / 100)), 2);
        }
        $row['provider_cost_usd'] = $costUsd;
        $row['provider_cost_unit'] = $modality === 'image' ? 'per_image' : 'per_1m_tokens_in_out';
        $row['margin_pct'] = $margin;
        $row['usd_to_sar'] = $fx;
        $row['computed_sell_sar'] = $computed;
        if (($row['sell_price_sar'] === null || (float) $row['sell_price_sar'] < 1) && $computed !== null && $computed >= 1 && empty($row['is_free'])) {
            $row['sell_price_sar'] = $computed;
            $row['sell_price_source'] = 'cost_plus_margin';
        } else {
            $row['sell_price_source'] = !empty($row['is_free']) ? 'free' : (($row['sell_price_sar'] !== null && (float) $row['sell_price_sar'] >= 1) ? 'master' : 'pending');
        }
    }
    unset($row);

    return $models;
}

/**
 * @param  list<array<string, mixed>>  $catalog
 * @return list<array<string, mixed>>
 */
function souq_plans_overlay_db(PDO $pdo, array $catalog): array
{
    try {
        if (function_exists('souq_heal_premium_plan_price')) {
            souq_heal_premium_plan_price($pdo);
        }
        $rows = $pdo->query('SELECT id, code, name, name_ar, price_sar FROM plans')->fetchAll(PDO::FETCH_ASSOC) ?: [];
        $byCode = [];
        foreach ($rows as $row) {
            $code = strtolower((string) ($row['code'] ?? ''));
            if ($code === '' && !empty($row['id'])) {
                $code = preg_replace('/^plan-/', '', strtolower((string) $row['id'])) ?: '';
            }
            if ($code !== '') {
                $byCode[$code] = $row;
            }
        }
        foreach ($catalog as &$plan) {
            $code = strtolower((string) ($plan['code'] ?? ''));
            if ($code === '' || !isset($byCode[$code])) {
                continue;
            }
            $db = $byCode[$code];
            if (isset($db['price_sar']) && is_numeric($db['price_sar'])) {
                $price = (float) $db['price_sar'];
                if ($code === 'premium' && (int) $price === 500) {
                    $price = 600;
                }
                $plan['price_sar'] = $price;
            }
            if (!empty($db['name'])) {
                $plan['name'] = $db['name'];
            }
            if (!empty($db['name_ar'])) {
                $plan['name_ar'] = $db['name_ar'];
            }
        }
        unset($plan);
    } catch (Throwable $e) {
        // keep catalog defaults
    }

    return $catalog;
}

/** @return array<string, mixed> */
function souq_ai_basic_package_row(PDO $pdo): array
{
    $fallback = [
        'id' => 'ai_basic',
        'image_quota' => 230,
        'chat_messages' => 3000,
        'text_tokens' => 2500000,
        'auto_questions' => 100,
        'expiry_days' => 30,
        'calling_minutes' => 0,
        'video_quota' => 0,
        'price_sar' => 50,
    ];
    try {
        if (!function_exists('souq_gemini_list_api_packages')) {
            require_once __DIR__ . '/gemini_management.php';
        }
        if (function_exists('souq_gemini_list_api_packages')) {
            foreach (souq_gemini_list_api_packages($pdo) as $pkg) {
                if (($pkg['id'] ?? '') === 'ai_basic') {
                    return array_merge($fallback, $pkg);
                }
            }
        }
    } catch (Throwable $e) {
        // fallback quotas from Master catalog defaults
    }

    return $fallback;
}

/**
 * New + old merchants: one-time AI Basic (images + chat). Calling/video stay addons.
 */
function souq_grant_basic_once(PDO $pdo, string $storeId): void
{
    $storeId = trim($storeId);
    if ($storeId === '') {
        return;
    }
    try {
        souq_price_ensure_tables($pdo);
        if (!function_exists('souq_openai_image_cfg')) {
            require_once __DIR__ . '/openai_management.php';
        }
        souq_openai_image_cfg($pdo, $storeId);
        souq_openai_text_cfg($pdo, $storeId);
        souq_openai_auto_cfg($pdo, $storeId);

        $trial = $pdo->prepare('SELECT * FROM store_ai_trial_usages WHERE store_id = ? LIMIT 1');
        $trial->execute([$storeId]);
        $trialRow = $trial->fetch(PDO::FETCH_ASSOC) ?: null;
        if ($trialRow && !empty($trialRow['basic_granted_at'])) {
            return;
        }

        $img = $pdo->prepare('SELECT payment_status, usage_unlocked, usage_unlocked_until FROM store_openai_image_configs WHERE store_id = ? LIMIT 1');
        $img->execute([$storeId]);
        $imgRow = $img->fetch(PDO::FETCH_ASSOC) ?: [];
        $txt = $pdo->prepare('SELECT payment_status FROM store_openai_configs WHERE store_id = ? LIMIT 1');
        $txt->execute([$storeId]);
        $txtRow = $txt->fetch(PDO::FETCH_ASSOC) ?: [];
        $paid = in_array(strtolower((string) ($imgRow['payment_status'] ?? '')), ['paid'], true)
            || in_array(strtolower((string) ($txtRow['payment_status'] ?? '')), ['paid'], true);
        if ($paid) {
            $pdo->prepare('UPDATE store_ai_trial_usages SET basic_granted_at = COALESCE(basic_granted_at, NOW()), updated_at = NOW() WHERE store_id = ?')->execute([$storeId]);

            return;
        }

        $pkg = souq_ai_basic_package_row($pdo);
        $days = max(1, (int) ($pkg['expiry_days'] ?? 30));
        $until = date('Y-m-d H:i:s', strtotime('+' . $days . ' days'));
        $images = max(1, (int) ($pkg['image_quota'] ?? 230));
        $tokens = max(1000, (int) ($pkg['text_tokens'] ?? 2500000));
        $questions = max(1, (int) ($pkg['auto_questions'] ?? 100));

        $alreadyComped = in_array(strtolower((string) ($imgRow['payment_status'] ?? '')), ['comped'], true)
            && !empty($imgRow['usage_unlocked']);
        if (!$alreadyComped) {
            $pdo->prepare('UPDATE store_openai_image_configs SET enabled=1, usage_unlocked=1, payment_status=?, usage_unlocked_until=?, config_status=?, monthly_image_quota=GREATEST(COALESCE(monthly_image_quota,0),?), updated_at=NOW() WHERE store_id=?')
                ->execute(['comped', $until, 'active', $images, $storeId]);
            $pdo->prepare('UPDATE store_openai_configs SET enabled=1, usage_unlocked=1, payment_status=?, usage_unlocked_until=?, config_status=?, monthly_token_limit=GREATEST(COALESCE(monthly_token_limit,0),?), updated_at=NOW() WHERE store_id=?')
                ->execute(['comped', $until, 'active', $tokens, $storeId]);
            $pdo->prepare('UPDATE store_openai_automation_configs SET enabled=1, usage_unlocked=1, payment_status=?, usage_unlocked_until=?, config_status=?, monthly_question_quota=GREATEST(COALESCE(monthly_question_quota,0),?), updated_at=NOW() WHERE store_id=?')
                ->execute(['comped', $until, 'active', $questions, $storeId]);
        }

        if (!$trialRow) {
            $tid = 'aitrial-' . strtolower(bin2hex(random_bytes(6)));
            $pdo->prepare('INSERT INTO store_ai_trial_usages (id, store_id, trial_items_limit, trial_items_used, status, basic_granted_at) VALUES (?,?,?,?,?,NOW())')
                ->execute([$tid, $storeId, $images, 0, 'basic_granted']);
        } else {
            $pdo->prepare("UPDATE store_ai_trial_usages SET status='basic_granted', trial_items_limit=?, basic_granted_at=NOW(), updated_at=NOW() WHERE store_id=?")
                ->execute([$images, $storeId]);
        }
    } catch (Throwable $e) {
        // status still returns honest unlock state
    }
}

/** @return array<string, mixed> */
function souq_public_ai_price_list(PDO $pdo): array
{
    if (!function_exists('souq_gemini_list_api_packages')) {
        require_once __DIR__ . '/gemini_management.php';
    }
    if (!function_exists('souq_ai_sell_list')) {
        require_once __DIR__ . '/ai_model_sell.php';
    }
    if (!function_exists('souq_mp_addons_catalog')) {
        require_once __DIR__ . '/souq_marketplace.php';
    }
    $packages = function_exists('souq_gemini_list_api_packages') ? souq_gemini_list_api_packages($pdo) : [];
    $addons = [];
    if (function_exists('souq_mp_addons_catalog')) {
        foreach (souq_addon_catalog_with_prices($pdo, souq_mp_addons_catalog()) as $row) {
            if (in_array((string) ($row['id'] ?? ''), ['addon-ai-calling', 'addon-ai-video'], true)) {
                $addons[] = $row;
            }
        }
    }
    $models = function_exists('souq_ai_sell_list') ? souq_attach_openai_cost_margin($pdo, souq_ai_sell_list($pdo)) : [];
    $openai = array_values(array_filter($models, static fn ($m) => str_contains(strtolower((string) ($m['provider'] ?? '')), 'openai')));

    return [
        'packages' => $packages,
        'addons' => $addons,
        'openai_models' => $openai,
        'openai_sell' => souq_openai_sell_settings($pdo),
        'basic_grant' => ['one_time' => true, 'for' => 'new_and_old_merchants', 'package_id' => 'ai_basic', 'includes' => ['images', 'chat']],
        'currency' => 'SAR',
    ];
}
