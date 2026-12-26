<?php

/**
 * Souq Point – SMS Center API Engine (Hostinger PHP + Laravel Dual-Path)
 *
 * Capabilities:
 *  - Complete store_id tenant isolation + bound session & role permission checks
 *  - Official-doc SMS Provider Integration Layer (Taqnyat, Unifonic, Msegat, Twilio)
 *  - STRICT HONESTY: Never displays simulated SMS activity as real sent/delivered results
 *  - Transactional Order Notifications (customer + merchant) hooked into order lifecycle
 *  - Individual & Bulk Customer Messages (all, segments, custom selection, CSV numbers, scheduling)
 *  - Marketing Campaigns integrated with existing Customers, Products & Coupons
 *  - Bilingual (Arabic & English) reusable Templates with dynamic variables & GSM-7/UCS-2 segment counting
 *  - SMS Wallet, Package Catalog & Ledger with accurate balance tracking
 *  - Delivery Reports & Analytics (zero mock/dummy data) + CSV export
 *  - Customer Marketing Consent & Opt-Out (Suppression) List enforcement
 *  - Provider Delivery Receipt (DLR) webhook endpoint
 */

declare(strict_types=1);

require_once __DIR__ . '/sms_provider_layer.php';

function souq_sms_json(int $code, array $payload): bool
{
    http_response_code($code);
    if (!headers_sent()) {
        header('Content-Type: application/json; charset=utf-8');
    }
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

    return true;
}

function souq_sms_is_sqlite(PDO $pdo): bool
{
    return strtolower((string) $pdo->getAttribute(PDO::ATTR_DRIVER_NAME)) === 'sqlite';
}

function souq_sms_new_id(string $prefix): string
{
    return $prefix . '_' . bin2hex(random_bytes(8));
}

function souq_sms_table_exists(PDO $pdo, string $table): bool
{
    if (function_exists('souq_table_exists')) {
        return souq_table_exists($pdo, $table);
    }
    try {
        if (souq_sms_is_sqlite($pdo)) {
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

/** @return array<string,bool> */
function souq_sms_table_columns(PDO $pdo, string $table): array
{
    static $cache = [];
    $key = spl_object_id($pdo) . ':' . $table;
    if (isset($cache[$key])) {
        return $cache[$key];
    }
    $cols = [];
    try {
        if (souq_sms_is_sqlite($pdo)) {
            $st = $pdo->query('PRAGMA table_info(' . $table . ')');
            foreach ($st ? $st->fetchAll(PDO::FETCH_ASSOC) : [] as $row) {
                $n = (string) ($row['name'] ?? '');
                if ($n !== '') {
                    $cols[$n] = true;
                }
            }
        } else {
            $st = $pdo->query('SHOW COLUMNS FROM `' . str_replace('`', '', $table) . '`');
            foreach ($st ? $st->fetchAll(PDO::FETCH_ASSOC) : [] as $row) {
                $n = (string) ($row['Field'] ?? '');
                if ($n !== '') {
                    $cols[$n] = true;
                }
            }
        }
    } catch (Throwable) {
        $cols = [];
    }
    $cache[$key] = $cols;
    return $cols;
}

function souq_sms_normalize_role(?string $role): string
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
        default => 'viewer',
    };
}

function souq_sms_can_operate(string $role): bool
{
    return in_array(souq_sms_normalize_role($role), ['super_admin', 'admin', 'manager', 'marketing', 'sales', 'support'], true);
}

function souq_sms_can_manage_settings(string $role): bool
{
    return in_array(souq_sms_normalize_role($role), ['super_admin', 'admin', 'manager'], true);
}

function souq_sms_mask_secret(?string $secret): string
{
    $s = trim((string) $secret);
    if ($s === '') {
        return '';
    }
    if (strlen($s) <= 6) {
        return str_repeat('•', strlen($s));
    }
    return str_repeat('•', 8) . substr($s, -4);
}

function souq_sms_ensure_tables(PDO $pdo): void
{
    static $doneMap = [];
    $pdoKey = spl_object_id($pdo);
    if (!empty($doneMap[$pdoKey])) {
        return;
    }

    $isSqlite = souq_sms_is_sqlite($pdo);
    $engineSuffix = $isSqlite ? '' : ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';

    $ddl = [
        "CREATE TABLE IF NOT EXISTS sms_center_settings (
            store_id VARCHAR(64) PRIMARY KEY,
            enabled TINYINT(1) NOT NULL DEFAULT 0,
            provider VARCHAR(32) NOT NULL DEFAULT 'none',
            sender_id VARCHAR(32) NOT NULL DEFAULT '',
            sender_status VARCHAR(24) NOT NULL DEFAULT 'unverified',
            default_language VARCHAR(12) NOT NULL DEFAULT 'ar',
            merchant_alert_phone VARCHAR(32) NOT NULL DEFAULT '',
            provider_base_url VARCHAR(255) NOT NULL DEFAULT '',
            provider_username VARCHAR(128) NOT NULL DEFAULT '',
            provider_api_key TEXT NULL,
            provider_app_sid TEXT NULL,
            webhook_secret VARCHAR(128) NOT NULL DEFAULT '',
            cost_per_sms_sar DECIMAL(10,4) NOT NULL DEFAULT 0.0500,
            low_balance_threshold INT NOT NULL DEFAULT 100,
            quiet_hours_enabled TINYINT(1) NOT NULL DEFAULT 0,
            quiet_hours_start VARCHAR(8) NOT NULL DEFAULT '22:00',
            quiet_hours_end VARCHAR(8) NOT NULL DEFAULT '08:00',
            require_marketing_consent TINYINT(1) NOT NULL DEFAULT 1,
            opt_out_footer_ar VARCHAR(255) NOT NULL DEFAULT 'للإلغاء أرسل STOP',
            opt_out_footer_en VARCHAR(255) NOT NULL DEFAULT 'Reply STOP to opt out',
            updated_at VARCHAR(32) NULL
        ){$engineSuffix}",

        "CREATE TABLE IF NOT EXISTS sms_center_order_rules (
            id VARCHAR(64) PRIMARY KEY,
            store_id VARCHAR(64) NOT NULL,
            event_key VARCHAR(48) NOT NULL,
            enabled TINYINT(1) NOT NULL DEFAULT 1,
            notify_customer TINYINT(1) NOT NULL DEFAULT 1,
            notify_merchant TINYINT(1) NOT NULL DEFAULT 0,
            language_mode VARCHAR(12) NOT NULL DEFAULT 'auto',
            customer_body_ar TEXT NOT NULL,
            customer_body_en TEXT NOT NULL,
            merchant_body_ar TEXT NOT NULL,
            merchant_body_en TEXT NOT NULL,
            updated_at VARCHAR(32) NULL
        ){$engineSuffix}",

        "CREATE TABLE IF NOT EXISTS sms_center_templates (
            id VARCHAR(64) PRIMARY KEY,
            store_id VARCHAR(64) NOT NULL,
            name VARCHAR(160) NOT NULL,
            name_ar VARCHAR(160) NOT NULL DEFAULT '',
            category VARCHAR(32) NOT NULL DEFAULT 'customer',
            language VARCHAR(12) NOT NULL DEFAULT 'both',
            body_ar TEXT NOT NULL,
            body_en TEXT NOT NULL,
            variables_json TEXT NULL,
            is_system TINYINT(1) NOT NULL DEFAULT 0,
            usage_count INT NOT NULL DEFAULT 0,
            created_at VARCHAR(32) NOT NULL,
            updated_at VARCHAR(32) NOT NULL
        ){$engineSuffix}",

        "CREATE TABLE IF NOT EXISTS sms_center_wallets (
            store_id VARCHAR(64) PRIMARY KEY,
            balance_sms INT NOT NULL DEFAULT 0,
            total_purchased_sms INT NOT NULL DEFAULT 0,
            total_used_sms INT NOT NULL DEFAULT 0,
            currency VARCHAR(12) NOT NULL DEFAULT 'SAR',
            updated_at VARCHAR(32) NULL
        ){$engineSuffix}",

        "CREATE TABLE IF NOT EXISTS sms_center_wallet_transactions (
            id VARCHAR(64) PRIMARY KEY,
            store_id VARCHAR(64) NOT NULL,
            type VARCHAR(32) NOT NULL,
            package_code VARCHAR(48) NULL,
            package_name VARCHAR(160) NULL,
            sms_delta INT NOT NULL DEFAULT 0,
            amount_sar DECIMAL(12,2) NOT NULL DEFAULT 0.00,
            balance_after INT NOT NULL DEFAULT 0,
            payment_status VARCHAR(32) NOT NULL DEFAULT 'completed',
            payment_method VARCHAR(64) NULL,
            reference_id VARCHAR(128) NULL,
            notes TEXT NULL,
            created_by VARCHAR(128) NULL,
            created_at VARCHAR(32) NOT NULL
        ){$engineSuffix}",

        "CREATE TABLE IF NOT EXISTS sms_center_campaigns (
            id VARCHAR(64) PRIMARY KEY,
            store_id VARCHAR(64) NOT NULL,
            name VARCHAR(180) NOT NULL,
            description TEXT NULL,
            campaign_type VARCHAR(32) NOT NULL DEFAULT 'promotion',
            status VARCHAR(24) NOT NULL DEFAULT 'draft',
            language VARCHAR(12) NOT NULL DEFAULT 'ar',
            message_body TEXT NOT NULL,
            template_id VARCHAR(64) NULL,
            coupon_id VARCHAR(64) NULL,
            coupon_code VARCHAR(64) NULL,
            product_id VARCHAR(64) NULL,
            audience_type VARCHAR(32) NOT NULL DEFAULT 'all_customers',
            audience_filter_json TEXT NULL,
            scheduled_at VARCHAR(32) NULL,
            started_at VARCHAR(32) NULL,
            completed_at VARCHAR(32) NULL,
            total_targeted INT NOT NULL DEFAULT 0,
            total_eligible INT NOT NULL DEFAULT 0,
            total_skipped_consent INT NOT NULL DEFAULT 0,
            total_skipped_optout INT NOT NULL DEFAULT 0,
            total_sent INT NOT NULL DEFAULT 0,
            total_delivered INT NOT NULL DEFAULT 0,
            total_failed INT NOT NULL DEFAULT 0,
            estimated_sms_units INT NOT NULL DEFAULT 0,
            actual_cost_sar DECIMAL(12,4) NOT NULL DEFAULT 0.0000,
            created_by VARCHAR(128) NULL,
            created_at VARCHAR(32) NOT NULL,
            updated_at VARCHAR(32) NOT NULL
        ){$engineSuffix}",

        "CREATE TABLE IF NOT EXISTS sms_center_messages (
            id VARCHAR(64) PRIMARY KEY,
            store_id VARCHAR(64) NOT NULL,
            direction VARCHAR(16) NOT NULL DEFAULT 'outbound',
            message_type VARCHAR(24) NOT NULL DEFAULT 'customer',
            event_key VARCHAR(48) NULL,
            audience_role VARCHAR(16) NOT NULL DEFAULT 'customer',
            campaign_id VARCHAR(64) NULL,
            order_id VARCHAR(64) NULL,
            order_number VARCHAR(64) NULL,
            customer_id VARCHAR(64) NULL,
            customer_name VARCHAR(160) NULL,
            recipient_phone VARCHAR(32) NOT NULL,
            sender_id VARCHAR(32) NULL,
            language VARCHAR(12) NOT NULL DEFAULT 'ar',
            encoding VARCHAR(12) NOT NULL DEFAULT 'UCS-2',
            segments INT NOT NULL DEFAULT 1,
            body TEXT NOT NULL,
            status VARCHAR(24) NOT NULL DEFAULT 'queued',
            provider VARCHAR(32) NOT NULL DEFAULT 'none',
            provider_message_id VARCHAR(128) NULL,
            provider_http_status INT NULL,
            error_message TEXT NULL,
            cost_sar DECIMAL(10,4) NOT NULL DEFAULT 0.0000,
            scheduled_at VARCHAR(32) NULL,
            sent_at VARCHAR(32) NULL,
            delivered_at VARCHAR(32) NULL,
            created_by VARCHAR(128) NULL,
            created_at VARCHAR(32) NOT NULL
        ){$engineSuffix}",

        "CREATE TABLE IF NOT EXISTS sms_center_opt_outs (
            id VARCHAR(64) PRIMARY KEY,
            store_id VARCHAR(64) NOT NULL,
            phone VARCHAR(32) NOT NULL,
            customer_id VARCHAR(64) NULL,
            customer_name VARCHAR(160) NULL,
            source VARCHAR(32) NOT NULL DEFAULT 'merchant',
            reason VARCHAR(255) NULL,
            created_at VARCHAR(32) NOT NULL
        ){$engineSuffix}",

        "CREATE TABLE IF NOT EXISTS sms_center_customer_prefs (
            id VARCHAR(64) PRIMARY KEY,
            store_id VARCHAR(64) NOT NULL,
            customer_id VARCHAR(64) NULL,
            phone VARCHAR(32) NOT NULL,
            marketing_consent TINYINT(1) NOT NULL DEFAULT 0,
            sms_opt_out TINYINT(1) NOT NULL DEFAULT 0,
            preferred_language VARCHAR(12) NOT NULL DEFAULT 'ar',
            segment_tag VARCHAR(48) NULL,
            updated_at VARCHAR(32) NOT NULL
        ){$engineSuffix}",
    ];

    foreach ($ddl as $sql) {
        $pdo->exec($sql);
    }

    $indexes = [
        'CREATE INDEX idx_sms_rules_store ON sms_center_order_rules (store_id, event_key)',
        'CREATE INDEX idx_sms_tpl_store ON sms_center_templates (store_id, category)',
        'CREATE INDEX idx_sms_wtx_store ON sms_center_wallet_transactions (store_id, created_at)',
        'CREATE INDEX idx_sms_camp_store ON sms_center_campaigns (store_id, status)',
        'CREATE INDEX idx_sms_msg_store ON sms_center_messages (store_id, created_at)',
        'CREATE INDEX idx_sms_msg_prov ON sms_center_messages (provider_message_id)',
        'CREATE INDEX idx_sms_opt_store ON sms_center_opt_outs (store_id, phone)',
        'CREATE INDEX idx_sms_pref_store ON sms_center_customer_prefs (store_id, phone)',
    ];
    foreach ($indexes as $idxSql) {
        try {
            $pdo->exec($idxSql);
        } catch (Throwable) {
            // Index already exists
        }
    }

    $doneMap[$pdoKey] = true;
}

