<?php

/**
 * Master-owned AI model sell catalog.
 * Free/open: Gemini Flash Lite (text + image). Other Gemini + ChatGPT/OpenAI = extra SAR, Master price.
 * ChatGPT stays locked until a real OpenAI key exists. Pay-then-Master unlock. store_id isolated.
 */

function souq_ai_sell_defaults(): array
{
    return [
        [
            'id' => 'gemini-3.5-flash-lite',
            'model_id' => 'gemini-3.5-flash-lite',
            'provider_id' => 'provider-gemini',
            'provider' => 'gemini',
            'name_en' => 'Gemini Flash Lite',
            'name_ar' => 'جيميني فلاش لايت',
            'label_en' => 'Gemini Flash Lite',
            'label_ar' => 'جيميني فلاش لايت',
            'tier' => 'standard',
            'modality' => 'text',
            'supports_image_generation' => false,
            'is_free' => true,
            'is_enabled' => true,
            'sell_price_sar' => 0,
            'priority' => 1,
        ],
        [
            'id' => 'gemini-3.1-flash-lite-image',
            'model_id' => 'gemini-3.1-flash-lite-image',
            'provider_id' => 'provider-gemini',
            'provider' => 'gemini',
            'name_en' => 'Gemini Flash Lite Image',
            'name_ar' => 'جيميني فلاش لايت صورة',
            'label_en' => 'Gemini Flash Lite Image',
            'label_ar' => 'جيميني فلاش لايت صورة',
            'tier' => 'standard',
            'modality' => 'image',
            'supports_image_generation' => true,
            'is_free' => true,
            'is_enabled' => true,
            'sell_price_sar' => 0,
            'priority' => 2,
        ],
        [
            'id' => 'gemini-2.5-flash-image',
            'model_id' => 'gemini-2.5-flash-image',
            'provider_id' => 'provider-gemini',
            'provider' => 'gemini',
            'name_en' => 'Gemini 2.5 Flash Image',
            'name_ar' => 'جيميني ٢٫٥ فلاش صورة',
            'label_en' => 'Gemini 2.5 Flash Image',
            'label_ar' => 'جيميني ٢٫٥ فلاش صورة',
            'tier' => 'standard',
            'modality' => 'image',
            'supports_image_generation' => true,
            'is_free' => false,
            'is_enabled' => true,
            'sell_price_sar' => null,
            'priority' => 3,
        ],
        [
            'id' => 'gemini-3.1-flash-image',
            'model_id' => 'gemini-3.1-flash-image',
            'provider_id' => 'provider-gemini',
            'provider' => 'gemini',
            'name_en' => 'Gemini 3.1 Flash Image',
            'name_ar' => 'جيميني ٣٫١ فلاش صورة',
            'label_en' => 'Gemini 3.1 Flash Image',
            'label_ar' => 'جيميني ٣٫١ فلاش صورة',
            'tier' => 'balanced',
            'modality' => 'image',
            'supports_image_generation' => true,
            'is_free' => false,
            'is_enabled' => true,
            'sell_price_sar' => null,
            'priority' => 4,
        ],
        [
            'id' => 'gemini-3-pro-image',
            'model_id' => 'gemini-3-pro-image',
            'provider_id' => 'provider-gemini',
            'provider' => 'gemini',
            'name_en' => 'Gemini 3 Pro Image',
            'name_ar' => 'جيميني ٣ برو صورة',
            'label_en' => 'Gemini 3 Pro Image',
            'label_ar' => 'جيميني ٣ برو صورة',
            'tier' => 'pro',
            'modality' => 'image',
            'supports_image_generation' => true,
            'is_free' => false,
            'is_enabled' => true,
            'sell_price_sar' => null,
            'priority' => 5,
        ],
        [
            'id' => 'gpt-5.4-mini',
            'model_id' => 'gpt-5.4-mini',
            'provider_id' => 'provider-openai',
            'provider' => 'openai',
            'name_en' => 'ChatGPT 5.4 Mini',
            'name_ar' => 'شات جي بي تي ٥٫٤ ميني',
            'label_en' => 'ChatGPT 5.4 Mini',
            'label_ar' => 'شات جي بي تي ٥٫٤ ميني',
            'tier' => 'standard',
            'modality' => 'text',
            'supports_image_generation' => false,
            'is_free' => false,
            'is_enabled' => true,
            'sell_price_sar' => null,
            'priority' => 10,
        ],
        [
            'id' => 'gpt-5.4',
            'model_id' => 'gpt-5.4',
            'provider_id' => 'provider-openai',
            'provider' => 'openai',
            'name_en' => 'ChatGPT 5.4',
            'name_ar' => 'شات جي بي تي ٥٫٤',
            'label_en' => 'ChatGPT 5.4',
            'label_ar' => 'شات جي بي تي ٥٫٤',
            'tier' => 'balanced',
            'modality' => 'text',
            'supports_image_generation' => false,
            'is_free' => false,
            'is_enabled' => true,
            'sell_price_sar' => null,
            'priority' => 11,
        ],
        [
            'id' => 'gpt-5.4-pro',
            'model_id' => 'gpt-5.4-pro',
            'provider_id' => 'provider-openai',
            'provider' => 'openai',
            'name_en' => 'ChatGPT 5.4 Pro',
            'name_ar' => 'شات جي بي تي ٥٫٤ برو',
            'label_en' => 'ChatGPT 5.4 Pro',
            'label_ar' => 'شات جي بي تي ٥٫٤ برو',
            'tier' => 'pro',
            'modality' => 'text',
            'supports_image_generation' => false,
            'is_free' => false,
            'is_enabled' => true,
            'sell_price_sar' => null,
            'priority' => 12,
        ],
        [
            'id' => 'gpt-image-2.6-flare',
            'model_id' => 'gpt-image-2.6-flare',
            'provider_id' => 'provider-openai',
            'provider' => 'openai',
            'name_en' => 'ChatGPT Image Flare',
            'name_ar' => 'شات جي بي تي صورة فلير',
            'label_en' => 'ChatGPT Image Flare',
            'label_ar' => 'شات جي بي تي صورة فلير',
            'tier' => 'pro',
            'modality' => 'image',
            'supports_image_generation' => true,
            'is_free' => false,
            'is_enabled' => true,
            'sell_price_sar' => null,
            'priority' => 13,
        ],
    ];
}

