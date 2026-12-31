<?php

/**
 * Souq Point – Compliant WhatsApp Center API (Hostinger Dual-Path)
 * Enforces SOUQ_POINT_WHATSAPP_SERVICE_RULES.md:
 * - Official https://wa.me/ links ONLY (no auto-send, no unofficial APIs, no sessions/cookies/passwords)
 * - Strict multi-store store_id isolation + bound store session & role permission checks
 * - Customer marketing consent + Do Not Contact (Suppression) List enforcement
 * - Honest activity logging (link_opened / message_prepared / qr_generated — NEVER claiming sent/read)
 * - Repeat-contact detection & unusual usage alerts
 * - Zero mock/dummy data
 */

declare(strict_types=1);

function souq_wac_json(int $code, array $payload): bool
{
    http_response_code($code);
    if (!headers_sent()) {
        header('Content-Type: application/json; charset=utf-8');
    }
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

    return true;
}

function souq_wac_is_sqlite(PDO $pdo): bool
{
    return strtolower((string) $pdo->getAttribute(PDO::ATTR_DRIVER_NAME)) === 'sqlite';
}

function souq_wac_new_id(string $prefix): string
{
    return $prefix . '_' . bin2hex(random_bytes(8));
}

function souq_wac_table_exists(PDO $pdo, string $table): bool
{
    if (function_exists('souq_table_exists')) {
        return souq_table_exists($pdo, $table);
    }
    try {
        if (souq_wac_is_sqlite($pdo)) {
            $st = $pdo->prepare("SELECT name FROM sqlite_master WHERE type='table' AND name = ? LIMIT 1");
            $st->execute([$table]);

            return (bool) $st->fetchColumn();
        }
        $st = $pdo->prepare('SHOW TABLES LIKE ?');
        $st->execute([$table]);

        return (bool) $st->fetchColumn();
    } catch (Throwable) {
        return false;
    }
}

/** @return array<string, bool> */
function souq_wac_table_columns(PDO $pdo, string $table): array
{
    static $cache = [];
    $key = spl_object_id($pdo) . ':' . $table;
    if (isset($cache[$key])) {
        return $cache[$key];
    }
    $cols = [];
    try {
        if (souq_wac_is_sqlite($pdo)) {
            $st = $pdo->query('PRAGMA table_info(' . $table . ')');
            foreach ($st ? $st->fetchAll(PDO::FETCH_ASSOC) : [] as $row) {
                $name = (string) ($row['name'] ?? '');
                if ($name !== '') {
                    $cols[$name] = true;
                }
            }
        } else {
            $st = $pdo->query('SHOW COLUMNS FROM `' . str_replace('`', '', $table) . '`');
            foreach ($st ? $st->fetchAll(PDO::FETCH_ASSOC) : [] as $row) {
                $name = (string) ($row['Field'] ?? '');
                if ($name !== '') {
                    $cols[$name] = true;
                }
            }
        }
    } catch (Throwable) {
        $cols = [];
    }
    $cache[$key] = $cols;

    return $cols;
}

function souq_wac_ensure_tables(PDO $pdo): void
{
    static $doneMap = [];
    $pdoKey = spl_object_id($pdo);
    if (!empty($doneMap[$pdoKey])) {
        return;
    }

    $isSqlite = souq_wac_is_sqlite($pdo);
    $marker = __DIR__ . '/data/.wac_schema_v1';
    if (!$isSqlite && is_file($marker)) {
        $doneMap[$pdoKey] = true;

        return;
    }
    $engine = $isSqlite ? '' : ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4';

    $pdo->exec("CREATE TABLE IF NOT EXISTS whatsapp_center_settings (
        store_id VARCHAR(64) NOT NULL PRIMARY KEY,
        store_whatsapp_phone VARCHAR(32) NOT NULL DEFAULT '',
        default_country_code VARCHAR(8) NOT NULL DEFAULT '966',
        repeat_warning_hours INT NOT NULL DEFAULT 24,
        hourly_alert_threshold INT NOT NULL DEFAULT 20,
        require_marketing_consent TINYINT(1) NOT NULL DEFAULT 1,
        opt_out_footer_ar TEXT NULL,
        opt_out_footer_en TEXT NULL,
        updated_by VARCHAR(120) NULL,
        updated_at DATETIME NULL
    ){$engine}");

    $pdo->exec("CREATE TABLE IF NOT EXISTS whatsapp_center_templates (
        id VARCHAR(64) NOT NULL PRIMARY KEY,
        store_id VARCHAR(64) NOT NULL,
        title VARCHAR(160) NOT NULL,
        category VARCHAR(48) NOT NULL DEFAULT 'orders',
        language VARCHAR(12) NOT NULL DEFAULT 'ar',
        content TEXT NOT NULL,
        is_marketing TINYINT(1) NOT NULL DEFAULT 0,
        usage_count INT NOT NULL DEFAULT 0,
        created_by VARCHAR(120) NULL,
        created_at DATETIME NULL,
        updated_at DATETIME NULL
    ){$engine}");

    $pdo->exec("CREATE TABLE IF NOT EXISTS whatsapp_center_followups (
        id VARCHAR(64) NOT NULL PRIMARY KEY,
        store_id VARCHAR(64) NOT NULL,
        customer_id VARCHAR(64) NULL,
        customer_name VARCHAR(191) NOT NULL DEFAULT '',
        phone_normalized VARCHAR(32) NOT NULL DEFAULT '',
        order_id VARCHAR(64) NULL,
        order_number VARCHAR(64) NULL,
        followup_type VARCHAR(48) NOT NULL DEFAULT 'custom',
        details VARCHAR(255) NOT NULL DEFAULT '',
        amount DECIMAL(12,2) NULL,
        due_at DATETIME NULL,
        status VARCHAR(32) NOT NULL DEFAULT 'pending',
        notes TEXT NULL,
        created_by VARCHAR(120) NULL,
        created_at DATETIME NULL,
        updated_at DATETIME NULL
    ){$engine}");

    $pdo->exec("CREATE TABLE IF NOT EXISTS whatsapp_center_suppression (
        id VARCHAR(64) NOT NULL PRIMARY KEY,
        store_id VARCHAR(64) NOT NULL,
        phone_normalized VARCHAR(32) NOT NULL,
        customer_id VARCHAR(64) NULL,
        customer_name VARCHAR(191) NOT NULL DEFAULT '',
        reason VARCHAR(255) NOT NULL DEFAULT 'Customer opt-out',
        source VARCHAR(48) NOT NULL DEFAULT 'manual',
        added_by VARCHAR(120) NULL,
        created_at DATETIME NULL,
        UNIQUE (store_id, phone_normalized)
    ){$engine}");

    $pdo->exec("CREATE TABLE IF NOT EXISTS whatsapp_center_customer_meta (
        store_id VARCHAR(64) NOT NULL,
        phone_normalized VARCHAR(32) NOT NULL,
        customer_id VARCHAR(64) NULL,
        marketing_consent TINYINT(1) NOT NULL DEFAULT 0,
        consent_updated_at DATETIME NULL,
        tags_json TEXT NULL,
        notes TEXT NULL,
        updated_at DATETIME NULL,
        PRIMARY KEY (store_id, phone_normalized)
    ){$engine}");

    $pdo->exec("CREATE TABLE IF NOT EXISTS whatsapp_center_activity_logs (
        id VARCHAR(64) NOT NULL PRIMARY KEY,
        store_id VARCHAR(64) NOT NULL,
        event_type VARCHAR(48) NOT NULL DEFAULT 'link_opened',
        message_type VARCHAR(48) NOT NULL DEFAULT 'others',
        customer_id VARCHAR(64) NULL,
        customer_name VARCHAR(191) NOT NULL DEFAULT '',
        phone_normalized VARCHAR(32) NOT NULL DEFAULT '',
        order_id VARCHAR(64) NULL,
        order_number VARCHAR(64) NULL,
        template_id VARCHAR(64) NULL,
        message_preview VARCHAR(500) NOT NULL DEFAULT '',
        actor_id VARCHAR(64) NULL,
        actor_name VARCHAR(120) NULL,
        warning_triggered VARCHAR(120) NULL,
        created_at DATETIME NULL
    ){$engine}");

    if (!$isSqlite) {
        try {
            $pdo->exec('CREATE INDEX idx_wac_tpl_store ON whatsapp_center_templates (store_id, updated_at)');
        } catch (Throwable) {
        }
        try {
            $pdo->exec('CREATE INDEX idx_wac_fu_store ON whatsapp_center_followups (store_id, status, due_at)');
        } catch (Throwable) {
        }
        try {
            $pdo->exec('CREATE INDEX idx_wac_log_store_phone ON whatsapp_center_activity_logs (store_id, phone_normalized, created_at)');
        } catch (Throwable) {
        }
        try {
            $pdo->exec('CREATE INDEX idx_wac_log_store_created ON whatsapp_center_activity_logs (store_id, created_at)');
        } catch (Throwable) {
        }
        if (!is_dir(__DIR__ . '/data')) {
            @mkdir(__DIR__ . '/data', 0775, true);
        }
        @file_put_contents($marker, (string) time());
    }

    $doneMap[$pdoKey] = true;
}

function souq_wac_normalize_unicode_digits(string $text): string
{
    $arabic = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩', '۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
    $ascii = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

    return str_replace($arabic, $ascii, $text);
}

/**
 * Strictly validate & normalize a phone number for official https://wa.me/{digits}.
 * NEVER returns a fallback dummy number.
 * @return array{valid:bool,digits:string,formatted:string,error:?string}
 */