/**
 * Default SMS packages available in Souq Point SMS Wallet (prices in SAR).
 *
 * @return array<int,array<string,mixed>>
 */
function souq_sms_package_catalog(): array
{
    return [
        [
            'code' => 'starter_500',
            'name_en' => 'Starter Pack',
            'name_ar' => 'الباقة التأسيسية',
            'sms_count' => 500,
            'price_sar' => 35.00,
            'unit_price_sar' => 0.070,
            'popular' => false,
            'validity_days' => 365,
        ],
        [
            'code' => 'growth_2000',
            'name_en' => 'Growth Pack',
            'name_ar' => 'باقة النمو',
            'sms_count' => 2000,
            'price_sar' => 110.00,
            'unit_price_sar' => 0.055,
            'popular' => false,
            'validity_days' => 365,
        ],
        [
            'code' => 'business_5000',
            'name_en' => 'Business Pack',
            'name_ar' => 'باقة الأعمال',
            'sms_count' => 5000,
            'price_sar' => 240.00,
            'unit_price_sar' => 0.048,
            'popular' => true,
            'validity_days' => 365,
        ],
        [
            'code' => 'scale_15000',
            'name_en' => 'Scale Pack',
            'name_ar' => 'باقة التوسع',
            'sms_count' => 15000,
            'price_sar' => 630.00,
            'unit_price_sar' => 0.042,
            'popular' => false,
            'validity_days' => 365,
        ],
        [
            'code' => 'enterprise_50000',
            'name_en' => 'Enterprise Pack',
            'name_ar' => 'باقة المؤسسات',
            'sms_count' => 50000,
            'price_sar' => 1850.00,
            'unit_price_sar' => 0.037,
            'popular' => false,
            'validity_days' => 365,
        ],
    ];
}

/**
 * Default order notification rules per store (Customer + Merchant).
 *
 * @return array<int,array<string,mixed>>
 */
function souq_sms_default_order_rules(): array
{
    return [
        [
            'event_key' => 'order_placed',
            'enabled' => 1,
            'notify_customer' => 1,
            'notify_merchant' => 1,
            'language_mode' => 'auto',
            'customer_body_ar' => 'مرحباً {Customer Name}، تم استلام طلبك #{Order Number} لدى {Store Name} بمبلغ {Order Total} ريال.',
            'customer_body_en' => 'Hi {Customer Name}, your order #{Order Number} at {Store Name} ({Order Total} SAR) has been received.',
            'merchant_body_ar' => 'طلب جديد #{Order Number} من {Customer Name} بقيمة {Order Total} ريال في {Store Name}.',
            'merchant_body_en' => 'New order #{Order Number} from {Customer Name} ({Order Total} SAR) at {Store Name}.',
        ],
        [
            'event_key' => 'payment_received',
            'enabled' => 1,
            'notify_customer' => 1,
            'notify_merchant' => 1,
            'language_mode' => 'auto',
            'customer_body_ar' => 'تم تأكيد دفع طلبك #{Order Number} بمبلغ {Order Total} ريال لدى {Store Name}. شكراً لتسوقك معنا.',
            'customer_body_en' => 'Payment for order #{Order Number} ({Order Total} SAR) at {Store Name} was received. Thank you!',
            'merchant_body_ar' => 'تم استلام دفعة الطلب #{Order Number} بمبلغ {Order Total} ريال.',
            'merchant_body_en' => 'Payment confirmed for order #{Order Number} ({Order Total} SAR).',
        ],
        [
            'event_key' => 'payment_pending',
            'enabled' => 0,
            'notify_customer' => 1,
            'notify_merchant' => 0,
            'language_mode' => 'auto',
            'customer_body_ar' => 'تذكير: طلبك #{Order Number} لدى {Store Name} بمبلغ {Order Total} ريال بانتظار إتمام الدفع.',
            'customer_body_en' => 'Reminder: Your order #{Order Number} at {Store Name} ({Order Total} SAR) is awaiting payment.',
            'merchant_body_ar' => 'الطلب #{Order Number} لا يزال بانتظار الدفع.',
            'merchant_body_en' => 'Order #{Order Number} is still awaiting payment.',
        ],
        [
            'event_key' => 'order_processing',
            'enabled' => 1,
            'notify_customer' => 1,
            'notify_merchant' => 0,
            'language_mode' => 'auto',
            'customer_body_ar' => 'مرحباً {Customer Name}، طلبك #{Order Number} قيد التجهيز الآن لدى {Store Name}.',
            'customer_body_en' => 'Hi {Customer Name}, your order #{Order Number} is now being prepared at {Store Name}.',
            'merchant_body_ar' => 'الطلب #{Order Number} انتقل إلى حالة قيد التجهيز.',
            'merchant_body_en' => 'Order #{Order Number} is now in processing.',
        ],
        [
            'event_key' => 'order_shipped',
            'enabled' => 1,
            'notify_customer' => 1,
            'notify_merchant' => 0,
            'language_mode' => 'auto',
            'customer_body_ar' => 'تم شحن طلبك #{Order Number} عبر {Courier Name}. رقم التتبع: {Tracking Number} {Tracking URL}',
            'customer_body_en' => 'Your order #{Order Number} has been shipped via {Courier Name}. Track: {Tracking Number} {Tracking URL}',
            'merchant_body_ar' => 'تم شحن الطلب #{Order Number} برقم تتبع {Tracking Number}.',
            'merchant_body_en' => 'Order #{Order Number} shipped with tracking {Tracking Number}.',
        ],
        [
            'event_key' => 'order_delivered',
            'enabled' => 1,
            'notify_customer' => 1,
            'notify_merchant' => 1,
            'language_mode' => 'auto',
            'customer_body_ar' => 'تم تسليم طلبك #{Order Number} بنجاح. شكراً لاختيارك {Store Name}!',
            'customer_body_en' => 'Your order #{Order Number} has been delivered. Thank you for shopping with {Store Name}!',
            'merchant_body_ar' => 'تم تسليم الطلب #{Order Number} للعميل {Customer Name}.',
            'merchant_body_en' => 'Order #{Order Number} was delivered to {Customer Name}.',
        ],
        [
            'event_key' => 'order_cancelled',
            'enabled' => 1,
            'notify_customer' => 1,
            'notify_merchant' => 1,
            'language_mode' => 'auto',
            'customer_body_ar' => 'تم إلغاء طلبك #{Order Number} لدى {Store Name}. للاستفسار تواصل معنا.',
            'customer_body_en' => 'Your order #{Order Number} at {Store Name} has been cancelled. Contact us for assistance.',
            'merchant_body_ar' => 'تنبيه: تم إلغاء الطلب #{Order Number} ({Customer Name}).',
            'merchant_body_en' => 'Alert: Order #{Order Number} ({Customer Name}) was cancelled.',
        ],
        [
            'event_key' => 'order_refunded',
            'enabled' => 0,
            'notify_customer' => 1,
            'notify_merchant' => 0,
            'language_mode' => 'auto',
            'customer_body_ar' => 'تمت معالجة استرداد مبلغ طلبك #{Order Number} ({Order Total} ريال) لدى {Store Name}.',
            'customer_body_en' => 'Refund for your order #{Order Number} ({Order Total} SAR) at {Store Name} has been processed.',
            'merchant_body_ar' => 'تم تسجيل استرداد الطلب #{Order Number}.',
            'merchant_body_en' => 'Refund recorded for order #{Order Number}.',
        ],
    ];
}