function souq_ai_sell_ensure_tables(PDO $pdo): void
{
    if ((string) $pdo->getAttribute(PDO::ATTR_DRIVER_NAME) !== 'mysql') {
        return;
    }
    $pdo->exec(
        "CREATE TABLE IF NOT EXISTS `ai_model_sell` (
          `id` VARCHAR(80) PRIMARY KEY,
          `model_id` VARCHAR(80) NOT NULL,
          `provider_id` VARCHAR(64) NOT NULL,
          `provider` VARCHAR(24) NOT NULL,
          `name_en` VARCHAR(120) NOT NULL,
          `name_ar` VARCHAR(120) NOT NULL,
          `tier` VARCHAR(24) NOT NULL DEFAULT 'standard',
          `modality` VARCHAR(16) NOT NULL DEFAULT 'image',
          `supports_image_generation` TINYINT(1) NOT NULL DEFAULT 0,
          `is_free` TINYINT(1) NOT NULL DEFAULT 0,
          `is_enabled` TINYINT(1) NOT NULL DEFAULT 1,
          `sell_price_sar` DECIMAL(10,2) NULL,
          `priority` INT UNSIGNED NOT NULL DEFAULT 1,
          `updated_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          UNIQUE KEY `ai_model_sell_model_unique` (`model_id`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"
    );
    $pdo->exec(
        "CREATE TABLE IF NOT EXISTS `ai_model_store_unlocks` (
          `id` VARCHAR(64) PRIMARY KEY,
          `store_id` VARCHAR(64) NOT NULL,
          `model_id` VARCHAR(80) NOT NULL,
          `payment_id` VARCHAR(64) NULL,
          `status` VARCHAR(24) NOT NULL DEFAULT 'approved',
          `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          `updated_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          UNIQUE KEY `ai_model_store_unlock_unique` (`store_id`, `model_id`),
          KEY `ai_model_store_unlock_store` (`store_id`, `status`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"
    );
    try {
        $pdo->exec("ALTER TABLE store_ai_payments MODIFY package_id VARCHAR(80) NOT NULL");
    } catch (Throwable $e) {
        // table may not exist yet
    }
    $count = (int) $pdo->query('SELECT COUNT(*) FROM ai_model_sell')->fetchColumn();
    if ($count > 0) {
        return;
    }
    $ins = $pdo->prepare(
        'INSERT INTO ai_model_sell
        (id, model_id, provider_id, provider, name_en, name_ar, tier, modality, supports_image_generation, is_free, is_enabled, sell_price_sar, priority)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)'
    );
    foreach (souq_ai_sell_defaults() as $row) {
        $ins->execute([
            $row['id'],
            $row['model_id'],
            $row['provider_id'],
            $row['provider'],
            $row['name_en'],
            $row['name_ar'],
            $row['tier'],
            $row['modality'],
            !empty($row['supports_image_generation']) ? 1 : 0,
            !empty($row['is_free']) ? 1 : 0,
            !empty($row['is_enabled']) ? 1 : 0,
            $row['sell_price_sar'],
            $row['priority'],
        ]);
    }
}

function souq_ai_openai_key_ready(): bool
{
    $env = function_exists('souq_load_root_env') ? souq_load_root_env() : [];
    $key = trim((string) ($env['OPENAI_API_KEY'] ?? getenv('OPENAI_API_KEY') ?: ''));

    return $key !== '' && !str_contains(strtolower($key), 'your_') && $key !== 'MY_OPENAI_API_KEY';
}

function souq_ai_sell_row_from_db(array $row): array
{
    $free = !empty($row['is_free']);
    $price = $row['sell_price_sar'];
    $price = ($price === null || $price === '') ? null : (float) $price;

    return [
        'id' => (string) $row['id'],
        'model_id' => (string) $row['model_id'],
        'provider_id' => (string) $row['provider_id'],
        'provider' => (string) $row['provider'],
        'name_en' => (string) $row['name_en'],
        'name_ar' => (string) $row['name_ar'],
        'label_en' => (string) $row['name_en'],
        'label_ar' => (string) $row['name_ar'],
        'tier' => (string) ($row['tier'] ?? 'standard'),
        'modality' => (string) ($row['modality'] ?? 'image'),
        'supports_image_generation' => !empty($row['supports_image_generation']),
        'is_free' => $free,
        'is_enabled' => !empty($row['is_enabled']),
        'sell_price_sar' => $free ? 0.0 : $price,
        'priority' => (int) ($row['priority'] ?? 1),
        'is_default' => ((string) $row['model_id']) === 'gemini-3.1-flash-lite-image',
        'capabilities' => !empty($row['supports_image_generation']) ? ['text-to-image'] : ['text'],
        'supports_image_editing' => false,
        'availability_status' => 'available',
        'input_token_price_per_1m_usd' => 0,
        'output_token_price_per_1m_usd' => 0,
        'image_generation_price_usd' => 0,
        'description_en' => null,
        'description_ar' => null,
        'input_modalities' => ['text'],
        'output_modalities' => !empty($row['supports_image_generation']) ? ['image'] : ['text'],
    ];
}

function souq_ai_sell_list(PDO $pdo): array
{
    try {
        souq_ai_sell_ensure_tables($pdo);
        $rows = $pdo->query('SELECT * FROM ai_model_sell ORDER BY priority ASC, model_id ASC')->fetchAll(PDO::FETCH_ASSOC) ?: [];
        if ($rows !== []) {
            $list = array_map('souq_ai_sell_row_from_db', $rows);
            if (!function_exists('souq_attach_openai_cost_margin')) {
                require_once __DIR__ . '/souq_price_catalog.php';
            }

            return function_exists('souq_attach_openai_cost_margin') ? souq_attach_openai_cost_margin($pdo, $list) : $list;
        }
    } catch (Throwable $e) {
        // fall through
    }

    $fallback = souq_ai_sell_defaults();
    if (!function_exists('souq_attach_openai_cost_margin')) {
        require_once __DIR__ . '/souq_price_catalog.php';
    }

    return function_exists('souq_attach_openai_cost_margin') ? souq_attach_openai_cost_margin($pdo, $fallback) : $fallback;
}

function souq_ai_sell_find(PDO $pdo, string $id): ?array
{
    $id = trim($id);
    foreach (souq_ai_sell_list($pdo) as $row) {
        if ($row['id'] === $id || $row['model_id'] === $id) {
            return $row;
        }
    }

    return null;
}

function souq_ai_sell_update(PDO $pdo, string $id, array $input): ?array
{
    souq_ai_sell_ensure_tables($pdo);
    $found = souq_ai_sell_find($pdo, $id);
    if (!$found) {
        return null;
    }
    $isFree = array_key_exists('is_free', $input) ? (!empty($input['is_free']) ? 1 : 0) : ($found['is_free'] ? 1 : 0);
    $enabled = array_key_exists('is_enabled', $input) ? (!empty($input['is_enabled']) ? 1 : 0) : ($found['is_enabled'] ? 1 : 0);
    $price = $found['sell_price_sar'];
    if (array_key_exists('sell_price_sar', $input)) {
        $raw = $input['sell_price_sar'];
        $price = ($raw === null || $raw === '') ? null : max(0, (float) $raw);
    }
    if ($isFree) {
        $price = 0;
    }
    $nameEn = array_key_exists('name_en', $input) ? trim((string) $input['name_en']) : $found['name_en'];
    $nameAr = array_key_exists('name_ar', $input) ? trim((string) $input['name_ar']) : $found['name_ar'];
    $pdo->prepare(
        'UPDATE ai_model_sell SET is_free=?, is_enabled=?, sell_price_sar=?, name_en=?, name_ar=?, updated_at=NOW() WHERE id=? OR model_id=?'
    )->execute([$isFree, $enabled, $price, $nameEn !== '' ? $nameEn : $found['name_en'], $nameAr !== '' ? $nameAr : $found['name_ar'], $found['id'], $found['model_id']]);

    return souq_ai_sell_find($pdo, $found['id']);
}

function souq_ai_store_unlocked_models(PDO $pdo, string $storeId): array
{
    try {
        souq_ai_sell_ensure_tables($pdo);
        $st = $pdo->prepare("SELECT model_id FROM ai_model_store_unlocks WHERE store_id = ? AND status = 'approved'");
        $st->execute([$storeId]);

        return array_map('strval', $st->fetchAll(PDO::FETCH_COLUMN) ?: []);
    } catch (Throwable $e) {
        return [];
    }
}

function souq_ai_unlock_store_model(PDO $pdo, string $storeId, string $modelId, ?string $paymentId = null): void
{
    souq_ai_sell_ensure_tables($pdo);
    $id = 'amu-' . strtolower(bin2hex(random_bytes(6)));
    $pdo->prepare(
        "INSERT INTO ai_model_store_unlocks (id, store_id, model_id, payment_id, status)
         VALUES (?,?,?,?, 'approved')
         ON DUPLICATE KEY UPDATE status='approved', payment_id=VALUES(payment_id), updated_at=NOW()"
    )->execute([$id, $storeId, $modelId, $paymentId]);
}

function souq_ai_model_access(PDO $pdo, string $storeId, string $modelId): array
{
    $row = souq_ai_sell_find($pdo, $modelId);
    if (!$row || empty($row['is_enabled'])) {
        return ['ok' => false, 'code' => 'model_disabled', 'payment_required' => false, 'message' => 'This AI model is disabled by Master.'];
    }
    if (($row['provider'] ?? '') === 'openai' && !souq_ai_openai_key_ready()) {
        return [
            'ok' => false,
            'code' => 'provider_not_connected',
            'payment_required' => false,
            'message' => 'ChatGPT is not connected. Master must set the OpenAI key first.',
            'message_ar' => 'شات جي بي تي غير متصل. يجب على الماستر ضبط المفتاح أولاً.',
        ];
    }
    if (($row['provider'] ?? '') === 'openai') {
        return [
            'ok' => false,
            'code' => 'provider_not_connected',
            'payment_required' => false,
            'message' => 'ChatGPT generation from this path is not wired yet. Model stays locked.',
            'message_ar' => 'توليد شات جي بي تي من هذا المسار بعد غير مربوط. النموذج مقفل.',
        ];
    }
    if (!empty($row['is_free'])) {
        return ['ok' => true, 'model' => $row];
    }
    $unlocked = souq_ai_store_unlocked_models($pdo, $storeId);
    if (in_array($row['model_id'], $unlocked, true) || in_array($row['id'], $unlocked, true)) {
        return ['ok' => true, 'model' => $row];
    }
    $price = $row['sell_price_sar'];
    if ($price === null || (float) $price < 1) {
        return [
            'ok' => false,
            'code' => 'model_price_pending',
            'payment_required' => true,
            'message' => 'Master has not set a SAR price for this model yet.',
            'message_ar' => 'الماستر لم يحدد سعر هذا النموذج بالريال بعد.',
            'model' => $row,
        ];
    }

    return [
        'ok' => false,
        'code' => 'model_payment_required',
        'payment_required' => true,
        'message' => 'This model needs extra payment. Master unlocks after payment.',
        'message_ar' => 'هذا النموذج يحتاج دفعاً إضافياً. الماستر يفتحه بعد الدفع.',
        'sell_price_sar' => (float) $price,
        'package_id' => 'model:' . $row['model_id'],
        'model' => $row,
    ];
}

function souq_ai_sell_store_catalog(PDO $pdo, string $storeId, bool $imagesOnly = true): array
{
    $unlocked = souq_ai_store_unlocked_models($pdo, $storeId);
    $openaiReady = souq_ai_openai_key_ready();
    $out = [];
    foreach (souq_ai_sell_list($pdo) as $row) {
        if (empty($row['is_enabled'])) {
            continue;
        }
        if ($imagesOnly && empty($row['supports_image_generation'])) {
            continue;
        }
        $access = souq_ai_model_access($pdo, $storeId, (string) $row['model_id']);
        $row['unlocked'] = !empty($access['ok']);
        $row['locked'] = empty($access['ok']);
        $row['lock_code'] = $access['code'] ?? null;
        $row['openai_ready'] = $openaiReady;
        $row['package_id'] = empty($row['is_free']) ? ('model:' . $row['model_id']) : null;
        $out[] = $row;
    }

    return $out;
}

function souq_ai_sell_package_from_id(PDO $pdo, string $packageId): ?array
{
    if (!str_starts_with($packageId, 'model:')) {
        return null;
    }
    $modelId = substr($packageId, 6);
    $row = souq_ai_sell_find($pdo, $modelId);
    if (!$row || !empty($row['is_free'])) {
        return null;
    }
    $price = $row['sell_price_sar'];
    if ($price === null || (float) $price < 1) {
        return null;
    }

    return [
        'id' => 'model:' . $row['model_id'],
        'label_en' => $row['name_en'],
        'label_ar' => $row['name_ar'],
        'price_sar' => (float) $price,
        'image_quota' => 0,
        'text_tokens' => 0,
        'auto_questions' => 0,
        'calling_minutes' => 0,
        'model_id' => $row['model_id'],
        'is_model_addon' => true,
    ];
}