function souq_wac_normalize_phone(?string $raw, string $defaultCc = '966'): array
{
    $trimmed = trim((string) ($raw ?? ''));
    if ($trimmed === '') {
        return ['valid' => false, 'digits' => '', 'formatted' => '', 'error' => 'empty'];
    }
    $ascii = souq_wac_normalize_unicode_digits($trimmed);
    if (preg_match('/[a-zA-Z\x{0600}-\x{065F}\x{0670}-\x{06EF}\x{06FA}-\x{06FF}]/u', $ascii)) {
        return ['valid' => false, 'digits' => '', 'formatted' => '', 'error' => 'invalid_format'];
    }

    $digits = preg_replace('/\D+/', '', $ascii) ?? '';
    if ($digits === '') {
        return ['valid' => false, 'digits' => '', 'formatted' => '', 'error' => 'empty'];
    }
    $cc = preg_replace('/\D+/', '', souq_wac_normalize_unicode_digits($defaultCc)) ?: '966';

    if (str_starts_with($digits, '00')) {
        $digits = substr($digits, 2);
    }

    if ($cc === '966') {
        if (preg_match('/^05\d{8}$/', $digits)) {
            $digits = '966' . substr($digits, 1);
        } elseif (preg_match('/^5\d{8}$/', $digits)) {
            $digits = '966' . $digits;
        } elseif (preg_match('/^96605\d{8}$/', $digits)) {
            $digits = '966' . substr($digits, 4);
        }
    } elseif (str_starts_with($digits, '0') && strlen($digits) >= 9 && strlen($digits) <= 11) {
        $digits = $cc . substr($digits, 1);
    }

    if (str_starts_with($digits, '0')) {
        return ['valid' => false, 'digits' => '', 'formatted' => '', 'error' => 'invalid_format'];
    }
    $len = strlen($digits);
    if ($len < 8) {
        return ['valid' => false, 'digits' => '', 'formatted' => '', 'error' => 'too_short'];
    }
    if ($len > 15) {
        return ['valid' => false, 'digits' => '', 'formatted' => '', 'error' => 'too_long'];
    }
    if (str_starts_with($digits, '966') && !preg_match('/^9665\d{8}$/', $digits)) {
        return ['valid' => false, 'digits' => '', 'formatted' => '', 'error' => 'invalid_format'];
    }

    $formatted = preg_match('/^966(5\d)(\d{3})(\d{4})$/', $digits, $m)
        ? '+966 ' . $m[1] . ' ' . $m[2] . ' ' . $m[3]
        : '+' . $digits;

    return ['valid' => true, 'digits' => $digits, 'formatted' => $formatted, 'error' => null];
}

function souq_wac_passes_luhn(string $digits): bool
{
    $sum = 0;
    $alt = false;
    for ($i = strlen($digits) - 1; $i >= 0; $i--) {
        $n = (int) $digits[$i];
        if ($alt) {
            $n *= 2;
            if ($n > 9) {
                $n -= 9;
            }
        }
        $sum += $n;
        $alt = !$alt;
    }

    return ($sum % 10) === 0;
}

/** @return list<string> */
function souq_wac_detect_sensitive(string $text): array
{
    $normalized = souq_wac_normalize_unicode_digits($text);
    $found = [];
    if (preg_match('/(?:password|passwd|passcode|كلمة\s*المرور|الرقم\s*السري)\s*[:=：]\s*\S+/iu', $normalized)) {
        $found[] = 'password';
    }
    if (preg_match('/(?:otp|verification\s*code|رمز\s*التحقق|كود\s*التحقق)\s*[:=：]?\s*\d{4,8}\b/iu', $normalized)) {
        $found[] = 'otp_code';
    }
    if (preg_match('/\b(?:cvv|cvc|security\s*code)\s*[:=：]?\s*\d{3,4}\b/i', $normalized)) {
        $found[] = 'cvv';
    }
    if (preg_match('/\b(?:bearer\s+[A-Za-z0-9._-]{16,}|sk-[A-Za-z0-9_-]{16,}|AIza[0-9A-Za-z_-]{20,}|ghp_[0-9A-Za-z]{20,}|eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,})\b/', $normalized)) {
        $found[] = 'secret_token';
    }
    if (preg_match('/(?:session_id|set-cookie|cookie|auth_token|access_token)\s*[:=]\s*\S{8,}/i', $normalized)) {
        $found[] = 'session_cookie';
    }
    if (preg_match_all('/(?:\d[\s-]?){13,19}/', $normalized, $matches)) {
        foreach ($matches[0] as $cand) {
            $d = preg_replace('/\D+/', '', $cand) ?? '';
            if (strlen($d) >= 13 && strlen($d) <= 19 && preg_match('/^(?:4|5[1-5]|2[2-7]|3[47]|6(?:011|5))/', $d) && souq_wac_passes_luhn($d)) {
                $found[] = 'payment_card';
                break;
            }
        }
    }

    return array_values(array_unique($found));
}

function souq_wac_normalize_role(?string $role): string
{
    $r = strtolower(trim((string) $role));

    return match ($r) {
        'master_admin', 'superadmin', 'super_admin' => 'super_admin',
        'store_admin', 'admin', 'store_owner', 'owner', 'storeowner' => 'admin',
        'store_manager', 'manager' => 'manager',
        'marketing' => 'marketing',
        'sales' => 'sales',
        'store_staff', 'support' => 'support',
        'content' => 'content',
        'seo' => 'seo',
        'developer', 'dev' => 'developer',
        default => 'viewer',
    };
}

function souq_wac_can_operate(string $role): bool
{
    return in_array(souq_wac_normalize_role($role), ['super_admin', 'admin', 'manager', 'marketing', 'sales', 'support', 'content'], true);
}

function souq_wac_can_manage_settings(string $role): bool
{
    return in_array(souq_wac_normalize_role($role), ['super_admin', 'admin', 'manager'], true);
}

/** @return array<string, mixed> */
function souq_wac_get_settings(PDO $pdo, string $storeId): array
{
    souq_wac_ensure_tables($pdo);
    $st = $pdo->prepare('SELECT * FROM whatsapp_center_settings WHERE store_id = ? LIMIT 1');
    $st->execute([$storeId]);
    $row = $st->fetch(PDO::FETCH_ASSOC);

    $defaultOptOutAr = 'للإلغاء من رسائل العروض، يرجى الرد بكلمة: إيقاف.';
    $defaultOptOutEn = 'Reply STOP to opt out of promotional messages.';

    if (!is_array($row)) {
        return [
            'store_id' => $storeId,
            'store_whatsapp_phone' => '',
            'default_country_code' => '966',
            'repeat_warning_hours' => 24,
            'hourly_alert_threshold' => 20,
            'require_marketing_consent' => true,
            'opt_out_footer_ar' => $defaultOptOutAr,
            'opt_out_footer_en' => $defaultOptOutEn,
            'integration_mode' => 'official_wa_me_link',
            'updated_at' => null,
        ];
    }

    return [
        'store_id' => $storeId,
        'store_whatsapp_phone' => (string) ($row['store_whatsapp_phone'] ?? ''),
        'default_country_code' => (string) ($row['default_country_code'] ?? '966') ?: '966',
        'repeat_warning_hours' => max(1, min(168, (int) ($row['repeat_warning_hours'] ?? 24))),
        'hourly_alert_threshold' => max(5, min(200, (int) ($row['hourly_alert_threshold'] ?? 20))),
        'require_marketing_consent' => !isset($row['require_marketing_consent']) || (int) $row['require_marketing_consent'] === 1,
        'opt_out_footer_ar' => (string) (($row['opt_out_footer_ar'] ?? '') ?: $defaultOptOutAr),
        'opt_out_footer_en' => (string) (($row['opt_out_footer_en'] ?? '') ?: $defaultOptOutEn),
        'integration_mode' => 'official_wa_me_link',
        'updated_at' => $row['updated_at'] ?? null,
    ];
}

function souq_wac_is_suppressed(PDO $pdo, string $storeId, string $phoneNormalized): bool
{
    if ($phoneNormalized === '') {
        return false;
    }
    $st = $pdo->prepare('SELECT id FROM whatsapp_center_suppression WHERE store_id = ? AND phone_normalized = ? LIMIT 1');
    $st->execute([$storeId, $phoneNormalized]);

    return (bool) $st->fetchColumn();
}

function souq_wac_has_marketing_consent(PDO $pdo, string $storeId, string $phoneNormalized): bool
{
    if ($phoneNormalized === '') {
        return false;
    }
    $st = $pdo->prepare('SELECT marketing_consent FROM whatsapp_center_customer_meta WHERE store_id = ? AND phone_normalized = ? LIMIT 1');
    $st->execute([$storeId, $phoneNormalized]);
    $val = $st->fetchColumn();

    return $val !== false && (int) $val === 1;
}

/** @return list<array<string, mixed>> */
function souq_wac_unusual_alerts(PDO $pdo, string $storeId, array $settings): array
{
    $alerts = [];
    $hourAgo = date('Y-m-d H:i:s', time() - 3600);
    $stHour = $pdo->prepare("SELECT COUNT(*) FROM whatsapp_center_activity_logs WHERE store_id = ? AND event_type = 'link_opened' AND created_at >= ?");
    $stHour->execute([$storeId, $hourAgo]);
    $hourlyOpens = (int) $stHour->fetchColumn();
    $threshold = (int) ($settings['hourly_alert_threshold'] ?? 20);

    if ($hourlyOpens >= $threshold) {
        $alerts[] = [
            'code' => 'unusual_burst_usage',
            'severity' => 'warning',
            'count' => $hourlyOpens,
            'threshold' => $threshold,
            'message_en' => "High WhatsApp link activity detected: {$hourlyOpens} links opened in the last hour (threshold: {$threshold}).",
            'message_ar' => "تم رصد نشاط مرتفع لفتح روابط واتساب: {$hourlyOpens} رابط خلال الساعة الماضية (الحد: {$threshold}).",
        ];
    }

    $windowHours = (int) ($settings['repeat_warning_hours'] ?? 24);
    $windowSince = date('Y-m-d H:i:s', time() - ($windowHours * 3600));
    $stRep = $pdo->prepare("SELECT phone_normalized, customer_name, COUNT(*) AS cnt FROM whatsapp_center_activity_logs WHERE store_id = ? AND event_type = 'link_opened' AND phone_normalized != '' AND created_at >= ? GROUP BY phone_normalized, customer_name HAVING COUNT(*) >= 3 ORDER BY cnt DESC LIMIT 5");
    $stRep->execute([$storeId, $windowSince]);
    foreach ($stRep->fetchAll(PDO::FETCH_ASSOC) ?: [] as $row) {
        $cnt = (int) ($row['cnt'] ?? 0);
        $name = trim((string) ($row['customer_name'] ?? '')) ?: ('+' . (string) ($row['phone_normalized'] ?? ''));
        $alerts[] = [
            'code' => 'repeated_contact_pattern',
            'severity' => 'warning',
            'phone' => (string) ($row['phone_normalized'] ?? ''),
            'count' => $cnt,
            'window_hours' => $windowHours,
            'message_en' => "Repeated contact warning: {$name} had {$cnt} WhatsApp link opens within {$windowHours}h.",
            'message_ar' => "تنبيه تكرار التواصل: تم فتح رابط واتساب للعميل {$name} عدد {$cnt} مرات خلال {$windowHours} ساعة.",
        ];
    }

    $dayAgo = date('Y-m-d H:i:s', time() - 86400);
    $stBlocked = $pdo->prepare("SELECT COUNT(*) FROM whatsapp_center_activity_logs WHERE store_id = ? AND event_type IN ('blocked_dnc', 'blocked_no_consent') AND created_at >= ?");
    $stBlocked->execute([$storeId, $dayAgo]);
    $blockedCount = (int) $stBlocked->fetchColumn();
    if ($blockedCount >= 3) {
        $alerts[] = [
            'code' => 'blocked_attempts_spike',
            'severity' => 'danger',
            'count' => $blockedCount,
            'message_en' => "{$blockedCount} messaging attempts were blocked in the last 24h due to Do Not Contact or missing marketing consent.",
            'message_ar' => "تم منع {$blockedCount} محاولات تواصل خلال آخر 24 ساعة بسبب قائمة عدم التواصل أو عدم توفر موافقة تسويقية.",
        ];
    }

    return $alerts;
}