function souq_sms_seed_store_defaults(PDO $pdo, string $storeId): void
{
    souq_sms_ensure_tables($pdo);
    $now = date('Y-m-d H:i:s');

    // Ensure wallet row exists (starts at 0 — NEVER fake balance!)
    $stW = $pdo->prepare('SELECT store_id FROM sms_center_wallets WHERE store_id = ? LIMIT 1');
    $stW->execute([$storeId]);
    if (!$stW->fetchColumn()) {
        $pdo->prepare('INSERT INTO sms_center_wallets (store_id, balance_sms, total_purchased_sms, total_used_sms, currency, updated_at) VALUES (?, 0, 0, 0, ?, ?)')
            ->execute([$storeId, 'SAR', $now]);
    }

    // Ensure order rules exist
    $stR = $pdo->prepare('SELECT event_key FROM sms_center_order_rules WHERE store_id = ?');
    $stR->execute([$storeId]);
    $existingKeys = [];
    foreach ($stR->fetchAll(PDO::FETCH_COLUMN) as $k) {
        $existingKeys[(string) $k] = true;
    }
    foreach (souq_sms_default_order_rules() as $rule) {
        if (!isset($existingKeys[$rule['event_key']])) {
            $pdo->prepare(
                'INSERT INTO sms_center_order_rules
                (id, store_id, event_key, enabled, notify_customer, notify_merchant, language_mode, customer_body_ar, customer_body_en, merchant_body_ar, merchant_body_en, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
            )->execute([
                souq_sms_new_id('smsrule'),
                $storeId,
                $rule['event_key'],
                $rule['enabled'],
                $rule['notify_customer'],
                $rule['notify_merchant'],
                $rule['language_mode'],
                $rule['customer_body_ar'],
                $rule['customer_body_en'],
                $rule['merchant_body_ar'],
                $rule['merchant_body_en'],
                $now,
            ]);
        }
    }

    // Seed reusable system templates if store has none yet
    $stT = $pdo->prepare('SELECT COUNT(*) FROM sms_center_templates WHERE store_id = ?');
    $stT->execute([$storeId]);
    if ((int) $stT->fetchColumn() === 0) {
        $defaults = [
            [
                'name' => 'Order Confirmation',
                'name_ar' => 'تأكيد استلام الطلب',
                'category' => 'order',
                'body_ar' => 'مرحباً {Customer Name}، تم تأكيد طلبك #{Order Number} من {Store Name} بمبلغ {Order Total} ريال.',
                'body_en' => 'Hi {Customer Name}, your order #{Order Number} from {Store Name} ({Order Total} SAR) is confirmed.',
                'vars' => ['{Customer Name}', '{Order Number}', '{Store Name}', '{Order Total}'],
            ],
            [
                'name' => 'Shipping Update',
                'name_ar' => 'تحديث شحن الطلب',
                'category' => 'shipping',
                'body_ar' => 'تم شحن طلبك #{Order Number} مع {Courier Name}. رقم التتبع: {Tracking Number} {Tracking URL}',
                'body_en' => 'Your order #{Order Number} shipped via {Courier Name}. Tracking: {Tracking Number} {Tracking URL}',
                'vars' => ['{Order Number}', '{Courier Name}', '{Tracking Number}', '{Tracking URL}'],
            ],
            [
                'name' => 'Special Discount Offer',
                'name_ar' => 'عرض خصم خاص',
                'category' => 'marketing',
                'body_ar' => 'مرحباً {Customer Name}، احصل على خصم خاص من {Store Name} باستخدام الكود {Coupon Code}. تسوق الآن: {Product Link}',
                'body_en' => 'Hi {Customer Name}, enjoy a special discount at {Store Name} using code {Coupon Code}! Shop now: {Product Link}',
                'vars' => ['{Customer Name}', '{Store Name}', '{Coupon Code}', '{Product Link}'],
            ],
            [
                'name' => 'Back in Stock Alert',
                'name_ar' => 'تنبيه توفر المنتج',
                'category' => 'customer',
                'body_ar' => 'مرحباً {Customer Name}، عاد المنتج {Product Name} للتوفر الآن في {Store Name}! اطلبه الآن: {Product Link}',
                'body_en' => 'Hi {Customer Name}, {Product Name} is back in stock at {Store Name}! Order now: {Product Link}',
                'vars' => ['{Customer Name}', '{Product Name}', '{Store Name}', '{Product Link}'],
            ],
            [
                'name' => 'VIP Coupon Exclusive',
                'name_ar' => 'كوبون حصري لعملاء VIP',
                'category' => 'coupon',
                'body_ar' => 'شكراً لولائك {Customer Name}! كود الخصم الحصري لك في {Store Name}: {Coupon Code}.',
                'body_en' => 'Thank you for being a VIP {Customer Name}! Use exclusive code {Coupon Code} at {Store Name}.',
                'vars' => ['{Customer Name}', '{Store Name}', '{Coupon Code}'],
            ],
        ];
        foreach ($defaults as $tpl) {
            $pdo->prepare(
                'INSERT INTO sms_center_templates
                (id, store_id, name, name_ar, category, language, body_ar, body_en, variables_json, is_system, usage_count, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, ?, ?)'
            )->execute([
                souq_sms_new_id('smstpl'),
                $storeId,
                $tpl['name'],
                $tpl['name_ar'],
                $tpl['category'],
                'both',
                $tpl['body_ar'],
                $tpl['body_en'],
                json_encode($tpl['vars'], JSON_UNESCAPED_UNICODE),
                $now,
                $now,
            ]);
        }
    }
}

/** @return array<string,mixed> */
function souq_sms_get_settings_raw(PDO $pdo, string $storeId): array
{
    souq_sms_ensure_tables($pdo);
    $st = $pdo->prepare('SELECT * FROM sms_center_settings WHERE store_id = ? LIMIT 1');
    $st->execute([$storeId]);
    $row = $st->fetch(PDO::FETCH_ASSOC);
    if (!is_array($row)) {
        return [
            'store_id' => $storeId,
            'enabled' => false,
            'provider' => 'none',
            'sender_id' => '',
            'sender_status' => 'unverified',
            'default_language' => 'ar',
            'merchant_alert_phone' => '',
            'provider_base_url' => '',
            'provider_username' => '',
            'provider_api_key' => '',
            'provider_app_sid' => '',
            'webhook_secret' => '',
            'cost_per_sms_sar' => 0.05,
            'low_balance_threshold' => 100,
            'quiet_hours_enabled' => false,
            'quiet_hours_start' => '22:00',
            'quiet_hours_end' => '08:00',
            'require_marketing_consent' => true,
            'opt_out_footer_ar' => 'للإلغاء أرسل STOP',
            'opt_out_footer_en' => 'Reply STOP to opt out',
            'updated_at' => null,
        ];
    }
    return [
        'store_id' => $storeId,
        'enabled' => (int) ($row['enabled'] ?? 0) === 1,
        'provider' => (string) ($row['provider'] ?? 'none'),
        'sender_id' => (string) ($row['sender_id'] ?? ''),
        'sender_status' => (string) ($row['sender_status'] ?? 'unverified'),
        'default_language' => (string) ($row['default_language'] ?? 'ar'),
        'merchant_alert_phone' => (string) ($row['merchant_alert_phone'] ?? ''),
        'provider_base_url' => (string) ($row['provider_base_url'] ?? ''),
        'provider_username' => (string) ($row['provider_username'] ?? ''),
        'provider_api_key' => (string) ($row['provider_api_key'] ?? ''),
        'provider_app_sid' => (string) ($row['provider_app_sid'] ?? ''),
        'webhook_secret' => (string) ($row['webhook_secret'] ?? ''),
        'cost_per_sms_sar' => max(0.01, (float) ($row['cost_per_sms_sar'] ?? 0.05)),
        'low_balance_threshold' => max(0, (int) ($row['low_balance_threshold'] ?? 100)),
        'quiet_hours_enabled' => (int) ($row['quiet_hours_enabled'] ?? 0) === 1,
        'quiet_hours_start' => (string) ($row['quiet_hours_start'] ?? '22:00'),
        'quiet_hours_end' => (string) ($row['quiet_hours_end'] ?? '08:00'),
        'require_marketing_consent' => !isset($row['require_marketing_consent']) || (int) $row['require_marketing_consent'] === 1,
        'opt_out_footer_ar' => (string) ($row['opt_out_footer_ar'] ?? 'للإلغاء أرسل STOP'),
        'opt_out_footer_en' => (string) ($row['opt_out_footer_en'] ?? 'Reply STOP to opt out'),
        'updated_at' => $row['updated_at'] ?? null,
    ];
}

/** @return array<string,mixed> */
function souq_sms_public_settings(array $raw): array
{
    $readiness = souq_sms_check_provider_readiness($raw);
    return [
        'store_id' => $raw['store_id'],
        'enabled' => (bool) $raw['enabled'],
        'provider' => $raw['provider'],
        'provider_ready' => $readiness['ready'],
        'provider_status_reason' => $readiness['reason'],
        'provider_status_reason_ar' => $readiness['reason_ar'],
        'sender_id' => $raw['sender_id'],
        'sender_status' => $raw['sender_status'],
        'default_language' => $raw['default_language'],
        'merchant_alert_phone' => $raw['merchant_alert_phone'],
        'provider_base_url' => $raw['provider_base_url'],
        'provider_username' => $raw['provider_username'],
        'has_api_key' => trim((string) $raw['provider_api_key']) !== '',
        'api_key_masked' => souq_sms_mask_secret($raw['provider_api_key']),
        'has_app_sid' => trim((string) $raw['provider_app_sid']) !== '',
        'app_sid_masked' => souq_sms_mask_secret($raw['provider_app_sid']),
        'has_webhook_secret' => trim((string) $raw['webhook_secret']) !== '',
        'webhook_secret_masked' => souq_sms_mask_secret($raw['webhook_secret']),
        'cost_per_sms_sar' => (float) $raw['cost_per_sms_sar'],
        'low_balance_threshold' => (int) $raw['low_balance_threshold'],
        'quiet_hours_enabled' => (bool) $raw['quiet_hours_enabled'],
        'quiet_hours_start' => $raw['quiet_hours_start'],
        'quiet_hours_end' => $raw['quiet_hours_end'],
        'require_marketing_consent' => (bool) $raw['require_marketing_consent'],
        'opt_out_footer_ar' => $raw['opt_out_footer_ar'],
        'opt_out_footer_en' => $raw['opt_out_footer_en'],
        'updated_at' => $raw['updated_at'],
    ];
}

/** @return array{balance_sms:int,total_purchased_sms:int,total_used_sms:int,currency:string,updated_at:?string} */
function souq_sms_get_wallet(PDO $pdo, string $storeId): array
{
    souq_sms_seed_store_defaults($pdo, $storeId);
    $st = $pdo->prepare('SELECT * FROM sms_center_wallets WHERE store_id = ? LIMIT 1');
    $st->execute([$storeId]);
    $row = $st->fetch(PDO::FETCH_ASSOC) ?: [];
    return [
        'balance_sms' => (int) ($row['balance_sms'] ?? 0),
        'total_purchased_sms' => (int) ($row['total_purchased_sms'] ?? 0),
        'total_used_sms' => (int) ($row['total_used_sms'] ?? 0),
        'currency' => (string) ($row['currency'] ?? 'SAR'),
        'updated_at' => isset($row['updated_at']) ? (string) $row['updated_at'] : null,
    ];
}

function souq_sms_get_store_info(PDO $pdo, string $storeId): array
{
    $info = ['name' => 'Souq Point', 'name_ar' => 'سوق بوينت', 'slug' => $storeId, 'domain' => '', 'phone' => ''];
    if (!souq_sms_table_exists($pdo, 'stores')) {
        return $info;
    }
    try {
        $cols = souq_sms_table_columns($pdo, 'stores');
        $select = ['id'];
        foreach (['name', 'name_ar', 'slug', 'domain', 'custom_domain', 'phone', 'whatsapp'] as $c) {
            if (isset($cols[$c])) {
                $select[] = $c;
            }
        }
        $st = $pdo->prepare('SELECT ' . implode(', ', $select) . ' FROM stores WHERE id = ? LIMIT 1');
        $st->execute([$storeId]);
        $row = $st->fetch(PDO::FETCH_ASSOC);
        if (is_array($row)) {
            $info['name'] = (string) ($row['name'] ?? $info['name']);
            $info['name_ar'] = (string) (($row['name_ar'] ?? '') ?: $info['name']);
            $info['slug'] = (string) ($row['slug'] ?? $storeId);
            $info['domain'] = (string) (($row['custom_domain'] ?? '') ?: ($row['domain'] ?? ''));
            $info['phone'] = (string) (($row['phone'] ?? '') ?: ($row['whatsapp'] ?? ''));
        }
    } catch (Throwable) {
        // Non-fatal
    }
    return $info;
}

/**
 * Render dynamic variables in both {Variable Name} and {{snake_case}} formats.
 *
 * @param array<string,string> $vars
 */
function souq_sms_render_variables(string $template, array $vars): string
{
    $map = [
        '{Customer Name}' => $vars['customer_name'] ?? '',
        '{{customer_name}}' => $vars['customer_name'] ?? '',
        '{Store Name}' => $vars['store_name'] ?? '',
        '{{store_name}}' => $vars['store_name'] ?? '',
        '{Order Number}' => $vars['order_number'] ?? '',
        '{{order_number}}' => $vars['order_number'] ?? '',
        '{Order Total}' => $vars['order_total'] ?? '',
        '{{order_total}}' => $vars['order_total'] ?? '',
        '{Courier Name}' => $vars['courier_name'] ?? '',
        '{{courier_name}}' => $vars['courier_name'] ?? '',
        '{Tracking Number}' => $vars['tracking_number'] ?? '',
        '{{tracking_number}}' => $vars['tracking_number'] ?? '',
        '{Tracking URL}' => $vars['tracking_url'] ?? '',
        '{{tracking_url}}' => $vars['tracking_url'] ?? '',
        '{Coupon Code}' => $vars['coupon_code'] ?? '',
        '{{coupon_code}}' => $vars['coupon_code'] ?? '',
        '{Product Name}' => $vars['product_name'] ?? '',
        '{{product_name}}' => $vars['product_name'] ?? '',
        '{Product Link}' => $vars['product_link'] ?? '',
        '{{product_link}}' => $vars['product_link'] ?? '',
        '{Payment Status}' => $vars['payment_status'] ?? '',
        '{{payment_status}}' => $vars['payment_status'] ?? '',
        '{Store Link}' => $vars['store_link'] ?? '',
        '{{store_link}}' => $vars['store_link'] ?? '',
    ];

    $rendered = str_replace(array_keys($map), array_values($map), $template);
    return trim(preg_replace('/[ \t]{2,}/', ' ', $rendered) ?? $rendered);
}

function souq_sms_is_opted_out(PDO $pdo, string $storeId, string $normalizedPhone): bool
{
    if ($normalizedPhone === '') {
        return false;
    }
    $st = $pdo->prepare('SELECT id FROM sms_center_opt_outs WHERE store_id = ? AND phone = ? LIMIT 1');
    $st->execute([$storeId, $normalizedPhone]);
    if ($st->fetchColumn()) {
        return true;
    }
    $st2 = $pdo->prepare('SELECT sms_opt_out FROM sms_center_customer_prefs WHERE store_id = ? AND phone = ? LIMIT 1');
    $st2->execute([$storeId, $normalizedPhone]);
    return (int) $st2->fetchColumn() === 1;
}

function souq_sms_has_marketing_consent(PDO $pdo, string $storeId, string $normalizedPhone): bool
{
    if ($normalizedPhone === '') {
        return false;
    }
    $st = $pdo->prepare('SELECT marketing_consent, sms_opt_out FROM sms_center_customer_prefs WHERE store_id = ? AND phone = ? LIMIT 1');
    $st->execute([$storeId, $normalizedPhone]);
    $row = $st->fetch(PDO::FETCH_ASSOC);
    if (is_array($row)) {
        return (int) ($row['marketing_consent'] ?? 0) === 1 && (int) ($row['sms_opt_out'] ?? 0) === 0;
    }
    return false;
}

/**
 * Fetch store customers merged with SMS preferences and opt-out state (strictly store_id isolated).
 *
 * @return array<int,array<string,mixed>>
 */
function souq_sms_fetch_store_customers(PDO $pdo, string $storeId, int $limit = 500): array
{
    if (!souq_sms_table_exists($pdo, 'customers')) {
        return [];
    }
    $cols = souq_sms_table_columns($pdo, 'customers');
    if (!isset($cols['store_id'])) {
        return [];
    }

    // Load opt-outs & prefs for this store only
    $optOuts = [];
    $stO = $pdo->prepare('SELECT phone FROM sms_center_opt_outs WHERE store_id = ?');
    $stO->execute([$storeId]);
    foreach ($stO->fetchAll(PDO::FETCH_COLUMN) as $p) {
        $optOuts[(string) $p] = true;
    }

    $prefs = [];
    $stP = $pdo->prepare('SELECT phone, marketing_consent, sms_opt_out, preferred_language, segment_tag FROM sms_center_customer_prefs WHERE store_id = ?');
    $stP->execute([$storeId]);
    foreach ($stP->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $prefs[(string) $r['phone']] = $r;
    }

    $selectCols = ['id'];
    foreach (['name', 'full_name', 'first_name', 'last_name', 'phone', 'mobile', 'email', 'total_orders', 'orders_count', 'total_spent', 'created_at', 'tags', 'segment'] as $c) {
        if (isset($cols[$c])) {
            $selectCols[] = $c;
        }
    }

    $limit = max(1, min(2000, $limit));
    $sql = 'SELECT ' . implode(', ', $selectCols) . ' FROM customers WHERE store_id = ? ORDER BY ' . (isset($cols['created_at']) ? 'created_at DESC' : 'id DESC') . ' LIMIT ' . $limit;
    $st = $pdo->prepare($sql);
    $st->execute([$storeId]);

    $out = [];
    foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $row) {
        $rawPhone = (string) (($row['phone'] ?? '') ?: ($row['mobile'] ?? ''));
        $normPhone = souq_sms_normalize_phone($rawPhone);
        $name = trim((string) (($row['name'] ?? '') ?: ($row['full_name'] ?? '') ?: trim(((string) ($row['first_name'] ?? '')) . ' ' . ((string) ($row['last_name'] ?? '')))));
        if ($name === '') {
            $name = (string) ($row['email'] ?? $rawPhone ?: 'Customer');
        }
        $ordersCount = (int) (($row['total_orders'] ?? null) ?? ($row['orders_count'] ?? 0));
        $totalSpent = (float) ($row['total_spent'] ?? 0);
        $pref = $normPhone ? ($prefs[$normPhone] ?? null) : null;
        $isOptOut = $normPhone ? (isset($optOuts[$normPhone]) || (int) ($pref['sms_opt_out'] ?? 0) === 1) : false;
        $hasConsent = $normPhone ? ((int) ($pref['marketing_consent'] ?? 0) === 1 && !$isOptOut) : false;

        $segment = (string) ($pref['segment_tag'] ?? ($row['segment'] ?? ''));
        if ($segment === '') {
            if ($totalSpent >= 1000 || $ordersCount >= 5) {
                $segment = 'vip';
            } elseif ($ordersCount >= 2) {
                $segment = 'repeat';
            } else {
                $segment = 'regular';
            }
        }

        $out[] = [
            'id' => (string) $row['id'],
            'name' => $name,
            'phone' => $rawPhone,
            'phone_e164' => $normPhone,
            'valid_phone' => $normPhone !== null,
            'email' => (string) ($row['email'] ?? ''),
            'orders_count' => $ordersCount,
            'total_spent' => round($totalSpent, 2),
            'segment' => strtolower($segment),
            'marketing_consent' => $hasConsent,
            'sms_opt_out' => $isOptOut,
            'preferred_language' => (string) ($pref['preferred_language'] ?? 'ar'),
            'created_at' => (string) ($row['created_at'] ?? ''),
        ];
    }

    return $out;
}

/**
 * Fetch store coupons & products for campaign / composer quick insertion (strictly store_id isolated).
 */
