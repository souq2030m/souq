<?php
/**
 * Live Hostinger gateway extensions: design-templates, media library, AI media, SEO write.
 * Real store_id isolation — no fake metrics.
 */
declare(strict_types=1);

function souq_load_root_env(): array
{
    static $vars = null;
    static $mtimeSig = null;
    $candidates = [
        __DIR__ . '/.env',
        dirname(__DIR__) . '/public_html/api/.env',
        dirname(__DIR__) . '/.env',
        dirname(__DIR__, 2) . '/.env',
        dirname(__DIR__, 2) . '/apps/api/.env',
        dirname(__DIR__, 2) . '/public_html/api/.env',
    ];
    // Lifetime: reload when any .env mtime changes (password rotate must not stick forever).
    $sigParts = [];
    foreach ($candidates as $path) {
        $sigParts[] = is_readable($path) ? ((string) @filemtime($path) . ':' . $path) : '0';
    }
    $sig = implode('|', $sigParts);
    if (is_array($vars) && $mtimeSig === $sig) {
        return $vars;
    }
    $mtimeSig = $sig;
    $vars = [];
    foreach ($candidates as $path) {
        if (!is_readable($path)) {
            continue;
        }
        $parsed = [];
        foreach (file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) ?: [] as $line) {
            $line = trim($line);
            if ($line === '' || str_starts_with($line, '#') || !str_contains($line, '=')) {
                continue;
            }
            [$k, $v] = array_map('trim', explode('=', $line, 2));
            if ($k === '') {
                continue;
            }
            $parsed[$k] = trim($v, " \t\"'");
        }
        $mailUser = trim((string) ($parsed['MAIL_USERNAME'] ?? ''));
        $mailPass = trim((string) ($parsed['MAIL_PASSWORD'] ?? ''));
        $mailIncomplete = $mailUser === '' || strcasecmp($mailUser, 'null') === 0
            || $mailPass === '' || strcasecmp($mailPass, 'null') === 0;
        foreach ($parsed as $k => $val) {
            // Incomplete SMTP in this file must not pin empty/wrong MAIL_* over a later real mailbox.
            if ($mailIncomplete && str_starts_with((string) $k, 'MAIL_')) {
                continue;
            }
            if (($k === 'MAIL_USERNAME' || $k === 'MAIL_PASSWORD') && ($val === '' || strcasecmp($val, 'null') === 0)) {
                continue;
            }
            // Later files fill missing keys only — first readable file wins per key
            if (!array_key_exists($k, $vars)) {
                $vars[$k] = $val;
            }
        }
    }
    return $vars;
}

function souq_driver_is_mysql(PDO $pdo): bool
{
    try {
        return $pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql';
    } catch (Throwable) {
        return false;
    }
}

/** Cached column existence check (MySQL Laravel + SQLite gateway). */
function souq_table_has_column(PDO $pdo, string $table, string $column, bool $bust = false): bool
{
    static $cache = [];
    $key = spl_object_id($pdo) . ':' . $table . '.' . $column;
    if ($bust) {
        unset($cache[$key]);
    }
    if (array_key_exists($key, $cache)) {
        return $cache[$key];
    }
    try {
        if (souq_driver_is_mysql($pdo)) {
            // MySQL often ignores/fails prepared SHOW COLUMNS … LIKE ? — that made
            // every order PATCH field (except payment_status) silently skip on Hostinger.
            $safeTable = preg_replace('/[^a-zA-Z0-9_]/', '', $table) ?: 'orders';
            $safeColumn = preg_replace('/[^a-zA-Z0-9_]/', '', $column) ?: '';
            if ($safeColumn === '') {
                $cache[$key] = false;
                return false;
            }
            $st = $pdo->prepare(
                'SELECT 1 FROM information_schema.COLUMNS
                 WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?
                 LIMIT 1'
            );
            $st->execute([$safeTable, $safeColumn]);
            $found = (bool) $st->fetchColumn();
            if (!$found) {
                // Fallback for hosts that restrict information_schema reads.
                $q = $pdo->query('SHOW COLUMNS FROM `' . $safeTable . '` LIKE ' . $pdo->quote($safeColumn));
                $found = (bool) ($q && $q->fetch(PDO::FETCH_ASSOC));
            }
            $cache[$key] = $found;
        } else {
            $safe = preg_replace('/[^a-z0-9_]/i', '', $table) ?: 'stores';
            $cols = $pdo->query('PRAGMA table_info(' . $safe . ')')->fetchAll(PDO::FETCH_ASSOC) ?: [];
            $found = false;
            foreach ($cols as $col) {
                if (strcasecmp((string) ($col['name'] ?? ''), $column) === 0) {
                    $found = true;
                    break;
                }
            }
            $cache[$key] = $found;
        }
    } catch (Throwable) {
        $cache[$key] = false;
    }
    return $cache[$key];
}

/** Ensure customers.gender + customers.dob exist (MySQL Laravel + SQLite gateway). */
function souq_ensure_customer_profile_columns(PDO $pdo): void
{
    static $done = false;
    if ($done) {
        return;
    }
    $done = true;
    $add = static function (PDO $pdo, string $column, string $mysqlDdl, string $sqliteDdl): void {
        if (souq_table_has_column($pdo, 'customers', $column)) {
            return;
        }
        try {
            $pdo->exec(souq_driver_is_mysql($pdo) ? $mysqlDdl : $sqliteDdl);
            souq_table_has_column($pdo, 'customers', $column, true);
        } catch (Throwable) {
            /* race / already exists */
        }
    };
    $add($pdo, 'gender', 'ALTER TABLE `customers` ADD COLUMN `gender` VARCHAR(16) NULL', 'ALTER TABLE customers ADD COLUMN gender TEXT');
    $add($pdo, 'dob', 'ALTER TABLE `customers` ADD COLUMN `dob` DATE NULL', 'ALTER TABLE customers ADD COLUMN dob TEXT');
}

/**
 * Age buckets from real customer DOB only (zero-mock). Empty when no birthdays.
 * @return list<array{label: string, percentage: int}>
 */
function souq_visitors_by_age(PDO $pdo, string $storeId): array
{
    souq_ensure_customer_profile_columns($pdo);
    if (!souq_table_has_column($pdo, 'customers', 'dob')) {
        return [];
    }
    $buckets = [
        ['label' => '<18', 'min' => 0, 'max' => 17],
        ['label' => '18-24', 'min' => 18, 'max' => 24],
        ['label' => '25-34', 'min' => 25, 'max' => 34],
        ['label' => '35-44', 'min' => 35, 'max' => 44],
        ['label' => '45-54', 'min' => 45, 'max' => 54],
        ['label' => '55+', 'min' => 55, 'max' => 200],
    ];
    $counts = array_fill(0, count($buckets), 0);
    $withDob = 0;
    $now = new DateTimeImmutable('now');
    try {
        $st = $pdo->prepare("SELECT dob FROM customers WHERE store_id = ? AND dob IS NOT NULL AND TRIM(CAST(dob AS CHAR)) != ''");
        $st->execute([$storeId]);
        while ($row = $st->fetch(PDO::FETCH_ASSOC)) {
            $raw = trim((string)($row['dob'] ?? ''));
            if ($raw === '') {
                continue;
            }
            try {
                $born = new DateTimeImmutable(substr($raw, 0, 10));
            } catch (Throwable) {
                continue;
            }
            $age = (int)$born->diff($now)->y;
            if ($age < 0 || $age > 120) {
                continue;
            }
            $withDob++;
            foreach ($buckets as $i => $b) {
                if ($age >= $b['min'] && $age <= $b['max']) {
                    $counts[$i]++;
                    break;
                }
            }
        }
    } catch (Throwable) {
        return [];
    }
    if ($withDob === 0) {
        return [];
    }
    $floors = [];
    $fracs = [];
    foreach ($counts as $i => $n) {
        $exact = ($n / $withDob) * 100.0;
        $floors[$i] = (int)floor($exact);
        $fracs[$i] = $exact - $floors[$i];
    }
    $remaining = 100 - array_sum($floors);
    arsort($fracs);
    foreach (array_keys($fracs) as $i) {
        if ($remaining <= 0) {
            break;
        }
        $floors[$i]++;
        $remaining--;
    }
    $out = [];
    foreach ($buckets as $i => $b) {
        $pct = (int)($floors[$i] ?? 0);
        if ($pct > 0) {
            $out[] = ['label' => $b['label'], 'percentage' => $pct];
        }
    }
    return $out;
}

/** Ensure order note columns exist (customer + internal) on live MySQL/SQLite. */
function souq_ensure_order_notes_columns(PDO $pdo): void
{
    static $done = false;
    if ($done) {
        return;
    }
    $done = true;
    $add = static function (PDO $pdo, string $column, string $ddl) {
        if (souq_table_has_column($pdo, 'orders', $column)) {
            return;
        }
        try {
            $pdo->exec($ddl);
            souq_table_has_column($pdo, 'orders', $column, true);
        } catch (Throwable) {
            /* column may already exist under race */
        }
    };
    if (souq_driver_is_mysql($pdo)) {
        $add($pdo, 'customer_notes', 'ALTER TABLE `orders` ADD COLUMN `customer_notes` TEXT NULL');
        $add($pdo, 'internal_notes', 'ALTER TABLE `orders` ADD COLUMN `internal_notes` TEXT NULL');
        return;
    }
    $add($pdo, 'customer_notes', 'ALTER TABLE orders ADD COLUMN customer_notes TEXT');
    $add($pdo, 'internal_notes', 'ALTER TABLE orders ADD COLUMN internal_notes TEXT');
}

/**
 * Normalize a stores row for both SQLite (JSON `data`) and Laravel MySQL (real columns).
 * @param array<string, mixed> $row
 * @return array<string, mixed>
 */
function souq_store_payload(array $row): array
{
    $data = [];
    if (!empty($row['data']) && is_string($row['data'])) {
        $decoded = json_decode($row['data'], true);
        if (is_array($decoded)) {
            $data = $decoded;
        }
    }

    $copyKeys = [
        'id', 'name', 'name_ar', 'name_en', 'slug', 'domain', 'demo_domain', 'custom_domain', 'status', 'plan',
        'currency', 'locale', 'text_direction', 'timezone', 'phone', 'email', 'owner_name',
        'city', 'country', 'category', 'logo', 'accent_color', 'ssl_status',
        'products_count', 'orders_count', 'revenue',
        'hosting_mode', 'db_isolation', 'subscription_status', 'deployment_status',
    ];
    foreach ($copyKeys as $col) {
        if (array_key_exists($col, $row) && $row[$col] !== null && $row[$col] !== '') {
            $data[$col] = $row[$col];
        }
    }
    // Zero-mock: stores.visitors_count is never KPI truth (seeded Bleco 80000 etc.). Dashboard = storefront events only.
    $data['visitors_count'] = 0;

    if (array_key_exists('master_granted_pro', $row) && $row['master_granted_pro'] !== null) {
        $granted = (bool) $row['master_granted_pro'];
        $data['master_granted_pro'] = $granted;
        $data['masterGrantedPro'] = $granted;
    }
    if (array_key_exists('appearance_customize', $row) && $row['appearance_customize'] !== null) {
        $appearanceOn = filter_var($row['appearance_customize'], FILTER_VALIDATE_BOOLEAN);
        $data['appearance_customize'] = $appearanceOn;
        $data['appearanceCustomize'] = $appearanceOn;
    } else {
        $data['appearance_customize'] = false;
        $data['appearanceCustomize'] = false;
    }

    $email = strtolower(trim((string) (
        $data['email']
        ?? $data['ownerEmail']
        ?? $data['owner_email']
        ?? $data['loginEmail']
        ?? ($row['email'] ?? '')
    )));
    if ($email !== '' && str_contains($email, '@')) {
        $data['email'] = $email;
        $data['ownerEmail'] = $email;
        $data['owner_email'] = $email;
        if (empty($data['loginEmail'])) {
            $data['loginEmail'] = $email;
        }
    }

    if (array_key_exists('login_email_active', $row) && $row['login_email_active'] !== null) {
        $data['login_email_active'] = (bool) $row['login_email_active'];
    } elseif (!array_key_exists('login_email_active', $data) || $data['login_email_active'] === null) {
        $data['login_email_active'] = true;
    } else {
        $data['login_email_active'] = (bool) $data['login_email_active'];
    }

    if (!empty($row['id'])) {
        $data['id'] = (string) $row['id'];
    }
    if (!empty($row['name'])) {
        $data['name'] = (string) $row['name'];
    }
    if (!empty($row['slug'])) {
        $data['slug'] = (string) $row['slug'];
    }
    if (array_key_exists('domain', $row) && $row['domain'] !== null) {
        $data['domain'] = (string) $row['domain'];
    }

    return souq_strip_store_secrets($data);
}

/** Public store payloads must never include OAuth tokens or passwords. */
function souq_strip_store_secrets(array $data): array
{
    $secretKeys = [
        'access_token', 'refresh_token', 'id_token', 'client_secret', 'password',
        'smtp_password', 'api_key', 'api_secret', 'webhook_secret',
    ];
    $walk = function ($value) use (&$walk, $secretKeys) {
        if (!is_array($value)) {
            return $value;
        }
        $out = [];
        foreach ($value as $key => $item) {
            $name = strtolower((string) $key);
            if (in_array($name, $secretKeys, true) || str_ends_with($name, '_token') || str_ends_with($name, '_secret')) {
                continue;
            }
            $out[$key] = $walk($item);
        }
        return $out;
    };

    return $walk($data);
}

/** Ensure Master Active/Inactive column exists on Hostinger MySQL. */
function souq_ensure_mysql_store_login_column(PDO $pdo): void
{
    if (!souq_driver_is_mysql($pdo)) {
        return;
    }
    if (souq_table_has_column($pdo, 'stores', 'login_email_active')) {
        return;
    }
    try {
        $pdo->exec('ALTER TABLE `stores` ADD COLUMN `login_email_active` TINYINT(1) NOT NULL DEFAULT 1 AFTER `email`');
        souq_table_has_column($pdo, 'stores', 'login_email_active', true);
    } catch (Throwable) {
        /* column may already exist under race */
    }
}

/** Ensure bilingual store name columns exist on Hostinger MySQL. */
function souq_ensure_mysql_store_name_i18n_columns(PDO $pdo): void
{
    if (!function_exists('souq_driver_is_mysql') || !souq_driver_is_mysql($pdo)) {
        return;
    }
    foreach ([
        'name_ar' => 'ALTER TABLE `stores` ADD COLUMN `name_ar` VARCHAR(191) NULL AFTER `name`',
        'name_en' => 'ALTER TABLE `stores` ADD COLUMN `name_en` VARCHAR(191) NULL AFTER `name_ar`',
    ] as $col => $sql) {
        if (function_exists('souq_table_has_column') && souq_table_has_column($pdo, 'stores', $col)) {
            continue;
        }
        try {
            $pdo->exec($sql);
            if (function_exists('souq_table_has_column')) {
                souq_table_has_column($pdo, 'stores', $col, true);
            }
        } catch (Throwable) {
            /* column may already exist under race */
        }
    }
}

/** Ensure JSON blob for SEO / Google / store extras on Hostinger MySQL. */
function souq_ensure_mysql_store_data_column(PDO $pdo): void
{
    if (!souq_driver_is_mysql($pdo)) {
        return;
    }
    if (souq_table_has_column($pdo, 'stores', 'data')) {
        return;
    }
    try {
        $pdo->exec('ALTER TABLE `stores` ADD COLUMN `data` LONGTEXT NULL');
        souq_table_has_column($pdo, 'stores', 'data', true);
    } catch (Throwable) {
        /* column may already exist under race */
    }
}

/** SQL NOW() expression for MySQL vs SQLite gateway. */
function souq_sql_now_expr(PDO $pdo): string
{
    return souq_driver_is_mysql($pdo) ? 'NOW()' : "datetime('now')";
}

function souq_ensure_live_extension_tables(PDO $pdo): void
{
    // Laravel MySQL already has migrations — SQLite DDL (TEXT indexes) breaks MySQL.
    try {
        if ($pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql') {
            try {
                $pdo->exec(
                    'CREATE TABLE IF NOT EXISTS `ai_generation_usage` (
                        `store_id` VARCHAR(64) NOT NULL,
                        `period_key` VARCHAR(16) NOT NULL,
                        `images_used` INT NOT NULL DEFAULT 0,
                        `videos_used` INT NOT NULL DEFAULT 0,
                        `updated_at` TIMESTAMP NULL DEFAULT NULL,
                        PRIMARY KEY (`store_id`, `period_key`)
                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4'
                );
                try {
                    $pdo->exec('ALTER TABLE `ai_generation_usage` ADD COLUMN `messages_used` INT NOT NULL DEFAULT 0 AFTER `videos_used`');
                } catch (Throwable) { /* column may exist */ }
            } catch (Throwable) {
                /* ignore — AI routes still work with zero-usage fallback */
            }
            return;
        }
    } catch (Throwable $e) {
        /* continue with sqlite bootstrap */
    }
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS media (
            id TEXT PRIMARY KEY,
            store_id TEXT NOT NULL,
            file_name TEXT,
            file_type TEXT DEFAULT 'image',
            mime TEXT,
            size_bytes INTEGER DEFAULT 0,
            width INTEGER,
            height INTEGER,
            url TEXT,
            optimized_url TEXT,
            webp_url TEXT,
            thumbnail_url TEXT,
            poster_url TEXT,
            alt TEXT,
            caption TEXT,
            folder TEXT DEFAULT 'general',
            processing_status TEXT DEFAULT 'ready',
            optimization_status TEXT DEFAULT 'optimized',
            version INTEGER DEFAULT 1,
            metadata TEXT,
            created_at TEXT,
            updated_at TEXT
        );
        CREATE INDEX IF NOT EXISTS idx_media_store ON media(store_id);

        CREATE TABLE IF NOT EXISTS ai_generation_usage (
            store_id TEXT NOT NULL,
            period_key TEXT NOT NULL,
            images_used INTEGER DEFAULT 0,
            videos_used INTEGER DEFAULT 0,
            updated_at TEXT,
            PRIMARY KEY (store_id, period_key)
        );

        CREATE TABLE IF NOT EXISTS store_ai_brand_profiles (
            id TEXT PRIMARY KEY,
            store_id TEXT NOT NULL UNIQUE,
            palette_hex TEXT,
            persona TEXT DEFAULT 'modern',
            brand_lock_default INTEGER DEFAULT 1,
            logo_overlay_enabled INTEGER DEFAULT 0,
            logo_overlay_position TEXT DEFAULT 'bottom_end',
            logo_url TEXT,
            style_reference_urls TEXT,
            created_at TEXT,
            updated_at TEXT
        );
        CREATE INDEX IF NOT EXISTS idx_ai_brand_store ON store_ai_brand_profiles(store_id);
    ");
}

function souq_store_row(PDO $pdo, string $storeId): ?array
{
    $st = $pdo->prepare('SELECT * FROM stores WHERE id = ?');
    $st->execute([$storeId]);
    $row = $st->fetch();
    return $row ?: null;
}

function souq_store_plan_code(PDO $pdo, string $storeId): string
{
    $row = souq_store_row($pdo, $storeId);
    if (!$row) {
        return 'free';
    }
    $data = json_decode((string)($row['data'] ?? '{}'), true);
    if (!is_array($data)) {
        $data = [];
    }
    $plan = strtolower((string)($data['plan'] ?? 'free'));
    $granted = !empty($data['masterGrantedPro']) || !empty($data['master_granted_pro']);
    if ($granted && in_array($plan, ['free', 'paid'], true)) {
        return 'pro';
    }
    return in_array($plan, ['free', 'paid', 'pro', 'premium', 'custom'], true) ? $plan : 'free';
}

/** @return array{images:int,videos:int,images_daily:int,videos_daily:int} */
function souq_ai_limits(string $plan): array
{
    // Central AI blueprint: Free 3 img / Pro 30 / Premium 120+3 video — tight free = sell pressure
    return match ($plan) {
        'paid' => ['images' => 30, 'videos' => 0, 'images_daily' => 3, 'videos_daily' => 0, 'messages' => 300],
        'pro' => ['images' => 30, 'videos' => 0, 'images_daily' => 5, 'videos_daily' => 0, 'messages' => 300],
        'premium' => ['images' => 120, 'videos' => 3, 'images_daily' => 10, 'videos_daily' => 1, 'messages' => 1500],
        'custom' => ['images' => 500, 'videos' => 50, 'images_daily' => 20, 'videos_daily' => 3, 'messages' => 5000],
        default => ['images' => 3, 'videos' => 0, 'images_daily' => 1, 'videos_daily' => 0, 'messages' => 30],
    };
}

function souq_ai_period_key(): string
{
    try {
        $tz = new DateTimeZone('Asia/Riyadh');
        return (new DateTimeImmutable('now', $tz))->format('Y-m');
    } catch (Throwable) {
        return date('Y-m');
    }
}

function souq_ai_day_key(): string
{
    try {
        $tz = new DateTimeZone('Asia/Riyadh');
        return (new DateTimeImmutable('now', $tz))->format('Y-m-d');
    } catch (Throwable) {
        return date('Y-m-d');
    }
}

function souq_ai_usage_for_period(PDO $pdo, string $storeId, string $period): array
{
    try {
        $st = $pdo->prepare('SELECT images_used, videos_used, messages_used FROM ai_generation_usage WHERE store_id = ? AND period_key = ?');
        $st->execute([$storeId, $period]);
        $row = $st->fetch() ?: ['images_used' => 0, 'videos_used' => 0, 'messages_used' => 0];

        return [
            'images_used' => (int) ($row['images_used'] ?? 0),
            'videos_used' => (int) ($row['videos_used'] ?? 0),
            'messages_used' => (int) ($row['messages_used'] ?? 0),
        ];
    } catch (Throwable) {
        try {
            $st = $pdo->prepare('SELECT images_used, videos_used FROM ai_generation_usage WHERE store_id = ? AND period_key = ?');
            $st->execute([$storeId, $period]);
            $row = $st->fetch() ?: ['images_used' => 0, 'videos_used' => 0];
            return [
                'images_used' => (int) ($row['images_used'] ?? 0),
                'videos_used' => (int) ($row['videos_used'] ?? 0),
                'messages_used' => 0,
            ];
        } catch (Throwable) {
            return ['images_used' => 0, 'videos_used' => 0, 'messages_used' => 0];
        }
    }
}

function souq_ai_bump_usage(PDO $pdo, string $storeId, string $period, string $kind): void
{
    $st = $pdo->prepare('SELECT images_used, videos_used, messages_used FROM ai_generation_usage WHERE store_id = ? AND period_key = ?');
    try {
        $st->execute([$storeId, $period]);
    } catch (Throwable) {
        $st = $pdo->prepare('SELECT images_used, videos_used FROM ai_generation_usage WHERE store_id = ? AND period_key = ?');
        $st->execute([$storeId, $period]);
    }
    $row = $st->fetch();
    $images = (int) ($row['images_used'] ?? 0);
    $videos = (int) ($row['videos_used'] ?? 0);
    $messages = (int) ($row['messages_used'] ?? 0);
    if ($kind === 'video') {
        $videos++;
    } elseif ($kind === 'message' || $kind === 'text') {
        $messages++;
    } else {
        $images++;
    }
    if ($row) {
        try {
            $pdo->prepare('UPDATE ai_generation_usage SET images_used = ?, videos_used = ?, messages_used = ?, updated_at = ? WHERE store_id = ? AND period_key = ?')
                ->execute([$images, $videos, $messages, date('c'), $storeId, $period]);
        } catch (Throwable) {
            $pdo->prepare('UPDATE ai_generation_usage SET images_used = ?, videos_used = ?, updated_at = ? WHERE store_id = ? AND period_key = ?')
                ->execute([$images, $videos, date('c'), $storeId, $period]);
        }
    } else {
        try {
            $pdo->prepare('INSERT INTO ai_generation_usage (store_id, period_key, images_used, videos_used, messages_used, updated_at) VALUES (?,?,?,?,?,?)')
                ->execute([$storeId, $period, $images, $videos, $messages, date('c')]);
        } catch (Throwable) {
            $pdo->prepare('INSERT INTO ai_generation_usage (store_id, period_key, images_used, videos_used, updated_at) VALUES (?,?,?,?,?)')
                ->execute([$storeId, $period, $images, $videos, date('c')]);
        }
    }
}

function souq_ai_apply_master_image_overrides(PDO $pdo, string $storeId, array $limits): array
{
    try {
        if (!function_exists('souq_openai_image_cfg')) {
            if (is_file(__DIR__ . '/openai_management.php')) {
                require_once __DIR__ . '/openai_management.php';
            }
        }
        if (function_exists('souq_openai_ensure_tables')) {
            souq_openai_ensure_tables($pdo);
        }
        if (!function_exists('souq_openai_image_cfg')) {
            return $limits;
        }
        $img = souq_openai_image_cfg($pdo, $storeId);
        $month = (int) ($img['monthly_image_quota'] ?? 0);
        if ($month > (int) $limits['images']) {
            $limits['images'] = $month;
        }
        $day = (int) ($img['daily_image_quota'] ?? 0);
        if ($day > (int) $limits['images_daily']) {
            $limits['images_daily'] = $day;
        } elseif ($month > 0) {
            $limits['images_daily'] = max((int) $limits['images_daily'], (int) ceil($month / 12));
        }
    } catch (Throwable) {
        /* keep plan defaults */
    }

    return $limits;
}

function souq_ai_quota_snapshot(PDO $pdo, string $storeId): array
{
    $plan = souq_store_plan_code($pdo, $storeId);
    $limits = souq_ai_apply_master_image_overrides($pdo, $storeId, souq_ai_limits($plan));
    $period = souq_ai_period_key();
    $day = souq_ai_day_key();
    $monthUsage = souq_ai_usage_for_period($pdo, $storeId, $period);
    $dayUsage = souq_ai_usage_for_period($pdo, $storeId, $day);
    $imagesUsed = $monthUsage['images_used'];
    $videosUsed = $monthUsage['videos_used'];
    $imagesUsedToday = $dayUsage['images_used'];
    $videosUsedToday = $dayUsage['videos_used'];
    $imagesRemainingMonth = max(0, $limits['images'] - $imagesUsed);
    $imagesRemainingDay = max(0, $limits['images_daily'] - $imagesUsedToday);
    $videosRemainingMonth = max(0, $limits['videos'] - $videosUsed);
    $videosRemainingDay = max(0, $limits['videos_daily'] - $videosUsedToday);
    $env = souq_load_root_env();
    $key = trim((string)($env['GEMINI_API_KEY'] ?? ''));
    $imageReady = $key !== '' && $key !== 'MY_GEMINI_API_KEY';
    $videoReady = $imageReady && filter_var($env['GEMINI_VIDEO_ENABLED'] ?? false, FILTER_VALIDATE_BOOLEAN);

    return [
        'store_id' => $storeId,
        'period_key' => $period,
        'day_key' => $day,
        'plan_code' => $plan,
        'images_limit' => $limits['images'],
        'images_used' => $imagesUsed,
        'images_remaining' => min($imagesRemainingMonth, $imagesRemainingDay),
        'images_daily_limit' => $limits['images_daily'],
        'images_used_today' => $imagesUsedToday,
        'images_remaining_today' => $imagesRemainingDay,
        'videos_limit' => $limits['videos'],
        'videos_used' => $videosUsed,
        'videos_remaining' => min($videosRemainingMonth, $videosRemainingDay),
        'videos_daily_limit' => $limits['videos_daily'],
        'videos_used_today' => $videosUsedToday,
        'videos_remaining_today' => $videosRemainingDay,
        'messages_limit' => (int) ($limits['messages'] ?? 30),
        'messages_used' => (int) ($monthUsage['messages_used'] ?? 0),
        'messages_remaining' => max(0, (int) ($limits['messages'] ?? 30) - (int) ($monthUsage['messages_used'] ?? 0)),
        'messages_used_today' => (int) ($dayUsage['messages_used'] ?? 0),
        'upgrade_hint' => [
            'en' => 'Quota reached. Buy AI Growth Pro, Premium, or an AI Credits Pack to continue.',
            'ar' => 'انتهت الحصة. اشترِ باقة النمو أو المميزة أو حزمة رصيد الذكاء للمتابعة.',
        ],
        'image_provider_ready' => $imageReady,
        'video_provider_ready' => $videoReady,
        'models' => (static function () use ($pdo, $storeId) {
            if (!function_exists('souq_ai_sell_store_catalog')) {
                require_once __DIR__ . '/ai_model_sell.php';
            }
            if (function_exists('souq_ai_sell_store_catalog')) {
                $sold = souq_ai_sell_store_catalog($pdo, $storeId, true);
                if ($sold !== []) {
                    return $sold;
                }
            }
            return souq_ai_model_catalog();
        })(),
        'default_model' => 'gemini-3.1-flash-lite-image',
        'image_sizes' => ['1K', '2K', '4K'],
        'aspects' => ['1:1', '4:5', '9:16', '16:9', '3:4', '4:3'],
    ];
}

function souq_ai_consume(PDO $pdo, string $storeId, string $kind): array
{
    $snap = souq_ai_quota_snapshot($pdo, $storeId);
    if ($kind === 'video') {
        if (($snap['videos_remaining_today'] ?? 0) <= 0) {
            return ['ok' => false, 'code' => 'video_daily_quota_exhausted', 'snapshot' => $snap];
        }
        if (($snap['videos_limit'] - $snap['videos_used']) <= 0) {
            return ['ok' => false, 'code' => 'video_quota_exhausted', 'snapshot' => $snap];
        }
    } elseif ($kind === 'message' || $kind === 'text') {
        if (($snap['messages_remaining'] ?? 0) <= 0) {
            return ['ok' => false, 'code' => 'message_quota_exhausted', 'snapshot' => $snap];
        }
    } else {
        if (($snap['images_remaining_today'] ?? 0) <= 0) {
            return ['ok' => false, 'code' => 'image_daily_quota_exhausted', 'snapshot' => $snap];
        }
        if (($snap['images_limit'] - $snap['images_used']) <= 0) {
            return ['ok' => false, 'code' => 'image_quota_exhausted', 'snapshot' => $snap];
        }
    }

    $period = $snap['period_key'];
    $day = $snap['day_key'] ?? souq_ai_day_key();
    souq_ai_bump_usage($pdo, $storeId, $period, $kind);
    souq_ai_bump_usage($pdo, $storeId, $day, $kind);

    return ['ok' => true, 'snapshot' => souq_ai_quota_snapshot($pdo, $storeId)];
}

function souq_ai_refund_image(PDO $pdo, string $storeId): void
{
    foreach ([souq_ai_period_key(), souq_ai_day_key()] as $period) {
        $st = $pdo->prepare('SELECT images_used FROM ai_generation_usage WHERE store_id = ? AND period_key = ?');
        $st->execute([$storeId, $period]);
        $used = max(0, (int) ($st->fetchColumn() ?: 0) - 1);
        $pdo->prepare('UPDATE ai_generation_usage SET images_used = ?, updated_at = ? WHERE store_id = ? AND period_key = ?')
            ->execute([$used, date('c'), $storeId, $period]);
    }
}

function souq_ai_image_models(): array
{
    return [
        'gemini-2.5-flash-image',
        'gemini-3.1-flash-lite-image',
        'gemini-3.1-flash-image',
        'gemini-3-pro-image',
    ];
}

function souq_ai_model_catalog(): array
{
    return [
        ['id' => 'gemini-2.5-flash-image', 'label_en' => 'Flash Image (fast)', 'label_ar' => 'فلاش صورة (سريع)', 'tier' => 'standard'],
        ['id' => 'gemini-3.1-flash-lite-image', 'label_en' => 'Flash Lite (fastest)', 'label_ar' => 'فلاش لايت (الأسرع)', 'tier' => 'standard'],
        ['id' => 'gemini-3.1-flash-image', 'label_en' => 'Flash Image 3.1 (balanced)', 'label_ar' => 'فلاش صورة ٣٫١ (متوازن)', 'tier' => 'balanced'],
        ['id' => 'gemini-3-pro-image', 'label_en' => 'Pro Image (highest quality)', 'label_ar' => 'برو صورة (أعلى جودة)', 'tier' => 'pro'],
    ];
}

function souq_ai_resolve_model(?string $requested, array $env): string
{
    $requested = trim((string)$requested);
    $allowed = souq_ai_image_models();
    if ($requested !== '' && in_array($requested, $allowed, true)) {
        return $requested;
    }
    $configured = trim((string)($env['GEMINI_IMAGE_MODEL'] ?? 'gemini-3.1-flash-lite-image'));
    if (in_array($configured, $allowed, true)) {
        return $configured;
    }
    return 'gemini-3.1-flash-lite-image';
}

/**
 * POST JSON to Gemini. Prefers x-goog-api-key header (avoids some WAF query stripping).
 *
 * @return array{raw:string|false,status:int,err:string}
 */
function souq_gemini_curl_json(string $url, array $payload, int $timeout = 120, ?string $apiKey = null): array
{
    $body = json_encode($payload, JSON_UNESCAPED_UNICODE);
    $headers = ['Content-Type: application/json', 'Accept: application/json'];
    $postUrl = $url;
    if ($apiKey !== null && $apiKey !== '') {
        $headers[] = 'x-goog-api-key: ' . $apiKey;
        // Drop ?key= from URL when header auth is used.
        $postUrl = preg_replace('/([?&])key=[^&]*&?/', '$1', $url) ?? $url;
        $postUrl = rtrim($postUrl, '?&');
    }
    $ch = curl_init($postUrl);
    $opts = [
        CURLOPT_POST => true,
        CURLOPT_HTTPHEADER => $headers,
        CURLOPT_POSTFIELDS => $body,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => $timeout,
        // Hostinger shared often black-holes IPv6 → "0 bytes received" timeouts to Google.
        CURLOPT_CONNECTTIMEOUT => min(10, max(4, (int) floor($timeout / 3))),
        CURLOPT_NOSIGNAL => true,
    ];
    if (defined('CURL_HTTP_VERSION_1_1')) {
        $opts[CURLOPT_HTTP_VERSION] = CURL_HTTP_VERSION_1_1;
    }
    if (defined('CURL_IPRESOLVE_V4')) {
        $opts[CURLOPT_IPRESOLVE] = CURL_IPRESOLVE_V4;
    }
    curl_setopt_array($ch, $opts);
    $raw = curl_exec($ch);
    $status = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $err = curl_error($ch);
    curl_close($ch);
    return ['raw' => $raw, 'status' => $status, 'err' => $err];
}

/**
 * Resolve Gemini text model from env.
 * New AI Studio keys: 2.0/2.5 → 404; flash-latest / 3.8 / 3.5 often 503 high-demand.
 * Prefer gemini-3.5-flash-lite (probed working on free-tier keys).
 * (Outbound hang was IPv6; fixed via CURL_IPRESOLVE_V4.)
 */
function souq_gemini_resolve_text_model(?string $configured = null): string
{
    if ($configured === null) {
        $env = souq_load_root_env();
        $configured = (string)($env['GEMINI_TEXT_MODEL'] ?? '');
    }
    $model = trim((string)$configured);
    $model = trim($model, "\"'");
    $overloadedOrRetired = [
        '',
        'gemini-2.0-flash',
        'gemini-2.5-flash',
        'gemini-2.5-flash-lite',
        'gemini-3.8-flash',
        'gemini-flash-latest',
        'gemini-3.5-flash',
        'gemini-3.6-flash',
        'gemini-3.7-flash',
    ];
    if (in_array($model, $overloadedOrRetired, true)) {
        return 'gemini-3.5-flash-lite';
    }
    return $model;
}

/** Sanitize Gemini API key from .env (strip quotes / BOM / whitespace). */
function souq_gemini_api_key(): string
{
    $env = souq_load_root_env();
    $key = trim((string)($env['GEMINI_API_KEY'] ?? ''));
    $key = trim($key, "\"'");
    $key = preg_replace('/^\xEF\xBB\xBF/', '', $key) ?? $key;
    return trim($key);
}

/**
 * Primary + fast fallbacks for product copy / prompt enhance.
 *
 * @return list<string>
 */
function souq_gemini_text_model_candidates(?string $preferred = null): array
{
    $primary = souq_gemini_resolve_text_model($preferred);
    $out = [$primary];
    // Lite aliases answer when full Flash is 503/high-demand on free AI Studio.
    foreach (['gemini-3.5-flash-lite', 'gemini-flash-lite-latest', 'gemini-3-flash-preview'] as $fallback) {
        if (!in_array($fallback, $out, true)) {
            $out[] = $fallback;
        }
    }
    return $out;
}

/**
 * Gemini 3.x defaults to medium thinking which can eat the whole token budget
 * and hang free-tier keys — disable thinking for short catalog copy jobs.
 *
 * @param array<string,mixed> $base
 * @return array<string,mixed>
 */
function souq_gemini_text_generation_config(string $model, array $base): array
{
    // Gemini 3.x defaults to medium thinking (slow + burns tokens). Prefer LOW for catalog copy.
    if (str_starts_with($model, 'gemini-3')) {
        $base['thinkingConfig'] = ['thinkingLevel' => 'LOW'];
    }
    return $base;
}

/**
 * Call Gemini once; on transient 503 high-demand retry once quickly.
 *
 * @return array{raw:string|false,status:int,err:string}
 */
function souq_gemini_curl_json_retry(string $url, array $payload, int $timeout, string $apiKey): array
{
    $res = souq_gemini_curl_json($url, $payload, $timeout, $apiKey);
    // High-demand 503: one short retry, then let caller fall through to next model.
    if ($res['status'] === 503) {
        usleep(250000);
        $res = souq_gemini_curl_json($url, $payload, min(12, max(6, $timeout)), $apiKey);
    }
    return $res;
}

function souq_gemini_parse_image(string $raw, string $model): array
{
    $json = json_decode($raw, true);
    $block = strtoupper((string)($json['promptFeedback']['blockReason'] ?? $json['candidates'][0]['finishReason'] ?? ''));
    if (in_array($block, ['SAFETY', 'BLOCKLIST', 'PROHIBITED_CONTENT', 'IMAGE_SAFETY'], true)) {
        return ['ok' => false, 'code' => 'safety_blocked', 'message' => 'Prompt was blocked by safety filters. Soften the description and try again.'];
    }
    $parts = $json['candidates'][0]['content']['parts'] ?? [];
    if (!is_array($parts)) {
        return ['ok' => false, 'code' => 'empty_result', 'message' => 'AI image provider returned no image data.'];
    }
    foreach ($parts as $part) {
        $inline = $part['inlineData'] ?? $part['inline_data'] ?? null;
        if (!is_array($inline) || empty($inline['data'])) {
            continue;
        }
        $mime = (string)($inline['mimeType'] ?? $inline['mime_type'] ?? 'image/png');
        return [
            'ok' => true,
            'mime' => $mime !== '' ? $mime : 'image/png',
            'base64' => (string)$inline['data'],
            'model' => $model,
        ];
    }
    return ['ok' => false, 'code' => 'empty_result', 'message' => 'AI image provider returned text only — no image bytes.'];
}

function souq_ai_brand_personas(): array
{
    return ['minimalist', 'luxury', 'vibrant', 'eco', 'modern', 'traditional_saudi', 'playful', 'cinematic'];
}

function souq_ai_campaign_presets(): array
{
    return ['none', 'founding_day', 'ramadan', 'eid', 'national_day', 'black_friday', 'white_friday', 'back_to_school', 'mothers_day', 'seasonal_sale'];
}

function souq_ai_output_templates(): array
{
    return [
        'product_square' => '1:1',
        'instagram_post' => '4:5',
        'instagram_story' => '9:16',
        'snapchat_story' => '9:16',
        'store_banner' => '16:9',
        'web_landscape' => '4:3',
        'catalog_portrait' => '3:4',
    ];
}

function souq_ai_normalize_hex(?string $hex): ?string
{
    $h = strtoupper(trim((string)$hex));
    if ($h === '') {
        return null;
    }
    if (!str_starts_with($h, '#')) {
        $h = '#' . $h;
    }
    if (!preg_match('/^#[0-9A-F]{6}$/', $h) && !preg_match('/^#[0-9A-F]{3}$/', $h)) {
        return null;
    }
    if (strlen($h) === 4) {
        $h = '#' . $h[1] . $h[1] . $h[2] . $h[2] . $h[3] . $h[3];
    }
    return $h;
}

/** @param mixed $raw @return list<string> */
function souq_ai_normalize_palette($raw): array
{
    if (!is_array($raw)) {
        return [];
    }
    $out = [];
    foreach ($raw as $item) {
        $hex = souq_ai_normalize_hex(is_string($item) ? $item : null);
        if ($hex !== null && !in_array($hex, $out, true)) {
            $out[] = $hex;
        }
        if (count($out) >= 8) {
            break;
        }
    }
    return $out;
}

/** @param mixed $raw @return list<string> */
function souq_ai_normalize_style_refs($raw): array
{
    if (!is_array($raw)) {
        return [];
    }
    $out = [];
    foreach ($raw as $url) {
        if (!is_string($url)) {
            continue;
        }
        $u = trim($url);
        if ($u === '') {
            continue;
        }
        if (!str_starts_with($u, 'http') && !str_starts_with($u, '/') && !str_starts_with($u, 'data:')) {
            continue;
        }
        if (!in_array($u, $out, true)) {
            $out[] = $u;
        }
        if (count($out) >= 15) {
            break;
        }
    }
    return $out;
}

function souq_ai_persona_hint(string $persona): string
{
    return match ($persona) {
        'minimalist' => 'minimalist and modern style, clean negative space',
        'luxury' => 'luxury cinematic lighting, premium refined aesthetic',
        'vibrant' => 'vibrant energetic color blocking, bold commercial energy',
        'eco' => 'eco-friendly natural materials, soft organic textures',
        'traditional_saudi' => 'Saudi heritage elegance, warm hospitality mood',
        'playful' => 'playful friendly lifestyle composition',
        'cinematic' => 'cinematic shallow depth of field, dramatic premium light',
        default => 'modern clean commercial brand style',
    };
}

function souq_ai_campaign_hint(string $campaign): string
{
    return match ($campaign) {
        'founding_day' => 'Saudi Founding Day campaign mood while preserving store brand colors',
        'ramadan' => 'Ramadan campaign atmosphere while preserving store brand colors',
        'eid' => 'Eid celebration campaign mood while preserving store brand colors',
        'national_day' => 'Saudi National Day campaign mood while preserving store brand colors',
        'black_friday' => 'Black Friday promotional urgency while preserving store brand colors',
        'white_friday' => 'White Friday KSA sale campaign while preserving store brand colors',
        'back_to_school' => 'back-to-school campaign mood while preserving store brand colors',
        'mothers_day' => 'Mother\'s Day gift campaign mood while preserving store brand colors',
        'seasonal_sale' => 'seasonal sale promotional layout while preserving store brand colors',
        default => '',
    };
}

/**
 * @param array{
 *   palette_hex?: list<string>|null,
 *   persona?: string|null,
 *   brand_lock?: bool,
 *   campaign_preset?: string|null,
 *   product_injection?: bool,
 *   match_perspective?: bool,
 *   accent_color?: string|null
 * } $brand
 */
function souq_ai_brand_merge_prompt(string $userPrompt, array $brand = []): string
{
    $prompt = trim($userPrompt);
    if ($prompt === '' || empty($brand['brand_lock'])) {
        return $prompt;
    }
    $parts = [$prompt];
    $persona = strtolower(trim((string)($brand['persona'] ?? 'modern')));
    if (!in_array($persona, souq_ai_brand_personas(), true)) {
        $persona = 'modern';
    }
    $parts[] = souq_ai_persona_hint($persona);
    $colors = souq_ai_normalize_palette($brand['palette_hex'] ?? null);
    $accent = souq_ai_normalize_hex($brand['accent_color'] ?? null);
    if ($accent !== null && !in_array($accent, $colors, true)) {
        array_unshift($colors, $accent);
    }
    if ($colors !== []) {
        $parts[] = 'dominant brand colors strictly: ' . implode(' and ', array_slice($colors, 0, 5));
        $parts[] = 'apply these hex colors to backgrounds, decorative elements, and lighting color grade — do not invent off-brand hues';
    }
    $campaign = strtolower(trim((string)($brand['campaign_preset'] ?? 'none')));
    $cHint = souq_ai_campaign_hint(in_array($campaign, souq_ai_campaign_presets(), true) ? $campaign : 'none');
    if ($cHint !== '') {
        $parts[] = $cHint;
    }
    if (!empty($brand['product_injection'])) {
        $parts[] = 'keep the uploaded product photorealistic and unchanged in shape/logo/label; remove or replace only the background';
        if (!empty($brand['match_perspective'])) {
            $parts[] = 'match lighting, shadows, camera angle, and scale of the original product photo for a realistic composite';
        }
    }
    $parts[] = 'high quality commercial 4K look, Saudi e-commerce ready';
    return implode(', ', $parts);
}

function souq_ai_load_brand_profile(PDO $pdo, string $storeId): array
{
    $st = $pdo->prepare('SELECT * FROM store_ai_brand_profiles WHERE store_id = ? LIMIT 1');
    $st->execute([$storeId]);
    $row = $st->fetch(PDO::FETCH_ASSOC) ?: null;
    $store = souq_store_row($pdo, $storeId);
    $palette = [];
    $refs = [];
    if ($row) {
        $palette = souq_ai_normalize_palette(json_decode((string)($row['palette_hex'] ?? '[]'), true));
        $refs = souq_ai_normalize_style_refs(json_decode((string)($row['style_reference_urls'] ?? '[]'), true));
    } elseif (!empty($store['accent_color'])) {
        $palette = souq_ai_normalize_palette([$store['accent_color']]);
    }
    $persona = (string)($row['persona'] ?? 'modern');
    if (!in_array($persona, souq_ai_brand_personas(), true)) {
        $persona = 'modern';
    }
    $count = count($refs);
    return [
        'store_id' => $storeId,
        'palette_hex' => $palette,
        'persona' => $persona,
        'brand_lock_default' => $row ? (bool)(int)($row['brand_lock_default'] ?? 1) : true,
        'logo_overlay_enabled' => $row ? (bool)(int)($row['logo_overlay_enabled'] ?? 0) : false,
        'logo_overlay_position' => (string)($row['logo_overlay_position'] ?? 'bottom_end'),
        'logo_url' => ($row['logo_url'] ?? null) ?: ($store['logo'] ?? null),
        'store_accent_color' => $store['accent_color'] ?? null,
        'style_reference_urls' => $refs,
        'style_reference_count' => $count,
        'style_reference_status' => $count >= 10 ? 'ready' : ($count > 0 ? 'partial' : 'waiting'),
        'style_reference_target_min' => 10,
        'style_reference_target_max' => 15,
        'persisted' => (bool)$row,
    ];
}

/** @param array{model?:string,aspect?:string,image_size?:string,style?:string,negative_prompt?:string,brand_locked?:bool,product_image?:array{mime:string,base64:string}|null,style_reference_images?:list<array{mime:string,base64:string}>|null} $options */
function souq_gemini_generate_image(string $prompt, array $options = []): array
{
    $env = souq_load_root_env();
    $apiKey = souq_gemini_api_key();
    if ($apiKey === '' || $apiKey === 'MY_GEMINI_API_KEY') {
        return ['ok' => false, 'code' => 'provider_not_connected', 'message' => 'AI image provider is not connected.'];
    }

    $model = souq_ai_resolve_model($options['model'] ?? null, $env);
    $aspect = (string)($options['aspect'] ?? '1:1');
    if (!in_array($aspect, ['1:1', '4:5', '9:16', '16:9', '3:4', '4:3'], true)) {
        $aspect = '1:1';
    }
    $imageSize = strtoupper(trim((string)($options['image_size'] ?? '1K')));
    if (!in_array($imageSize, ['1K', '2K', '4K'], true)) {
        $imageSize = '1K';
    }
    if ($imageSize === '4K' && !str_contains($model, 'pro')) {
        $imageSize = '2K';
    }
    $style = trim((string)($options['style'] ?? ''));
    $negative = trim((string)($options['negative_prompt'] ?? ''));
    $brandLocked = !empty($options['brand_locked']);
    $styleHint = match ($style) {
        'studio' => 'Professional product studio photography, softbox lighting, clean background.',
        'lifestyle' => 'Lifestyle commercial photography, natural light, authentic Saudi market feel.',
        'flat' => 'Clean flat illustration, bold shapes, modern e-commerce graphic.',
        'cinematic' => 'Cinematic lighting, shallow depth of field, premium campaign look.',
        'minimal' => 'Minimalist composition, generous negative space, elegant branding aesthetic.',
        default => 'High-quality commercial marketing visual.',
    };

    $text = 'Create a high-quality Saudi e-commerce marketing visual. No watermarks, no logos of other brands, suitable for store social posts. '
        . $styleHint . ' Composition aspect ' . $aspect . '. ';
    if ($brandLocked) {
        $text .= 'Brand Lock is ON: strictly honor the brand colors, persona, and style cues in the prompt; do not invent off-brand palettes. ';
    }
    $text .= 'Prompt: ' . trim($prompt);
    if ($negative !== '') {
        $text .= ' Avoid: ' . $negative . '.';
    }

    $parts = [];
    $product = $options['product_image'] ?? null;
    if (is_array($product) && !empty($product['base64'])) {
        $parts[] = [
            'inline_data' => [
                'mime_type' => (string)($product['mime'] ?? 'image/png'),
                'data' => (string)$product['base64'],
            ],
        ];
        $text .= ' The first attached image is the REAL product photo: cut out / place this exact product into a brand-consistent professional scene; preserve product identity, labels, and proportions.';
    }
    $styleRefs = $options['style_reference_images'] ?? null;
    if (is_array($styleRefs)) {
        $added = 0;
        foreach ($styleRefs as $ref) {
            if (!is_array($ref) || empty($ref['base64']) || $added >= 4) {
                continue;
            }
            $parts[] = [
                'inline_data' => [
                    'mime_type' => (string)($ref['mime'] ?? 'image/jpeg'),
                    'data' => (string)$ref['base64'],
                ],
            ];
            $added++;
        }
        if ($added > 0) {
            $text .= ' Additional attached images are this store\'s style references — match their visual soul, materials, and aesthetic (not copy their products).';
        }
    }
    $parts[] = ['text' => $text];
    $temperature = $brandLocked ? 0.55 : 0.85;
    $textOnlyParts = array_values(array_filter($parts, static fn ($p) => is_array($p) && isset($p['text'])));

    $configs = [
        [
            'responseModalities' => ['TEXT', 'IMAGE'],
            'temperature' => $temperature,
            'imageConfig' => ['aspectRatio' => $aspect, 'imageSize' => $imageSize],
        ],
        [
            'responseModalities' => ['IMAGE'],
            'temperature' => $temperature,
            'imageConfig' => ['aspectRatio' => $aspect],
        ],
        [
            'temperature' => $temperature,
            'imageConfig' => ['aspectRatio' => $aspect],
        ],
        [
            'temperature' => $temperature,
        ],
    ];

    $url = 'https://generativelanguage.googleapis.com/v1beta/models/' . rawurlencode($model) . ':generateContent?key=' . rawurlencode($apiKey);
    $lastFail = ['ok' => false, 'code' => 'provider_error', 'message' => 'AI image provider returned an error.'];
    $usedModel = $model;
    $usedParts = $parts;

    $tryOnce = static function (string $tryUrl, string $tryModel, array $tryParts, array $genConfig) use (&$lastFail, $apiKey): ?array {
        $payload = [
            'contents' => [['parts' => $tryParts]],
            'generationConfig' => $genConfig,
        ];
        $res = souq_gemini_curl_json($tryUrl, $payload, 120, $apiKey);
        if ($res['raw'] !== false && $res['status'] >= 200 && $res['status'] < 300) {
            $parsed = souq_gemini_parse_image((string)$res['raw'], $tryModel);
            if (!empty($parsed['ok'])) {
                return $parsed;
            }
            // 200 but no image bytes — keep message, try next config/model.
            if (($parsed['code'] ?? '') === 'safety_blocked') {
                $lastFail = $parsed;
                return ['__terminal' => true] + $parsed;
            }
            $lastFail = $parsed;
            return null;
        }

        $msg = $res['err'] !== '' ? $res['err'] : 'AI image provider returned an error.';
        $decoded = json_decode((string)$res['raw'], true);
        if (is_array($decoded) && !empty($decoded['error']['message'])) {
            $msg = (string)$decoded['error']['message'];
        }
        if (stripos($msg, 'not found') !== false || stripos($msg, 'is not supported') !== false) {
            $msg = 'Selected AI image model is unavailable. Try Flash Lite or Flash Image and retry.';
        }
        $code = 'provider_error';
        if (
            $res['status'] === 429
            || stripos($msg, 'quota') !== false
            || stripos($msg, 'rate limit') !== false
            || stripos($msg, 'RESOURCE_EXHAUSTED') !== false
            || stripos($msg, 'limit: 0') !== false
            || stripos($msg, 'billing') !== false
        ) {
            $code = 'provider_quota_exceeded';
            $msg = 'Google AI free quota is exhausted for now. Wait for reset or enable billing in Google AI Studio, then retry.';
        }
        $lastFail = ['ok' => false, 'code' => $code, 'message' => mb_substr($msg, 0, 280)];
        if ($code === 'provider_quota_exceeded') {
            return ['__terminal' => true] + $lastFail;
        }
        return null;
    };

    foreach ($configs as $genConfig) {
        $hit = $tryOnce($url, $usedModel, $usedParts, $genConfig);
        if (is_array($hit) && !empty($hit['__terminal'])) {
            unset($hit['__terminal']);
            return $hit;
        }
        if (is_array($hit) && !empty($hit['ok'])) {
            return $hit;
        }
    }

    // Drop product/style attachments — oversized multimodal payloads often 400.
    if (count($textOnlyParts) > 0 && count($textOnlyParts) < count($parts)) {
        $usedParts = $textOnlyParts;
        foreach ($configs as $genConfig) {
            // Prefer lean configs after stripping images.
            if (isset($genConfig['imageConfig']['imageSize'])) {
                continue;
            }
            $hit = $tryOnce($url, $usedModel, $usedParts, $genConfig);
            if (is_array($hit) && !empty($hit['__terminal'])) {
                unset($hit['__terminal']);
                return $hit;
            }
            if (is_array($hit) && !empty($hit['ok'])) {
                return $hit;
            }
        }
    }

    $fallbacks = array_values(array_filter(
        ['gemini-3.1-flash-lite-image', 'gemini-2.5-flash-image', 'gemini-3.1-flash-image'],
        static fn (string $id): bool => $id !== $model
    ));
    foreach ($fallbacks as $fallbackModel) {
        $fallbackUrl = 'https://generativelanguage.googleapis.com/v1beta/models/'
            . rawurlencode($fallbackModel)
            . ':generateContent?key='
            . rawurlencode($apiKey);
        $lean = [
            'temperature' => $temperature,
            'imageConfig' => ['aspectRatio' => $aspect],
        ];
        $hit = $tryOnce($fallbackUrl, $fallbackModel, $usedParts, $lean);
        if (is_array($hit) && !empty($hit['__terminal'])) {
            unset($hit['__terminal']);
            return $hit;
        }
        if (is_array($hit) && !empty($hit['ok'])) {
            return $hit;
        }
    }

    return $lastFail;
}

function souq_gemini_enhance_prompt(string $rawPrompt, string $locale = 'en', string $aspect = '1:1', ?string $style = null): array
{
    $apiKey = souq_gemini_api_key();
    if ($apiKey === '' || $apiKey === 'MY_GEMINI_API_KEY') {
        return ['ok' => false, 'code' => 'provider_not_connected', 'message' => 'AI image provider is not connected.'];
    }
    $wantAr = str_starts_with(strtolower($locale), 'ar');
    $instruction = $wantAr
        ? 'حسّن الوصف التالي ليصبح موجهاً تفصيلياً لتوليد صورة تسويقية لمتجر إلكتروني سعودي. أعد الموجه فقط بدون شرح، وباللغة العربية الفصحى الواضحة، مع تفاصيل الإضاءة والتكوين والخلفية والأسلوب.'
        : 'Rewrite the following into ONE detailed English image-generation prompt for a Saudi e-commerce marketing visual. Return ONLY the prompt text, no quotes or explanation. Include lighting, composition, background, camera angle, and style.';
    $instruction .= ' Target aspect ratio ' . $aspect . '.';
    if ($style) {
        $instruction .= ' Preferred style key: ' . $style . '.';
    }
    $instruction .= "\n\nMerchant note:\n" . trim($rawPrompt);

    $lastFail = ['ok' => false, 'code' => 'provider_error', 'message' => 'AI prompt enhance returned an error.'];
    foreach (souq_gemini_text_model_candidates() as $model) {
        $url = 'https://generativelanguage.googleapis.com/v1beta/models/' . rawurlencode($model) . ':generateContent';
        $res = souq_gemini_curl_json_retry($url, [
            'contents' => [['parts' => [['text' => $instruction]]]],
            'generationConfig' => souq_gemini_text_generation_config($model, [
                'temperature' => 0.7,
                'maxOutputTokens' => 512,
            ]),
        ], 18, $apiKey);

        if ($res['raw'] === false || $res['status'] < 200 || $res['status'] >= 300) {
            $msg = $res['err'] !== '' ? $res['err'] : 'AI prompt enhance returned an error.';
            $decoded = json_decode((string)$res['raw'], true);
            if (is_array($decoded) && !empty($decoded['error']['message'])) {
                $msg = (string)$decoded['error']['message'];
            }
            $lastFail = ['ok' => false, 'code' => 'provider_error', 'message' => mb_substr($msg, 0, 280)];
            continue;
        }
        $json = json_decode((string)$res['raw'], true);
        $text = '';
        foreach (($json['candidates'][0]['content']['parts'] ?? []) as $part) {
            if (!empty($part['text'])) {
                $text .= (string)$part['text'];
            }
        }
        $text = trim(preg_replace('/^["“]|["”]$/u', '', trim($text)) ?? '');
        if (mb_strlen($text) < 12) {
            $lastFail = ['ok' => false, 'code' => 'empty_result', 'message' => 'AI prompt enhance returned empty text.'];
            continue;
        }
        return ['ok' => true, 'prompt' => mb_substr($text, 0, 2000), 'model' => $model];
    }

    return $lastFail;
}

/**
 * Suggest product title + description (suggestion only — no catalog write).
 *
 * @param array{name?:string,category?:string,brand?:string,product_type?:string,store_name?:string,seed?:string,locale?:string} $input
 * @return array{ok:bool,code?:string,message?:string,title?:string,subtitle?:string,description?:string,model?:string}
 */
/**
 * Download a public product image for Gemini vision (HTTPS only, size-capped).
 * @return array{mime:string,base64:string}|null
 */
function souq_fetch_remote_image_inline(string $url, int $maxBytes = 3500000): ?array
{
    $url = trim($url);
    if ($url === '' || !preg_match('#^https?://#i', $url)) {
        return null;
    }
    if (preg_match('#^(blob:|data:)#i', $url)) {
        return null;
    }
    $ch = curl_init($url);
    if ($ch === false) {
        return null;
    }
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_FOLLOWLOCATION => true,
        CURLOPT_MAXREDIRS => 3,
        CURLOPT_CONNECTTIMEOUT => 8,
        CURLOPT_TIMEOUT => 18,
        CURLOPT_SSL_VERIFYPEER => true,
        CURLOPT_USERAGENT => 'SouqProductAI/1.0',
        CURLOPT_HTTPHEADER => ['Accept: image/*,*/*;q=0.8'],
    ]);
    $bin = curl_exec($ch);
    $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $ctype = (string) curl_getinfo($ch, CURLINFO_CONTENT_TYPE);
    curl_close($ch);
    if ($bin === false || $status < 200 || $status >= 300 || $bin === '') {
        return null;
    }
    if (strlen($bin) < 64 || strlen($bin) > $maxBytes) {
        return null;
    }
    $mime = 'image/jpeg';
    $ctypeLow = strtolower(explode(';', $ctype)[0] ?? '');
    if (str_starts_with($ctypeLow, 'image/')) {
        $mime = $ctypeLow;
    } elseif (class_exists('finfo')) {
        $finfo = new finfo(FILEINFO_MIME_TYPE);
        $detected = $finfo->buffer($bin);
        if (is_string($detected) && str_starts_with($detected, 'image/')) {
            $mime = $detected;
        } else {
            return null;
        }
    } else {
        // Magic bytes fallback when fileinfo is unavailable.
        $head = substr($bin, 0, 12);
        if (str_starts_with($head, "\xFF\xD8\xFF")) {
            $mime = 'image/jpeg';
        } elseif (str_starts_with($head, "\x89PNG")) {
            $mime = 'image/png';
        } elseif (str_starts_with($head, 'GIF8')) {
            $mime = 'image/gif';
        } elseif (str_starts_with($head, 'RIFF') && str_contains(substr($head, 8, 4), 'WEBP')) {
            $mime = 'image/webp';
        } else {
            return null;
        }
    }
    if (!in_array($mime, ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'], true)) {
        return null;
    }
    if ($mime === 'image/jpg') {
        $mime = 'image/jpeg';
    }

    return [
        'mime' => $mime,
        'base64' => base64_encode($bin),
    ];
}

function souq_gemini_suggest_product_copy(array $input): array
{
    $apiKey = souq_gemini_api_key();
    if ($apiKey === '' || $apiKey === 'MY_GEMINI_API_KEY') {
        return [
            'ok' => false,
            'code' => 'provider_not_connected',
            'message' => 'AI text provider is not connected. Set GEMINI_API_KEY on the API server.',
        ];
    }
    $locale = strtolower(trim((string)($input['locale'] ?? 'en')));
    $wantAr = str_starts_with($locale, 'ar');
    $name = trim((string)($input['name'] ?? ''));
    $category = trim((string)($input['category'] ?? ''));
    $brand = trim((string)($input['brand'] ?? ''));
    $productType = trim((string)($input['product_type'] ?? ''));
    $storeName = trim((string)($input['store_name'] ?? ''));
    $seed = trim((string)($input['seed'] ?? ''));
    $imageUrl = trim((string)($input['image_url'] ?? ''));
    $availableCategories = [];
    if (is_array($input['available_categories'] ?? null)) {
        foreach ($input['available_categories'] as $c) {
            $c = trim((string)$c);
            if ($c !== '' && mb_strlen($c) <= 120) {
                $availableCategories[] = $c;
            }
            if (count($availableCategories) >= 80) {
                break;
            }
        }
    }
    $availableBrands = [];
    if (is_array($input['available_brands'] ?? null)) {
        foreach ($input['available_brands'] as $b) {
            $b = trim((string)$b);
            if ($b !== '' && mb_strlen($b) <= 80) {
                $availableBrands[] = $b;
            }
            if (count($availableBrands) >= 60) {
                break;
            }
        }
    }
    $catalogSamples = [];
    if (is_array($input['catalog_samples'] ?? null)) {
        foreach ($input['catalog_samples'] as $row) {
            if (!is_array($row)) {
                continue;
            }
            $sampleName = trim((string)($row['name'] ?? ''));
            $sampleNameAr = trim((string)($row['name_ar'] ?? ''));
            if ($sampleName === '' && $sampleNameAr === '') {
                continue;
            }
            $sample = [
                'name' => mb_substr($sampleName, 0, 120),
                'name_ar' => mb_substr($sampleNameAr, 0, 120),
                'brand' => mb_substr(trim((string)($row['brand'] ?? '')), 0, 80),
                'category' => mb_substr(trim((string)($row['category'] ?? '')), 0, 120),
                'sku' => mb_substr(trim((string)($row['sku'] ?? '')), 0, 60),
            ];
            if (isset($row['price']) && $row['price'] !== null && $row['price'] !== '') {
                $p = (float)$row['price'];
                if ($p > 0 && $p < 500000) {
                    $sample['price_sar'] = round($p, 2);
                }
            }
            $tags = [];
            if (is_array($row['tags'] ?? null)) {
                foreach ($row['tags'] as $tag) {
                    $t = trim((string)$tag);
                    if ($t !== '' && mb_strlen($t) <= 40) {
                        $tags[] = $t;
                    }
                    if (count($tags) >= 6) {
                        break;
                    }
                }
            }
            if ($tags !== []) {
                $sample['tags'] = $tags;
            }
            $catalogSamples[] = $sample;
            if (count($catalogSamples) >= 12) {
                break;
            }
        }
    }

    $inline = $imageUrl !== '' ? souq_fetch_remote_image_inline($imageUrl) : null;

    if (mb_strlen($name) < 2 && !$inline) {
        return [
            'ok' => false,
            'code' => 'missing_context',
            'message' => 'Add a product image or enter a product name so AI can fetch real product details.',
        ];
    }

    $facts = [];
    if (mb_strlen($name) >= 2) {
        $facts[] = 'Product name: ' . $name;
    } else {
        $facts[] = 'Product name not set yet — derive title/model from the attached photo and catalog samples.';
    }
    if ($category !== '') {
        $facts[] = 'Current category: ' . $category;
    }
    if ($brand !== '') {
        $facts[] = 'Current brand: ' . $brand;
    }
    if ($productType !== '') {
        $facts[] = 'Product type: ' . $productType;
    }
    if ($storeName !== '') {
        $facts[] = 'Store: ' . $storeName;
    }
    if ($seed !== '') {
        $facts[] = 'Merchant notes: ' . $seed;
    }
    if ($availableCategories !== []) {
        $facts[] = 'Store category options (prefer exact matches only): ' . implode(' | ', $availableCategories);
    }
    if ($availableBrands !== []) {
        $facts[] = 'Store brand options (prefer exact matches when possible): ' . implode(' | ', $availableBrands);
    }
    if ($catalogSamples !== []) {
        $facts[] = 'Previous real products in THIS store catalog (use as reference for brand/category/tags/price band when the same or very similar model appears — never invent fake products): '
            . json_encode($catalogSamples, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }
    if ($inline) {
        $facts[] = 'A real product photo is attached — read brand/logo, model text, labels, visible specs, and any printed SAR price from the image.';
    }

    $instruction = implode("\n", [
        'You enrich Saudi e-commerce product catalog fields from the REAL product photo and/or name, using prior store catalog rows as reference.',
        'Always return BOTH Arabic and English text for every copy field (bilingual). Arabic values = formal Arabic only (no English words). English values = English only (no Arabic words). Brand names and model codes may stay as printed.',
        'Return ONLY valid JSON with keys: title_en, title_ar, subtitle_en, subtitle_ar, description_en, description_ar, seo_title_en, seo_title_ar, seo_description_en, seo_description_ar, seo_keywords_en, seo_keywords_ar, tags_en, tags_ar, brand, categories, price_sar, price_source, google_taxonomy, barcode, weight_kg.',
        'title_en / title_ar = accurate product display names, max 80 chars each.',
        'subtitle_en / subtitle_ar = one short factual marketing line each, max 120 chars.',
        'description_en / description_ar = 2-4 short HTML <p> paragraphs each based on identifiable product facts from name/image/catalog. No invented reviews, ratings, or competitor claims.',
        'seo_title_* max 60 chars; seo_description_* max 155 chars — honest Saudi shopper SEO in that language.',
        'seo_keywords_en / seo_keywords_ar = comma-separated 4-8 real keywords for that language.',
        'tags_en / tags_ar = JSON arrays of 3-6 short catalog tags in that language. Prefer tags style from prior catalog samples when similar. No fake sales numbers.',
        'brand = real brand if identifiable from name, image logo/text, or matching catalog sample; else empty string. Prefer a store brand option when it matches.',
        'categories = JSON array of 1-3 labels chosen ONLY from the store category options list when provided; if no good match, return []. Never invent unrelated categories.',
        'price_sar = number in Saudi Riyal ONLY if (1) clearly printed on the image, (2) highly certain official list price for this exact model, OR (3) a catalog sample is clearly the same/very similar model — then reuse that sample price. Otherwise null. NEVER guess a random price.',
        'price_source = "image" | "known_model" | "catalog_match" | null matching price_sar.',
        'google_taxonomy = short Google product category path if confidently known, else empty string.',
        'barcode = only if clearly readable on the image, else empty string.',
        'weight_kg = only if clearly printed on packaging/image, else null.',
        'Do NOT invent stock, SKU, ratings, fake engagement, or dummy commerce metrics.',
        'Facts:',
        implode("\n", $facts),
    ]);

    $parts = [];
    if ($inline) {
        $parts[] = [
            'inline_data' => [
                'mime_type' => $inline['mime'],
                'data' => $inline['base64'],
            ],
        ];
    }
    $parts[] = ['text' => $instruction];

    $lastFail = ['ok' => false, 'code' => 'provider_error', 'message' => 'AI product copy returned an error.'];
    $timeout = $inline ? 45 : 28;
    foreach (souq_gemini_text_model_candidates() as $model) {
        $url = 'https://generativelanguage.googleapis.com/v1beta/models/' . rawurlencode($model) . ':generateContent';
        $res = souq_gemini_curl_json_retry($url, [
            'contents' => [['parts' => $parts]],
            'generationConfig' => souq_gemini_text_generation_config($model, [
                'temperature' => 0.35,
                'maxOutputTokens' => 2048,
                'responseMimeType' => 'application/json',
            ]),
        ], $timeout, $apiKey);

        if ($res['raw'] === false || $res['status'] < 200 || $res['status'] >= 300) {
            $msg = $res['err'] !== '' ? $res['err'] : 'AI product copy returned an error.';
            $decoded = json_decode((string)$res['raw'], true);
            if (is_array($decoded) && !empty($decoded['error']['message'])) {
                $msg = (string)$decoded['error']['message'];
            }
            $code = 'provider_error';
            $low = strtolower($msg);
            if (
                str_contains($low, 'quota')
                || str_contains($low, 'rate limit')
                || str_contains($low, 'resource_exhausted')
                || (int)$res['status'] === 429
            ) {
                $code = 'quota_exceeded';
                $msg = 'AI quota exceeded for this Google key. Wait for the free-tier reset, or set a billed GEMINI_API_KEY on the API server.';
            } elseif ((int)$res['status'] === 503 || str_contains($low, 'high demand')) {
                $code = 'provider_busy';
                $msg = 'AI model is busy (high demand). Try again in a minute.';
            }
            $lastFail = ['ok' => false, 'code' => $code, 'message' => mb_substr($msg, 0, 280)];
            continue;
        }

        $json = json_decode((string)$res['raw'], true);
        $text = '';
        foreach (($json['candidates'][0]['content']['parts'] ?? []) as $part) {
            if (!empty($part['text'])) {
                $text .= (string)$part['text'];
            }
        }
        $text = trim($text);
        $text = preg_replace('/^```(?:json)?\s*|\s*```$/u', '', $text) ?? $text;
        $decoded = json_decode($text, true);
        if (!is_array($decoded)) {
            $lastFail = ['ok' => false, 'code' => 'empty_result', 'message' => 'AI product copy returned invalid JSON.'];
            continue;
        }
        $titleEn = trim((string)($decoded['title_en'] ?? $decoded['title'] ?? ''));
        $titleAr = trim((string)($decoded['title_ar'] ?? ''));
        $subtitleEn = trim((string)($decoded['subtitle_en'] ?? $decoded['subtitle'] ?? ''));
        $subtitleAr = trim((string)($decoded['subtitle_ar'] ?? ''));
        $descriptionEn = trim((string)($decoded['description_en'] ?? $decoded['description'] ?? ''));
        $descriptionAr = trim((string)($decoded['description_ar'] ?? ''));
        $seoTitleEn = trim((string)($decoded['seo_title_en'] ?? $decoded['seo_title'] ?? ''));
        $seoTitleAr = trim((string)($decoded['seo_title_ar'] ?? ''));
        $seoDescriptionEn = trim((string)($decoded['seo_description_en'] ?? $decoded['seo_description'] ?? ''));
        $seoDescriptionAr = trim((string)($decoded['seo_description_ar'] ?? ''));
        $seoKeywordsEn = trim((string)($decoded['seo_keywords_en'] ?? $decoded['seo_keywords'] ?? ''));
        $seoKeywordsAr = trim((string)($decoded['seo_keywords_ar'] ?? ''));
        $title = $wantAr ? ($titleAr !== '' ? $titleAr : $titleEn) : ($titleEn !== '' ? $titleEn : $titleAr);
        $subtitle = $wantAr ? ($subtitleAr !== '' ? $subtitleAr : $subtitleEn) : ($subtitleEn !== '' ? $subtitleEn : $subtitleAr);
        $description = $wantAr
            ? ($descriptionAr !== '' ? $descriptionAr : $descriptionEn)
            : ($descriptionEn !== '' ? $descriptionEn : $descriptionAr);
        $seoTitle = $wantAr ? ($seoTitleAr !== '' ? $seoTitleAr : $seoTitleEn) : ($seoTitleEn !== '' ? $seoTitleEn : $seoTitleAr);
        $seoDescription = $wantAr
            ? ($seoDescriptionAr !== '' ? $seoDescriptionAr : $seoDescriptionEn)
            : ($seoDescriptionEn !== '' ? $seoDescriptionEn : $seoDescriptionAr);
        $outBrand = trim((string)($decoded['brand'] ?? ''));
        $googleTaxonomy = trim((string)($decoded['google_taxonomy'] ?? ''));
        $barcode = trim((string)($decoded['barcode'] ?? ''));
        $parseTags = static function ($raw): array {
            $out = [];
            if (!is_array($raw)) {
                return $out;
            }
            foreach ($raw as $tag) {
                $t = trim((string)$tag);
                if ($t === '' || mb_strlen($t) > 40) {
                    continue;
                }
                $out[] = $t;
                if (count($out) >= 8) {
                    break;
                }
            }
            return $out;
        };
        $tagsEn = $parseTags($decoded['tags_en'] ?? ($wantAr ? [] : ($decoded['tags'] ?? [])));
        $tagsAr = $parseTags($decoded['tags_ar'] ?? ($wantAr ? ($decoded['tags'] ?? []) : []));
        $tags = $wantAr ? ($tagsAr !== [] ? $tagsAr : $tagsEn) : ($tagsEn !== [] ? $tagsEn : $tagsAr);
        $catsRaw = $decoded['categories'] ?? [];
        $categoriesOut = [];
        if (is_array($catsRaw)) {
            foreach ($catsRaw as $c) {
                $c = trim((string)$c);
                if ($c === '' || mb_strlen($c) > 120) {
                    continue;
                }
                if ($availableCategories !== []) {
                    $hit = null;
                    foreach ($availableCategories as $opt) {
                        if (mb_strtolower($opt) === mb_strtolower($c)) {
                            $hit = $opt;
                            break;
                        }
                    }
                    if ($hit === null) {
                        foreach ($availableCategories as $opt) {
                            $ol = mb_strtolower($opt);
                            $cl = mb_strtolower($c);
                            if (str_contains($ol, $cl) || str_contains($cl, $ol)) {
                                $hit = $opt;
                                break;
                            }
                        }
                    }
                    if ($hit === null) {
                        continue;
                    }
                    $c = $hit;
                }
                if (!in_array($c, $categoriesOut, true)) {
                    $categoriesOut[] = $c;
                }
                if (count($categoriesOut) >= 3) {
                    break;
                }
            }
        }
        $priceSar = null;
        $priceSource = null;
        if (array_key_exists('price_sar', $decoded) && $decoded['price_sar'] !== null && $decoded['price_sar'] !== '') {
            $p = (float)$decoded['price_sar'];
            $src = strtolower(trim((string)($decoded['price_source'] ?? '')));
            if ($p > 0 && $p < 500000 && ($src === 'image' || $src === 'known_model' || $src === 'catalog_match')) {
                $priceSar = round($p, 2);
                $priceSource = $src;
            }
        }
        $weightKg = null;
        if (array_key_exists('weight_kg', $decoded) && $decoded['weight_kg'] !== null && $decoded['weight_kg'] !== '') {
            $w = (float)$decoded['weight_kg'];
            if ($w > 0 && $w < 500) {
                $weightKg = round($w, 3);
            }
        }
        if (mb_strlen($title) < 2 && mb_strlen($description) < 8) {
            $lastFail = ['ok' => false, 'code' => 'empty_result', 'message' => 'AI product copy returned empty text.'];
            continue;
        }
        if ($title === '') {
            $title = $name;
        }
        if ($seoTitle === '' && $title !== '') {
            $seoTitle = mb_substr($title, 0, 60);
        }
        if ($seoDescription === '' && $description !== '') {
            $plain = trim(preg_replace('/\s+/u', ' ', strip_tags($description)) ?? '');
            $seoDescription = mb_substr($plain, 0, 155);
        }
        if ($outBrand !== '' && $availableBrands !== []) {
            foreach ($availableBrands as $ob) {
                if (mb_strtolower($ob) === mb_strtolower($outBrand)) {
                    $outBrand = $ob;
                    break;
                }
            }
        }

        return [
            'ok' => true,
            'title' => mb_substr($title, 0, 120),
            'subtitle' => mb_substr($subtitle, 0, 200),
            'description' => mb_substr($description, 0, 8000),
            'seo_title' => mb_substr($seoTitle, 0, 70),
            'seo_description' => mb_substr($seoDescription, 0, 160),
            'tags' => $tags,
            'title_en' => mb_substr($titleEn !== '' ? $titleEn : $title, 0, 120),
            'title_ar' => mb_substr($titleAr !== '' ? $titleAr : ($wantAr ? $title : ''), 0, 120),
            'subtitle_en' => mb_substr($subtitleEn !== '' ? $subtitleEn : $subtitle, 0, 200),
            'subtitle_ar' => mb_substr($subtitleAr !== '' ? $subtitleAr : ($wantAr ? $subtitle : ''), 0, 200),
            'description_en' => mb_substr($descriptionEn !== '' ? $descriptionEn : $description, 0, 8000),
            'description_ar' => mb_substr($descriptionAr !== '' ? $descriptionAr : ($wantAr ? $description : ''), 0, 8000),
            'seo_title_en' => mb_substr($seoTitleEn !== '' ? $seoTitleEn : $seoTitle, 0, 70),
            'seo_title_ar' => mb_substr($seoTitleAr !== '' ? $seoTitleAr : ($wantAr ? $seoTitle : ''), 0, 70),
            'seo_description_en' => mb_substr($seoDescriptionEn !== '' ? $seoDescriptionEn : $seoDescription, 0, 160),
            'seo_description_ar' => mb_substr($seoDescriptionAr !== '' ? $seoDescriptionAr : ($wantAr ? $seoDescription : ''), 0, 160),
            'seo_keywords_en' => mb_substr($seoKeywordsEn, 0, 240),
            'seo_keywords_ar' => mb_substr($seoKeywordsAr, 0, 240),
            'tags_en' => $tagsEn !== [] ? $tagsEn : $tags,
            'tags_ar' => $tagsAr !== [] ? $tagsAr : ($wantAr ? $tags : []),
            'brand' => mb_substr($outBrand, 0, 80),
            'categories' => $categoriesOut,
            'price_sar' => $priceSar,
            'price_source' => $priceSource,
            'google_taxonomy' => mb_substr($googleTaxonomy, 0, 160),
            'barcode' => mb_substr(preg_replace('/\s+/', '', $barcode) ?? '', 0, 64),
            'weight_kg' => $weightKg,
            'used_image' => $inline !== null,
            'model' => $model,
        ];
    }

    return $lastFail;
}

function souq_media_row(array $row): array
{
    $v = (int)($row['version'] ?? 1);
    $url = (string)($row['url'] ?? '');
    $path = strtok($url, '?') ?: $url;
    $stamp = !empty($row['updated_at']) ? strtotime((string)$row['updated_at']) : false;
    $versioned = $path !== '' ? ($path . '?v=' . ($stamp ?: $v)) : $url;
    $width = $row['width'] ?? null;
    $height = $row['height'] ?? null;
    return [
        'id' => $row['id'] ?? '',
        'store_id' => $row['store_id'] ?? '',
        'file_name' => $row['file_name'] ?? '',
        'file_type' => $row['file_type'] ?? 'image',
        'mime' => $row['mime'] ?? null,
        'size_bytes' => (int)($row['size_bytes'] ?? 0),
        'width' => $width !== null && $width !== '' ? (int)$width : null,
        'height' => $height !== null && $height !== '' ? (int)$height : null,
        'url' => $versioned,
        'optimized_url' => $versioned,
        'webp_url' => $versioned,
        'thumbnail_url' => $versioned,
        'poster_url' => $row['poster_url'] ?? null,
        'alt' => $row['alt'] ?? null,
        'caption' => $row['caption'] ?? null,
        'folder' => $row['folder'] ?? 'general',
        'processing_status' => $row['processing_status'] ?? 'ready',
        'optimization_status' => $row['optimization_status'] ?? 'optimized',
        'version' => $v,
        'metadata' => !empty($row['metadata']) ? (json_decode((string)$row['metadata'], true) ?: null) : null,
        'created_at' => $row['created_at'] ?? null,
        'updated_at' => $row['updated_at'] ?? null,
    ];
}

function souq_save_binary_media(PDO $pdo, string $storeId, string $binary, string $mime, string $fileName, string $folder, ?string $alt, ?string $caption, ?array $metadata): array
{
    require_once __DIR__ . '/session_lite.php';
    $ext = souq_media_sniff($binary, $mime)[0] ?? 'jpg';
    $safe = substr(preg_replace('/[^a-zA-Z0-9_-]+/', '-', pathinfo($fileName, PATHINFO_FILENAME)) ?: 'media', 0, 80);
    $filename = $safe . '-' . time() . '-' . bin2hex(random_bytes(4)) . '.' . $ext;
    $storeDir = preg_replace('/[^a-zA-Z0-9_-]/', '', $storeId);
    $uploadDir = dirname(__DIR__) . '/images/uploads/' . $storeDir;
    if (!is_dir($uploadDir)) {
        @mkdir($uploadDir, 0755, true);
    }
    $dest = $uploadDir . '/' . $filename;
    file_put_contents($dest, $binary);
    $url = '/images/uploads/' . $storeDir . '/' . $filename;
    $width = null;
    $height = null;
    if (function_exists('getimagesizefromstring')) {
        $info = @getimagesizefromstring($binary);
        if (is_array($info)) {
            $width = $info[0] ?? null;
            $height = $info[1] ?? null;
        }
    }
    $id = 'med-' . substr(md5(uniqid($storeId, true)), 0, 12);
    $now = date('c');
    $pdo->prepare('INSERT INTO media (id, store_id, file_name, file_type, mime, size_bytes, width, height, url, optimized_url, webp_url, thumbnail_url, alt, caption, folder, processing_status, optimization_status, version, metadata, created_at, updated_at)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
        ->execute([
            $id, $storeId, $filename, 'image', $mime, strlen($binary), $width, $height,
            $url, $url, $url, $url, $alt ?: $safe, $caption, $folder, 'ready', 'optimized', 1,
            $metadata ? json_encode($metadata, JSON_UNESCAPED_UNICODE) : null, $now, $now,
        ]);
    $st = $pdo->prepare('SELECT * FROM media WHERE id = ? AND store_id = ?');
    $st->execute([$id, $storeId]);
    return souq_media_row($st->fetch());
}

/** @return bool */
function souq_table_exists(PDO $pdo, string $table): bool
{
    try {
        $driver = (string) $pdo->getAttribute(PDO::ATTR_DRIVER_NAME);
        if ($driver === 'mysql') {
            $st = $pdo->prepare(
                'SELECT 1 FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = ? LIMIT 1'
            );
            $st->execute([$table]);
            return (bool) $st->fetchColumn();
        }
        $st = $pdo->prepare("SELECT name FROM sqlite_master WHERE type='table' AND name = ? LIMIT 1");
        $st->execute([$table]);
        return (bool) $st->fetchColumn();
    } catch (Throwable) {
        return false;
    }
}

/** Catalog Free/Paid/Pro/Premium/Custom — matches apps/api Plans support. */
/** Lift legacy Premium 500 SAR rows to the 600 SAR catalog price. */
function souq_heal_premium_plan_price(PDO $pdo): void
{
    if (!souq_table_exists($pdo, 'plans')) {
        return;
    }
    try {
        $pdo->prepare("UPDATE plans SET price_sar = 600, updated_at = ? WHERE code = 'premium' AND price_sar = 500")
            ->execute([date('Y-m-d H:i:s')]);
    } catch (Throwable) {
        /* keep prior row */
    }
}

function souq_plans_catalog(): array
{
    return [
        ['code' => 'free', 'id' => 'plan-free', 'name' => 'Free', 'name_ar' => 'مجاني', 'price_sar' => 0, 'currency' => 'SAR', 'product_limit' => 50, 'order_limit' => 100, 'storage_mb' => 512, 'team_seats' => 1, 'features' => ['catalog', 'orders', 'basic_seo', 'themes_basic', 'media_studio', 'whatsapp']],
        ['code' => 'paid', 'id' => 'plan-paid', 'name' => 'Paid', 'name_ar' => 'مدفوع', 'price_sar' => null, 'currency' => 'SAR', 'product_limit' => 500, 'order_limit' => 2000, 'storage_mb' => 5120, 'team_seats' => 5, 'features' => ['catalog', 'orders', 'seo', 'coupons', 'shipping', 'analytics', 'reports', 'themes_basic', 'media_studio', 'whatsapp'], 'help_chat_ai_monthly' => 100],
        ['code' => 'starter', 'id' => 'plan-starter', 'name' => 'Starter', 'name_ar' => 'أساسي', 'price_sar' => 100, 'currency' => 'SAR', 'product_limit' => 250, 'order_limit' => 500, 'storage_mb' => 2048, 'team_seats' => 2, 'features' => ['catalog', 'orders', 'basic_seo', 'seo', 'coupons', 'shipping', 'themes_basic', 'media_studio', 'whatsapp']],
        ['code' => 'pro', 'id' => 'plan-pro', 'name' => 'Pro', 'name_ar' => 'احترافي', 'price_sar' => 300, 'currency' => 'SAR', 'product_limit' => 5000, 'order_limit' => null, 'storage_mb' => 51200, 'team_seats' => 20, 'features' => ['catalog', 'orders', 'seo', 'coupons', 'shipping', 'analytics', 'reports', 'themes_basic', 'themes', 'media_studio', 'custom_domain', 'whatsapp', 'social', 'openai_mgmt'], 'help_chat_ai_monthly' => 300],
        ['code' => 'premium', 'id' => 'plan-premium', 'name' => 'Premium', 'name_ar' => 'مميز', 'price_sar' => 600, 'currency' => 'SAR', 'product_limit' => null, 'order_limit' => null, 'storage_mb' => 102400, 'team_seats' => 50, 'features' => ['catalog', 'orders', 'seo', 'coupons', 'shipping', 'analytics', 'reports', 'themes_basic', 'themes', 'media_studio', 'custom_domain', 'whatsapp', 'social', 'openai_mgmt', 'backups', 'zatca', 'ai', 'api_access', 'advanced_seo', 'advanced_analytics'], 'help_chat_ai_monthly' => 500],
        ['code' => 'custom', 'id' => 'plan-custom', 'name' => 'Custom', 'name_ar' => 'مخصص', 'price_sar' => null, 'currency' => 'SAR', 'product_limit' => null, 'order_limit' => null, 'storage_mb' => null, 'team_seats' => null, 'features' => ['all']],
    ];
}

function souq_ensure_phase1_tables(PDO $pdo): void
{
    try {
        if ((string) $pdo->getAttribute(PDO::ATTR_DRIVER_NAME) !== 'mysql') {
            return;
        }
        if (!souq_table_exists($pdo, 'subscriptions')) {
            $pdo->exec(
                "CREATE TABLE IF NOT EXISTS `subscriptions` (
                    `id` VARCHAR(64) NOT NULL,
                    `store_id` VARCHAR(64) NOT NULL,
                    `plan_id` VARCHAR(64) NOT NULL,
                    `status` VARCHAR(32) NOT NULL DEFAULT 'trial',
                    `billing_interval` VARCHAR(16) NULL DEFAULT 'monthly',
                    `starts_at` TIMESTAMP NULL DEFAULT NULL,
                    `ends_at` TIMESTAMP NULL DEFAULT NULL,
                    `grace_ends_at` TIMESTAMP NULL DEFAULT NULL,
                    `renewed_at` TIMESTAMP NULL DEFAULT NULL,
                    `created_at` TIMESTAMP NULL DEFAULT NULL,
                    `updated_at` TIMESTAMP NULL DEFAULT NULL,
                    PRIMARY KEY (`id`),
                    KEY `subscriptions_store_id_index` (`store_id`)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"
            );
        }
        if (!souq_table_exists($pdo, 'onboarding_invites')) {
            $pdo->exec(
                "CREATE TABLE IF NOT EXISTS `onboarding_invites` (
                    `id` VARCHAR(64) NOT NULL,
                    `token` VARCHAR(128) NOT NULL,
                    `store_id` VARCHAR(64) NOT NULL,
                    `plan` VARCHAR(32) NOT NULL DEFAULT 'pro',
                    `label` VARCHAR(191) NOT NULL DEFAULT '',
                    `locale` VARCHAR(8) NOT NULL DEFAULT 'en',
                    `text_dir` VARCHAR(8) NOT NULL DEFAULT 'ltr',
                    `currency` VARCHAR(8) NOT NULL DEFAULT 'SAR',
                    `timezone` VARCHAR(64) NOT NULL DEFAULT 'Asia/Riyadh',
                    `expires_at` TIMESTAMP NOT NULL,
                    `used_at` TIMESTAMP NULL DEFAULT NULL,
                    `redeemed_store_id` VARCHAR(64) NULL DEFAULT NULL,
                    `created_by_user_id` VARCHAR(64) NULL DEFAULT NULL,
                    `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    PRIMARY KEY (`id`),
                    UNIQUE KEY `onboarding_invites_token_unique` (`token`),
                    UNIQUE KEY `onboarding_invites_store_id_unique` (`store_id`),
                    KEY `onboarding_invites_expires_used` (`expires_at`, `used_at`)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"
            );
        }
        if (!souq_table_exists($pdo, 'platform_settings')) {
            $pdo->exec(
                "CREATE TABLE IF NOT EXISTS `platform_settings` (
                    `id` VARCHAR(32) NOT NULL,
                    `settings` JSON NULL,
                    `updated_by_user_id` VARCHAR(64) NULL DEFAULT NULL,
                    `updated_at` TIMESTAMP NULL DEFAULT NULL,
                    `created_at` TIMESTAMP NULL DEFAULT NULL,
                    PRIMARY KEY (`id`)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"
            );
        }
        if (!souq_table_exists($pdo, 'audit_logs')) {
            $pdo->exec(
                "CREATE TABLE IF NOT EXISTS `audit_logs` (
                    `id` VARCHAR(64) NOT NULL,
                    `store_id` VARCHAR(64) NULL,
                    `user_id` VARCHAR(64) NULL,
                    `action` VARCHAR(191) NOT NULL,
                    `entity_type` VARCHAR(64) NULL,
                    `entity_id` VARCHAR(64) NULL,
                    `meta` JSON NULL,
                    `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
                    PRIMARY KEY (`id`),
                    KEY `audit_logs_store_created` (`store_id`, `created_at`)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"
            );
        }
    } catch (Throwable) {
        /* ignore — handlers degrade to empty/safe responses */
    }
}

function souq_audit_write(PDO $pdo, ?string $storeId, string $action, ?string $entityType, ?string $entityId, ?array $meta): void
{
    if (!souq_table_exists($pdo, 'audit_logs')) {
        return;
    }
    try {
        $id = 'aud-' . bin2hex(random_bytes(8));
        $safeMeta = $meta;
        if (is_array($safeMeta)) {
            foreach (['password', 'token', 'secret', 'api_key', 'otp', 'code'] as $bad) {
                if (array_key_exists($bad, $safeMeta)) {
                    $safeMeta[$bad] = '[redacted]';
                }
            }
        }
        $pdo->prepare(
            'INSERT INTO audit_logs (id, store_id, user_id, action, entity_type, entity_id, meta, created_at)
             VALUES (?,?,?,?,?,?,?,?)'
        )->execute([
            $id,
            $storeId,
            null,
            $action,
            $entityType,
            $entityId,
            $safeMeta ? json_encode($safeMeta, JSON_UNESCAPED_UNICODE) : null,
            date('Y-m-d H:i:s'),
        ]);
    } catch (Throwable) {
        /* never break primary mutation */
    }
}

/**
 * SOUQ PLUS Phase 1 Master endpoints on Hostinger PHP gateway (real MySQL).
 * @return bool true if handled
 */
function souq_platform_settings_defaults(): array
{
    return [
        'platformName' => 'Souq Platform',
        'platformNameAr' => 'منصة سوق',
        'platformTagline' => '',
        'platformTaglineAr' => '',
        'platformLogo' => '/favicon.svg',
        'loginSideImageUrl' => '',
        'loginBgSize' => 'cover',
        'loginBgPosition' => 'center',
        'loginBgRepeat' => 'no-repeat',
        'supportEmail' => 'admin@unityteck.sa',
        'timezone' => 'Asia/Riyadh',
        'defaultLocale' => 'ar',
        'defaultCurrency' => 'SAR',
        'whatsappEnabled' => false,
        'whatsappNumber' => '',
        'maintenanceMode' => false,
        'maintenanceMessage' => '',
        'maintenanceMessageAr' => '',
        'socialLinks' => [
            'twitter' => ['enabled' => false, 'url' => ''],
            'linkedin' => ['enabled' => false, 'url' => ''],
            'instagram' => ['enabled' => false, 'url' => ''],
            'youtube' => ['enabled' => false, 'url' => ''],
        ],
        'branding' => [
            'palette' => 'holst',
            'fontEn' => 'jakarta',
            'fontAr' => 'ibm-plex-ar',
            'iconStyle' => 'rounded',
            'fontWeight' => 'regular',
            'customAccentHex' => null,
            'customScrollbarHex' => null,
            'customBgHex' => null,
            'customTextHex' => null,
        ],
        'seo' => [
            'preset' => 'post_name',
            'dateInUrl' => false,
            'postType' => 'product',
            'productPattern' => '/{post_type}/{slug}',
            'categoryPattern' => '/category/{slug}',
            'blogPattern' => '/blog/{slug}',
            'pagePattern' => '/{slug}',
            'defaultOgImage' => '',
            'twitterCard' => 'summary_large_image',
        ],
    ];
}

function souq_platform_settings_merged(PDO $pdo): array
{
    $defaults = souq_platform_settings_defaults();
    if (!souq_table_exists($pdo, 'platform_settings')) {
        return $defaults;
    }
    try {
        $st = $pdo->query("SELECT settings FROM platform_settings WHERE id = 'platform' LIMIT 1");
        $row = $st ? $st->fetch(PDO::FETCH_ASSOC) : null;
        $saved = [];
        if ($row && isset($row['settings'])) {
            $decoded = is_string($row['settings']) ? json_decode($row['settings'], true) : $row['settings'];
            $saved = is_array($decoded) ? $decoded : [];
        }
        return array_replace_recursive($defaults, $saved);
    } catch (Throwable) {
        return $defaults;
    }
}

/** @param array<string,mixed> $merged */
function souq_login_bg_fit(array $merged): array
{
    return [
        'loginBgSize' => (($merged['loginBgSize'] ?? '') === 'contain') ? 'contain' : 'cover',
        'loginBgPosition' => (($merged['loginBgPosition'] ?? '') === 'crop') ? 'crop' : 'center',
        'loginBgRepeat' => (($merged['loginBgRepeat'] ?? '') === 'repeat') ? 'repeat' : 'no-repeat',
    ];
}

/** @param array<string,mixed> $row */
function souq_map_onboarding_invite(array $row): array
{
    return [
        'id' => $row['id'] ?? null,
        'token' => $row['token'] ?? '',
        'storeId' => $row['store_id'] ?? '',
        'plan' => $row['plan'] ?? 'pro',
        'label' => $row['label'] ?? '',
        'locale' => $row['locale'] ?? 'en',
        'textDir' => $row['text_dir'] ?? 'ltr',
        'currency' => $row['currency'] ?? 'SAR',
        'timezone' => $row['timezone'] ?? 'Asia/Riyadh',
        'createdAt' => $row['created_at'] ?? null,
        'expiresAt' => $row['expires_at'] ?? null,
        'usedAt' => $row['used_at'] ?? null,
        'redeemedStoreId' => $row['redeemed_store_id'] ?? null,
    ];
}

function souq_allocate_reserved_store_id(PDO $pdo): string
{
    for ($i = 0; $i < 8; $i++) {
        $id = 'store-' . bin2hex(random_bytes(5));
        $st = $pdo->prepare('SELECT 1 FROM stores WHERE id = ? LIMIT 1');
        $st->execute([$id]);
        if ($st->fetchColumn()) {
            continue;
        }
        if (souq_table_exists($pdo, 'onboarding_invites')) {
            $st2 = $pdo->prepare('SELECT 1 FROM onboarding_invites WHERE store_id = ? LIMIT 1');
            $st2->execute([$id]);
            if ($st2->fetchColumn()) {
                continue;
            }
        }
        return $id;
    }
    return 'store-' . bin2hex(random_bytes(8));
}

/** Short invite code for /join/{code} share links (no ambiguous 0/O/1/l). */
function souq_allocate_invite_token(PDO $pdo, int $length = 8): string
{
    $alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
    $max = strlen($alphabet) - 1;
    for ($attempt = 0; $attempt < 16; $attempt++) {
        $token = '';
        for ($i = 0; $i < $length; $i++) {
            $token .= $alphabet[random_int(0, $max)];
        }
        if (!souq_table_exists($pdo, 'onboarding_invites')) {
            return $token;
        }
        $st = $pdo->prepare('SELECT 1 FROM onboarding_invites WHERE token = ? LIMIT 1');
        $st->execute([$token]);
        if (!$st->fetchColumn()) {
            return $token;
        }
    }

    return bin2hex(random_bytes(6));
}

/**
 * Lean onboard provision for PHP gateway (docs/36–38).
 * Installs theme-souq-selia-default + plan entitlements when store is missing / has no theme.
 *
 * @param array<string,mixed> $invite
 * @param array<string,mixed> $input
 * @return array{store:?array<string,mixed>,provisioned:bool,default_theme_id:string}
 */
function souq_provision_onboard_store(PDO $pdo, array $invite, string $storeId, array $input): array
{
    $defaultTheme = 'theme-souq-selia-default';
    $existing = souq_store_row($pdo, $storeId);
    $provisioned = false;

    if (!$existing) {
        $name = trim((string) ($input['name'] ?? ''));
        if ($name === '') {
            $name = trim((string) ($invite['label'] ?? 'New Merchant Store'));
        }
        $slugBase = trim((string) ($input['slug'] ?? ''));
        if ($slugBase === '') {
            $slugBase = strtolower(preg_replace('/[^a-z0-9]+/i', '-', $name) ?: 'store');
            $slugBase = trim($slugBase, '-');
        }
        $slug = $slugBase !== '' ? $slugBase : 'store';
        $try = $slug;
        for ($i = 0; $i < 40; $i++) {
            $st = $pdo->prepare('SELECT 1 FROM stores WHERE slug = ? LIMIT 1');
            $st->execute([$try]);
            if (!$st->fetchColumn()) {
                $slug = $try;
                break;
            }
            $try = $slugBase . '-' . ($i + 1);
        }

        $plan = (string) ($invite['plan'] ?? 'premium');
        $locale = (string) ($invite['locale'] ?? 'en');
        $textDir = (string) ($invite['text_dir'] ?? ($locale === 'ar' ? 'rtl' : 'ltr'));
        $currency = (string) ($invite['currency'] ?? 'SAR');
        $timezone = (string) ($invite['timezone'] ?? 'Asia/Riyadh');
        $demoDomain = $slug . '.souq-point.com';
        $now = date('Y-m-d H:i:s');
        $owner = trim((string) ($input['owner_name'] ?? ''));
        $email = trim((string) ($input['email'] ?? ''));
        $category = trim((string) ($input['category'] ?? 'General'));
        $phone = trim((string) ($input['phone'] ?? ''));
        $city = trim((string) ($input['city'] ?? 'Riyadh'));
        $grantedPro = in_array($plan, ['pro', 'premium', 'custom'], true) ? 1 : 0;

        $cols = ['id', 'name', 'slug', 'status', 'plan', 'currency', 'hosting_mode', 'db_isolation', 'accent_color', 'created_at', 'updated_at'];
        $vals = [$storeId, $name, $slug, 'pending', $plan, $currency, 'shared', 'shared_store_id', '#0f766e', $now, $now];
        $optional = [
            'locale' => $locale,
            'text_direction' => $textDir,
            'timezone' => $timezone,
            'phone' => $phone !== '' ? $phone : null,
            'email' => $email !== '' ? $email : null,
            'owner_name' => $owner !== '' ? $owner : null,
            'city' => $city !== '' ? $city : 'Riyadh',
            'country' => 'SA',
            'category' => $category !== '' ? $category : 'General',
            'logo' => 'store',
            'master_granted_pro' => $grantedPro,
            'appearance_customize' => 0,
            'subscription_status' => 'pending',
            'demo_domain' => $demoDomain,
            'login_email_active' => 0,
        ];
        foreach ($optional as $col => $val) {
            if (function_exists('souq_table_has_column') && !souq_table_has_column($pdo, 'stores', $col)) {
                continue;
            }
            $cols[] = $col;
            $vals[] = $val;
        }
        $placeholders = implode(',', array_fill(0, count($cols), '?'));
        $sql = 'INSERT INTO stores (' . implode(',', $cols) . ') VALUES (' . $placeholders . ')';
        $pdo->prepare($sql)->execute($vals);
        $existing = souq_store_row($pdo, $storeId);
        $provisioned = true;
    }

    if (souq_table_exists($pdo, 'store_themes')) {
        $st = $pdo->prepare('SELECT id FROM store_themes WHERE store_id = ? LIMIT 1');
        $st->execute([$storeId]);
        $themeRow = $st->fetch(PDO::FETCH_ASSOC);
        if (!$themeRow) {
            $settings = json_encode([
                'mode' => 'full',
                'homepage_style' => 'Modern Bento',
                'branding' => ['primaryColor' => '#0f766e', 'store_name' => $existing['name'] ?? 'Store'],
                'theme_published_at' => date('c'),
            ], JSON_UNESCAPED_UNICODE);
            $themeId = 'stheme-' . bin2hex(random_bytes(5));
            $now = date('Y-m-d H:i:s');
            $pdo->prepare(
                'INSERT INTO store_themes (id, store_id, theme_id, homepage_style, settings, created_at, updated_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?)'
            )->execute([$themeId, $storeId, $defaultTheme, 'Modern Bento', $settings, $now, $now]);
            $provisioned = true;
        }
    }

    $plan = strtolower((string) (($existing['plan'] ?? null) ?: ($invite['plan'] ?? 'premium')));
    if (souq_table_exists($pdo, 'store_theme_entitlements')) {
        $defs = function_exists('souq_mp_default_themes')
            ? souq_mp_default_themes()
            : [
                ['id' => 'theme-souq-selia-default', 'included_in_tiers' => ['starter', 'pro', 'premium', 'custom', 'free', 'paid']],
            ];
        foreach ($defs as $def) {
            $tiers = $def['included_in_tiers'] ?? [];
            if ($plan !== 'custom' && !in_array($plan, $tiers, true)) {
                continue;
            }
            $themePackId = (string) ($def['id'] ?? '');
            if ($themePackId === '') {
                continue;
            }
            $chk = $pdo->prepare('SELECT 1 FROM store_theme_entitlements WHERE store_id = ? AND theme_id = ? LIMIT 1');
            $chk->execute([$storeId, $themePackId]);
            if ($chk->fetchColumn()) {
                continue;
            }
            $id = 'ste-' . bin2hex(random_bytes(8));
            $now = date('Y-m-d H:i:s');
            try {
                $pdo->prepare(
                    'INSERT INTO store_theme_entitlements (id, store_id, theme_id, source, price_sar, granted_by, created_at, updated_at)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
                )->execute([$id, $storeId, $themePackId, 'subscription', 0, 'provision', $now, $now]);
                $provisioned = true;
            } catch (Throwable $e) {
                // ignore duplicate races
            }
        }
    }

    return [
        'store' => $existing ? souq_store_payload($existing) : null,
        'provisioned' => $provisioned,
        'default_theme_id' => $defaultTheme,
    ];
}

/** Master-only routes require a real master session. Public invite validate/redeem stay open. */
function souq_require_master_bearer(): bool
{
    require_once __DIR__ . '/master_phase1_ops.php';
    $pdo = $GLOBALS['souq_pdo'] ?? null;
    if ($pdo instanceof PDO) {
        return souq_require_master_bearer_ops($pdo);
    }
    http_response_code(401);
    echo json_encode(['message' => 'Master SuperAdmin session required.']);
    return false;
}

function souq_phase1_master_dispatch(PDO $pdo, string $uri, string $method, string $storeId, array $input): bool
{
    souq_ensure_phase1_tables($pdo);
    $portal = strtolower(trim((string) ($_SERVER['HTTP_X_PORTAL'] ?? '')));

    if (!function_exists('souq_session_lite_dispatch')) {
        require_once __DIR__ . '/session_lite.php';
    }
    if (!function_exists('souq_lite_public_register_otp_request')) {
        require_once __DIR__ . '/onboard_public.php';
    }

    if ($uri === '/onboarding/register/email-otp' && $method === 'POST') {
        souq_lite_public_register_otp_request($pdo, $input);
        return true;
    }
    if ($uri === '/onboarding/register/email-otp/verify' && $method === 'POST') {
        souq_lite_public_register_otp_verify($input);
        return true;
    }
    if ($uri === '/onboarding/register' && $method === 'POST') {
        souq_public_register_provision($pdo, $input);
        return true;
    }

    if (preg_match('#^/onboarding/invites/([^/]+)/email-otp$#', $uri, $otpReq) && $method === 'POST') {
        souq_lite_onboard_otp_request($pdo, (string) $otpReq[1], $input);
        return true;
    }
    if (preg_match('#^/onboarding/invites/([^/]+)/email-otp/verify$#', $uri, $otpVer) && $method === 'POST') {
        souq_lite_onboard_otp_verify($pdo, (string) $otpVer[1], $input);
        return true;
    }

    if (preg_match('#^/onboarding/invites/([^/]+)$#', $uri, $om) && $method === 'GET') {
        $token = (string) $om[1];
        if (!souq_table_exists($pdo, 'onboarding_invites')) {
            http_response_code(404);
            echo json_encode(['ok' => false, 'reason' => 'invalid']);
            return true;
        }
        $st = $pdo->prepare('SELECT * FROM onboarding_invites WHERE token = ? LIMIT 1');
        $st->execute([$token]);
        $invite = $st->fetch(PDO::FETCH_ASSOC);
        if (!$invite) {
            http_response_code(404);
            echo json_encode(['ok' => false, 'reason' => 'invalid']);
            return true;
        }
        if (!empty($invite['used_at'])) {
            http_response_code(410);
            echo json_encode(['ok' => false, 'reason' => 'used']);
            return true;
        }
        if (!empty($invite['expires_at']) && strtotime((string) $invite['expires_at']) < time()) {
            http_response_code(410);
            echo json_encode(['ok' => false, 'reason' => 'expired']);
            return true;
        }
        $mapped = souq_map_onboarding_invite($invite);
        echo json_encode([
            'ok' => true,
            'invite' => [
                'token' => $mapped['token'],
                'storeId' => $mapped['storeId'],
                'plan' => $mapped['plan'],
                'locale' => $mapped['locale'],
                'textDir' => $mapped['textDir'],
                'currency' => $mapped['currency'],
                'timezone' => $mapped['timezone'],
                'expiresAt' => $mapped['expiresAt'],
            ],
        ], JSON_UNESCAPED_UNICODE);
        return true;
    }

    if (preg_match('#^/onboarding/invites/([^/]+)/redeem$#', $uri, $rm) && $method === 'POST') {
        $token = (string) $rm[1];
        $redeemStoreId = trim((string) ($input['store_id'] ?? ''));
        if ($redeemStoreId === '') {
            http_response_code(422);
            echo json_encode(['ok' => false, 'reason' => 'store_mismatch']);
            return true;
        }
        // New merchant onboarding: require Terms & Conditions acceptance (AR + EN policies).
        $acceptedTerms = !empty($input['accept_terms']) || !empty($input['accepted_terms']) || !empty($input['terms_accepted']);
        $acceptedPrivacy = !empty($input['accept_privacy']) || !empty($input['accepted_privacy']) || !empty($input['privacy_accepted']);
        if (!$acceptedTerms || !$acceptedPrivacy) {
            http_response_code(422);
            echo json_encode([
                'ok' => false,
                'reason' => 'terms_required',
                'message' => 'Merchant must accept Terms & Conditions and Privacy Policy before onboarding.',
                'policies' => [
                    'merchant_terms_uid' => 'TRM-MERCHANT-SOUQ-v1',
                    'customer_terms_uid' => 'TRM-CUSTOMER-SOUQ-v1',
                    'superadmin_policy_uid' => 'TRM-MASTER-SOUQ-v1',
                    'payment_policy_uid' => 'TRM-PAY-SOUQ-v1',
                ],
            ], JSON_UNESCAPED_UNICODE);
            return true;
        }
        $st = $pdo->prepare('SELECT * FROM onboarding_invites WHERE token = ? LIMIT 1');
        $st->execute([$token]);
        $invite = $st->fetch(PDO::FETCH_ASSOC);
        if (!$invite) {
            http_response_code(404);
            echo json_encode(['ok' => false, 'reason' => 'invalid']);
            return true;
        }
        if ((string) ($invite['store_id'] ?? '') !== $redeemStoreId) {
            http_response_code(422);
            echo json_encode(['ok' => false, 'reason' => 'store_mismatch']);
            return true;
        }
        if (!empty($invite['used_at'])) {
            if ((string) ($invite['redeemed_store_id'] ?? '') === $redeemStoreId) {
                $prov = souq_provision_onboard_store($pdo, $invite, $redeemStoreId, $input);
                echo json_encode([
                    'ok' => true,
                    'invite' => souq_map_onboarding_invite($invite),
                    'store' => $prov['store'],
                    'default_theme_id' => $prov['default_theme_id'],
                    'provisioned' => false,
                ], JSON_UNESCAPED_UNICODE);
                return true;
            }
            http_response_code(410);
            echo json_encode(['ok' => false, 'reason' => 'used']);
            return true;
        }
        if (!empty($invite['expires_at']) && strtotime((string) $invite['expires_at']) < time()) {
            http_response_code(410);
            echo json_encode(['ok' => false, 'reason' => 'expired']);
            return true;
        }
        $redeemEmail = strtolower(trim((string) ($input['email'] ?? '')));
        if ($redeemEmail === '' || !str_contains($redeemEmail, '@')) {
            http_response_code(422);
            echo json_encode(['ok' => false, 'reason' => 'email_required', 'message' => 'Merchant Gmail is required.'], JSON_UNESCAPED_UNICODE);
            return true;
        }
        if (!function_exists('souq_lite_onboard_email_verified')) {
            require_once __DIR__ . '/session_lite.php';
        }
        if (!souq_lite_onboard_email_verified($token, $redeemEmail)) {
            http_response_code(422);
            echo json_encode(['ok' => false, 'reason' => 'otp_required', 'message' => 'Verify the merchant Gmail OTP before registering.'], JSON_UNESCAPED_UNICODE);
            return true;
        }

        $prov = souq_provision_onboard_store($pdo, $invite, $redeemStoreId, $input);
        souq_lite_ensure_store_owner(
            $pdo,
            $redeemStoreId,
            $redeemEmail,
            trim((string) ($input['owner_name'] ?? ''))
        );

        $now = date('Y-m-d H:i:s');
        $pdo->prepare('UPDATE onboarding_invites SET used_at = ?, redeemed_store_id = ? WHERE id = ?')
            ->execute([$now, $redeemStoreId, $invite['id']]);
        $invite['used_at'] = $now;
        $invite['redeemed_store_id'] = $redeemStoreId;
        souq_audit_write($pdo, $redeemStoreId, 'onboarding_invite.redeemed', 'onboarding_invite', (string) $invite['id'], [
            'store_id' => $redeemStoreId,
            'provisioned' => $prov['provisioned'],
            'default_theme_id' => $prov['default_theme_id'],
        ]);
        echo json_encode([
            'ok' => true,
            'invite' => souq_map_onboarding_invite($invite),
            'store' => $prov['store'],
            'default_theme_id' => $prov['default_theme_id'],
            'provisioned' => $prov['provisioned'],
        ], JSON_UNESCAPED_UNICODE);
        return true;
    }

    if ($uri === '/master/onboarding/invites' && $method === 'GET') {
        if ($portal !== 'master') {
            http_response_code(403);
            echo json_encode(['message' => 'Master portal required.']);
            return true;
        }
        if (!souq_require_master_bearer()) {
            return true;
        }
        $rows = [];
        if (souq_table_exists($pdo, 'onboarding_invites')) {
            $rows = $pdo->query('SELECT * FROM onboarding_invites ORDER BY created_at DESC LIMIT 50')->fetchAll(PDO::FETCH_ASSOC) ?: [];
        }
        $data = array_map('souq_map_onboarding_invite', $rows);
        echo json_encode([
            'data' => $data,
            'meta' => [
                'total' => count($data),
                'last_refresh' => date('c'),
                'source' => 'onboarding_invites',
            ],
        ], JSON_UNESCAPED_UNICODE);
        return true;
    }

    if ($uri === '/master/onboarding/invites' && $method === 'POST') {
        if ($portal !== 'master') {
            http_response_code(403);
            echo json_encode(['message' => 'Master portal required.']);
            return true;
        }
        if (!souq_require_master_bearer()) {
            return true;
        }
        $plan = strtolower(trim((string) ($input['plan'] ?? 'premium')));
        if (!in_array($plan, ['free', 'paid', 'starter', 'pro', 'premium', 'custom'], true)) {
            $plan = 'premium';
        }
        $label = trim((string) ($input['label'] ?? 'Merchant invite'));
        $days = max(1, min(90, (int) ($input['days_valid'] ?? 7)));
        $locale = ($input['locale'] ?? 'en') === 'ar' ? 'ar' : 'en';
        $textDir = in_array(($input['text_dir'] ?? ''), ['ltr', 'rtl'], true)
            ? (string) $input['text_dir']
            : ($locale === 'ar' ? 'rtl' : 'ltr');
        $currency = in_array(($input['currency'] ?? 'SAR'), ['SAR', 'USD', 'AED', 'EUR'], true)
            ? (string) $input['currency']
            : 'SAR';
        $timezone = trim((string) ($input['timezone'] ?? 'Asia/Riyadh')) ?: 'Asia/Riyadh';
        $reservedId = trim((string) ($input['store_id'] ?? ''));
        if ($reservedId === '') {
            $reservedId = souq_allocate_reserved_store_id($pdo);
        }
        $id = 'inv-' . bin2hex(random_bytes(8));
        $token = souq_allocate_invite_token($pdo, 8);
        $expires = date('Y-m-d H:i:s', time() + ($days * 86400));
        $created = date('Y-m-d H:i:s');
        $pdo->prepare(
            'INSERT INTO onboarding_invites (id, token, store_id, plan, label, locale, text_dir, currency, timezone, expires_at, created_at)
             VALUES (?,?,?,?,?,?,?,?,?,?,?)'
        )->execute([$id, $token, $reservedId, $plan, $label, $locale, $textDir, $currency, $timezone, $expires, $created]);
        $row = [
            'id' => $id,
            'token' => $token,
            'store_id' => $reservedId,
            'plan' => $plan,
            'label' => $label,
            'locale' => $locale,
            'text_dir' => $textDir,
            'currency' => $currency,
            'timezone' => $timezone,
            'created_at' => $created,
            'expires_at' => $expires,
            'used_at' => null,
            'redeemed_store_id' => null,
        ];
        souq_audit_write($pdo, null, 'onboarding_invite.created', 'onboarding_invite', $id, ['store_id' => $reservedId, 'plan' => $plan]);
        http_response_code(201);
        echo json_encode(['data' => souq_map_onboarding_invite($row)], JSON_UNESCAPED_UNICODE);
        return true;
    }

    if ($uri === '/platform/login-branding' && $method === 'GET') {
        $merged = souq_platform_settings_merged($pdo);
        echo json_encode([
            'data' => array_merge(
                ['loginSideImageUrl' => trim((string) ($merged['loginSideImageUrl'] ?? ''))],
                souq_login_bg_fit($merged),
            ),
        ], JSON_UNESCAPED_UNICODE);
        return true;
    }

    if ($uri === '/platform/settings' && $method === 'GET') {
        if ($portal === 'master') {
            if (!souq_require_master_bearer()) {
                return true;
            }
            $merged = souq_platform_settings_merged($pdo);
            $updatedAt = null;
            if (souq_table_exists($pdo, 'platform_settings')) {
                $st = $pdo->query("SELECT updated_at FROM platform_settings WHERE id = 'platform' LIMIT 1");
                $u = $st ? $st->fetch(PDO::FETCH_ASSOC) : null;
                $updatedAt = $u['updated_at'] ?? null;
            }
            echo json_encode([
                'data' => $merged,
                'meta' => ['updated_at' => $updatedAt, 'source' => 'platform_settings'],
            ], JSON_UNESCAPED_UNICODE);
            return true;
        }
        http_response_code(401);
        echo json_encode(['message' => 'Unauthorized.']);
        return true;
    }

    if ($uri === '/platform/settings' && $method === 'PATCH') {
        if ($portal !== 'master') {
            http_response_code(403);
            echo json_encode(['message' => 'Master portal required.']);
            return true;
        }
        if (!souq_require_master_bearer()) {
            return true;
        }
        $previous = souq_platform_settings_merged($pdo);
        $patch = is_array($input) ? $input : [];
        $allowed = [
            'platformName', 'platformNameAr', 'platformTagline', 'platformTaglineAr',
            'platformLogo', 'loginSideImageUrl', 'loginBgSize', 'loginBgPosition', 'loginBgRepeat',
            'supportEmail', 'timezone', 'defaultLocale', 'defaultCurrency',
            'whatsappEnabled', 'whatsappNumber', 'maintenanceMode', 'maintenanceMessage',
            'maintenanceMessageAr', 'socialLinks', 'branding', 'seo',
        ];
        $delta = [];
        foreach ($allowed as $key) {
            if (array_key_exists($key, $patch)) {
                $delta[$key] = $patch[$key];
            }
        }
        $next = array_replace_recursive($previous, $delta);
        $next = array_merge($next, souq_login_bg_fit($next));
        $now = date('Y-m-d H:i:s');
        $json = json_encode($next, JSON_UNESCAPED_UNICODE);
        $exists = $pdo->query("SELECT id FROM platform_settings WHERE id = 'platform' LIMIT 1")->fetchColumn();
        if ($exists) {
            $pdo->prepare("UPDATE platform_settings SET settings = ?, updated_at = ? WHERE id = 'platform'")
                ->execute([$json, $now]);
        } else {
            $pdo->prepare("INSERT INTO platform_settings (id, settings, created_at, updated_at) VALUES ('platform', ?, ?, ?)")
                ->execute([$json, $now, $now]);
        }
        souq_audit_write($pdo, null, 'platform_settings.updated', 'platform_settings', 'platform', ['keys' => array_keys($delta)]);
        echo json_encode([
            'data' => $next,
            'meta' => ['updated_at' => $now, 'source' => 'platform_settings'],
        ], JSON_UNESCAPED_UNICODE);
        return true;
    }

    if ($uri === '/plans' && $method === 'GET') {
        $out = souq_plans_catalog();
        if (souq_table_exists($pdo, 'plans')) {
            souq_heal_premium_plan_price($pdo);
            try {
                $rows = $pdo->query('SELECT * FROM plans')->fetchAll(PDO::FETCH_ASSOC) ?: [];
                $byCode = [];
                foreach ($rows as $r) {
                    $code = strtolower((string) ($r['code'] ?? ''));
                    if ($code !== '') {
                        $byCode[$code] = $r;
                    }
                }
                foreach ($out as &$plan) {
                    $hit = $byCode[$plan['code']] ?? null;
                    if (!$hit) {
                        continue;
                    }
                    if (isset($hit['name']) && $hit['name'] !== '') {
                        $plan['name'] = $hit['name'];
                    }
                    if (array_key_exists('price_sar', $hit)) {
                        $dbPrice = $hit['price_sar'] === null ? null : (is_numeric($hit['price_sar']) ? (float) $hit['price_sar'] : $plan['price_sar']);
                        if (($plan['code'] ?? '') === 'premium' && is_numeric($dbPrice) && (int) $dbPrice === 500) {
                            $dbPrice = 600;
                        }
                        $plan['price_sar'] = $dbPrice;
                    }
                    if (!empty($hit['id'])) {
                        $plan['id'] = $hit['id'];
                    }
                }
                unset($plan);
            } catch (Throwable) {
                /* keep catalog defaults */
            }
        }
        echo json_encode([
            'data' => $out,
            'platform' => [
                'name_en' => 'Souq Plus',
                'name_ar' => 'سوق بلس',
                'package' => 'unityteck-multi-store',
            ],
        ], JSON_UNESCAPED_UNICODE);
        return true;
    }

    if ($uri === '/subscriptions' && $method === 'GET') {
        if ($portal !== 'master') {
            http_response_code(403);
            echo json_encode(['message' => 'Master portal required.']);
            return true;
        }
        if (!souq_require_master_bearer()) {
            return true;
        }
        $stores = $pdo->query('SELECT * FROM stores ORDER BY name ASC')->fetchAll(PDO::FETCH_ASSOC) ?: [];
        $rows = [];
        $nearExpiry = 0;
        $now = time();
        foreach ($stores as $store) {
            $payload = function_exists('souq_store_payload') ? souq_store_payload($store) : $store;
            $sid = (string) ($store['id'] ?? '');
            $plan = strtolower((string) ($payload['plan'] ?? souq_store_plan_code($pdo, $sid)));
            $raw = null;
            if (souq_table_exists($pdo, 'subscriptions') && $sid !== '') {
                try {
                    $st = $pdo->prepare('SELECT * FROM subscriptions WHERE store_id = ? ORDER BY created_at DESC LIMIT 1');
                    $st->execute([$sid]);
                    $raw = $st->fetch(PDO::FETCH_ASSOC) ?: null;
                } catch (Throwable) {
                    $raw = null;
                }
            }
            $status = strtolower((string) ($raw['status'] ?? ($payload['subscription_status'] ?? 'active')));
            $endsAt = $raw['ends_at'] ?? null;
            $lifecycle = [
                'status' => $status !== '' ? $status : 'active',
                'billing_interval' => $raw['billing_interval'] ?? 'monthly',
                'starts_at' => $raw['starts_at'] ?? null,
                'ends_at' => $endsAt,
                'grace_ends_at' => $raw['grace_ends_at'] ?? null,
                'renewed_at' => $raw['renewed_at'] ?? null,
                'writable' => !in_array($status, ['expired', 'suspended'], true),
                'message' => null,
            ];
            if ($endsAt) {
                $ts = strtotime((string) $endsAt);
                if ($ts !== false) {
                    $days = ($ts - $now) / 86400;
                    if ($days >= 0 && $days <= 14) {
                        $nearExpiry++;
                    }
                }
            }
            $rows[] = [
                'store_id' => $sid,
                'store_name' => (string) ($payload['name'] ?? $store['name'] ?? $sid),
                'plan' => $plan,
                'subscription_status' => $payload['subscription_status'] ?? null,
                'lifecycle' => $lifecycle,
                'raw' => $raw,
            ];
        }
        echo json_encode([
            'data' => $rows,
            'meta' => [
                'total' => count($rows),
                'near_expiry' => $nearExpiry,
                'last_refresh' => date('c'),
                'source' => 'subscriptions+stores',
            ],
        ], JSON_UNESCAPED_UNICODE);
        return true;
    }

    if ($uri === '/audit-logs' && $method === 'GET') {
        if ($portal !== 'master') {
            http_response_code(403);
            echo json_encode(['message' => 'Master portal required.']);
            return true;
        }
        if (!souq_require_master_bearer()) {
            return true;
        }
        $perPage = min(100, max(1, (int) ($_GET['per_page'] ?? 50)));
        $page = max(1, (int) ($_GET['page'] ?? 1));
        $action = trim((string) ($_GET['action'] ?? ''));
        $filterStore = trim((string) ($_GET['store_id'] ?? ''));
        if (!souq_table_exists($pdo, 'audit_logs')) {
            echo json_encode([
                'data' => [],
                'meta' => [
                    'total' => 0,
                    'page' => $page,
                    'per_page' => $perPage,
                    'last_refresh' => date('c'),
                    'source' => 'audit_logs',
                ],
            ]);
            return true;
        }
        $where = [];
        $params = [];
        if ($action !== '') {
            $where[] = 'action LIKE ?';
            $params[] = '%' . $action . '%';
        }
        if ($filterStore !== '') {
            $where[] = 'store_id = ?';
            $params[] = $filterStore;
        }
        $sqlWhere = $where ? ('WHERE ' . implode(' AND ', $where)) : '';
        $countSt = $pdo->prepare("SELECT COUNT(*) FROM audit_logs {$sqlWhere}");
        $countSt->execute($params);
        $total = (int) $countSt->fetchColumn();
        $offset = ($page - 1) * $perPage;
        $st = $pdo->prepare("SELECT * FROM audit_logs {$sqlWhere} ORDER BY created_at DESC LIMIT {$perPage} OFFSET {$offset}");
        $st->execute($params);
        $items = $st->fetchAll(PDO::FETCH_ASSOC) ?: [];
        foreach ($items as &$item) {
            if (isset($item['meta']) && is_string($item['meta'])) {
                $decoded = json_decode($item['meta'], true);
                $item['meta'] = is_array($decoded) ? $decoded : $item['meta'];
            }
        }
        unset($item);
        echo json_encode([
            'data' => $items,
            'meta' => [
                'total' => $total,
                'page' => $page,
                'per_page' => $perPage,
                'last_refresh' => date('c'),
                'source' => 'audit_logs',
            ],
        ], JSON_UNESCAPED_UNICODE);
        return true;
    }

    if (preg_match('#^/stores/([^/]+)/subscription$#', $uri, $m) && $method === 'PATCH') {
        if ($portal !== 'master') {
            http_response_code(403);
            echo json_encode(['message' => 'Master portal required.']);
            return true;
        }
        if (!souq_require_master_bearer()) {
            return true;
        }
        $targetStoreId = (string) $m[1];
        $row = souq_store_row($pdo, $targetStoreId);
        if (!$row) {
            http_response_code(404);
            echo json_encode(['message' => 'Store not found.']);
            return true;
        }
        $status = isset($input['status']) ? strtolower(trim((string) $input['status'])) : null;
        $allowed = ['trial', 'active', 'grace', 'expired', 'suspended'];
        if ($status !== null && !in_array($status, $allowed, true)) {
            http_response_code(422);
            echo json_encode(['message' => 'Invalid subscription status.']);
            return true;
        }
        $reason = isset($input['reason']) ? trim((string) $input['reason']) : null;
        $before = null;
        $sub = null;
        if (souq_table_exists($pdo, 'subscriptions')) {
            try {
                $st = $pdo->prepare('SELECT * FROM subscriptions WHERE store_id = ? ORDER BY created_at DESC LIMIT 1');
                $st->execute([$targetStoreId]);
                $sub = $st->fetch(PDO::FETCH_ASSOC) ?: null;
                $before = $sub ? [
                    'status' => $sub['status'] ?? null,
                    'ends_at' => $sub['ends_at'] ?? null,
                ] : null;
                if (!$sub) {
                    $planCode = souq_store_plan_code($pdo, $targetStoreId);
                    $subId = 'sub-' . $targetStoreId;
                    $pdo->prepare(
                        'INSERT INTO subscriptions (id, store_id, plan_id, status, billing_interval, starts_at, ends_at, created_at, updated_at)
                         VALUES (?,?,?,?,?,?,?,?,?)'
                    )->execute([
                        $subId,
                        $targetStoreId,
                        'plan-' . $planCode,
                        $status ?: 'trial',
                        'monthly',
                        date('Y-m-d H:i:s'),
                        date('Y-m-d H:i:s', time() + 14 * 86400),
                        date('Y-m-d H:i:s'),
                        date('Y-m-d H:i:s'),
                    ]);
                    $st->execute([$targetStoreId]);
                    $sub = $st->fetch(PDO::FETCH_ASSOC) ?: null;
                } elseif ($status !== null) {
                    $pdo->prepare('UPDATE subscriptions SET status = ?, updated_at = ? WHERE id = ?')
                        ->execute([$status, date('Y-m-d H:i:s'), $sub['id']]);
                    $st->execute([$targetStoreId]);
                    $sub = $st->fetch(PDO::FETCH_ASSOC) ?: $sub;
                }
            } catch (Throwable $e) {
                http_response_code(500);
                echo json_encode(['message' => 'Subscription update failed.']);
                return true;
            }
        }

        // Mirror status onto stores.subscription_status when column exists.
        try {
            $pdo->prepare('UPDATE stores SET subscription_status = ? WHERE id = ?')->execute([
                $status ?: ($sub['status'] ?? 'active'),
                $targetStoreId,
            ]);
        } catch (Throwable) {
            /* column may not exist on older schemas */
        }

        souq_audit_write($pdo, $targetStoreId, 'subscription.update', 'subscription', $sub['id'] ?? null, [
            'reason' => $reason,
            'before' => $before,
            'after' => [
                'status' => $sub['status'] ?? $status,
                'ends_at' => $sub['ends_at'] ?? null,
            ],
        ]);

        echo json_encode([
            'data' => [
                'status' => $sub['status'] ?? ($status ?: 'active'),
                'billing_interval' => $sub['billing_interval'] ?? 'monthly',
                'starts_at' => $sub['starts_at'] ?? null,
                'ends_at' => $sub['ends_at'] ?? null,
                'grace_ends_at' => $sub['grace_ends_at'] ?? null,
                'renewed_at' => $sub['renewed_at'] ?? null,
                'writable' => true,
                'message' => null,
            ],
            'raw' => $sub,
            'store_id' => $targetStoreId,
        ], JSON_UNESCAPED_UNICODE);
        return true;
    }

    return false;
}

/** @return list<string> */
function souq_appointment_slot_times(): array
{
    return [
        '09:00', '09:30', '10:00', '10:30', '11:00', '11:30',
        '12:00', '12:30', '13:00', '13:30', '14:00', '14:30',
        '15:00', '15:30', '16:00', '16:30', '17:00', '17:30',
        '18:00', '18:30', '19:00', '19:30', '20:00',
    ];
}

/** @return list<array<string, mixed>> */
function souq_appointment_catalog(string $storeId): array
{
    $sid = strtolower($storeId);
    if (
        !in_array($storeId, ['store-bleco', 'bleco', 'store-car'], true)
        && !str_contains($sid, 'bleco')
        && !str_contains($sid, 'alsaeedi')
    ) {
        return [];
    }

    return [
        [
            'key' => 'interior_upholstery',
            'name_en' => 'Car Interior Upholstery & Renovation',
            'name_ar' => 'تنجيد وتجديد المقصورة الداخلية',
            'duration_min' => 180,
            'from_price' => 450,
            'image' => '/images/categories/vip-luxury-seat-covers.jpg',
        ],
        [
            'key' => 'dashboard_renovation',
            'name_en' => 'Dashboard Renovation',
            'name_ar' => 'تجديد لوحة القيادة',
            'duration_min' => 120,
            'from_price' => 350,
            'image' => '/images/categories/car-accessories.jpg',
        ],
        [
            'key' => 'window_tinting',
            'name_en' => 'Window Tinting & Heat Insulation',
            'name_ar' => 'تظليل النوافذ والعزل الحراري',
            'duration_min' => 90,
            'from_price' => 280,
            'image' => '/images/categories/car-care-bleco.jpg',
        ],
        [
            'key' => 'ppf',
            'name_en' => 'Paint Protection Film (PPF)',
            'name_ar' => 'فيلم حماية الطلاء',
            'duration_min' => 240,
            'from_price' => 900,
            'image' => '/images/categories/car-care-bleco.jpg',
        ],
        [
            'key' => 'polishing_detailing',
            'name_en' => 'Car Polishing & Detailing',
            'name_ar' => 'تلميع وتفصيل السيارة',
            'duration_min' => 150,
            'from_price' => 220,
            'image' => '/images/categories/upholstery-tools.jpg',
        ],
        [
            'key' => 'steering_gear_upholstery',
            'name_en' => 'Steering Wheel & Gear Knob Upholstery',
            'name_ar' => 'تنجيد المقود وقبضة ناقل الحركة',
            'duration_min' => 60,
            'from_price' => 150,
            'image' => '/images/categories/vip-luxury-seat-covers.jpg',
        ],
    ];
}

function souq_ensure_store_appointments_table(PDO $pdo): bool
{
    static $ready = false;
    if ($ready) {
        return true;
    }
    try {
        if (function_exists('souq_gateway_table_exists') && souq_gateway_table_exists($pdo, 'store_appointments')) {
            $ready = true;

            return true;
        }
        $driver = (string) $pdo->getAttribute(PDO::ATTR_DRIVER_NAME);
        if ($driver === 'mysql') {
            $pdo->exec(
                'CREATE TABLE IF NOT EXISTS `store_appointments` (
                    `id` VARCHAR(64) NOT NULL,
                    `store_id` VARCHAR(64) NOT NULL,
                    `customer_name` VARCHAR(160) NOT NULL,
                    `customer_phone` VARCHAR(32) NOT NULL,
                    `customer_email` VARCHAR(191) NULL,
                    `service_key` VARCHAR(64) NOT NULL,
                    `service_name_en` VARCHAR(191) NULL,
                    `service_name_ar` VARCHAR(191) NULL,
                    `additional_services` JSON NULL,
                    `vehicle_make` VARCHAR(120) NULL,
                    `vehicle_model` VARCHAR(120) NULL,
                    `vehicle_year` VARCHAR(16) NULL,
                    `appointment_date` DATE NOT NULL,
                    `appointment_time` VARCHAR(16) NOT NULL,
                    `photo_urls` JSON NULL,
                    `notes` TEXT NULL,
                    `status` VARCHAR(32) NOT NULL DEFAULT \'pending\',
                    `staff_name` VARCHAR(120) NULL,
                    `staff_id` VARCHAR(64) NULL,
                    `admin_note` TEXT NULL,
                    `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
                    `updated_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                    PRIMARY KEY (`id`),
                    KEY `sa_store_slot_idx` (`store_id`, `appointment_date`, `appointment_time`),
                    KEY `sa_store_status_idx` (`store_id`, `status`, `created_at`)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4'
            );
        } else {
            $pdo->exec(
                'CREATE TABLE IF NOT EXISTS store_appointments (
                    id TEXT PRIMARY KEY,
                    store_id TEXT NOT NULL,
                    customer_name TEXT NOT NULL,
                    customer_phone TEXT NOT NULL,
                    customer_email TEXT,
                    service_key TEXT NOT NULL,
                    service_name_en TEXT,
                    service_name_ar TEXT,
                    additional_services TEXT,
                    vehicle_make TEXT,
                    vehicle_model TEXT,
                    vehicle_year TEXT,
                    appointment_date TEXT NOT NULL,
                    appointment_time TEXT NOT NULL,
                    photo_urls TEXT,
                    notes TEXT,
                    status TEXT NOT NULL DEFAULT \'pending\',
                    staff_name TEXT,
                    staff_id TEXT,
                    admin_note TEXT,
                    created_at TEXT,
                    updated_at TEXT
                )'
            );
        }
        $ready = true;

        return true;
    } catch (Throwable $e) {
        return function_exists('souq_gateway_table_exists') && souq_gateway_table_exists($pdo, 'store_appointments');
    }
}

/** @param array<string, mixed> $row */
function souq_appointment_serialize(array $row): array
{
    $extra = $row['additional_services'] ?? [];
    if (is_string($extra)) {
        $decoded = json_decode($extra, true);
        $extra = is_array($decoded) ? $decoded : [];
    }
    $photos = $row['photo_urls'] ?? [];
    if (is_string($photos)) {
        $decoded = json_decode($photos, true);
        $photos = is_array($decoded) ? $decoded : [];
    }
    $date = (string) ($row['appointment_date'] ?? '');
    if (strlen($date) > 10) {
        $date = substr($date, 0, 10);
    }
    $time = substr((string) ($row['appointment_time'] ?? ''), 0, 5);

    return [
        'id' => (string) ($row['id'] ?? ''),
        'store_id' => (string) ($row['store_id'] ?? ''),
        'customer_name' => (string) ($row['customer_name'] ?? ''),
        'customer_phone' => (string) ($row['customer_phone'] ?? ''),
        'customer_email' => $row['customer_email'] ?? null,
        'service_key' => (string) ($row['service_key'] ?? ''),
        'service_name_en' => $row['service_name_en'] ?? null,
        'service_name_ar' => $row['service_name_ar'] ?? null,
        'additional_services' => array_values($extra),
        'vehicle_make' => $row['vehicle_make'] ?? null,
        'vehicle_model' => $row['vehicle_model'] ?? null,
        'vehicle_year' => $row['vehicle_year'] ?? null,
        'appointment_date' => $date,
        'appointment_time' => $time,
        'photo_urls' => array_values($photos),
        'notes' => $row['notes'] ?? null,
        'status' => (string) ($row['status'] ?? 'pending'),
        'staff_name' => $row['staff_name'] ?? null,
        'staff_id' => $row['staff_id'] ?? null,
        'admin_note' => $row['admin_note'] ?? null,
        'created_at' => $row['created_at'] ?? null,
        'updated_at' => $row['updated_at'] ?? null,
    ];
}

/**
 * @return bool true if request handled
 */
function souq_appointments_dispatch(PDO $pdo, string $uri, string $method, string $storeId, array $input): bool
{
    $sid = trim((string) ($storeId !== '' ? $storeId : ($input['store_id'] ?? $_GET['store_id'] ?? $_GET['storeId'] ?? '')));
    $slots = souq_appointment_slot_times();

    if ($uri === '/storefront/appointments/services' && $method === 'GET') {
        if ($sid === '') {
            http_response_code(422);
            echo json_encode(['message' => 'store_id is required.', 'data' => []]);

            return true;
        }
        echo json_encode([
            'success' => true,
            'store_id' => $sid,
            'data' => souq_appointment_catalog($sid),
            'slot_times' => $slots,
        ], JSON_UNESCAPED_UNICODE);

        return true;
    }

    if ($uri === '/storefront/appointments/slots' && $method === 'GET') {
        if ($sid === '') {
            http_response_code(422);
            echo json_encode(['message' => 'store_id is required.']);

            return true;
        }
        $date = trim((string) ($_GET['date'] ?? $input['date'] ?? ''));
        if ($date === '' || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $date)) {
            http_response_code(422);
            echo json_encode(['message' => 'Valid date (YYYY-MM-DD) is required.']);

            return true;
        }
        $booked = [];
        if (souq_ensure_store_appointments_table($pdo)) {
            try {
                $st = $pdo->prepare(
                    "SELECT appointment_time FROM store_appointments
                     WHERE store_id = ? AND appointment_date = ? AND status IN ('pending','approved')"
                );
                $st->execute([$sid, $date]);
                foreach ($st->fetchAll(PDO::FETCH_COLUMN) ?: [] as $t) {
                    $booked[] = substr((string) $t, 0, 5);
                }
                $booked = array_values(array_unique($booked));
            } catch (Throwable $e) {
                $booked = [];
            }
        }
        $available = array_values(array_filter($slots, static fn ($s) => !in_array($s, $booked, true)));
        echo json_encode([
            'success' => true,
            'store_id' => $sid,
            'date' => $date,
            'booked' => $booked,
            'available' => $available,
        ], JSON_UNESCAPED_UNICODE);

        return true;
    }

    if ($uri === '/storefront/appointments' && $method === 'POST') {
        if ($sid === '') {
            http_response_code(422);
            echo json_encode(['message' => 'store_id is required.']);

            return true;
        }
        if (!souq_ensure_store_appointments_table($pdo)) {
            http_response_code(503);
            echo json_encode(['message' => 'Appointments table is not ready.']);

            return true;
        }
        $name = trim((string) ($input['customer_name'] ?? ''));
        $phone = trim((string) ($input['customer_phone'] ?? ''));
        $serviceKey = trim((string) ($input['service_key'] ?? ''));
        $date = substr(trim((string) ($input['appointment_date'] ?? '')), 0, 10);
        $time = substr(trim((string) ($input['appointment_time'] ?? '')), 0, 5);
        $catalog = souq_appointment_catalog($sid);
        $service = null;
        foreach ($catalog as $row) {
            if (($row['key'] ?? '') === $serviceKey) {
                $service = $row;
                break;
            }
        }
        if ($name === '' || $phone === '' || !$service || $date === '' || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $date) || !in_array($time, $slots, true)) {
            http_response_code(422);
            echo json_encode(['message' => 'Invalid appointment payload.']);

            return true;
        }
        $today = date('Y-m-d');
        if ($date < $today) {
            http_response_code(422);
            echo json_encode(['message' => 'Appointment date must be today or later.']);

            return true;
        }
        $extrasIn = is_array($input['additional_services'] ?? null) ? $input['additional_services'] : [];
        $extras = [];
        foreach ($extrasIn as $ek) {
            $ek = trim((string) $ek);
            if ($ek === '' || $ek === $serviceKey) {
                continue;
            }
            foreach ($catalog as $row) {
                if (($row['key'] ?? '') === $ek) {
                    $extras[] = $ek;
                    break;
                }
            }
        }
        $extras = array_values(array_unique($extras));
        try {
            $pdo->beginTransaction();
            $clash = $pdo->prepare(
                "SELECT id FROM store_appointments
                 WHERE store_id = ? AND appointment_date = ? AND appointment_time = ?
                   AND status IN ('pending','approved') LIMIT 1"
            );
            $clash->execute([$sid, $date, $time]);
            if ($clash->fetchColumn()) {
                $pdo->rollBack();
                http_response_code(409);
                echo json_encode(['message' => 'This time slot is already booked. Please choose another time.']);

                return true;
            }
            $id = 'apt-' . bin2hex(random_bytes(6));
            $now = date('Y-m-d H:i:s');
            $ins = $pdo->prepare(
                'INSERT INTO store_appointments (
                    id, store_id, customer_name, customer_phone, customer_email,
                    service_key, service_name_en, service_name_ar, additional_services,
                    vehicle_make, vehicle_model, vehicle_year,
                    appointment_date, appointment_time, photo_urls, notes, status,
                    created_at, updated_at
                ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)'
            );
            $ins->execute([
                $id,
                $sid,
                $name,
                $phone,
                trim((string) ($input['customer_email'] ?? '')) ?: null,
                $serviceKey,
                $service['name_en'] ?? null,
                $service['name_ar'] ?? null,
                json_encode($extras, JSON_UNESCAPED_UNICODE),
                trim((string) ($input['vehicle_make'] ?? '')) ?: null,
                trim((string) ($input['vehicle_model'] ?? '')) ?: null,
                trim((string) ($input['vehicle_year'] ?? '')) ?: null,
                $date,
                $time,
                json_encode(array_values(is_array($input['photo_urls'] ?? null) ? $input['photo_urls'] : []), JSON_UNESCAPED_UNICODE),
                trim((string) ($input['notes'] ?? '')) ?: null,
                'pending',
                $now,
                $now,
            ]);
            $pdo->commit();
            $row = [
                'id' => $id,
                'store_id' => $sid,
                'customer_name' => $name,
                'customer_phone' => $phone,
                'customer_email' => trim((string) ($input['customer_email'] ?? '')) ?: null,
                'service_key' => $serviceKey,
                'service_name_en' => $service['name_en'] ?? null,
                'service_name_ar' => $service['name_ar'] ?? null,
                'additional_services' => $extras,
                'vehicle_make' => trim((string) ($input['vehicle_make'] ?? '')) ?: null,
                'vehicle_model' => trim((string) ($input['vehicle_model'] ?? '')) ?: null,
                'vehicle_year' => trim((string) ($input['vehicle_year'] ?? '')) ?: null,
                'appointment_date' => $date,
                'appointment_time' => $time,
                'photo_urls' => [],
                'notes' => trim((string) ($input['notes'] ?? '')) ?: null,
                'status' => 'pending',
                'created_at' => $now,
                'updated_at' => $now,
            ];
            $waPhone = '966597757086';
            $msg = sprintf(
                'Appointment %s | %s | %s %s | %s %s %s | %s',
                $id,
                (string) ($service['name_en'] ?? $serviceKey),
                $date,
                $time,
                (string) ($row['vehicle_make'] ?? ''),
                (string) ($row['vehicle_model'] ?? ''),
                (string) ($row['vehicle_year'] ?? ''),
                $name
            );
            http_response_code(201);
            echo json_encode([
                'success' => true,
                'store_id' => $sid,
                'data' => souq_appointment_serialize($row),
                'whatsapp' => 'https://wa.me/' . $waPhone . '?text=' . rawurlencode($msg),
            ], JSON_UNESCAPED_UNICODE);

            return true;
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            http_response_code(500);
            echo json_encode(['message' => 'Could not save appointment.', 'error' => $e->getMessage()]);

            return true;
        }
    }

    if ($uri === '/appointments' && $method === 'GET') {
        if ($sid === '') {
            http_response_code(422);
            echo json_encode(['message' => 'store_id is required.', 'data' => []]);

            return true;
        }
        if (!souq_ensure_store_appointments_table($pdo)) {
            echo json_encode(['success' => true, 'store_id' => $sid, 'data' => []]);

            return true;
        }
        try {
            $status = trim((string) ($_GET['status'] ?? ''));
            $sql = 'SELECT * FROM store_appointments WHERE store_id = ?';
            $params = [$sid];
            if ($status !== '' && in_array($status, ['pending', 'approved', 'rejected', 'completed', 'cancelled'], true)) {
                $sql .= ' AND status = ?';
                $params[] = $status;
            }
            $sql .= ' ORDER BY appointment_date DESC, appointment_time DESC LIMIT 200';
            $st = $pdo->prepare($sql);
            $st->execute($params);
            $rows = array_map('souq_appointment_serialize', $st->fetchAll(PDO::FETCH_ASSOC) ?: []);
            echo json_encode(['success' => true, 'store_id' => $sid, 'data' => $rows], JSON_UNESCAPED_UNICODE);

            return true;
        } catch (Throwable $e) {
            echo json_encode(['success' => true, 'store_id' => $sid, 'data' => [], 'error' => $e->getMessage()]);

            return true;
        }
    }

    if (preg_match('#^/appointments/([^/]+)$#', $uri, $m) && in_array($method, ['PATCH', 'PUT'], true)) {
        if ($sid === '') {
            http_response_code(422);
            echo json_encode(['message' => 'store_id is required.']);

            return true;
        }
        if (!souq_ensure_store_appointments_table($pdo)) {
            http_response_code(503);
            echo json_encode(['message' => 'Appointments unavailable.']);

            return true;
        }
        $aptId = $m[1];
        try {
            $st = $pdo->prepare('SELECT * FROM store_appointments WHERE store_id = ? AND id = ? LIMIT 1');
            $st->execute([$sid, $aptId]);
            $row = $st->fetch(PDO::FETCH_ASSOC);
            if (!$row) {
                http_response_code(404);
                echo json_encode(['message' => 'Appointment not found.']);

                return true;
            }
            $allowed = ['status', 'staff_name', 'staff_id', 'admin_note', 'appointment_date', 'appointment_time'];
            $sets = [];
            $params = [];
            foreach ($allowed as $field) {
                if (!array_key_exists($field, $input)) {
                    continue;
                }
                $val = $input[$field];
                if ($field === 'status' && !in_array((string) $val, ['pending', 'approved', 'rejected', 'completed', 'cancelled'], true)) {
                    continue;
                }
                if ($field === 'appointment_time') {
                    $val = substr((string) $val, 0, 5);
                    if (!in_array($val, $slots, true)) {
                        continue;
                    }
                }
                if ($field === 'appointment_date') {
                    $val = substr((string) $val, 0, 10);
                    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $val)) {
                        continue;
                    }
                }
                $sets[] = "`$field` = ?";
                $params[] = $val;
                $row[$field] = $val;
            }
            if ($sets) {
                $sets[] = '`updated_at` = ?';
                $params[] = date('Y-m-d H:i:s');
                $params[] = $sid;
                $params[] = $aptId;
                $pdo->prepare('UPDATE store_appointments SET ' . implode(', ', $sets) . ' WHERE store_id = ? AND id = ?')->execute($params);
            }
            echo json_encode([
                'success' => true,
                'store_id' => $sid,
                'data' => souq_appointment_serialize($row),
            ], JSON_UNESCAPED_UNICODE);

            return true;
        } catch (Throwable $e) {
            http_response_code(500);
            echo json_encode(['message' => 'Could not update appointment.', 'error' => $e->getMessage()]);

            return true;
        }
    }

    return false;
}

/**
 * @return bool true if request handled
 */
function souq_studio_preview_pick_src(array $dj): string
{
    $cands = [];
    foreach (['previewDataUrl', 'imageUrl', 'previewUrl'] as $k) {
        if (isset($dj[$k]) && is_string($dj[$k]) && $dj[$k] !== '' && $dj[$k] !== 'null') {
            $cands[] = $dj[$k];
        }
    }
    if (isset($dj['pages'][0]) && is_array($dj['pages'][0])) {
        foreach (['previewDataUrl', 'imageUrl', 'previewUrl'] as $k) {
            if (isset($dj['pages'][0][$k]) && is_string($dj['pages'][0][$k]) && $dj['pages'][0][$k] !== '') {
                $cands[] = $dj['pages'][0][$k];
            }
        }
    }
    $layers = [];
    if (isset($dj['layers']) && is_array($dj['layers'])) {
        $layers = $dj['layers'];
    } elseif (isset($dj['pages'][0]['layers']) && is_array($dj['pages'][0]['layers'])) {
        $layers = $dj['pages'][0]['layers'];
    } elseif (isset($dj['elements']) && is_array($dj['elements'])) {
        $layers = $dj['elements'];
    }
    $best = '';
    $bestArea = -1;
    foreach ($layers as $layer) {
        if (!is_array($layer)) {
            continue;
        }
        $u = '';
        if (isset($layer['imageUrl']) && is_string($layer['imageUrl'])) {
            $u = $layer['imageUrl'];
        } elseif (isset($layer['src']) && is_string($layer['src'])) {
            $u = $layer['src'];
        }
        if ($u === '' || !souq_studio_preview_is_raster($u)) {
            continue;
        }
        $area = max(0, (int) ($layer['width'] ?? 0)) * max(0, (int) ($layer['height'] ?? 0));
        if ($area >= $bestArea) {
            $bestArea = $area;
            $best = $u;
        }
    }
    foreach ($cands as $src) {
        $tiny = strpos($src, 'data:image') === 0 && strlen($src) < 12000;
        if ($tiny && $best !== '' && $src !== $best) {
            continue;
        }
        return $src;
    }
    return $best;
}

function souq_studio_preview_is_raster(string $u): bool
{
    if (stripos($u, 'data:image/svg') === 0) {
        return false;
    }
    if (preg_match('#^data:image/(?:jpeg|jpg|png|webp|gif);#i', $u)) {
        return true;
    }
    if (preg_match('#^https?://#i', $u)) {
        return true;
    }
    return isset($u[0]) && $u[0] === '/' && strpos($u, '//') !== 0;
}

function souq_studio_preview_emit(string $src): bool
{
    if (preg_match('#^data:(image/(?:jpeg|jpg|png|webp|gif));base64,(.+)$#s', $src, $previewMatch)) {
        $bin = base64_decode($previewMatch[2], true);
        if (is_string($bin) && $bin !== '') {
            $mime = $previewMatch[1] === 'image/jpg' ? 'image/jpeg' : $previewMatch[1];
            header('Content-Type: ' . $mime);
            header('Cache-Control: private, max-age=120');
            header('X-Content-Type-Options: nosniff');
            echo $bin;
            return true;
        }
    }
    if (preg_match('#^https?://#i', $src) || (isset($src[0]) && $src[0] === '/' && strpos($src, '//') !== 0)) {
        header('Location: ' . $src, true, 302);
        header('Cache-Control: private, max-age=60');
        return true;
    }
    return false;
}

function souq_live_extensions_dispatch(PDO $pdo, string $uri, string $method, string $storeId, array $input): bool
{
    $GLOBALS['souq_pdo'] = $pdo;

    souq_ensure_live_extension_tables($pdo);

    if (!function_exists('souq_session_lite_dispatch')) {
        require_once __DIR__ . '/session_lite.php';
    }
    if (souq_session_lite_dispatch($pdo, $uri, $method, $storeId, $input)) {
        return true;
    }

    if (!function_exists('souq_google_dispatch')) {
        require_once __DIR__ . '/google_oauth.php';
    }
    if (souq_google_dispatch($pdo, $uri, $method, $storeId, $input)) {
        return true;
    }

    // Merchant Email Agent (OTP connect + compose send)
    if (!function_exists('souq_store_email_agent_dispatch')) {
        require_once __DIR__ . '/store_email_agent_ops.php';
    }
    if (souq_store_email_agent_dispatch($pdo, $uri, $method, $storeId, $input)) {
        return true;
    }

    // ── Official Canva Connect (Master testing — separate from Design Studio) ──
    if (!function_exists('souq_canva_dispatch')) {
        require_once __DIR__ . '/canva_connect.php';
    }
    if (souq_canva_dispatch($pdo, $uri, $method, $storeId, $input)) {
        return true;
    }

    // ── SOUQ PLUS Phase 1 — Master plans / subscriptions / audit (Hostinger gateway) ──
    if (souq_phase1_master_dispatch($pdo, $uri, $method, $storeId, $input)) {
        return true;
    }

    if (!function_exists('souq_phase1_ops_dispatch')) {
        require_once __DIR__ . '/master_phase1_ops.php';
    }
    if (souq_phase1_ops_dispatch($pdo, $uri, $method, $storeId, $input)) {
        return true;
    }

    // ── Store Help Chatbot (AI + Master human handoff) ──
    if (!function_exists('souq_help_chatbot_dispatch')) {
        require_once __DIR__ . '/help_chatbot.php';
    }
    if (souq_help_chatbot_dispatch($pdo, $uri, $method, $storeId, $input)) {
        return true;
    }

    // ── Merchant KYC (KSA) — store submit + Master review ──
    if (!function_exists('souq_store_kyc_dispatch')) {
        require_once __DIR__ . '/store_kyc_ops.php';
    }
    if (souq_store_kyc_dispatch($pdo, $uri, $method, $storeId, $input)) {
        return true;
    }

    // ── Store Employees & Permissions (team / roles) ──
    if (!function_exists('souq_store_team_dispatch')) {
        require_once __DIR__ . '/store_team_ops.php';
    }
    if (souq_store_team_dispatch($pdo, $uri, $method, $storeId, $input)) {
        return true;
    }

    // ── bundle.social isolated social gateway ──
    if (!function_exists('souq_bundle_social_dispatch')) {
        require_once __DIR__ . '/bundle_social.php';
    }
    if (souq_bundle_social_dispatch($pdo, $uri, $method, $storeId, $input)) {
        return true;
    }

    // ── Souq Point Compliant WhatsApp Center (wa.me links · DNC · consent · store_id isolated) ──
    if (!function_exists('souq_whatsapp_center_dispatch')) {
        require_once __DIR__ . '/whatsapp_center_ops.php';
    }
    if (souq_whatsapp_center_dispatch($pdo, $uri, $method, $storeId, $input)) {
        return true;
    }

    // ── Souq Point SMS Center (real provider API · wallet · order rules · campaigns · store_id isolated) ──
    if (!function_exists('souq_sms_center_dispatch')) {
        require_once __DIR__ . '/sms_center_ops.php';
    }
    if (souq_sms_center_dispatch($pdo, $uri, $method, $storeId, $input)) {
        return true;
    }

    // ── Souq Point Email Center (real provider API · order emails · campaigns · automations · webhooks · store_id isolated) ──
    if (!function_exists('souq_email_center_dispatch')) {
        require_once __DIR__ . '/email_center_ops.php';
    }
    if (souq_email_center_dispatch($pdo, $uri, $method, $storeId, $input)) {
        return true;
    }

    // ── Souq Point Paid WhatsApp Manager (/whatsapp/* · real MySQL whatsapp_messages · store_id isolated) ──
    if (!function_exists('souq_whatsapp_paid_dispatch')) {
        require_once __DIR__ . '/whatsapp_paid_ops.php';
    }
    if (souq_whatsapp_paid_dispatch($pdo, $uri, $method, $storeId, $input)) {
        return true;
    }

    // ── SOUQ PLUS Phase 2–5 — roles / verification / CS CMS / ops ──
    if (!function_exists('souq_phase2to5_ops_dispatch')) {
        require_once __DIR__ . '/master_phase2to5_ops.php';
    }
    if (souq_phase2to5_ops_dispatch($pdo, $uri, $method, $storeId, $input)) {
        return true;
    }

    // ── SOUQ PLUS Phase 6–9 — attachments / messaging / governance / acceptance ──
    if (!function_exists('souq_phase6to9_ops_dispatch')) {
        require_once __DIR__ . '/master_phase6to9_ops.php';
    }
    if (souq_phase6to9_ops_dispatch($pdo, $uri, $method, $storeId, $input)) {
        return true;
    }

    // ── Master Platform Blog (Google Blogger-style · EN/AR · live/unlisted/private) ──
    if (!function_exists('souq_platform_blog_dispatch')) {
        require_once __DIR__ . '/master_platform_blog.php';
    }
    if (souq_platform_blog_dispatch($pdo, $uri, $method, $storeId, $input)) {
        return true;
    }

    // ── OpenAI AI Management (Master · isolated from Gemini) ──
    if (!function_exists('souq_openai_dispatch')) {
        require_once __DIR__ . '/openai_management.php';
    }
    if (souq_openai_dispatch($pdo, $uri, $method, $storeId, $input)) {
        return true;
    }

    // ── Google Gemini Master AI Management (settings / quotas / pricing) ──
    if (!function_exists('souq_gemini_dispatch')) {
        require_once __DIR__ . '/gemini_management.php';
    }
    if (souq_gemini_dispatch($pdo, $uri, $method, $storeId, $input)) {
        return true;
    }

    // ── Master SEO hub (overview / stores / audit) ──
    if (!function_exists('souq_seo_dispatch')) {
        require_once __DIR__ . '/seo_management.php';
    }
    if (function_exists('souq_seo_dispatch') && souq_seo_dispatch($pdo, $uri, $method, $storeId, $input)) {
        return true;
    }

    // ── Integration Health Center (Master payments/shipping + bank proofs) ──
    if (!function_exists('souq_integration_health_dispatch')) {
        require_once __DIR__ . '/integration_health.php';
    }
    if (souq_integration_health_dispatch($pdo, $uri, $method, $storeId, $input)) {
        return true;
    }

    // ── Souq marketplace (plans / themes / add-ons · CT-5/6/7) ──
    if (!function_exists('souq_marketplace_dispatch')) {
        require_once __DIR__ . '/souq_marketplace.php';
    }
    if (souq_marketplace_dispatch($pdo, $uri, $method, $storeId, $input)) {
        return true;
    }

    // ── Store AI Agent Audit & WhatsApp Auto-Reply (Free Gemini AI 0 SAR Fee) ──
    if (!function_exists('souq_store_ai_agent_dispatch')) {
        require_once __DIR__ . '/store_ai_agent_ops.php';
    }
    if (souq_whatsapp_autoreply_dispatch($pdo, $uri, $method, $storeId, $input)) {
        return true;
    }
    if (souq_store_ai_agent_dispatch($pdo, $uri, $method, $storeId, $input)) {
        return true;
    }

    // ── Autonomous Store Growth Advisor (real DB metrics · store_id isolated) ──
    if (!function_exists('souq_growth_advisor_dispatch')) {
        require_once __DIR__ . '/store_growth_advisor_ops.php';
    }
    if (souq_growth_advisor_dispatch($pdo, $uri, $method, $storeId, $input)) {
        return true;
    }

    if ($uri === '/design-templates/entitlements' && $method === 'GET') {
        if ($storeId === '') {
            http_response_code(422);
            echo json_encode(['message' => 'store_id is required.']);
            return true;
        }
        $plan = souq_store_plan_code($pdo, $storeId);
        $row = souq_store_row($pdo, $storeId);
        $data = $row ? (json_decode((string)($row['data'] ?? '{}'), true) ?: []) : [];
        $override = $data['canvaTemplatesPerCategory'] ?? $data['canva_templates_per_category'] ?? null;
        $limit = in_array($plan, ['pro', 'premium', 'custom'], true)
            ? null
            : ((is_numeric($override) && (int)$override > 0) ? (int)$override : 5);
        echo json_encode(['data' => [
            'store_id' => $storeId,
            'plan_code' => $plan,
            'billed_code' => strtolower((string)($data['plan'] ?? 'free')),
            'master_granted_pro' => !empty($data['masterGrantedPro']) || !empty($data['master_granted_pro']),
            'media_studio' => true,
            'canva_templates_per_category' => $limit,
            'canva_categories' => ['product', 'category', 'banner', 'social'],
            'free_default' => 5,
        ]]);
        return true;
    }

    // Design Studio · SSRF-safe Google Drive & remote file import proxy
    if ($uri === '/studio-designs/import-url' && $method === 'POST') {
        $rawUrl = isset($input['url']) ? trim((string) $input['url']) : '';
        $parts = parse_url($rawUrl);
        $scheme = strtolower((string) ($parts['scheme'] ?? ''));
        $host = strtolower((string) ($parts['host'] ?? ''));
        if (($scheme !== 'https' && $scheme !== 'http') || $host === '') {
            http_response_code(422);
            echo json_encode(['code' => 'INVALID_URL', 'message' => 'Invalid URL']);
            return true;
        }
        $ip = @gethostbyname($host);
        if (
            $host === 'localhost' ||
            str_ends_with($host, '.local') ||
            str_ends_with($host, '.internal') ||
            ($ip && !filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE))
        ) {
            http_response_code(422);
            echo json_encode(['code' => 'INVALID_URL', 'message' => 'Host not allowed']);
            return true;
        }
        $fetchUrl = function (string $target): array {
            $ch = curl_init($target);
            $respHeaders = [];
            curl_setopt_array($ch, [
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_FOLLOWLOCATION => true,
                CURLOPT_MAXREDIRS => 6,
                CURLOPT_TIMEOUT => 30,
                CURLOPT_CONNECTTIMEOUT => 10,
                CURLOPT_USERAGENT => 'Mozilla/5.0 SouqDesignImporter/1.0',
                CURLOPT_HEADERFUNCTION => function ($chObj, $headerLine) use (&$respHeaders) {
                    $len = strlen($headerLine);
                    $pieces = explode(':', $headerLine, 2);
                    if (count($pieces) === 2) {
                        $respHeaders[strtolower(trim($pieces[0]))] = trim($pieces[1]);
                    }
                    return $len;
                },
            ]);
            $body = curl_exec($ch);
            $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
            curl_close($ch);
            return ['ok' => $body !== false && $code >= 200 && $code < 300, 'status' => $code, 'body' => (string) $body, 'headers' => $respHeaders];
        };

        $res = $fetchUrl($rawUrl);
        $ct = (string) ($res['headers']['content-type'] ?? 'application/octet-stream');
        if ($res['ok'] && stripos($ct, 'text/html') !== false && (stripos($host, 'drive.google.com') !== false || stripos($host, 'drive.usercontent.google.com') !== false)) {
            $html = $res['body'];
            parse_str((string) ($parts['query'] ?? ''), $qParams);
            $fileId = isset($qParams['id']) ? (string) $qParams['id'] : '';
            if ($fileId === '' && preg_match('/name="id"\s+value="([^"]+)"/i', $html, $mId)) {
                $fileId = $mId[1];
            }
            $uuid = preg_match('/name="uuid"\s+value="([^"]+)"/i', $html, $mUuid) ? $mUuid[1] : '';
            $confirm = preg_match('/name="confirm"\s+value="([^"]+)"/i', $html, $mConf) ? $mConf[1] : 't';
            if ($fileId !== '') {
                $nextUrl = 'https://drive.usercontent.google.com/download?id=' . rawurlencode($fileId) . '&export=download&confirm=' . rawurlencode($confirm);
                if ($uuid !== '') {
                    $nextUrl .= '&uuid=' . rawurlencode($uuid);
                }
                $res = $fetchUrl($nextUrl);
                $ct = (string) ($res['headers']['content-type'] ?? 'application/octet-stream');
            }
        }

        if (!$res['ok']) {
            http_response_code(($res['status'] === 401 || $res['status'] === 403) ? 403 : 502);
            echo json_encode(['code' => ($res['status'] === 401 || $res['status'] === 403) ? 'DRIVE_LINK_PRIVATE_OR_HTML' : 'REMOTE_FETCH_FAILED']);
            return true;
        }
        if (strlen($res['body']) > 50 * 1024 * 1024) {
            http_response_code(413);
            echo json_encode(['code' => 'PPTX_TOO_LARGE', 'message' => 'File exceeds 50 MB']);
            return true;
        }
        $cd = (string) ($res['headers']['content-disposition'] ?? '');
        $fname = '';
        if (preg_match("/filename\\*=UTF-8''([^;\\r\\n]+)/i", $cd, $mFn)) {
            $fname = rawurldecode(trim($mFn[1]));
        } elseif (preg_match('/filename="?([^";\\r\\n]+)"?/i', $cd, $mFn)) {
            $fname = trim($mFn[1]);
        }
        header('Content-Type: ' . $ct);
        if ($fname !== '') {
            header('X-Imported-Filename: ' . str_replace(["\r", "\n"], '', $fname));
        }
        header('Cache-Control: no-store');
        echo $res['body'];
        return true;
    }

    // Design Studio · store_studio_designs (PPTX master packs · store_id isolated)
    // CRITICAL: never SELECT design_json on list — multi‑MB PPTX blobs hang home "Loading…".
    if (str_starts_with($uri, '/studio-designs')) {
        require_once __DIR__ . '/studio_design_media.php';
    }
    if ($uri === '/studio-designs' && $method === 'GET') {
        if ($storeId === '') {
            http_response_code(422);
            echo json_encode(['message' => 'store_id is required.']);
            return true;
        }
        try {
            $perPage = isset($_GET['per_page']) ? (int) $_GET['per_page'] : 10;
            if ($perPage < 1) {
                $perPage = 10;
            }
            if ($perPage > 50) {
                $perPage = 50;
            }
            $page = isset($_GET['page']) ? (int) $_GET['page'] : 1;
            if ($page < 1) {
                $page = 1;
            }
            $offset = ($page - 1) * $perPage;

            $cntSt = $pdo->prepare('SELECT COUNT(*) FROM store_studio_designs WHERE store_id = ?');
            $cntSt->execute([$storeId]);
            $total = (int) $cntSt->fetchColumn();

            $st = $pdo->prepare(
                "SELECT id, store_id, editor_type, category, title, width, height, preview_media_id, source, created_at, updated_at,
                        JSON_UNQUOTE(JSON_EXTRACT(design_json, '$.packKey')) AS pack_key,
                        GREATEST(
                          COALESCE(JSON_LENGTH(JSON_EXTRACT(design_json, '$.layers')), 0),
                          COALESCE(JSON_LENGTH(JSON_EXTRACT(design_json, '$.elements')), 0)
                        ) AS layer_count,
                        CHAR_LENGTH(JSON_UNQUOTE(JSON_EXTRACT(design_json, '$.previewDataUrl'))) AS preview_len,
                        CHAR_LENGTH(JSON_UNQUOTE(JSON_EXTRACT(design_json, '$.imageUrl'))) AS image_len,
                        CASE
                          WHEN JSON_UNQUOTE(JSON_EXTRACT(design_json, '$.previewDataUrl')) LIKE '/%'
                            OR JSON_UNQUOTE(JSON_EXTRACT(design_json, '$.previewDataUrl')) LIKE 'http%'
                          THEN JSON_UNQUOTE(JSON_EXTRACT(design_json, '$.previewDataUrl'))
                          WHEN JSON_UNQUOTE(JSON_EXTRACT(design_json, '$.previewDataUrl')) LIKE 'data:image%'
                            AND CHAR_LENGTH(JSON_UNQUOTE(JSON_EXTRACT(design_json, '$.previewDataUrl'))) <= 180000
                          THEN JSON_UNQUOTE(JSON_EXTRACT(design_json, '$.previewDataUrl'))
                          ELSE NULL
                        END AS preview_thumb
                 FROM store_studio_designs
                 WHERE store_id = ?
                 ORDER BY updated_at DESC
                 LIMIT " . (int) $perPage . ' OFFSET ' . (int) $offset
            );
            $st->execute([$storeId]);
            $out = [];
            while ($row = $st->fetch(PDO::FETCH_ASSOC)) {
                $source = (string) ($row['source'] ?? 'studio');
                $id = (string) $row['id'];
                $fromPptx = ($source === 'pptx' || $source === 'master' || strpos($id, 'dsd-pptx-') === 0);
                $packKey = isset($row['pack_key']) && is_string($row['pack_key']) && $row['pack_key'] !== '' && $row['pack_key'] !== 'null'
                    ? (string) $row['pack_key']
                    : null;
                $layerCount = max(0, (int) ($row['layer_count'] ?? 0));
                $previewThumb = isset($row['preview_thumb']) && is_string($row['preview_thumb']) && $row['preview_thumb'] !== '' && $row['preview_thumb'] !== 'null'
                    ? (string) $row['preview_thumb']
                    : null;
                $previewLen = max(0, (int) ($row['preview_len'] ?? 0));
                $imageLen = max(0, (int) ($row['image_len'] ?? 0));
                if ($previewThumb === null && ($previewLen > 20 || $imageLen > 20 || $layerCount > 0)) {
                    $previewThumb = '/studio-designs/' . rawurlencode($id) . '/preview?store_id=' . rawurlencode($storeId)
                        . '&v=' . rawurlencode((string) ($row['updated_at'] ?? ''));
                }
                $lean = [
                    'fromPptxPack' => $fromPptx,
                    'packKey' => $packKey,
                    'masterDistributed' => $source === 'master',
                    'masterLibrary' => false,
                    'category' => $row['category'] ?? 'social',
                    'source' => $source,
                    'width' => (int) ($row['width'] ?? 1080),
                    'height' => (int) ($row['height'] ?? 1080),
                    'layerCount' => $layerCount,
                    'layers' => [],
                    'needsLayersFetch' => true,
                    'previewDataUrl' => $previewThumb,
                ];
                $out[] = [
                    'id' => $id,
                    'store_id' => (string) $row['store_id'],
                    'editor_type' => (string) ($row['editor_type'] ?? 'banner'),
                    'category' => (string) ($row['category'] ?? 'social'),
                    'title' => (string) ($row['title'] ?? ''),
                    'width' => (int) ($row['width'] ?? 1080),
                    'height' => (int) ($row['height'] ?? 1080),
                    'pack_key' => $packKey,
                    'layer_count' => $layerCount,
                    'preview_thumb' => $previewThumb,
                    'design_json' => $lean,
                    'preview_media_id' => $row['preview_media_id'] ?? null,
                    'source' => $source,
                    'created_at' => $row['created_at'] ?? null,
                    'updated_at' => $row['updated_at'] ?? null,
                ];
            }
            echo json_encode([
                'data' => $out,
                'meta' => [
                    'page' => $page,
                    'per_page' => $perPage,
                    'total' => $total,
                    'has_more' => ($page * $perPage) < $total,
                ],
            ], JSON_UNESCAPED_UNICODE);
        } catch (Throwable $e) {
            http_response_code(500);
            echo json_encode(['message' => 'studio_designs_list_failed', 'error' => $e->getMessage()]);
        }
        return true;
    }

    if (preg_match('#^/studio-designs/([^/]+)/preview$#', $uri, $mStudioPreview) && $method === 'GET') {
        if ($storeId === '') {
            http_response_code(422);
            header('Content-Type: application/json; charset=utf-8');
            echo json_encode(['message' => 'store_id is required.']);
            return true;
        }
        $designId = (string) $mStudioPreview[1];
        try {
            $st = $pdo->prepare(
                'SELECT design_json FROM store_studio_designs WHERE store_id = ? AND id = ? LIMIT 1'
            );
            $st->execute([$storeId, $designId]);
            $row = $st->fetch(PDO::FETCH_ASSOC);
            if (!$row) {
                http_response_code(404);
                header('Content-Type: application/json; charset=utf-8');
                echo json_encode(['message' => 'Design not found.']);
                return true;
            }
            $dj = souq_sdm_decode((string) ($row['design_json'] ?? '{}'));
            if (!is_array($dj)) {
                $dj = [];
            }
            $src = souq_studio_preview_pick_src($dj);
            if ($src !== '' && souq_studio_preview_emit($src)) {
                return true;
            }
            http_response_code(404);
            header('Content-Type: application/json; charset=utf-8');
            echo json_encode(['message' => 'Preview not found.']);
        } catch (Throwable $e) {
            http_response_code(500);
            header('Content-Type: application/json; charset=utf-8');
            echo json_encode(['message' => 'studio_designs_preview_failed']);
        }
        return true;
    }

    if (preg_match('#^/studio-designs/([^/]+)$#', $uri, $mStudio) && $method === 'GET') {
        if ($storeId === '') {
            http_response_code(422);
            echo json_encode(['message' => 'store_id is required.']);
            return true;
        }
        $designId = (string) $mStudio[1];
        try {
            $st = $pdo->prepare(
                'SELECT id, store_id, editor_type, category, title, width, height, design_json, preview_media_id, source, created_at, updated_at
                 FROM store_studio_designs
                 WHERE store_id = ? AND id = ?
                 LIMIT 1'
            );
            $st->execute([$storeId, $designId]);
            $row = $st->fetch(PDO::FETCH_ASSOC);
            if (!$row) {
                http_response_code(404);
                echo json_encode(['message' => 'Design not found.']);
                return true;
            }
            $dj = souq_sdm_decode((string) ($row['design_json'] ?? '{}'));
            if (!is_array($dj)) {
                $dj = [];
            }
            echo json_encode([
                'data' => [
                    'id' => (string) $row['id'],
                    'store_id' => (string) $row['store_id'],
                    'editor_type' => (string) ($row['editor_type'] ?? 'banner'),
                    'category' => (string) ($row['category'] ?? 'social'),
                    'title' => (string) ($row['title'] ?? ''),
                    'width' => (int) ($row['width'] ?? 1080),
                    'height' => (int) ($row['height'] ?? 1080),
                    'design_json' => $dj,
                    'preview_media_id' => $row['preview_media_id'] ?? null,
                    'source' => (string) ($row['source'] ?? 'studio'),
                    'created_at' => $row['created_at'] ?? null,
                    'updated_at' => $row['updated_at'] ?? null,
                ],
            ], JSON_UNESCAPED_UNICODE);
        } catch (Throwable $e) {
            http_response_code(500);
            echo json_encode(['message' => 'studio_designs_show_failed', 'error' => $e->getMessage()]);
        }
        return true;
    }

    if ($uri === '/studio-designs' && $method === 'POST') {
        if ($storeId === '') {
            http_response_code(422);
            echo json_encode(['message' => 'store_id is required.']);
            return true;
        }
        try {
            $editorType = isset($input['editor_type']) ? (string) $input['editor_type'] : 'banner';
            $category = isset($input['category']) ? (string) $input['category'] : 'social';
            $title = isset($input['title']) && trim((string)$input['title']) !== '' ? trim((string)$input['title']) : 'Design';
            $width = isset($input['width']) ? (int) $input['width'] : 1080;
            $height = isset($input['height']) ? (int) $input['height'] : 1080;
            $designJson = isset($input['design_json']) ? $input['design_json'] : [];
            $previewMediaId = isset($input['preview_media_id']) ? (string) $input['preview_media_id'] : null;
            $source = isset($input['source']) ? (string) $input['source'] : 'studio';
            $customId = isset($input['id']) && trim((string)$input['id']) !== '' ? trim((string)$input['id']) : null;
            $designId = $customId ?: ('dsd-' . substr(bin2hex(random_bytes(8)), 0, 14));

            $now = date('Y-m-d H:i:s');
            // If ID already exists for this store, perform update instead of failing unique key
            $stCheck = $pdo->prepare('SELECT id FROM store_studio_designs WHERE store_id = ? AND id = ? LIMIT 1');
            $stCheck->execute([$storeId, $designId]);
            if ($stCheck->fetch()) {
                $stUp = $pdo->prepare('UPDATE store_studio_designs SET editor_type = ?, category = ?, title = ?, width = ?, height = ?, design_json = ?, preview_media_id = ?, source = ?, updated_at = ? WHERE store_id = ? AND id = ?');
                $stUp->execute([
                    $editorType,
                    $category,
                    $title,
                    $width,
                    $height,
                    souq_sdm_encode($designJson, $storeId),
                    $previewMediaId,
                    $source,
                    $now,
                    $storeId,
                    $designId,
                ]);
            } else {
                $st = $pdo->prepare('INSERT INTO store_studio_designs (id, store_id, editor_type, category, title, width, height, design_json, preview_media_id, source, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
                $st->execute([
                    $designId,
                    $storeId,
                    $editorType,
                    $category,
                    $title,
                    $width,
                    $height,
                    souq_sdm_encode($designJson, $storeId),
                    $previewMediaId,
                    $source,
                    $now,
                    $now,
                ]);
            }

            http_response_code(201);
            echo json_encode([
                'data' => [
                    'id' => $designId,
                    'store_id' => $storeId,
                    'editor_type' => $editorType,
                    'category' => $category,
                    'title' => $title,
                    'width' => $width,
                    'height' => $height,
                    'preview_media_id' => $previewMediaId,
                    'source' => $source,
                    'created_at' => $now,
                    'updated_at' => $now,
                ],
                'message' => 'Design saved.',
            ], JSON_UNESCAPED_UNICODE);
        } catch (Throwable $e) {
            http_response_code(500);
            echo json_encode(['message' => 'studio_designs_store_failed', 'error' => $e->getMessage()]);
        }
        return true;
    }

    if (preg_match('#^/studio-designs/([^/]+)$#', $uri, $mStudio) && ($method === 'PUT' || $method === 'PATCH')) {
        if ($storeId === '') {
            http_response_code(422);
            echo json_encode(['message' => 'store_id is required.']);
            return true;
        }
        $designId = (string) $mStudio[1];
        try {
            $stFind = $pdo->prepare('SELECT id, store_id, editor_type, category, title, width, height, preview_media_id, source FROM store_studio_designs WHERE store_id = ? AND id = ? LIMIT 1');
            $stFind->execute([$storeId, $designId]);
            $existing = $stFind->fetch(PDO::FETCH_ASSOC);

            $now = date('Y-m-d H:i:s');
            if (!$existing) {
                // Upsert: design didn't exist yet, insert with this id
                $editorType = isset($input['editor_type']) ? (string) $input['editor_type'] : 'banner';
                $category = isset($input['category']) ? (string) $input['category'] : 'social';
                $title = isset($input['title']) && trim((string)$input['title']) !== '' ? trim((string)$input['title']) : 'Design';
                $width = isset($input['width']) ? (int) $input['width'] : 1080;
                $height = isset($input['height']) ? (int) $input['height'] : 1080;
                $designJson = isset($input['design_json']) ? $input['design_json'] : [];
                $previewMediaId = isset($input['preview_media_id']) ? (string) $input['preview_media_id'] : null;
                $source = isset($input['source']) ? (string) $input['source'] : 'studio';

                $stIns = $pdo->prepare('INSERT INTO store_studio_designs (id, store_id, editor_type, category, title, width, height, design_json, preview_media_id, source, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
                $stIns->execute([
                    $designId,
                    $storeId,
                    $editorType,
                    $category,
                    $title,
                    $width,
                    $height,
                    souq_sdm_encode($designJson, $storeId),
                    $previewMediaId,
                    $source,
                    $now,
                    $now,
                ]);
            } else {
                $fields = [];
                $params = [];
                if (isset($input['title'])) {
                    $fields[] = 'title = ?';
                    $params[] = (string) $input['title'];
                }
                if (isset($input['width'])) {
                    $fields[] = 'width = ?';
                    $params[] = (int) $input['width'];
                }
                if (isset($input['height'])) {
                    $fields[] = 'height = ?';
                    $params[] = (int) $input['height'];
                }
                if (isset($input['category'])) {
                    $fields[] = 'category = ?';
                    $params[] = (string) $input['category'];
                }
                if (isset($input['editor_type'])) {
                    $fields[] = 'editor_type = ?';
                    $params[] = (string) $input['editor_type'];
                }
                if (isset($input['preview_media_id'])) {
                    $fields[] = 'preview_media_id = ?';
                    $params[] = (string) $input['preview_media_id'];
                }
                if (isset($input['design_json'])) {
                    $fields[] = 'design_json = ?';
                    $params[] = souq_sdm_encode($input['design_json'], $storeId);
                }
                $fields[] = 'updated_at = ?';
                $params[] = $now;

                $params[] = $storeId;
                $params[] = $designId;

                $stUp = $pdo->prepare('UPDATE store_studio_designs SET ' . implode(', ', $fields) . ' WHERE store_id = ? AND id = ?');
                $stUp->execute($params);
            }

            echo json_encode([
                'data' => [
                    'id' => $designId,
                    'store_id' => $storeId,
                    'updated_at' => $now,
                ],
                'message' => 'Design updated.',
            ], JSON_UNESCAPED_UNICODE);
        } catch (Throwable $e) {
            http_response_code(500);
            echo json_encode(['message' => 'studio_designs_update_failed', 'error' => $e->getMessage()]);
        }
        return true;
    }

    if (preg_match('#^/studio-designs/([^/]+)$#', $uri, $mStudio) && $method === 'DELETE') {
        if ($storeId === '') {
            http_response_code(422);
            echo json_encode(['message' => 'store_id is required.']);
            return true;
        }
        $designId = (string) $mStudio[1];
        try {
            $stDel = $pdo->prepare('DELETE FROM store_studio_designs WHERE store_id = ? AND id = ?');
            $stDel->execute([$storeId, $designId]);
            echo json_encode(['message' => 'Design deleted.']);
        } catch (Throwable $e) {
            http_response_code(500);
            echo json_encode(['message' => 'studio_designs_delete_failed', 'error' => $e->getMessage()]);
        }
        return true;
    }

    if ($uri === '/ai-media/ping' && $method === 'GET') {
        $key = souq_gemini_api_key();
        $host = 'generativelanguage.googleapis.com';
        $dns = @gethostbyname($host);
        $tcpOk = false;
        $tcpErr = '';
        $tcpIp = ($dns && $dns !== $host) ? $dns : $host;
        $fp = @fsockopen('ssl://' . $tcpIp, 443, $errno, $errstr, 8);
        if ($fp) {
            $tcpOk = true;
            fclose($fp);
        } else {
            $tcpErr = trim($errno . ' ' . $errstr);
        }
        $geminiHttp = 0;
        $geminiErr = '';
        $geminiMs = 0;
        if ($key !== '' && $key !== 'MY_GEMINI_API_KEY') {
            $t0 = microtime(true);
            $pingModel = souq_gemini_resolve_text_model();
            $res = souq_gemini_curl_json(
                'https://generativelanguage.googleapis.com/v1beta/models/' . rawurlencode($pingModel) . ':generateContent',
                [
                    'contents' => [['parts' => [['text' => 'Reply with OK']]]],
                    'generationConfig' => souq_gemini_text_generation_config($pingModel, ['maxOutputTokens' => 16]),
                ],
                20,
                $key
            );
            $geminiMs = (int) round((microtime(true) - $t0) * 1000);
            $geminiHttp = (int)$res['status'];
            $geminiErr = (string)$res['err'];
            if ($geminiHttp >= 200 && $geminiHttp < 300) {
                $geminiErr = '';
            } elseif ($geminiErr === '' && is_string($res['raw'])) {
                $decoded = json_decode($res['raw'], true);
                $geminiErr = (string)($decoded['error']['message'] ?? mb_substr((string)$res['raw'], 0, 160));
            }
        }
        echo json_encode([
            'ok' => $geminiHttp >= 200 && $geminiHttp < 300,
            'key_present' => $key !== '' && $key !== 'MY_GEMINI_API_KEY',
            'key_len' => strlen($key),
            'text_model' => souq_gemini_resolve_text_model(),
            'dns' => $dns,
            'tcp_443' => $tcpOk ? 'ok' : ('fail: ' . $tcpErr),
            'gemini_http' => $geminiHttp,
            'gemini_ms' => $geminiMs,
            'gemini_err' => mb_substr($geminiErr, 0, 220),
        ], JSON_UNESCAPED_UNICODE);
        return true;
    }

    if ($uri === '/ai-media/quota' && $method === 'GET') {
        if ($storeId === '') {
            http_response_code(422);
            echo json_encode(['message' => 'store_id is required.']);
            return true;
        }
        $snap = souq_ai_quota_snapshot($pdo, $storeId);
        $snap['personas'] = souq_ai_brand_personas();
        $snap['campaign_presets'] = souq_ai_campaign_presets();
        $snap['output_templates'] = souq_ai_output_templates();
        echo json_encode(['data' => $snap]);
        return true;
    }

    if ($uri === '/ai-media/brand-profile' && $method === 'GET') {
        if ($storeId === '') {
            http_response_code(422);
            echo json_encode(['message' => 'store_id is required.']);
            return true;
        }
        echo json_encode([
            'data' => souq_ai_load_brand_profile($pdo, $storeId),
            'store_id' => $storeId,
        ], JSON_UNESCAPED_UNICODE);
        return true;
    }

    if ($uri === '/ai-media/brand-profile' && ($method === 'PUT' || $method === 'POST')) {
        if ($storeId === '') {
            http_response_code(422);
            echo json_encode(['message' => 'store_id is required.']);
            return true;
        }
        $palette = souq_ai_normalize_palette($input['palette_hex'] ?? []);
        $persona = strtolower(trim((string)($input['persona'] ?? 'modern')));
        if (!in_array($persona, souq_ai_brand_personas(), true)) {
            $persona = 'modern';
        }
        $refs = souq_ai_normalize_style_refs($input['style_reference_urls'] ?? []);
        $pos = (string)($input['logo_overlay_position'] ?? 'bottom_end');
        if (!in_array($pos, ['top_start', 'top_end', 'bottom_start', 'bottom_end'], true)) {
            $pos = 'bottom_end';
        }
        $logoUrl = trim((string)($input['logo_url'] ?? ''));
        $now = date('c');
        $existing = $pdo->prepare('SELECT id FROM store_ai_brand_profiles WHERE store_id = ? LIMIT 1');
        $existing->execute([$storeId]);
        $id = (string)($existing->fetchColumn() ?: '');
        if ($id === '') {
            $id = 'aibrand-' . bin2hex(random_bytes(6));
            $ins = $pdo->prepare('INSERT INTO store_ai_brand_profiles (id, store_id, palette_hex, persona, brand_lock_default, logo_overlay_enabled, logo_overlay_position, logo_url, style_reference_urls, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)');
            $ins->execute([
                $id,
                $storeId,
                json_encode($palette, JSON_UNESCAPED_UNICODE),
                $persona,
                !empty($input['brand_lock_default']) || !array_key_exists('brand_lock_default', $input) ? 1 : 0,
                !empty($input['logo_overlay_enabled']) ? 1 : 0,
                $pos,
                $logoUrl !== '' ? $logoUrl : null,
                json_encode($refs, JSON_UNESCAPED_UNICODE),
                $now,
                $now,
            ]);
        } else {
            $upd = $pdo->prepare('UPDATE store_ai_brand_profiles SET palette_hex=?, persona=?, brand_lock_default=?, logo_overlay_enabled=?, logo_overlay_position=?, logo_url=?, style_reference_urls=?, updated_at=? WHERE store_id=?');
            $upd->execute([
                json_encode($palette, JSON_UNESCAPED_UNICODE),
                $persona,
                array_key_exists('brand_lock_default', $input) ? (!empty($input['brand_lock_default']) ? 1 : 0) : 1,
                !empty($input['logo_overlay_enabled']) ? 1 : 0,
                $pos,
                $logoUrl !== '' ? $logoUrl : null,
                json_encode($refs, JSON_UNESCAPED_UNICODE),
                $now,
                $storeId,
            ]);
        }
        echo json_encode([
            'data' => souq_ai_load_brand_profile($pdo, $storeId),
            'message' => 'Brand identity saved for this store.',
            'store_id' => $storeId,
        ], JSON_UNESCAPED_UNICODE);
        return true;
    }

    if ($uri === '/ai-media/product-copy' && $method === 'POST') {
        if ($storeId === '') {
            http_response_code(422);
            echo json_encode(['message' => 'store_id is required.', 'code' => 'validation']);
            return true;
        }
        try {
            $env = souq_load_root_env();
            $key = trim((string)($env['GEMINI_API_KEY'] ?? ''));
            if ($key === '' || $key === 'MY_GEMINI_API_KEY') {
                http_response_code(503);
                echo json_encode([
                    'message' => 'AI text provider is not connected.',
                    'code' => 'provider_not_connected',
                    'store_id' => $storeId,
                ]);
                return true;
            }
            $storeName = '';
            try {
                $storeRow = souq_store_row($pdo, $storeId);
                $storeName = is_array($storeRow) ? trim((string)($storeRow['name'] ?? '')) : '';
            } catch (Throwable) {
                $storeName = '';
            }
            $clientStoreName = trim((string)($input['store_name'] ?? ''));
            $result = souq_gemini_suggest_product_copy([
                'name' => (string)($input['name'] ?? ''),
                'category' => (string)($input['category'] ?? ''),
                'brand' => (string)($input['brand'] ?? ''),
                'product_type' => (string)($input['product_type'] ?? ''),
                'store_name' => $clientStoreName !== '' ? $clientStoreName : $storeName,
                'seed' => (string)($input['seed'] ?? ''),
                'locale' => (string)($input['locale'] ?? 'en'),
                'image_url' => (string)($input['image_url'] ?? ''),
                'available_categories' => is_array($input['available_categories'] ?? null)
                    ? $input['available_categories']
                    : [],
                'available_brands' => is_array($input['available_brands'] ?? null)
                    ? $input['available_brands']
                    : [],
                'catalog_samples' => is_array($input['catalog_samples'] ?? null)
                    ? $input['catalog_samples']
                    : [],
            ]);
            if (!$result['ok']) {
                $code = (string) ($result['code'] ?? 'provider_error');
                $msg = (string) ($result['message'] ?? 'AI product copy failed.');
                $busy = str_contains(strtolower($msg), 'high demand')
                    || str_contains(strtolower($msg), 'try again later')
                    || str_contains(strtolower($msg), 'resource exhausted')
                    || $code === 'provider_quota_exceeded';
                $status = $code === 'provider_not_connected' || $busy ? 503
                    : ($code === 'missing_context' ? 422 : 502);
                http_response_code($status);
                echo json_encode([
                    'message' => $busy
                        ? 'AI text provider is busy right now. Please try again in a moment.'
                        : $msg,
                    'code' => $busy ? 'provider_busy' : $code,
                    'store_id' => $storeId,
                ]);
                return true;
            }
            echo json_encode([
                'success' => true,
                'store_id' => $storeId,
                'data' => [
                    'title' => $result['title'] ?? '',
                    'subtitle' => $result['subtitle'] ?? '',
                    'description' => $result['description'] ?? '',
                    'seo_title' => $result['seo_title'] ?? '',
                    'seo_description' => $result['seo_description'] ?? '',
                    'tags' => is_array($result['tags'] ?? null) ? $result['tags'] : [],
                    'title_en' => $result['title_en'] ?? '',
                    'title_ar' => $result['title_ar'] ?? '',
                    'subtitle_en' => $result['subtitle_en'] ?? '',
                    'subtitle_ar' => $result['subtitle_ar'] ?? '',
                    'description_en' => $result['description_en'] ?? '',
                    'description_ar' => $result['description_ar'] ?? '',
                    'seo_title_en' => $result['seo_title_en'] ?? '',
                    'seo_title_ar' => $result['seo_title_ar'] ?? '',
                    'seo_description_en' => $result['seo_description_en'] ?? '',
                    'seo_description_ar' => $result['seo_description_ar'] ?? '',
                    'seo_keywords_en' => $result['seo_keywords_en'] ?? '',
                    'seo_keywords_ar' => $result['seo_keywords_ar'] ?? '',
                    'tags_en' => is_array($result['tags_en'] ?? null) ? $result['tags_en'] : [],
                    'tags_ar' => is_array($result['tags_ar'] ?? null) ? $result['tags_ar'] : [],
                    'brand' => $result['brand'] ?? '',
                    'categories' => is_array($result['categories'] ?? null) ? $result['categories'] : [],
                    'price_sar' => $result['price_sar'] ?? null,
                    'price_source' => $result['price_source'] ?? null,
                    'google_taxonomy' => $result['google_taxonomy'] ?? '',
                    'barcode' => $result['barcode'] ?? '',
                    'weight_kg' => $result['weight_kg'] ?? null,
                    'used_image' => !empty($result['used_image']),
                    'saved' => false,
                    'model' => $result['model'] ?? null,
                ],
                'message' => 'Product copy suggestion ready.',
            ], JSON_UNESCAPED_UNICODE);
            return true;
        } catch (Throwable $e) {
            http_response_code(500);
            echo json_encode([
                'message' => 'AI product copy failed: ' . $e->getMessage(),
                'code' => 'server_error',
                'store_id' => $storeId,
            ]);
            return true;
        }
    }

    if ($uri === '/ai-media/enhance-prompt' && $method === 'POST') {
        if ($storeId === '') {
            http_response_code(422);
            echo json_encode(['message' => 'store_id is required.']);
            return true;
        }
        if (!function_exists('souq_openai_ensure_tables')) {
            require_once __DIR__ . '/openai_management.php';
        }
        souq_openai_ensure_tables($pdo);
        $metaEnh = souq_openai_store_plan($pdo, $storeId);
        $imgEnh = souq_openai_image_cfg($pdo, $storeId);
        if (empty($metaEnh['pro_eligible'])) {
            http_response_code(402);
            echo json_encode([
                'message' => 'Pro plan required for AI Tools. Master Admin controls Pro and payment unlock.',
                'code' => 'pro_required',
                'payment_required' => true,
                'module' => 'images',
            ], JSON_UNESCAPED_UNICODE);
            return true;
        }
        if (!souq_openai_usage_unlocked($imgEnh)) {
            http_response_code(402);
            echo json_encode([
                'message' => 'Payment required before using this AI module. Master unlocks after payment.',
                'code' => 'payment_required',
                'payment_required' => true,
                'module' => 'images',
            ], JSON_UNESCAPED_UNICODE);
            return true;
        }
        $prompt = trim((string)($input['prompt'] ?? ''));
        if (mb_strlen($prompt) < 4) {
            http_response_code(422);
            echo json_encode(['message' => 'Prompt must be at least 4 characters.', 'code' => 'validation']);
            return true;
        }
        $snap = souq_ai_quota_snapshot($pdo, $storeId);
        if (!$snap['image_provider_ready']) {
            http_response_code(503);
            echo json_encode([
                'message' => 'AI image provider is not connected.',
                'code' => 'provider_not_connected',
                'data' => ['quota' => $snap],
            ]);
            return true;
        }
        $profile = souq_ai_load_brand_profile($pdo, $storeId);
        $brandLock = array_key_exists('brand_lock', $input)
            ? !empty($input['brand_lock'])
            : (bool)$profile['brand_lock_default'];
        $templates = souq_ai_output_templates();
        $tpl = (string)($input['output_template'] ?? '');
        $aspect = (string)($templates[$tpl] ?? ($input['aspect'] ?? '1:1'));
        $seed = souq_ai_brand_merge_prompt($prompt, [
            'palette_hex' => $profile['palette_hex'],
            'persona' => (string)($input['persona'] ?? $profile['persona']),
            'brand_lock' => $brandLock,
            'campaign_preset' => (string)($input['campaign_preset'] ?? 'none'),
            'accent_color' => $profile['store_accent_color'] ?? null,
        ]);
        $result = souq_gemini_enhance_prompt(
            $seed,
            (string)($input['locale'] ?? 'en'),
            $aspect,
            isset($input['style']) ? (string)$input['style'] : null,
        );
        if (!$result['ok']) {
            http_response_code(502);
            echo json_encode(['message' => $result['message'], 'code' => $result['code']]);
            return true;
        }
        echo json_encode([
            'data' => [
                'prompt' => $result['prompt'],
                'prompt_seed' => $seed,
                'brand_lock' => $brandLock,
                'model' => $result['model'],
                'store_id' => $storeId,
            ],
            'message' => 'Prompt enhanced.',
        ], JSON_UNESCAPED_UNICODE);
        return true;
    }


    // ── AI Suite text / automation (Gemini Free Tier · store_id wallet) ──
    if (($uri === '/ai-suite/text' || $uri === '/ai-suite/automation/ask' || $uri === '/ai-suite/run') && $method === 'POST') {
        if ($storeId === '') {
            http_response_code(422);
            echo json_encode(['ok' => false, 'message' => 'store_id is required.']);
            return true;
        }
        $prompt = trim((string)($input['prompt'] ?? $input['question'] ?? $input['message'] ?? ''));
        $module = trim((string)($input['module'] ?? ($uri === '/ai-suite/automation/ask' ? 'automation' : 'text')));
        if ($prompt === '') {
            http_response_code(422);
            echo json_encode(['ok' => false, 'code' => 'empty_prompt', 'message' => 'Prompt is required.']);
            return true;
        }
        $requestedTextModel = trim((string) ($input['model'] ?? $input['model_id'] ?? ''));
        if ($requestedTextModel !== '') {
            if (!function_exists('souq_ai_model_access')) {
                require_once __DIR__ . '/ai_model_sell.php';
            }
            if (function_exists('souq_ai_model_access')) {
                $textGate = souq_ai_model_access($pdo, $storeId, $requestedTextModel);
                if (empty($textGate['ok'])) {
                    http_response_code(!empty($textGate['payment_required']) ? 402 : 422);
                    echo json_encode([
                        'ok' => false,
                        'code' => $textGate['code'] ?? 'model_locked',
                        'message' => $textGate['message'] ?? 'Model locked.',
                        'message_ar' => $textGate['message_ar'] ?? null,
                        'payment_required' => !empty($textGate['payment_required']),
                        'package_id' => $textGate['package_id'] ?? null,
                        'sell_price_sar' => $textGate['sell_price_sar'] ?? null,
                    ], JSON_UNESCAPED_UNICODE);
                    return true;
                }
            }
        }
        // Soft pre-check only — charge wallet AFTER successful Gemini reply (avoid 504 burn).
        $pre = souq_ai_quota_snapshot($pdo, $storeId);
        if (((int)($pre['messages_remaining'] ?? 0)) <= 0) {
            http_response_code(429);
            echo json_encode([
                'ok' => false,
                'code' => 'message_quota_exhausted',
                'message' => 'Monthly AI message quota reached for this store. Buy credits or wait for reset.',
                'message_ar' => 'انتهت حصة رسائل الذكاء الاصطناعي لهذا المتجر. اشترِ رصيداً أو انتظر إعادة التعيين.',
                'payment_required' => true,
                'quota' => $pre,
            ], JSON_UNESCAPED_UNICODE);
            return true;
        }
        $locale = str_starts_with(strtolower((string)($input['locale'] ?? '')), 'ar') ? 'ar' : 'en';
        $system = $locale === 'ar'
            ? 'أنت مساعد متجر إلكتروني سعودي لمنصة سوق. أجب باختصار ووضوح بالعربية الفصحى فقط. لا تخترع أرقاماً أو طلبات أو مخزوناً.'
            : 'You are a Saudi e-commerce store assistant for Souq Platform. Reply briefly in English only. Never invent metrics, orders, or stock.';
        if ($module === 'seo_assistant' || $module === 'seo') {
            $system .= $locale === 'ar'
                ? ' ركّز على عناوين ووصف سيو بدون ادعاء ترتيب مزيف.'
                : ' Focus on SEO titles/descriptions. Never invent rankings.';
        }
        $instruction = $system . "\n\nMerchant request:\n" . $prompt;
        $text = '';
        $usedModel = '';
        $lastErr = 'AI text provider returned an error.';
        foreach (souq_gemini_text_model_candidates() as $model) {
            $url = 'https://generativelanguage.googleapis.com/v1beta/models/' . rawurlencode($model) . ':generateContent';
            $res = souq_gemini_curl_json_retry($url, [
                'contents' => [['parts' => [['text' => $instruction]]]],
                'generationConfig' => souq_gemini_text_generation_config($model, [
                    'temperature' => 0.5,
                    'maxOutputTokens' => 1024,
                ]),
            ], 12, souq_gemini_api_key());
            if ($res['raw'] === false || $res['status'] < 200 || $res['status'] >= 300) {
                $decoded = json_decode((string)$res['raw'], true);
                $lastErr = (string)($decoded['error']['message'] ?? ($res['err'] !== '' ? $res['err'] : $lastErr));
                continue;
            }
            $json = json_decode((string)$res['raw'], true);
            foreach (($json['candidates'][0]['content']['parts'] ?? []) as $part) {
                if (!empty($part['text'])) {
                    $text .= (string)$part['text'];
                }
            }
            $text = trim($text);
            if (mb_strlen($text) >= 2) {
                $usedModel = $model;
                break;
            }
            $lastErr = 'AI returned empty text.';
        }
        if ($text === '') {
            http_response_code(502);
            echo json_encode([
                'ok' => false,
                'code' => 'provider_error',
                'message' => mb_substr($lastErr, 0, 280),
            ], JSON_UNESCAPED_UNICODE);
            return true;
        }
        souq_ai_consume($pdo, $storeId, 'message');
        echo json_encode([
            'ok' => true,
            'module' => $module,
            'data' => [
                'content' => mb_substr($text, 0, 8000),
                'model' => $usedModel,
                'store_id' => $storeId,
            ],
            'quota' => souq_ai_quota_snapshot($pdo, $storeId),
            'message' => 'AI text generated.',
        ], JSON_UNESCAPED_UNICODE);
        return true;
    }

    if ($uri === '/ai-suite/status' && $method === 'GET') {
        if ($storeId === '') {
            http_response_code(422);
            echo json_encode(['message' => 'store_id is required.']);
            return true;
        }
        try {
        if (!function_exists('souq_openai_ensure_tables')) {
            require_once __DIR__ . '/openai_management.php';
        }
        souq_openai_ensure_tables($pdo);
        if (!function_exists('souq_price_ensure_tables')) {
            require_once __DIR__ . '/souq_price_catalog.php';
        }
        if (function_exists('souq_price_ensure_tables')) {
            souq_price_ensure_tables($pdo);
        }
        try {
            $pdo->exec("CREATE TABLE IF NOT EXISTS store_ai_trial_usages (
                id VARCHAR(64) PRIMARY KEY,
                store_id VARCHAR(64) NOT NULL UNIQUE,
                trial_items_limit INT UNSIGNED NOT NULL DEFAULT 5,
                trial_items_used INT UNSIGNED NOT NULL DEFAULT 0,
                status VARCHAR(32) NOT NULL DEFAULT 'active',
                created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
        } catch (Throwable $e) {
            // grant still attempts; later DDL remains
        }
        if (function_exists('souq_openai_ensure_legacy_merchant_ai_free')) {
            souq_openai_ensure_legacy_merchant_ai_free($pdo, $storeId);
        }
        $meta = souq_openai_store_plan($pdo, $storeId);
        $img = souq_openai_image_cfg($pdo, $storeId);
        $txt = souq_openai_text_cfg($pdo, $storeId);
        $auto = souq_openai_auto_cfg($pdo, $storeId);
        $gemini = souq_ai_quota_snapshot($pdo, $storeId);
        $mod = static function (string $module, array $cfg, bool $pro, array $extra = []) {
            $unlocked = souq_openai_usage_unlocked($cfg);
            return array_merge([
                'module' => $module,
                'pro_eligible' => $pro,
                'enabled' => !empty($cfg['enabled']) || $unlocked,
                'unlocked' => $unlocked,
                'payment_status' => (string) ($cfg['payment_status'] ?? 'unpaid'),
                'usage_unlocked_until' => $cfg['usage_unlocked_until'] ?? null,
                'payment_required_for_usage' => !empty($cfg['payment_required_for_usage']),
                'intelligence_level' => (string) ($cfg['intelligence_level'] ?? $cfg['default_quality'] ?? 'medium'),
            ], $extra);
        };
        $imgMod = $mod('images', $img, !empty($meta['pro_eligible']), [
            'enabled' => !empty($img['enabled']) || souq_openai_usage_unlocked($img),
            'quality' => (string) ($img['default_quality'] ?? 'medium'),
            'monthly_image_quota' => (int) ($img['monthly_image_quota'] ?? 50),
            'gemini_quota' => $gemini,
        ]);
        $txtMod = $mod('text', $txt, !empty($meta['pro_eligible']), [
            'daily_token_limit' => (int) ($txt['daily_token_limit'] ?? 0),
            'monthly_token_limit' => (int) ($txt['monthly_token_limit'] ?? 0),
        ]);
        $autoMod = $mod('automation', $auto, !empty($meta['pro_eligible']), [
            'daily_question_quota' => (int) ($auto['daily_question_quota'] ?? 0),
            'monthly_question_quota' => (int) ($auto['monthly_question_quota'] ?? 0),
        ]);
        // Phase 2 engine catalog (parity with Laravel SouqAiModules) — honest BLOCKED rows.
        $engineSeed = [
            ['id' => 'store_advisor', 'gate' => 'text', 'status' => 'available', 'name_en' => 'AI Store Advisor', 'name_ar' => 'مستشار المتجر بالذكاء الاصطناعي', 'description_en' => 'Advice for THIS store only. Never invent metrics.', 'description_ar' => 'نصائح لهذا المتجر فقط. لا تخترع أرقاماً.', 'provider' => 'openai'],
            ['id' => 'developer_diagnostics', 'gate' => 'text', 'status' => 'available', 'name_en' => 'AI Bug Fix & Code Diagnostics', 'name_ar' => 'تشخيص وإصلاح أخطاء المتجر', 'description_en' => 'Store bug analysis + fix steps. Merchants cannot edit platform source.', 'description_ar' => 'تحليل أخطاء المتجر وخطوات الإصلاح. التاجر لا يعدّل مصدر المنصة.', 'provider' => 'openai'],
            ['id' => 'voice_partner', 'gate' => 'none', 'status' => 'blocked', 'name_en' => 'AI Voice Calling', 'name_ar' => 'المكالمات الصوتية', 'description_en' => 'Coming Soon — live calling not connected.', 'description_ar' => 'قريباً — المكالمات الحية غير متصلة.', 'provider' => 'none'],
            ['id' => 'customer_support', 'gate' => 'text', 'status' => 'available', 'name_en' => 'AI Customer Support', 'name_ar' => 'دعم العملاء بالذكاء الاصطناعي', 'description_en' => 'Draft bilingual support replies. No fake order status.', 'description_ar' => 'مسودات ردود دعم ثنائية اللغة. بلا حالة طلب وهمية.', 'provider' => 'openai'],
            ['id' => 'seo_assistant', 'gate' => 'text', 'status' => 'available', 'name_en' => 'AI SEO Assistant', 'name_ar' => 'مساعد تحسين محركات البحث', 'description_en' => 'Titles, meta, alt text. No fake rankings.', 'description_ar' => 'عناوين ووصف وبديل صور. بلا ترتيب وهمي.', 'provider' => 'openai'],
            ['id' => 'marketing_assistant', 'gate' => 'text', 'status' => 'available', 'name_en' => 'AI Marketing Assistant', 'name_ar' => 'مساعد التسويق بالذكاء الاصطناعي', 'description_en' => 'Campaign copy and captions. No fake engagement.', 'description_ar' => 'نصوص حملات وتعليقات. بلا تفاعل وهمي.', 'provider' => 'openai'],
            ['id' => 'product_description', 'gate' => 'text', 'status' => 'available', 'name_en' => 'AI Product Description Generator', 'name_ar' => 'مولّد وصف المنتج', 'description_en' => 'Product titles and descriptions EN/AR.', 'description_ar' => 'عناوين ووصف المنتجات عربي/إنجليزي.', 'provider' => 'openai'],
            ['id' => 'translation', 'gate' => 'text', 'status' => 'available', 'name_en' => 'AI Translation', 'name_ar' => 'الترجمة بالذكاء الاصطناعي', 'description_en' => 'Translate merchant copy AR ↔ EN. Keep meaning.', 'description_ar' => 'ترجمة نصوص التاجر عربي ↔ إنجليزي مع الحفاظ على المعنى.', 'provider' => 'openai'],
            ['id' => 'image_generator', 'gate' => 'images', 'status' => 'available', 'name_en' => 'AI Image Generator', 'name_ar' => 'مولّد الصور بالذكاء الاصطناعي', 'description_en' => 'Uses Images tab (/ai-media + OpenAI images). Not a fake stub.', 'description_ar' => 'عبر تبويب الصور (/ai-media وصور OpenAI). ليس وهمياً.', 'provider' => 'openai_gemini'],
            ['id' => 'video_generator', 'gate' => 'none', 'status' => 'blocked', 'name_en' => 'AI Video Generator', 'name_ar' => 'مولّد الفيديو بالذكاء الاصطناعي', 'description_en' => 'Adapter not wired. Catalog price-first only until provider is connected.', 'description_ar' => 'المحوّل غير مربوط. السعر أولاً في الكتالوج حتى يتصل المزوّد.', 'provider' => 'none'],
            ['id' => 'analytics_assistant', 'gate' => 'automation', 'status' => 'available', 'name_en' => 'AI Analytics Assistant', 'name_ar' => 'مساعد التحليلات بالذكاء الاصطناعي', 'description_en' => 'Store-scoped analytics Q&A. Never invent KPIs.', 'description_ar' => 'أسئلة تحليلات لهذا المتجر فقط. بلا مؤشرات وهمية.', 'provider' => 'openai'],
        ];
        $engineModules = [];
        foreach ($engineSeed as $row) {
            $gateKey = (string) ($row['gate'] ?? 'none');
            $gateRow = $gateKey === 'images' ? $imgMod : ($gateKey === 'automation' ? $autoMod : ($gateKey === 'text' ? $txtMod : null));
            $engineModules[] = [
                'id' => $row['id'],
                'name_en' => $row['name_en'],
                'name_ar' => $row['name_ar'],
                'description_en' => $row['description_en'],
                'description_ar' => $row['description_ar'],
                'status' => $row['status'],
                'gate' => $gateKey,
                'provider' => $row['provider'],
                'unlocked' => $gateRow ? !empty($gateRow['unlocked']) : false,
                'pro_eligible' => $gateRow ? !empty($gateRow['pro_eligible']) : !empty($meta['pro_eligible']),
                'payment_status' => $gateRow['payment_status'] ?? 'n/a',
            ];
        }
        // Ensure trial + payments tables (Hostinger PHP path)
        try {
            $pdo->exec("CREATE TABLE IF NOT EXISTS store_ai_trial_usages (
                id VARCHAR(64) PRIMARY KEY,
                store_id VARCHAR(64) NOT NULL UNIQUE,
                trial_items_limit INT UNSIGNED NOT NULL DEFAULT 5,
                trial_items_used INT UNSIGNED NOT NULL DEFAULT 0,
                status VARCHAR(32) NOT NULL DEFAULT 'active',
                created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
            $pdo->exec("CREATE TABLE IF NOT EXISTS store_ai_payments (
                id VARCHAR(64) PRIMARY KEY,
                store_id VARCHAR(64) NOT NULL,
                package_id VARCHAR(64) NOT NULL,
                package_name VARCHAR(128) NOT NULL,
                amount_sar DECIMAL(10,2) NOT NULL DEFAULT 0,
                payment_method VARCHAR(64) NOT NULL DEFAULT 'bank_transfer',
                transaction_ref VARCHAR(128) NOT NULL,
                sender_name VARCHAR(128) NULL,
                proof_path VARCHAR(512) NULL,
                proof_url TEXT NULL,
                proof_type VARCHAR(32) NOT NULL DEFAULT 'image',
                status VARCHAR(32) NOT NULL DEFAULT 'pending',
                limits_granted JSON NULL,
                notes TEXT NULL,
                reviewed_at TIMESTAMP NULL,
                reviewed_by VARCHAR(128) NULL,
                created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                INDEX idx_store_ai_pay_store (store_id),
                INDEX idx_store_ai_pay_status (store_id, status)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
        } catch (Throwable $e) {
            // ignore DDL race
        }

        $trialLimit = 5;
        $trialUsed = 0;
        $trialStatus = 'active';
        try {
            $stTrial = $pdo->prepare('SELECT * FROM store_ai_trial_usages WHERE store_id = ? LIMIT 1');
            $stTrial->execute([$storeId]);
            $trialRow = $stTrial->fetch(PDO::FETCH_ASSOC);
            if (!$trialRow) {
                if (function_exists('souq_openai_ensure_legacy_merchant_ai_free')) {
                    souq_openai_ensure_legacy_merchant_ai_free($pdo, $storeId);
                }
                $stTrial->execute([$storeId]);
                $trialRow = $stTrial->fetch(PDO::FETCH_ASSOC);
            }
            if (!$trialRow) {
                $trialLimit = 0;
                $trialUsed = 0;
                $trialStatus = 'exhausted';
            } else {
                $trialLimit = max(1, (int) ($trialRow['trial_items_limit'] ?? 5));
                $trialUsed = max(0, (int) ($trialRow['trial_items_used'] ?? 0));
                $trialStatus = (string) ($trialRow['status'] ?? 'active');
            }
        } catch (Throwable $e) {
            $trialLimit = 0;
            $trialUsed = 0;
            $trialStatus = 'exhausted';
        }

        $anyUnlocked = !empty($imgMod['unlocked']) || !empty($txtMod['unlocked']) || !empty($autoMod['unlocked']);
        $payStatuses = [
            strtolower((string) ($imgMod['payment_status'] ?? '')),
            strtolower((string) ($txtMod['payment_status'] ?? '')),
            strtolower((string) ($autoMod['payment_status'] ?? '')),
        ];
        $hasPaidUnlock = $anyUnlocked && (
            in_array($trialStatus, ['paid', 'basic_granted'], true)
            || in_array('approved', $payStatuses, true)
            || in_array('comped', $payStatuses, true)
            || in_array('paid', $payStatuses, true)
        );
        $trialRemaining = max(0, $trialLimit - $trialUsed);
        $isPaid = $hasPaidUnlock || ($anyUnlocked && $trialRemaining <= 0 && $trialStatus !== 'active');
        $isTrialActive = !$isPaid && $trialRemaining > 0 && !in_array($trialStatus, ['exhausted', 'basic_granted', 'paid'], true);

        $paymentsList = [];
        try {
            $stPay = $pdo->prepare('SELECT * FROM store_ai_payments WHERE store_id = ? ORDER BY created_at DESC LIMIT 50');
            $stPay->execute([$storeId]);
            $paymentsList = $stPay->fetchAll(PDO::FETCH_ASSOC) ?: [];
        } catch (Throwable $e) {
            $paymentsList = [];
        }

        echo json_encode(['data' => [
            'store_id' => $storeId,
            'pro_eligible' => !empty($meta['pro_eligible']),
            'plan_code' => (string) ($meta['plan'] ?? 'free'),
            'openai_key_configured' => souq_openai_key_status()['configured'] ?? false,
            'gemini_ready' => !empty($gemini['image_provider_ready']),
            'trial' => [
                'limit' => $trialLimit,
                'used' => $trialUsed,
                'remaining' => $trialRemaining,
                'status' => $isPaid ? 'paid' : ($isTrialActive ? 'active' : 'exhausted'),
                'is_active' => $isTrialActive,
                'is_paid' => $isPaid,
            ],
            'modules' => [
                'images' => $imgMod,
                'text' => $txtMod,
                'automation' => $autoMod,
            ],
            'engine_modules' => $engineModules,
            'payments' => $paymentsList,
            'bank_transfer_details' => (static function () {
                $env = function_exists('souq_load_root_env') ? souq_load_root_env() : [];
                $iban = trim((string)($env['SOUQ_AI_BANK_IBAN'] ?? getenv('SOUQ_AI_BANK_IBAN') ?: ''));
                $beneficiaryAr = trim((string)($env['SOUQ_AI_BANK_BENEFICIARY_AR'] ?? ''));
                $beneficiaryEn = trim((string)($env['SOUQ_AI_BANK_BENEFICIARY_EN'] ?? ''));
                $stc = trim((string)($env['SOUQ_AI_STC_PAY_PHONE'] ?? ''));
                // Never decorate with placeholder IBAN — empty = Not Connected in UI.
                if ($iban === '' || str_contains($iban, '0123456')) {
                    return [
                        'bank_name_ar' => '',
                        'bank_name_en' => '',
                        'beneficiary_name_ar' => '',
                        'beneficiary_name_en' => '',
                        'iban' => '',
                        'account_number' => '',
                        'stc_pay_phone' => $stc,
                        'vat_number' => trim((string)($env['SOUQ_AI_VAT_NUMBER'] ?? '')),
                        'configured' => false,
                    ];
                }
                return [
                    'bank_name_ar' => trim((string)($env['SOUQ_AI_BANK_NAME_AR'] ?? 'مصرف الراجحي')),
                    'bank_name_en' => trim((string)($env['SOUQ_AI_BANK_NAME_EN'] ?? 'Al Rajhi Bank')),
                    'beneficiary_name_ar' => $beneficiaryAr !== '' ? $beneficiaryAr : 'منصة سوق',
                    'beneficiary_name_en' => $beneficiaryEn !== '' ? $beneficiaryEn : 'Souq Platform',
                    'iban' => $iban,
                    'account_number' => trim((string)($env['SOUQ_AI_BANK_ACCOUNT'] ?? '')),
                    'stc_pay_phone' => $stc,
                    'vat_number' => trim((string)($env['SOUQ_AI_VAT_NUMBER'] ?? '')),
                    'configured' => true,
                ];
            })(),
            'online_payment' => (static function () {
                $env = function_exists('souq_load_root_env') ? souq_load_root_env() : [];
                $secret = trim((string)($env['MOYASAR_SECRET_KEY'] ?? getenv('MOYASAR_SECRET_KEY') ?: ''));
                $ready = $secret !== '' && !str_contains(strtolower($secret), 'your_') && !str_contains($secret, 'xxx');
                return [
                    'ready' => $ready,
                    'gateway' => 'moyasar',
                    'methods' => $ready ? ['mada', 'visa', 'mastercard'] : [],
                    'status' => $ready ? 'connected' : 'not_connected',
                ];
            })(),
            'payment_packages' => (function () use ($pdo, $storeId) {
                $fallbackPkgs = [
                        [
                            'id' => 'ai_basic', 'level' => 'low',
                            'label_en' => 'AI Basic', 'label_ar' => 'الذكاء الأساسي',
                            'list_price_sar' => 70, 'price_sar' => 50, 'effective_price_sar' => 50, 'offer_active' => true,
                            'includes_en' => 'Offer 70→50 · 230 images · 3000 chat+bug fix · Video/Voice Coming Soon',
                            'includes_ar' => 'عرض ٧٠←٥٠ · ٢٣٠ صورة · ٣٠٠٠ دردشة+إصلاح · فيديو/صوت قريباً',
                            'image_quota' => 230, 'chat_messages' => 3000, 'text_tokens' => 2500000,
                            'auto_questions' => 100, 'calling_minutes' => 0, 'video_quota' => 0,
                            'feat_chat' => true, 'feat_images' => true, 'feat_video' => false, 'feat_voice' => false,
                            'feat_video_coming_soon' => true, 'feat_voice_coming_soon' => true,
                            'feat_fix_assistant' => true, 'feat_customer_support' => false, 'feat_automation' => false,
                        ],
                        [
                            'id' => 'ai_pro', 'level' => 'medium',
                            'label_en' => 'AI Pro', 'label_ar' => 'الذكاء الاحترافي',
                            'list_price_sar' => 150, 'price_sar' => 120, 'effective_price_sar' => 120, 'offer_active' => true,
                            'includes_en' => 'Offer 150→120 · 550 images · 7200 chat+bug fix · Support · Automation · Soon',
                            'includes_ar' => 'عرض ١٥٠←١٢٠ · ٥٥٠ صورة · ٧٢٠٠ دردشة+إصلاح · دعم · أتمتة · قريباً',
                            'image_quota' => 550, 'chat_messages' => 7200, 'text_tokens' => 6000000,
                            'auto_questions' => 300, 'calling_minutes' => 0, 'video_quota' => 0,
                            'feat_chat' => true, 'feat_customer_support' => true, 'feat_images' => true,
                            'feat_fix_assistant' => true, 'feat_automation' => true, 'feat_video' => false, 'feat_voice' => false,
                            'feat_video_coming_soon' => true, 'feat_voice_coming_soon' => true,
                        ],
                        [
                            'id' => 'ai_ultra', 'level' => 'high',
                            'label_en' => 'AI Ultra', 'label_ar' => 'الذكاء الفائق',
                            'list_price_sar' => 250, 'price_sar' => 200, 'effective_price_sar' => 200, 'offer_active' => true,
                            'includes_en' => 'Offer 250→200 · 920 images · 12000 chat+bug fix · Full tools · Coming Soon',
                            'includes_ar' => 'عرض ٢٥٠←٢٠٠ · ٩٢٠ صورة · ١٢٠٠٠ دردشة+إصلاح · كل الأدوات · قريباً',
                            'image_quota' => 920, 'chat_messages' => 12000, 'text_tokens' => 10000000,
                            'auto_questions' => 600, 'calling_minutes' => 0, 'video_quota' => 0,
                            'feat_chat' => true, 'feat_customer_support' => true, 'feat_images' => true,
                            'feat_video' => false, 'feat_voice' => false, 'feat_video_coming_soon' => true, 'feat_voice_coming_soon' => true,
                            'feat_fix_assistant' => true, 'feat_automation' => true,
                        ],
                    ];
                try {
                    if (!function_exists('souq_gemini_list_api_packages')) {
                        require_once __DIR__ . '/gemini_management.php';
                    }
                    $pkgs = function_exists('souq_gemini_list_api_packages')
                        ? souq_gemini_list_api_packages($pdo)
                        : $fallbackPkgs;
                    if (!is_array($pkgs) || $pkgs === []) {
                        $pkgs = $fallbackPkgs;
                    }
                    try {
                        if (function_exists('souq_gemini_ensure_tables')) {
                            souq_gemini_ensure_tables($pdo);
                        }
                        $gst = $pdo->prepare('SELECT packages_enabled, payment_enabled FROM ai_api_store_gates WHERE store_id = ? LIMIT 1');
                        $gst->execute([$storeId]);
                        $g = $gst->fetch(PDO::FETCH_ASSOC);
                        if ($g && (empty($g['packages_enabled']) || empty($g['payment_enabled']))) {
                            return [];
                        }
                    } catch (Throwable $e) {
                    }
                    return array_values(array_filter($pkgs, static function ($p) {
                        return !empty($p['is_enabled'] ?? true)
                            && !empty($p['sales_enabled'] ?? true)
                            && !empty($p['payment_enabled'] ?? true);
                    }));
                } catch (Throwable $e) {
                    return $fallbackPkgs;
                }
            })(),
            'addons' => (static function () use ($pdo) {
                $GLOBALS['souq_price_pdo'] = $pdo;
                if (!function_exists('souq_mp_addons_catalog')) {
                    require_once __DIR__ . '/souq_marketplace.php';
                }
                if (!function_exists('souq_addon_catalog_with_prices')) {
                    require_once __DIR__ . '/souq_price_catalog.php';
                }
                $rows = function_exists('souq_mp_addons_catalog') ? souq_mp_addons_catalog() : [];
                $out = [];
                foreach ($rows as $row) {
                    $id = (string) ($row['id'] ?? '');
                    if ($id === '' || (!str_starts_with($id, 'addon-ai') && ($row['category'] ?? '') !== 'credits')) {
                        continue;
                    }
                    $row['currency'] = 'SAR';
                    $row['unlocked'] = false;
                    $row['master_must_approve'] = true;
                    $out[] = $row;
                }
                return $out;
            })(),
            'openai_models' => (static function () use ($pdo) {
                if (!function_exists('souq_ai_sell_list')) {
                    require_once __DIR__ . '/ai_model_sell.php';
                }
                $models = function_exists('souq_ai_sell_list') ? souq_ai_sell_list($pdo) : [];
                return array_values(array_filter($models, static fn ($m) => str_contains(strtolower((string) ($m['provider'] ?? '')), 'openai')));
            })(),
            'levels' => ['low' => ['label' => 'Low'], 'medium' => ['label' => 'Medium'], 'high' => ['label' => 'High']],
            'store_ai_gate' => (function () use ($pdo, $storeId) {
                try {
                    if (function_exists('souq_gemini_ensure_tables')) {
                        souq_gemini_ensure_tables($pdo);
                    }
                    $st = $pdo->prepare('SELECT packages_enabled, payment_enabled, ai_usage_enabled, disabled_reason FROM ai_api_store_gates WHERE store_id = ? LIMIT 1');
                    $st->execute([$storeId]);
                    $g = $st->fetch(PDO::FETCH_ASSOC);
                    if ($g) {
                        return [
                            'packages_enabled' => !empty($g['packages_enabled']),
                            'payment_enabled' => !empty($g['payment_enabled']),
                            'ai_usage_enabled' => !empty($g['ai_usage_enabled']),
                            'disabled_reason' => $g['disabled_reason'] ?? null,
                        ];
                    }
                } catch (Throwable $e) {
                }
                return [
                    'packages_enabled' => true,
                    'payment_enabled' => true,
                    'ai_usage_enabled' => true,
                    'disabled_reason' => null,
                ];
            })(),
            'active_package' => (function () use ($pdo, $storeId) {
                try {
                    $st = $pdo->prepare("SELECT package_id FROM store_ai_payments WHERE store_id = ? AND status = 'approved' AND package_id NOT LIKE 'model:%' ORDER BY COALESCE(reviewed_at, created_at) DESC LIMIT 1");
                    $st->execute([$storeId]);
                    $row = $st->fetch(PDO::FETCH_ASSOC);
                    if (!$row) {
                        return null;
                    }
                    $pkgs = function_exists('souq_gemini_list_api_packages') ? souq_gemini_list_api_packages($pdo) : [];
                    foreach ($pkgs as $p) {
                        if (($p['id'] ?? '') === ($row['package_id'] ?? '')) {
                            return $p;
                        }
                    }
                } catch (Throwable $e) {
                }
                return null;
            })(),
            'master_owned' => true,
            'gateway_build' => 'ai-pay-iso-live-20261128',
            'basic_grant' => ['one_time' => true, 'for' => 'new_and_old_merchants', 'package_id' => 'ai_basic', 'includes' => ['images', 'chat']],
            'merchant_tiers' => [
                'basic_grant' => ['one_time' => true, 'package_id' => 'ai_basic'],
                'basic' => ['package_id' => 'ai_basic'],
                'upgrade' => ['package_ids' => ['ai_pro', 'ai_ultra']],
            ],
            'note_en' => 'Every merchant gets AI Basic once (images + chat). Calling and video are separate addons. ChatGPT is billed separately at provider cost plus Master margin. Renew or upgrade with a real slip.',
            'note_ar' => 'كل تاجر يحصل على الباقة الأساسية مرة واحدة (صور ودردشة). المكالمات والفيديو إضافات منفصلة. شات جي بي تي يُحسب بتكلفة المزود مع هامش الماستر. التجديد أو الترقية بإيصال حقيقي.',
        ]], JSON_UNESCAPED_UNICODE);
        return true;
        } catch (Throwable $e) {
            http_response_code(500);
            echo json_encode([
                'ok' => false,
                'code' => 'ai_suite_status_failed',
                'message' => 'AI suite status failed. Retry or contact Master.',
                'message_ar' => 'تعذر تحميل حالة أدوات الذكاء. أعد المحاولة أو تواصل مع الماستر.',
                'error' => substr($e->getMessage(), 0, 240),
                'error_file' => basename((string) $e->getFile()),
                'error_line' => $e->getLine(),
            ], JSON_UNESCAPED_UNICODE);
            return true;
        }
    }


    if ($uri === '/ai-suite/payment/online' && $method === 'POST') {
        $body = is_array($input) && $input !== [] ? $input : ($GLOBALS['souq_json_body'] ?? []);
        if (!is_array($body) || $body === []) {
            $raw = file_get_contents('php://input');
            $decoded = json_decode((string) $raw, true);
            $body = is_array($decoded) ? $decoded : [];
        }
        $bodyStore = trim((string) ($body['store_id'] ?? $body['storeId'] ?? ''));
        if ($bodyStore !== '') {
            $storeId = $bodyStore;
        }
        if ($storeId === '') {
            http_response_code(422);
            echo json_encode(['ok' => false, 'message' => 'store_id is required.']);
            return true;
        }
        $env = souq_load_root_env();
        $secret = trim((string)($env['MOYASAR_SECRET_KEY'] ?? getenv('MOYASAR_SECRET_KEY') ?: ''));
        if ($secret === '' || str_contains(strtolower($secret), 'your_') || str_contains($secret, 'xxx')) {
            http_response_code(503);
            echo json_encode([
                'ok' => false,
                'code' => 'not_connected',
                'message' => 'Online card gateway is Not Connected. Set MOYASAR_SECRET_KEY on the API server, or pay by bank transfer slip.',
                'message_ar' => 'بوابة البطاقة غير متصلة. عيّن مفتاح ميسر على الخادم، أو ادفع بتحويل بنكي مع إيصال.',
            ], JSON_UNESCAPED_UNICODE);
            return true;
        }
        $packageId = trim((string)($body['package_id'] ?? ''));
        // Official ladder: Basic 70→50 · Pro 150→120 · Ultra 250→200 (+ legacy id aliases)
        $legacyPkg = [
            'ai_low' => 'ai_basic', 'ai_starter' => 'ai_basic', 'basic' => 'ai_basic',
            'ai_medium' => 'ai_pro', 'ai_growth_pro' => 'ai_pro', 'pro' => 'ai_pro',
            'ai_high' => 'ai_ultra', 'ai_enterprise' => 'ai_ultra', 'ultra' => 'ai_ultra',
        ];
        if (isset($legacyPkg[$packageId])) {
            $packageId = $legacyPkg[$packageId];
        }
        $pkgMap = [
            'ai_basic' => ['label_en' => 'AI Basic', 'label_ar' => 'الذكاء الأساسي', 'price_sar' => 50, 'image_quota' => 230, 'text_tokens' => 2500000, 'auto_questions' => 100, 'calling_minutes' => 0],
            'ai_pro' => ['label_en' => 'AI Pro', 'label_ar' => 'الذكاء الاحترافي', 'price_sar' => 120, 'image_quota' => 550, 'text_tokens' => 6000000, 'auto_questions' => 300, 'calling_minutes' => 0],
            'ai_ultra' => ['label_en' => 'AI Ultra', 'label_ar' => 'الذكاء الفائق', 'price_sar' => 200, 'image_quota' => 920, 'text_tokens' => 10000000, 'auto_questions' => 600, 'calling_minutes' => 0],
        ];
        if (str_starts_with($packageId, 'model:')) {
            if (!function_exists('souq_ai_sell_package_from_id')) {
                require_once __DIR__ . '/ai_model_sell.php';
            }
            $modelPkg = function_exists('souq_ai_sell_package_from_id')
                ? souq_ai_sell_package_from_id($pdo, $packageId)
                : null;
            if (!$modelPkg) {
                http_response_code(422);
                echo json_encode(['ok' => false, 'code' => 'model_price_pending', 'message' => 'Master has not set a SAR price for this model yet.']);
                return true;
            }
            $pkgMap[$packageId] = $modelPkg;
        }
        if ($packageId === '' || !isset($pkgMap[$packageId])) {
            http_response_code(422);
            echo json_encode(['ok' => false, 'message' => 'Invalid package_id.']);
            return true;
        }
        $pkg = $pkgMap[$packageId];
        if (!function_exists('souq_gemini_list_api_packages')) {
            require_once __DIR__ . '/gemini_management.php';
        }
        if (function_exists('souq_gemini_list_api_packages')) {
            foreach (souq_gemini_list_api_packages($pdo) as $livePkg) {
                if (($livePkg['id'] ?? '') === $packageId) {
                    $pkg['label_en'] = (string) ($livePkg['label_en'] ?? $pkg['label_en']);
                    $pkg['label_ar'] = (string) ($livePkg['label_ar'] ?? $pkg['label_ar']);
                    $pkg['price_sar'] = (float) ($livePkg['effective_price_sar'] ?? $livePkg['price_sar'] ?? $pkg['price_sar']);
                    $pkg['image_quota'] = (int) ($livePkg['image_quota'] ?? $pkg['image_quota']);
                    $pkg['text_tokens'] = (int) ($livePkg['text_tokens'] ?? $pkg['text_tokens']);
                    $pkg['auto_questions'] = (int) ($livePkg['auto_questions'] ?? $pkg['auto_questions']);
                    $pkg['calling_minutes'] = (int) ($livePkg['calling_minutes'] ?? $pkg['calling_minutes']);
                    break;
                }
            }
        }
        $amountHalalas = (int) round(((float)$pkg['price_sar']) * 100);
        $cardNumber = preg_replace('/\s+/', '', (string)($body['card_number'] ?? ''));
        $name = trim((string)($body['cardholder_name'] ?? ''));
        $month = str_pad(preg_replace('/\D/', '', (string)($body['expiry_month'] ?? '')), 2, '0', STR_PAD_LEFT);
        $year = preg_replace('/\D/', '', (string)($body['expiry_year'] ?? ''));
        if (strlen($year) === 2) {
            $year = '20' . $year;
        }
        $cvc = preg_replace('/\D/', '', (string)($body['cvc'] ?? ''));
        if ($name === '' || strlen($cardNumber) < 12 || strlen($month) !== 2 || strlen($year) !== 4 || strlen($cvc) < 3) {
            http_response_code(422);
            echo json_encode(['ok' => false, 'message' => 'Valid card details are required.', 'message_ar' => 'بيانات البطاقة الكاملة مطلوبة.']);
            return true;
        }
        $payload = http_build_query([
            'amount' => $amountHalalas,
            'currency' => 'SAR',
            'description' => 'Souq AI ' . $pkg['label_en'] . ' · ' . $storeId,
            'metadata[store_id]' => $storeId,
            'metadata[package_id]' => $packageId,
            'source[type]' => 'creditcard',
            'source[name]' => $name,
            'source[number]' => $cardNumber,
            'source[month]' => $month,
            'source[year]' => $year,
            'source[cvc]' => $cvc,
        ]);
        $ch = curl_init('https://api.moyasar.com/v1/payments');
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => $payload,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 45,
            CURLOPT_USERPWD => $secret . ':',
            CURLOPT_HTTPHEADER => ['Content-Type: application/x-www-form-urlencoded'],
        ]);
        if (defined('CURL_IPRESOLVE_V4')) {
            curl_setopt($ch, CURLOPT_IPRESOLVE, CURL_IPRESOLVE_V4);
        }
        $raw = curl_exec($ch);
        $http = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $cerr = curl_error($ch);
        curl_close($ch);
        $decoded = json_decode((string)$raw, true);
        $status = strtolower((string)($decoded['status'] ?? ''));
        $paid = $http >= 200 && $http < 300 && in_array($status, ['paid', 'captured'], true);
        if (!$paid) {
            $errMsg = (string)($decoded['message'] ?? $decoded['source']['message'] ?? ($cerr !== '' ? $cerr : 'Card payment failed.'));
            http_response_code(402);
            echo json_encode([
                'ok' => false,
                'code' => 'payment_failed',
                'message' => mb_substr($errMsg, 0, 280),
                'message_ar' => 'فشل الدفع بالبطاقة. تحقق من البيانات أو استخدم التحويل البنكي.',
                'gateway_http' => $http,
            ], JSON_UNESCAPED_UNICODE);
            return true;
        }
        $gatewayRef = (string)($decoded['id'] ?? ('moyasar_' . bin2hex(random_bytes(6))));
        $last4 = substr($cardNumber, -4);
        $brand = strtolower((string)($decoded['source']['company'] ?? 'card'));
        // Persist approved payment + unlock quotas for THIS store only
        try {
            $pdo->exec("CREATE TABLE IF NOT EXISTS store_ai_payments (
                id VARCHAR(64) PRIMARY KEY,
                store_id VARCHAR(64) NOT NULL,
                package_id VARCHAR(64) NOT NULL,
                package_name VARCHAR(128) NOT NULL,
                amount_sar DECIMAL(10,2) NOT NULL DEFAULT 0,
                payment_method VARCHAR(64) NOT NULL DEFAULT 'bank_transfer',
                transaction_ref VARCHAR(128) NOT NULL,
                sender_name VARCHAR(128) NULL,
                proof_path VARCHAR(512) NULL,
                proof_url TEXT NULL,
                proof_type VARCHAR(32) NOT NULL DEFAULT 'image',
                status VARCHAR(32) NOT NULL DEFAULT 'pending',
                limits_granted JSON NULL,
                notes TEXT NULL,
                reviewed_at TIMESTAMP NULL,
                reviewed_by VARCHAR(128) NULL,
                created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                INDEX idx_store_ai_pay_store (store_id)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
        } catch (Throwable) { /* ignore */ }
        $payId = 'aipay-' . strtolower(bin2hex(random_bytes(6)));
        $limits = json_encode([
            'image_quota' => $pkg['image_quota'],
            'text_tokens' => $pkg['text_tokens'],
            'auto_questions' => $pkg['auto_questions'],
            'calling_minutes' => $pkg['calling_minutes'],
        ], JSON_UNESCAPED_UNICODE);
        try {
            $ins = $pdo->prepare('INSERT INTO store_ai_payments
                (id, store_id, package_id, package_name, amount_sar, payment_method, transaction_ref, sender_name, proof_type, status, limits_granted, notes, reviewed_at, reviewed_by)
                VALUES (?,?,?,?,?,?,?,?,?,?,?,?,NOW(),?)');
            $ins->execute([
                $payId,
                $storeId,
                $packageId,
                $pkg['label_en'] . ' / ' . $pkg['label_ar'],
                (float)$pkg['price_sar'],
                'online_' . $brand,
                $gatewayRef,
                $name,
                'online_card',
                'approved',
                $limits,
                'Moyasar live paid · ' . $brand . ' ····' . $last4,
                'moyasar_gateway',
            ]);
        } catch (Throwable $e) {
            http_response_code(500);
            echo json_encode(['ok' => false, 'message' => 'Payment captured but save failed. Contact Master with ref ' . $gatewayRef]);
            return true;
        }
        if (!function_exists('souq_openai_ensure_tables')) {
            require_once __DIR__ . '/openai_management.php';
        }
        souq_openai_ensure_tables($pdo);
        $until = date('Y-m-d H:i:s', strtotime('+30 days'));
        try {
            if (function_exists('souq_openai_image_cfg')) {
                souq_openai_image_cfg($pdo, $storeId);
                souq_openai_text_cfg($pdo, $storeId);
                souq_openai_auto_cfg($pdo, $storeId);
            }
            $pdo->prepare('UPDATE store_openai_image_configs SET monthly_image_quota=?, enabled=1, usage_unlocked=1, payment_status=?, usage_unlocked_until=?, config_status=?, updated_at=NOW() WHERE store_id=?')
                ->execute([(int)$pkg['image_quota'], 'paid', $until, 'active', $storeId]);
            $pdo->prepare('UPDATE store_openai_configs SET daily_token_limit=?, monthly_token_limit=?, enabled=1, usage_unlocked=1, payment_status=?, usage_unlocked_until=?, config_status=?, updated_at=NOW() WHERE store_id=?')
                ->execute([max(5000, (int)ceil($pkg['text_tokens'] / 30)), (int)$pkg['text_tokens'], 'paid', $until, 'active', $storeId]);
            $pdo->prepare('UPDATE store_openai_automation_configs SET daily_question_quota=?, monthly_question_quota=?, enabled=1, usage_unlocked=1, payment_status=?, usage_unlocked_until=?, config_status=?, updated_at=NOW() WHERE store_id=?')
                ->execute([max(5, (int)ceil($pkg['auto_questions'] / 30)), (int)$pkg['auto_questions'], 'paid', $until, 'active', $storeId]);
            try {
                $pdo->prepare('UPDATE ai_merchant_limits SET remaining_credits = remaining_credits + ?, monthly_image_limit = GREATEST(monthly_image_limit, ?), is_ai_enabled=1, is_paused=0 WHERE store_id=?')
                    ->execute([(int)$pkg['image_quota'], (int)$pkg['image_quota'], $storeId]);
            } catch (Throwable) { /* table optional */ }
            try {
                $pdo->prepare("UPDATE store_ai_trial_usages SET status='paid', updated_at=NOW() WHERE store_id=?")->execute([$storeId]);
            } catch (Throwable) { /* ignore */ }
        } catch (Throwable $e) {
            /* payment saved — Master can re-grant */
        }
        echo json_encode([
            'ok' => true,
            'status' => 'paid',
            'transaction_id' => $gatewayRef,
            'amount_sar' => (float)$pkg['price_sar'],
            'card_brand' => $brand,
            'last4' => $last4,
            'message' => 'Online payment completed. AI quotas unlocked for this store.',
            'message_ar' => 'تم الدفع الإلكتروني. فُتحت حصص الذكاء لهذا المتجر فقط.',
        ], JSON_UNESCAPED_UNICODE);
        return true;
    }

    if ($uri === '/ai-suite/payment/submit' && $method === 'POST') {
        if (function_exists('souq_require_store_bearer') && !souq_require_store_bearer()) {
            return true;
        }
        if (!function_exists('souq_require_store_bearer')) {
            $auth = trim((string) ($_SERVER['HTTP_AUTHORIZATION'] ?? ''));
            if (!preg_match('/^Bearer\s+\S+/i', $auth)) {
                http_response_code(401);
                echo json_encode(['ok' => false, 'message' => 'Store session required.']);
                return true;
            }
        }
        $body = is_array($input) && $input !== [] ? $input : ($GLOBALS['souq_json_body'] ?? []);
        if (!is_array($body) || $body === []) {
            $raw = file_get_contents('php://input');
            $decoded = json_decode((string) $raw, true);
            $body = is_array($decoded) ? $decoded : [];
        }
        $bodyStore = trim((string) ($body['store_id'] ?? $body['storeId'] ?? ''));
        if ($bodyStore !== '') {
            $storeId = $bodyStore;
        }
        if ($storeId === '') {
            http_response_code(422);
            echo json_encode(['message' => 'store_id is required.', 'ok' => false]);
            return true;
        }
        $packageId = trim((string) ($body['package_id'] ?? ''));
        $txRef = trim((string) ($body['transaction_ref'] ?? ''));
        $amount = (float) ($body['amount_sar'] ?? 0);
        $sender = trim((string) ($body['sender_name'] ?? ''));
        $methodPay = trim((string) ($body['payment_method'] ?? 'bank_transfer'));
        $proofB64 = (string) ($body['proof_base64'] ?? '');
        $proofName = trim((string) ($body['proof_filename'] ?? 'slip.jpg'));
        if ($packageId === '' || strlen($txRef) < 3 || $amount < 1) {
            http_response_code(422);
            echo json_encode([
                'ok' => false,
                'message' => 'package_id, transaction_ref, and amount_sar are required.',
                'message_ar' => 'الباقة ورقم العملية والمبلغ مطلوبة.',
            ], JSON_UNESCAPED_UNICODE);
            return true;
        }
        if (str_starts_with($packageId, 'model:')) {
            if (!function_exists('souq_ai_sell_package_from_id')) {
                require_once __DIR__ . '/ai_model_sell.php';
            }
            $modelPkg = function_exists('souq_ai_sell_package_from_id')
                ? souq_ai_sell_package_from_id($pdo, $packageId)
                : null;
            if (!$modelPkg) {
                http_response_code(422);
                echo json_encode([
                    'ok' => false,
                    'code' => 'model_price_pending',
                    'message' => 'Master has not set a SAR price for this model yet.',
                    'message_ar' => 'الماستر لم يحدد سعر هذا النموذج بالريال بعد.',
                ], JSON_UNESCAPED_UNICODE);
                return true;
            }
            if (abs($amount - (float) $modelPkg['price_sar']) > 0.05) {
                http_response_code(422);
                echo json_encode([
                    'ok' => false,
                    'message' => 'Amount must match the Master model price.',
                    'message_ar' => 'المبلغ يجب أن يطابق سعر النموذج الذي حدده الماستر.',
                ], JSON_UNESCAPED_UNICODE);
                return true;
            }
        }

        try {
            $pdo->exec("CREATE TABLE IF NOT EXISTS store_ai_payments (
                id VARCHAR(64) PRIMARY KEY,
                store_id VARCHAR(64) NOT NULL,
                package_id VARCHAR(64) NOT NULL,
                package_name VARCHAR(128) NOT NULL,
                amount_sar DECIMAL(10,2) NOT NULL DEFAULT 0,
                payment_method VARCHAR(64) NOT NULL DEFAULT 'bank_transfer',
                transaction_ref VARCHAR(128) NOT NULL,
                sender_name VARCHAR(128) NULL,
                proof_path VARCHAR(512) NULL,
                proof_url TEXT NULL,
                proof_type VARCHAR(32) NOT NULL DEFAULT 'image',
                status VARCHAR(32) NOT NULL DEFAULT 'pending',
                limits_granted JSON NULL,
                notes TEXT NULL,
                reviewed_at TIMESTAMP NULL,
                reviewed_by VARCHAR(128) NULL,
                created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                INDEX idx_store_ai_pay_store (store_id),
                INDEX idx_store_ai_pay_status (store_id, status)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
        } catch (Throwable $e) {
            // ignore
        }

        $legacyPkg = [
            'ai_low' => 'ai_basic', 'ai_starter' => 'ai_basic', 'basic' => 'ai_basic',
            'ai_medium' => 'ai_pro', 'ai_growth_pro' => 'ai_pro', 'pro' => 'ai_pro',
            'ai_high' => 'ai_ultra', 'ai_enterprise' => 'ai_ultra', 'ultra' => 'ai_ultra',
        ];
        if (isset($legacyPkg[$packageId])) {
            $packageId = $legacyPkg[$packageId];
        }
        $pkgMap = [
            'ai_basic' => ['label_en' => 'AI Basic', 'label_ar' => 'الذكاء الأساسي', 'image_quota' => 230, 'text_tokens' => 2500000, 'auto_questions' => 100, 'calling_minutes' => 0],
            'ai_pro' => ['label_en' => 'AI Pro', 'label_ar' => 'الذكاء الاحترافي', 'image_quota' => 550, 'text_tokens' => 6000000, 'auto_questions' => 300, 'calling_minutes' => 0],
            'ai_ultra' => ['label_en' => 'AI Ultra', 'label_ar' => 'الذكاء الفائق', 'image_quota' => 920, 'text_tokens' => 10000000, 'auto_questions' => 600, 'calling_minutes' => 0],
        ];
        $pkg = (isset($modelPkg) && is_array($modelPkg)) ? $modelPkg : ($pkgMap[$packageId] ?? [
            'label_en' => $packageId,
            'label_ar' => $packageId,
            'image_quota' => 230,
            'text_tokens' => 2500000,
            'auto_questions' => 100,
            'calling_minutes' => 0,
        ]);

        $proofType = 'image';
        $proofPath = null;
        $proofUrl = null;
        if ($proofB64 !== '') {
            $ext = 'jpg';
            if (str_contains($proofB64, 'application/pdf')) {
                $ext = 'pdf';
                $proofType = 'pdf';
            } elseif (str_contains($proofB64, 'image/png')) {
                $ext = 'png';
            } elseif (str_contains($proofB64, 'image/webp')) {
                $ext = 'webp';
            }
            $rawB64 = $proofB64;
            if (str_contains($rawB64, ';base64,')) {
                $parts = explode(';base64,', $rawB64);
                $rawB64 = end($parts);
            }
            $bin = base64_decode($rawB64, true);
            if ($bin !== false) {
                $dir = __DIR__ . '/../storage/payment-proofs';
                if (!is_dir($dir)) {
                    @mkdir($dir, 0755, true);
                }
                $fname = 'ai-proof-' . preg_replace('/[^a-zA-Z0-9_-]/', '', $storeId) . '-' . bin2hex(random_bytes(4)) . '.' . $ext;
                $full = $dir . '/' . $fname;
                if (@file_put_contents($full, $bin) !== false) {
                    $proofPath = 'payment-proofs/' . $fname;
                    $proofUrl = '/storage/payment-proofs/' . $fname;
                }
            }
            if ($proofName !== '' && str_ends_with(strtolower($proofName), '.pdf')) {
                $proofType = 'pdf';
            }
        }

        $payId = 'aipay-' . strtolower(bin2hex(random_bytes(6)));
        $limits = json_encode([
            'image_quota' => $pkg['image_quota'],
            'text_tokens' => $pkg['text_tokens'],
            'auto_questions' => $pkg['auto_questions'],
            'calling_minutes' => $pkg['calling_minutes'],
        ], JSON_UNESCAPED_UNICODE);
        $pkgName = ($pkg['label_en'] ?? $packageId) . ' / ' . ($pkg['label_ar'] ?? '');

        try {
            $ins = $pdo->prepare('INSERT INTO store_ai_payments
                (id, store_id, package_id, package_name, amount_sar, payment_method, transaction_ref, sender_name, proof_path, proof_url, proof_type, status, limits_granted, notes)
                VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
            $ins->execute([
                $payId,
                $storeId,
                $packageId,
                $pkgName,
                $amount,
                $methodPay !== '' ? $methodPay : 'bank_transfer',
                $txRef,
                $sender !== '' ? $sender : null,
                $proofPath,
                $proofUrl,
                $proofType,
                'pending',
                $limits,
                'Awaiting Master review',
            ]);
        } catch (Throwable $e) {
            http_response_code(500);
            echo json_encode([
                'ok' => false,
                'message' => 'Failed to save payment proof.',
                'message_ar' => 'تعذر حفظ إيصال السداد.',
            ], JSON_UNESCAPED_UNICODE);
            return true;
        }

        echo json_encode([
            'ok' => true,
            'message' => 'Payment slip submitted. Waiting for Master approval.',
            'message_ar' => 'تم إرسال الإيصال. بانتظار اعتماد الماستر.',
            'data' => [
                'payment' => [
                    'id' => $payId,
                    'store_id' => $storeId,
                    'package_id' => $packageId,
                    'package_name' => $pkgName,
                    'amount_sar' => $amount,
                    'payment_method' => $methodPay,
                    'transaction_ref' => $txRef,
                    'status' => 'pending',
                    'proof_url' => $proofUrl,
                    'proof_type' => $proofType,
                    'store_id_source' => $bodyStore !== '' ? 'body' : 'gateway',
                ],
            ],
        ], JSON_UNESCAPED_UNICODE);
        return true;
    }

    if ($uri === '/ai-suite/payments' && $method === 'GET') {
        if ($storeId === '') {
            http_response_code(422);
            echo json_encode(['message' => 'store_id is required.', 'ok' => false]);
            return true;
        }
        $rows = [];
        try {
            $st = $pdo->prepare('SELECT * FROM store_ai_payments WHERE store_id = ? ORDER BY created_at DESC LIMIT 100');
            $st->execute([$storeId]);
            $rows = $st->fetchAll(PDO::FETCH_ASSOC) ?: [];
        } catch (Throwable $e) {
            $rows = [];
        }
        echo json_encode(['ok' => true, 'data' => $rows], JSON_UNESCAPED_UNICODE);
        return true;
    }

    if ($uri === '/ai-suite/modules' && $method === 'GET') {
        if ($storeId === '') {
            http_response_code(422);
            echo json_encode(['message' => 'store_id is required.']);
            return true;
        }
        if (!function_exists('souq_openai_ensure_tables')) {
            require_once __DIR__ . '/openai_management.php';
        }
        souq_openai_ensure_tables($pdo);
        $metaM = souq_openai_store_plan($pdo, $storeId);
        $imgM = souq_openai_image_cfg($pdo, $storeId);
        $txtM = souq_openai_text_cfg($pdo, $storeId);
        $autoM = souq_openai_auto_cfg($pdo, $storeId);
        $proM = !empty($metaM['pro_eligible']);
        $unlockedFor = static function (array $cfg) use ($proM): array {
            $unlocked = souq_openai_usage_unlocked($cfg);
            return [
                'unlocked' => $unlocked,
                'pro_eligible' => $proM,
                'payment_status' => (string) ($cfg['payment_status'] ?? 'unpaid'),
            ];
        };
        $gImg = $unlockedFor($imgM);
        $gTxt = $unlockedFor($txtM);
        $gAuto = $unlockedFor($autoM);
        $seed = [
            ['id' => 'store_advisor', 'gate' => 'text', 'status' => 'available', 'name_en' => 'AI Store Advisor', 'name_ar' => 'مستشار المتجر بالذكاء الاصطناعي', 'description_en' => 'Advice for THIS store only.', 'description_ar' => 'نصائح لهذا المتجر فقط.', 'provider' => 'openai'],
            ['id' => 'developer_diagnostics', 'gate' => 'text', 'status' => 'available', 'name_en' => 'AI Bug Fix & Code Diagnostics', 'name_ar' => 'تشخيص وإصلاح أخطاء المتجر', 'description_en' => 'Store bug analysis. Merchants cannot edit platform source.', 'description_ar' => 'تحليل أخطاء المتجر. التاجر لا يعدّل المصدر.', 'provider' => 'openai'],
            ['id' => 'voice_partner', 'gate' => 'none', 'status' => 'blocked', 'name_en' => 'AI Voice Calling', 'name_ar' => 'المكالمات الصوتية', 'description_en' => 'Coming Soon.', 'description_ar' => 'قريباً.', 'provider' => 'none'],
            ['id' => 'customer_support', 'gate' => 'text', 'status' => 'available', 'name_en' => 'AI Customer Support', 'name_ar' => 'دعم العملاء بالذكاء الاصطناعي', 'description_en' => 'Support reply drafts.', 'description_ar' => 'مسودات ردود الدعم.', 'provider' => 'openai'],
            ['id' => 'seo_assistant', 'gate' => 'text', 'status' => 'available', 'name_en' => 'AI SEO Assistant', 'name_ar' => 'مساعد تحسين محركات البحث', 'description_en' => 'SEO copy assist.', 'description_ar' => 'مساعدة نصوص تحسين البحث.', 'provider' => 'openai'],
            ['id' => 'marketing_assistant', 'gate' => 'text', 'status' => 'available', 'name_en' => 'AI Marketing Assistant', 'name_ar' => 'مساعد التسويق بالذكاء الاصطناعي', 'description_en' => 'Marketing copy.', 'description_ar' => 'نصوص التسويق.', 'provider' => 'openai'],
            ['id' => 'product_description', 'gate' => 'text', 'status' => 'available', 'name_en' => 'AI Product Description Generator', 'name_ar' => 'مولّد وصف المنتج', 'description_en' => 'Product descriptions.', 'description_ar' => 'وصف المنتجات.', 'provider' => 'openai'],
            ['id' => 'translation', 'gate' => 'text', 'status' => 'available', 'name_en' => 'AI Translation', 'name_ar' => 'الترجمة بالذكاء الاصطناعي', 'description_en' => 'AR ↔ EN translation.', 'description_ar' => 'ترجمة عربي ↔ إنجليزي.', 'provider' => 'openai'],
            ['id' => 'image_generator', 'gate' => 'images', 'status' => 'available', 'name_en' => 'AI Image Generator', 'name_ar' => 'مولّد الصور بالذكاء الاصطناعي', 'description_en' => 'Use Images tab.', 'description_ar' => 'استخدم تبويب الصور.', 'provider' => 'openai_gemini'],
            ['id' => 'video_generator', 'gate' => 'none', 'status' => 'blocked', 'name_en' => 'AI Video Generator', 'name_ar' => 'مولّد الفيديو بالذكاء الاصطناعي', 'description_en' => 'Adapter not wired.', 'description_ar' => 'المحوّل غير مربوط.', 'provider' => 'none'],
            ['id' => 'analytics_assistant', 'gate' => 'automation', 'status' => 'available', 'name_en' => 'AI Analytics Assistant', 'name_ar' => 'مساعد التحليلات بالذكاء الاصطناعي', 'description_en' => 'Store analytics Q&A.', 'description_ar' => 'أسئلة تحليلات المتجر.', 'provider' => 'openai'],
        ];
        $out = [];
        foreach ($seed as $row) {
            $g = $row['gate'] === 'images' ? $gImg : ($row['gate'] === 'automation' ? $gAuto : ($row['gate'] === 'text' ? $gTxt : null));
            $out[] = [
                'id' => $row['id'],
                'name_en' => $row['name_en'],
                'name_ar' => $row['name_ar'],
                'description_en' => $row['description_en'],
                'description_ar' => $row['description_ar'],
                'status' => $row['status'],
                'gate' => $row['gate'],
                'provider' => $row['provider'],
                'unlocked' => $g ? !empty($g['unlocked']) : false,
                'pro_eligible' => $g ? !empty($g['pro_eligible']) : $proM,
                'payment_status' => $g['payment_status'] ?? 'n/a',
            ];
        }
        echo json_encode(['data' => $out, 'store_id' => $storeId, 'count' => count($out)], JSON_UNESCAPED_UNICODE);
        return true;
    }

    // Merchant AI Studio quota (Hostinger PHP path — parity with Laravel StoreAiStudioController)
    if ($uri === '/ai-studio/quota' && $method === 'GET') {
        if ($storeId === '') {
            http_response_code(422);
            echo json_encode(['message' => 'store_id is required.']);
            return true;
        }
        $snap = souq_ai_quota_snapshot($pdo, $storeId);
        $modelsOut = [];
        foreach ((array) ($snap['models'] ?? []) as $m) {
            if (!is_array($m)) {
                continue;
            }
            $id = (string) ($m['id'] ?? $m['model'] ?? '');
            if ($id === '') {
                continue;
            }
            $modelsOut[] = [
                'id' => $id,
                'name_en' => (string) ($m['name_en'] ?? $m['label_en'] ?? $m['name'] ?? $id),
                'name_ar' => (string) ($m['name_ar'] ?? $m['label_ar'] ?? $m['name'] ?? $id),
                'tier' => (string) ($m['tier'] ?? 'standard'),
                'capabilities' => array_values((array) ($m['capabilities'] ?? ['text_to_image'])),
                'supports_image_generation' => (bool) ($m['supports_image_generation'] ?? true),
                'supports_image_editing' => (bool) ($m['supports_image_editing'] ?? false),
                'is_default' => (bool) ($m['is_default'] ?? ($id === (string) ($snap['default_model'] ?? ''))),
                'is_free' => !empty($m['is_free']),
                'locked' => !empty($m['locked']),
                'unlocked' => !empty($m['unlocked']),
                'sell_price_sar' => $m['sell_price_sar'] ?? null,
                'lock_code' => $m['lock_code'] ?? null,
                'package_id' => $m['package_id'] ?? null,
                'provider' => $m['provider'] ?? null,
            ];
        }
        if ($modelsOut === []) {
            $def = (string) ($snap['default_model'] ?? 'gemini-3.1-flash-lite-image');
            $modelsOut[] = [
                'id' => $def,
                'name_en' => 'Gemini Image',
                'name_ar' => 'جيميني للصور',
                'tier' => 'balanced',
                'capabilities' => ['text_to_image'],
                'supports_image_generation' => true,
                'supports_image_editing' => false,
                'is_default' => true,
            ];
        }
        echo json_encode([
            'data' => [
                'store_id' => $storeId,
                'ai_enabled' => !empty($snap['image_provider_ready']),
                'is_paused' => false,
                'pause_reason' => null,
                'remaining_credits' => (int) ($snap['images_remaining'] ?? 0),
                'daily_limit' => (int) ($snap['images_daily_limit'] ?? 0),
                'daily_used' => (int) ($snap['images_used_today'] ?? 0),
                'daily_remaining' => (int) ($snap['images_remaining_today'] ?? 0),
                'monthly_limit' => (int) ($snap['images_limit'] ?? 0),
                'monthly_used' => (int) ($snap['images_used'] ?? 0),
                'monthly_remaining' => (int) ($snap['images_remaining'] ?? 0),
                'max_images_per_request' => 1,
                'models' => $modelsOut,
                'default_model' => (string) ($snap['default_model'] ?? ($modelsOut[0]['id'] ?? '')),
                'default_aspect' => '1:1',
                'allowed_aspects' => array_values((array) ($snap['aspects'] ?? ['1:1', '4:5', '9:16', '16:9'])),
                'max_resolution' => '2K',
                'features' => [
                    'text_to_image' => true,
                    'image_to_image' => !empty($snap['image_provider_ready']),
                    'product_photography' => !empty($snap['image_provider_ready']),
                    'background_replacement' => false,
                    'lifestyle_scenes' => !empty($snap['image_provider_ready']),
                    'promotional_banners' => !empty($snap['image_provider_ready']),
                    'social_creatives' => !empty($snap['image_provider_ready']),
                    'product_variations' => false,
                ],
            ],
        ], JSON_UNESCAPED_UNICODE);
        return true;
    }

    if ($uri === '/ai-studio/history' && $method === 'GET') {
        if ($storeId === '') {
            http_response_code(422);
            echo json_encode(['message' => 'store_id is required.']);
            return true;
        }
        $page = max(1, (int) ($_GET['page'] ?? 1));
        $perPage = min(50, max(5, (int) ($_GET['per_page'] ?? $_GET['limit'] ?? 20)));
        $rows = [];
        $total = 0;
        try {
            $chk = $pdo->query("SHOW TABLES LIKE 'ai_generation_history'");
            if ($chk && $chk->fetchColumn()) {
                $countSt = $pdo->prepare('SELECT COUNT(*) FROM ai_generation_history WHERE store_id = ? AND status = ?');
                $countSt->execute([$storeId, 'success']);
                $total = (int) $countSt->fetchColumn();
                $offset = ($page - 1) * $perPage;
                $st = $pdo->prepare('SELECT * FROM ai_generation_history WHERE store_id = ? AND status = ? ORDER BY created_at DESC LIMIT ? OFFSET ?');
                $st->bindValue(1, $storeId);
                $st->bindValue(2, 'success');
                $st->bindValue(3, $perPage, PDO::PARAM_INT);
                $st->bindValue(4, $offset, PDO::PARAM_INT);
                $st->execute();
                $rows = $st->fetchAll(PDO::FETCH_ASSOC) ?: [];
            }
        } catch (Throwable $e) {
            $rows = [];
            $total = 0;
        }
        $lastPage = max(1, (int) ceil(($total ?: 0) / $perPage));
        echo json_encode([
            'data' => $rows,
            'current_page' => $page,
            'last_page' => $lastPage,
            'total' => $total,
            'store_id' => $storeId,
        ], JSON_UNESCAPED_UNICODE);
        return true;
    }

    if ($uri === '/ai-studio/generate' && $method === 'POST') {
        if ($storeId === '') {
            http_response_code(422);
            echo json_encode(['ok' => false, 'message' => 'store_id is required.']);
            return true;
        }
        $prompt = trim((string) ($input['prompt'] ?? ''));
        if (strlen($prompt) < 3) {
            http_response_code(422);
            echo json_encode(['ok' => false, 'code' => 'invalid_prompt', 'message' => 'Prompt must be at least 3 characters.']);
            return true;
        }
        $snap = souq_ai_quota_snapshot($pdo, $storeId);
        if (empty($snap['image_provider_ready'])) {
            http_response_code(503);
            echo json_encode(['ok' => false, 'code' => 'provider_not_connected', 'message' => 'AI image provider is not connected.']);
            return true;
        }
        if ((int) ($snap['images_remaining'] ?? 0) <= 0 || (int) ($snap['images_remaining_today'] ?? 0) <= 0) {
            http_response_code(403);
            echo json_encode(['ok' => false, 'code' => 'no_credits', 'message' => 'AI credits exhausted for this store.']);
            return true;
        }
        $consume = souq_ai_consume($pdo, $storeId, 'image');
        if (empty($consume['ok'])) {
            http_response_code(429);
            echo json_encode([
                'ok' => false,
                'code' => $consume['code'] ?? 'image_quota_exhausted',
                'message' => 'AI image generation limit reached for this store.',
            ]);
            return true;
        }
        $actionType = trim((string) ($input['action_type'] ?? 'text_to_image'));
        $enriched = $prompt;
        if ($actionType === 'replace_bg' || $actionType === 'remove_bg') {
            $enriched = 'Product background replacement studio scene. Keep the exact foreground product intact, replace background with ' . $prompt . '. Soft studio shadow underneath.';
        } elseif ($actionType === 'lifestyle') {
            $enriched = 'Authentic commercial lifestyle product photograph. ' . $prompt . '. Saudi lifestyle ambient lighting, natural depth of field, premium quality.';
        } elseif ($actionType === 'banner') {
            $enriched = 'High-impact promotional marketing banner for e-commerce store. ' . $prompt . '. Clean space for promotional text, commercial color grading.';
        } elseif ($actionType === 'product_photography') {
            $enriched = 'Professional product studio photography on clean pedestal. ' . $prompt . '. Softbox rim lighting, pristine commercial catalog appearance.';
        }
        $productImage = null;
        $productB64 = trim((string) ($input['product_image_base64'] ?? ''));
        if ($productB64 !== '') {
            if (str_starts_with($productB64, 'data:') && preg_match('#^data:(image/[a-zA-Z0-9.+-]+);base64,(.+)$#', $productB64, $m)) {
                $productImage = ['mime' => $m[1], 'base64' => $m[2]];
            } else {
                $productImage = [
                    'mime' => (string) ($input['product_image_mime'] ?? 'image/jpeg'),
                    'base64' => $productB64,
                ];
            }
        }
        $aspect = (string) ($input['aspect_ratio'] ?? '1:1');
        if (!in_array($aspect, ['1:1', '4:5', '9:16', '16:9', '3:4', '4:3', '21:9'], true)) {
            $aspect = '1:1';
        }
        $modelId = trim((string) ($input['model_id'] ?? $snap['default_model'] ?? 'gemini-3.1-flash-lite-image'));
        if (!function_exists('souq_ai_model_access')) {
            require_once __DIR__ . '/ai_model_sell.php';
        }
        if (function_exists('souq_ai_model_access')) {
            $modelGate = souq_ai_model_access($pdo, $storeId, $modelId !== '' ? $modelId : 'gemini-3.1-flash-lite-image');
            if (empty($modelGate['ok'])) {
                http_response_code(!empty($modelGate['payment_required']) ? 402 : 422);
                echo json_encode([
                    'ok' => false,
                    'code' => $modelGate['code'] ?? 'model_locked',
                    'message' => $modelGate['message'] ?? 'Model locked.',
                    'message_ar' => $modelGate['message_ar'] ?? null,
                    'payment_required' => !empty($modelGate['payment_required']),
                    'package_id' => $modelGate['package_id'] ?? null,
                    'sell_price_sar' => $modelGate['sell_price_sar'] ?? null,
                ], JSON_UNESCAPED_UNICODE);
                return true;
            }
            if (empty($modelGate['model']['supports_image_generation'])) {
                http_response_code(422);
                echo json_encode(['ok' => false, 'code' => 'model_not_image', 'message' => 'This model does not generate images.']);
                return true;
            }
        }
        $started = microtime(true);
        $result = souq_gemini_generate_image($enriched, [
            'model' => $modelId !== '' ? $modelId : null,
            'aspect' => $aspect,
            'image_size' => (string) ($input['image_size'] ?? '1K'),
            'style' => isset($input['style']) ? (string) $input['style'] : 'studio',
            'brand_locked' => true,
            'product_image' => $productImage,
        ]);
        $durationMs = (int) round((microtime(true) - $started) * 1000);
        if (empty($result['ok'])) {
            souq_ai_refund_image($pdo, $storeId);
            http_response_code(502);
            echo json_encode([
                'ok' => false,
                'code' => $result['code'] ?? 'provider_error',
                'message' => $result['message'] ?? 'Image generation failed.',
            ]);
            return true;
        }
        $binary = base64_decode((string) ($result['base64'] ?? ''), true);
        if ($binary === false || $binary === '') {
            souq_ai_refund_image($pdo, $storeId);
            http_response_code(502);
            echo json_encode(['ok' => false, 'code' => 'decode_error', 'message' => 'Failed to decode generated image bytes.']);
            return true;
        }
        $media = souq_save_binary_media(
            $pdo,
            $storeId,
            $binary,
            (string) ($result['mime'] ?? 'image/png'),
            'ai-studio-' . substr(md5($prompt), 0, 8),
            'ai-studio',
            substr($prompt, 0, 80),
            substr($enriched, 0, 500),
            [
                'source' => 'gemini_ai_studio',
                'model' => $result['model'] ?? $modelId,
                'aspect_ratio' => $aspect,
                'action_type' => $actionType,
            ]
        );
        $historyId = 'aigen-' . substr(bin2hex(random_bytes(6)), 0, 12);
        try {
            $chk = $pdo->query("SHOW TABLES LIKE 'ai_generation_history'");
            if ($chk && $chk->fetchColumn()) {
                $ins = $pdo->prepare('INSERT INTO ai_generation_history (id, store_id, merchant_id, provider_id, model_id, action_type, prompt, revised_prompt, aspect_ratio, image_size, style, media_id, image_url, size_bytes, mime_type, execution_time_ms, status, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,NOW())');
                $ins->execute([
                    $historyId,
                    $storeId,
                    null,
                    'google_gemini',
                    (string) ($result['model'] ?? $modelId),
                    $actionType,
                    $prompt,
                    $enriched,
                    $aspect,
                    (string) ($input['image_size'] ?? '1K'),
                    (string) ($input['style'] ?? 'studio'),
                    $media['id'] ?? null,
                    $media['url'] ?? '',
                    strlen($binary),
                    (string) ($result['mime'] ?? 'image/png'),
                    $durationMs,
                    'success',
                ]);
            }
        } catch (Throwable $e) {
            // History table optional on some hosts — generated media still saved.
        }
        $after = souq_ai_quota_snapshot($pdo, $storeId);
        http_response_code(201);
        echo json_encode([
            'ok' => true,
            'image' => [
                'id' => $historyId,
                'media_id' => (string) ($media['id'] ?? ''),
                'url' => (string) ($media['url'] ?? ''),
                'preview_data_url' => 'data:' . ($result['mime'] ?? 'image/png') . ';base64,' . ($result['base64'] ?? ''),
                'prompt' => $prompt,
                'model' => (string) ($result['model'] ?? $modelId),
                'aspect_ratio' => $aspect,
                'action_type' => $actionType,
                'created_at' => date('c'),
            ],
            'quota' => [
                'store_id' => $storeId,
                'ai_enabled' => !empty($after['image_provider_ready']),
                'is_paused' => false,
                'pause_reason' => null,
                'remaining_credits' => (int) ($after['images_remaining'] ?? 0),
                'daily_limit' => (int) ($after['images_daily_limit'] ?? 0),
                'daily_used' => (int) ($after['images_used_today'] ?? 0),
                'daily_remaining' => (int) ($after['images_remaining_today'] ?? 0),
                'monthly_limit' => (int) ($after['images_limit'] ?? 0),
                'monthly_used' => (int) ($after['images_used'] ?? 0),
                'monthly_remaining' => (int) ($after['images_remaining'] ?? 0),
                'max_images_per_request' => 1,
                'models' => $snap['models'] ?? [],
                'default_model' => (string) ($after['default_model'] ?? $modelId),
                'default_aspect' => '1:1',
                'allowed_aspects' => array_values((array) ($after['aspects'] ?? ['1:1'])),
                'max_resolution' => '2K',
                'features' => [
                    'text_to_image' => true,
                    'image_to_image' => true,
                    'product_photography' => true,
                    'background_replacement' => false,
                    'lifestyle_scenes' => true,
                    'promotional_banners' => true,
                    'social_creatives' => true,
                    'product_variations' => false,
                ],
            ],
            'message' => 'Image generated successfully with Gemini AI.',
            'store_id' => $storeId,
        ], JSON_UNESCAPED_UNICODE);
        return true;
    }

    if ($uri === '/ai-studio/save-to-media' && $method === 'POST') {
        if ($storeId === '') {
            http_response_code(422);
            echo json_encode(['ok' => false, 'message' => 'store_id is required.']);
            return true;
        }
        $historyId = trim((string) ($input['history_id'] ?? ''));
        $folder = trim((string) ($input['folder'] ?? 'ai-studio')) ?: 'ai-studio';
        if ($historyId === '') {
            http_response_code(422);
            echo json_encode(['ok' => false, 'message' => 'history_id is required.']);
            return true;
        }
        try {
            $st = $pdo->prepare('SELECT * FROM ai_generation_history WHERE id = ? AND store_id = ? LIMIT 1');
            $st->execute([$historyId, $storeId]);
            $hist = $st->fetch(PDO::FETCH_ASSOC);
        } catch (Throwable $e) {
            $hist = false;
        }
        if (!$hist) {
            http_response_code(404);
            echo json_encode(['ok' => false, 'message' => 'Generation record not found for this store.']);
            return true;
        }
        $mediaId = (string) ($hist['media_id'] ?? '');
        if ($mediaId === '') {
            http_response_code(404);
            echo json_encode(['ok' => false, 'message' => 'Media record not found.']);
            return true;
        }
        $pdo->prepare('UPDATE media SET folder = ?, updated_at = NOW() WHERE id = ? AND store_id = ?')->execute([$folder, $mediaId, $storeId]);
        $mediaSt = $pdo->prepare('SELECT * FROM media WHERE id = ? AND store_id = ? LIMIT 1');
        $mediaSt->execute([$mediaId, $storeId]);
        $mediaRow = $mediaSt->fetch(PDO::FETCH_ASSOC);
        echo json_encode([
            'ok' => true,
            'message' => 'Image saved to media library in folder: ' . $folder,
            'media' => $mediaRow ? souq_media_row($mediaRow) : null,
            'store_id' => $storeId,
        ], JSON_UNESCAPED_UNICODE);
        return true;
    }

    // Merchant AI support tickets (read/create) — Master diagnoses; never invent rows
    if ($uri === '/ai-suite/dev-requests' && $method === 'GET') {
        if ($storeId === '') {
            http_response_code(422);
            echo json_encode(['message' => 'store_id is required.']);
            return true;
        }
        $rows = [];
        try {
            $chk = $pdo->query("SHOW TABLES LIKE 'store_ai_dev_requests'");
            if ($chk && $chk->fetchColumn()) {
                $st = $pdo->prepare('SELECT * FROM store_ai_dev_requests WHERE store_id = ? ORDER BY created_at DESC LIMIT 50');
                $st->execute([$storeId]);
                $rows = $st->fetchAll(PDO::FETCH_ASSOC) ?: [];
            }
        } catch (Throwable $e) {
            $rows = [];
        }
        echo json_encode(['data' => $rows, 'store_id' => $storeId], JSON_UNESCAPED_UNICODE);
        return true;
    }

    if ($uri === '/ai-suite/dev-requests' && $method === 'POST') {
        if ($storeId === '') {
            http_response_code(422);
            echo json_encode(['message' => 'store_id is required.']);
            return true;
        }
        try {
            $chk = $pdo->query("SHOW TABLES LIKE 'store_ai_dev_requests'");
            if (!$chk || !$chk->fetchColumn()) {
                http_response_code(503);
                echo json_encode(['message' => 'Not migrated yet.', 'data' => null]);
                return true;
            }
        } catch (Throwable $e) {
            http_response_code(503);
            echo json_encode(['message' => 'Not migrated yet.', 'data' => null]);
            return true;
        }
        $title = trim((string) ($input['title'] ?? ''));
        $description = trim((string) ($input['description'] ?? ''));
        if (strlen($title) < 3 || strlen($description) < 5) {
            http_response_code(422);
            echo json_encode(['message' => 'title and description are required.']);
            return true;
        }
        $id = 'aidev-' . strtolower(bin2hex(random_bytes(6)));
        $priority = (string) ($input['priority'] ?? 'medium');
        if (!in_array($priority, ['low', 'medium', 'high'], true)) {
            $priority = 'medium';
        }
        $category = (string) ($input['category'] ?? 'other');
        if (!in_array($category, ['frontend', 'api', 'database', 'integration', 'other'], true)) {
            $category = 'other';
        }
        $st = $pdo->prepare('INSERT INTO store_ai_dev_requests (id, store_id, status, priority, category, title, description, auto_deploy_allowed, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,NOW(),NOW())');
        $st->execute([$id, $storeId, 'open', $priority, $category, $title, $description, 0]);
        $rowSt = $pdo->prepare('SELECT * FROM store_ai_dev_requests WHERE id = ? AND store_id = ? LIMIT 1');
        $rowSt->execute([$id, $storeId]);
        $row = $rowSt->fetch(PDO::FETCH_ASSOC) ?: [
            'id' => $id,
            'store_id' => $storeId,
            'status' => 'open',
            'priority' => $priority,
            'category' => $category,
            'title' => $title,
            'description' => $description,
        ];
        http_response_code(201);
        echo json_encode([
            'data' => $row,
            'message' => 'Support request opened. Master Admin will diagnose. You cannot edit platform source.',
            'message_ar' => 'تم فتح طلب الدعم. الماستر سيشخّص. لا يمكنك تعديل مصدر المنصة.',
        ], JSON_UNESCAPED_UNICODE);
        return true;
    }

    if ($uri === '/ai-media/generate' && $method === 'POST') {
        if ($storeId === '') {
            http_response_code(422);
            echo json_encode(['message' => 'store_id is required.']);
            return true;
        }
        if (!function_exists('souq_openai_ensure_tables')) {
            require_once __DIR__ . '/openai_management.php';
        }
        souq_openai_ensure_tables($pdo);
        $metaImg = souq_openai_store_plan($pdo, $storeId);
        $imgCfg = souq_openai_image_cfg($pdo, $storeId);
        if (empty($metaImg['pro_eligible'])) {
            http_response_code(402);
            echo json_encode([
                'message' => 'Pro plan required for AI Tools. Master Admin controls Pro and payment unlock.',
                'code' => 'pro_required',
                'payment_required' => true,
                'module' => 'images',
            ], JSON_UNESCAPED_UNICODE);
            return true;
        }
        if (!souq_openai_usage_unlocked($imgCfg)) {
            http_response_code(402);
            echo json_encode([
                'message' => 'Payment required before using this AI module. Master unlocks after payment.',
                'code' => 'payment_required',
                'payment_required' => true,
                'module' => 'images',
            ], JSON_UNESCAPED_UNICODE);
            return true;
        }
        $kind = (($input['kind'] ?? 'image') === 'video') ? 'video' : 'image';
        $prompt = trim((string)($input['prompt'] ?? ''));
        $templates = souq_ai_output_templates();
        $tpl = (string)($input['output_template'] ?? '');
        $aspect = (string)($templates[$tpl] ?? ($input['aspect'] ?? '1:1'));
        if (!in_array($aspect, ['1:1', '4:5', '9:16', '16:9', '3:4', '4:3'], true)) {
            $aspect = '1:1';
        }
        if (strlen($prompt) < 8) {
            http_response_code(422);
            echo json_encode(['message' => 'Prompt must be at least 8 characters.']);
            return true;
        }
        $snap = souq_ai_quota_snapshot($pdo, $storeId);
        if ($kind === 'video') {
            http_response_code(503);
            echo json_encode([
                'message' => 'AI video generation is not connected yet. Waiting for provider.',
                'code' => 'video_provider_not_connected',
                'data' => ['quota' => $snap],
            ]);
            return true;
        }
        if (!$snap['image_provider_ready']) {
            http_response_code(503);
            echo json_encode([
                'message' => 'AI image provider is not connected.',
                'code' => 'provider_not_connected',
                'data' => ['quota' => $snap],
            ]);
            return true;
        }
        $consume = souq_ai_consume($pdo, $storeId, 'image');
        if (!$consume['ok']) {
            http_response_code(429);
            echo json_encode([
                'message' => 'Monthly AI image generation limit reached for this store.',
                'code' => $consume['code'],
                'data' => ['quota' => $consume['snapshot']],
            ]);
            return true;
        }

        $profile = souq_ai_load_brand_profile($pdo, $storeId);
        $brandLock = array_key_exists('brand_lock', $input)
            ? !empty($input['brand_lock'])
            : (bool)$profile['brand_lock_default'];
        $productB64 = trim((string)($input['product_image_base64'] ?? ''));
        $productImage = null;
        if ($productB64 !== '') {
            if (str_starts_with($productB64, 'data:') && preg_match('#^data:(image/[a-zA-Z0-9.+-]+);base64,(.+)$#', $productB64, $m)) {
                $productImage = ['mime' => $m[1], 'base64' => $m[2]];
            } else {
                $productImage = [
                    'mime' => (string)($input['product_image_mime'] ?? 'image/jpeg'),
                    'base64' => $productB64,
                ];
            }
        }

        $mergedPrompt = souq_ai_brand_merge_prompt($prompt, [
            'palette_hex' => $profile['palette_hex'],
            'persona' => (string)($input['persona'] ?? $profile['persona']),
            'brand_lock' => $brandLock,
            'campaign_preset' => (string)($input['campaign_preset'] ?? 'none'),
            'product_injection' => $productImage !== null,
            'match_perspective' => !array_key_exists('match_perspective', $input) || !empty($input['match_perspective']),
            'accent_color' => $profile['store_accent_color'] ?? null,
        ]);

        $finalPrompt = $mergedPrompt;
        $autoEnhance = !empty($input['auto_enhance']);
        if ($autoEnhance) {
            $enhanced = souq_gemini_enhance_prompt(
                $mergedPrompt,
                (string)($input['locale'] ?? 'en'),
                $aspect,
                isset($input['style']) ? (string)$input['style'] : null,
            );
            if (!empty($enhanced['ok']) && !empty($enhanced['prompt'])) {
                $finalPrompt = (string)$enhanced['prompt'];
            }
        }

        $requestedModel = trim((string) ($input['model'] ?? $snap['default_model'] ?? 'gemini-3.1-flash-lite-image'));
        if (!function_exists('souq_ai_model_access')) {
            require_once __DIR__ . '/ai_model_sell.php';
        }
        if (function_exists('souq_ai_model_access')) {
            $modelGate = souq_ai_model_access($pdo, $storeId, $requestedModel !== '' ? $requestedModel : 'gemini-3.1-flash-lite-image');
            if (empty($modelGate['ok'])) {
                souq_ai_refund_image($pdo, $storeId);
                http_response_code(!empty($modelGate['payment_required']) ? 402 : 422);
                echo json_encode([
                    'ok' => false,
                    'code' => $modelGate['code'] ?? 'model_locked',
                    'message' => $modelGate['message'] ?? 'Model locked.',
                    'message_ar' => $modelGate['message_ar'] ?? null,
                    'payment_required' => !empty($modelGate['payment_required']),
                    'package_id' => $modelGate['package_id'] ?? null,
                    'sell_price_sar' => $modelGate['sell_price_sar'] ?? null,
                ], JSON_UNESCAPED_UNICODE);
                return true;
            }
            if (empty($modelGate['model']['supports_image_generation'])) {
                souq_ai_refund_image($pdo, $storeId);
                http_response_code(422);
                echo json_encode(['ok' => false, 'code' => 'model_not_image', 'message' => 'This model does not generate images.']);
                return true;
            }
        }

        $result = souq_gemini_generate_image($finalPrompt, [
            'model' => $requestedModel !== '' ? $requestedModel : null,
            'aspect' => $aspect,
            'image_size' => (string)($input['image_size'] ?? '1K'),
            'style' => isset($input['style']) ? (string)$input['style'] : null,
            'negative_prompt' => isset($input['negative_prompt']) ? (string)$input['negative_prompt'] : null,
            'brand_locked' => $brandLock,
            'product_image' => $productImage,
        ]);
        if (!$result['ok']) {
            souq_ai_refund_image($pdo, $storeId);
            http_response_code(502);
            echo json_encode([
                'message' => $result['message'],
                'code' => $result['code'],
                'data' => ['quota' => souq_ai_quota_snapshot($pdo, $storeId)],
            ]);
            return true;
        }
        $binary = base64_decode((string)$result['base64'], true);
        if ($binary === false || $binary === '') {
            souq_ai_refund_image($pdo, $storeId);
            http_response_code(502);
            echo json_encode(['message' => 'Failed to decode AI image bytes.', 'code' => 'decode_error']);
            return true;
        }
        $title = trim((string)($input['title'] ?? '')) ?: ('ai-' . substr(md5($prompt), 0, 8));
        $media = souq_save_binary_media(
            $pdo,
            $storeId,
            $binary,
            (string)$result['mime'],
            $title,
            'ai-generated',
            $title,
            $finalPrompt,
            [
                'source' => 'ai_generator',
                'prompt' => $finalPrompt,
                'prompt_raw' => $prompt,
                'prompt_merged' => $mergedPrompt,
                'aspect' => $aspect,
                'model' => $result['model'],
                'image_size' => (string)($input['image_size'] ?? '1K'),
                'style' => $input['style'] ?? null,
                'kind' => 'image',
                'auto_enhance' => $autoEnhance,
                'brand_lock' => $brandLock,
                'campaign_preset' => (string)($input['campaign_preset'] ?? 'none'),
                'product_injection' => $productImage !== null,
            ]
        );
        echo json_encode([
            'data' => [
                'kind' => 'image',
                'saved' => true,
                'prompt_used' => $finalPrompt,
                'prompt_merged' => $mergedPrompt,
                'brand_lock' => $brandLock,
                'logo_overlay_applied' => false,
                'quota' => souq_ai_quota_snapshot($pdo, $storeId),
                'media' => array_merge($media, [
                    'prompt' => $finalPrompt,
                    'aspect' => $aspect,
                    'model' => $result['model'],
                    'preview_data_url' => 'data:' . $result['mime'] . ';base64,' . $result['base64'],
                ]),
            ],
            'message' => 'AI image generated for this store.',
            'store_id' => $storeId,
        ], JSON_UNESCAPED_UNICODE);
        http_response_code(201);
        return true;
    }

    // Media folders (custom folders per store_id) — Hostinger shim (Laravel route parity)
    if ($uri === '/media-folders') {
        if ($storeId === '') {
            http_response_code(422);
            echo json_encode(['message' => 'store_id is required.']);
            return true;
        }
        try {
            $pdo->exec(
                "CREATE TABLE IF NOT EXISTS media_folders (
                    id VARCHAR(64) PRIMARY KEY,
                    store_id VARCHAR(64) NOT NULL,
                    name VARCHAR(191) NOT NULL,
                    slug VARCHAR(64) NOT NULL,
                    parent_id VARCHAR(64) NULL,
                    created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
                    UNIQUE KEY media_folders_store_slug (store_id, slug),
                    KEY media_folders_store_parent (store_id, parent_id)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"
            );
        } catch (Throwable $e) {
            // SQLite / already exists / engine mismatch — continue; SELECT will 500 with clear message
        }

        if ($method === 'GET') {
            try {
                $st = $pdo->prepare(
                    'SELECT id, store_id, name, slug, parent_id, created_at
                     FROM media_folders WHERE store_id = ? ORDER BY name ASC'
                );
                $st->execute([$storeId]);
                $rows = $st->fetchAll(PDO::FETCH_ASSOC) ?: [];
                echo json_encode(['data' => $rows, 'store_id' => $storeId], JSON_UNESCAPED_UNICODE);
            } catch (Throwable $e) {
                // Table missing on SQLite flowers host — empty is OK (system folders still work client-side)
                echo json_encode(['data' => [], 'store_id' => $storeId]);
            }
            return true;
        }

        if ($method === 'POST') {
            $name = trim((string) ($input['name'] ?? ''));
            if ($name === '') {
                http_response_code(422);
                echo json_encode(['message' => 'name is required.']);
                return true;
            }
            $slugRaw = trim((string) ($input['slug'] ?? $name));
            $slug = strtolower(preg_replace('/[^a-zA-Z0-9\x{0600}-\x{06FF}]+/u', '-', $slugRaw) ?: 'folder');
            $slug = trim($slug, '-') ?: 'folder';
            $parentId = isset($input['parent_id']) && $input['parent_id'] !== '' ? (string) $input['parent_id'] : null;
            $id = 'mfld-' . substr(md5(uniqid($storeId, true)), 0, 12);
            $now = date('c');
            try {
                // unique slug per store
                $check = $pdo->prepare('SELECT id FROM media_folders WHERE store_id = ? AND slug = ? LIMIT 1');
                $base = $slug;
                $n = 1;
                while (true) {
                    $check->execute([$storeId, $slug]);
                    if (!$check->fetch()) break;
                    $n++;
                    $slug = $base . '-' . $n;
                    if ($n > 50) break;
                }
                $pdo->prepare(
                    'INSERT INTO media_folders (id, store_id, name, slug, parent_id, created_at) VALUES (?,?,?,?,?,?)'
                )->execute([$id, $storeId, $name, $slug, $parentId, $now]);
                http_response_code(201);
                echo json_encode([
                    'data' => [
                        'id' => $id,
                        'store_id' => $storeId,
                        'name' => $name,
                        'slug' => $slug,
                        'parent_id' => $parentId,
                        'created_at' => $now,
                    ],
                ], JSON_UNESCAPED_UNICODE);
            } catch (Throwable $e) {
                http_response_code(500);
                echo json_encode(['message' => 'media_folders_create_failed', 'error' => $e->getMessage()]);
            }
            return true;
        }
    }

    if (preg_match('#^/media-folders/([^/]+)$#', $uri, $mf) && in_array($method, ['PATCH', 'PUT', 'DELETE'], true)) {
        if ($storeId === '') {
            http_response_code(422);
            echo json_encode(['message' => 'store_id is required.']);
            return true;
        }
        $folderId = (string) $mf[1];
        try {
            $st = $pdo->prepare('SELECT * FROM media_folders WHERE id = ? AND store_id = ? LIMIT 1');
            $st->execute([$folderId, $storeId]);
            $folder = $st->fetch(PDO::FETCH_ASSOC);
            if (!$folder) {
                http_response_code(404);
                echo json_encode(['message' => 'Folder not found']);
                return true;
            }
            if ($method === 'DELETE') {
                $move = !isset($_GET['move_assets']) || filter_var($_GET['move_assets'], FILTER_VALIDATE_BOOLEAN);
                if ($move) {
                    try {
                        $pdo->prepare('UPDATE media SET folder = ? WHERE store_id = ? AND folder = ?')
                            ->execute(['general', $storeId, $folder['slug']]);
                    } catch (Throwable $e) {
                        /* media update optional */
                    }
                }
                $pdo->prepare('DELETE FROM media_folders WHERE id = ? AND store_id = ?')->execute([$folderId, $storeId]);
                echo json_encode(['success' => true]);
                return true;
            }
            $name = isset($input['name']) ? trim((string) $input['name']) : (string) $folder['name'];
            $slug = isset($input['slug']) ? trim((string) $input['slug']) : (string) $folder['slug'];
            $parentId = array_key_exists('parent_id', $input)
                ? ($input['parent_id'] !== null && $input['parent_id'] !== '' ? (string) $input['parent_id'] : null)
                : ($folder['parent_id'] ?? null);
            if ($slug !== (string) $folder['slug']) {
                try {
                    $pdo->prepare('UPDATE media SET folder = ? WHERE store_id = ? AND folder = ?')
                        ->execute([$slug, $storeId, $folder['slug']]);
                } catch (Throwable $e) {
                    /* optional */
                }
            }
            $pdo->prepare('UPDATE media_folders SET name = ?, slug = ?, parent_id = ? WHERE id = ? AND store_id = ?')
                ->execute([$name, $slug, $parentId, $folderId, $storeId]);
            echo json_encode([
                'data' => [
                    'id' => $folderId,
                    'store_id' => $storeId,
                    'name' => $name,
                    'slug' => $slug,
                    'parent_id' => $parentId,
                    'created_at' => $folder['created_at'] ?? null,
                ],
            ], JSON_UNESCAPED_UNICODE);
        } catch (Throwable $e) {
            http_response_code(500);
            echo json_encode(['message' => 'media_folders_mutate_failed', 'error' => $e->getMessage()]);
        }
        return true;
    }

    // Media library
    if ($uri === '/media' && $method === 'GET') {
        if ($storeId === '') {
            http_response_code(422);
            echo json_encode(['message' => 'store_id is required.']);
            return true;
        }
        $perPage = min(200, max(1, (int) ($_GET['per_page'] ?? 100)));
        $page = max(1, (int) ($_GET['page'] ?? 1));
        $offset = ($page - 1) * $perPage;
        try {
            $countSt = $pdo->prepare('SELECT COUNT(*) FROM media WHERE store_id = ?');
            $countSt->execute([$storeId]);
            $total = (int) $countSt->fetchColumn();
            $q = $pdo->prepare(
                'SELECT id, store_id, file_name, file_type, mime, size_bytes, width, height, url, poster_url, alt, caption, folder, processing_status, optimization_status, version, metadata, created_at, updated_at
                 FROM media WHERE store_id = ? ORDER BY created_at DESC LIMIT ' . $perPage . ' OFFSET ' . $offset
            );
            $q->execute([$storeId]);
            $rawRows = $q->fetchAll(PDO::FETCH_ASSOC) ?: [];
        } catch (Throwable $e) {
            http_response_code(500);
            echo json_encode(['message' => 'Media library could not be loaded.', 'data' => []]);
            return true;
        }
        $seenIds = [];
        $rows = [];
        foreach ($rawRows as $raw) {
            if (!is_array($raw)) {
                continue;
            }
            try {
                $mapped = souq_media_row($raw);
            } catch (Throwable) {
                continue;
            }
            $mid = (string) ($mapped['id'] ?? '');
            if ($mid === '' || isset($seenIds[$mid])) {
                continue;
            }
            $seenIds[$mid] = true;
            $rows[] = $mapped;
        }
        $payload = [
            'data' => $rows,
            'meta' => [
                'current_page' => $page,
                'per_page' => $perPage,
                'total' => $total,
                'last_page' => max(1, (int) ceil($total / $perPage)),
            ],
        ];
        $json = json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
        if ($json === false) {
            http_response_code(500);
            echo json_encode(['message' => 'Media library could not be loaded.', 'data' => []]);
            return true;
        }
        echo $json;
        return true;
    }

    if ($uri === '/media' && $method === 'POST') {
        if ($storeId === '') {
            http_response_code(422);
            echo json_encode(['message' => 'store_id is required.']);
            return true;
        }
        require_once __DIR__ . '/session_lite.php';
        if (!souq_media_require_session($pdo, $storeId)) {
            return true;
        }
        if (!empty($_FILES['file']['tmp_name']) && is_string($_FILES['file']['tmp_name'])) {
            $row = souq_media_store_upload($pdo, $storeId, (string) file_get_contents($_FILES['file']['tmp_name']),
                (string) ($_FILES['file']['type'] ?? ''), $_POST + ['file_name' => (string) ($_FILES['file']['name'] ?: 'upload.jpg')]);
            if ($row) {
                http_response_code(201);
                echo json_encode(['data' => $row, 'message' => 'File uploaded', 'store_id' => $storeId]);
            }
            return true;
        }
        $rawUrl = is_string($input['url'] ?? null) ? $input['url'] : '';
        if (preg_match('/^data:([^;]+);base64,(.+)$/', $rawUrl, $m)) {
            $binary = base64_decode($m[2], true);
            if ($binary === false) {
                http_response_code(422);
                echo json_encode(['message' => 'Invalid base64 media.']);
                return true;
            }
            $row = souq_media_store_upload($pdo, $storeId, $binary, $m[1], $input);
            if ($row) {
                http_response_code(201);
                echo json_encode(['data' => $row, 'message' => 'Media asset saved', 'store_id' => $storeId]);
            }
            return true;
        }
        if (preg_match('#^(javascript|vbscript|data:(text|application))#i', preg_replace('/[\x00-\x20]+/', '', $rawUrl))) {
            souq_media_reject(422, 'This link is not allowed.', 'هذا الرابط غير مسموح.');
            return true;
        }
        if ($rawUrl !== '') {
            $id = 'med-' . substr(md5(uniqid($storeId, true)), 0, 12);
            $now = date('c');
            $pdo->prepare('INSERT INTO media (id, store_id, file_name, file_type, mime, size_bytes, width, height, url, optimized_url, webp_url, thumbnail_url, alt, caption, folder, processing_status, optimization_status, version, metadata, created_at, updated_at)
                VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
                ->execute([
                    $id, $storeId, $input['file_name'] ?? 'media-asset', $input['file_type'] ?? 'image', $input['mime'] ?? 'image/jpeg',
                    (int)($input['size_bytes'] ?? 0), $input['width'] ?? null, $input['height'] ?? null,
                    $rawUrl, $input['optimized_url'] ?? $rawUrl, $input['webp_url'] ?? $rawUrl, $input['thumbnail_url'] ?? $rawUrl,
                    $input['alt'] ?? null, $input['caption'] ?? null, $input['folder'] ?? 'general',
                    'ready', 'optimized', 1, isset($input['metadata']) ? json_encode($input['metadata']) : null, $now, $now,
                ]);
            $st = $pdo->prepare('SELECT * FROM media WHERE id = ? AND store_id = ?');
            $st->execute([$id, $storeId]);
            http_response_code(201);
            echo json_encode(['data' => souq_media_row($st->fetch()), 'message' => 'Media asset saved', 'store_id' => $storeId]);
            return true;
        }
        http_response_code(400);
        echo json_encode(['message' => 'No file or url provided.']);
        return true;
    }

    if (preg_match('#^/media/([^/]+)$#', $uri, $mm) && $method === 'DELETE') {
        if ($storeId === '') {
            http_response_code(422);
            echo json_encode(['message' => 'store_id is required.']);
            return true;
        }
        require_once __DIR__ . '/session_lite.php';
        if (!souq_media_require_session($pdo, $storeId)) {
            return true;
        }
        $pdo->prepare('DELETE FROM media WHERE id = ? AND store_id = ?')->execute([$mm[1], $storeId]);
        echo json_encode(['success' => true]);
        return true;
    }

    // SEO write (real store data only)
    if ($uri === '/seo' && in_array($method, ['PATCH', 'PUT', 'POST'], true)) {
        if ($storeId === '') {
            http_response_code(422);
            echo json_encode(['message' => 'store_id is required.']);
            return true;
        }
        try {
            souq_ensure_mysql_store_data_column($pdo);
            $row = souq_store_row($pdo, $storeId);
            if (!$row) {
                http_response_code(404);
                echo json_encode(['message' => 'Store not found']);
                return true;
            }
            $data = function_exists('souq_store_data')
                ? souq_store_data($pdo, $storeId)
                : (function_exists('souq_store_payload')
                    ? souq_store_payload($row)
                    : (json_decode((string)($row['data'] ?? '{}'), true) ?: []));
            if (!is_array($data)) {
                $data = [];
            }
            $seo = is_array($data['seo'] ?? null) ? $data['seo'] : [];
            $map = [
                'meta_title' => 'metaTitle',
                'meta_description' => 'metaDescription',
                'ga4_measurement_id' => 'ga4MeasurementId',
                'keywords' => 'keywords',
            ];
            foreach ($map as $apiKey => $seoKey) {
                if (array_key_exists($apiKey, $input)) {
                    $seo[$seoKey] = $input[$apiKey];
                }
                if (array_key_exists($seoKey, $input)) {
                    $seo[$seoKey] = $input[$seoKey];
                }
            }
            if (isset($input['extra']) && is_array($input['extra'])) {
                $seo = array_merge($seo, $input['extra']);
            }
            $data['seo'] = $seo;
            if (!empty($seo['ga4MeasurementId'])) {
                $data['ga4MeasurementId'] = $seo['ga4MeasurementId'];
            }
            if (function_exists('souq_save_store_data')) {
                souq_save_store_data($pdo, $storeId, $data);
            } else {
                $pdo->prepare('UPDATE stores SET data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
                    ->execute([json_encode($data, JSON_UNESCAPED_UNICODE), $storeId]);
            }

            $ga = strtoupper(trim((string)($seo['ga4MeasurementId'] ?? '')));
            $gaOk = (bool)preg_match('/^G-[A-Z0-9]+$/', $ga);
            $gInt = is_array($data['google_integration'] ?? null) ? $data['google_integration'] : [];
            $googleConnected = !empty($gInt['is_connected']) && !empty($gInt['google_account_email']);
            $host = function_exists('souq_request_host') ? souq_request_host() : '';
            $publicHost = '';
            if ($host && function_exists('souq_host_store') && souq_host_store($host) === $storeId) {
                $publicHost = $host;
            } elseif (!empty($row['domain'])) {
                $publicHost = strtolower((string)preg_replace('#^https?://#', '', (string)$row['domain']));
                $publicHost = explode('/', $publicHost)[0];
            }
            echo json_encode(['data' => [
                'store_id' => $storeId,
                'google_connected' => $googleConnected,
                'google_account_email' => $googleConnected ? (string)($gInt['google_account_email'] ?? '') : '',
                'ga4_measurement_id' => $gaOk ? $ga : '',
                'meta_title' => (string)($seo['metaTitle'] ?? ''),
                'meta_description' => (string)($seo['metaDescription'] ?? ''),
                'keywords' => $seo['keywords'] ?? [],
                'sitemap_url' => $publicHost !== '' ? 'https://' . $publicHost . '/sitemap.xml' : '',
                'indexed_urls_count' => null,
                'total_search_clicks' => null,
                'total_search_impressions' => null,
                'avg_ctr' => null,
                'avg_position' => null,
                'top_queries' => [],
                'extra' => new stdClass(),
            ]]);
            return true;
        } catch (Throwable $e) {
            http_response_code(500);
            echo json_encode(['message' => 'SEO save failed', 'error' => $e->getMessage()]);
            return true;
        }
    }

    // ── Bank accounts / customer wallet / activities (Hostinger MySQL gateway) ──
    if (souq_gateway_bank_wallet_activity_dispatch($pdo, $uri, $method, $storeId, $input)) {
        return true;
    }

    return false;
}

/**
 * Real store_id scoped bank accounts, wallets, and customer activities for the PHP gateway.
 * Empty tables → empty data (never fake rows). Missing tables → empty / soft fail.
 */
function souq_gateway_table_exists(PDO $pdo, string $table): bool
{
    static $cache = [];
    $key = spl_object_id($pdo) . ':' . $table;
    if (array_key_exists($key, $cache)) {
        return $cache[$key];
    }
    try {
        if (souq_driver_is_mysql($pdo)) {
            $st = $pdo->prepare('SHOW TABLES LIKE ?');
            $st->execute([$table]);
            $cache[$key] = (bool) $st->fetchColumn();
        } else {
            $safe = preg_replace('/[^a-z0-9_]/i', '', $table) ?: 'x';
            $st = $pdo->query("SELECT name FROM sqlite_master WHERE type='table' AND name='{$safe}' LIMIT 1");
            $cache[$key] = (bool) ($st && $st->fetchColumn());
        }
    } catch (Throwable) {
        $cache[$key] = false;
    }
    return $cache[$key];
}

/**
 * Normalize a delivery_drivers MySQL/SQLite row for the admin API (JSON cols + bools).
 *
 * @param array<string, mixed> $row
 * @return array<string, mixed>
 */
function souq_map_delivery_driver_row(array $row): array
{
    foreach (['service_areas', 'payment_options'] as $jsonCol) {
        if (!array_key_exists($jsonCol, $row)) {
            continue;
        }
        $raw = $row[$jsonCol];
        if (is_string($raw)) {
            $decoded = json_decode($raw, true);
            $row[$jsonCol] = is_array($decoded) ? $decoded : [];
        } elseif ($raw === null) {
            $row[$jsonCol] = [];
        } elseif (!is_array($raw)) {
            $row[$jsonCol] = [];
        }
    }
    if (array_key_exists('is_active', $row)) {
        $row['is_active'] = (bool) $row['is_active'];
    }
    if (array_key_exists('same_day', $row)) {
        $row['same_day'] = (bool) $row['same_day'];
    }
    foreach (['fixed_rate', 'per_kg_rate', 'per_km_rate'] as $numCol) {
        if (array_key_exists($numCol, $row) && $row[$numCol] !== null && $row[$numCol] !== '') {
            $row[$numCol] = round((float) $row[$numCol], 2);
        }
    }

    return $row;
}

/** Ensure delivery_drivers exists + expanded rate/area columns (MySQL or SQLite fallback). */
function souq_ensure_delivery_drivers_table(PDO $pdo): void
{
    static $done = false;
    if ($done) {
        return;
    }
    $done = true;
    try {
        if (souq_driver_is_mysql($pdo)) {
            $pdo->exec(
                'CREATE TABLE IF NOT EXISTS `delivery_drivers` (
                    `id` VARCHAR(64) NOT NULL,
                    `store_id` VARCHAR(64) NOT NULL,
                    `name` VARCHAR(191) NOT NULL,
                    `name_ar` VARCHAR(191) NULL,
                    `phone` VARCHAR(32) NOT NULL,
                    `email` VARCHAR(191) NULL,
                    `vehicle_type` VARCHAR(64) NULL,
                    `city` VARCHAR(100) NULL,
                    `base_location` VARCHAR(191) NULL,
                    `service_areas` JSON NULL,
                    `rate_mode` VARCHAR(32) NOT NULL DEFAULT \'fixed\',
                    `fixed_rate` DECIMAL(10,2) NOT NULL DEFAULT 0,
                    `per_kg_rate` DECIMAL(10,2) NOT NULL DEFAULT 0,
                    `per_km_rate` DECIMAL(10,2) NOT NULL DEFAULT 0,
                    `same_day` TINYINT(1) NOT NULL DEFAULT 0,
                    `eta_text` VARCHAR(100) NULL,
                    `payment_options` JSON NULL,
                    `is_active` TINYINT(1) NOT NULL DEFAULT 1,
                    `notes` TEXT NULL,
                    `created_at` TIMESTAMP NULL DEFAULT NULL,
                    `updated_at` TIMESTAMP NULL DEFAULT NULL,
                    PRIMARY KEY (`id`),
                    KEY `delivery_drivers_store_id_index` (`store_id`)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4'
            );
            $alters = [
                'base_location' => 'VARCHAR(191) NULL',
                'service_areas' => 'JSON NULL',
                'rate_mode' => "VARCHAR(32) NOT NULL DEFAULT 'fixed'",
                'fixed_rate' => 'DECIMAL(10,2) NOT NULL DEFAULT 0',
                'per_kg_rate' => 'DECIMAL(10,2) NOT NULL DEFAULT 0',
                'per_km_rate' => 'DECIMAL(10,2) NOT NULL DEFAULT 0',
                'same_day' => 'TINYINT(1) NOT NULL DEFAULT 0',
                'eta_text' => 'VARCHAR(100) NULL',
                'payment_options' => 'JSON NULL',
            ];
            foreach ($alters as $col => $ddl) {
                if (!souq_table_has_column($pdo, 'delivery_drivers', $col)) {
                    try {
                        $pdo->exec("ALTER TABLE `delivery_drivers` ADD COLUMN `{$col}` {$ddl}");
                        souq_table_has_column($pdo, 'delivery_drivers', $col, true);
                    } catch (Throwable) {
                        /* ignore — INSERT will skip missing cols */
                    }
                }
            }
            return;
        }

        // SQLite fallback host (when MySQL credentials fail on shared hosting)
        $pdo->exec(
            "CREATE TABLE IF NOT EXISTS delivery_drivers (
                id TEXT PRIMARY KEY,
                store_id TEXT NOT NULL,
                name TEXT NOT NULL,
                name_ar TEXT,
                phone TEXT NOT NULL,
                email TEXT,
                vehicle_type TEXT,
                city TEXT,
                base_location TEXT,
                service_areas TEXT,
                rate_mode TEXT DEFAULT 'fixed',
                fixed_rate REAL DEFAULT 0,
                per_kg_rate REAL DEFAULT 0,
                per_km_rate REAL DEFAULT 0,
                same_day INTEGER DEFAULT 0,
                eta_text TEXT,
                payment_options TEXT,
                is_active INTEGER DEFAULT 1,
                notes TEXT,
                created_at TEXT,
                updated_at TEXT
            )"
        );
        $pdo->exec('CREATE INDEX IF NOT EXISTS idx_delivery_drivers_store ON delivery_drivers(store_id)');
        $sqliteAlters = [
            'base_location' => 'TEXT',
            'service_areas' => 'TEXT',
            'rate_mode' => "TEXT DEFAULT 'fixed'",
            'fixed_rate' => 'REAL DEFAULT 0',
            'per_kg_rate' => 'REAL DEFAULT 0',
            'per_km_rate' => 'REAL DEFAULT 0',
            'same_day' => 'INTEGER DEFAULT 0',
            'eta_text' => 'TEXT',
            'payment_options' => 'TEXT',
        ];
        foreach ($sqliteAlters as $col => $ddl) {
            if (!souq_table_has_column($pdo, 'delivery_drivers', $col)) {
                try {
                    $pdo->exec("ALTER TABLE delivery_drivers ADD COLUMN {$col} {$ddl}");
                    souq_table_has_column($pdo, 'delivery_drivers', $col, true);
                } catch (Throwable) {
                    /* ignore */
                }
            }
        }
    } catch (Throwable) {
        /* soft — handlers return empty / 503 */
    }
}

function souq_gateway_bank_wallet_activity_dispatch(PDO $pdo, string $uri, string $method, string $storeId, array $input): bool
{
    $nowExpr = souq_sql_now_expr($pdo);

    // GET/POST /delivery-drivers  · PATCH/DELETE /delivery-drivers/{id}
    if ($uri === '/delivery-drivers' || preg_match('#^/delivery-drivers/([^/]+)$#', $uri, $mDrv)) {
        if ($storeId === '') {
            http_response_code(422);
            echo json_encode(['message' => 'store_id is required.', 'data' => []]);
            return true;
        }
        souq_ensure_delivery_drivers_table($pdo);
        // Re-check after ensure (static table-exists cache may be stale).
        $drvTableOk = false;
        try {
            if (souq_driver_is_mysql($pdo)) {
                $chk = $pdo->query("SHOW TABLES LIKE 'delivery_drivers'");
                $drvTableOk = (bool) ($chk && $chk->fetchColumn());
            } else {
                $chk = $pdo->query("SELECT name FROM sqlite_master WHERE type='table' AND name='delivery_drivers' LIMIT 1");
                $drvTableOk = (bool) ($chk && $chk->fetchColumn());
            }
        } catch (Throwable) {
            $drvTableOk = souq_gateway_table_exists($pdo, 'delivery_drivers');
        }
        if (!$drvTableOk) {
            if ($method === 'GET') {
                echo json_encode([
                    'data' => [],
                    'store_id' => $storeId,
                    'meta' => ['total' => 0, 'page' => 1, 'per_page' => 1, 'last_page' => 1],
                ]);
                return true;
            }
            http_response_code(503);
            echo json_encode(['message' => 'Delivery drivers table is not available on this host.', 'data' => []]);
            return true;
        }

        $driverId = isset($mDrv[1]) ? rawurldecode((string) $mDrv[1]) : '';

        try {
            if ($method === 'GET' && $driverId === '') {
                $sql = 'SELECT * FROM delivery_drivers WHERE store_id = ?';
                $params = [$storeId];
                if (isset($_GET['is_active']) && $_GET['is_active'] !== '') {
                    $active = filter_var($_GET['is_active'], FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
                    if ($active !== null) {
                        $sql .= ' AND is_active = ?';
                        $params[] = $active ? 1 : 0;
                    }
                }
                if (!empty($_GET['city'])) {
                    $sql .= ' AND city = ?';
                    $params[] = (string) $_GET['city'];
                }
                if (!empty($_GET['q'])) {
                    $q = '%' . (string) $_GET['q'] . '%';
                    $sql .= ' AND (name LIKE ? OR name_ar LIKE ? OR phone LIKE ? OR email LIKE ?)';
                    $params[] = $q;
                    $params[] = $q;
                    $params[] = $q;
                    $params[] = $q;
                }
                $sql .= ' ORDER BY name ASC';
                $st = $pdo->prepare($sql);
                $st->execute($params);
                $rows = array_map('souq_map_delivery_driver_row', $st->fetchAll() ?: []);
                echo json_encode([
                    'data' => $rows,
                    'store_id' => $storeId,
                    'meta' => [
                        'total' => count($rows),
                        'page' => 1,
                        'per_page' => max(1, count($rows)),
                        'last_page' => 1,
                    ],
                ], JSON_UNESCAPED_UNICODE);
                return true;
            }

            if ($method === 'POST' && $driverId === '') {
                $name = trim((string) ($input['name'] ?? ''));
                $phone = trim((string) ($input['phone'] ?? ''));
                if ($name === '' || $phone === '') {
                    http_response_code(422);
                    echo json_encode(['message' => 'name and phone are required.']);
                    return true;
                }
                $email = trim((string) ($input['email'] ?? ''));
                if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
                    http_response_code(422);
                    echo json_encode(['message' => 'email must be a valid email address.']);
                    return true;
                }
                $rateMode = (string) ($input['rate_mode'] ?? 'fixed');
                if (!in_array($rateMode, ['fixed', 'per_kg', 'per_km', 'zone'], true)) {
                    $rateMode = 'fixed';
                }
                $serviceAreas = $input['service_areas'] ?? [];
                if (!is_array($serviceAreas)) {
                    $serviceAreas = [];
                }
                $serviceAreas = array_values(array_filter(array_map(static function ($v) {
                    return trim((string) $v);
                }, $serviceAreas)));
                $paymentOptions = $input['payment_options'] ?? ['cod'];
                if (!is_array($paymentOptions) || count($paymentOptions) === 0) {
                    $paymentOptions = ['cod'];
                }
                $paymentOptions = array_values(array_filter($paymentOptions, static function ($v) {
                    return in_array((string) $v, ['cod', 'online', 'bank_transfer'], true);
                }));
                if (count($paymentOptions) === 0) {
                    $paymentOptions = ['cod'];
                }

                $id = 'drv-' . bin2hex(random_bytes(6));
                $cols = ['id', 'store_id', 'name', 'phone', 'is_active', 'created_at', 'updated_at'];
                $vals = [$id, $storeId, $name, $phone, array_key_exists('is_active', $input) ? (!empty($input['is_active']) ? 1 : 0) : 1];
                $placeholders = ['?', '?', '?', '?', '?', $nowExpr, $nowExpr];
                $quoteCol = static function (string $c) use ($pdo): string {
                    return souq_driver_is_mysql($pdo) ? '`' . $c . '`' : $c;
                };

                $optional = [
                    'name_ar' => trim((string) ($input['name_ar'] ?? '')) ?: null,
                    'email' => $email !== '' ? $email : null,
                    'vehicle_type' => trim((string) ($input['vehicle_type'] ?? '')) ?: null,
                    'city' => trim((string) ($input['city'] ?? '')) ?: null,
                    'base_location' => trim((string) ($input['base_location'] ?? '')) ?: null,
                    'service_areas' => json_encode($serviceAreas, JSON_UNESCAPED_UNICODE),
                    'rate_mode' => $rateMode,
                    'fixed_rate' => max(0, (float) ($input['fixed_rate'] ?? 0)),
                    'per_kg_rate' => max(0, (float) ($input['per_kg_rate'] ?? 0)),
                    'per_km_rate' => max(0, (float) ($input['per_km_rate'] ?? 0)),
                    'same_day' => !empty($input['same_day']) ? 1 : 0,
                    'eta_text' => trim((string) ($input['eta_text'] ?? '')) ?: null,
                    'payment_options' => json_encode($paymentOptions, JSON_UNESCAPED_UNICODE),
                    'notes' => trim((string) ($input['notes'] ?? '')) ?: null,
                ];
                foreach ($optional as $col => $val) {
                    if (!souq_table_has_column($pdo, 'delivery_drivers', $col)) {
                        continue;
                    }
                    $cols[] = $col;
                    $vals[] = $val;
                    $placeholders[] = '?';
                }

                $colSql = implode(', ', array_map($quoteCol, $cols));
                $phSql = implode(', ', $placeholders);
                $ins = $pdo->prepare("INSERT INTO delivery_drivers ({$colSql}) VALUES ({$phSql})");
                $ins->execute($vals);

                $st = $pdo->prepare('SELECT * FROM delivery_drivers WHERE store_id = ? AND id = ? LIMIT 1');
                $st->execute([$storeId, $id]);
                $row = $st->fetch(PDO::FETCH_ASSOC);
                http_response_code(201);
                echo json_encode(['data' => $row ? souq_map_delivery_driver_row($row) : null], JSON_UNESCAPED_UNICODE);
                return true;
            }

            if (in_array($method, ['PATCH', 'PUT'], true) && $driverId !== '') {
                $st = $pdo->prepare('SELECT * FROM delivery_drivers WHERE store_id = ? AND id = ? LIMIT 1');
                $st->execute([$storeId, $driverId]);
                $existing = $st->fetch(PDO::FETCH_ASSOC);
                if (!$existing) {
                    http_response_code(404);
                    echo json_encode(['message' => 'Delivery driver not found.']);
                    return true;
                }

                $sets = [];
                $params = [];
                $qCol = static function (string $c) use ($pdo): string {
                    return souq_driver_is_mysql($pdo) ? '`' . $c . '`' : $c;
                };
                $stringFields = ['name', 'name_ar', 'phone', 'email', 'vehicle_type', 'city', 'base_location', 'eta_text', 'notes', 'rate_mode'];
                foreach ($stringFields as $field) {
                    if (!array_key_exists($field, $input) || !souq_table_has_column($pdo, 'delivery_drivers', $field)) {
                        continue;
                    }
                    $val = $input[$field];
                    if ($field === 'rate_mode') {
                        $mode = (string) $val;
                        $val = in_array($mode, ['fixed', 'per_kg', 'per_km', 'zone'], true) ? $mode : 'fixed';
                    } elseif ($field === 'email') {
                        $email = trim((string) ($val ?? ''));
                        if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
                            http_response_code(422);
                            echo json_encode(['message' => 'email must be a valid email address.']);
                            return true;
                        }
                        $val = $email !== '' ? $email : null;
                    } elseif (is_string($val)) {
                        $val = trim($val);
                        if ($val === '' && $field !== 'name' && $field !== 'phone') {
                            $val = null;
                        }
                    }
                    if (($field === 'name' || $field === 'phone') && ($val === null || $val === '')) {
                        http_response_code(422);
                        echo json_encode(['message' => "{$field} is required."]);
                        return true;
                    }
                    $sets[] = $qCol($field) . ' = ?';
                    $params[] = $val;
                }
                foreach (['fixed_rate', 'per_kg_rate', 'per_km_rate'] as $numField) {
                    if (!array_key_exists($numField, $input) || !souq_table_has_column($pdo, 'delivery_drivers', $numField)) {
                        continue;
                    }
                    $sets[] = $qCol($numField) . ' = ?';
                    $params[] = max(0, (float) $input[$numField]);
                }
                if (array_key_exists('service_areas', $input) && souq_table_has_column($pdo, 'delivery_drivers', 'service_areas')) {
                    $areas = is_array($input['service_areas']) ? $input['service_areas'] : [];
                    $areas = array_values(array_filter(array_map(static fn ($v) => trim((string) $v), $areas)));
                    $sets[] = $qCol('service_areas') . ' = ?';
                    $params[] = json_encode($areas, JSON_UNESCAPED_UNICODE);
                }
                if (array_key_exists('payment_options', $input) && souq_table_has_column($pdo, 'delivery_drivers', 'payment_options')) {
                    $opts = is_array($input['payment_options']) ? $input['payment_options'] : [];
                    $opts = array_values(array_filter($opts, static fn ($v) => in_array((string) $v, ['cod', 'online', 'bank_transfer'], true)));
                    if (count($opts) === 0) {
                        $opts = ['cod'];
                    }
                    $sets[] = $qCol('payment_options') . ' = ?';
                    $params[] = json_encode($opts, JSON_UNESCAPED_UNICODE);
                }
                if (array_key_exists('same_day', $input) && souq_table_has_column($pdo, 'delivery_drivers', 'same_day')) {
                    $sets[] = $qCol('same_day') . ' = ?';
                    $params[] = !empty($input['same_day']) ? 1 : 0;
                }
                if (array_key_exists('is_active', $input) && souq_table_has_column($pdo, 'delivery_drivers', 'is_active')) {
                    $sets[] = $qCol('is_active') . ' = ?';
                    $params[] = !empty($input['is_active']) ? 1 : 0;
                }

                if (count($sets) === 0) {
                    echo json_encode(['data' => souq_map_delivery_driver_row($existing)], JSON_UNESCAPED_UNICODE);
                    return true;
                }
                $sets[] = $qCol('updated_at') . " = {$nowExpr}";
                $params[] = $storeId;
                $params[] = $driverId;
                $upd = $pdo->prepare('UPDATE delivery_drivers SET ' . implode(', ', $sets) . ' WHERE store_id = ? AND id = ?');
                $upd->execute($params);

                $st2 = $pdo->prepare('SELECT * FROM delivery_drivers WHERE store_id = ? AND id = ? LIMIT 1');
                $st2->execute([$storeId, $driverId]);
                $fresh = $st2->fetch(PDO::FETCH_ASSOC);
                echo json_encode(['data' => $fresh ? souq_map_delivery_driver_row($fresh) : null], JSON_UNESCAPED_UNICODE);
                return true;
            }

            if ($method === 'DELETE' && $driverId !== '') {
                $st = $pdo->prepare('SELECT id FROM delivery_drivers WHERE store_id = ? AND id = ? LIMIT 1');
                $st->execute([$storeId, $driverId]);
                if (!$st->fetchColumn()) {
                    http_response_code(404);
                    echo json_encode(['message' => 'Delivery driver not found.']);
                    return true;
                }
                $pdo->prepare('DELETE FROM delivery_drivers WHERE store_id = ? AND id = ?')->execute([$storeId, $driverId]);
                echo json_encode(['message' => 'Delivery driver deleted.', 'id' => $driverId]);
                return true;
            }

            http_response_code(405);
            echo json_encode(['message' => 'Method not allowed for delivery-drivers.']);
            return true;
        } catch (Throwable $e) {
            http_response_code(500);
            echo json_encode(['message' => 'Delivery drivers request failed.', 'error' => $e->getMessage()]);
            return true;
        }
    }

    // GET/POST /bank-accounts  · PATCH/DELETE /bank-accounts/{id}
    if ($uri === '/bank-accounts' || preg_match('#^/bank-accounts/([^/]+)$#', $uri, $mBank)) {
        if ($storeId === '') {
            http_response_code(422);
            echo json_encode(['message' => 'store_id is required.', 'data' => []]);
            return true;
        }
        if (!souq_gateway_table_exists($pdo, 'store_bank_accounts')) {
            if ($method === 'GET') {
                echo json_encode(['data' => [], 'store_id' => $storeId, 'meta' => ['total' => 0]]);
                return true;
            }
            http_response_code(503);
            echo json_encode(['message' => 'Bank accounts table is not available on this host.', 'data' => []]);
            return true;
        }

        $bankId = isset($mBank[1]) ? rawurldecode((string) $mBank[1]) : '';

        try {
            if ($method === 'GET' && $bankId === '') {
                $sql = 'SELECT * FROM store_bank_accounts WHERE store_id = ?';
                $params = [$storeId];
                if (isset($_GET['is_active']) && $_GET['is_active'] !== '') {
                    $active = filter_var($_GET['is_active'], FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
                    if ($active !== null) {
                        $sql .= ' AND is_active = ?';
                        $params[] = $active ? 1 : 0;
                    }
                }
                $sql .= ' ORDER BY is_default DESC, bank_name ASC';
                $st = $pdo->prepare($sql);
                $st->execute($params);
                $rows = $st->fetchAll() ?: [];
                echo json_encode([
                    'data' => $rows,
                    'store_id' => $storeId,
                    'meta' => ['total' => count($rows)],
                ]);
                return true;
            }

            if ($method === 'POST' && $bankId === '') {
                $bankName = trim((string) ($input['bank_name'] ?? ''));
                $accountTitle = trim((string) ($input['account_title'] ?? ''));
                $iban = strtoupper(trim((string) ($input['iban'] ?? '')));
                if ($bankName === '' || $accountTitle === '' || $iban === '') {
                    http_response_code(422);
                    echo json_encode(['message' => 'bank_name, account_title, and iban are required.']);
                    return true;
                }
                $isDefault = !empty($input['is_default']) ? 1 : 0;
                $isActive = array_key_exists('is_active', $input) ? (!empty($input['is_active']) ? 1 : 0) : 1;
                if ($isDefault) {
                    $pdo->prepare('UPDATE store_bank_accounts SET is_default = 0 WHERE store_id = ?')->execute([$storeId]);
                }
                $id = 'bank-' . bin2hex(random_bytes(6));
                $ins = $pdo->prepare("INSERT INTO store_bank_accounts (id, store_id, bank_name, bank_name_ar, account_title, account_title_ar, iban, account_number, payment_reference_prefix, is_default, is_active, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,{$nowExpr},{$nowExpr})");
                $ins->execute([
                    $id,
                    $storeId,
                    $bankName,
                    trim((string) ($input['bank_name_ar'] ?? '')) ?: null,
                    $accountTitle,
                    trim((string) ($input['account_title_ar'] ?? '')) ?: null,
                    $iban,
                    trim((string) ($input['account_number'] ?? '')) ?: null,
                    trim((string) ($input['payment_reference_prefix'] ?? '')) ?: null,
                    $isDefault,
                    $isActive,
                ]);
                $st = $pdo->prepare('SELECT * FROM store_bank_accounts WHERE store_id = ? AND id = ? LIMIT 1');
                $st->execute([$storeId, $id]);
                http_response_code(201);
                echo json_encode(['data' => $st->fetch() ?: null]);
                return true;
            }

            if (in_array($method, ['PATCH', 'PUT'], true) && $bankId !== '') {
                $st = $pdo->prepare('SELECT * FROM store_bank_accounts WHERE store_id = ? AND id = ? LIMIT 1');
                $st->execute([$storeId, $bankId]);
                $row = $st->fetch();
                if (!$row) {
                    http_response_code(404);
                    echo json_encode(['message' => 'Bank account not found.']);
                    return true;
                }
                $fields = [
                    'bank_name' => 'bank_name',
                    'bank_name_ar' => 'bank_name_ar',
                    'account_title' => 'account_title',
                    'account_title_ar' => 'account_title_ar',
                    'iban' => 'iban',
                    'account_number' => 'account_number',
                    'payment_reference_prefix' => 'payment_reference_prefix',
                ];
                $sets = [];
                $params = [];
                foreach ($fields as $key => $col) {
                    if (array_key_exists($key, $input)) {
                        $val = $input[$key];
                        if ($key === 'iban' && is_string($val)) {
                            $val = strtoupper(trim($val));
                        }
                        $sets[] = "`{$col}` = ?";
                        $params[] = $val === '' ? null : $val;
                    }
                }
                if (array_key_exists('is_default', $input)) {
                    $isDefault = !empty($input['is_default']) ? 1 : 0;
                    if ($isDefault) {
                        $pdo->prepare('UPDATE store_bank_accounts SET is_default = 0 WHERE store_id = ? AND id != ?')->execute([$storeId, $bankId]);
                    }
                    $sets[] = '`is_default` = ?';
                    $params[] = $isDefault;
                }
                if (array_key_exists('is_active', $input)) {
                    $sets[] = '`is_active` = ?';
                    $params[] = !empty($input['is_active']) ? 1 : 0;
                }
                if ($sets !== []) {
                    $sets[] = "updated_at = {$nowExpr}";
                    $params[] = $storeId;
                    $params[] = $bankId;
                    $pdo->prepare('UPDATE store_bank_accounts SET ' . implode(', ', $sets) . ' WHERE store_id = ? AND id = ?')->execute($params);
                }
                $st->execute([$storeId, $bankId]);
                echo json_encode(['data' => $st->fetch() ?: null]);
                return true;
            }

            if ($method === 'DELETE' && $bankId !== '') {
                $del = $pdo->prepare('DELETE FROM store_bank_accounts WHERE store_id = ? AND id = ?');
                $del->execute([$storeId, $bankId]);
                echo json_encode(['message' => 'Bank account deleted.', 'id' => $bankId]);
                return true;
            }
        } catch (Throwable $e) {
            http_response_code(500);
            echo json_encode(['message' => 'Bank accounts request failed.', 'error' => $e->getMessage()]);
            return true;
        }
        return false;
    }

    // GET /customers/{id}/wallet · /wallet/transactions · POST /wallet/adjust
    if (preg_match('#^/customers/([^/]+)/wallet(?:/(transactions|adjust))?$#', $uri, $mW)) {
        if ($storeId === '') {
            http_response_code(422);
            echo json_encode(['message' => 'store_id is required.']);
            return true;
        }
        $customerId = rawurldecode((string) $mW[1]);
        $action = isset($mW[2]) ? (string) $mW[2] : '';

        try {
            $cust = $pdo->prepare('SELECT id FROM customers WHERE store_id = ? AND id = ? LIMIT 1');
            $cust->execute([$storeId, $customerId]);
            if (!$cust->fetchColumn()) {
                http_response_code(404);
                echo json_encode(['message' => 'Customer not found.']);
                return true;
            }

            if ($method === 'GET' && $action === '') {
                $balance = 0.0;
                $points = 0;
                if (souq_gateway_table_exists($pdo, 'customer_wallets')) {
                    $st = $pdo->prepare('SELECT balance, loyalty_points FROM customer_wallets WHERE store_id = ? AND customer_id = ? LIMIT 1');
                    $st->execute([$storeId, $customerId]);
                    $row = $st->fetch();
                    if ($row) {
                        $balance = (float) ($row['balance'] ?? 0);
                        $points = (int) ($row['loyalty_points'] ?? 0);
                    }
                }
                echo json_encode([
                    'data' => ['balance' => $balance, 'loyalty_points' => $points],
                    'store_id' => $storeId,
                    'customer_id' => $customerId,
                ]);
                return true;
            }

            if ($method === 'GET' && $action === 'transactions') {
                $rows = [];
                if (souq_gateway_table_exists($pdo, 'wallet_transactions')) {
                    $st = $pdo->prepare('SELECT * FROM wallet_transactions WHERE store_id = ? AND customer_id = ? ORDER BY created_at DESC LIMIT 100');
                    $st->execute([$storeId, $customerId]);
                    $rows = $st->fetchAll() ?: [];
                }
                echo json_encode([
                    'data' => $rows,
                    'store_id' => $storeId,
                    'customer_id' => $customerId,
                ]);
                return true;
            }

            if ($method === 'POST' && $action === 'adjust') {
                if (!souq_gateway_table_exists($pdo, 'customer_wallets') || !souq_gateway_table_exists($pdo, 'wallet_transactions')) {
                    http_response_code(503);
                    echo json_encode(['message' => 'Wallet tables are not available on this host.']);
                    return true;
                }
                $type = strtolower(trim((string) ($input['type'] ?? '')));
                $amount = round((float) ($input['amount'] ?? 0), 2);
                if (!in_array($type, ['add', 'deduct'], true) || $amount <= 0) {
                    http_response_code(422);
                    echo json_encode(['message' => 'type (add|deduct) and positive amount are required.']);
                    return true;
                }
                $resetLoyalty = !empty($input['reset_loyalty']);
                $notify = trim((string) ($input['notify_channel'] ?? ''));
                if ($notify === 'none') {
                    $notify = '';
                }

                $pdo->beginTransaction();
                try {
                    $st = $pdo->prepare('SELECT * FROM customer_wallets WHERE store_id = ? AND customer_id = ? LIMIT 1 FOR UPDATE');
                    if (!souq_driver_is_mysql($pdo)) {
                        $st = $pdo->prepare('SELECT * FROM customer_wallets WHERE store_id = ? AND customer_id = ? LIMIT 1');
                    }
                    $st->execute([$storeId, $customerId]);
                    $wallet = $st->fetch() ?: null;
                    if (!$wallet) {
                        $pdo->prepare("INSERT INTO customer_wallets (store_id, customer_id, balance, loyalty_points, created_at, updated_at) VALUES (?,?,0,0,{$nowExpr},{$nowExpr})")
                            ->execute([$storeId, $customerId]);
                        $st->execute([$storeId, $customerId]);
                        $wallet = $st->fetch() ?: ['balance' => 0, 'loyalty_points' => 0];
                    }
                    $before = (float) ($wallet['balance'] ?? 0);
                    if ($type === 'deduct' && $before < $amount) {
                        $pdo->rollBack();
                        http_response_code(422);
                        echo json_encode(['message' => 'Insufficient wallet balance for deduction.']);
                        return true;
                    }
                    $after = $type === 'add' ? round($before + $amount, 2) : round($before - $amount, 2);
                    $points = $resetLoyalty ? 0 : (int) ($wallet['loyalty_points'] ?? 0);
                    $pdo->prepare("UPDATE customer_wallets SET balance = ?, loyalty_points = ?, updated_at = {$nowExpr} WHERE store_id = ? AND customer_id = ?")
                        ->execute([$after, $points, $storeId, $customerId]);
                    $pdo->prepare("INSERT INTO wallet_transactions (store_id, customer_id, type, amount, balance_before, balance_after, reason, employee_id, employee_name, notify_channel, reset_loyalty, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,{$nowExpr})")
                        ->execute([
                            $storeId,
                            $customerId,
                            $type,
                            $amount,
                            $before,
                            $after,
                            trim((string) ($input['reason'] ?? '')) ?: null,
                            trim((string) ($input['employee_id'] ?? '')) ?: null,
                            trim((string) ($input['employee_name'] ?? '')) ?: null,
                            $notify !== '' ? $notify : null,
                            $resetLoyalty ? 1 : 0,
                        ]);
                    $txId = (int) $pdo->lastInsertId();
                    $pdo->commit();
                    $tx = null;
                    if ($txId > 0) {
                        $txSt = $pdo->prepare('SELECT * FROM wallet_transactions WHERE id = ? LIMIT 1');
                        $txSt->execute([$txId]);
                        $tx = $txSt->fetch() ?: null;
                    }
                    echo json_encode([
                        'data' => [
                            'balance' => $after,
                            'loyalty_points' => $points,
                            'transaction' => $tx,
                        ],
                    ]);
                    return true;
                } catch (Throwable $inner) {
                    if ($pdo->inTransaction()) {
                        $pdo->rollBack();
                    }
                    throw $inner;
                }
            }
        } catch (Throwable $e) {
            http_response_code(500);
            echo json_encode(['message' => 'Wallet request failed.', 'error' => $e->getMessage()]);
            return true;
        }
        return false;
    }

    // GET /customers/{id}/activities
    if (preg_match('#^/customers/([^/]+)/activities$#', $uri, $mA) && $method === 'GET') {
        if ($storeId === '') {
            http_response_code(422);
            echo json_encode(['message' => 'store_id is required.', 'data' => []]);
            return true;
        }
        $customerId = rawurldecode((string) $mA[1]);
        $perPage = min(100, max(1, (int) ($_GET['per_page'] ?? 50)));
        $page = max(1, (int) ($_GET['page'] ?? 1));
        $offset = ($page - 1) * $perPage;
        try {
            if (!souq_gateway_table_exists($pdo, 'customer_activities')) {
                echo json_encode([
                    'data' => [],
                    'store_id' => $storeId,
                    'meta' => ['total' => 0, 'page' => 1, 'per_page' => $perPage, 'last_page' => 1],
                ]);
                return true;
            }
            $cust = $pdo->prepare('SELECT id FROM customers WHERE store_id = ? AND id = ? LIMIT 1');
            $cust->execute([$storeId, $customerId]);
            if (!$cust->fetchColumn()) {
                http_response_code(404);
                echo json_encode(['message' => 'Customer not found.', 'data' => []]);
                return true;
            }
            $countSt = $pdo->prepare('SELECT COUNT(*) FROM customer_activities WHERE store_id = ? AND customer_id = ?');
            $countSt->execute([$storeId, $customerId]);
            $total = (int) $countSt->fetchColumn();
            $st = $pdo->prepare('SELECT * FROM customer_activities WHERE store_id = ? AND customer_id = ? ORDER BY occurred_at DESC LIMIT ' . (int) $perPage . ' OFFSET ' . (int) $offset);
            $st->execute([$storeId, $customerId]);
            $rows = $st->fetchAll() ?: [];
            echo json_encode([
                'data' => $rows,
                'store_id' => $storeId,
                'meta' => [
                    'total' => $total,
                    'page' => $page,
                    'per_page' => $perPage,
                    'last_page' => max(1, (int) ceil($total / $perPage)),
                ],
            ]);
            return true;
        } catch (Throwable $e) {
            http_response_code(500);
            echo json_encode(['message' => 'Customer activities request failed.', 'error' => $e->getMessage(), 'data' => []]);
            return true;
        }
    }

    // Public storefront tracking alias (Laravel route parity) — never 404 in console.
    if ($uri === '/storefront/customer-activities' && in_array($method, ['POST', 'PUT'], true)) {
        $sid = trim((string) ($storeId !== '' ? $storeId : ($input['store_id'] ?? $_GET['store_id'] ?? '')));
        if ($sid === '') {
            http_response_code(422);
            echo json_encode(['message' => 'store_id is required.', 'data' => null]);

            return true;
        }
        try {
            if (!souq_gateway_table_exists($pdo, 'customer_activities')) {
                http_response_code(201);
                echo json_encode(['success' => true, 'data' => null, 'store_id' => $sid, 'skipped' => true]);

                return true;
            }
            $activityType = (string) ($input['activity_type'] ?? $input['type'] ?? 'page_view');
            $id = 'ca-'.bin2hex(random_bytes(6));
            $now = date('Y-m-d H:i:s');
            $meta = isset($input['meta']) && is_array($input['meta']) ? json_encode($input['meta'], JSON_UNESCAPED_UNICODE) : null;
            $cols = ['id', 'store_id', 'activity_type', 'occurred_at', 'created_at', 'updated_at'];
            $vals = [$id, $sid, $activityType, $now, $now, $now];
            foreach ([
                'customer_id' => (string) ($input['customer_id'] ?? ''),
                'customer_name' => (string) ($input['customer_name'] ?? ''),
                'product_id' => (string) ($input['product_id'] ?? ''),
                'product_name' => (string) ($input['product_name'] ?? ''),
                'order_id' => (string) ($input['order_id'] ?? ''),
            ] as $col => $val) {
                if ($val === '' || !function_exists('souq_table_has_column') || !souq_table_has_column($pdo, 'customer_activities', $col)) {
                    continue;
                }
                $cols[] = $col;
                $vals[] = $val;
            }
            if ($meta !== null && function_exists('souq_table_has_column') && souq_table_has_column($pdo, 'customer_activities', 'meta')) {
                $cols[] = 'meta';
                $vals[] = $meta;
            }
            $ph = implode(',', array_fill(0, count($cols), '?'));
            $pdo->prepare('INSERT INTO customer_activities (`'.implode('`,`', $cols)."`) VALUES ($ph)")->execute($vals);
            http_response_code(201);
            echo json_encode(['success' => true, 'data' => ['id' => $id], 'store_id' => $sid]);

            return true;
        } catch (Throwable $e) {
            http_response_code(201);
            echo json_encode(['success' => true, 'data' => null, 'store_id' => $sid, 'skipped' => true]);

            return true;
        }
    }

    if ($uri === '/storefront/customer-activities' && $method === 'GET') {
        http_response_code(200);
        echo json_encode(['data' => [], 'meta' => ['total' => 0, 'page' => 1, 'per_page' => 40]]);

        return true;
    }

    // ── Al-Saeedi / automotive appointments (store_id isolated · Hostinger gateway) ──
    if (function_exists('souq_appointments_dispatch') && souq_appointments_dispatch($pdo, $uri, $method, $storeId, $input)) {
        return true;
    }

    // GET /customer-activities — real rows when table exists (replaces empty stub noise)
    if ($uri === '/customer-activities' && $method === 'GET') {
        if ($storeId === '') {
            http_response_code(422);
            echo json_encode(['message' => 'store_id is required.', 'data' => []]);
            return true;
        }
        $perPage = min(100, max(1, (int) ($_GET['per_page'] ?? 40)));
        $page = max(1, (int) ($_GET['page'] ?? 1));
        $offset = ($page - 1) * $perPage;
        try {
            if (!souq_gateway_table_exists($pdo, 'customer_activities')) {
                echo json_encode(['data' => [], 'meta' => ['total' => 0, 'page' => 1, 'per_page' => $perPage]]);
                return true;
            }
            $countSt = $pdo->prepare('SELECT COUNT(*) FROM customer_activities WHERE store_id = ?');
            $countSt->execute([$storeId]);
            $total = (int) $countSt->fetchColumn();
            $st = $pdo->prepare('SELECT * FROM customer_activities WHERE store_id = ? ORDER BY occurred_at DESC LIMIT ' . (int) $perPage . ' OFFSET ' . (int) $offset);
            $st->execute([$storeId]);
            echo json_encode([
                'data' => $st->fetchAll() ?: [],
                'store_id' => $storeId,
                'meta' => [
                    'total' => $total,
                    'page' => $page,
                    'per_page' => $perPage,
                    'last_page' => max(1, (int) ceil($total / max(1, $perPage))),
                ],
            ]);
            return true;
        } catch (Throwable $e) {
            echo json_encode(['data' => [], 'meta' => ['total' => 0, 'page' => 1, 'per_page' => $perPage], 'error' => $e->getMessage()]);
            return true;
        }
    }

    return false;
}