/** @return list<array<string, mixed>> */
function souq_wac_fetch_store_orders(PDO $pdo, string $storeId, string $defaultCc, int $limit = 60): array
{
    if (!souq_wac_table_exists($pdo, 'orders')) {
        return [];
    }
    $cols = souq_wac_table_columns($pdo, 'orders');
    $orderCol = isset($cols['created_at']) ? 'created_at' : (isset($cols['order_date']) ? 'order_date' : 'id');
    try {
        $st = $pdo->prepare("SELECT * FROM orders WHERE store_id = ? ORDER BY {$orderCol} DESC LIMIT {$limit}");
        $st->execute([$storeId]);
        $rows = $st->fetchAll(PDO::FETCH_ASSOC) ?: [];
    } catch (Throwable) {
        return [];
    }

    $out = [];
    foreach ($rows as $row) {
        $rawPhone = (string) ($row['customer_phone'] ?? $row['phone'] ?? '');
        $pCheck = souq_wac_normalize_phone($rawPhone, $defaultCc);
        $total = (float) ($row['total_amount'] ?? $row['total'] ?? 0);
        $currency = (string) ($row['currency'] ?? 'SAR') ?: 'SAR';
        $orderNum = (string) ($row['order_number'] ?? $row['id'] ?? '');
        $status = strtolower(trim((string) ($row['status'] ?? 'pending')));
        $paymentStatus = strtolower(trim((string) ($row['payment_status'] ?? '')));
        $out[] = [
            'id' => (string) ($row['id'] ?? ''),
            'order_number' => $orderNum,
            'customer_id' => isset($row['customer_id']) ? (string) $row['customer_id'] : null,
            'customer_name' => (string) ($row['customer_name'] ?? ''),
            'customer_email' => (string) ($row['customer_email'] ?? ''),
            'customer_phone' => $rawPhone,
            'phone_normalized' => $pCheck['valid'] ? $pCheck['digits'] : '',
            'phone_formatted' => $pCheck['valid'] ? $pCheck['formatted'] : $rawPhone,
            'phone_valid' => $pCheck['valid'],
            'total_amount' => $total,
            'currency' => $currency,
            'status' => $status,
            'payment_status' => $paymentStatus,
            'shipping_status' => (string) ($row['shipping_status'] ?? ''),
            'tracking_number' => (string) ($row['tracking_number'] ?? ''),
            'items_summary' => (string) ($row['items_summary'] ?? ''),
            'created_at' => (string) ($row['created_at'] ?? $row['order_date'] ?? ''),
        ];
    }

    return $out;
}

/** @return list<array<string, mixed>> */
function souq_wac_fetch_store_customers(PDO $pdo, string $storeId, string $defaultCc, int $limit = 200): array
{
    $suppMap = [];
    $stS = $pdo->prepare('SELECT phone_normalized, reason, id FROM whatsapp_center_suppression WHERE store_id = ?');
    $stS->execute([$storeId]);
    foreach ($stS->fetchAll(PDO::FETCH_ASSOC) ?: [] as $r) {
        $suppMap[(string) $r['phone_normalized']] = ['id' => (string) $r['id'], 'reason' => (string) $r['reason']];
    }

    $metaMap = [];
    $stM = $pdo->prepare('SELECT * FROM whatsapp_center_customer_meta WHERE store_id = ?');
    $stM->execute([$storeId]);
    foreach ($stM->fetchAll(PDO::FETCH_ASSOC) ?: [] as $r) {
        $tags = json_decode((string) ($r['tags_json'] ?? '[]'), true);
        $metaMap[(string) $r['phone_normalized']] = [
            'marketing_consent' => (int) ($r['marketing_consent'] ?? 0) === 1,
            'consent_updated_at' => $r['consent_updated_at'] ?? null,
            'tags' => is_array($tags) ? array_values(array_filter(array_map('strval', $tags))) : [],
            'notes' => (string) ($r['notes'] ?? ''),
        ];
    }

    $openCounts = [];
    $stO = $pdo->prepare("SELECT phone_normalized, COUNT(*) AS cnt, MAX(created_at) AS last_at FROM whatsapp_center_activity_logs WHERE store_id = ? AND event_type = 'link_opened' AND phone_normalized != '' GROUP BY phone_normalized");
    $stO->execute([$storeId]);
    foreach ($stO->fetchAll(PDO::FETCH_ASSOC) ?: [] as $r) {
        $openCounts[(string) $r['phone_normalized']] = [
            'count' => (int) ($r['cnt'] ?? 0),
            'last_at' => $r['last_at'] ?? null,
        ];
    }

    $customers = [];
    if (souq_wac_table_exists($pdo, 'customers')) {
        $cols = souq_wac_table_columns($pdo, 'customers');
        $orderCol = isset($cols['created_at']) ? 'created_at' : 'id';
        try {
            $st = $pdo->prepare("SELECT * FROM customers WHERE store_id = ? ORDER BY {$orderCol} DESC LIMIT {$limit}");
            $st->execute([$storeId]);
            foreach ($st->fetchAll(PDO::FETCH_ASSOC) ?: [] as $row) {
                $rawPhone = (string) ($row['phone'] ?? '');
                $pCheck = souq_wac_normalize_phone($rawPhone, $defaultCc);
                $norm = $pCheck['valid'] ? $pCheck['digits'] : '';
                $meta = $norm !== '' && isset($metaMap[$norm]) ? $metaMap[$norm] : null;
                $supp = $norm !== '' && isset($suppMap[$norm]) ? $suppMap[$norm] : null;
                $opens = $norm !== '' && isset($openCounts[$norm]) ? $openCounts[$norm] : ['count' => 0, 'last_at' => null];
                $totalOrders = (int) ($row['total_orders'] ?? 0);
                $totalSpent = (float) ($row['total_spend'] ?? $row['total_spent'] ?? 0);
                $tags = $meta['tags'] ?? [];
                if ($tags === []) {
                    if ($totalOrders >= 5) {
                        $tags[] = 'VIP';
                    } elseif ($totalOrders >= 2) {
                        $tags[] = 'Repeat';
                    } elseif ($totalOrders <= 1) {
                        $tags[] = 'New';
                    }
                }
                $customers[] = [
                    'id' => (string) ($row['id'] ?? ''),
                    'name' => (string) ($row['name'] ?? ''),
                    'email' => (string) ($row['email'] ?? ''),
                    'phone' => $rawPhone,
                    'phone_normalized' => $norm,
                    'phone_formatted' => $pCheck['valid'] ? $pCheck['formatted'] : $rawPhone,
                    'phone_valid' => $pCheck['valid'],
                    'total_orders' => $totalOrders,
                    'total_spent' => $totalSpent,
                    'last_order_date' => (string) ($row['last_order_date'] ?? $row['last_order_at'] ?? ''),
                    'status' => (string) ($row['status'] ?? 'active'),
                    'marketing_consent' => (bool) ($meta['marketing_consent'] ?? false),
                    'is_suppressed' => $supp !== null,
                    'suppression_id' => $supp['id'] ?? null,
                    'suppression_reason' => $supp['reason'] ?? null,
                    'tags' => $tags,
                    'notes' => (string) ($meta['notes'] ?? ''),
                    'whatsapp_opens_count' => $opens['count'],
                    'last_whatsapp_open_at' => $opens['last_at'],
                    'created_at' => (string) ($row['created_at'] ?? ''),
                ];
            }
        } catch (Throwable) {
        }
    }

    return $customers;
}