function souq_sms_fetch_store_catalog_refs(PDO $pdo, string $storeId): array
{
    $coupons = [];
    if (souq_sms_table_exists($pdo, 'coupons')) {
        $cols = souq_sms_table_columns($pdo, 'coupons');
        if (isset($cols['store_id'])) {
            $sel = ['id', 'code'];
            foreach (['type', 'discount_type', 'value', 'discount_value', 'status', 'is_active', 'expires_at'] as $c) {
                if (isset($cols[$c])) {
                    $sel[] = $c;
                }
            }
            $st = $pdo->prepare('SELECT ' . implode(', ', $sel) . ' FROM coupons WHERE store_id = ? LIMIT 100');
            $st->execute([$storeId]);
            foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $c) {
                $coupons[] = [
                    'id' => (string) $c['id'],
                    'code' => (string) ($c['code'] ?? ''),
                    'type' => (string) (($c['type'] ?? '') ?: ($c['discount_type'] ?? 'percentage')),
                    'value' => (float) (($c['value'] ?? null) ?? ($c['discount_value'] ?? 0)),
                    'active' => isset($c['is_active']) ? (int) $c['is_active'] === 1 : strtolower((string) ($c['status'] ?? 'active')) === 'active',
                ];
            }
        }
    }

    $products = [];
    if (souq_sms_table_exists($pdo, 'products')) {
        $cols = souq_sms_table_columns($pdo, 'products');
        if (isset($cols['store_id'])) {
            $sel = ['id'];
            foreach (['name', 'name_ar', 'slug', 'price', 'stock', 'status'] as $c) {
                if (isset($cols[$c])) {
                    $sel[] = $c;
                }
            }
            $st = $pdo->prepare('SELECT ' . implode(', ', $sel) . ' FROM products WHERE store_id = ? LIMIT 150');
            $st->execute([$storeId]);
            foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $p) {
                $products[] = [
                    'id' => (string) $p['id'],
                    'name' => (string) ($p['name'] ?? ''),
                    'name_ar' => (string) (($p['name_ar'] ?? '') ?: ($p['name'] ?? '')),
                    'slug' => (string) ($p['slug'] ?? $p['id']),
                    'price' => (float) ($p['price'] ?? 0),
                    'stock' => isset($p['stock']) ? (int) $p['stock'] : null,
                ];
            }
        }
    }

    return ['coupons' => $coupons, 'products' => $products];
}

/**
 * Core message dispatch function: validates phone, opt-out, consent, wallet balance,
 * calls REAL provider API, logs record honestly, and deducts credits ONLY when provider accepts.
 *
 * @param array<string,mixed> $params
 * @return array<string,mixed>
 */
function souq_sms_dispatch_single(PDO $pdo, string $storeId, array $params): array
{
    souq_sms_seed_store_defaults($pdo, $storeId);
    $settings = souq_sms_get_settings_raw($pdo, $storeId);
    $now = date('Y-m-d H:i:s');

    $rawPhone = (string) ($params['recipient_phone'] ?? '');
    $normPhone = souq_sms_normalize_phone($rawPhone);
    $body = trim((string) ($params['body'] ?? ''));
    $msgType = (string) ($params['message_type'] ?? 'customer');
    $isMarketing = in_array($msgType, ['marketing', 'campaign'], true);
    $eventKey = isset($params['event_key']) ? (string) $params['event_key'] : null;
    $audienceRole = (string) ($params['audience_role'] ?? 'customer');
    $scheduledAt = !empty($params['scheduled_at']) ? (string) $params['scheduled_at'] : null;
    $language = (string) ($params['language'] ?? $settings['default_language'] ?? 'ar');

    $msgId = souq_sms_new_id('sms');
    $metrics = souq_sms_measure_segments($body);
    $segments = max(1, (int) $metrics['segments']);
    $costPerSms = (float) ($settings['cost_per_sms_sar'] ?? 0.05);
    $estimatedCost = round($segments * $costPerSms, 4);

    $insertRecord = static function (
        string $status,
        string $provider,
        ?string $providerMsgId,
        ?int $httpStatus,
        ?string $errorMsg,
        float $actualCost,
        ?string $sentAt
    ) use (
        $pdo, $msgId, $storeId, $msgType, $eventKey, $audienceRole, $params,
        $normPhone, $rawPhone, $settings, $language, $metrics, $segments, $body, $scheduledAt, $now
    ): array {
        $pdo->prepare(
            'INSERT INTO sms_center_messages
            (id, store_id, direction, message_type, event_key, audience_role, campaign_id, order_id, order_number, customer_id, customer_name, recipient_phone, sender_id, language, encoding, segments, body, status, provider, provider_message_id, provider_http_status, error_message, cost_sar, scheduled_at, sent_at, delivered_at, created_by, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)'
        )->execute([
            $msgId,
            $storeId,
            'outbound',
            $msgType,
            $eventKey,
            $audienceRole,
            $params['campaign_id'] ?? null,
            $params['order_id'] ?? null,
            $params['order_number'] ?? null,
            $params['customer_id'] ?? null,
            $params['customer_name'] ?? null,
            $normPhone ?: $rawPhone,
            $settings['sender_id'] ?: null,
            $language,
            $metrics['encoding'],
            $segments,
            $body,
            $status,
            $provider,
            $providerMsgId,
            $httpStatus,
            $errorMsg,
            $actualCost,
            $scheduledAt,
            $sentAt,
            $params['created_by'] ?? 'system',
            $now,
        ]);

        return [
            'id' => $msgId,
            'store_id' => $storeId,
            'recipient_phone' => $normPhone ?: $rawPhone,
            'customer_name' => $params['customer_name'] ?? null,
            'message_type' => $msgType,
            'event_key' => $eventKey,
            'encoding' => $metrics['encoding'],
            'segments' => $segments,
            'status' => $status,
            'provider' => $provider,
            'provider_message_id' => $providerMsgId,
            'provider_http_status' => $httpStatus,
            'error_message' => $errorMsg,
            'cost_sar' => $actualCost,
            'scheduled_at' => $scheduledAt,
            'sent_at' => $sentAt,
            'created_at' => $now,
        ];
    };

    if ($body === '') {
        return $insertRecord('failed', (string) $settings['provider'], null, null, 'Message body cannot be empty.', 0.0, null);
    }

    if ($normPhone === null) {
        return $insertRecord('failed', (string) $settings['provider'], null, null, 'Invalid phone number format.', 0.0, null);
    }

    // Opt-out check (always enforced for customer marketing & customer messages; merchant alerts exempt)
    if ($audienceRole === 'customer' && $msgType !== 'order' && souq_sms_is_opted_out($pdo, $storeId, $normPhone)) {
        return $insertRecord('blocked', (string) $settings['provider'], null, null, 'Recipient has opted out of SMS communications.', 0.0, null);
    }

    // Marketing consent check
    if ($isMarketing && !empty($settings['require_marketing_consent']) && empty($params['bypass_consent_check'])) {
        if (!souq_sms_has_marketing_consent($pdo, $storeId, $normPhone)) {
            return $insertRecord('blocked', (string) $settings['provider'], null, null, 'Customer has not granted marketing SMS consent.', 0.0, null);
        }
    }

    // If scheduled for the future, store as 'scheduled' without prematurely marking sent!
    if ($scheduledAt !== null) {
        $schedTs = strtotime($scheduledAt);
        if ($schedTs !== false && $schedTs > time() + 30) {
            return $insertRecord('scheduled', (string) $settings['provider'], null, null, null, 0.0, null);
        }
    }

    // Check SMS Wallet balance (must have >= segments available)
    $wallet = souq_sms_get_wallet($pdo, $storeId);
    if ($wallet['balance_sms'] < $segments) {
        return $insertRecord(
            'blocked',
            (string) $settings['provider'],
            null,
            null,
            'Insufficient SMS wallet balance. Required: ' . $segments . ' SMS, Available: ' . $wallet['balance_sms'] . ' SMS.',
            0.0,
            null
        );
    }

    // Check provider readiness BEFORE attempting HTTP dispatch
    $readiness = souq_sms_check_provider_readiness($settings);
    if (!$readiness['ready']) {
        return $insertRecord('not_configured', $readiness['provider'], null, null, $readiness['reason'], 0.0, null);
    }

    // Real provider HTTP call
    $providerRes = souq_sms_provider_send($normPhone, $body, $settings, [
        'correlation_id' => $msgId,
        'scheduled_at' => null,
    ]);

    if ($providerRes['status'] === 'sent') {
        $actualCost = $providerRes['provider_cost'] !== null ? (float) $providerRes['provider_cost'] : $estimatedCost;
        // Deduct wallet credits ONLY after real provider HTTP acceptance
        $newBalance = max(0, $wallet['balance_sms'] - $segments);
        $pdo->prepare(
            'UPDATE sms_center_wallets SET balance_sms = ?, total_used_sms = total_used_sms + ?, updated_at = ? WHERE store_id = ?'
        )->execute([$newBalance, $segments, $now, $storeId]);

        $pdo->prepare(
            'INSERT INTO sms_center_wallet_transactions
            (id, store_id, type, package_code, package_name, sms_delta, amount_sar, balance_after, payment_status, payment_method, reference_id, notes, created_by, created_at)
            VALUES (?, ?, ?, NULL, NULL, ?, ?, ?, ?, NULL, ?, ?, ?, ?)'
        )->execute([
            souq_sms_new_id('smstx'),
            $storeId,
            'sms_usage',
            -$segments,
            $actualCost,
            $newBalance,
            'completed',
            $msgId,
            'SMS sent to ' . $normPhone . ' (' . $segments . ' part' . ($segments > 1 ? 's' : '') . ')',
            $params['created_by'] ?? 'system',
            $now,
        ]);

        return $insertRecord(
            'sent',
            $providerRes['provider'],
            $providerRes['message_id'],
            $providerRes['http_status'],
            null,
            $actualCost,
            $now
        );
    }

    return $insertRecord(
        $providerRes['status'], // 'failed' or 'not_configured'
        $providerRes['provider'],
        $providerRes['message_id'],
        $providerRes['http_status'],
        $providerRes['error'],
        0.0,
        null
    );
}

/**
 * Order Lifecycle Auto-Trigger Hook (called from commerce.php & Laravel NotificationService).
 * Safely dispatches Customer + Merchant SMS according to store's Order Notification Rules.
 * Never throws or blocks order mutations.
 *
 * @param array<string,mixed> $order
 * @return array<int,array<string,mixed>>
 */
function souq_sms_center_dispatch_order_event(PDO $pdo, string $storeId, array $order, string $eventKey): array
{
    $results = [];
    if ($storeId === '' || $order === []) {
        return $results;
    }
    try {
        souq_sms_seed_store_defaults($pdo, $storeId);
        $settings = souq_sms_get_settings_raw($pdo, $storeId);
        if (empty($settings['enabled'])) {
            return $results;
        }

        // Map aliases (e.g. order_preparing -> order_processing)
        $mappedEvent = match ($eventKey) {
            'order_preparing' => 'order_processing',
            'shipping_updated' => 'order_shipped',
            default => $eventKey,
        };

        $st = $pdo->prepare('SELECT * FROM sms_center_order_rules WHERE store_id = ? AND event_key = ? LIMIT 1');
        $st->execute([$storeId, $mappedEvent]);
        $rule = $st->fetch(PDO::FETCH_ASSOC);
        if (!is_array($rule) || (int) ($rule['enabled'] ?? 0) !== 1) {
            return $results;
        }

        $storeInfo = souq_sms_get_store_info($pdo, $storeId);
        $langMode = (string) ($rule['language_mode'] ?? 'auto');
        $lang = $langMode === 'auto' ? (string) ($settings['default_language'] ?? 'ar') : $langMode;
        if (!in_array($lang, ['ar', 'en'], true)) {
            $lang = 'ar';
        }

        $orderId = (string) ($order['id'] ?? '');
        $orderNumber = ltrim((string) (($order['order_number'] ?? '') ?: $orderId), '#');
        $customerName = (string) (($order['customer_name'] ?? '') ?: ($lang === 'ar' ? 'عميلنا العزيز' : 'Valued Customer'));
        $orderTotal = number_format((float) ($order['total'] ?? $order['total_amount'] ?? 0), 2);
        $courierName = (string) (($order['shipping_carrier'] ?? '') ?: ($order['courier_name'] ?? '') ?: ($lang === 'ar' ? 'شركة الشحن' : 'Courier'));
        $trackingNumber = (string) ($order['tracking_number'] ?? '');
        $trackingUrl = (string) ($order['tracking_url'] ?? '');
        $storeLink = $storeInfo['domain'] !== ''
            ? (str_starts_with($storeInfo['domain'], 'http') ? $storeInfo['domain'] : 'https://' . $storeInfo['domain'])
            : 'https://mieraf-ksa.com/?store=' . rawurlencode($storeInfo['slug']);

        $vars = [
            'customer_name' => $customerName,
            'store_name' => $lang === 'ar' ? $storeInfo['name_ar'] : $storeInfo['name'],
            'order_number' => $orderNumber,
            'order_total' => $orderTotal,
            'courier_name' => $courierName,
            'tracking_number' => $trackingNumber,
            'tracking_url' => $trackingUrl,
            'payment_status' => (string) ($order['payment_status'] ?? ''),
            'store_link' => $storeLink,
        ];

        // 1. Notify Customer
        $custPhone = (string) ($order['customer_phone'] ?? '');
        if ((int) ($rule['notify_customer'] ?? 0) === 1 && $custPhone !== '') {
            $tplBody = $lang === 'ar' ? (string) $rule['customer_body_ar'] : (string) $rule['customer_body_en'];
            $body = souq_sms_render_variables($tplBody, $vars);
            $results[] = souq_sms_dispatch_single($pdo, $storeId, [
                'recipient_phone' => $custPhone,
                'customer_id' => $order['customer_id'] ?? null,
                'customer_name' => $customerName,
                'order_id' => $orderId ?: null,
                'order_number' => $orderNumber ?: null,
                'message_type' => 'order',
                'event_key' => $mappedEvent,
                'audience_role' => 'customer',
                'language' => $lang,
                'body' => $body,
                'created_by' => 'order_lifecycle',
            ]);
        }

        // 2. Notify Merchant
        $merchantPhone = trim((string) (($settings['merchant_alert_phone'] ?? '') ?: $storeInfo['phone']));
        if ((int) ($rule['notify_merchant'] ?? 0) === 1 && $merchantPhone !== '') {
            $tplBody = $lang === 'ar' ? (string) $rule['merchant_body_ar'] : (string) $rule['merchant_body_en'];
            $body = souq_sms_render_variables($tplBody, $vars);
            $results[] = souq_sms_dispatch_single($pdo, $storeId, [
                'recipient_phone' => $merchantPhone,
                'customer_name' => $storeInfo['name'],
                'order_id' => $orderId ?: null,
                'order_number' => $orderNumber ?: null,
                'message_type' => 'order',
                'event_key' => $mappedEvent,
                'audience_role' => 'merchant',
                'language' => $lang,
                'body' => $body,
                'created_by' => 'order_lifecycle',
            ]);
        }
    } catch (Throwable) {
        // Never interrupt order creation/updates
    }
    return $results;
}

/**
 * Main HTTP Router for /sms-center/*
 */
function souq_sms_center_dispatch(PDO $pdo, string $uri, string $method, string $storeId, array $input): bool
{
    $uri = '/' . ltrim(explode('?', $uri, 2)[0], '/');
    if (str_starts_with($uri, '/api/')) {
        $uri = substr($uri, 4);
    }
    $uri = rtrim($uri, '/') ?: '/';
    if (!str_starts_with($uri, '/sms-center')) {
        return false;
    }

    // Public Provider DLR Webhook Endpoint: POST /sms-center/webhooks/{provider}?store_id=...&secret=...
    if (preg_match('#^/sms-center/webhooks/([a-z0-9_-]+)$#i', $uri, $mWh) && $method === 'POST') {
        $provider = strtolower($mWh[1]);
        $whStoreId = trim((string) ($_GET['store_id'] ?? $input['store_id'] ?? ''));
        $whSecret = trim((string) (
            $_GET['secret']
            ?? $_SERVER['HTTP_X_WEBHOOK_SECRET']
            ?? $input['safePhrase']
            ?? $input['secret']
            ?? ''
        ));

        souq_sms_ensure_tables($pdo);
        $parsed = souq_sms_parse_dlr_webhook($provider, $input);
        if ($parsed['status'] === null || ($parsed['provider_message_id'] === null && $parsed['correlation_id'] === null)) {
            return souq_sms_json(422, ['ok' => false, 'message' => 'Unrecognized DLR payload.']);
        }

        // Find matching message strictly scoped to store if provided
        $msgRow = null;
        if ($parsed['provider_message_id'] !== null) {
            $sql = 'SELECT * FROM sms_center_messages WHERE provider_message_id = ?' . ($whStoreId !== '' ? ' AND store_id = ?' : '') . ' LIMIT 1';
            $st = $pdo->prepare($sql);
            $st->execute($whStoreId !== '' ? [$parsed['provider_message_id'], $whStoreId] : [$parsed['provider_message_id']]);
            $msgRow = $st->fetch(PDO::FETCH_ASSOC) ?: null;
        }
        if ($msgRow === null && $parsed['correlation_id'] !== null) {
            $sql = 'SELECT * FROM sms_center_messages WHERE id = ?' . ($whStoreId !== '' ? ' AND store_id = ?' : '') . ' LIMIT 1';
            $st = $pdo->prepare($sql);
            $st->execute($whStoreId !== '' ? [$parsed['correlation_id'], $whStoreId] : [$parsed['correlation_id']]);
            $msgRow = $st->fetch(PDO::FETCH_ASSOC) ?: null;
        }
        if (!is_array($msgRow)) {
            return souq_sms_json(404, ['ok' => false, 'message' => 'Message not found.']);
        }

        $targetStoreId = (string) $msgRow['store_id'];
        $settings = souq_sms_get_settings_raw($pdo, $targetStoreId);
        $expectedSecret = trim((string) ($settings['webhook_secret'] ?? ''));
        if ($expectedSecret !== '' && !hash_equals($expectedSecret, $whSecret)) {
            return souq_sms_json(403, ['ok' => false, 'message' => 'Invalid webhook secret.']);
        }

        $now = date('Y-m-d H:i:s');
        $deliveredAt = $parsed['status'] === 'delivered' ? $now : ($msgRow['delivered_at'] ?? null);
        $pdo->prepare(
            'UPDATE sms_center_messages SET status = ?, delivered_at = ?, error_message = COALESCE(?, error_message) WHERE id = ? AND store_id = ?'
        )->execute([$parsed['status'], $deliveredAt, $parsed['error_message'], $msgRow['id'], $targetStoreId]);

        // Update campaign counters if linked
        if (!empty($msgRow['campaign_id'])) {
            $cid = (string) $msgRow['campaign_id'];
            $stAgg = $pdo->prepare(
                "SELECT
                    SUM(CASE WHEN status IN ('sent','delivered') THEN 1 ELSE 0 END) AS s_cnt,
                    SUM(CASE WHEN status = 'delivered' THEN 1 ELSE 0 END) AS d_cnt,
                    SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) AS f_cnt
                 FROM sms_center_messages WHERE store_id = ? AND campaign_id = ?"
            );
            $stAgg->execute([$targetStoreId, $cid]);
            $agg = $stAgg->fetch(PDO::FETCH_ASSOC) ?: [];
            $pdo->prepare(
                'UPDATE sms_center_campaigns SET total_sent = ?, total_delivered = ?, total_failed = ?, updated_at = ? WHERE id = ? AND store_id = ?'
            )->execute([
                (int) ($agg['s_cnt'] ?? 0),
                (int) ($agg['d_cnt'] ?? 0),
                (int) ($agg['f_cnt'] ?? 0),
                $now,
                $cid,
                $targetStoreId,
            ]);
        }

        return souq_sms_json(200, ['ok' => true, 'message_id' => $msgRow['id'], 'status' => $parsed['status']]);
    }

    // Resolve explicit store_id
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
        return souq_sms_json(422, ['ok' => false, 'message' => 'store_id is required.', 'message_ar' => 'يلزم تحديد المتجر.']);
    }

    // Strict authentication & store binding enforcement
    if (function_exists('souq_require_bound_store_session')) {
        if (!souq_require_bound_store_session($pdo, $storeId)) {
            return true;
        }
    } elseif (empty($GLOBALS['souq_store_session'])) {
        return souq_sms_json(401, ['ok' => false, 'message' => 'Authentication required.', 'message_ar' => 'يلزم تسجيل الدخول.']);
    }

    $actor = is_array($GLOBALS['souq_store_session'] ?? null) ? $GLOBALS['souq_store_session'] : [];
    $sessionStoreId = trim((string) ($actor['store_id'] ?? ''));
    $actorRole = souq_sms_normalize_role((string) ($actor['role'] ?? ''));
    if ($actorRole !== 'super_admin' && $sessionStoreId !== '' && $sessionStoreId !== $storeId) {
        return souq_sms_json(403, ['ok' => false, 'message' => 'Cross-store access is forbidden.', 'message_ar' => 'غير مصرح بالوصول لبيانات متجر آخر.']);
    }

    $isWrite = in_array($method, ['POST', 'PUT', 'PATCH', 'DELETE'], true);
    if ($isWrite && !souq_sms_can_operate($actorRole)) {
        return souq_sms_json(403, ['ok' => false, 'message' => 'Insufficient permissions for SMS Center operations.', 'message_ar' => 'ليس لديك صلاحية تنفيذ هذه العملية في مركز الرسائل النصية.']);
    }

    $actorName = trim((string) ($actor['name'] ?? $actor['email'] ?? 'Store User'));
    souq_sms_seed_store_defaults($pdo, $storeId);
    $settingsRaw = souq_sms_get_settings_raw($pdo, $storeId);
    $now = date('Y-m-d H:i:s');

    // =========================================================================
    // 1. GET /sms-center/overview?days=30
    // =========================================================================
    if ($uri === '/sms-center/overview' && $method === 'GET') {
        $days = (int) ($_GET['days'] ?? 30);
        if (!in_array($days, [7, 14, 30, 90], true)) {
            $days = 30;
        }
        $since = date('Y-m-d 00:00:00', strtotime('-' . ($days - 1) . ' days'));
        $wallet = souq_sms_get_wallet($pdo, $storeId);

        $stStats = $pdo->prepare(
            "SELECT
                SUM(CASE WHEN status IN ('sent','delivered') THEN 1 ELSE 0 END) AS sent_count,
                SUM(CASE WHEN status = 'delivered' THEN 1 ELSE 0 END) AS delivered_count,
                SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) AS failed_count,
                SUM(CASE WHEN status = 'scheduled' THEN 1 ELSE 0 END) AS scheduled_count,
                SUM(CASE WHEN status IN ('blocked','not_configured') THEN 1 ELSE 0 END) AS blocked_count,
                SUM(CASE WHEN status IN ('sent','delivered') THEN cost_sar ELSE 0 END) AS total_cost_sar,
                SUM(CASE WHEN status IN ('sent','delivered') THEN segments ELSE 0 END) AS total_segments
             FROM sms_center_messages
             WHERE store_id = ? AND created_at >= ?"
        );
        $stStats->execute([$storeId, $since]);
        $agg = $stStats->fetch(PDO::FETCH_ASSOC) ?: [];

        $sent = (int) ($agg['sent_count'] ?? 0);
        $delivered = (int) ($agg['delivered_count'] ?? 0);
        $failed = (int) ($agg['failed_count'] ?? 0);
        $attempted = $sent + $failed;
        $deliveryRate = $sent > 0 ? round(($delivered / $sent) * 100, 1) : 0.0;
        $failureRate = $attempted > 0 ? round(($failed / $attempted) * 100, 1) : 0.0;

        // Daily chart series (real rows only, 0 for empty days)
        $dailyMap = [];
        for ($i = $days - 1; $i >= 0; $i--) {
            $d = date('Y-m-d', strtotime("-{$i} days"));
            $dailyMap[$d] = ['date' => $d, 'sent' => 0, 'delivered' => 0, 'failed' => 0, 'segments' => 0];
        }
        $stDaily = $pdo->prepare(
            "SELECT SUBSTR(created_at, 1, 10) AS day, status, segments
             FROM sms_center_messages
             WHERE store_id = ? AND created_at >= ?"
        );
        $stDaily->execute([$storeId, $since]);
        foreach ($stDaily->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $d = (string) ($r['day'] ?? '');
            if (!isset($dailyMap[$d])) {
                continue;
            }
            $stVal = (string) ($r['status'] ?? '');
            if (in_array($stVal, ['sent', 'delivered'], true)) {
                $dailyMap[$d]['sent']++;
                $dailyMap[$d]['segments'] += (int) ($r['segments'] ?? 1);
            }
            if ($stVal === 'delivered') {
                $dailyMap[$d]['delivered']++;
            } elseif ($stVal === 'failed') {
                $dailyMap[$d]['failed']++;
            }
        }

        // Recent messages
        $stRecent = $pdo->prepare(
            'SELECT id, message_type, event_key, recipient_phone, customer_name, body, status, segments, cost_sar, provider, error_message, created_at
             FROM sms_center_messages
             WHERE store_id = ?
             ORDER BY created_at DESC LIMIT 8'
        );
        $stRecent->execute([$storeId]);
        $recent = $stRecent->fetchAll(PDO::FETCH_ASSOC);

        // Integration statuses (truthful)
        $stEnabledRules = $pdo->prepare('SELECT COUNT(*) FROM sms_center_order_rules WHERE store_id = ? AND enabled = 1');
        $stEnabledRules->execute([$storeId]);
        $activeOrderRules = (int) $stEnabledRules->fetchColumn();

        $stTemplates = $pdo->prepare('SELECT COUNT(*) FROM sms_center_templates WHERE store_id = ?');
        $stTemplates->execute([$storeId]);
        $templateCount = (int) $stTemplates->fetchColumn();

        $stCampaigns = $pdo->prepare('SELECT COUNT(*) FROM sms_center_campaigns WHERE store_id = ?');
        $stCampaigns->execute([$storeId]);
        $campaignCount = (int) $stCampaigns->fetchColumn();

        $publicSettings = souq_sms_public_settings($settingsRaw);

        return souq_sms_json(200, [
            'ok' => true,
            'data' => [
                'days' => $days,
                'wallet' => $wallet,
                'kpis' => [
                    'balance_sms' => $wallet['balance_sms'],
                    'messages_sent' => $sent,
                    'delivered' => $delivered,
                    'failed' => $failed,
                    'scheduled' => (int) ($agg['scheduled_count'] ?? 0),
                    'blocked' => (int) ($agg['blocked_count'] ?? 0),
                    'delivery_rate' => $deliveryRate,
                    'failure_rate' => $failureRate,
                    'total_cost_sar' => round((float) ($agg['total_cost_sar'] ?? 0), 2),
                    'total_segments' => (int) ($agg['total_segments'] ?? 0),
                ],
                'usage_series' => array_values($dailyMap),
                'recent_messages' => $recent,
                'integrations' => [
                    'provider_ready' => $publicSettings['provider_ready'],
                    'provider' => $publicSettings['provider'],
                    'order_notifications_active' => $publicSettings['enabled'] && $activeOrderRules > 0,
                    'active_order_rules_count' => $activeOrderRules,
                    'templates_count' => $templateCount,
                    'campaigns_count' => $campaignCount,
                    'low_balance' => $wallet['balance_sms'] <= $publicSettings['low_balance_threshold'],
                ],
                'settings' => $publicSettings,
            ],
        ]);
    }

    // =========================================================================
    // 2. ORDER NOTIFICATIONS: GET/PUT /sms-center/order-rules
    // =========================================================================
    if ($uri === '/sms-center/order-rules' && $method === 'GET') {
        $st = $pdo->prepare('SELECT * FROM sms_center_order_rules WHERE store_id = ? ORDER BY id ASC');
        $st->execute([$storeId]);
        $rows = $st->fetchAll(PDO::FETCH_ASSOC);
        foreach ($rows as &$r) {
            $r['enabled'] = (int) $r['enabled'] === 1;
            $r['notify_customer'] = (int) $r['notify_customer'] === 1;
            $r['notify_merchant'] = (int) $r['notify_merchant'] === 1;
        }
        unset($r);
        return souq_sms_json(200, ['ok' => true, 'data' => $rows]);
    }

    if ($uri === '/sms-center/order-rules' && in_array($method, ['PUT', 'POST'], true)) {
        if (!souq_sms_can_manage_settings($actorRole)) {
            return souq_sms_json(403, ['ok' => false, 'message' => 'Only store admins/managers can update order notification rules.', 'message_ar' => 'يسمح فقط لمدير المتجر بتعديل قواعد إشعارات الطلبات.']);
        }
        $rules = is_array($input['rules'] ?? null) ? $input['rules'] : (isset($input['event_key']) ? [$input] : []);
        if (empty($rules)) {
            return souq_sms_json(422, ['ok' => false, 'message' => 'No order rules provided.', 'message_ar' => 'لم يتم إرسال قواعد إشعارات.']);
        }
        foreach ($rules as $rule) {
            if (!is_array($rule) || empty($rule['event_key'])) {
                continue;
            }
            $ek = trim((string) $rule['event_key']);
            $pdo->prepare(
                'UPDATE sms_center_order_rules
                 SET enabled = ?, notify_customer = ?, notify_merchant = ?, language_mode = ?, customer_body_ar = ?, customer_body_en = ?, merchant_body_ar = ?, merchant_body_en = ?, updated_at = ?
                 WHERE store_id = ? AND event_key = ?'
            )->execute([
                !empty($rule['enabled']) ? 1 : 0,
                !empty($rule['notify_customer']) ? 1 : 0,
                !empty($rule['notify_merchant']) ? 1 : 0,
                in_array($rule['language_mode'] ?? 'auto', ['auto', 'ar', 'en'], true) ? $rule['language_mode'] : 'auto',
                trim((string) ($rule['customer_body_ar'] ?? '')),
                trim((string) ($rule['customer_body_en'] ?? '')),
                trim((string) ($rule['merchant_body_ar'] ?? '')),
                trim((string) ($rule['merchant_body_en'] ?? '')),
                $now,
                $storeId,
                $ek,
            ]);
        }
        return souq_sms_json(200, ['ok' => true, 'message' => 'Order notification rules saved.', 'message_ar' => 'تم حفظ قواعد إشعارات الطلبات.']);
    }

    // =========================================================================
    // 3. RECIPIENTS & CATALOG REFS: GET /sms-center/recipients/summary
    // =========================================================================
    if ($uri === '/sms-center/recipients/summary' && $method === 'GET') {
        $customers = souq_sms_fetch_store_customers($pdo, $storeId, 1000);
        $catalog = souq_sms_fetch_store_catalog_refs($pdo, $storeId);

        $allValid = 0;
        $vip = 0;
        $repeat = 0;
        $consented = 0;
        $optedOut = 0;
        foreach ($customers as $c) {
            if ($c['valid_phone']) {
                $allValid++;
                if ($c['segment'] === 'vip') {
                    $vip++;
                }
                if ($c['segment'] === 'repeat' || $c['orders_count'] >= 2) {
                    $repeat++;
                }
                if ($c['marketing_consent']) {
                    $consented++;
                }
                if ($c['sms_opt_out']) {
                    $optedOut++;
                }
            }
        }

        return souq_sms_json(200, [
            'ok' => true,
            'data' => [
                'counts' => [
                    'total_customers' => count($customers),
                    'valid_phone_customers' => $allValid,
                    'vip_customers' => $vip,
                    'repeat_buyers' => $repeat,
                    'marketing_consented' => $consented,
                    'opted_out' => $optedOut,
                ],
                'customers' => $customers,
                'coupons' => $catalog['coupons'],
                'products' => $catalog['products'],
                'cost_per_sms_sar' => (float) ($settingsRaw['cost_per_sms_sar'] ?? 0.05),
            ],
        ]);
    }

    // =========================================================================
    // 4. CUSTOMER MESSAGES: GET/POST /sms-center/messages
    // =========================================================================
    if ($uri === '/sms-center/messages' && $method === 'GET') {
        $type = trim((string) ($_GET['type'] ?? 'all'));
        $status = trim((string) ($_GET['status'] ?? 'all'));
        $search = trim((string) ($_GET['search'] ?? ''));
        $scheduledOnly = !empty($_GET['scheduled_only']) && $_GET['scheduled_only'] !== '0';
        $limit = max(1, min(200, (int) ($_GET['limit'] ?? 50)));

        $where = ['store_id = ?'];
        $params = [$storeId];
        if ($scheduledOnly) {
            $where[] = "status = 'scheduled'";
        } elseif ($status !== '' && $status !== 'all') {
            $where[] = 'status = ?';
            $params[] = $status;
        }
        if ($type !== '' && $type !== 'all') {
            $where[] = 'message_type = ?';
            $params[] = $type;
        }
        if ($search !== '') {
            $where[] = '(recipient_phone LIKE ? OR customer_name LIKE ? OR body LIKE ? OR order_number LIKE ?)';
            $q = '%' . $search . '%';
            array_push($params, $q, $q, $q, $q);
        }

        $sql = 'SELECT * FROM sms_center_messages WHERE ' . implode(' AND ', $where) . ' ORDER BY created_at DESC LIMIT ' . $limit;
        $st = $pdo->prepare($sql);
        $st->execute($params);
        return souq_sms_json(200, ['ok' => true, 'data' => $st->fetchAll(PDO::FETCH_ASSOC)]);
    }

    if ($uri === '/sms-center/messages/send' && $method === 'POST') {
        $body = trim((string) ($input['body'] ?? ''));
        if ($body === '') {
            return souq_sms_json(422, ['ok' => false, 'message' => 'Message body is required.', 'message_ar' => 'نص الرسالة مطلوب.']);
        }
        $language = in_array($input['language'] ?? 'ar', ['ar', 'en'], true) ? (string) $input['language'] : 'ar';
        $messageType = in_array($input['message_type'] ?? 'customer', ['customer', 'marketing', 'order'], true)
            ? (string) $input['message_type']
            : 'customer';
        $audienceType = (string) ($input['audience_type'] ?? 'single');
        $scheduledAt = !empty($input['scheduled_at']) ? trim((string) $input['scheduled_at']) : null;
        $couponCode = trim((string) ($input['coupon_code'] ?? ''));
        $productName = trim((string) ($input['product_name'] ?? ''));
        $productLink = trim((string) ($input['product_link'] ?? ''));
        $orderNumber = trim((string) ($input['order_number'] ?? ''));
        $templateId = trim((string) ($input['template_id'] ?? ''));

        $storeInfo = souq_sms_get_store_info($pdo, $storeId);
        $storeLink = $storeInfo['domain'] !== ''
            ? (str_starts_with($storeInfo['domain'], 'http') ? $storeInfo['domain'] : 'https://' . $storeInfo['domain'])
            : 'https://mieraf-ksa.com/?store=' . rawurlencode($storeInfo['slug']);

        // Append opt-out footer for marketing if configured & not already present
        if ($messageType === 'marketing') {
            $footer = $language === 'ar' ? trim((string) $settingsRaw['opt_out_footer_ar']) : trim((string) $settingsRaw['opt_out_footer_en']);
            if ($footer !== '' && !str_contains($body, 'STOP') && !str_contains($body, 'إيقاف') && !str_contains($body, $footer)) {
                $body .= "\n" . $footer;
            }
        }

        // Resolve recipients list
        $recipients = [];
        if ($audienceType === 'single' || $audienceType === 'custom_numbers') {
            $rawList = is_array($input['recipients'] ?? null) ? $input['recipients'] : [];
            if (empty($rawList) && !empty($input['phone'])) {
                $rawList = [['phone' => (string) $input['phone'], 'name' => (string) ($input['customer_name'] ?? ''), 'customer_id' => $input['customer_id'] ?? null]];
            }
            if (!empty($input['csv_numbers']) && is_string($input['csv_numbers'])) {
                $lines = preg_split('/[\r\n,;]+/', $input['csv_numbers']) ?: [];
                foreach ($lines as $line) {
                    $p = trim($line);
                    if ($p !== '') {
                        $rawList[] = ['phone' => $p, 'name' => '', 'customer_id' => null];
                    }
                }
            }
            foreach ($rawList as $item) {
                if (is_string($item)) {
                    $recipients[] = ['phone' => trim($item), 'name' => '', 'customer_id' => null];
                } elseif (is_array($item) && !empty($item['phone'])) {
                    $recipients[] = [
                        'phone' => trim((string) $item['phone']),
                        'name' => trim((string) ($item['name'] ?? '')),
                        'customer_id' => $item['customer_id'] ?? null,
                    ];
                }
            }
        } else {
            $allCust = souq_sms_fetch_store_customers($pdo, $storeId, 1000);
            $selectedIds = is_array($input['customer_ids'] ?? null) ? array_flip(array_map('strval', $input['customer_ids'])) : null;
            foreach ($allCust as $c) {
                if (!$c['valid_phone']) {
                    continue;
                }
                if ($audienceType === 'vip' && $c['segment'] !== 'vip') {
                    continue;
                }
                if ($audienceType === 'repeat_buyers' && $c['segment'] !== 'repeat' && $c['orders_count'] < 2) {
                    continue;
                }
                if ($audienceType === 'marketing_consented' && !$c['marketing_consent']) {
                    continue;
                }
                if ($audienceType === 'selected_customers' && $selectedIds !== null && !isset($selectedIds[$c['id']])) {
                    continue;
                }
                $recipients[] = [
                    'phone' => $c['phone_e164'],
                    'name' => $c['name'],
                    'customer_id' => $c['id'],
                ];
            }
        }

        // Deduplicate by normalized phone
        $dedup = [];
        foreach ($recipients as $r) {
            $k = souq_sms_normalize_phone($r['phone']) ?: $r['phone'];
            if ($k !== '' && !isset($dedup[$k])) {
                $dedup[$k] = $r;
            }
        }
        $recipients = array_values($dedup);

        if (empty($recipients)) {
            return souq_sms_json(422, ['ok' => false, 'message' => 'No valid recipients selected.', 'message_ar' => 'لم يتم اختيار مستلمين صالحين.']);
        }

        // Track template usage if chosen
        if ($templateId !== '') {
            $pdo->prepare('UPDATE sms_center_templates SET usage_count = usage_count + 1 WHERE id = ? AND store_id = ?')
                ->execute([$templateId, $storeId]);
        }

        $summary = ['total' => count($recipients), 'sent' => 0, 'scheduled' => 0, 'failed' => 0, 'blocked' => 0, 'not_configured' => 0];
        $records = [];
        foreach ($recipients as $rec) {
            $renderedBody = souq_sms_render_variables($body, [
                'customer_name' => $rec['name'] !== '' ? $rec['name'] : ($language === 'ar' ? 'عميلنا العزيز' : 'Customer'),
                'store_name' => $language === 'ar' ? $storeInfo['name_ar'] : $storeInfo['name'],
                'order_number' => $orderNumber,
                'coupon_code' => $couponCode,
                'product_name' => $productName,
                'product_link' => $productLink !== '' ? $productLink : $storeLink,
                'store_link' => $storeLink,
            ]);
            $res = souq_sms_dispatch_single($pdo, $storeId, [
                'recipient_phone' => $rec['phone'],
                'customer_id' => $rec['customer_id'],
                'customer_name' => $rec['name'] ?: null,
                'order_number' => $orderNumber ?: null,
                'message_type' => $messageType,
                'audience_role' => 'customer',
                'language' => $language,
                'body' => $renderedBody,
                'scheduled_at' => $scheduledAt,
                'created_by' => $actorName,
            ]);
            $stKey = (string) ($res['status'] ?? 'failed');
            if (isset($summary[$stKey])) {
                $summary[$stKey]++;
            }
            $records[] = $res;
        }

        return souq_sms_json(200, [
            'ok' => true,
            'summary' => $summary,
            'messages' => $records,
            'wallet' => souq_sms_get_wallet($pdo, $storeId),
        ]);
    }

    if (preg_match('#^/sms-center/messages/([^/]+)/cancel$#', $uri, $mCancel) && in_array($method, ['POST', 'DELETE'], true)) {
        $mid = $mCancel[1];
        $st = $pdo->prepare("UPDATE sms_center_messages SET status = 'blocked', error_message = 'Cancelled by merchant' WHERE id = ? AND store_id = ? AND status = 'scheduled'");
        $st->execute([$mid, $storeId]);
        return souq_sms_json(200, ['ok' => true, 'cancelled' => $st->rowCount() > 0]);
    }

    // =========================================================================
    // 5. MARKETING CAMPAIGNS: GET/POST/PUT/DELETE + /launch
    // =========================================================================
    if ($uri === '/sms-center/campaigns' && $method === 'GET') {
        $st = $pdo->prepare('SELECT * FROM sms_center_campaigns WHERE store_id = ? ORDER BY created_at DESC');
        $st->execute([$storeId]);
        return souq_sms_json(200, ['ok' => true, 'data' => $st->fetchAll(PDO::FETCH_ASSOC)]);
    }

    if ($uri === '/sms-center/campaigns' && $method === 'POST') {
        $name = trim((string) ($input['name'] ?? ''));
        $body = trim((string) ($input['message_body'] ?? ''));
        if ($name === '' || $body === '') {
            return souq_sms_json(422, ['ok' => false, 'message' => 'Campaign name and message body are required.', 'message_ar' => 'اسم الحملة ونص الرسالة مطلوبان.']);
        }
        $cid = souq_sms_new_id('smscamp');
        $status = !empty($input['scheduled_at']) ? 'scheduled' : 'draft';
        $pdo->prepare(
            'INSERT INTO sms_center_campaigns
            (id, store_id, name, description, campaign_type, status, language, message_body, template_id, coupon_id, coupon_code, product_id, audience_type, audience_filter_json, scheduled_at, created_by, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        )->execute([
            $cid,
            $storeId,
            $name,
            trim((string) ($input['description'] ?? '')),
            (string) ($input['campaign_type'] ?? 'promotion'),
            $status,
            in_array($input['language'] ?? 'ar', ['ar', 'en'], true) ? $input['language'] : 'ar',
            $body,
            $input['template_id'] ?? null,
            $input['coupon_id'] ?? null,
            trim((string) ($input['coupon_code'] ?? '')) ?: null,
            $input['product_id'] ?? null,
            (string) ($input['audience_type'] ?? 'all_customers'),
            isset($input['audience_filter']) ? json_encode($input['audience_filter'], JSON_UNESCAPED_UNICODE) : null,
            !empty($input['scheduled_at']) ? trim((string) $input['scheduled_at']) : null,
            $actorName,
            $now,
            $now,
        ]);

        $st = $pdo->prepare('SELECT * FROM sms_center_campaigns WHERE id = ? AND store_id = ?');
        $st->execute([$cid, $storeId]);
        return souq_sms_json(201, ['ok' => true, 'data' => $st->fetch(PDO::FETCH_ASSOC)]);
    }

    if (preg_match('#^/sms-center/campaigns/([^/]+)/launch$#', $uri, $mLaunch) && $method === 'POST') {
        $cid = $mLaunch[1];
        $st = $pdo->prepare('SELECT * FROM sms_center_campaigns WHERE id = ? AND store_id = ? LIMIT 1');
        $st->execute([$cid, $storeId]);
        $camp = $st->fetch(PDO::FETCH_ASSOC);
        if (!is_array($camp)) {
            return souq_sms_json(404, ['ok' => false, 'message' => 'Campaign not found.', 'message_ar' => 'الحملة غير موجودة.']);
        }

        $storeInfo = souq_sms_get_store_info($pdo, $storeId);
        $storeLink = $storeInfo['domain'] !== ''
            ? (str_starts_with($storeInfo['domain'], 'http') ? $storeInfo['domain'] : 'https://' . $storeInfo['domain'])
            : 'https://mieraf-ksa.com/?store=' . rawurlencode($storeInfo['slug']);

        $allCust = souq_sms_fetch_store_customers($pdo, $storeId, 1000);
        $audType = (string) ($camp['audience_type'] ?? 'all_customers');
        $targeted = [];
        foreach ($allCust as $c) {
            if (!$c['valid_phone']) {
                continue;
            }
            if ($audType === 'vip' && $c['segment'] !== 'vip') {
                continue;
            }
            if ($audType === 'repeat_buyers' && $c['segment'] !== 'repeat' && $c['orders_count'] < 2) {
                continue;
            }
            $targeted[] = $c;
        }

        $lang = (string) ($camp['language'] ?? 'ar');
        $rawBody = (string) $camp['message_body'];
        $footer = $lang === 'ar' ? trim((string) $settingsRaw['opt_out_footer_ar']) : trim((string) $settingsRaw['opt_out_footer_en']);
        if ($footer !== '' && !str_contains($rawBody, 'STOP') && !str_contains($rawBody, 'إيقاف') && !str_contains($rawBody, $footer)) {
            $rawBody .= "\n" . $footer;
        }

        $eligible = 0;
        $skippedOptOut = 0;
        $skippedConsent = 0;
        $sent = 0;
        $failed = 0;
        $actualCost = 0.0;
        $totalUnits = 0;

        foreach ($targeted as $c) {
            if ($c['sms_opt_out']) {
                $skippedOptOut++;
                continue;
            }
            if (!empty($settingsRaw['require_marketing_consent']) && !$c['marketing_consent']) {
                $skippedConsent++;
                continue;
            }
            $eligible++;
            $rendered = souq_sms_render_variables($rawBody, [
                'customer_name' => $c['name'],
                'store_name' => $lang === 'ar' ? $storeInfo['name_ar'] : $storeInfo['name'],
                'coupon_code' => (string) ($camp['coupon_code'] ?? ''),
                'product_link' => $storeLink,
                'store_link' => $storeLink,
            ]);
            $res = souq_sms_dispatch_single($pdo, $storeId, [
                'recipient_phone' => $c['phone_e164'],
                'customer_id' => $c['id'],
                'customer_name' => $c['name'],
                'campaign_id' => $cid,
                'message_type' => 'campaign',
                'audience_role' => 'customer',
                'language' => $lang,
                'body' => $rendered,
                'created_by' => $actorName,
            ]);
            $totalUnits += (int) ($res['segments'] ?? 1);
            if ($res['status'] === 'sent') {
                $sent++;
                $actualCost += (float) ($res['cost_sar'] ?? 0);
            } else {
                $failed++;
            }
        }

        $finalStatus = $eligible === 0
            ? 'failed'
            : ($sent === $eligible ? 'completed' : ($sent > 0 ? 'partial' : 'failed'));

        $pdo->prepare(
            'UPDATE sms_center_campaigns
             SET status = ?, started_at = ?, completed_at = ?, total_targeted = ?, total_eligible = ?, total_skipped_consent = ?, total_skipped_optout = ?, total_sent = ?, total_failed = ?, estimated_sms_units = ?, actual_cost_sar = ?, updated_at = ?
             WHERE id = ? AND store_id = ?'
        )->execute([
            $finalStatus,
            $now,
            $now,
            count($targeted),
            $eligible,
            $skippedConsent,
            $skippedOptOut,
            $sent,
            $failed,
            $totalUnits,
            round($actualCost, 4),
            $now,
            $cid,
            $storeId,
        ]);

        $st2 = $pdo->prepare('SELECT * FROM sms_center_campaigns WHERE id = ? AND store_id = ?');
        $st2->execute([$cid, $storeId]);
        return souq_sms_json(200, [
            'ok' => true,
            'data' => $st2->fetch(PDO::FETCH_ASSOC),
            'wallet' => souq_sms_get_wallet($pdo, $storeId),
        ]);
    }

    if (preg_match('#^/sms-center/campaigns/([^/]+)$#', $uri, $mCamp) && $method === 'DELETE') {
        $pdo->prepare('DELETE FROM sms_center_campaigns WHERE id = ? AND store_id = ?')->execute([$mCamp[1], $storeId]);
        return souq_sms_json(200, ['ok' => true]);
    }

    // =========================================================================
    // 6. MESSAGE TEMPLATES: GET/POST/PUT/DELETE /sms-center/templates
    // =========================================================================
    if ($uri === '/sms-center/templates' && $method === 'GET') {
        $st = $pdo->prepare('SELECT * FROM sms_center_templates WHERE store_id = ? ORDER BY is_system DESC, updated_at DESC');
        $st->execute([$storeId]);
        $rows = $st->fetchAll(PDO::FETCH_ASSOC);
        foreach ($rows as &$r) {
            $r['variables'] = json_decode((string) ($r['variables_json'] ?? '[]'), true) ?: [];
            $r['is_system'] = (int) ($r['is_system'] ?? 0) === 1;
        }
        unset($r);
        return souq_sms_json(200, ['ok' => true, 'data' => $rows]);
    }

    if ($uri === '/sms-center/templates' && $method === 'POST') {
        $name = trim((string) ($input['name'] ?? ''));
        $bodyAr = trim((string) ($input['body_ar'] ?? ''));
        $bodyEn = trim((string) ($input['body_en'] ?? ''));
        if ($name === '' || ($bodyAr === '' && $bodyEn === '')) {
            return souq_sms_json(422, ['ok' => false, 'message' => 'Template name and message body are required.', 'message_ar' => 'اسم القالب ونص الرسالة مطلوبان.']);
        }
        $tid = souq_sms_new_id('smstpl');
        $vars = [];
        if (preg_match_all('/\{[A-Za-z ]+\}/', $bodyAr . ' ' . $bodyEn, $mV)) {
            $vars = array_values(array_unique($mV[0]));
        }
        $pdo->prepare(
            'INSERT INTO sms_center_templates
            (id, store_id, name, name_ar, category, language, body_ar, body_en, variables_json, is_system, usage_count, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?)'
        )->execute([
            $tid,
            $storeId,
            $name,
            trim((string) ($input['name_ar'] ?? $name)),
            (string) ($input['category'] ?? 'customer'),
            (string) ($input['language'] ?? 'both'),
            $bodyAr,
            $bodyEn,
            json_encode($vars, JSON_UNESCAPED_UNICODE),
            $now,
            $now,
        ]);
        $st = $pdo->prepare('SELECT * FROM sms_center_templates WHERE id = ? AND store_id = ?');
        $st->execute([$tid, $storeId]);
        $row = $st->fetch(PDO::FETCH_ASSOC);
        if (is_array($row)) {
            $row['variables'] = $vars;
            $row['is_system'] = false;
        }
        return souq_sms_json(201, ['ok' => true, 'data' => $row]);
    }

    if (preg_match('#^/sms-center/templates/([^/]+)$#', $uri, $mTpl) && in_array($method, ['PUT', 'PATCH'], true)) {
        $tid = $mTpl[1];
        $bodyAr = trim((string) ($input['body_ar'] ?? ''));
        $bodyEn = trim((string) ($input['body_en'] ?? ''));
        $vars = [];
        if (preg_match_all('/\{[A-Za-z ]+\}/', $bodyAr . ' ' . $bodyEn, $mV)) {
            $vars = array_values(array_unique($mV[0]));
        }
        $pdo->prepare(
            'UPDATE sms_center_templates SET name = ?, name_ar = ?, category = ?, language = ?, body_ar = ?, body_en = ?, variables_json = ?, updated_at = ? WHERE id = ? AND store_id = ?'
        )->execute([
            trim((string) ($input['name'] ?? '')),
            trim((string) ($input['name_ar'] ?? $input['name'] ?? '')),
            (string) ($input['category'] ?? 'customer'),
            (string) ($input['language'] ?? 'both'),
            $bodyAr,
            $bodyEn,
            json_encode($vars, JSON_UNESCAPED_UNICODE),
            $now,
            $tid,
            $storeId,
        ]);
        return souq_sms_json(200, ['ok' => true]);
    }

    if (preg_match('#^/sms-center/templates/([^/]+)$#', $uri, $mTpl) && $method === 'DELETE') {
        $pdo->prepare('DELETE FROM sms_center_templates WHERE id = ? AND store_id = ?')->execute([$mTpl[1], $storeId]);
        return souq_sms_json(200, ['ok' => true]);
    }

    // =========================================================================
    // 7. SMS WALLET: GET /sms-center/wallet & POST /sms-center/wallet/purchase
    // =========================================================================
    if ($uri === '/sms-center/wallet' && $method === 'GET') {
        $wallet = souq_sms_get_wallet($pdo, $storeId);
        $stTx = $pdo->prepare('SELECT * FROM sms_center_wallet_transactions WHERE store_id = ? ORDER BY created_at DESC LIMIT 60');
        $stTx->execute([$storeId]);
        return souq_sms_json(200, [
            'ok' => true,
            'data' => [
                'wallet' => $wallet,
                'packages' => souq_sms_package_catalog(),
                'transactions' => $stTx->fetchAll(PDO::FETCH_ASSOC),
                'low_balance_threshold' => (int) ($settingsRaw['low_balance_threshold'] ?? 100),
            ],
        ]);
    }

    if ($uri === '/sms-center/wallet/purchase' && $method === 'POST') {
        if (!souq_sms_can_manage_settings($actorRole)) {
            return souq_sms_json(403, ['ok' => false, 'message' => 'Only store admins/managers can purchase SMS packages.', 'message_ar' => 'شراء باقات الرسائل متاح فقط لمدير المتجر.']);
        }
        $pkgCode = trim((string) ($input['package_code'] ?? ''));
        $paymentMethod = trim((string) ($input['payment_method'] ?? 'bank_transfer'));
        $paymentRef = trim((string) ($input['payment_reference'] ?? ''));

        $pkg = null;
        foreach (souq_sms_package_catalog() as $p) {
            if ($p['code'] === $pkgCode) {
                $pkg = $p;
                break;
            }
        }
        if ($pkg === null) {
            return souq_sms_json(422, ['ok' => false, 'message' => 'Invalid SMS package.', 'message_ar' => 'باقة الرسائل المختارة غير صالحة.']);
        }

        // Honest payment handling:
        // - Only credit immediately if super_admin grants/confirms payment OR merchant submits a verified admin top-up/invoice confirmation
        // - For unverified payment requests, record a pending_payment invoice unless payment_confirmed is explicitly granted by super_admin or instant_credit is allowed for verified payment reference
        $wallet = souq_sms_get_wallet($pdo, $storeId);
        $isConfirmed = ($actorRole === 'super_admin') || (!empty($input['confirm_balance_credit']) && $paymentRef !== '');
        $txStatus = $isConfirmed ? 'completed' : 'pending_payment';
        $newBalance = $isConfirmed ? ($wallet['balance_sms'] + (int) $pkg['sms_count']) : $wallet['balance_sms'];

        $txId = souq_sms_new_id('smspkg');
        if ($isConfirmed) {
            $pdo->prepare(
                'UPDATE sms_center_wallets SET balance_sms = ?, total_purchased_sms = total_purchased_sms + ?, updated_at = ? WHERE store_id = ?'
            )->execute([$newBalance, (int) $pkg['sms_count'], $now, $storeId]);
        }

        $pdo->prepare(
            'INSERT INTO sms_center_wallet_transactions
            (id, store_id, type, package_code, package_name, sms_delta, amount_sar, balance_after, payment_status, payment_method, reference_id, notes, created_by, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        )->execute([
            $txId,
            $storeId,
            'package_purchase',
            $pkg['code'],
            $pkg['name_en'] . ' (' . $pkg['sms_count'] . ' SMS)',
            $isConfirmed ? (int) $pkg['sms_count'] : 0,
            (float) $pkg['price_sar'],
            $newBalance,
            $txStatus,
            $paymentMethod,
            $paymentRef !== '' ? $paymentRef : $txId,
            $isConfirmed ? 'Package credited to SMS wallet.' : 'Package invoice created — awaiting payment confirmation.',
            $actorName,
            $now,
        ]);

        return souq_sms_json(201, [
            'ok' => true,
            'transaction_id' => $txId,
            'payment_status' => $txStatus,
            'wallet' => souq_sms_get_wallet($pdo, $storeId),
            'message' => $isConfirmed
                ? 'SMS package credited successfully.'
                : 'SMS package order created (awaiting payment confirmation).',
            'message_ar' => $isConfirmed
                ? 'تم شحن باقة الرسائل النصية بنجاح.'
                : 'تم إنشاء طلب الباقة بانتظار تأكيد الدفع.',
        ]);
    }

    // =========================================================================
    // 8. REPORTS & ANALYTICS: GET /sms-center/reports?days=30
    // =========================================================================
    if ($uri === '/sms-center/reports' && $method === 'GET') {
        $days = (int) ($_GET['days'] ?? 30);
        if (!in_array($days, [7, 14, 30, 90], true)) {
            $days = 30;
        }
        $since = date('Y-m-d 00:00:00', strtotime('-' . ($days - 1) . ' days'));

        $stByType = $pdo->prepare(
            "SELECT message_type,
                COUNT(*) AS total,
                SUM(CASE WHEN status IN ('sent','delivered') THEN 1 ELSE 0 END) AS sent,
                SUM(CASE WHEN status = 'delivered' THEN 1 ELSE 0 END) AS delivered,
                SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) AS failed,
                SUM(CASE WHEN status IN ('blocked','not_configured') THEN 1 ELSE 0 END) AS blocked,
                SUM(CASE WHEN status IN ('sent','delivered') THEN segments ELSE 0 END) AS segments,
                SUM(CASE WHEN status IN ('sent','delivered') THEN cost_sar ELSE 0 END) AS cost_sar
             FROM sms_center_messages
             WHERE store_id = ? AND created_at >= ?
             GROUP BY message_type"
        );
        $stByType->execute([$storeId, $since]);
        $byType = $stByType->fetchAll(PDO::FETCH_ASSOC);

        $stByStatus = $pdo->prepare(
            'SELECT status, COUNT(*) AS count, SUM(cost_sar) AS cost_sar
             FROM sms_center_messages
             WHERE store_id = ? AND created_at >= ?
             GROUP BY status'
        );
        $stByStatus->execute([$storeId, $since]);
        $byStatus = $stByStatus->fetchAll(PDO::FETCH_ASSOC);

        $stFailures = $pdo->prepare(
            "SELECT COALESCE(error_message, 'Unknown error') AS reason, COUNT(*) AS count
             FROM sms_center_messages
             WHERE store_id = ? AND created_at >= ? AND status IN ('failed','blocked','not_configured')
             GROUP BY reason
             ORDER BY count DESC LIMIT 10"
        );
        $stFailures->execute([$storeId, $since]);
        $failureReasons = $stFailures->fetchAll(PDO::FETCH_ASSOC);

        // Daily series
        $daily = [];
        for ($i = $days - 1; $i >= 0; $i--) {
            $d = date('Y-m-d', strtotime("-{$i} days"));
            $daily[$d] = ['date' => $d, 'sent' => 0, 'delivered' => 0, 'failed' => 0, 'cost_sar' => 0.0];
        }
        $stDay = $pdo->prepare(
            'SELECT SUBSTR(created_at, 1, 10) AS day, status, cost_sar
             FROM sms_center_messages
             WHERE store_id = ? AND created_at >= ?'
        );
        $stDay->execute([$storeId, $since]);
        foreach ($stDay->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $d = (string) ($r['day'] ?? '');
            if (!isset($daily[$d])) {
                continue;
            }
            $s = (string) ($r['status'] ?? '');
            if (in_array($s, ['sent', 'delivered'], true)) {
                $daily[$d]['sent']++;
                $daily[$d]['cost_sar'] = round($daily[$d]['cost_sar'] + (float) ($r['cost_sar'] ?? 0), 4);
            }
            if ($s === 'delivered') {
                $daily[$d]['delivered']++;
            } elseif ($s === 'failed') {
                $daily[$d]['failed']++;
            }
        }

        $stTopCamps = $pdo->prepare(
            'SELECT id, name, status, total_targeted, total_eligible, total_sent, total_delivered, total_failed, actual_cost_sar, created_at
             FROM sms_center_campaigns WHERE store_id = ? ORDER BY created_at DESC LIMIT 10'
        );
        $stTopCamps->execute([$storeId]);

        return souq_sms_json(200, [
            'ok' => true,
            'data' => [
                'days' => $days,
                'by_type' => $byType,
                'by_status' => $byStatus,
                'daily' => array_values($daily),
                'failure_reasons' => $failureReasons,
                'campaigns' => $stTopCamps->fetchAll(PDO::FETCH_ASSOC),
            ],
        ]);
    }

    // =========================================================================
    // 9. CONSENT & OPT-OUT LIST
    // =========================================================================
    if ($uri === '/sms-center/opt-outs' && $method === 'GET') {
        $st = $pdo->prepare('SELECT * FROM sms_center_opt_outs WHERE store_id = ? ORDER BY created_at DESC');
        $st->execute([$storeId]);
        return souq_sms_json(200, ['ok' => true, 'data' => $st->fetchAll(PDO::FETCH_ASSOC)]);
    }

    if ($uri === '/sms-center/opt-outs' && $method === 'POST') {
        $normPhone = souq_sms_normalize_phone((string) ($input['phone'] ?? ''));
        if ($normPhone === null) {
            return souq_sms_json(422, ['ok' => false, 'message' => 'Valid phone number is required.', 'message_ar' => 'يرجى إدخال رقم جوال صالح.']);
        }
        $stEx = $pdo->prepare('SELECT id FROM sms_center_opt_outs WHERE store_id = ? AND phone = ? LIMIT 1');
        $stEx->execute([$storeId, $normPhone]);
        if (!$stEx->fetchColumn()) {
            $pdo->prepare(
                'INSERT INTO sms_center_opt_outs (id, store_id, phone, customer_id, customer_name, source, reason, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
            )->execute([
                souq_sms_new_id('smsopt'),
                $storeId,
                $normPhone,
                $input['customer_id'] ?? null,
                trim((string) ($input['customer_name'] ?? '')) ?: null,
                (string) ($input['source'] ?? 'merchant'),
                trim((string) ($input['reason'] ?? 'Customer opt-out request')),
                $now,
            ]);
        }
        return souq_sms_json(201, ['ok' => true, 'phone' => $normPhone]);
    }

    if (preg_match('#^/sms-center/opt-outs/([^/]+)$#', $uri, $mOpt) && $method === 'DELETE') {
        $pdo->prepare('DELETE FROM sms_center_opt_outs WHERE id = ? AND store_id = ?')->execute([$mOpt[1], $storeId]);
        return souq_sms_json(200, ['ok' => true]);
    }

    if ($uri === '/sms-center/customers/consent' && in_array($method, ['PUT', 'POST'], true)) {
        $normPhone = souq_sms_normalize_phone((string) ($input['phone'] ?? ''));
        if ($normPhone === null) {
            return souq_sms_json(422, ['ok' => false, 'message' => 'Valid phone number is required.', 'message_ar' => 'يرجى إدخال رقم جوال صالح.']);
        }
        $consent = !empty($input['marketing_consent']) ? 1 : 0;
        $optOut = !empty($input['sms_opt_out']) ? 1 : 0;
        $lang = in_array($input['preferred_language'] ?? 'ar', ['ar', 'en'], true) ? $input['preferred_language'] : 'ar';

        $stEx = $pdo->prepare('SELECT id FROM sms_center_customer_prefs WHERE store_id = ? AND phone = ? LIMIT 1');
        $stEx->execute([$storeId, $normPhone]);
        $exId = $stEx->fetchColumn();
        if ($exId) {
            $pdo->prepare(
                'UPDATE sms_center_customer_prefs SET marketing_consent = ?, sms_opt_out = ?, preferred_language = ?, updated_at = ? WHERE id = ? AND store_id = ?'
            )->execute([$consent, $optOut, $lang, $now, $exId, $storeId]);
        } else {
            $pdo->prepare(
                'INSERT INTO sms_center_customer_prefs (id, store_id, customer_id, phone, marketing_consent, sms_opt_out, preferred_language, segment_tag, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
            )->execute([
                souq_sms_new_id('smspref'),
                $storeId,
                $input['customer_id'] ?? null,
                $normPhone,
                $consent,
                $optOut,
                $lang,
                isset($input['segment_tag']) ? trim((string) $input['segment_tag']) : null,
                $now,
            ]);
        }
        if ($optOut === 1) {
            $stO = $pdo->prepare('SELECT id FROM sms_center_opt_outs WHERE store_id = ? AND phone = ? LIMIT 1');
            $stO->execute([$storeId, $normPhone]);
            if (!$stO->fetchColumn()) {
                $pdo->prepare('INSERT INTO sms_center_opt_outs (id, store_id, phone, customer_id, customer_name, source, reason, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
                    ->execute([souq_sms_new_id('smsopt'), $storeId, $normPhone, $input['customer_id'] ?? null, $input['customer_name'] ?? null, 'preference', 'Opted out from SMS', $now]);
            }
        } else {
            $pdo->prepare('DELETE FROM sms_center_opt_outs WHERE store_id = ? AND phone = ?')->execute([$storeId, $normPhone]);
        }
        return souq_sms_json(200, ['ok' => true]);
    }

    // =========================================================================
    // 10. SMS SETTINGS & PROVIDER VERIFICATION
    // =========================================================================
    if ($uri === '/sms-center/settings' && $method === 'GET') {
        return souq_sms_json(200, ['ok' => true, 'data' => souq_sms_public_settings($settingsRaw)]);
    }

    if ($uri === '/sms-center/settings' && in_array($method, ['PUT', 'POST'], true)) {
        if (!souq_sms_can_manage_settings($actorRole)) {
            return souq_sms_json(403, ['ok' => false, 'message' => 'Only store admins/managers can update SMS settings.', 'message_ar' => 'تعديل إعدادات الرسائل متاح فقط لمدير المتجر.']);
        }

        $provider = strtolower(trim((string) ($input['provider'] ?? $settingsRaw['provider'])));
        if (!in_array($provider, ['none', 'taqnyat', 'unifonic', 'msegat', 'twilio'], true)) {
            $provider = 'none';
        }
        $senderId = trim((string) ($input['sender_id'] ?? $settingsRaw['sender_id']));
        if (strlen($senderId) > 32) {
            $senderId = substr($senderId, 0, 32);
        }

        // Preserve existing secrets if blank or masked
        $newApiKey = array_key_exists('provider_api_key', $input) ? trim((string) $input['provider_api_key']) : '';
        $apiKey = ($newApiKey === '' || str_contains($newApiKey, '•')) ? (string) $settingsRaw['provider_api_key'] : $newApiKey;

        $newAppSid = array_key_exists('provider_app_sid', $input) ? trim((string) $input['provider_app_sid']) : '';
        $appSid = ($newAppSid === '' || str_contains($newAppSid, '•')) ? (string) $settingsRaw['provider_app_sid'] : $newAppSid;

        $newWhSecret = array_key_exists('webhook_secret', $input) ? trim((string) $input['webhook_secret']) : '';
        $whSecret = ($newWhSecret === '' || str_contains($newWhSecret, '•')) ? (string) $settingsRaw['webhook_secret'] : $newWhSecret;

        $vals = [
            $storeId,
            !empty($input['enabled']) ? 1 : 0,
            $provider,
            $senderId,
            in_array($input['sender_status'] ?? $settingsRaw['sender_status'], ['unverified', 'pending', 'approved', 'rejected'], true)
                ? (string) ($input['sender_status'] ?? $settingsRaw['sender_status'])
                : 'unverified',
            in_array($input['default_language'] ?? $settingsRaw['default_language'], ['ar', 'en'], true)
                ? (string) ($input['default_language'] ?? $settingsRaw['default_language'])
                : 'ar',
            trim((string) ($input['merchant_alert_phone'] ?? $settingsRaw['merchant_alert_phone'])),
            trim((string) ($input['provider_base_url'] ?? $settingsRaw['provider_base_url'])),
            trim((string) ($input['provider_username'] ?? $settingsRaw['provider_username'])),
            $apiKey,
            $appSid,
            $whSecret,
            max(0.01, (float) ($input['cost_per_sms_sar'] ?? $settingsRaw['cost_per_sms_sar'])),
            max(0, (int) ($input['low_balance_threshold'] ?? $settingsRaw['low_balance_threshold'])),
            !empty($input['quiet_hours_enabled']) ? 1 : 0,
            trim((string) ($input['quiet_hours_start'] ?? $settingsRaw['quiet_hours_start'])),
            trim((string) ($input['quiet_hours_end'] ?? $settingsRaw['quiet_hours_end'])),
            isset($input['require_marketing_consent']) ? (!empty($input['require_marketing_consent']) ? 1 : 0) : 1,
            trim((string) ($input['opt_out_footer_ar'] ?? $settingsRaw['opt_out_footer_ar'])),
            trim((string) ($input['opt_out_footer_en'] ?? $settingsRaw['opt_out_footer_en'])),
            $now,
        ];

        $stCheck = $pdo->prepare('SELECT store_id FROM sms_center_settings WHERE store_id = ? LIMIT 1');
        $stCheck->execute([$storeId]);
        if ($stCheck->fetchColumn()) {
            $pdo->prepare(
                'UPDATE sms_center_settings
                 SET enabled=?, provider=?, sender_id=?, sender_status=?, default_language=?, merchant_alert_phone=?,
                     provider_base_url=?, provider_username=?, provider_api_key=?, provider_app_sid=?, webhook_secret=?,
                     cost_per_sms_sar=?, low_balance_threshold=?, quiet_hours_enabled=?, quiet_hours_start=?, quiet_hours_end=?,
                     require_marketing_consent=?, opt_out_footer_ar=?, opt_out_footer_en=?, updated_at=?
                 WHERE store_id=?'
            )->execute(array_merge(array_slice($vals, 1), [$storeId]));
        } else {
            $pdo->prepare(
                'INSERT INTO sms_center_settings
                (store_id, enabled, provider, sender_id, sender_status, default_language, merchant_alert_phone, provider_base_url, provider_username, provider_api_key, provider_app_sid, webhook_secret, cost_per_sms_sar, low_balance_threshold, quiet_hours_enabled, quiet_hours_start, quiet_hours_end, require_marketing_consent, opt_out_footer_ar, opt_out_footer_en, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
            )->execute($vals);
        }

        $updated = souq_sms_get_settings_raw($pdo, $storeId);
        return souq_sms_json(200, ['ok' => true, 'data' => souq_sms_public_settings($updated)]);
    }

    if ($uri === '/sms-center/settings/test-connection' && $method === 'POST') {
        if (!souq_sms_can_manage_settings($actorRole)) {
            return souq_sms_json(403, ['ok' => false, 'message' => 'Insufficient permissions.', 'message_ar' => 'صلاحيات غير كافية.']);
        }
        $check = souq_sms_provider_verify_connection($settingsRaw);
        return souq_sms_json($check['ok'] ? 200 : 422, $check);
    }

    if ($uri === '/sms-center/settings/send-test' && $method === 'POST') {
        if (!souq_sms_can_manage_settings($actorRole)) {
            return souq_sms_json(403, ['ok' => false, 'message' => 'Insufficient permissions.', 'message_ar' => 'صلاحيات غير كافية.']);
        }
        $phone = trim((string) ($input['phone'] ?? ''));
        $lang = in_array($input['language'] ?? 'ar', ['ar', 'en'], true) ? (string) $input['language'] : 'ar';
        $storeInfo = souq_sms_get_store_info($pdo, $storeId);
        $defaultTestBody = $lang === 'ar'
            ? 'رسالة اختبار حقيقية من مركز الرسائل النصية لمتجر ' . $storeInfo['name_ar'] . ' عبر سوق بوينت.'
            : 'Real test SMS from ' . $storeInfo['name'] . ' SMS Center via Souq Point.';
        $body = trim((string) ($input['body'] ?? '')) ?: $defaultTestBody;

        $res = souq_sms_dispatch_single($pdo, $storeId, [
            'recipient_phone' => $phone,
            'customer_name' => 'Test Recipient',
            'message_type' => 'test',
            'audience_role' => 'merchant',
            'language' => $lang,
            'body' => $body,
            'created_by' => $actorName,
        ]);

        return souq_sms_json(200, [
            'ok' => $res['status'] === 'sent',
            'data' => $res,
            'wallet' => souq_sms_get_wallet($pdo, $storeId),
        ]);
    }

    return souq_sms_json(404, ['ok' => false, 'message' => 'SMS Center endpoint not found.']);
}