function souq_whatsapp_center_dispatch(PDO $pdo, string $uri, string $method, string $storeId, array $input): bool
{
    $uri = '/' . ltrim(explode('?', $uri, 2)[0], '/');
    if (str_starts_with($uri, '/api/')) {
        $uri = substr($uri, 4);
    }
    $uri = rtrim($uri, '/') ?: '/';
    if (!str_starts_with($uri, '/whatsapp-center')) {
        return false;
    }

    $explicitStore = trim((string) (
        $input['store_id']
        ?? $input['storeId']
        ?? $_GET['store_id']
        ?? $_GET['storeId']
        ?? $_SERVER['HTTP_X_STORE_ID']
        ?? $storeId
    ));
    $storeId = $explicitStore;
    if ($storeId === '') {
        return souq_wac_json(422, ['ok' => false, 'message' => 'store_id is required.', 'message_ar' => 'يلزم تحديد المتجر.']);
    }

    // Rule 5: Strict bound store session & user permission enforcement on EVERY operation.
    if (function_exists('souq_require_bound_store_session')) {
        if (!(function_exists('souq_gate_require') ? 'souq_gate_require' : 'souq_require_bound_store_session')($pdo, $storeId)) {
            return true;
        }
    } elseif (empty($GLOBALS['souq_store_session'])) {
        return souq_wac_json(401, ['ok' => false, 'message' => 'Authentication required.', 'message_ar' => 'يلزم تسجيل الدخول.']);
    }

    $actor = is_array($GLOBALS['souq_store_session'] ?? null) ? $GLOBALS['souq_store_session'] : [];
    $sessionStoreId = trim((string) ($actor['store_id'] ?? ''));
    $actorRole = souq_wac_normalize_role((string) ($actor['role'] ?? ''));
    if ($actorRole !== 'super_admin' && $sessionStoreId !== '' && $sessionStoreId !== $storeId) {
        return souq_wac_json(403, ['ok' => false, 'message' => 'Cross-store access is forbidden.', 'message_ar' => 'غير مصرح بالوصول لبيانات متجر آخر.']);
    }

    $isWrite = in_array($method, ['POST', 'PUT', 'PATCH', 'DELETE'], true);
    if ($isWrite && !souq_wac_can_operate($actorRole)) {
        return souq_wac_json(403, ['ok' => false, 'message' => 'Insufficient permissions for WhatsApp Center operations.', 'message_ar' => 'ليس لديك صلاحية تنفيذ هذه العملية في مركز واتساب.']);
    }

    $actorId = (string) ($actor['user_id'] ?? $actor['id'] ?? '');
    $actorName = trim((string) ($actor['name'] ?? $actor['email'] ?? 'Store User'));

    souq_wac_ensure_tables($pdo);
    $settings = souq_wac_get_settings($pdo, $storeId);
    $defaultCc = (string) ($settings['default_country_code'] ?? '966');
    $now = date('Y-m-d H:i:s');

    // 0. GET /whatsapp-center/bootstrap — single-request load for all center tabs (fast & isolated per store_id)
    if ($uri === '/whatsapp-center/bootstrap' && $method === 'GET') {
        $days = (int) ($_GET['days'] ?? 7);
        $days = in_array($days, [7, 14, 30], true) ? $days : 7;
        $eventFilter = trim((string) ($_GET['event_type'] ?? 'all'));
        $logLimit = max(10, min(200, (int) ($_GET['limit'] ?? 80)));

        $orders = souq_wac_fetch_store_orders($pdo, $storeId, $defaultCc, 120);
        $windowHours = (int) ($settings['repeat_warning_hours'] ?? 24);
        $since = date('Y-m-d H:i:s', time() - ($windowHours * 3600));
        $stRecent = $pdo->prepare("SELECT phone_normalized, COUNT(*) AS cnt FROM whatsapp_center_activity_logs WHERE store_id = ? AND event_type = 'link_opened' AND created_at >= ? GROUP BY phone_normalized");
        $stRecent->execute([$storeId, $since]);
        $recentMap = [];
        foreach ($stRecent->fetchAll(PDO::FETCH_ASSOC) ?: [] as $r) {
            $recentMap[(string) $r['phone_normalized']] = (int) $r['cnt'];
        }

        $stSupp = $pdo->prepare('SELECT * FROM whatsapp_center_suppression WHERE store_id = ? ORDER BY created_at DESC');
        $stSupp->execute([$storeId]);
        $suppression = $stSupp->fetchAll(PDO::FETCH_ASSOC) ?: [];
        $suppPhoneSet = [];
        foreach ($suppression as &$sr) {
            $norm = (string) ($sr['phone_normalized'] ?? '');
            if ($norm !== '') {
                $suppPhoneSet[$norm] = true;
            }
            $sr['phone_formatted'] = souq_wac_normalize_phone($norm, $defaultCc)['formatted'] ?: ('+' . $norm);
        }
        unset($sr);

        foreach ($orders as &$o) {
            $norm = (string) $o['phone_normalized'];
            $o['is_suppressed'] = $norm !== '' && isset($suppPhoneSet[$norm]);
            $o['recent_opens_in_window'] = $norm !== '' ? (int) ($recentMap[$norm] ?? 0) : 0;
        }
        unset($o);

        $ordersNeedingFollowUp = array_values(array_filter($orders, static function (array $o): bool {
            return in_array($o['status'], ['pending', 'new', 'awaiting_payment', 'processing', 'in_preparation', 'confirmed', 'shipped'], true)
                || $o['payment_status'] === 'pending'
                || $o['payment_status'] === 'unpaid';
        }));

        $stTpl = $pdo->prepare('SELECT * FROM whatsapp_center_templates WHERE store_id = ? ORDER BY updated_at DESC, created_at DESC');
        $stTpl->execute([$storeId]);
        $templates = $stTpl->fetchAll(PDO::FETCH_ASSOC) ?: [];
        foreach ($templates as &$tr) {
            $tr['is_marketing'] = (int) ($tr['is_marketing'] ?? 0) === 1;
            $tr['usage_count'] = (int) ($tr['usage_count'] ?? 0);
        }
        unset($tr);

        $customers = souq_wac_fetch_store_customers($pdo, $storeId, $defaultCc, 250);
        $thirtyDaysAgo = strtotime('-30 days');
        $activeCount = 0;
        $newCount = 0;
        $suppressedCustCount = 0;
        foreach ($customers as $c) {
            if ($c['status'] !== 'inactive' && !$c['is_suppressed']) {
                $activeCount++;
            }
            if ($c['is_suppressed']) {
                $suppressedCustCount++;
            }
            $ts = $c['created_at'] ? strtotime((string) $c['created_at']) : false;
            if ($ts !== false && $ts >= $thirtyDaysAgo) {
                $newCount++;
            }
        }

        $stFu = $pdo->prepare('SELECT * FROM whatsapp_center_followups WHERE store_id = ? ORDER BY CASE WHEN status = \'completed\' THEN 1 ELSE 0 END, CASE WHEN due_at IS NULL THEN 1 ELSE 0 END, due_at ASC, created_at DESC');
        $stFu->execute([$storeId]);
        $followUps = $stFu->fetchAll(PDO::FETCH_ASSOC) ?: [];
        $todayStr = date('Y-m-d');
        $todayCount = 0;
        $pendingCount = 0;
        $inProgressCount = 0;
        $completedCount = 0;
        $upcomingReminders = [];
        foreach ($followUps as &$fr) {
            $norm = (string) ($fr['phone_normalized'] ?? '');
            $fr['phone_formatted'] = $norm !== '' ? (souq_wac_normalize_phone($norm, $defaultCc)['formatted'] ?: ('+' . $norm)) : '';
            $fr['is_suppressed'] = $norm !== '' && isset($suppPhoneSet[$norm]);
            $fr['amount'] = isset($fr['amount']) && $fr['amount'] !== null ? (float) $fr['amount'] : null;
            $stVal = (string) ($fr['status'] ?? 'pending');
            if ($stVal === 'completed') {
                $completedCount++;
            } elseif ($stVal === 'in_progress') {
                $inProgressCount++;
            } else {
                $pendingCount++;
            }
            if ($stVal !== 'completed') {
                if (count($upcomingReminders) < 8) {
                    $upcomingReminders[] = $fr;
                }
                if (!empty($fr['due_at']) && str_starts_with((string) $fr['due_at'], $todayStr)) {
                    $todayCount++;
                }
            }
        }
        unset($fr);

        $stOpens = $pdo->prepare("SELECT COUNT(*) FROM whatsapp_center_activity_logs WHERE store_id = ? AND event_type = 'link_opened'");
        $stOpens->execute([$storeId]);
        $totalOpens = (int) $stOpens->fetchColumn();

        $startDay = date('Y-m-d 00:00:00', strtotime('-' . ($days - 1) . ' days'));
        $stSeries = $pdo->prepare("SELECT SUBSTR(created_at, 1, 10) AS day_key, COUNT(*) AS cnt FROM whatsapp_center_activity_logs WHERE store_id = ? AND event_type = 'link_opened' AND created_at >= ? GROUP BY SUBSTR(created_at, 1, 10)");
        $stSeries->execute([$storeId, $startDay]);
        $dayMap = [];
        foreach ($stSeries->fetchAll(PDO::FETCH_ASSOC) ?: [] as $r) {
            $dayMap[(string) $r['day_key']] = (int) $r['cnt'];
        }
        $activitySeries = [];
        for ($i = $days - 1; $i >= 0; $i--) {
            $dKey = date('Y-m-d', strtotime("-{$i} days"));
            $activitySeries[] = [
                'date' => $dKey,
                'label' => date('M j', strtotime($dKey)),
                'opens' => (int) ($dayMap[$dKey] ?? 0),
            ];
        }

        $stTypes = $pdo->prepare("SELECT message_type, COUNT(*) AS cnt FROM whatsapp_center_activity_logs WHERE store_id = ? AND event_type = 'link_opened' GROUP BY message_type");
        $stTypes->execute([$storeId]);
        $usageByType = ['orders' => 0, 'follow_ups' => 0, 'products' => 0, 'payment' => 0, 'marketing' => 0, 'others' => 0];
        foreach ($stTypes->fetchAll(PDO::FETCH_ASSOC) ?: [] as $r) {
            $t = (string) ($r['message_type'] ?? 'others');
            if (!array_key_exists($t, $usageByType)) {
                $t = 'others';
            }
            $usageByType[$t] += (int) ($r['cnt'] ?? 0);
        }

        $logSql = 'SELECT * FROM whatsapp_center_activity_logs WHERE store_id = ?';
        $logParams = [$storeId];
        if ($eventFilter !== '' && $eventFilter !== 'all') {
            $logSql .= ' AND event_type = ?';
            $logParams[] = $eventFilter;
        }
        $logSql .= " ORDER BY created_at DESC LIMIT {$logLimit}";
        $stLogs = $pdo->prepare($logSql);
        $stLogs->execute($logParams);
        $logs = $stLogs->fetchAll(PDO::FETCH_ASSOC) ?: [];

        $alerts = souq_wac_unusual_alerts($pdo, $storeId, $settings);
        $customersToFollowUp = array_values(array_filter($customers, static fn (array $c): bool => !$c['is_suppressed']));

        return souq_wac_json(200, [
            'ok' => true,
            'store_id' => $storeId,
            'data' => [
                'overview' => [
                    'kpis' => [
                        'orders_to_contact' => count($ordersNeedingFollowUp),
                        'customers_to_follow_up' => $pendingCount + $inProgressCount,
                        'saved_templates' => count($templates),
                        'whatsapp_opens' => $totalOpens,
                        'suppressed_contacts' => count($suppression),
                    ],
                    'activity_series' => $activitySeries,
                    'usage_by_type' => $usageByType,
                    'orders_needing_followup' => array_slice($ordersNeedingFollowUp, 0, 6),
                    'customers_to_followup' => array_slice($customersToFollowUp, 0, 6),
                    'upcoming_reminders' => $upcomingReminders,
                    'alerts' => $alerts,
                    'settings' => $settings,
                ],
                'templates' => $templates,
                'orders' => $orders,
                'customers' => $customers,
                'customer_metrics' => [
                    'total_customers' => count($customers),
                    'active_customers' => $activeCount,
                    'new_customers' => $newCount,
                    'customers_to_follow_up' => $pendingCount + $inProgressCount,
                    'suppressed_customers' => $suppressedCustCount,
                ],
                'followups' => $followUps,
                'followup_metrics' => [
                    'todays_reminders' => $todayCount,
                    'needs_followup' => $pendingCount,
                    'in_progress' => $inProgressCount,
                    'completed' => $completedCount,
                ],
                'suppression' => $suppression,
                'logs' => $logs,
                'settings' => $settings,
                'alerts' => $alerts,
            ],
        ]);
    }

    // 1. GET /whatsapp-center/overview
    if ($uri === '/whatsapp-center/overview' && $method === 'GET') {
        $days = (int) ($_GET['days'] ?? 7);
        $days = in_array($days, [7, 14, 30], true) ? $days : 7;

        $orders = souq_wac_fetch_store_orders($pdo, $storeId, $defaultCc, 100);
        $ordersNeedingFollowUp = array_values(array_filter($orders, static function (array $o): bool {
            return in_array($o['status'], ['pending', 'new', 'awaiting_payment', 'processing', 'in_preparation', 'confirmed', 'shipped'], true)
                || $o['payment_status'] === 'pending'
                || $o['payment_status'] === 'unpaid';
        }));

        $stFuCount = $pdo->prepare("SELECT COUNT(*) FROM whatsapp_center_followups WHERE store_id = ? AND status IN ('pending', 'in_progress')");
        $stFuCount->execute([$storeId]);
        $pendingFollowUpsCount = (int) $stFuCount->fetchColumn();

        $stTplCount = $pdo->prepare('SELECT COUNT(*) FROM whatsapp_center_templates WHERE store_id = ?');
        $stTplCount->execute([$storeId]);
        $savedTemplatesCount = (int) $stTplCount->fetchColumn();

        $stOpens = $pdo->prepare("SELECT COUNT(*) FROM whatsapp_center_activity_logs WHERE store_id = ? AND event_type = 'link_opened'");
        $stOpens->execute([$storeId]);
        $totalOpens = (int) $stOpens->fetchColumn();

        $stSuppCount = $pdo->prepare('SELECT COUNT(*) FROM whatsapp_center_suppression WHERE store_id = ?');
        $stSuppCount->execute([$storeId]);
        $suppressionCount = (int) $stSuppCount->fetchColumn();

        // Daily activity series for last N days
        $startDay = date('Y-m-d 00:00:00', strtotime('-' . ($days - 1) . ' days'));
        $stSeries = $pdo->prepare("SELECT SUBSTR(created_at, 1, 10) AS day_key, COUNT(*) AS cnt FROM whatsapp_center_activity_logs WHERE store_id = ? AND event_type = 'link_opened' AND created_at >= ? GROUP BY SUBSTR(created_at, 1, 10)");
        $stSeries->execute([$storeId, $startDay]);
        $dayMap = [];
        foreach ($stSeries->fetchAll(PDO::FETCH_ASSOC) ?: [] as $r) {
            $dayMap[(string) $r['day_key']] = (int) $r['cnt'];
        }
        $activitySeries = [];
        for ($i = $days - 1; $i >= 0; $i--) {
            $dKey = date('Y-m-d', strtotime("-{$i} days"));
            $activitySeries[] = [
                'date' => $dKey,
                'label' => date('M j', strtotime($dKey)),
                'opens' => (int) ($dayMap[$dKey] ?? 0),
            ];
        }

        // Usage breakdown by message type
        $stTypes = $pdo->prepare("SELECT message_type, COUNT(*) AS cnt FROM whatsapp_center_activity_logs WHERE store_id = ? AND event_type = 'link_opened' GROUP BY message_type");
        $stTypes->execute([$storeId]);
        $usageByType = ['orders' => 0, 'follow_ups' => 0, 'products' => 0, 'payment' => 0, 'marketing' => 0, 'others' => 0];
        foreach ($stTypes->fetchAll(PDO::FETCH_ASSOC) ?: [] as $r) {
            $t = (string) ($r['message_type'] ?? 'others');
            if (!array_key_exists($t, $usageByType)) {
                $t = 'others';
            }
            $usageByType[$t] += (int) ($r['cnt'] ?? 0);
        }

        // Upcoming reminders (real follow-ups sorted by due_at)
        $stRem = $pdo->prepare("SELECT * FROM whatsapp_center_followups WHERE store_id = ? AND status != 'completed' ORDER BY CASE WHEN due_at IS NULL THEN 1 ELSE 0 END, due_at ASC, created_at DESC LIMIT 8");
        $stRem->execute([$storeId]);
        $upcomingReminders = $stRem->fetchAll(PDO::FETCH_ASSOC) ?: [];

        // Customers to follow up (from real customers list)
        $customers = souq_wac_fetch_store_customers($pdo, $storeId, $defaultCc, 50);
        $customersToFollowUp = array_values(array_filter($customers, static fn (array $c): bool => !$c['is_suppressed']));

        return souq_wac_json(200, [
            'ok' => true,
            'store_id' => $storeId,
            'data' => [
                'kpis' => [
                    'orders_to_contact' => count($ordersNeedingFollowUp),
                    'customers_to_follow_up' => $pendingFollowUpsCount,
                    'saved_templates' => $savedTemplatesCount,
                    'whatsapp_opens' => $totalOpens,
                    'suppressed_contacts' => $suppressionCount,
                ],
                'activity_series' => $activitySeries,
                'usage_by_type' => $usageByType,
                'orders_needing_followup' => array_slice($ordersNeedingFollowUp, 0, 6),
                'customers_to_followup' => array_slice($customersToFollowUp, 0, 6),
                'upcoming_reminders' => $upcomingReminders,
                'alerts' => souq_wac_unusual_alerts($pdo, $storeId, $settings),
                'settings' => $settings,
            ],
        ]);
    }

    // 2. Templates CRUD
    if ($uri === '/whatsapp-center/templates' && $method === 'GET') {
        $st = $pdo->prepare('SELECT * FROM whatsapp_center_templates WHERE store_id = ? ORDER BY updated_at DESC, created_at DESC');
        $st->execute([$storeId]);
        $rows = $st->fetchAll(PDO::FETCH_ASSOC) ?: [];
        foreach ($rows as &$r) {
            $r['is_marketing'] = (int) ($r['is_marketing'] ?? 0) === 1;
            $r['usage_count'] = (int) ($r['usage_count'] ?? 0);
        }
        unset($r);

        return souq_wac_json(200, ['ok' => true, 'store_id' => $storeId, 'data' => $rows]);
    }

    if ($uri === '/whatsapp-center/templates' && $method === 'POST') {
        $title = trim((string) ($input['title'] ?? ''));
        $content = trim((string) ($input['content'] ?? ''));
        $category = trim((string) ($input['category'] ?? 'orders')) ?: 'orders';
        $rawLang = (string) ($input['language'] ?? 'ar');
        $language = in_array($rawLang, ['ar', 'en'], true) ? $rawLang : 'ar';
        $isMarketing = !empty($input['is_marketing']) || $category === 'marketing' ? 1 : 0;

        if ($title === '' || $content === '') {
            return souq_wac_json(422, ['ok' => false, 'message' => 'Template title and content are required.', 'message_ar' => 'عنوان القالب ومحتواه مطلوبان.']);
        }
        $sensitive = souq_wac_detect_sensitive($content);
        if ($sensitive !== []) {
            return souq_wac_json(422, [
                'ok' => false,
                'code' => 'sensitive_data',
                'findings' => $sensitive,
                'message' => 'Sensitive information is not allowed in WhatsApp templates.',
                'message_ar' => 'لا يُسمح بإدراج معلومات حساسة في قوالب واتساب.',
            ]);
        }

        $id = souq_wac_new_id('watpl');
        $pdo->prepare('INSERT INTO whatsapp_center_templates (id, store_id, title, category, language, content, is_marketing, usage_count, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)')
            ->execute([$id, $storeId, mb_substr($title, 0, 160), mb_substr($category, 0, 48), $language, $content, $isMarketing, $actorName, $now, $now]);

        return souq_wac_json(201, [
            'ok' => true,
            'data' => [
                'id' => $id,
                'store_id' => $storeId,
                'title' => mb_substr($title, 0, 160),
                'category' => mb_substr($category, 0, 48),
                'language' => $language,
                'content' => $content,
                'is_marketing' => $isMarketing === 1,
                'usage_count' => 0,
                'created_by' => $actorName,
                'created_at' => $now,
                'updated_at' => $now,
            ],
        ]);
    }

    if (preg_match('#^/whatsapp-center/templates/([^/]+)$#', $uri, $tm)) {
        $tplId = $tm[1];
        if ($method === 'PUT' || $method === 'PATCH') {
            $title = trim((string) ($input['title'] ?? ''));
            $content = trim((string) ($input['content'] ?? ''));
            $category = trim((string) ($input['category'] ?? 'orders')) ?: 'orders';
            $rawLang = (string) ($input['language'] ?? 'ar');
        $language = in_array($rawLang, ['ar', 'en'], true) ? $rawLang : 'ar';
            $isMarketing = !empty($input['is_marketing']) || $category === 'marketing' ? 1 : 0;

            if ($title === '' || $content === '') {
                return souq_wac_json(422, ['ok' => false, 'message' => 'Template title and content are required.', 'message_ar' => 'عنوان القالب ومحتواه مطلوبان.']);
            }
            $sensitive = souq_wac_detect_sensitive($content);
            if ($sensitive !== []) {
                return souq_wac_json(422, ['ok' => false, 'code' => 'sensitive_data', 'findings' => $sensitive, 'message' => 'Sensitive information is not allowed.', 'message_ar' => 'لا يُسمح بإدراج معلومات حساسة.']);
            }

            $st = $pdo->prepare('UPDATE whatsapp_center_templates SET title = ?, category = ?, language = ?, content = ?, is_marketing = ?, updated_at = ? WHERE id = ? AND store_id = ?');
            $st->execute([mb_substr($title, 0, 160), mb_substr($category, 0, 48), $language, $content, $isMarketing, $now, $tplId, $storeId]);
            if ($st->rowCount() === 0) {
                return souq_wac_json(404, ['ok' => false, 'message' => 'Template not found in this store.', 'message_ar' => 'القالب غير موجود في هذا المتجر.']);
            }

            return souq_wac_json(200, ['ok' => true, 'id' => $tplId]);
        }

        if ($method === 'DELETE') {
            $st = $pdo->prepare('DELETE FROM whatsapp_center_templates WHERE id = ? AND store_id = ?');
            $st->execute([$tplId, $storeId]);
            if ($st->rowCount() === 0) {
                return souq_wac_json(404, ['ok' => false, 'message' => 'Template not found in this store.', 'message_ar' => 'القالب غير موجود في هذا المتجر.']);
            }

            return souq_wac_json(200, ['ok' => true, 'deleted' => $tplId]);
        }
    }

    // 3. Orders for Order Messaging
    if ($uri === '/whatsapp-center/orders' && $method === 'GET') {
        $orders = souq_wac_fetch_store_orders($pdo, $storeId, $defaultCc, 120);
        $windowHours = (int) ($settings['repeat_warning_hours'] ?? 24);
        $since = date('Y-m-d H:i:s', time() - ($windowHours * 3600));
        $stRecent = $pdo->prepare("SELECT phone_normalized, COUNT(*) AS cnt FROM whatsapp_center_activity_logs WHERE store_id = ? AND event_type = 'link_opened' AND created_at >= ? GROUP BY phone_normalized");
        $stRecent->execute([$storeId, $since]);
        $recentMap = [];
        foreach ($stRecent->fetchAll(PDO::FETCH_ASSOC) ?: [] as $r) {
            $recentMap[(string) $r['phone_normalized']] = (int) $r['cnt'];
        }
        foreach ($orders as &$o) {
            $norm = (string) $o['phone_normalized'];
            $o['is_suppressed'] = $norm !== '' && souq_wac_is_suppressed($pdo, $storeId, $norm);
            $o['recent_opens_in_window'] = $norm !== '' ? (int) ($recentMap[$norm] ?? 0) : 0;
        }
        unset($o);

        return souq_wac_json(200, ['ok' => true, 'store_id' => $storeId, 'data' => $orders]);
    }

    // 4. Customers list + Add single customer + Update customer WhatsApp meta
    if ($uri === '/whatsapp-center/customers' && $method === 'GET') {
        $customers = souq_wac_fetch_store_customers($pdo, $storeId, $defaultCc, 250);
        $thirtyDaysAgo = strtotime('-30 days');
        $activeCount = 0;
        $newCount = 0;
        $suppressedCount = 0;
        foreach ($customers as $c) {
            if ($c['status'] !== 'inactive' && !$c['is_suppressed']) {
                $activeCount++;
            }
            if ($c['is_suppressed']) {
                $suppressedCount++;
            }
            $ts = $c['created_at'] ? strtotime((string) $c['created_at']) : false;
            if ($ts !== false && $ts >= $thirtyDaysAgo) {
                $newCount++;
            }
        }
        $stFu = $pdo->prepare("SELECT COUNT(*) FROM whatsapp_center_followups WHERE store_id = ? AND status IN ('pending', 'in_progress')");
        $stFu->execute([$storeId]);
        $followUpCount = (int) $stFu->fetchColumn();

        return souq_wac_json(200, [
            'ok' => true,
            'store_id' => $storeId,
            'data' => $customers,
            'metrics' => [
                'total_customers' => count($customers),
                'active_customers' => $activeCount,
                'new_customers' => $newCount,
                'customers_to_follow_up' => $followUpCount,
                'suppressed_customers' => $suppressedCount,
            ],
        ]);
    }

    if ($uri === '/whatsapp-center/customers' && $method === 'POST') {
        $name = trim((string) ($input['name'] ?? ''));
        $email = trim((string) ($input['email'] ?? ''));
        $rawPhone = trim((string) ($input['phone'] ?? ''));
        $marketingConsent = !empty($input['marketing_consent']);
        $notes = trim((string) ($input['notes'] ?? ''));
        $tags = is_array($input['tags'] ?? null) ? array_values(array_filter(array_map('strval', $input['tags']))) : [];

        if ($name === '') {
            return souq_wac_json(422, ['ok' => false, 'message' => 'Customer name is required.', 'message_ar' => 'اسم العميل مطلوب.']);
        }
        $pCheck = souq_wac_normalize_phone($rawPhone, $defaultCc);
        if (!$pCheck['valid']) {
            return souq_wac_json(422, ['ok' => false, 'code' => 'invalid_phone', 'message' => 'Valid phone number is required.', 'message_ar' => 'يرجى إدخال رقم هاتف صحيح.']);
        }

        $custId = souq_wac_new_id('cust');
        if (souq_wac_table_exists($pdo, 'customers')) {
            $cols = souq_wac_table_columns($pdo, 'customers');
            $insertCols = ['id', 'store_id', 'name', 'phone'];
            $insertVals = [$custId, $storeId, $name, $pCheck['formatted']];
            if (isset($cols['email'])) {
                $insertCols[] = 'email';
                $insertVals[] = $email;
            }
            if (isset($cols['status'])) {
                $insertCols[] = 'status';
                $insertVals[] = 'active';
            }
            if (isset($cols['created_at'])) {
                $insertCols[] = 'created_at';
                $insertVals[] = $now;
            }
            $placeholders = implode(', ', array_fill(0, count($insertCols), '?'));
            $colSql = implode(', ', $insertCols);
            $pdo->prepare("INSERT INTO customers ({$colSql}) VALUES ({$placeholders})")->execute($insertVals);
        }

        $pdo->prepare('REPLACE INTO whatsapp_center_customer_meta (store_id, phone_normalized, customer_id, marketing_consent, consent_updated_at, tags_json, notes, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
            ->execute([$storeId, $pCheck['digits'], $custId, $marketingConsent ? 1 : 0, $now, json_encode($tags, JSON_UNESCAPED_UNICODE), $notes, $now]);

        return souq_wac_json(201, [
            'ok' => true,
            'data' => [
                'id' => $custId,
                'name' => $name,
                'email' => $email,
                'phone' => $pCheck['formatted'],
                'phone_normalized' => $pCheck['digits'],
                'marketing_consent' => $marketingConsent,
                'tags' => $tags,
                'notes' => $notes,
            ],
        ]);
    }

    if ($uri === '/whatsapp-center/customers/meta' && ($method === 'PUT' || $method === 'POST')) {
        $pCheck = souq_wac_normalize_phone((string) ($input['phone'] ?? ''), $defaultCc);
        if (!$pCheck['valid']) {
            return souq_wac_json(422, ['ok' => false, 'code' => 'invalid_phone', 'message' => 'Valid phone number is required.', 'message_ar' => 'يرجى إدخال رقم هاتف صحيح.']);
        }
        $existing = $pdo->prepare('SELECT * FROM whatsapp_center_customer_meta WHERE store_id = ? AND phone_normalized = ? LIMIT 1');
        $existing->execute([$storeId, $pCheck['digits']]);
        $prev = $existing->fetch(PDO::FETCH_ASSOC) ?: [];

        $consent = array_key_exists('marketing_consent', $input)
            ? (!empty($input['marketing_consent']) ? 1 : 0)
            : (int) ($prev['marketing_consent'] ?? 0);
        $tags = array_key_exists('tags', $input) && is_array($input['tags'])
            ? array_values(array_unique(array_filter(array_map(static fn ($t) => trim((string) $t), $input['tags']))))
            : (json_decode((string) ($prev['tags_json'] ?? '[]'), true) ?: []);
        $notes = array_key_exists('notes', $input)
            ? trim((string) $input['notes'])
            : (string) ($prev['notes'] ?? '');
        $custId = trim((string) ($input['customer_id'] ?? ($prev['customer_id'] ?? '')));

        $pdo->prepare('REPLACE INTO whatsapp_center_customer_meta (store_id, phone_normalized, customer_id, marketing_consent, consent_updated_at, tags_json, notes, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
            ->execute([$storeId, $pCheck['digits'], $custId ?: null, $consent, $now, json_encode($tags, JSON_UNESCAPED_UNICODE), $notes, $now]);

        return souq_wac_json(200, [
            'ok' => true,
            'data' => [
                'store_id' => $storeId,
                'phone_normalized' => $pCheck['digits'],
                'marketing_consent' => $consent === 1,
                'tags' => $tags,
                'notes' => $notes,
            ],
        ]);
    }

    // 5. Follow-ups & Reminders CRUD
    if ($uri === '/whatsapp-center/followups' && $method === 'GET') {
        $st = $pdo->prepare('SELECT * FROM whatsapp_center_followups WHERE store_id = ? ORDER BY CASE WHEN status = \'completed\' THEN 1 ELSE 0 END, CASE WHEN due_at IS NULL THEN 1 ELSE 0 END, due_at ASC, created_at DESC');
        $st->execute([$storeId]);
        $rows = $st->fetchAll(PDO::FETCH_ASSOC) ?: [];

        $todayStr = date('Y-m-d');
        $todayCount = 0;
        $pendingCount = 0;
        $inProgressCount = 0;
        $completedCount = 0;
        foreach ($rows as &$r) {
            $norm = (string) ($r['phone_normalized'] ?? '');
            $r['phone_formatted'] = $norm !== '' ? (souq_wac_normalize_phone($norm, $defaultCc)['formatted'] ?: ('+' . $norm)) : '';
            $r['is_suppressed'] = $norm !== '' && souq_wac_is_suppressed($pdo, $storeId, $norm);
            $r['amount'] = isset($r['amount']) && $r['amount'] !== null ? (float) $r['amount'] : null;
            $status = (string) ($r['status'] ?? 'pending');
            if ($status === 'completed') {
                $completedCount++;
            } elseif ($status === 'in_progress') {
                $inProgressCount++;
            } else {
                $pendingCount++;
            }
            if ($status !== 'completed' && !empty($r['due_at']) && str_starts_with((string) $r['due_at'], $todayStr)) {
                $todayCount++;
            }
        }
        unset($r);

        return souq_wac_json(200, [
            'ok' => true,
            'store_id' => $storeId,
            'data' => $rows,
            'metrics' => [
                'todays_reminders' => $todayCount,
                'needs_followup' => $pendingCount,
                'in_progress' => $inProgressCount,
                'completed' => $completedCount,
            ],
        ]);
    }

    if ($uri === '/whatsapp-center/followups' && $method === 'POST') {
        $customerName = trim((string) ($input['customer_name'] ?? ''));
        $rawPhone = trim((string) ($input['phone'] ?? ''));
        $pCheck = souq_wac_normalize_phone($rawPhone, $defaultCc);
        if (!$pCheck['valid']) {
            return souq_wac_json(422, ['ok' => false, 'code' => 'invalid_phone', 'message' => 'Valid customer phone number is required.', 'message_ar' => 'رقم هاتف العميل الصحيح مطلوب.']);
        }
        $type = trim((string) ($input['followup_type'] ?? 'custom')) ?: 'custom';
        $details = trim((string) ($input['details'] ?? ''));
        $notes = trim((string) ($input['notes'] ?? ''));
        $dueRaw = trim((string) ($input['due_at'] ?? ''));
        $dueAt = $dueRaw !== '' && strtotime($dueRaw) !== false ? date('Y-m-d H:i:s', strtotime($dueRaw)) : null;
        $amount = isset($input['amount']) && $input['amount'] !== '' && is_numeric($input['amount']) ? (float) $input['amount'] : null;
        $rawStatus = (string) ($input['status'] ?? 'pending');
        $status = in_array($rawStatus, ['pending', 'in_progress', 'completed'], true) ? $rawStatus : 'pending';

        $id = souq_wac_new_id('wafu');
        $pdo->prepare('INSERT INTO whatsapp_center_followups (id, store_id, customer_id, customer_name, phone_normalized, order_id, order_number, followup_type, details, amount, due_at, status, notes, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
            ->execute([
                $id,
                $storeId,
                trim((string) ($input['customer_id'] ?? '')) ?: null,
                $customerName ?: $pCheck['formatted'],
                $pCheck['digits'],
                trim((string) ($input['order_id'] ?? '')) ?: null,
                trim((string) ($input['order_number'] ?? '')) ?: null,
                mb_substr($type, 0, 48),
                mb_substr($details, 0, 255),
                $amount,
                $dueAt,
                $status,
                $notes,
                $actorName,
                $now,
                $now,
            ]);

        return souq_wac_json(201, ['ok' => true, 'id' => $id, 'store_id' => $storeId]);
    }

    if (preg_match('#^/whatsapp-center/followups/([^/]+)$#', $uri, $fm)) {
        $fuId = $fm[1];
        if ($method === 'PATCH' || $method === 'PUT') {
            $stCheck = $pdo->prepare('SELECT * FROM whatsapp_center_followups WHERE id = ? AND store_id = ? LIMIT 1');
            $stCheck->execute([$fuId, $storeId]);
            $existing = $stCheck->fetch(PDO::FETCH_ASSOC);
            if (!is_array($existing)) {
                return souq_wac_json(404, ['ok' => false, 'message' => 'Follow-up not found in this store.', 'message_ar' => 'المتابعة غير موجودة في هذا المتجر.']);
            }
            $status = isset($input['status']) && in_array((string) $input['status'], ['pending', 'in_progress', 'completed'], true)
                ? (string) $input['status']
                : (string) $existing['status'];
            $dueAt = array_key_exists('due_at', $input)
                ? (trim((string) $input['due_at']) !== '' && strtotime((string) $input['due_at']) !== false ? date('Y-m-d H:i:s', strtotime((string) $input['due_at'])) : null)
                : $existing['due_at'];
            $notes = array_key_exists('notes', $input) ? trim((string) $input['notes']) : (string) ($existing['notes'] ?? '');
            $details = array_key_exists('details', $input) ? mb_substr(trim((string) $input['details']), 0, 255) : (string) ($existing['details'] ?? '');

            $pdo->prepare('UPDATE whatsapp_center_followups SET status = ?, due_at = ?, notes = ?, details = ?, updated_at = ? WHERE id = ? AND store_id = ?')
                ->execute([$status, $dueAt, $notes, $details, $now, $fuId, $storeId]);

            return souq_wac_json(200, ['ok' => true, 'id' => $fuId]);
        }

        if ($method === 'DELETE') {
            $st = $pdo->prepare('DELETE FROM whatsapp_center_followups WHERE id = ? AND store_id = ?');
            $st->execute([$fuId, $storeId]);
            if ($st->rowCount() === 0) {
                return souq_wac_json(404, ['ok' => false, 'message' => 'Follow-up not found in this store.', 'message_ar' => 'المتابعة غير موجودة في هذا المتجر.']);
            }

            return souq_wac_json(200, ['ok' => true, 'deleted' => $fuId]);
        }
    }

    // 6. Do Not Contact (Suppression List)
    if ($uri === '/whatsapp-center/suppression' && $method === 'GET') {
        $st = $pdo->prepare('SELECT * FROM whatsapp_center_suppression WHERE store_id = ? ORDER BY created_at DESC');
        $st->execute([$storeId]);
        $rows = $st->fetchAll(PDO::FETCH_ASSOC) ?: [];
        foreach ($rows as &$r) {
            $r['phone_formatted'] = souq_wac_normalize_phone((string) $r['phone_normalized'], $defaultCc)['formatted'] ?: ('+' . (string) $r['phone_normalized']);
        }
        unset($r);

        return souq_wac_json(200, ['ok' => true, 'store_id' => $storeId, 'data' => $rows]);
    }

    if ($uri === '/whatsapp-center/suppression' && $method === 'POST') {
        $pCheck = souq_wac_normalize_phone((string) ($input['phone'] ?? ''), $defaultCc);
        if (!$pCheck['valid']) {
            return souq_wac_json(422, ['ok' => false, 'code' => 'invalid_phone', 'message' => 'Valid phone number is required.', 'message_ar' => 'رقم الهاتف الصحيح مطلوب.']);
        }
        $reason = mb_substr(trim((string) ($input['reason'] ?? 'Customer Do Not Contact request')), 0, 255);
        $source = mb_substr(trim((string) ($input['source'] ?? 'manual')), 0, 48);
        $customerName = mb_substr(trim((string) ($input['customer_name'] ?? '')), 0, 191);
        $customerId = trim((string) ($input['customer_id'] ?? '')) ?: null;

        $id = souq_wac_new_id('wadnc');
        $stEx = $pdo->prepare('SELECT id FROM whatsapp_center_suppression WHERE store_id = ? AND phone_normalized = ? LIMIT 1');
        $stEx->execute([$storeId, $pCheck['digits']]);
        $existingId = $stEx->fetchColumn();
        if ($existingId) {
            $pdo->prepare('UPDATE whatsapp_center_suppression SET reason = ?, customer_name = ?, added_by = ? WHERE id = ? AND store_id = ?')
                ->execute([$reason, $customerName, $actorName, (string) $existingId, $storeId]);
            $id = (string) $existingId;
        } else {
            $pdo->prepare('INSERT INTO whatsapp_center_suppression (id, store_id, phone_normalized, customer_id, customer_name, reason, source, added_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
                ->execute([$id, $storeId, $pCheck['digits'], $customerId, $customerName, $reason, $source, $actorName, $now]);
        }

        // Also revoke marketing consent in customer meta immediately (Rule 3)
        $pdo->prepare('UPDATE whatsapp_center_customer_meta SET marketing_consent = 0, consent_updated_at = ?, updated_at = ? WHERE store_id = ? AND phone_normalized = ?')
            ->execute([$now, $now, $storeId, $pCheck['digits']]);

        return souq_wac_json(201, [
            'ok' => true,
            'data' => [
                'id' => $id,
                'store_id' => $storeId,
                'phone_normalized' => $pCheck['digits'],
                'phone_formatted' => $pCheck['formatted'],
                'reason' => $reason,
            ],
        ]);
    }

    if (preg_match('#^/whatsapp-center/suppression/([^/]+)$#', $uri, $sm) && $method === 'DELETE') {
        if (!souq_wac_can_manage_settings($actorRole)) {
            return souq_wac_json(403, ['ok' => false, 'message' => 'Only store owners or managers can remove Do Not Contact entries.', 'message_ar' => 'يقتصر حذف أرقام قائمة عدم التواصل على مالك المتجر أو المدير.']);
        }
        $st = $pdo->prepare('DELETE FROM whatsapp_center_suppression WHERE id = ? AND store_id = ?');
        $st->execute([$sm[1], $storeId]);
        if ($st->rowCount() === 0) {
            return souq_wac_json(404, ['ok' => false, 'message' => 'Suppression entry not found in this store.', 'message_ar' => 'الرقم غير موجود في قائمة عدم التواصل لهذا المتجر.']);
        }

        return souq_wac_json(200, ['ok' => true, 'deleted' => $sm[1]]);
    }

    // 7. POST /whatsapp-center/prepare — Official wa.me link generation + Rule 1–6 enforcement + honest activity log
    if ($uri === '/whatsapp-center/prepare' && $method === 'POST') {
        $rawPhone = trim((string) ($input['phone'] ?? ''));
        $allowRecipientless = !empty($input['allow_recipientless']);
        $message = trim((string) ($input['message'] ?? ''));
        $rawEvent = (string) ($input['event_type'] ?? 'link_opened');
        $eventType = in_array($rawEvent, ['link_opened', 'message_prepared', 'qr_generated'], true)
            ? $rawEvent
            : 'link_opened';
        $rawMsgType = (string) ($input['message_type'] ?? 'others');
        $messageType = in_array($rawMsgType, ['orders', 'follow_ups', 'products', 'payment', 'marketing', 'others'], true)
            ? $rawMsgType
            : 'others';
        $isMarketing = !empty($input['is_marketing']) || $messageType === 'marketing';
        $customerName = mb_substr(trim((string) ($input['customer_name'] ?? '')), 0, 191);
        $customerId = trim((string) ($input['customer_id'] ?? '')) ?: null;
        $orderId = trim((string) ($input['order_id'] ?? '')) ?: null;
        $orderNumber = trim((string) ($input['order_number'] ?? '')) ?: null;
        $templateId = trim((string) ($input['template_id'] ?? '')) ?: null;
        $ackRepeat = !empty($input['acknowledge_repeat']);
        $confirmConsent = !empty($input['marketing_consent_confirmed']);

        if ($message === '') {
            return souq_wac_json(422, ['ok' => false, 'code' => 'empty_message', 'message' => 'Message content is required.', 'message_ar' => 'محتوى الرسالة مطلوب.']);
        }

        // Rule 6: Block sensitive information in shared URLs
        $sensitive = souq_wac_detect_sensitive($message);
        if ($sensitive !== []) {
            return souq_wac_json(422, [
                'ok' => false,
                'code' => 'sensitive_data',
                'findings' => $sensitive,
                'message' => 'Blocked: Sensitive information (passwords, OTPs, payment cards, tokens) cannot be included in WhatsApp URLs.',
                'message_ar' => 'تم المنع: لا يُسمح بتضمين معلومات حساسة (كلمات مرور، رموز تحقق، بطاقات دفع، مفاتيح سرية) في روابط واتساب.',
            ]);
        }

        $phoneDigits = '';
        $phoneFormatted = '';
        if ($rawPhone !== '') {
            $pCheck = souq_wac_normalize_phone($rawPhone, $defaultCc);
            if (!$pCheck['valid']) {
                return souq_wac_json(422, [
                    'ok' => false,
                    'code' => 'invalid_phone',
                    'error_detail' => $pCheck['error'],
                    'message' => 'Invalid phone number. Please enter a valid mobile number with country code.',
                    'message_ar' => 'رقم الهاتف غير صالح. يرجى إدخال رقم جوال صحيح مع رمز الدولة.',
                ]);
            }
            $phoneDigits = $pCheck['digits'];
            $phoneFormatted = $pCheck['formatted'];
        } elseif (!$allowRecipientless) {
            return souq_wac_json(422, ['ok' => false, 'code' => 'invalid_phone', 'message' => 'Recipient phone number is required.', 'message_ar' => 'رقم هاتف المستلم مطلوب.']);
        }

        // Rule 3 & 4: Do Not Contact (Suppression) List enforcement
        if ($phoneDigits !== '' && souq_wac_is_suppressed($pdo, $storeId, $phoneDigits)) {
            $pdo->prepare('INSERT INTO whatsapp_center_activity_logs (id, store_id, event_type, message_type, customer_id, customer_name, phone_normalized, order_id, order_number, template_id, message_preview, actor_id, actor_name, warning_triggered, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
                ->execute([souq_wac_new_id('walog'), $storeId, 'blocked_dnc', $messageType, $customerId, $customerName, $phoneDigits, $orderId, $orderNumber, $templateId, mb_substr($message, 0, 240), $actorId, $actorName, 'do_not_contact', $now]);

            return souq_wac_json(403, [
                'ok' => false,
                'code' => 'do_not_contact',
                'message' => 'Blocked: This phone number is on the store Do Not Contact (Suppression) List.',
                'message_ar' => 'تم المنع: هذا الرقم مدرج في قائمة عدم التواصل الخاصة بالمتجر.',
            ]);
        }

        // Rule 3: Marketing messages require prior customer consent
        if ($isMarketing && $phoneDigits !== '' && !empty($settings['require_marketing_consent'])) {
            $hasConsent = souq_wac_has_marketing_consent($pdo, $storeId, $phoneDigits) || $confirmConsent;
            if (!$hasConsent) {
                $pdo->prepare('INSERT INTO whatsapp_center_activity_logs (id, store_id, event_type, message_type, customer_id, customer_name, phone_normalized, order_id, order_number, template_id, message_preview, actor_id, actor_name, warning_triggered, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
                    ->execute([souq_wac_new_id('walog'), $storeId, 'blocked_no_consent', $messageType, $customerId, $customerName, $phoneDigits, $orderId, $orderNumber, $templateId, mb_substr($message, 0, 240), $actorId, $actorName, 'marketing_consent_required', $now]);

                return souq_wac_json(403, [
                    'ok' => false,
                    'code' => 'marketing_consent_required',
                    'message' => 'Blocked: Prior customer marketing consent is required before preparing marketing WhatsApp messages.',
                    'message_ar' => 'تم المنع: يلزم وجود موافقة تسويقية مسبقة من العميل قبل تجهيز رسائل تسويقية عبر واتساب.',
                ]);
            }
        }

        // Rule 4: Detect repeated messaging attempts & unusual usage patterns
        $warnings = [];
        $repeatHours = (int) ($settings['repeat_warning_hours'] ?? 24);
        $recentForPhone = 0;
        if ($phoneDigits !== '') {
            $sinceWin = date('Y-m-d H:i:s', time() - ($repeatHours * 3600));
            $stRep = $pdo->prepare("SELECT COUNT(*) FROM whatsapp_center_activity_logs WHERE store_id = ? AND event_type = 'link_opened' AND phone_normalized = ? AND created_at >= ?");
            $stRep->execute([$storeId, $phoneDigits, $sinceWin]);
            $recentForPhone = (int) $stRep->fetchColumn();
            if ($recentForPhone > 0) {
                $warnings[] = [
                    'code' => 'repeated_contact',
                    'count' => $recentForPhone,
                    'window_hours' => $repeatHours,
                    'message_en' => "Warning: You already opened WhatsApp for this number {$recentForPhone} time(s) in the last {$repeatHours}h. Avoid inappropriate repeated messaging.",
                    'message_ar' => "تنبيه: تم فتح رابط واتساب لهذا الرقم {$recentForPhone} مرة خلال آخر {$repeatHours} ساعة. يُرجى تجنب التكرار غير المناسب.",
                ];
            }
        }

        $hourAgo = date('Y-m-d H:i:s', time() - 3600);
        $stBurst = $pdo->prepare("SELECT COUNT(*) FROM whatsapp_center_activity_logs WHERE store_id = ? AND event_type = 'link_opened' AND created_at >= ?");
        $stBurst->execute([$storeId, $hourAgo]);
        $recentHourCount = (int) $stBurst->fetchColumn();
        $threshold = (int) ($settings['hourly_alert_threshold'] ?? 20);
        if ($recentHourCount >= $threshold) {
            $warnings[] = [
                'code' => 'unusual_burst_usage',
                'count' => $recentHourCount,
                'threshold' => $threshold,
                'message_en' => "Unusual usage alert: {$recentHourCount} WhatsApp links opened in the last hour. Slow down to protect your merchant account.",
                'message_ar' => "تنبيه استخدام غير معتاد: تم فتح {$recentHourCount} رابط واتساب خلال الساعة الماضية. يُرجى التهدئة لحماية حساب المتجر.",
            ];
        }

        // If repeated contact detected and caller hasn't acknowledged yet, return 200 with requires_confirmation = true
        if ($recentForPhone > 0 && !$ackRepeat && $eventType === 'link_opened') {
            $pdo->prepare('INSERT INTO whatsapp_center_activity_logs (id, store_id, event_type, message_type, customer_id, customer_name, phone_normalized, order_id, order_number, template_id, message_preview, actor_id, actor_name, warning_triggered, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
                ->execute([souq_wac_new_id('walog'), $storeId, 'repeat_warning', $messageType, $customerId, $customerName, $phoneDigits, $orderId, $orderNumber, $templateId, mb_substr($message, 0, 240), $actorId, $actorName, 'repeated_contact', $now]);

            return souq_wac_json(200, [
                'ok' => true,
                'requires_confirmation' => true,
                'warnings' => $warnings,
                'official_url' => null,
                'manual_send_required' => true,
                'delivery_claim' => 'none',
            ]);
        }

        // Rule 1 & 6: Official https://wa.me/ link ONLY with UTF-8 rawurlencode
        $encoded = rawurlencode($message);
        $officialUrl = $phoneDigits !== ''
            ? 'https://wa.me/' . $phoneDigits . '?text=' . $encoded
            : 'https://wa.me/?text=' . $encoded;

        $warningCodes = implode(',', array_map(static fn (array $w): string => (string) $w['code'], $warnings));
        $logId = souq_wac_new_id('walog');
        $pdo->prepare('INSERT INTO whatsapp_center_activity_logs (id, store_id, event_type, message_type, customer_id, customer_name, phone_normalized, order_id, order_number, template_id, message_preview, actor_id, actor_name, warning_triggered, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
            ->execute([$logId, $storeId, $eventType, $messageType, $customerId, $customerName, $phoneDigits, $orderId, $orderNumber, $templateId, mb_substr($message, 0, 400), $actorId, $actorName, $warningCodes ?: null, $now]);

        if ($templateId !== null) {
            $pdo->prepare('UPDATE whatsapp_center_templates SET usage_count = usage_count + 1, updated_at = ? WHERE id = ? AND store_id = ?')
                ->execute([$now, $templateId, $storeId]);
        }

        return souq_wac_json(200, [
            'ok' => true,
            'requires_confirmation' => false,
            'log_id' => $logId,
            'event_type' => $eventType,
            'phone_normalized' => $phoneDigits,
            'phone_formatted' => $phoneFormatted,
            'official_url' => $officialUrl,
            'manual_send_required' => true,
            'delivery_claim' => 'none',
            'warnings' => $warnings,
            'disclaimer_en' => 'Opening WhatsApp prepares the message only. You must manually press Send in WhatsApp; Souq Point does not confirm delivery or read status.',
            'disclaimer_ar' => 'فتح رابط واتساب يجهز الرسالة فقط. يجب عليك الضغط على إرسال يدويًا داخل واتساب؛ ولا يؤكد سوق بوينت وصول الرسالة أو قراءتها.',
        ]);
    }

    // 8. Activity Logs
    if ($uri === '/whatsapp-center/logs' && $method === 'GET') {
        $limit = max(10, min(200, (int) ($_GET['limit'] ?? 80)));
        $eventFilter = trim((string) ($_GET['event_type'] ?? ''));
        $sql = 'SELECT * FROM whatsapp_center_activity_logs WHERE store_id = ?';
        $params = [$storeId];
        if ($eventFilter !== '' && $eventFilter !== 'all') {
            $sql .= ' AND event_type = ?';
            $params[] = $eventFilter;
        }
        $sql .= " ORDER BY created_at DESC LIMIT {$limit}";
        $st = $pdo->prepare($sql);
        $st->execute($params);
        $rows = $st->fetchAll(PDO::FETCH_ASSOC) ?: [];

        return souq_wac_json(200, [
            'ok' => true,
            'store_id' => $storeId,
            'data' => $rows,
            'alerts' => souq_wac_unusual_alerts($pdo, $storeId, $settings),
        ]);
    }

    // 9. Store WhatsApp Settings (Rule 2: NEVER store passwords, sessions, or cookies)
    if ($uri === '/whatsapp-center/settings' && $method === 'GET') {
        return souq_wac_json(200, [
            'ok' => true,
            'store_id' => $storeId,
            'data' => $settings,
            'alerts' => souq_wac_unusual_alerts($pdo, $storeId, $settings),
        ]);
    }

    if ($uri === '/whatsapp-center/settings' && ($method === 'PUT' || $method === 'POST')) {
        if (!souq_wac_can_manage_settings($actorRole)) {
            return souq_wac_json(403, ['ok' => false, 'message' => 'Only store owners or managers can update WhatsApp settings.', 'message_ar' => 'تعديل إعدادات واتساب متاح لمالك المتجر أو المدير فقط.']);
        }
        // Rule 2: Explicitly reject any attempt to submit passwords, cookies, or WhatsApp login sessions
        foreach (['password', 'whatsapp_password', 'cookie', 'cookies', 'session', 'whatsapp_session', 'qr_session'] as $forbidden) {
            if (array_key_exists($forbidden, $input) && trim((string) $input[$forbidden]) !== '') {
                return souq_wac_json(422, [
                    'ok' => false,
                    'code' => 'forbidden_credential',
                    'message' => 'Souq Point never requests or stores WhatsApp passwords, login sessions, or cookies.',
                    'message_ar' => 'لا يطلب سوق بوينت ولا يخزن كلمات مرور أو جلسات دخول أو ملفات تعريف ارتباط واتساب.',
                ]);
            }
        }

        $storePhoneRaw = trim((string) ($input['store_whatsapp_phone'] ?? $settings['store_whatsapp_phone']));
        $countryCode = preg_replace('/\D+/', '', (string) ($input['default_country_code'] ?? $settings['default_country_code'])) ?: '966';
        $storePhoneClean = '';
        if ($storePhoneRaw !== '') {
            $pCheck = souq_wac_normalize_phone($storePhoneRaw, $countryCode);
            if (!$pCheck['valid']) {
                return souq_wac_json(422, ['ok' => false, 'code' => 'invalid_phone', 'message' => 'Invalid store WhatsApp phone number.', 'message_ar' => 'رقم واتساب المتجر غير صالح.']);
            }
            $storePhoneClean = $pCheck['formatted'];
        }
        $repeatHours = max(1, min(168, (int) ($input['repeat_warning_hours'] ?? $settings['repeat_warning_hours'])));
        $hourlyThreshold = max(5, min(200, (int) ($input['hourly_alert_threshold'] ?? $settings['hourly_alert_threshold'])));
        // Rule 3: Marketing messages require prior customer consent — enforce ON
        $requireConsent = 1;
        $optOutAr = trim((string) ($input['opt_out_footer_ar'] ?? $settings['opt_out_footer_ar']));
        $optOutEn = trim((string) ($input['opt_out_footer_en'] ?? $settings['opt_out_footer_en']));

        $pdo->prepare('REPLACE INTO whatsapp_center_settings (store_id, store_whatsapp_phone, default_country_code, repeat_warning_hours, hourly_alert_threshold, require_marketing_consent, opt_out_footer_ar, opt_out_footer_en, updated_by, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
            ->execute([$storeId, $storePhoneClean, $countryCode, $repeatHours, $hourlyThreshold, $requireConsent, $optOutAr, $optOutEn, $actorName, $now]);

        return souq_wac_json(200, [
            'ok' => true,
            'store_id' => $storeId,
            'data' => souq_wac_get_settings($pdo, $storeId),
        ]);
    }

    return souq_wac_json(404, ['ok' => false, 'message' => 'WhatsApp Center endpoint not found.']);
}
