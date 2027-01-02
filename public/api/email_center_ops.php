<?php

/**
 * Souq Point – Email Center API Engine (Hostinger PHP + Laravel Dual-Path)
 *
 * Capabilities:
 *  - Complete store_id tenant isolation + bound session & RBAC permission checks
 *  - Real Email Service Provider Integration (Resend, SendGrid, Postmark, Mailgun, Brevo, SMTP)
 *  - STRICT HONESTY: Never displays simulated sent, delivered, opened, or clicked stats
 *  - Transactional Order Emails (8 lifecycle events: New Order, Payment Confirmation, Invoice,
 *    Order Processing, Order Shipped, Order Delivered, Order Cancelled, Return/Refund; customer + merchant)
 *  - Customer Emails (individual, segments, all customers, custom/CSV recipients, scheduling)
 *  - Email Campaigns (promotional campaigns integrated with Store Customers, Products & Coupons)
 *  - Bilingual (Arabic & English) Email Templates with store branding & dynamic variables
 *  - Email Automations (7 workflows: Welcome, Abandoned Cart, Order Confirmation, Shipping/Delivery,
 *    Post-Purchase Follow-up, Product Review Request, Back-in-Stock)
 *  - Reports & Analytics (real delivery, open, click, bounce, failure, conversion, usage/cost + CSV export)
 *  - Settings (Provider API, Sender & Branding, Live DNS SPF/DKIM/DMARC check, Webhooks,
 *    Sending Limits, Duplicate-Send Prevention, Consent, Unsubscribe & Suppression List)
 */

declare(strict_types=1);

require_once __DIR__ . '/email_provider_layer.php';
require_once __DIR__ . '/otp_brand_mail.php';

function souq_email_json(int $code, array $payload): bool
{
    http_response_code($code);
    if (!headers_sent()) {
        header('Content-Type: application/json; charset=utf-8');
    }
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

    return true;
}

function souq_email_is_sqlite(PDO $pdo): bool
{
    return strtolower((string) $pdo->getAttribute(PDO::ATTR_DRIVER_NAME)) === 'sqlite';
}

function souq_email_new_id(string $prefix): string
{
    return $prefix . '_' . bin2hex(random_bytes(8));
}

function souq_email_table_exists(PDO $pdo, string $table): bool
{
    if (function_exists('souq_table_exists')) {
        return souq_table_exists($pdo, $table);
    }
    try {
        if (souq_email_is_sqlite($pdo)) {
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
function souq_email_table_columns(PDO $pdo, string $table): array
{
    static $cache = [];
    $key = spl_object_id($pdo) . ':' . $table;
    if (isset($cache[$key])) {
        return $cache[$key];
    }
    $cols = [];
    try {
        if (souq_email_is_sqlite($pdo)) {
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

function souq_email_normalize_role(?string $role): string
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

function souq_email_can_operate(string $role): bool
{
    return in_array(souq_email_normalize_role($role), ['super_admin', 'admin', 'manager', 'marketing', 'sales', 'support'], true);
}

function souq_email_can_manage_settings(string $role): bool
{
    return in_array(souq_email_normalize_role($role), ['super_admin', 'admin', 'manager'], true);
}

function souq_email_mask_secret(?string $secret): string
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

function souq_email_unsubscribe_token(string $storeId, string $email, string $secret): string
{
    require_once __DIR__ . '/session_lite.php';
    $key = $secret !== '' ? $secret : (souq_sec_key('email-unsubscribe') ?: bin2hex(random_bytes(32)));
    return hash_hmac('sha256', strtolower(trim($storeId)) . '|' . strtolower(trim($email)), $key);
}

function souq_email_build_unsubscribe_url(string $storeId, string $email, array $settings): string
{
    $token = souq_email_unsubscribe_token($storeId, $email, (string) ($settings['webhook_secret'] ?? ''));
    $scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
    $host = (string) ($_SERVER['HTTP_HOST'] ?? 'mieraf-ksa.com');
    return $scheme . '://' . $host . '/api/email-center/unsubscribe?store_id='
        . rawurlencode($storeId)
        . '&email=' . rawurlencode($email)
        . '&token=' . rawurlencode($token);
}

function souq_email_ensure_tables(PDO $pdo): void
{
    static $doneMap = [];
    $pdoKey = spl_object_id($pdo);
    if (!empty($doneMap[$pdoKey])) {
        return;
    }

    $isSqlite = souq_email_is_sqlite($pdo);
    $engineSuffix = $isSqlite ? '' : ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';

    $ddl = [
        "CREATE TABLE IF NOT EXISTS email_center_settings (
            store_id VARCHAR(64) PRIMARY KEY,
            enabled TINYINT(1) NOT NULL DEFAULT 0,
            provider VARCHAR(32) NOT NULL DEFAULT 'none',
            from_name VARCHAR(120) NOT NULL DEFAULT '',
            from_email VARCHAR(190) NOT NULL DEFAULT '',
            reply_to_email VARCHAR(190) NOT NULL DEFAULT '',
            merchant_alert_email VARCHAR(190) NOT NULL DEFAULT '',
            default_language VARCHAR(12) NOT NULL DEFAULT 'ar',
            sending_domain VARCHAR(190) NOT NULL DEFAULT '',
            dkim_selector VARCHAR(64) NOT NULL DEFAULT 'souqpoint',
            spf_status VARCHAR(24) NOT NULL DEFAULT 'missing',
            dkim_status VARCHAR(24) NOT NULL DEFAULT 'missing',
            dmarc_status VARCHAR(24) NOT NULL DEFAULT 'missing',
            dns_checked_at VARCHAR(32) NULL,
            provider_base_url VARCHAR(255) NOT NULL DEFAULT '',
            provider_region VARCHAR(16) NOT NULL DEFAULT 'us',
            provider_api_key TEXT NULL,
            smtp_host VARCHAR(190) NOT NULL DEFAULT '',
            smtp_port INT NOT NULL DEFAULT 587,
            smtp_username VARCHAR(190) NOT NULL DEFAULT '',
            smtp_password TEXT NULL,
            smtp_encryption VARCHAR(16) NOT NULL DEFAULT 'tls',
            webhook_secret VARCHAR(128) NOT NULL DEFAULT '',
            brand_logo_url VARCHAR(500) NOT NULL DEFAULT '',
            brand_color VARCHAR(24) NOT NULL DEFAULT '#14b8a6',
            footer_ar TEXT NULL,
            footer_en TEXT NULL,
            daily_limit INT NOT NULL DEFAULT 2000,
            monthly_limit INT NOT NULL DEFAULT 50000,
            cost_per_1k_sar DECIMAL(10,4) NOT NULL DEFAULT 3.7500,
            dedupe_window_minutes INT NOT NULL DEFAULT 30,
            require_marketing_consent TINYINT(1) NOT NULL DEFAULT 1,
            auto_include_unsubscribe TINYINT(1) NOT NULL DEFAULT 1,
            auto_suppress_bounces TINYINT(1) NOT NULL DEFAULT 1,
            updated_at VARCHAR(32) NULL
        ){$engineSuffix}",

        "CREATE TABLE IF NOT EXISTS email_center_order_rules (
            id VARCHAR(64) PRIMARY KEY,
            store_id VARCHAR(64) NOT NULL,
            event_key VARCHAR(48) NOT NULL,
            enabled TINYINT(1) NOT NULL DEFAULT 1,
            notify_customer TINYINT(1) NOT NULL DEFAULT 1,
            notify_merchant TINYINT(1) NOT NULL DEFAULT 0,
            language_mode VARCHAR(12) NOT NULL DEFAULT 'auto',
            customer_subject_ar VARCHAR(255) NOT NULL,
            customer_subject_en VARCHAR(255) NOT NULL,
            customer_body_ar TEXT NOT NULL,
            customer_body_en TEXT NOT NULL,
            merchant_subject_ar VARCHAR(255) NOT NULL,
            merchant_subject_en VARCHAR(255) NOT NULL,
            merchant_body_ar TEXT NOT NULL,
            merchant_body_en TEXT NOT NULL,
            cta_label_ar VARCHAR(80) NOT NULL DEFAULT 'عرض الطلب',
            cta_label_en VARCHAR(80) NOT NULL DEFAULT 'View Order',
            updated_at VARCHAR(32) NULL
        ){$engineSuffix}",

        "CREATE TABLE IF NOT EXISTS email_center_templates (
            id VARCHAR(64) PRIMARY KEY,
            store_id VARCHAR(64) NOT NULL,
            name VARCHAR(160) NOT NULL,
            category VARCHAR(32) NOT NULL DEFAULT 'marketing',
            language VARCHAR(12) NOT NULL DEFAULT 'ar',
            subject_ar VARCHAR(255) NOT NULL DEFAULT '',
            subject_en VARCHAR(255) NOT NULL DEFAULT '',
            body_ar TEXT NOT NULL,
            body_en TEXT NOT NULL,
            cta_label_ar VARCHAR(80) NOT NULL DEFAULT 'تسوّق الآن',
            cta_label_en VARCHAR(80) NOT NULL DEFAULT 'Shop Now',
            cta_url VARCHAR(500) NOT NULL DEFAULT '{{store_link}}',
            show_store_branding TINYINT(1) NOT NULL DEFAULT 1,
            is_system TINYINT(1) NOT NULL DEFAULT 0,
            usage_count INT NOT NULL DEFAULT 0,
            created_at VARCHAR(32) NOT NULL,
            updated_at VARCHAR(32) NOT NULL
        ){$engineSuffix}",

        "CREATE TABLE IF NOT EXISTS email_center_automations (
            id VARCHAR(64) PRIMARY KEY,
            store_id VARCHAR(64) NOT NULL,
            workflow_key VARCHAR(48) NOT NULL,
            name_en VARCHAR(160) NOT NULL,
            name_ar VARCHAR(160) NOT NULL,
            description_en TEXT NOT NULL,
            description_ar TEXT NOT NULL,
            trigger_event VARCHAR(64) NOT NULL,
            delay_minutes INT NOT NULL DEFAULT 0,
            cooldown_hours INT NOT NULL DEFAULT 24,
            enabled TINYINT(1) NOT NULL DEFAULT 0,
            email_category VARCHAR(24) NOT NULL DEFAULT 'transactional',
            template_id VARCHAR(64) NULL,
            subject_ar VARCHAR(255) NOT NULL DEFAULT '',
            subject_en VARCHAR(255) NOT NULL DEFAULT '',
            body_ar TEXT NOT NULL,
            body_en TEXT NOT NULL,
            total_triggered INT NOT NULL DEFAULT 0,
            total_sent INT NOT NULL DEFAULT 0,
            total_delivered INT NOT NULL DEFAULT 0,
            total_opened INT NOT NULL DEFAULT 0,
            last_triggered_at VARCHAR(32) NULL,
            updated_at VARCHAR(32) NULL
        ){$engineSuffix}",

        "CREATE TABLE IF NOT EXISTS email_center_campaigns (
            id VARCHAR(64) PRIMARY KEY,
            store_id VARCHAR(64) NOT NULL,
            name VARCHAR(180) NOT NULL,
            campaign_type VARCHAR(32) NOT NULL DEFAULT 'promotional',
            template_id VARCHAR(64) NULL,
            audience_type VARCHAR(32) NOT NULL DEFAULT 'all',
            audience_segment VARCHAR(64) NULL,
            language VARCHAR(12) NOT NULL DEFAULT 'ar',
            subject VARCHAR(255) NOT NULL,
            body_html TEXT NOT NULL,
            body_text TEXT NOT NULL,
            cta_label VARCHAR(80) NOT NULL DEFAULT '',
            cta_url VARCHAR(500) NOT NULL DEFAULT '',
            coupon_code VARCHAR(64) NULL,
            product_id VARCHAR(64) NULL,
            product_name VARCHAR(180) NULL,
            status VARCHAR(24) NOT NULL DEFAULT 'draft',
            scheduled_at VARCHAR(32) NULL,
            sent_at VARCHAR(32) NULL,
            total_recipients INT NOT NULL DEFAULT 0,
            total_sent INT NOT NULL DEFAULT 0,
            total_delivered INT NOT NULL DEFAULT 0,
            total_opened INT NOT NULL DEFAULT 0,
            total_clicked INT NOT NULL DEFAULT 0,
            total_bounced INT NOT NULL DEFAULT 0,
            total_failed INT NOT NULL DEFAULT 0,
            total_unsubscribed INT NOT NULL DEFAULT 0,
            conversions_count INT NOT NULL DEFAULT 0,
            attributed_revenue_sar DECIMAL(12,2) NOT NULL DEFAULT 0.00,
            estimated_cost_sar DECIMAL(10,4) NOT NULL DEFAULT 0.0000,
            created_by VARCHAR(120) NULL,
            created_at VARCHAR(32) NOT NULL,
            updated_at VARCHAR(32) NOT NULL
        ){$engineSuffix}",

        "CREATE TABLE IF NOT EXISTS email_center_messages (
            id VARCHAR(64) PRIMARY KEY,
            store_id VARCHAR(64) NOT NULL,
            email_type VARCHAR(24) NOT NULL DEFAULT 'customer',
            event_key VARCHAR(48) NULL,
            audience_role VARCHAR(24) NOT NULL DEFAULT 'customer',
            campaign_id VARCHAR(64) NULL,
            automation_id VARCHAR(64) NULL,
            order_id VARCHAR(64) NULL,
            order_number VARCHAR(64) NULL,
            customer_id VARCHAR(64) NULL,
            customer_name VARCHAR(160) NULL,
            recipient_email VARCHAR(190) NOT NULL,
            from_email VARCHAR(190) NULL,
            language VARCHAR(12) NOT NULL DEFAULT 'ar',
            subject VARCHAR(255) NOT NULL,
            body_preview VARCHAR(500) NOT NULL DEFAULT '',
            body_html LONGTEXT NULL,
            dedupe_hash VARCHAR(64) NULL,
            status VARCHAR(24) NOT NULL DEFAULT 'queued',
            provider VARCHAR(32) NOT NULL DEFAULT 'none',
            provider_message_id VARCHAR(190) NULL,
            provider_http_status INT NULL,
            error_message TEXT NULL,
            cost_sar DECIMAL(10,5) NOT NULL DEFAULT 0.00000,
            opened_count INT NOT NULL DEFAULT 0,
            clicked_count INT NOT NULL DEFAULT 0,
            scheduled_at VARCHAR(32) NULL,
            sent_at VARCHAR(32) NULL,
            delivered_at VARCHAR(32) NULL,
            opened_at VARCHAR(32) NULL,
            clicked_at VARCHAR(32) NULL,
            bounced_at VARCHAR(32) NULL,
            created_by VARCHAR(120) NULL,
            created_at VARCHAR(32) NOT NULL
        ){$engineSuffix}",

        "CREATE TABLE IF NOT EXISTS email_center_suppressions (
            id VARCHAR(64) PRIMARY KEY,
            store_id VARCHAR(64) NOT NULL,
            email VARCHAR(190) NOT NULL,
            customer_id VARCHAR(64) NULL,
            customer_name VARCHAR(160) NULL,
            reason_type VARCHAR(32) NOT NULL DEFAULT 'unsubscribed',
            source VARCHAR(32) NOT NULL DEFAULT 'merchant',
            notes VARCHAR(255) NULL,
            created_at VARCHAR(32) NOT NULL
        ){$engineSuffix}",

        "CREATE TABLE IF NOT EXISTS email_center_customer_prefs (
            id VARCHAR(64) PRIMARY KEY,
            store_id VARCHAR(64) NOT NULL,
            customer_id VARCHAR(64) NULL,
            email VARCHAR(190) NOT NULL,
            marketing_consent TINYINT(1) NOT NULL DEFAULT 0,
            unsubscribed TINYINT(1) NOT NULL DEFAULT 0,
            preferred_language VARCHAR(12) NOT NULL DEFAULT 'ar',
            segment_tag VARCHAR(64) NULL,
            updated_at VARCHAR(32) NOT NULL
        ){$engineSuffix}",

        "CREATE TABLE IF NOT EXISTS email_center_activity_logs (
            id VARCHAR(64) PRIMARY KEY,
            store_id VARCHAR(64) NOT NULL,
            actor_name VARCHAR(120) NOT NULL DEFAULT 'system',
            action VARCHAR(64) NOT NULL,
            entity_type VARCHAR(32) NOT NULL DEFAULT 'email',
            entity_id VARCHAR(64) NULL,
            details TEXT NULL,
            created_at VARCHAR(32) NOT NULL
        ){$engineSuffix}",
    ];

    foreach ($ddl as $sql) {
        if ($isSqlite) {
            $sql = str_replace('LONGTEXT', 'TEXT', $sql);
        }
        $pdo->exec($sql);
    }

    $indexes = [
        'CREATE INDEX idx_emc_rules_store ON email_center_order_rules (store_id, event_key)',
        'CREATE INDEX idx_emc_tpl_store ON email_center_templates (store_id, category)',
        'CREATE INDEX idx_emc_auto_store ON email_center_automations (store_id, workflow_key)',
        'CREATE INDEX idx_emc_camp_store ON email_center_campaigns (store_id, status)',
        'CREATE INDEX idx_emc_msg_store ON email_center_messages (store_id, created_at)',
        'CREATE INDEX idx_emc_msg_prov ON email_center_messages (provider_message_id)',
        'CREATE INDEX idx_emc_msg_dedupe ON email_center_messages (store_id, dedupe_hash, created_at)',
        'CREATE INDEX idx_emc_sup_store ON email_center_suppressions (store_id, email)',
        'CREATE INDEX idx_emc_pref_store ON email_center_customer_prefs (store_id, email)',
        'CREATE INDEX idx_emc_log_store ON email_center_activity_logs (store_id, created_at)',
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

function souq_email_log_activity(PDO $pdo, string $storeId, string $actor, string $action, string $entityType, ?string $entityId, string $details): void
{
    try {
        $pdo->prepare(
            'INSERT INTO email_center_activity_logs (id, store_id, actor_name, action, entity_type, entity_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
        )->execute([
            souq_email_new_id('emlog'),
            $storeId,
            $actor ?: 'system',
            $action,
            $entityType,
            $entityId,
            mb_substr($details, 0, 500, 'UTF-8'),
            date('Y-m-d H:i:s'),
        ]);
    } catch (Throwable) {
        // Non-fatal
    }
}

/** @return array<int,array<string,mixed>> */
function souq_email_default_order_rules(): array
{
    return [
        [
            'event_key' => 'new_order',
            'enabled' => 1,
            'notify_customer' => 1,
            'notify_merchant' => 1,
            'customer_subject_ar' => 'تأكيد طلبك #{{order_number}} من {{store_name}}',
            'customer_subject_en' => 'Your Order #{{order_number}} Has Been Confirmed — {{store_name}}',
            'customer_body_ar' => "مرحباً {{customer_name}}،\n\nشكراً لطلبك من {{store_name}}! تم استلام طلبك رقم #{{order_number}} بقيمة {{order_total}} ر.س بنجاح، وسنبدأ بتجهيزه في أقرب وقت.",
            'customer_body_en' => "Hi {{customer_name}},\n\nThank you for your order from {{store_name}}! We have received your order #{{order_number}} for SAR {{order_total}} and are preparing it now.",
            'merchant_subject_ar' => 'طلب جديد #{{order_number}} في {{store_name}}',
            'merchant_subject_en' => 'New Order #{{order_number}} Received — {{store_name}}',
            'merchant_body_ar' => "تم استلام طلب جديد رقم #{{order_number}} من العميل {{customer_name}} بقيمة {{order_total}} ر.س. يرجى مراجعة لوحة الطلبات للبدء بالتجهيز.",
            'merchant_body_en' => "A new order #{{order_number}} was placed by {{customer_name}} for SAR {{order_total}}. Open your Orders dashboard to review and fulfill it.",
            'cta_label_ar' => 'عرض الطلب',
            'cta_label_en' => 'View Order',
        ],
        [
            'event_key' => 'payment_confirmation',
            'enabled' => 1,
            'notify_customer' => 1,
            'notify_merchant' => 1,
            'customer_subject_ar' => 'تأكيد استلام الدفع للطلب #{{order_number}}',
            'customer_subject_en' => 'Payment Confirmation for Order #{{order_number}}',
            'customer_body_ar' => "مرحباً {{customer_name}}،\n\nتم تأكيد استلام دفعتك بقيمة {{order_total}} ر.س للطلب #{{order_number}} في {{store_name}} بنجاح.",
            'customer_body_en' => "Hi {{customer_name}},\n\nWe have confirmed receipt of your payment of SAR {{order_total}} for order #{{order_number}} at {{store_name}}.",
            'merchant_subject_ar' => 'تم سداد الطلب #{{order_number}} ({{order_total}} ر.س)',
            'merchant_subject_en' => 'Payment Confirmed for Order #{{order_number}} (SAR {{order_total}})',
            'merchant_body_ar' => "تم تأكيد دفع الطلب #{{order_number}} بمبلغ {{order_total}} ر.س من العميل {{customer_name}}.",
            'merchant_body_en' => "Payment of SAR {{order_total}} has been confirmed for order #{{order_number}} from {{customer_name}}.",
            'cta_label_ar' => 'عرض تفاصيل الطلب',
            'cta_label_en' => 'View Order Details',
        ],
        [
            'event_key' => 'invoice_email',
            'enabled' => 1,
            'notify_customer' => 1,
            'notify_merchant' => 0,
            'customer_subject_ar' => 'فاتورة طلبك #{{order_number}} — {{store_name}}',
            'customer_subject_en' => 'Invoice for Order #{{order_number}} — {{store_name}}',
            'customer_body_ar' => "مرحباً {{customer_name}}،\n\nتجد هنا ملخص الفاتورة الرسمية لطلبك رقم #{{order_number}} بتاريخ {{order_date}} بمبلغ إجمالي {{order_total}} ر.س من {{store_name}}.",
            'customer_body_en' => "Hi {{customer_name}},\n\nHere is the official invoice summary for your order #{{order_number}} dated {{order_date}} totaling SAR {{order_total}} from {{store_name}}.",
            'merchant_subject_ar' => 'تم إصدار فاتورة الطلب #{{order_number}}',
            'merchant_subject_en' => 'Invoice Issued for Order #{{order_number}}',
            'merchant_body_ar' => "تم إرسال فاتورة الطلب #{{order_number}} إلى العميل {{customer_name}}.",
            'merchant_body_en' => "Invoice for order #{{order_number}} has been sent to {{customer_name}}.",
            'cta_label_ar' => 'عرض الفاتورة',
            'cta_label_en' => 'View Invoice',
        ],
        [
            'event_key' => 'order_processing',
            'enabled' => 1,
            'notify_customer' => 1,
            'notify_merchant' => 0,
            'customer_subject_ar' => 'طلبك #{{order_number}} قيد التجهيز الآن',
            'customer_subject_en' => 'Your Order #{{order_number}} Is Being Prepared',
            'customer_body_ar' => "مرحباً {{customer_name}}،\n\nيقوم فريق {{store_name}} الآن بتجهيز وتغليف طلبك رقم #{{order_number}} بعناية، وسنرسل لك إشعاراً فور شحنه.",
            'customer_body_en' => "Hi {{customer_name}},\n\nOur team at {{store_name}} is now preparing and packing your order #{{order_number}}. We will notify you as soon as it ships.",
            'merchant_subject_ar' => 'الطلب #{{order_number}} قيد التجهيز',
            'merchant_subject_en' => 'Order #{{order_number}} Is Processing',
            'merchant_body_ar' => "تم تحديث حالة الطلب #{{order_number}} إلى قيد التجهيز.",
            'merchant_body_en' => "Order #{{order_number}} status changed to processing.",
            'cta_label_ar' => 'متابعة الطلب',
            'cta_label_en' => 'Track Order',
        ],
        [
            'event_key' => 'order_shipped',
            'enabled' => 1,
            'notify_customer' => 1,
            'notify_merchant' => 0,
            'customer_subject_ar' => 'تم شحن طلبك #{{order_number}} — تتبع الشحنة',
            'customer_subject_en' => 'Your Order #{{order_number}} Has Shipped!',
            'customer_body_ar' => "مرحباً {{customer_name}}،\n\nتم شحن طلبك رقم #{{order_number}} عبر {{courier_name}}. رقم التتبع: {{tracking_number}}.\nيمكنك تتبع شحنتك مباشرة من خلال الرابط أدناه.",
            'customer_body_en' => "Hi {{customer_name}},\n\nGreat news! Your order #{{order_number}} has been shipped via {{courier_name}}. Tracking Number: {{tracking_number}}.\nFollow your shipment using the link below.",
            'merchant_subject_ar' => 'تم شحن الطلب #{{order_number}}',
            'merchant_subject_en' => 'Order #{{order_number}} Shipped',
            'merchant_body_ar' => "تم شحن الطلب #{{order_number}} للعميل {{customer_name}} برقم تتبع {{tracking_number}}.",
            'merchant_body_en' => "Order #{{order_number}} for {{customer_name}} shipped with tracking {{tracking_number}}.",
            'cta_label_ar' => 'تتبع الشحنة',
            'cta_label_en' => 'Track Shipment',
        ],
        [
            'event_key' => 'order_delivered',
            'enabled' => 1,
            'notify_customer' => 1,
            'notify_merchant' => 0,
            'customer_subject_ar' => 'تم توصيل طلبك #{{order_number}} بنجاح',
            'customer_subject_en' => 'Your Order #{{order_number}} Has Been Delivered',
            'customer_body_ar' => "مرحباً {{customer_name}}،\n\nتم توصيل طلبك رقم #{{order_number}} من {{store_name}} بنجاح. نتمنى أن تنال منتجاتنا إعجابك!",
            'customer_body_en' => "Hi {{customer_name}},\n\nYour order #{{order_number}} from {{store_name}} has been delivered. We hope you love your purchase!",
            'merchant_subject_ar' => 'تم تسليم الطلب #{{order_number}}',
            'merchant_subject_en' => 'Order #{{order_number}} Delivered',
            'merchant_body_ar' => "تم تسليم الطلب #{{order_number}} للعميل {{customer_name}} بنجاح.",
            'merchant_body_en' => "Order #{{order_number}} was successfully delivered to {{customer_name}}.",
            'cta_label_ar' => 'عرض الطلب',
            'cta_label_en' => 'View Order',
        ],
        [
            'event_key' => 'order_cancelled',
            'enabled' => 1,
            'notify_customer' => 1,
            'notify_merchant' => 1,
            'customer_subject_ar' => 'إشعار إلغاء الطلب #{{order_number}}',
            'customer_subject_en' => 'Order #{{order_number}} Cancellation Notice',
            'customer_body_ar' => "مرحباً {{customer_name}}،\n\nنحيطك علماً بأنه تم إلغاء طلبك رقم #{{order_number}} في {{store_name}}. إذا كان لديك أي استفسار أو تحتاج مساعدة، يرجى التواصل معنا.",
            'customer_body_en' => "Hi {{customer_name}},\n\nThis email confirms that your order #{{order_number}} at {{store_name}} has been cancelled. Please reply to this email if you need any assistance.",
            'merchant_subject_ar' => 'تم إلغاء الطلب #{{order_number}}',
            'merchant_subject_en' => 'Order #{{order_number}} Cancelled',
            'merchant_body_ar' => "تم إلغاء الطلب #{{order_number}} الخاص بالعميل {{customer_name}}.",
            'merchant_body_en' => "Order #{{order_number}} for {{customer_name}} has been cancelled.",
            'cta_label_ar' => 'زيارة المتجر',
            'cta_label_en' => 'Visit Store',
        ],
        [
            'event_key' => 'return_refund',
            'enabled' => 1,
            'notify_customer' => 1,
            'notify_merchant' => 1,
            'customer_subject_ar' => 'تحديث حالة الاسترجاع / الاسترداد للطلب #{{order_number}}',
            'customer_subject_en' => 'Return & Refund Update for Order #{{order_number}}',
            'customer_body_ar' => "مرحباً {{customer_name}}،\n\nتم تحديث طلب الاسترجاع أو الاسترداد المالي للطلب #{{order_number}} في {{store_name}}. ستصلك المبالغ المستردة وفق سياسة الدفع المعتمدة.",
            'customer_body_en' => "Hi {{customer_name}},\n\nYour return or refund request for order #{{order_number}} at {{store_name}} has been updated. Refunded amounts will reflect according to your payment provider timeline.",
            'merchant_subject_ar' => 'تحديث استرجاع / استرداد للطلب #{{order_number}}',
            'merchant_subject_en' => 'Return / Refund Update — Order #{{order_number}}',
            'merchant_body_ar' => "تم تسجيل تحديث استرجاع أو استرداد على الطلب #{{order_number}} للعميل {{customer_name}}.",
            'merchant_body_en' => "A return or refund update was recorded for order #{{order_number}} ({{customer_name}}).",
            'cta_label_ar' => 'عرض التفاصيل',
            'cta_label_en' => 'View Details',
        ],
    ];
}

/** @return array<int,array<string,mixed>> */
function souq_email_default_automations(): array
{
    return [
        [
            'workflow_key' => 'welcome_new_customer',
            'name_en' => 'Welcome Email for New Customers',
            'name_ar' => 'رسالة ترحيب للعملاء الجدد',
            'description_en' => 'Automatically greet newly registered customers with your store branding and a warm welcome.',
            'description_ar' => 'ترحيب تلقائي بالعملاء الجدد عند التسجيل بهوية متجرك وعرض ترحيبي.',
            'trigger_event' => 'customer.registered',
            'delay_minutes' => 5,
            'cooldown_hours' => 720,
            'email_category' => 'transactional',
            'subject_ar' => 'أهلاً بك في {{store_name}}، {{customer_name}}!',
            'subject_en' => 'Welcome to {{store_name}}, {{customer_name}}!',
            'body_ar' => "مرحباً {{customer_name}}،\n\nيسعدنا انضمامك إلى عائلة {{store_name}}! اكتشف أحدث منتجاتنا وعروضنا الحصرية المصممة خصيصاً لك.",
            'body_en' => "Hi {{customer_name}},\n\nWelcome to {{store_name}}! We are delighted to have you with us. Explore our latest products and exclusive store offers.",
        ],
        [
            'workflow_key' => 'abandoned_cart',
            'name_en' => 'Abandoned Cart Reminder',
            'name_ar' => 'تذكير السلة المتروكة',
            'description_en' => 'Remind shoppers who left items in their cart to complete checkout before items sell out.',
            'description_ar' => 'تذكير العملاء الذين تركوا منتجات في سلة التسوق لإكمال الطلب قبل نفاد الكمية.',
            'trigger_event' => 'cart.abandoned',
            'delay_minutes' => 120,
            'cooldown_hours' => 48,
            'email_category' => 'marketing',
            'subject_ar' => 'لا تنسَ منتجاتك في سلة {{store_name}}',
            'subject_en' => 'You Left Something Behind at {{store_name}}',
            'body_ar' => "مرحباً {{customer_name}}،\n\nما زالت المنتجات التي اخترتها بانتظارك في سلة التسوق لدى {{store_name}}. أكمل طلبك الآن قبل نفاد المخزون!",
            'body_en' => "Hi {{customer_name}},\n\nThe items you selected are still waiting in your cart at {{store_name}}. Complete your checkout now before they sell out.",
        ],
        [
            'workflow_key' => 'order_confirmation',
            'name_en' => 'Order Confirmation Automation',
            'name_ar' => 'أتمتة تأكيد الطلب',
            'description_en' => 'Instantly send a branded confirmation email as soon as an order is placed.',
            'description_ar' => 'إرسال بريد تأكيد بهوية المتجر فوراً بمجرد إتمام العميل للطلب.',
            'trigger_event' => 'order.created',
            'delay_minutes' => 0,
            'cooldown_hours' => 1,
            'email_category' => 'transactional',
            'subject_ar' => 'تأكيد استلام طلبك #{{order_number}} من {{store_name}}',
            'subject_en' => 'Order Confirmation #{{order_number}} — {{store_name}}',
            'body_ar' => "مرحباً {{customer_name}}،\n\nتم تأكيد طلبك رقم #{{order_number}} بمبلغ {{order_total}} ر.س بنجاح. سنوافيك بكل تحديث حتى وصول الطلب.",
            'body_en' => "Hi {{customer_name}},\n\nYour order #{{order_number}} totaling SAR {{order_total}} is confirmed. We will keep you updated every step of the way.",
        ],
        [
            'workflow_key' => 'shipping_delivery',
            'name_en' => 'Shipping & Delivery Notifications',
            'name_ar' => 'إشعارات الشحن والتوصيل',
            'description_en' => 'Automatically email tracking details when shipped and confirmation upon delivery.',
            'description_ar' => 'إرسال بيانات التتبع تلقائياً عند الشحن وإشعار تأكيد عند التوصيل.',
            'trigger_event' => 'order.shipped',
            'delay_minutes' => 0,
            'cooldown_hours' => 2,
            'email_category' => 'transactional',
            'subject_ar' => 'تحديث شحن طلبك #{{order_number}} — {{store_name}}',
            'subject_en' => 'Shipping Update for Order #{{order_number}} — {{store_name}}',
            'body_ar' => "مرحباً {{customer_name}}،\n\nطلبك #{{order_number}} في طريقه إليك عبر {{courier_name}} (رقم التتبع: {{tracking_number}}).",
            'body_en' => "Hi {{customer_name}},\n\nYour order #{{order_number}} is on its way via {{courier_name}} (Tracking: {{tracking_number}}).",
        ],
        [
            'workflow_key' => 'post_purchase_followup',
            'name_en' => 'Post-Purchase Follow-up Email',
            'name_ar' => 'متابعة ما بعد الشراء',
            'description_en' => 'Check in with customers after delivery with care tips and complementary recommendations.',
            'description_ar' => 'التواصل مع العميل بعد استلام الطلب للتأكد من رضاه واقتراح منتجات مكملة.',
            'trigger_event' => 'order.delivered',
            'delay_minutes' => 4320,
            'cooldown_hours' => 168,
            'email_category' => 'marketing',
            'subject_ar' => 'كيف كانت تجربتك مع طلبك من {{store_name}}؟',
            'subject_en' => 'How Is Everything With Your Order From {{store_name}}?',
            'body_ar' => "مرحباً {{customer_name}}،\n\nنتمنى أنك تستمتع بطلبك #{{order_number}} من {{store_name}}. إذا احتجت أي دعم أو نصيحة، فريقنا دائماً بخدمتك.",
            'body_en' => "Hi {{customer_name}},\n\nWe hope you are enjoying your order #{{order_number}} from {{store_name}}. If you need any assistance, reply anytime.",
        ],
        [
            'workflow_key' => 'product_review_request',
            'name_en' => 'Product Review Request',
            'name_ar' => 'طلب تقييم المنتج',
            'description_en' => 'Invite verified buyers to leave a product review days after successful delivery.',
            'description_ar' => 'دعوة العملاء الموثّقين لمشاركة تقييمهم للمنتجات بعد أيام من التوصيل.',
            'trigger_event' => 'order.delivered.review',
            'delay_minutes' => 7200,
            'cooldown_hours' => 336,
            'email_category' => 'marketing',
            'subject_ar' => 'شاركنا رأيك في طلبك #{{order_number}}',
            'subject_en' => 'Share Your Review on Order #{{order_number}}',
            'body_ar' => "مرحباً {{customer_name}}،\n\nرأيك يهمنا كثيراً! شاركنا تقييمك لمنتجات طلبك #{{order_number}} لمساعدة عملاء {{store_name}} الآخرين.",
            'body_en' => "Hi {{customer_name}},\n\nYour feedback helps other shoppers! Take a moment to review your items from order #{{order_number}} at {{store_name}}.",
        ],
        [
            'workflow_key' => 'back_in_stock',
            'name_en' => 'Back-in-Stock Notification',
            'name_ar' => 'إشعار عودة المنتج للمخزون',
            'description_en' => 'Alert interested customers as soon as a sold-out product is restocked.',
            'description_ar' => 'تنبيه العملاء المهتمين فور توفر منتج نفد مخزونه من جديد.',
            'trigger_event' => 'product.restocked',
            'delay_minutes' => 5,
            'cooldown_hours' => 24,
            'email_category' => 'marketing',
            'subject_ar' => '{{product_name}} متوفر الآن مجدداً في {{store_name}}!',
            'subject_en' => '{{product_name}} Is Back in Stock at {{store_name}}!',
            'body_ar' => "مرحباً {{customer_name}}،\n\nالخبر السار: عاد المنتج {{product_name}} للتوفر مجدداً في {{store_name}}. اطلبه الآن قبل نفاد الكمية!",
            'body_en' => "Hi {{customer_name}},\n\nGood news! {{product_name}} is back in stock at {{store_name}}. Order yours now before it sells out again.",
        ],
    ];
}

function souq_email_seed_store_defaults(PDO $pdo, string $storeId): void
{
    souq_email_ensure_tables($pdo);
    $now = date('Y-m-d H:i:s');

    // 1. Order Rules
    $stR = $pdo->prepare('SELECT event_key FROM email_center_order_rules WHERE store_id = ?');
    $stR->execute([$storeId]);
    $existingRules = array_flip($stR->fetchAll(PDO::FETCH_COLUMN));
    foreach (souq_email_default_order_rules() as $rule) {
        if (isset($existingRules[$rule['event_key']])) {
            continue;
        }
        $pdo->prepare(
            'INSERT INTO email_center_order_rules
            (id, store_id, event_key, enabled, notify_customer, notify_merchant, language_mode, customer_subject_ar, customer_subject_en, customer_body_ar, customer_body_en, merchant_subject_ar, merchant_subject_en, merchant_body_ar, merchant_body_en, cta_label_ar, cta_label_en, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        )->execute([
            souq_email_new_id('emrule'),
            $storeId,
            $rule['event_key'],
            $rule['enabled'],
            $rule['notify_customer'],
            $rule['notify_merchant'],
            'auto',
            $rule['customer_subject_ar'],
            $rule['customer_subject_en'],
            $rule['customer_body_ar'],
            $rule['customer_body_en'],
            $rule['merchant_subject_ar'],
            $rule['merchant_subject_en'],
            $rule['merchant_body_ar'],
            $rule['merchant_body_en'],
            $rule['cta_label_ar'],
            $rule['cta_label_en'],
            $now,
        ]);
    }

    // 2. Automations
    $stA = $pdo->prepare('SELECT workflow_key FROM email_center_automations WHERE store_id = ?');
    $stA->execute([$storeId]);
    $existingAutos = array_flip($stA->fetchAll(PDO::FETCH_COLUMN));
    foreach (souq_email_default_automations() as $auto) {
        if (isset($existingAutos[$auto['workflow_key']])) {
            continue;
        }
        $pdo->prepare(
            'INSERT INTO email_center_automations
            (id, store_id, workflow_key, name_en, name_ar, description_en, description_ar, trigger_event, delay_minutes, cooldown_hours, enabled, email_category, template_id, subject_ar, subject_en, body_ar, body_en, total_triggered, total_sent, total_delivered, total_opened, last_triggered_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, NULL, ?, ?, ?, ?, 0, 0, 0, 0, NULL, ?)'
        )->execute([
            souq_email_new_id('emauto'),
            $storeId,
            $auto['workflow_key'],
            $auto['name_en'],
            $auto['name_ar'],
            $auto['description_en'],
            $auto['description_ar'],
            $auto['trigger_event'],
            $auto['delay_minutes'],
            $auto['cooldown_hours'],
            $auto['email_category'],
            $auto['subject_ar'],
            $auto['subject_en'],
            $auto['body_ar'],
            $auto['body_en'],
            $now,
        ]);
    }

    // 3. Starter Templates (only when store has 0 templates)
    $stT = $pdo->prepare('SELECT COUNT(*) FROM email_center_templates WHERE store_id = ?');
    $stT->execute([$storeId]);
    if ((int) $stT->fetchColumn() === 0) {
        $starterTemplates = [
            [
                'name' => 'Order Confirmation',
                'category' => 'order',
                'language' => 'ar',
                'subject_ar' => 'تم تأكيد طلبك #{{order_number}} من {{store_name}}',
                'subject_en' => 'Your Order #{{order_number}} Has Been Confirmed',
                'body_ar' => "مرحباً {{customer_name}}،\n\nشكراً لتسوقك من {{store_name}}! تم استلام طلبك رقم #{{order_number}} بمبلغ {{order_total}} ر.س وجارٍ تجهيزه الآن.",
                'body_en' => "Hi {{customer_name}},\n\nThank you for your order at {{store_name}}! We have received your payment for order #{{order_number}} (SAR {{order_total}}) and are preparing it now.",
                'cta_label_ar' => 'عرض الطلب',
                'cta_label_en' => 'View Order',
                'cta_url' => '{{store_link}}',
            ],
            [
                'name' => 'Shipping Update',
                'category' => 'order',
                'language' => 'ar',
                'subject_ar' => 'طلبك #{{order_number}} تم شحنه الآن',
                'subject_en' => 'Your Order #{{order_number}} Is On Its Way',
                'body_ar' => "مرحباً {{customer_name}}،\n\nتم شحن طلبك #{{order_number}} مع {{courier_name}}. رقم التتبع: {{tracking_number}}.",
                'body_en' => "Hi {{customer_name}},\n\nYour order #{{order_number}} has shipped via {{courier_name}}. Tracking Number: {{tracking_number}}.",
                'cta_label_ar' => 'تتبع الشحنة',
                'cta_label_en' => 'Track Package',
                'cta_url' => '{{tracking_url}}',
            ],
            [
                'name' => 'Weekend Special Offer',
                'category' => 'marketing',
                'language' => 'ar',
                'subject_ar' => 'عرض خاص لك من {{store_name}} — خصم باستخدام {{coupon_code}}',
                'subject_en' => 'Special Offer for You from {{store_name}}',
                'body_ar' => "مرحباً {{customer_name}}،\n\nيسعدنا تقديم خصم حصري على أحدث تشكيلة في {{store_name}}! استخدم كود الخصم {{coupon_code}} عند إتمام الطلب.",
                'body_en' => "Hi {{customer_name}},\n\nWe are excited to offer you an exclusive discount on our latest collection at {{store_name}}. Use code {{coupon_code}} at checkout.",
                'cta_label_ar' => 'تسوّق العرض الآن',
                'cta_label_en' => 'Shop the Offer',
                'cta_url' => '{{store_link}}',
            ],
            [
                'name' => 'New Collection Launch',
                'category' => 'marketing',
                'language' => 'ar',
                'subject_ar' => 'وصلت التشكيلة الجديدة إلى {{store_name}}',
                'subject_en' => 'New Collection Just Landed at {{store_name}}',
                'body_ar' => "مرحباً {{customer_name}}،\n\nاكتشف أحدث المنتجات المضافة حديثاً في {{store_name}} بما فيها {{product_name}}. كن من أوائل المتسوقين اليوم!",
                'body_en' => "Hi {{customer_name}},\n\nDiscover our newest arrivals at {{store_name}}, including {{product_name}}. Be among the first to shop the collection today.",
                'cta_label_ar' => 'استكشف التشكيلة',
                'cta_label_en' => 'Explore Collection',
                'cta_url' => '{{store_link}}',
            ],
            [
                'name' => 'Abandoned Cart Recovery',
                'category' => 'automation',
                'language' => 'ar',
                'subject_ar' => 'سلتك في {{store_name}} بانتظارك',
                'subject_en' => 'Complete Your Order at {{store_name}}',
                'body_ar' => "مرحباً {{customer_name}}،\n\nلاحظنا أنك لم تكمل طلبك في {{store_name}}. منتجاتك المختارة ما زالت محجوزة لك — أكمل الشراء الآن.",
                'body_en' => "Hi {{customer_name}},\n\nYou left items in your cart at {{store_name}}. Your selections are still waiting for you — return to complete checkout.",
                'cta_label_ar' => 'أكمل طلبك الآن',
                'cta_label_en' => 'Return to Cart',
                'cta_url' => '{{store_link}}',
            ],
            [
                'name' => 'Back in Stock Alert',
                'category' => 'automation',
                'language' => 'ar',
                'subject_ar' => 'عاد {{product_name}} للتوفر في {{store_name}}',
                'subject_en' => '{{product_name}} Is Back in Stock!',
                'body_ar' => "مرحباً {{customer_name}}،\n\nالمنتج {{product_name}} متوفر الآن مجدداً بكميات محدودة في {{store_name}}. اطلبه قبل نفاده!",
                'body_en' => "Hi {{customer_name}},\n\nGood news! {{product_name}} is back in stock at {{store_name}} in limited quantities. Order yours before it sells out again.",
                'cta_label_ar' => 'اطلب الآن',
                'cta_label_en' => 'Order Now',
                'cta_url' => '{{product_link}}',
            ],
            [
                'name' => 'Welcome New Customer',
                'category' => 'customer',
                'language' => 'ar',
                'subject_ar' => 'مرحباً بك في {{store_name}}',
                'subject_en' => 'Welcome to {{store_name}}',
                'body_ar' => "مرحباً {{customer_name}}،\n\nأهلاً بك في {{store_name}}! يسعدنا انضمامك إلينا ونتطلع لتقديم أفضل تجربة تسوق لك.",
                'body_en' => "Hi {{customer_name}},\n\nWelcome to {{store_name}}! We are thrilled to have you join our community and look forward to serving you.",
                'cta_label_ar' => 'ابدأ التسوق',
                'cta_label_en' => 'Start Shopping',
                'cta_url' => '{{store_link}}',
            ],
            [
                'name' => 'Product Review Request',
                'category' => 'customer',
                'language' => 'ar',
                'subject_ar' => 'قيّم تجربتك مع طلبك #{{order_number}}',
                'subject_en' => 'Tell Us What You Think About Order #{{order_number}}',
                'body_ar' => "مرحباً {{customer_name}}،\n\nشكراً لطلبك من {{store_name}}. يسعدنا سماع رأيك حول {{product_name}} لمساعدتنا على تقديم الأفضل دائماً.",
                'body_en' => "Hi {{customer_name}},\n\nThank you for shopping with {{store_name}}. We would love to hear your honest review of {{product_name}}.",
                'cta_label_ar' => 'أضف تقييمك',
                'cta_label_en' => 'Write a Review',
                'cta_url' => '{{store_link}}',
            ],
        ];
        foreach ($starterTemplates as $tpl) {
            $pdo->prepare(
                'INSERT INTO email_center_templates
                (id, store_id, name, category, language, subject_ar, subject_en, body_ar, body_en, cta_label_ar, cta_label_en, cta_url, show_store_branding, is_system, usage_count, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, 0, ?, ?)'
            )->execute([
                souq_email_new_id('emtpl'),
                $storeId,
                $tpl['name'],
                $tpl['category'],
                $tpl['language'],
                $tpl['subject_ar'],
                $tpl['subject_en'],
                $tpl['body_ar'],
                $tpl['body_en'],
                $tpl['cta_label_ar'],
                $tpl['cta_label_en'],
                $tpl['cta_url'],
                $now,
                $now,
            ]);
        }
    }
}

function souq_email_get_store_info(PDO $pdo, string $storeId): array
{
    $info = [
        'name' => 'Souq Point',
        'name_ar' => 'سوق بوينت',
        'slug' => $storeId,
        'domain' => '',
        'email' => '',
        'logo' => '',
    ];
    if (!souq_email_table_exists($pdo, 'stores')) {
        return $info;
    }
    try {
        $cols = souq_email_table_columns($pdo, 'stores');
        $select = ['id'];
        foreach (['name', 'name_ar', 'slug', 'domain', 'custom_domain', 'email', 'logo', 'logo_url'] as $c) {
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
            $info['email'] = (string) ($row['email'] ?? '');
            $info['logo'] = (string) (($row['logo'] ?? '') ?: ($row['logo_url'] ?? ''));
        }
    } catch (Throwable) {
        // Non-fatal
    }
    return $info;
}

/** @return array<string,mixed> */
function souq_email_get_settings_raw(PDO $pdo, string $storeId): array
{
    souq_email_ensure_tables($pdo);
    $st = $pdo->prepare('SELECT * FROM email_center_settings WHERE store_id = ? LIMIT 1');
    $st->execute([$storeId]);
    $row = $st->fetch(PDO::FETCH_ASSOC);
    $storeInfo = souq_email_get_store_info($pdo, $storeId);

    $defaults = [
        'store_id' => $storeId,
        'enabled' => 0,
        'provider' => 'none',
        'from_name' => $storeInfo['name'],
        'from_email' => '',
        'reply_to_email' => $storeInfo['email'],
        'merchant_alert_email' => $storeInfo['email'],
        'default_language' => 'ar',
        'sending_domain' => $storeInfo['domain'],
        'dkim_selector' => 'souqpoint',
        'spf_status' => 'missing',
        'dkim_status' => 'missing',
        'dmarc_status' => 'missing',
        'dns_checked_at' => null,
        'provider_base_url' => '',
        'provider_region' => 'us',
        'provider_api_key' => '',
        'smtp_host' => '',
        'smtp_port' => 587,
        'smtp_username' => '',
        'smtp_password' => '',
        'smtp_encryption' => 'tls',
        'webhook_secret' => '',
        'brand_logo_url' => $storeInfo['logo'],
        'brand_color' => '#14b8a6',
        'footer_ar' => 'هذه الرسالة مرسلة من ' . $storeInfo['name_ar'] . ' عبر منصة سوق بوينت.',
        'footer_en' => 'This email was sent by ' . $storeInfo['name'] . ' via Souq Point.',
        'daily_limit' => 2000,
        'monthly_limit' => 50000,
        'cost_per_1k_sar' => 3.75,
        'dedupe_window_minutes' => 30,
        'require_marketing_consent' => 1,
        'auto_include_unsubscribe' => 1,
        'auto_suppress_bounces' => 1,
        'updated_at' => null,
    ];
    if (!is_array($row)) {
        return $defaults;
    }
    return array_merge($defaults, $row);
}

/** @return array<string,mixed> */
function souq_email_get_usage_counts(PDO $pdo, string $storeId): array
{
    $todayStart = date('Y-m-d 00:00:00');
    $monthStart = date('Y-m-01 00:00:00');

    $stToday = $pdo->prepare(
        "SELECT COUNT(*) FROM email_center_messages WHERE store_id = ? AND status IN ('sent','delivered','opened','clicked','bounced') AND created_at >= ?"
    );
    $stToday->execute([$storeId, $todayStart]);
    $sentToday = (int) $stToday->fetchColumn();

    $stMonth = $pdo->prepare(
        "SELECT COUNT(*) AS cnt, COALESCE(SUM(cost_sar), 0) AS cost_sum
         FROM email_center_messages
         WHERE store_id = ? AND status IN ('sent','delivered','opened','clicked','bounced') AND created_at >= ?"
    );
    $stMonth->execute([$storeId, $monthStart]);
    $mRow = $stMonth->fetch(PDO::FETCH_ASSOC) ?: [];

    return [
        'sent_today' => $sentToday,
        'sent_this_month' => (int) ($mRow['cnt'] ?? 0),
        'month_cost_sar' => round((float) ($mRow['cost_sum'] ?? 0), 2),
    ];
}

/** @return array<string,mixed> */
function souq_email_public_settings(PDO $pdo, array $raw): array
{
    $readiness = souq_email_check_provider_readiness($raw);
    $usage = souq_email_get_usage_counts($pdo, (string) $raw['store_id']);

    return [
        'store_id' => (string) $raw['store_id'],
        'enabled' => (int) ($raw['enabled'] ?? 0) === 1,
        'provider' => (string) ($raw['provider'] ?? 'none'),
        'provider_ready' => $readiness['ready'],
        'provider_status_reason' => $readiness['reason'],
        'provider_status_reason_ar' => $readiness['reason_ar'],
        'from_name' => (string) ($raw['from_name'] ?? ''),
        'from_email' => (string) ($raw['from_email'] ?? ''),
        'reply_to_email' => (string) ($raw['reply_to_email'] ?? ''),
        'merchant_alert_email' => (string) ($raw['merchant_alert_email'] ?? ''),
        'default_language' => (string) ($raw['default_language'] ?? 'ar'),
        'sending_domain' => (string) ($raw['sending_domain'] ?? ''),
        'dkim_selector' => (string) ($raw['dkim_selector'] ?? 'souqpoint'),
        'spf_status' => (string) ($raw['spf_status'] ?? 'missing'),
        'dkim_status' => (string) ($raw['dkim_status'] ?? 'missing'),
        'dmarc_status' => (string) ($raw['dmarc_status'] ?? 'missing'),
        'dns_checked_at' => $raw['dns_checked_at'] ? (string) $raw['dns_checked_at'] : null,
        'provider_base_url' => (string) ($raw['provider_base_url'] ?? ''),
        'provider_region' => (string) ($raw['provider_region'] ?? 'us'),
        'has_api_key' => trim((string) ($raw['provider_api_key'] ?? '')) !== '',
        'api_key_masked' => souq_email_mask_secret((string) ($raw['provider_api_key'] ?? '')),
        'smtp_host' => (string) ($raw['smtp_host'] ?? ''),
        'smtp_port' => (int) ($raw['smtp_port'] ?? 587),
        'smtp_username' => (string) ($raw['smtp_username'] ?? ''),
        'has_smtp_password' => trim((string) ($raw['smtp_password'] ?? '')) !== '',
        'smtp_password_masked' => souq_email_mask_secret((string) ($raw['smtp_password'] ?? '')),
        'smtp_encryption' => (string) ($raw['smtp_encryption'] ?? 'tls'),
        'has_webhook_secret' => trim((string) ($raw['webhook_secret'] ?? '')) !== '',
        'webhook_secret_masked' => souq_email_mask_secret((string) ($raw['webhook_secret'] ?? '')),
        'brand_logo_url' => (string) ($raw['brand_logo_url'] ?? ''),
        'brand_color' => (string) ($raw['brand_color'] ?? '#14b8a6'),
        'footer_ar' => (string) ($raw['footer_ar'] ?? ''),
        'footer_en' => (string) ($raw['footer_en'] ?? ''),
        'daily_limit' => (int) ($raw['daily_limit'] ?? 2000),
        'monthly_limit' => (int) ($raw['monthly_limit'] ?? 50000),
        'cost_per_1k_sar' => (float) ($raw['cost_per_1k_sar'] ?? 3.75),
        'dedupe_window_minutes' => (int) ($raw['dedupe_window_minutes'] ?? 30),
        'require_marketing_consent' => (int) ($raw['require_marketing_consent'] ?? 1) === 1,
        'auto_include_unsubscribe' => (int) ($raw['auto_include_unsubscribe'] ?? 1) === 1,
        'auto_suppress_bounces' => (int) ($raw['auto_suppress_bounces'] ?? 1) === 1,
        'usage' => $usage,
        'updated_at' => $raw['updated_at'] ? (string) $raw['updated_at'] : null,
    ];
}

/**
 * Render dynamic variables in both {{Customer Name}}, {{customer_name}}, and {Customer Name} formats.
 *
 * @param array<string,string> $vars
 */
function souq_email_render_variables(string $template, array $vars): string
{
    $pairs = [
        'customer_name' => ['{{Customer Name}}', '{{customer_name}}', '{Customer Name}'],
        'store_name' => ['{{Store Name}}', '{{store_name}}', '{Store Name}'],
        'order_number' => ['{{Order Number}}', '{{order_number}}', '{Order Number}'],
        'order_total' => ['{{Order Total}}', '{{order_total}}', '{Order Total}'],
        'order_date' => ['{{Order Date}}', '{{order_date}}', '{Order Date}'],
        'courier_name' => ['{{Courier Name}}', '{{courier_name}}', '{Courier Name}'],
        'tracking_number' => ['{{Tracking Number}}', '{{tracking_number}}', '{Tracking Number}'],
        'tracking_url' => ['{{Tracking Link}}', '{{Tracking URL}}', '{{tracking_url}}', '{Tracking URL}'],
        'coupon_code' => ['{{Coupon Code}}', '{{coupon_code}}', '{Coupon Code}'],
        'product_name' => ['{{Product Name}}', '{{product_name}}', '{Product Name}'],
        'product_link' => ['{{Product Link}}', '{{product_link}}', '{Product Link}'],
        'store_link' => ['{{Store Link}}', '{{store_link}}', '{Store Link}'],
        'unsubscribe_link' => ['{{Unsubscribe Link}}', '{{unsubscribe_link}}', '{Unsubscribe Link}'],
    ];

    $search = [];
    $replace = [];
    foreach ($pairs as $key => $tokens) {
        $val = $vars[$key] ?? '';
        foreach ($tokens as $tok) {
            $search[] = $tok;
            $replace[] = $val;
        }
    }
    return str_replace($search, $replace, $template);
}

/**
 * Wrap body text/HTML in a clean, store-branded, RTL/LTR responsive HTML email layout.
 *
 * @param array<string,mixed> $opts
 */
function souq_email_build_branded_html(array $opts): string
{
    $lang = ($opts['language'] ?? 'ar') === 'en' ? 'en' : 'ar';
    $dir = $lang === 'ar' ? 'rtl' : 'ltr';
    $align = $lang === 'ar' ? 'right' : 'left';
    $storeName = htmlspecialchars((string) ($opts['store_name'] ?? 'Souq Point'), ENT_QUOTES, 'UTF-8');
    $logoUrl = trim((string) ($opts['logo_url'] ?? ''));
    $accent = preg_match('/^#[0-9a-fA-F]{3,8}$/', (string) ($opts['brand_color'] ?? '')) ? (string) $opts['brand_color'] : '#14b8a6';
    $headline = htmlspecialchars((string) ($opts['subject'] ?? ''), ENT_QUOTES, 'UTF-8');
    $rawBody = (string) ($opts['body'] ?? '');
    $isHtml = (bool) ($opts['is_html'] ?? false);
    $bodyContent = $isHtml
        ? $rawBody
        : nl2br(htmlspecialchars($rawBody, ENT_QUOTES, 'UTF-8'));

    $ctaLabel = trim((string) ($opts['cta_label'] ?? ''));
    $ctaUrl = trim((string) ($opts['cta_url'] ?? ''));
    $orderBox = is_array($opts['order_box'] ?? null) ? $opts['order_box'] : null;
    $footerText = htmlspecialchars((string) ($opts['footer_text'] ?? ''), ENT_QUOTES, 'UTF-8');
    $unsubscribeUrl = trim((string) ($opts['unsubscribe_url'] ?? ''));

    $merchantLogo = $logoUrl;
    if ($merchantLogo !== '' && function_exists('souq_otp_is_platform_logo') && souq_otp_is_platform_logo($merchantLogo)) {
        $merchantLogo = '';
    }
    if ($merchantLogo !== '' && function_exists('souq_otp_logo_ok_on_white') && !souq_otp_logo_ok_on_white($merchantLogo)) {
        $merchantLogo = '';
    }
    if ($merchantLogo !== '' && !preg_match('#^https?://#i', $merchantLogo) && function_exists('souq_otp_abs_url')) {
        $merchantLogo = souq_otp_abs_url($merchantLogo, []);
    }
    $platformLogo = function_exists('souq_otp_abs_url')
        ? souq_otp_abs_url('/images/souq-point-logo-20270101b.png?v=20270101b', [])
        : '/images/souq-point-logo-20270101b.png?v=20270101b';
    $tagline = $lang === 'ar' ? 'منصة المتاجر السعودية' : 'Saudi Stores Platform';
    $headerHtml = function_exists('souq_mail_brand_header_html')
        ? souq_mail_brand_header_html($platformLogo, $merchantLogo, html_entity_decode($storeName, ENT_QUOTES, 'UTF-8'), $tagline)
        : '';

    $orderBoxHtml = '';
    if ($orderBox !== null && !empty($orderBox['order_number'])) {
        $lblNum = $lang === 'ar' ? 'رقم الطلب' : 'Order Number';
        $lblDate = $lang === 'ar' ? 'تاريخ الطلب' : 'Order Date';
        $lblTotal = $lang === 'ar' ? 'الإجمالي' : 'Order Total';
        $orderBoxHtml = '<div style="margin:20px 0;padding:16px;border-radius:12px;background:#f1f5f9;border:1px solid #e2e8f0;font-size:14px;color:#0f172a;">'
            . '<div style="margin-bottom:6px;"><strong>' . $lblNum . ':</strong> #' . htmlspecialchars((string) $orderBox['order_number'], ENT_QUOTES, 'UTF-8') . '</div>'
            . (!empty($orderBox['order_date']) ? '<div style="margin-bottom:6px;"><strong>' . $lblDate . ':</strong> ' . htmlspecialchars((string) $orderBox['order_date'], ENT_QUOTES, 'UTF-8') . '</div>' : '')
            . (!empty($orderBox['order_total']) ? '<div><strong>' . $lblTotal . ':</strong> ' . htmlspecialchars((string) $orderBox['order_total'], ENT_QUOTES, 'UTF-8') . ($lang === 'ar' ? ' ر.س' : ' SAR') . '</div>' : '')
            . '</div>';
    }

    $ctaHtml = '';
    if ($ctaLabel !== '' && $ctaUrl !== '' && preg_match('#^https?://#i', $ctaUrl)) {
        $ctaHtml = '<div style="margin:24px 0;text-align:center;">'
            . '<a href="' . htmlspecialchars($ctaUrl, ENT_QUOTES, 'UTF-8') . '" style="display:inline-block;padding:12px 28px;border-radius:10px;background:' . $accent . ';color:#ffffff;font-weight:700;text-decoration:none;font-size:14px;">'
            . htmlspecialchars($ctaLabel, ENT_QUOTES, 'UTF-8')
            . '</a></div>';
    }

    $unsubHtml = '';
    if ($unsubscribeUrl !== '') {
        $unsubLbl = $lang === 'ar' ? 'إلغاء الاشتراك في الرسائل التسويقية' : 'Unsubscribe from marketing emails';
        $unsubHtml = '<div style="margin-top:10px;"><a href="' . htmlspecialchars($unsubscribeUrl, ENT_QUOTES, 'UTF-8') . '" style="color:#64748b;text-decoration:underline;font-size:12px;">' . $unsubLbl . '</a></div>';
    }

    return '<!DOCTYPE html><html lang="' . $lang . '" dir="' . $dir . '"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>'
        . '<body style="margin:0;padding:24px 12px;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Tahoma,Arial,sans-serif;color:#0f172a;direction:' . $dir . ';">'
        . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">'
        . $headerHtml
        . '<tr><td style="padding:28px;text-align:' . $align . ';line-height:1.7;font-size:15px;color:#1e293b;">'
        . '<h2 style="margin:0 0 14px;font-size:20px;font-weight:800;color:#0f172a;">' . $headline . '</h2>'
        . '<div>' . $bodyContent . '</div>'
        . $orderBoxHtml
        . $ctaHtml
        . '</td></tr>'
        . '<tr><td style="padding:18px 28px;background:#f8fafc;border-top:1px solid #e2e8f0;text-align:center;font-size:12px;color:#64748b;">'
        . '<div>' . $footerText . '</div>'
        . $unsubHtml
        . '</td></tr></table></body></html>';
}

function souq_email_is_suppressed(PDO $pdo, string $storeId, string $email): ?string
{
    $norm = souq_email_normalize_address($email);
    if ($norm === null) {
        return 'invalid_email';
    }
    $st = $pdo->prepare('SELECT reason_type FROM email_center_suppressions WHERE store_id = ? AND email = ? LIMIT 1');
    $st->execute([$storeId, $norm]);
    $reason = $st->fetchColumn();
    if ($reason) {
        return (string) $reason;
    }
    $st2 = $pdo->prepare('SELECT unsubscribed FROM email_center_customer_prefs WHERE store_id = ? AND email = ? LIMIT 1');
    $st2->execute([$storeId, $norm]);
    if ((int) $st2->fetchColumn() === 1) {
        return 'unsubscribed';
    }
    return null;
}

function souq_email_has_marketing_consent(PDO $pdo, string $storeId, string $email): bool
{
    $norm = souq_email_normalize_address($email);
    if ($norm === null) {
        return false;
    }
    $st = $pdo->prepare('SELECT marketing_consent, unsubscribed FROM email_center_customer_prefs WHERE store_id = ? AND email = ? LIMIT 1');
    $st->execute([$storeId, $norm]);
    $row = $st->fetch(PDO::FETCH_ASSOC);
    if (is_array($row)) {
        return (int) ($row['marketing_consent'] ?? 0) === 1 && (int) ($row['unsubscribed'] ?? 0) === 0;
    }
    return false;
}

function souq_email_add_suppression(PDO $pdo, string $storeId, string $email, string $reasonType, string $source, ?string $notes = null, ?string $customerId = null, ?string $customerName = null): void
{
    $norm = souq_email_normalize_address($email);
    if ($norm === null) {
        return;
    }
    $now = date('Y-m-d H:i:s');
    $st = $pdo->prepare('SELECT id FROM email_center_suppressions WHERE store_id = ? AND email = ? LIMIT 1');
    $st->execute([$storeId, $norm]);
    if (!$st->fetchColumn()) {
        $pdo->prepare(
            'INSERT INTO email_center_suppressions (id, store_id, email, customer_id, customer_name, reason_type, source, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
        )->execute([
            souq_email_new_id('emsup'),
            $storeId,
            $norm,
            $customerId,
            $customerName,
            $reasonType,
            $source,
            $notes,
            $now,
        ]);
    }
    if ($reasonType === 'unsubscribed') {
        $stP = $pdo->prepare('SELECT id FROM email_center_customer_prefs WHERE store_id = ? AND email = ? LIMIT 1');
        $stP->execute([$storeId, $norm]);
        $pid = $stP->fetchColumn();
        if ($pid) {
            $pdo->prepare('UPDATE email_center_customer_prefs SET unsubscribed = 1, marketing_consent = 0, updated_at = ? WHERE id = ? AND store_id = ?')
                ->execute([$now, $pid, $storeId]);
        } else {
            $pdo->prepare('INSERT INTO email_center_customer_prefs (id, store_id, customer_id, email, marketing_consent, unsubscribed, preferred_language, segment_tag, updated_at) VALUES (?, ?, ?, ?, 0, 1, ?, NULL, ?)')
                ->execute([souq_email_new_id('empref'), $storeId, $customerId, $norm, 'ar', $now]);
        }
    }
}

/**
 * Fetch store customers merged with Email Center marketing consent & suppression state (strictly store_id isolated).
 *
 * @return array<int,array<string,mixed>>
 */
function souq_email_fetch_store_customers(PDO $pdo, string $storeId, int $limit = 1000): array
{
    if (!souq_email_table_exists($pdo, 'customers')) {
        return [];
    }
    $cols = souq_email_table_columns($pdo, 'customers');
    if (!isset($cols['store_id'])) {
        return [];
    }

    $suppressions = [];
    $stS = $pdo->prepare('SELECT email, reason_type FROM email_center_suppressions WHERE store_id = ?');
    $stS->execute([$storeId]);
    foreach ($stS->fetchAll(PDO::FETCH_ASSOC) as $s) {
        $suppressions[(string) $s['email']] = (string) $s['reason_type'];
    }

    $prefs = [];
    $stP = $pdo->prepare('SELECT email, marketing_consent, unsubscribed, preferred_language, segment_tag FROM email_center_customer_prefs WHERE store_id = ?');
    $stP->execute([$storeId]);
    foreach ($stP->fetchAll(PDO::FETCH_ASSOC) as $p) {
        $prefs[(string) $p['email']] = $p;
    }

    $selectCols = ['id'];
    foreach (['name', 'full_name', 'first_name', 'last_name', 'email', 'phone', 'total_orders', 'orders_count', 'total_spent', 'created_at', 'segment'] as $c) {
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
        $rawEmail = (string) ($row['email'] ?? '');
        $normEmail = souq_email_normalize_address($rawEmail);
        $name = trim((string) (($row['name'] ?? '') ?: ($row['full_name'] ?? '') ?: trim(((string) ($row['first_name'] ?? '')) . ' ' . ((string) ($row['last_name'] ?? '')))));
        if ($name === '') {
            $name = $rawEmail !== '' ? $rawEmail : 'Customer';
        }
        $ordersCount = (int) (($row['total_orders'] ?? null) ?? ($row['orders_count'] ?? 0));
        $totalSpent = (float) ($row['total_spent'] ?? 0);
        $pref = $normEmail ? ($prefs[$normEmail] ?? null) : null;
        $supReason = $normEmail ? ($suppressions[$normEmail] ?? null) : null;
        $isUnsub = $supReason !== null || (int) ($pref['unsubscribed'] ?? 0) === 1;
        $hasConsent = $normEmail ? ((int) ($pref['marketing_consent'] ?? 0) === 1 && !$isUnsub) : false;

        $segment = strtolower(trim((string) ($pref['segment_tag'] ?? ($row['segment'] ?? ''))));
        if ($segment === '') {
            if ($totalSpent >= 1000 || $ordersCount >= 5) {
                $segment = 'vip';
            } elseif ($ordersCount >= 2) {
                $segment = 'repeat';
            } elseif ($ordersCount === 0) {
                $segment = 'new';
            } else {
                $segment = 'regular';
            }
        }

        $out[] = [
            'id' => (string) $row['id'],
            'name' => $name,
            'email' => $normEmail ?: $rawEmail,
            'valid_email' => $normEmail !== null,
            'phone' => (string) ($row['phone'] ?? ''),
            'orders_count' => $ordersCount,
            'total_spent' => round($totalSpent, 2),
            'segment' => $segment,
            'marketing_consent' => $hasConsent,
            'unsubscribed' => $isUnsub,
            'suppression_reason' => $supReason,
            'preferred_language' => (string) ($pref['preferred_language'] ?? 'ar'),
            'created_at' => (string) ($row['created_at'] ?? ''),
        ];
    }

    return $out;
}

/**
 * Fetch store products & coupons for Email Composer / Campaign insertion (strictly store_id isolated).
 */
function souq_email_fetch_store_catalog_refs(PDO $pdo, string $storeId): array
{
    $coupons = [];
    if (souq_email_table_exists($pdo, 'coupons')) {
        $cols = souq_email_table_columns($pdo, 'coupons');
        if (isset($cols['store_id'])) {
            $sel = ['id', 'code'];
            foreach (['type', 'discount_type', 'value', 'discount_value', 'status', 'is_active'] as $c) {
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
    if (souq_email_table_exists($pdo, 'products')) {
        $cols = souq_email_table_columns($pdo, 'products');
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
 * Core single-email dispatcher: enforces suppression, consent, duplicate-send prevention,
 * daily/monthly sending limits, real provider readiness, and honest status logging.
 *
 * @param array<string,mixed> $params
 * @return array<string,mixed>
 */
function souq_email_dispatch_single(PDO $pdo, string $storeId, array $params): array
{
    souq_email_seed_store_defaults($pdo, $storeId);
    $settings = souq_email_get_settings_raw($pdo, $storeId);
    $storeInfo = souq_email_get_store_info($pdo, $storeId);

    $now = date('Y-m-d H:i:s');
    $msgId = souq_email_new_id('emmsg');
    $normEmail = souq_email_normalize_address((string) ($params['recipient_email'] ?? ''));
    $emailType = (string) ($params['email_type'] ?? 'customer');
    $audienceRole = (string) ($params['audience_role'] ?? 'customer');
    $lang = in_array($params['language'] ?? 'ar', ['ar', 'en'], true) ? (string) $params['language'] : 'ar';
    $subject = trim((string) ($params['subject'] ?? ''));
    $rawBody = trim((string) ($params['body'] ?? ''));
    $isMarketing = in_array($emailType, ['campaign', 'marketing'], true) || !empty($params['is_marketing']);
    $scheduledAt = isset($params['scheduled_at']) && trim((string) $params['scheduled_at']) !== '' ? trim((string) $params['scheduled_at']) : null;
    $costPerEmail = round(((float) ($settings['cost_per_1k_sar'] ?? 3.75)) / 1000, 5);

    $dedupeScope = (string) ($params['dedupe_key'] ?? ($emailType . '|' . ($params['event_key'] ?? '') . '|' . ($params['campaign_id'] ?? '') . '|' . ($params['order_id'] ?? '') . '|' . $subject));
    $dedupeHash = $normEmail ? hash('sha256', $storeId . '|' . $normEmail . '|' . $dedupeScope) : null;

    $unsubscribeUrl = ($isMarketing && !empty($settings['auto_include_unsubscribe']) && $normEmail !== null)
        ? souq_email_build_unsubscribe_url($storeId, $normEmail, $settings)
        : '';

    $footerText = $lang === 'ar'
        ? ((string) ($settings['footer_ar'] ?? '') ?: ('هذه الرسالة مرسلة من ' . $storeInfo['name_ar'] . ' عبر سوق بوينت.'))
        : ((string) ($settings['footer_en'] ?? '') ?: ('This email was sent by ' . $storeInfo['name'] . ' via Souq Point.'));

    $htmlBody = souq_email_build_branded_html([
        'language' => $lang,
        'store_name' => $lang === 'ar' ? $storeInfo['name_ar'] : $storeInfo['name'],
        'logo_url' => (string) (($settings['brand_logo_url'] ?? '') ?: $storeInfo['logo']),
        'brand_color' => (string) ($settings['brand_color'] ?? '#14b8a6'),
        'subject' => $subject,
        'body' => $rawBody,
        'is_html' => !empty($params['is_html']),
        'cta_label' => (string) ($params['cta_label'] ?? ''),
        'cta_url' => (string) ($params['cta_url'] ?? ''),
        'order_box' => $params['order_box'] ?? null,
        'footer_text' => $footerText,
        'unsubscribe_url' => $unsubscribeUrl,
    ]);
    $plainText = trim(strip_tags(str_replace(['<br>', '<br/>', '<br />', '</p>'], "\n", $rawBody)))
        . ($unsubscribeUrl !== '' ? "\n\nUnsubscribe: " . $unsubscribeUrl : '');
    $preview = mb_substr(preg_replace('/\s+/', ' ', strip_tags($rawBody)) ?? '', 0, 260, 'UTF-8');

    $insertRecord = static function (
        string $status,
        string $provider,
        ?string $providerMsgId,
        ?int $httpStatus,
        ?string $errorMsg,
        float $costSar,
        ?string $sentAt
    ) use ($pdo, $msgId, $storeId, $emailType, $params, $audienceRole, $normEmail, $settings, $lang, $subject, $preview, $htmlBody, $dedupeHash, $scheduledAt, $now): array {
        $pdo->prepare(
            'INSERT INTO email_center_messages
            (id, store_id, email_type, event_key, audience_role, campaign_id, automation_id, order_id, order_number, customer_id, customer_name, recipient_email, from_email, language, subject, body_preview, body_html, dedupe_hash, status, provider, provider_message_id, provider_http_status, error_message, cost_sar, opened_count, clicked_count, scheduled_at, sent_at, delivered_at, opened_at, clicked_at, bounced_at, created_by, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, NULL, NULL, NULL, NULL, ?, ?)'
        )->execute([
            $msgId,
            $storeId,
            $emailType,
            $params['event_key'] ?? null,
            $audienceRole,
            $params['campaign_id'] ?? null,
            $params['automation_id'] ?? null,
            $params['order_id'] ?? null,
            $params['order_number'] ?? null,
            $params['customer_id'] ?? null,
            $params['customer_name'] ?? null,
            $normEmail ?? (string) ($params['recipient_email'] ?? ''),
            (string) ($settings['from_email'] ?? ''),
            $lang,
            $subject,
            $preview,
            $htmlBody,
            $dedupeHash,
            $status,
            $provider,
            $providerMsgId,
            $httpStatus,
            $errorMsg,
            $costSar,
            $scheduledAt,
            $sentAt,
            $params['created_by'] ?? 'system',
            $now,
        ]);

        return [
            'id' => $msgId,
            'store_id' => $storeId,
            'email_type' => $emailType,
            'recipient_email' => $normEmail ?? (string) ($params['recipient_email'] ?? ''),
            'customer_name' => $params['customer_name'] ?? null,
            'subject' => $subject,
            'status' => $status,
            'provider' => $provider,
            'provider_message_id' => $providerMsgId,
            'http_status' => $httpStatus,
            'error_message' => $errorMsg,
            'cost_sar' => $costSar,
            'scheduled_at' => $scheduledAt,
            'sent_at' => $sentAt,
            'created_at' => $now,
        ];
    };

    if ($subject === '' || $rawBody === '') {
        return $insertRecord('failed', (string) $settings['provider'], null, null, 'Email subject and body are required.', 0.0, null);
    }

    if ($normEmail === null) {
        return $insertRecord('failed', (string) $settings['provider'], null, null, 'Invalid recipient email address.', 0.0, null);
    }

    // 1. Suppression / Unsubscribe check (merchant alerts & test emails exempt; hard bounce/complaint always blocked for customers)
    if ($audienceRole === 'customer' && $emailType !== 'test') {
        $supReason = souq_email_is_suppressed($pdo, $storeId, $normEmail);
        if ($supReason !== null) {
            if ($emailType !== 'order' || in_array($supReason, ['hard_bounce', 'spam_complaint'], true)) {
                return $insertRecord('blocked', (string) $settings['provider'], null, null, 'Recipient is on suppression list (' . $supReason . ').', 0.0, null);
            }
        }
    }

    // 2. Marketing consent check
    if ($isMarketing && !empty($settings['require_marketing_consent']) && empty($params['bypass_consent_check'])) {
        if (!souq_email_has_marketing_consent($pdo, $storeId, $normEmail)) {
            return $insertRecord('blocked', (string) $settings['provider'], null, null, 'Customer has not granted email marketing consent.', 0.0, null);
        }
    }

    // 3. Duplicate-send prevention (configurable cooldown window; test emails exempt)
    $dedupeMins = max(0, (int) ($settings['dedupe_window_minutes'] ?? 30));
    if ($emailType !== 'test' && $dedupeMins > 0 && $dedupeHash !== null && empty($params['bypass_dedupe'])) {
        $cutoff = date('Y-m-d H:i:s', time() - ($dedupeMins * 60));
        $stDup = $pdo->prepare(
            "SELECT id FROM email_center_messages WHERE store_id = ? AND dedupe_hash = ? AND status IN ('sent','delivered','opened','clicked','scheduled') AND created_at >= ? LIMIT 1"
        );
        $stDup->execute([$storeId, $dedupeHash, $cutoff]);
        if ($stDup->fetchColumn()) {
            return $insertRecord('blocked', (string) $settings['provider'], null, null, 'Duplicate email prevented within ' . $dedupeMins . '-minute cooldown window.', 0.0, null);
        }
    }

    // 4. Future scheduling — store honestly as 'scheduled', never mark sent prematurely
    if ($scheduledAt !== null) {
        $schedTs = strtotime($scheduledAt);
        if ($schedTs !== false && $schedTs > time() + 30) {
            return $insertRecord('scheduled', (string) $settings['provider'], null, null, null, 0.0, null);
        }
    }

    // 5. Daily & Monthly Sending Limits check
    $usage = souq_email_get_usage_counts($pdo, $storeId);
    $dailyLimit = max(1, (int) ($settings['daily_limit'] ?? 2000));
    $monthlyLimit = max(1, (int) ($settings['monthly_limit'] ?? 50000));
    if ($emailType !== 'test') {
        if ($usage['sent_today'] >= $dailyLimit) {
            return $insertRecord('blocked', (string) $settings['provider'], null, null, 'Daily email sending limit reached (' . $dailyLimit . ').', 0.0, null);
        }
        if ($usage['sent_this_month'] >= $monthlyLimit) {
            return $insertRecord('blocked', (string) $settings['provider'], null, null, 'Monthly email sending limit reached (' . $monthlyLimit . ').', 0.0, null);
        }
    }

    // 6. Real Provider Readiness Check
    $readiness = souq_email_check_provider_readiness($settings);
    if (!$readiness['ready']) {
        return $insertRecord('not_configured', $readiness['provider'], null, null, $readiness['reason'], 0.0, null);
    }

    // 7. Real Email Provider API / SMTP Call
    $providerRes = souq_email_provider_send($settings, [
        'from_email' => (string) $settings['from_email'],
        'from_name' => (string) (($settings['from_name'] ?? '') ?: $storeInfo['name']),
        'reply_to' => (string) ($settings['reply_to_email'] ?? ''),
        'to_email' => $normEmail,
        'to_name' => (string) ($params['customer_name'] ?? ''),
        'subject' => $subject,
        'html' => $htmlBody,
        'text' => $plainText,
        'correlation_id' => $msgId,
        'store_id' => $storeId,
        'unsubscribe_url' => $unsubscribeUrl,
    ]);

    if ($providerRes['status'] === 'sent') {
        return $insertRecord(
            'sent',
            $providerRes['provider'],
            $providerRes['message_id'],
            $providerRes['http_status'],
            null,
            $costPerEmail,
            $now
        );
    }

    return $insertRecord(
        $providerRes['status'],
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
 * Safely dispatches Customer + Merchant Email according to store's Order Email Rules.
 * Never throws or blocks order mutations.
 *
 * @param array<string,mixed> $order
 * @return array<int,array<string,mixed>>
 */
function souq_email_center_dispatch_order_event(PDO $pdo, string $storeId, array $order, string $eventKey): array
{
    $results = [];
    if ($storeId === '' || $order === []) {
        return $results;
    }
    try {
        souq_email_seed_store_defaults($pdo, $storeId);
        $settings = souq_email_get_settings_raw($pdo, $storeId);
        if (empty($settings['enabled'])) {
            return $results;
        }

        $mappedEvent = match ($eventKey) {
            'order_placed', 'order_created' => 'new_order',
            'order_paid', 'payment_received' => 'payment_confirmation',
            'invoice_created', 'invoice_sent' => 'invoice_email',
            'order_preparing' => 'order_processing',
            'shipping_updated', 'out_for_delivery' => 'order_shipped',
            'order_completed' => 'order_delivered',
            'order_canceled' => 'order_cancelled',
            'order_refunded', 'order_returned' => 'return_refund',
            default => $eventKey,
        };

        $st = $pdo->prepare('SELECT * FROM email_center_order_rules WHERE store_id = ? AND event_key = ? LIMIT 1');
        $st->execute([$storeId, $mappedEvent]);
        $rule = $st->fetch(PDO::FETCH_ASSOC);
        if (!is_array($rule) || (int) ($rule['enabled'] ?? 0) !== 1) {
            return $results;
        }

        $storeInfo = souq_email_get_store_info($pdo, $storeId);
        $langMode = (string) ($rule['language_mode'] ?? 'auto');
        $lang = $langMode === 'auto' ? (string) ($settings['default_language'] ?? 'ar') : $langMode;
        if (!in_array($lang, ['ar', 'en'], true)) {
            $lang = 'ar';
        }

        $orderId = (string) ($order['id'] ?? '');
        $orderNumber = ltrim((string) (($order['order_number'] ?? '') ?: $orderId), '#');
        $customerName = (string) (($order['customer_name'] ?? '') ?: ($lang === 'ar' ? 'عميلنا العزيز' : 'Valued Customer'));
        $orderTotal = number_format((float) ($order['total'] ?? $order['total_amount'] ?? 0), 2);
        $orderDate = date('M d, Y', strtotime((string) ($order['created_at'] ?? 'now')) ?: time());
        $courierName = (string) (($order['shipping_carrier'] ?? '') ?: ($order['courier_name'] ?? '') ?: ($lang === 'ar' ? 'شركة الشحن' : 'Courier'));
        $trackingNumber = (string) ($order['tracking_number'] ?? '');
        $trackingUrl = (string) ($order['tracking_url'] ?? '');
        $storeLink = $storeInfo['domain'] !== ''
            ? (str_starts_with($storeInfo['domain'], 'http') ? $storeInfo['domain'] : 'https://' . $storeInfo['domain'])
            : 'https://www.souq-point.com/?store=' . rawurlencode($storeInfo['slug']);

        $vars = [
            'customer_name' => $customerName,
            'store_name' => $lang === 'ar' ? $storeInfo['name_ar'] : $storeInfo['name'],
            'order_number' => $orderNumber,
            'order_total' => $orderTotal,
            'order_date' => $orderDate,
            'courier_name' => $courierName,
            'tracking_number' => $trackingNumber,
            'tracking_url' => $trackingUrl ?: $storeLink,
            'store_link' => $storeLink,
        ];

        $orderBox = [
            'order_number' => $orderNumber,
            'order_date' => $orderDate,
            'order_total' => $orderTotal,
        ];

        // 1. Customer Email
        $custEmail = trim((string) ($order['customer_email'] ?? ''));
        if ((int) ($rule['notify_customer'] ?? 0) === 1 && souq_email_is_valid_address($custEmail)) {
            $subj = souq_email_render_variables($lang === 'ar' ? (string) $rule['customer_subject_ar'] : (string) $rule['customer_subject_en'], $vars);
            $body = souq_email_render_variables($lang === 'ar' ? (string) $rule['customer_body_ar'] : (string) $rule['customer_body_en'], $vars);
            $ctaLabel = $lang === 'ar' ? (string) ($rule['cta_label_ar'] ?? 'عرض الطلب') : (string) ($rule['cta_label_en'] ?? 'View Order');
            $ctaUrl = ($mappedEvent === 'order_shipped' && $trackingUrl !== '') ? $trackingUrl : $storeLink;

            $results[] = souq_email_dispatch_single($pdo, $storeId, [
                'recipient_email' => $custEmail,
                'customer_id' => $order['customer_id'] ?? null,
                'customer_name' => $customerName,
                'order_id' => $orderId ?: null,
                'order_number' => $orderNumber ?: null,
                'email_type' => 'order',
                'event_key' => $mappedEvent,
                'audience_role' => 'customer',
                'language' => $lang,
                'subject' => $subj,
                'body' => $body,
                'cta_label' => $ctaLabel,
                'cta_url' => $ctaUrl,
                'order_box' => $orderBox,
                'created_by' => 'order_lifecycle',
            ]);
        }

        // 2. Merchant Email
        $merchantEmail = trim((string) (($settings['merchant_alert_email'] ?? '') ?: $storeInfo['email']));
        if ((int) ($rule['notify_merchant'] ?? 0) === 1 && souq_email_is_valid_address($merchantEmail)) {
            $subj = souq_email_render_variables($lang === 'ar' ? (string) $rule['merchant_subject_ar'] : (string) $rule['merchant_subject_en'], $vars);
            $body = souq_email_render_variables($lang === 'ar' ? (string) $rule['merchant_body_ar'] : (string) $rule['merchant_body_en'], $vars);

            $results[] = souq_email_dispatch_single($pdo, $storeId, [
                'recipient_email' => $merchantEmail,
                'customer_name' => $storeInfo['name'],
                'order_id' => $orderId ?: null,
                'order_number' => $orderNumber ?: null,
                'email_type' => 'order',
                'event_key' => $mappedEvent,
                'audience_role' => 'merchant',
                'language' => $lang,
                'subject' => $subj,
                'body' => $body,
                'order_box' => $orderBox,
                'created_by' => 'order_lifecycle',
            ]);
        }
    } catch (Throwable) {
        // Never block order flow
    }
    return $results;
}

function souq_email_recalculate_campaign_counters(PDO $pdo, string $storeId, string $campaignId): void
{
    $st = $pdo->prepare(
        "SELECT
            SUM(CASE WHEN status IN ('sent','delivered','opened','clicked','bounced') THEN 1 ELSE 0 END) AS s_cnt,
            SUM(CASE WHEN status IN ('delivered','opened','clicked') OR delivered_at IS NOT NULL THEN 1 ELSE 0 END) AS d_cnt,
            SUM(CASE WHEN opened_count > 0 OR opened_at IS NOT NULL THEN 1 ELSE 0 END) AS o_cnt,
            SUM(CASE WHEN clicked_count > 0 OR clicked_at IS NOT NULL THEN 1 ELSE 0 END) AS c_cnt,
            SUM(CASE WHEN status = 'bounced' OR bounced_at IS NOT NULL THEN 1 ELSE 0 END) AS b_cnt,
            SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) AS f_cnt,
            COALESCE(SUM(cost_sar), 0) AS cost_sum
         FROM email_center_messages
         WHERE store_id = ? AND campaign_id = ?"
    );
    $st->execute([$storeId, $campaignId]);
    $agg = $st->fetch(PDO::FETCH_ASSOC) ?: [];
    $pdo->prepare(
        'UPDATE email_center_campaigns
         SET total_sent = ?, total_delivered = ?, total_opened = ?, total_clicked = ?, total_bounced = ?, total_failed = ?, estimated_cost_sar = ?, updated_at = ?
         WHERE id = ? AND store_id = ?'
    )->execute([
        (int) ($agg['s_cnt'] ?? 0),
        (int) ($agg['d_cnt'] ?? 0),
        (int) ($agg['o_cnt'] ?? 0),
        (int) ($agg['c_cnt'] ?? 0),
        (int) ($agg['b_cnt'] ?? 0),
        (int) ($agg['f_cnt'] ?? 0),
        round((float) ($agg['cost_sum'] ?? 0), 4),
        date('Y-m-d H:i:s'),
        $campaignId,
        $storeId,
    ]);
}

/**
 * Main HTTP Router for /email-center/*
 */
function souq_email_center_dispatch(PDO $pdo, string $uri, string $method, string $storeId, array $input): bool
{
    $uri = '/' . ltrim(explode('?', $uri, 2)[0], '/');
    if (str_starts_with($uri, '/api/')) {
        $uri = substr($uri, 4);
    }
    $uri = rtrim($uri, '/') ?: '/';
    if (!str_starts_with($uri, '/email-center')) {
        return false;
    }

    // =========================================================================
    // PUBLIC 1: One-Click Unsubscribe Endpoint (GET/POST /email-center/unsubscribe)
    // =========================================================================
    if ($uri === '/email-center/unsubscribe' && in_array($method, ['GET', 'POST'], true)) {
        $unsubStore = trim((string) ($_GET['store_id'] ?? $input['store_id'] ?? ''));
        $unsubEmail = souq_email_normalize_address((string) ($_GET['email'] ?? $input['email'] ?? ''));
        $token = trim((string) ($_GET['token'] ?? $input['token'] ?? ''));
        if ($unsubStore === '' || $unsubEmail === null || $token === '') {
            return souq_email_json(422, ['ok' => false, 'message' => 'Invalid unsubscribe parameters.']);
        }
        souq_email_ensure_tables($pdo);
        $settings = souq_email_get_settings_raw($pdo, $unsubStore);
        $expected = souq_email_unsubscribe_token($unsubStore, $unsubEmail, (string) ($settings['webhook_secret'] ?? ''));
        if (!hash_equals($expected, $token)) {
            return souq_email_json(403, ['ok' => false, 'message' => 'Invalid or expired unsubscribe token.']);
        }
        souq_email_add_suppression($pdo, $unsubStore, $unsubEmail, 'unsubscribed', 'one_click_link', 'Customer clicked unsubscribe link');
        souq_email_log_activity($pdo, $unsubStore, 'customer', 'unsubscribed', 'suppression', $unsubEmail, 'One-click unsubscribe completed.');
        return souq_email_json(200, [
            'ok' => true,
            'email' => $unsubEmail,
            'message' => 'You have been unsubscribed from marketing emails.',
            'message_ar' => 'تم إلغاء اشتراكك في الرسائل التسويقية بنجاح.',
        ]);
    }

    // =========================================================================
    // PUBLIC 2: Provider Webhook Receiver (POST /email-center/webhooks/{provider})
    // =========================================================================
    if (preg_match('#^/email-center/webhooks/([a-z0-9_-]+)$#i', $uri, $mWh) && $method === 'POST') {
        $provider = strtolower($mWh[1]);
        $whStoreId = trim((string) ($_GET['store_id'] ?? $input['store_id'] ?? ''));
        $whSecret = trim((string) (
            $_GET['secret']
            ?? $_SERVER['HTTP_X_WEBHOOK_SECRET']
            ?? $_SERVER['HTTP_X_SOUQ_WEBHOOK_SECRET']
            ?? $input['secret']
            ?? ''
        ));

        souq_email_ensure_tables($pdo);
        $events = souq_email_parse_webhook_events($provider, $input);
        if (empty($events)) {
            return souq_email_json(422, ['ok' => false, 'message' => 'Unrecognized email webhook payload.']);
        }

        $processed = 0;
        $now = date('Y-m-d H:i:s');

        foreach ($events as $ev) {
            $msgRow = null;
            if ($ev['provider_message_id'] !== null) {
                $sql = 'SELECT * FROM email_center_messages WHERE provider_message_id = ?' . ($whStoreId !== '' ? ' AND store_id = ?' : '') . ' LIMIT 1';
                $st = $pdo->prepare($sql);
                $st->execute($whStoreId !== '' ? [$ev['provider_message_id'], $whStoreId] : [$ev['provider_message_id']]);
                $msgRow = $st->fetch(PDO::FETCH_ASSOC) ?: null;
            }
            if ($msgRow === null && $ev['correlation_id'] !== null) {
                $sql = 'SELECT * FROM email_center_messages WHERE id = ?' . ($whStoreId !== '' ? ' AND store_id = ?' : '') . ' LIMIT 1';
                $st = $pdo->prepare($sql);
                $st->execute($whStoreId !== '' ? [$ev['correlation_id'], $whStoreId] : [$ev['correlation_id']]);
                $msgRow = $st->fetch(PDO::FETCH_ASSOC) ?: null;
            }
            if (!is_array($msgRow)) {
                continue;
            }

            $targetStore = (string) $msgRow['store_id'];
            $settings = souq_email_get_settings_raw($pdo, $targetStore);
            $expectedSecret = trim((string) ($settings['webhook_secret'] ?? ''));
            if ($expectedSecret === '' || !hash_equals($expectedSecret, $whSecret)) {
                return souq_email_json(403, ['ok' => false, 'message' => 'Invalid webhook secret.']);
            }

            $evType = $ev['event'];
            if ($evType === 'delivered') {
                $pdo->prepare("UPDATE email_center_messages SET status = CASE WHEN status IN ('opened','clicked') THEN status ELSE 'delivered' END, delivered_at = COALESCE(delivered_at, ?) WHERE id = ? AND store_id = ?")
                    ->execute([$now, $msgRow['id'], $targetStore]);
            } elseif ($evType === 'opened') {
                $pdo->prepare("UPDATE email_center_messages SET status = CASE WHEN status = 'clicked' THEN 'clicked' ELSE 'opened' END, delivered_at = COALESCE(delivered_at, ?), opened_at = COALESCE(opened_at, ?), opened_count = opened_count + 1 WHERE id = ? AND store_id = ?")
                    ->execute([$now, $now, $msgRow['id'], $targetStore]);
            } elseif ($evType === 'clicked') {
                $pdo->prepare("UPDATE email_center_messages SET status = 'clicked', delivered_at = COALESCE(delivered_at, ?), opened_at = COALESCE(opened_at, ?), clicked_at = COALESCE(clicked_at, ?), clicked_count = clicked_count + 1 WHERE id = ? AND store_id = ?")
                    ->execute([$now, $now, $now, $msgRow['id'], $targetStore]);
            } elseif ($evType === 'bounced') {
                $pdo->prepare("UPDATE email_center_messages SET status = 'bounced', bounced_at = COALESCE(bounced_at, ?), error_message = COALESCE(?, error_message) WHERE id = ? AND store_id = ?")
                    ->execute([$now, $ev['reason'] ?? 'Email bounced', $msgRow['id'], $targetStore]);
                if (!empty($settings['auto_suppress_bounces']) && ($ev['bounce_type'] ?? 'hard') === 'hard') {
                    souq_email_add_suppression($pdo, $targetStore, (string) $msgRow['recipient_email'], 'hard_bounce', 'webhook_' . $provider, $ev['reason'] ?? 'Hard bounce reported by provider');
                }
            } elseif ($evType === 'complained') {
                $pdo->prepare("UPDATE email_center_messages SET status = 'bounced', error_message = COALESCE(?, error_message) WHERE id = ? AND store_id = ?")
                    ->execute([$ev['reason'] ?? 'Spam complaint reported', $msgRow['id'], $targetStore]);
                if (!empty($settings['auto_suppress_bounces'])) {
                    souq_email_add_suppression($pdo, $targetStore, (string) $msgRow['recipient_email'], 'spam_complaint', 'webhook_' . $provider, $ev['reason'] ?? 'Spam complaint');
                }
            } elseif ($evType === 'unsubscribed') {
                souq_email_add_suppression($pdo, $targetStore, (string) $msgRow['recipient_email'], 'unsubscribed', 'webhook_' . $provider, 'Unsubscribed via provider');
                if (!empty($msgRow['campaign_id'])) {
                    $pdo->prepare('UPDATE email_center_campaigns SET total_unsubscribed = total_unsubscribed + 1 WHERE id = ? AND store_id = ?')
                        ->execute([$msgRow['campaign_id'], $targetStore]);
                }
            }

            if (!empty($msgRow['campaign_id'])) {
                souq_email_recalculate_campaign_counters($pdo, $targetStore, (string) $msgRow['campaign_id']);
            }
            if (!empty($msgRow['automation_id'])) {
                $aid = (string) $msgRow['automation_id'];
                if ($evType === 'delivered') {
                    $pdo->prepare('UPDATE email_center_automations SET total_delivered = total_delivered + 1 WHERE id = ? AND store_id = ?')->execute([$aid, $targetStore]);
                } elseif ($evType === 'opened') {
                    $pdo->prepare('UPDATE email_center_automations SET total_opened = total_opened + 1 WHERE id = ? AND store_id = ?')->execute([$aid, $targetStore]);
                }
            }
            $processed++;
        }

        return souq_email_json(200, ['ok' => true, 'processed' => $processed]);
    }

    // =========================================================================
    // AUTHENTICATED STORE-SCOPED ROUTES
    // =========================================================================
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
        return souq_email_json(422, ['ok' => false, 'message' => 'store_id is required.', 'message_ar' => 'يلزم تحديد المتجر.']);
    }

    if (function_exists('souq_require_bound_store_session')) {
        if (!(function_exists('souq_gate_require') ? 'souq_gate_require' : 'souq_require_bound_store_session')($pdo, $storeId)) {
            return true;
        }
    } elseif (empty($GLOBALS['souq_store_session'])) {
        return souq_email_json(401, ['ok' => false, 'message' => 'Authentication required.', 'message_ar' => 'يلزم تسجيل الدخول.']);
    }

    $actor = is_array($GLOBALS['souq_store_session'] ?? null) ? $GLOBALS['souq_store_session'] : [];
    $sessionStoreId = trim((string) ($actor['store_id'] ?? ''));
    $actorRole = souq_email_normalize_role((string) ($actor['role'] ?? ''));
    if ($actorRole !== 'super_admin' && $sessionStoreId !== '' && $sessionStoreId !== $storeId) {
        return souq_email_json(403, ['ok' => false, 'message' => 'Cross-store access is forbidden.', 'message_ar' => 'غير مصرح بالوصول لبيانات متجر آخر.']);
    }

    $isWrite = in_array($method, ['POST', 'PUT', 'PATCH', 'DELETE'], true);
    if ($isWrite && !souq_email_can_operate($actorRole)) {
        return souq_email_json(403, ['ok' => false, 'message' => 'Insufficient permissions for Email Center operations.', 'message_ar' => 'ليس لديك صلاحية تنفيذ هذه العملية في مركز البريد الإلكتروني.']);
    }

    $actorName = trim((string) ($actor['name'] ?? $actor['email'] ?? 'Store User'));
    souq_email_seed_store_defaults($pdo, $storeId);
    $settingsRaw = souq_email_get_settings_raw($pdo, $storeId);
    $now = date('Y-m-d H:i:s');

    // =========================================================================
    // 1. OVERVIEW: GET /email-center/overview?days=30
    // =========================================================================
    if ($uri === '/email-center/overview' && $method === 'GET') {
        $days = (int) ($_GET['days'] ?? 30);
        if (!in_array($days, [7, 14, 30, 90], true)) {
            $days = 30;
        }
        $since = date('Y-m-d 00:00:00', strtotime('-' . ($days - 1) . ' days'));
        $prevSince = date('Y-m-d 00:00:00', strtotime('-' . ($days * 2 - 1) . ' days'));

        $stStats = $pdo->prepare(
            "SELECT
                SUM(CASE WHEN status IN ('sent','delivered','opened','clicked','bounced') THEN 1 ELSE 0 END) AS sent_count,
                SUM(CASE WHEN status IN ('delivered','opened','clicked') OR delivered_at IS NOT NULL THEN 1 ELSE 0 END) AS delivered_count,
                SUM(CASE WHEN opened_count > 0 OR opened_at IS NOT NULL THEN 1 ELSE 0 END) AS opened_count,
                SUM(CASE WHEN clicked_count > 0 OR clicked_at IS NOT NULL THEN 1 ELSE 0 END) AS clicked_count,
                SUM(CASE WHEN status = 'bounced' OR bounced_at IS NOT NULL THEN 1 ELSE 0 END) AS bounced_count,
                SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) AS failed_count,
                SUM(CASE WHEN status = 'scheduled' THEN 1 ELSE 0 END) AS scheduled_count,
                SUM(CASE WHEN status IN ('blocked','not_configured') THEN 1 ELSE 0 END) AS blocked_count,
                COALESCE(SUM(cost_sar), 0) AS total_cost_sar
             FROM email_center_messages
             WHERE store_id = ? AND created_at >= ?"
        );
        $stStats->execute([$storeId, $since]);
        $agg = $stStats->fetch(PDO::FETCH_ASSOC) ?: [];

        $stPrev = $pdo->prepare(
            "SELECT SUM(CASE WHEN status IN ('sent','delivered','opened','clicked','bounced') THEN 1 ELSE 0 END) AS prev_sent
             FROM email_center_messages
             WHERE store_id = ? AND created_at >= ? AND created_at < ?"
        );
        $stPrev->execute([$storeId, $prevSince, $since]);
        $prevSent = (int) ($stPrev->fetchColumn() ?: 0);

        $sent = (int) ($agg['sent_count'] ?? 0);
        $delivered = (int) ($agg['delivered_count'] ?? 0);
        $opened = (int) ($agg['opened_count'] ?? 0);
        $clicked = (int) ($agg['clicked_count'] ?? 0);
        $bounced = (int) ($agg['bounced_count'] ?? 0);
        $failed = (int) ($agg['failed_count'] ?? 0);
        $unopened = max(0, $delivered - $opened);

        $deliveryRate = $sent > 0 ? round(($delivered / $sent) * 100, 1) : 0.0;
        $openRate = $delivered > 0 ? round(($opened / $delivered) * 100, 1) : ($sent > 0 ? round(($opened / $sent) * 100, 1) : 0.0);
        $clickRate = $delivered > 0 ? round(($clicked / $delivered) * 100, 1) : ($sent > 0 ? round(($clicked / $sent) * 100, 1) : 0.0);
        $bounceRate = $sent > 0 ? round(($bounced / $sent) * 100, 1) : 0.0;
        $failureRate = ($sent + $failed) > 0 ? round(($failed / ($sent + $failed)) * 100, 1) : 0.0;
        $sentDeltaPct = $prevSent > 0 ? round((($sent - $prevSent) / $prevSent) * 100, 1) : ($sent > 0 ? 100.0 : 0.0);

        // Daily performance series (real rows only)
        $dailyMap = [];
        for ($i = $days - 1; $i >= 0; $i--) {
            $d = date('Y-m-d', strtotime("-{$i} days"));
            $dailyMap[$d] = ['date' => $d, 'sent' => 0, 'delivered' => 0, 'opened' => 0, 'clicked' => 0, 'bounced' => 0, 'failed' => 0];
        }
        $stDaily = $pdo->prepare(
            'SELECT SUBSTR(created_at, 1, 10) AS day, status, delivered_at, opened_at, clicked_at, bounced_at
             FROM email_center_messages
             WHERE store_id = ? AND created_at >= ?'
        );
        $stDaily->execute([$storeId, $since]);
        foreach ($stDaily->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $d = (string) ($r['day'] ?? '');
            if (!isset($dailyMap[$d])) {
                continue;
            }
            $stVal = (string) ($r['status'] ?? '');
            if (in_array($stVal, ['sent', 'delivered', 'opened', 'clicked', 'bounced'], true)) {
                $dailyMap[$d]['sent']++;
            }
            if (in_array($stVal, ['delivered', 'opened', 'clicked'], true) || !empty($r['delivered_at'])) {
                $dailyMap[$d]['delivered']++;
            }
            if (!empty($r['opened_at']) || in_array($stVal, ['opened', 'clicked'], true)) {
                $dailyMap[$d]['opened']++;
            }
            if (!empty($r['clicked_at']) || $stVal === 'clicked') {
                $dailyMap[$d]['clicked']++;
            }
            if ($stVal === 'bounced' || !empty($r['bounced_at'])) {
                $dailyMap[$d]['bounced']++;
            }
            if ($stVal === 'failed') {
                $dailyMap[$d]['failed']++;
            }
        }

        // Recent campaigns
        $stCamps = $pdo->prepare(
            'SELECT id, name, campaign_type, status, total_recipients, total_sent, total_delivered, total_opened, total_clicked, total_bounced, sent_at, scheduled_at, created_at
             FROM email_center_campaigns
             WHERE store_id = ?
             ORDER BY created_at DESC LIMIT 6'
        );
        $stCamps->execute([$storeId]);
        $recentCampaigns = $stCamps->fetchAll(PDO::FETCH_ASSOC);

        // Recent email messages
        $stRecent = $pdo->prepare(
            'SELECT id, email_type, event_key, recipient_email, customer_name, subject, status, provider, error_message, opened_count, clicked_count, created_at
             FROM email_center_messages
             WHERE store_id = ?
             ORDER BY created_at DESC LIMIT 8'
        );
        $stRecent->execute([$storeId]);
        $recentMessages = $stRecent->fetchAll(PDO::FETCH_ASSOC);

        // Integration counts
        $activeOrderRules = (int) $pdo->query("SELECT COUNT(*) FROM email_center_order_rules WHERE store_id = " . $pdo->quote($storeId) . " AND enabled = 1")->fetchColumn();
        $activeAutomations = (int) $pdo->query("SELECT COUNT(*) FROM email_center_automations WHERE store_id = " . $pdo->quote($storeId) . " AND enabled = 1")->fetchColumn();
        $templatesCount = (int) $pdo->query("SELECT COUNT(*) FROM email_center_templates WHERE store_id = " . $pdo->quote($storeId))->fetchColumn();
        $campaignsCount = (int) $pdo->query("SELECT COUNT(*) FROM email_center_campaigns WHERE store_id = " . $pdo->quote($storeId))->fetchColumn();

        $publicSettings = souq_email_public_settings($pdo, $settingsRaw);

        return souq_email_json(200, [
            'ok' => true,
            'data' => [
                'days' => $days,
                'kpis' => [
                    'emails_sent' => $sent,
                    'sent_delta_pct' => $sentDeltaPct,
                    'delivered' => $delivered,
                    'delivery_rate' => $deliveryRate,
                    'opened' => $opened,
                    'open_rate' => $openRate,
                    'clicked' => $clicked,
                    'click_rate' => $clickRate,
                    'bounced' => $bounced,
                    'bounce_rate' => $bounceRate,
                    'failed' => $failed,
                    'failure_rate' => $failureRate,
                    'scheduled' => (int) ($agg['scheduled_count'] ?? 0),
                    'blocked' => (int) ($agg['blocked_count'] ?? 0),
                    'unopened' => $unopened,
                    'total_cost_sar' => round((float) ($agg['total_cost_sar'] ?? 0), 2),
                ],
                'engagement' => [
                    'total' => $sent,
                    'opened' => $opened,
                    'opened_pct' => $sent > 0 ? round(($opened / $sent) * 100, 1) : 0.0,
                    'clicked' => $clicked,
                    'clicked_pct' => $sent > 0 ? round(($clicked / $sent) * 100, 1) : 0.0,
                    'bounced' => $bounced,
                    'bounced_pct' => $sent > 0 ? round(($bounced / $sent) * 100, 1) : 0.0,
                    'unopened' => $unopened,
                    'unopened_pct' => $sent > 0 ? round(($unopened / $sent) * 100, 1) : 0.0,
                ],
                'performance_series' => array_values($dailyMap),
                'recent_campaigns' => $recentCampaigns,
                'recent_messages' => $recentMessages,
                'integrations' => [
                    'provider_ready' => $publicSettings['provider_ready'],
                    'provider' => $publicSettings['provider'],
                    'active_order_rules' => $activeOrderRules,
                    'active_automations' => $activeAutomations,
                    'templates_count' => $templatesCount,
                    'campaigns_count' => $campaignsCount,
                ],
                'settings' => $publicSettings,
            ],
        ]);
    }

    // =========================================================================
    // 2. ORDER EMAILS: GET / PUT /email-center/order-rules
    // =========================================================================
    if ($uri === '/email-center/order-rules' && $method === 'GET') {
        $st = $pdo->prepare('SELECT * FROM email_center_order_rules WHERE store_id = ? ORDER BY id ASC');
        $st->execute([$storeId]);
        $rows = $st->fetchAll(PDO::FETCH_ASSOC);
        foreach ($rows as &$r) {
            $r['enabled'] = (int) $r['enabled'] === 1;
            $r['notify_customer'] = (int) $r['notify_customer'] === 1;
            $r['notify_merchant'] = (int) $r['notify_merchant'] === 1;
        }
        unset($r);

        $stOrdStats = $pdo->prepare(
            "SELECT
                SUM(CASE WHEN status IN ('sent','delivered','opened','clicked','bounced') THEN 1 ELSE 0 END) AS sent_cnt,
                SUM(CASE WHEN status IN ('delivered','opened','clicked') OR delivered_at IS NOT NULL THEN 1 ELSE 0 END) AS del_cnt,
                SUM(CASE WHEN status IN ('failed','bounced') THEN 1 ELSE 0 END) AS fail_cnt
             FROM email_center_messages
             WHERE store_id = ? AND email_type = 'order'"
        );
        $stOrdStats->execute([$storeId]);
        $os = $stOrdStats->fetch(PDO::FETCH_ASSOC) ?: [];
        $oSent = (int) ($os['sent_cnt'] ?? 0);
        $oDel = (int) ($os['del_cnt'] ?? 0);
        $oFail = (int) ($os['fail_cnt'] ?? 0);

        return souq_email_json(200, [
            'ok' => true,
            'data' => [
                'rules' => $rows,
                'stats' => [
                    'sent' => $oSent,
                    'delivered' => $oDel,
                    'delivery_rate' => $oSent > 0 ? round(($oDel / $oSent) * 100, 1) : 0.0,
                    'failed' => $oFail,
                    'failure_rate' => ($oSent + $oFail) > 0 ? round(($oFail / ($oSent + $oFail)) * 100, 1) : 0.0,
                ],
            ],
        ]);
    }

    if ($uri === '/email-center/order-rules' && in_array($method, ['PUT', 'POST'], true)) {
        if (!souq_email_can_manage_settings($actorRole)) {
            return souq_email_json(403, ['ok' => false, 'message' => 'Only store admins/managers can update order email rules.', 'message_ar' => 'تعديل قواعد رسائل الطلبات متاح فقط لمدير المتجر.']);
        }
        $rules = is_array($input['rules'] ?? null) ? $input['rules'] : (isset($input['event_key']) ? [$input] : []);
        if (empty($rules)) {
            return souq_email_json(422, ['ok' => false, 'message' => 'No order rules provided.', 'message_ar' => 'لم يتم إرسال قواعد إشعارات.']);
        }
        foreach ($rules as $rule) {
            if (!is_array($rule) || empty($rule['event_key'])) {
                continue;
            }
            $ek = trim((string) $rule['event_key']);
            $pdo->prepare(
                'UPDATE email_center_order_rules
                 SET enabled=?, notify_customer=?, notify_merchant=?, language_mode=?,
                     customer_subject_ar=?, customer_subject_en=?, customer_body_ar=?, customer_body_en=?,
                     merchant_subject_ar=?, merchant_subject_en=?, merchant_body_ar=?, merchant_body_en=?,
                     cta_label_ar=?, cta_label_en=?, updated_at=?
                 WHERE store_id=? AND event_key=?'
            )->execute([
                !empty($rule['enabled']) ? 1 : 0,
                !empty($rule['notify_customer']) ? 1 : 0,
                !empty($rule['notify_merchant']) ? 1 : 0,
                in_array($rule['language_mode'] ?? 'auto', ['auto', 'ar', 'en'], true) ? $rule['language_mode'] : 'auto',
                trim((string) ($rule['customer_subject_ar'] ?? '')),
                trim((string) ($rule['customer_subject_en'] ?? '')),
                trim((string) ($rule['customer_body_ar'] ?? '')),
                trim((string) ($rule['customer_body_en'] ?? '')),
                trim((string) ($rule['merchant_subject_ar'] ?? '')),
                trim((string) ($rule['merchant_subject_en'] ?? '')),
                trim((string) ($rule['merchant_body_ar'] ?? '')),
                trim((string) ($rule['merchant_body_en'] ?? '')),
                trim((string) ($rule['cta_label_ar'] ?? 'عرض الطلب')),
                trim((string) ($rule['cta_label_en'] ?? 'View Order')),
                $now,
                $storeId,
                $ek,
            ]);
        }
        souq_email_log_activity($pdo, $storeId, $actorName, 'update_order_rules', 'order_rule', null, 'Updated order email rules.');
        return souq_email_json(200, ['ok' => true, 'message' => 'Order email rules saved.', 'message_ar' => 'تم حفظ قواعد رسائل الطلبات.']);
    }

    // =========================================================================
    // 3. RECIPIENTS & CATALOG REFS: GET /email-center/recipients/summary
    // =========================================================================
    if ($uri === '/email-center/recipients/summary' && $method === 'GET') {
        $customers = souq_email_fetch_store_customers($pdo, $storeId, 1000);
        $catalog = souq_email_fetch_store_catalog_refs($pdo, $storeId);

        $validCount = 0;
        $vip = 0;
        $repeat = 0;
        $newCust = 0;
        $consented = 0;
        $unsubscribed = 0;
        foreach ($customers as $c) {
            if ($c['valid_email']) {
                $validCount++;
                if ($c['segment'] === 'vip') {
                    $vip++;
                }
                if ($c['segment'] === 'repeat' || $c['orders_count'] >= 2) {
                    $repeat++;
                }
                if ($c['segment'] === 'new' || $c['orders_count'] === 0) {
                    $newCust++;
                }
                if ($c['marketing_consent']) {
                    $consented++;
                }
                if ($c['unsubscribed']) {
                    $unsubscribed++;
                }
            }
        }

        // Customer email stats
        $stCustStats = $pdo->prepare(
            "SELECT
                SUM(CASE WHEN status IN ('sent','delivered','opened','clicked','bounced') THEN 1 ELSE 0 END) AS sent_cnt,
                COUNT(DISTINCT CASE WHEN status IN ('sent','delivered','opened','clicked') THEN recipient_email END) AS reached_cnt
             FROM email_center_messages
             WHERE store_id = ? AND email_type IN ('customer','marketing')"
        );
        $stCustStats->execute([$storeId]);
        $cs = $stCustStats->fetch(PDO::FETCH_ASSOC) ?: [];

        return souq_email_json(200, [
            'ok' => true,
            'data' => [
                'counts' => [
                    'total_customers' => count($customers),
                    'valid_email_customers' => $validCount,
                    'vip_customers' => $vip,
                    'repeat_buyers' => $repeat,
                    'new_customers' => $newCust,
                    'marketing_consented' => $consented,
                    'unsubscribed' => $unsubscribed,
                    'customer_emails_sent' => (int) ($cs['sent_cnt'] ?? 0),
                    'recipients_reached' => (int) ($cs['reached_cnt'] ?? 0),
                ],
                'customers' => $customers,
                'coupons' => $catalog['coupons'],
                'products' => $catalog['products'],
            ],
        ]);
    }

    // =========================================================================
    // 4. CUSTOMER EMAILS: GET /email-center/messages & POST /email-center/messages/send
    // =========================================================================
    if ($uri === '/email-center/messages' && $method === 'GET') {
        $limit = max(1, min(300, (int) ($_GET['limit'] ?? 80)));
        $statusFilter = trim((string) ($_GET['status'] ?? ''));
        $typeFilter = trim((string) ($_GET['type'] ?? ''));
        $search = trim((string) ($_GET['q'] ?? ''));

        $where = ['store_id = ?'];
        $binds = [$storeId];
        if ($statusFilter !== '' && $statusFilter !== 'all') {
            $where[] = 'status = ?';
            $binds[] = $statusFilter;
        }
        if ($typeFilter !== '' && $typeFilter !== 'all') {
            $where[] = 'email_type = ?';
            $binds[] = $typeFilter;
        }
        if ($search !== '') {
            $where[] = '(recipient_email LIKE ? OR customer_name LIKE ? OR subject LIKE ? OR order_number LIKE ?)';
            $like = '%' . $search . '%';
            array_push($binds, $like, $like, $like, $like);
        }

        $sql = 'SELECT id, email_type, event_key, audience_role, campaign_id, automation_id, order_id, order_number, customer_id, customer_name, recipient_email, from_email, language, subject, body_preview, status, provider, provider_message_id, error_message, cost_sar, opened_count, clicked_count, scheduled_at, sent_at, delivered_at, opened_at, clicked_at, bounced_at, created_by, created_at
                FROM email_center_messages
                WHERE ' . implode(' AND ', $where) . '
                ORDER BY created_at DESC LIMIT ' . $limit;
        $st = $pdo->prepare($sql);
        $st->execute($binds);
        return souq_email_json(200, ['ok' => true, 'data' => $st->fetchAll(PDO::FETCH_ASSOC)]);
    }

    if ($uri === '/email-center/messages/send' && $method === 'POST') {
        $subject = trim((string) ($input['subject'] ?? ''));
        $body = trim((string) ($input['body'] ?? ''));
        $lang = in_array($input['language'] ?? 'ar', ['ar', 'en'], true) ? (string) $input['language'] : 'ar';
        $emailType = in_array($input['email_type'] ?? 'customer', ['customer', 'marketing'], true) ? (string) $input['email_type'] : 'customer';
        $mode = (string) ($input['recipient_mode'] ?? 'all');
        $segment = strtolower(trim((string) ($input['segment'] ?? 'vip')));
        $scheduledAt = isset($input['scheduled_at']) ? trim((string) $input['scheduled_at']) : null;
        $ctaLabel = trim((string) ($input['cta_label'] ?? ''));
        $ctaUrl = trim((string) ($input['cta_url'] ?? ''));
        $couponCode = trim((string) ($input['coupon_code'] ?? ''));
        $productName = trim((string) ($input['product_name'] ?? ''));

        if ($subject === '' || $body === '') {
            return souq_email_json(422, ['ok' => false, 'message' => 'Subject and message body are required.', 'message_ar' => 'العنوان ونص الرسالة مطلوبان.']);
        }

        $storeInfo = souq_email_get_store_info($pdo, $storeId);
        $storeLink = $storeInfo['domain'] !== ''
            ? (str_starts_with($storeInfo['domain'], 'http') ? $storeInfo['domain'] : 'https://' . $storeInfo['domain'])
            : 'https://www.souq-point.com/?store=' . rawurlencode($storeInfo['slug']);

        // Resolve recipients strictly from this store
        $recipients = [];
        if ($mode === 'custom') {
            $customEmails = is_array($input['custom_emails'] ?? null) ? $input['custom_emails'] : [];
            $selectedIds = is_array($input['customer_ids'] ?? null) ? array_flip(array_map('strval', $input['customer_ids'])) : [];
            if (!empty($selectedIds)) {
                foreach (souq_email_fetch_store_customers($pdo, $storeId, 2000) as $c) {
                    if (isset($selectedIds[$c['id']]) && $c['valid_email']) {
                        $recipients[$c['email']] = ['email' => $c['email'], 'name' => $c['name'], 'customer_id' => $c['id']];
                    }
                }
            }
            foreach ($customEmails as $rawItem) {
                $em = is_array($rawItem) ? (string) ($rawItem['email'] ?? '') : (string) $rawItem;
                $nm = is_array($rawItem) ? (string) ($rawItem['name'] ?? '') : '';
                $norm = souq_email_normalize_address($em);
                if ($norm !== null && !isset($recipients[$norm])) {
                    $recipients[$norm] = ['email' => $norm, 'name' => $nm ?: ($lang === 'ar' ? 'عميلنا العزيز' : 'Valued Customer'), 'customer_id' => null];
                }
            }
        } else {
            foreach (souq_email_fetch_store_customers($pdo, $storeId, 2000) as $c) {
                if (!$c['valid_email']) {
                    continue;
                }
                if ($mode === 'segment') {
                    if ($segment === 'vip' && $c['segment'] !== 'vip') {
                        continue;
                    }
                    if ($segment === 'repeat' && $c['segment'] !== 'repeat' && $c['orders_count'] < 2) {
                        continue;
                    }
                    if ($segment === 'new' && $c['segment'] !== 'new' && $c['orders_count'] > 0) {
                        continue;
                    }
                    if ($segment === 'consented' && !$c['marketing_consent']) {
                        continue;
                    }
                }
                $recipients[$c['email']] = ['email' => $c['email'], 'name' => $c['name'], 'customer_id' => $c['id']];
            }
        }

        if (empty($recipients)) {
            return souq_email_json(422, [
                'ok' => false,
                'message' => 'No valid recipient email addresses matched your selection.',
                'message_ar' => 'لا توجد عناوين بريد إلكتروني صالحة مطابقة لاختيارك.',
            ]);
        }

        $summary = ['total' => count($recipients), 'sent' => 0, 'scheduled' => 0, 'blocked' => 0, 'failed' => 0, 'not_configured' => 0];
        $records = [];
        foreach ($recipients as $rcpt) {
            $vars = [
                'customer_name' => $rcpt['name'],
                'store_name' => $lang === 'ar' ? $storeInfo['name_ar'] : $storeInfo['name'],
                'store_link' => $storeLink,
                'coupon_code' => $couponCode,
                'product_name' => $productName,
                'order_number' => '',
                'order_total' => '',
            ];
            $rSubj = souq_email_render_variables($subject, $vars);
            $rBody = souq_email_render_variables($body, $vars);
            $res = souq_email_dispatch_single($pdo, $storeId, [
                'recipient_email' => $rcpt['email'],
                'customer_id' => $rcpt['customer_id'],
                'customer_name' => $rcpt['name'],
                'email_type' => $emailType,
                'is_marketing' => $emailType === 'marketing',
                'language' => $lang,
                'subject' => $rSubj,
                'body' => $rBody,
                'cta_label' => $ctaLabel,
                'cta_url' => $ctaUrl ?: $storeLink,
                'scheduled_at' => $scheduledAt,
                'created_by' => $actorName,
            ]);
            $records[] = $res;
            $stKey = (string) ($res['status'] ?? 'failed');
            if (isset($summary[$stKey])) {
                $summary[$stKey]++;
            } else {
                $summary['failed']++;
            }
        }

        souq_email_log_activity($pdo, $storeId, $actorName, 'send_customer_emails', 'message', null, 'Sent=' . $summary['sent'] . ', Scheduled=' . $summary['scheduled'] . ', Blocked=' . $summary['blocked'] . ', Failed=' . $summary['failed']);
        return souq_email_json(200, ['ok' => true, 'summary' => $summary, 'records' => array_slice($records, 0, 25)]);
    }

    // =========================================================================
    // 5. EMAIL CAMPAIGNS: CRUD + SEND + DUPLICATE
    // =========================================================================
    if ($uri === '/email-center/campaigns' && $method === 'GET') {
        $st = $pdo->prepare('SELECT * FROM email_center_campaigns WHERE store_id = ? ORDER BY created_at DESC LIMIT 200');
        $st->execute([$storeId]);
        $rows = $st->fetchAll(PDO::FETCH_ASSOC);

        $totalSent = 0;
        $totalDelivered = 0;
        $totalOpened = 0;
        $totalClicked = 0;
        foreach ($rows as $c) {
            $totalSent += (int) ($c['total_sent'] ?? 0);
            $totalDelivered += (int) ($c['total_delivered'] ?? 0);
            $totalOpened += (int) ($c['total_opened'] ?? 0);
            $totalClicked += (int) ($c['total_clicked'] ?? 0);
        }
        $denom = $totalDelivered > 0 ? $totalDelivered : $totalSent;

        return souq_email_json(200, [
            'ok' => true,
            'data' => [
                'campaigns' => $rows,
                'kpis' => [
                    'total_campaigns' => count($rows),
                    'emails_sent' => $totalSent,
                    'open_rate' => $denom > 0 ? round(($totalOpened / $denom) * 100, 1) : 0.0,
                    'click_rate' => $denom > 0 ? round(($totalClicked / $denom) * 100, 1) : 0.0,
                ],
            ],
        ]);
    }

    if ($uri === '/email-center/campaigns' && $method === 'POST') {
        $name = trim((string) ($input['name'] ?? ''));
        $subject = trim((string) ($input['subject'] ?? ''));
        $bodyText = trim((string) ($input['body_text'] ?? $input['body'] ?? ''));
        $bodyHtml = trim((string) ($input['body_html'] ?? ''));
        if ($name === '' || $subject === '' || ($bodyText === '' && $bodyHtml === '')) {
            return souq_email_json(422, ['ok' => false, 'message' => 'Campaign name, subject, and content are required.', 'message_ar' => 'اسم الحملة والعنوان والمحتوى مطلوبة.']);
        }

        $cid = souq_email_new_id('emcamp');
        $lang = in_array($input['language'] ?? 'ar', ['ar', 'en'], true) ? (string) $input['language'] : 'ar';
        $audienceType = in_array($input['audience_type'] ?? 'all', ['all', 'segment', 'consented'], true) ? (string) $input['audience_type'] : 'all';
        $audienceSegment = trim((string) ($input['audience_segment'] ?? ''));
        $scheduledAt = isset($input['scheduled_at']) && trim((string) $input['scheduled_at']) !== '' ? trim((string) $input['scheduled_at']) : null;
        $sendNow = !empty($input['send_now']);
        $status = $scheduledAt !== null && !$sendNow ? 'scheduled' : 'draft';

        // Calculate target audience size
        $customers = souq_email_fetch_store_customers($pdo, $storeId, 2000);
        $eligible = [];
        foreach ($customers as $c) {
            if (!$c['valid_email'] || $c['unsubscribed']) {
                continue;
            }
            if ($audienceType === 'consented' && !$c['marketing_consent']) {
                continue;
            }
            if ($audienceType === 'segment') {
                if ($audienceSegment === 'vip' && $c['segment'] !== 'vip') {
                    continue;
                }
                if ($audienceSegment === 'repeat' && $c['segment'] !== 'repeat' && $c['orders_count'] < 2) {
                    continue;
                }
                if ($audienceSegment === 'new' && $c['segment'] !== 'new' && $c['orders_count'] > 0) {
                    continue;
                }
                if ($audienceSegment === 'consented' && !$c['marketing_consent']) {
                    continue;
                }
            }
            $eligible[] = $c;
        }

        $pdo->prepare(
            'INSERT INTO email_center_campaigns
            (id, store_id, name, campaign_type, template_id, audience_type, audience_segment, language, subject, body_html, body_text, cta_label, cta_url, coupon_code, product_id, product_name, status, scheduled_at, sent_at, total_recipients, total_sent, total_delivered, total_opened, total_clicked, total_bounced, total_failed, total_unsubscribed, conversions_count, attributed_revenue_sar, estimated_cost_sar, created_by, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, ?, ?, ?)'
        )->execute([
            $cid,
            $storeId,
            $name,
            trim((string) ($input['campaign_type'] ?? 'promotional')),
            $input['template_id'] ?? null,
            $audienceType,
            $audienceSegment ?: null,
            $lang,
            $subject,
            $bodyHtml ?: $bodyText,
            $bodyText ?: strip_tags($bodyHtml),
            trim((string) ($input['cta_label'] ?? '')),
            trim((string) ($input['cta_url'] ?? '')),
            trim((string) ($input['coupon_code'] ?? '')) ?: null,
            trim((string) ($input['product_id'] ?? '')) ?: null,
            trim((string) ($input['product_name'] ?? '')) ?: null,
            $status,
            $scheduledAt,
            count($eligible),
            $actorName,
            $now,
            $now,
        ]);

        if (!empty($input['template_id'])) {
            $pdo->prepare('UPDATE email_center_templates SET usage_count = usage_count + 1 WHERE id = ? AND store_id = ?')
                ->execute([$input['template_id'], $storeId]);
        }

        $dispatchSummary = null;
        if ($sendNow && !empty($eligible)) {
            $storeInfo = souq_email_get_store_info($pdo, $storeId);
            $storeLink = $storeInfo['domain'] !== ''
                ? (str_starts_with($storeInfo['domain'], 'http') ? $storeInfo['domain'] : 'https://' . $storeInfo['domain'])
                : 'https://www.souq-point.com/?store=' . rawurlencode($storeInfo['slug']);

            $sentCnt = 0;
            $failCnt = 0;
            $blockedCnt = 0;
            $notCfgCnt = 0;
            foreach ($eligible as $c) {
                $vars = [
                    'customer_name' => $c['name'],
                    'store_name' => $lang === 'ar' ? $storeInfo['name_ar'] : $storeInfo['name'],
                    'store_link' => $storeLink,
                    'coupon_code' => (string) ($input['coupon_code'] ?? ''),
                    'product_name' => (string) ($input['product_name'] ?? ''),
                ];
                $res = souq_email_dispatch_single($pdo, $storeId, [
                    'recipient_email' => $c['email'],
                    'customer_id' => $c['id'],
                    'customer_name' => $c['name'],
                    'campaign_id' => $cid,
                    'email_type' => 'campaign',
                    'is_marketing' => true,
                    'language' => $lang,
                    'subject' => souq_email_render_variables($subject, $vars),
                    'body' => souq_email_render_variables($bodyText ?: $bodyHtml, $vars),
                    'cta_label' => trim((string) ($input['cta_label'] ?? '')),
                    'cta_url' => trim((string) ($input['cta_url'] ?? '')) ?: $storeLink,
                    'created_by' => $actorName,
                ]);
                if ($res['status'] === 'sent') {
                    $sentCnt++;
                } elseif ($res['status'] === 'blocked') {
                    $blockedCnt++;
                } elseif ($res['status'] === 'not_configured') {
                    $notCfgCnt++;
                } else {
                    $failCnt++;
                }
            }
            $finalStatus = $sentCnt > 0 ? 'completed' : ($notCfgCnt > 0 ? 'not_configured' : 'failed');
            $pdo->prepare('UPDATE email_center_campaigns SET status = ?, sent_at = ?, updated_at = ? WHERE id = ? AND store_id = ?')
                ->execute([$finalStatus, $sentCnt > 0 ? $now : null, $now, $cid, $storeId]);
            souq_email_recalculate_campaign_counters($pdo, $storeId, $cid);
            $dispatchSummary = ['sent' => $sentCnt, 'blocked' => $blockedCnt, 'failed' => $failCnt, 'not_configured' => $notCfgCnt];
        }

        souq_email_log_activity($pdo, $storeId, $actorName, 'create_campaign', 'campaign', $cid, 'Created campaign: ' . $name);
        $stOut = $pdo->prepare('SELECT * FROM email_center_campaigns WHERE id = ? AND store_id = ? LIMIT 1');
        $stOut->execute([$cid, $storeId]);
        return souq_email_json(201, ['ok' => true, 'data' => $stOut->fetch(PDO::FETCH_ASSOC), 'dispatch' => $dispatchSummary]);
    }

    if (preg_match('#^/email-center/campaigns/([^/]+)/send$#', $uri, $mCamp) && $method === 'POST') {
        $cid = $mCamp[1];
        $st = $pdo->prepare('SELECT * FROM email_center_campaigns WHERE id = ? AND store_id = ? LIMIT 1');
        $st->execute([$cid, $storeId]);
        $camp = $st->fetch(PDO::FETCH_ASSOC);
        if (!is_array($camp)) {
            return souq_email_json(404, ['ok' => false, 'message' => 'Campaign not found.', 'message_ar' => 'الحملة غير موجودة.']);
        }
        $storeInfo = souq_email_get_store_info($pdo, $storeId);
        $storeLink = $storeInfo['domain'] !== ''
            ? (str_starts_with($storeInfo['domain'], 'http') ? $storeInfo['domain'] : 'https://' . $storeInfo['domain'])
            : 'https://www.souq-point.com/?store=' . rawurlencode($storeInfo['slug']);

        $customers = souq_email_fetch_store_customers($pdo, $storeId, 2000);
        $eligible = [];
        foreach ($customers as $c) {
            if (!$c['valid_email'] || $c['unsubscribed']) {
                continue;
            }
            $audType = (string) ($camp['audience_type'] ?? 'all');
            $audSeg = strtolower((string) ($camp['audience_segment'] ?? ''));
            if ($audType === 'consented' && !$c['marketing_consent']) {
                continue;
            }
            if ($audType === 'segment') {
                if ($audSeg === 'vip' && $c['segment'] !== 'vip') {
                    continue;
                }
                if ($audSeg === 'repeat' && $c['segment'] !== 'repeat' && $c['orders_count'] < 2) {
                    continue;
                }
                if ($audSeg === 'new' && $c['segment'] !== 'new' && $c['orders_count'] > 0) {
                    continue;
                }
                if ($audSeg === 'consented' && !$c['marketing_consent']) {
                    continue;
                }
            }
            $eligible[] = $c;
        }

        if (empty($eligible)) {
            return souq_email_json(422, ['ok' => false, 'message' => 'No eligible recipients for this campaign.', 'message_ar' => 'لا يوجد مستلمون مؤهلون لهذه الحملة.']);
        }

        $lang = (string) ($camp['language'] ?? 'ar');
        $sentCnt = 0;
        $blockedCnt = 0;
        $failCnt = 0;
        $notCfgCnt = 0;
        foreach ($eligible as $c) {
            $vars = [
                'customer_name' => $c['name'],
                'store_name' => $lang === 'ar' ? $storeInfo['name_ar'] : $storeInfo['name'],
                'store_link' => $storeLink,
                'coupon_code' => (string) ($camp['coupon_code'] ?? ''),
                'product_name' => (string) ($camp['product_name'] ?? ''),
            ];
            $res = souq_email_dispatch_single($pdo, $storeId, [
                'recipient_email' => $c['email'],
                'customer_id' => $c['id'],
                'customer_name' => $c['name'],
                'campaign_id' => $cid,
                'email_type' => 'campaign',
                'is_marketing' => true,
                'language' => $lang,
                'subject' => souq_email_render_variables((string) $camp['subject'], $vars),
                'body' => souq_email_render_variables((string) $camp['body_text'], $vars),
                'cta_label' => (string) ($camp['cta_label'] ?? ''),
                'cta_url' => (string) ($camp['cta_url'] ?? '') ?: $storeLink,
                'created_by' => $actorName,
            ]);
            if ($res['status'] === 'sent') {
                $sentCnt++;
            } elseif ($res['status'] === 'blocked') {
                $blockedCnt++;
            } elseif ($res['status'] === 'not_configured') {
                $notCfgCnt++;
            } else {
                $failCnt++;
            }
        }
        $finalStatus = $sentCnt > 0 ? 'completed' : ($notCfgCnt > 0 ? 'not_configured' : 'failed');
        $pdo->prepare('UPDATE email_center_campaigns SET status = ?, total_recipients = ?, sent_at = COALESCE(sent_at, ?), updated_at = ? WHERE id = ? AND store_id = ?')
            ->execute([$finalStatus, count($eligible), $sentCnt > 0 ? $now : null, $now, $cid, $storeId]);
        souq_email_recalculate_campaign_counters($pdo, $storeId, $cid);
        souq_email_log_activity($pdo, $storeId, $actorName, 'send_campaign', 'campaign', $cid, 'Sent=' . $sentCnt . ', Blocked=' . $blockedCnt);

        return souq_email_json(200, [
            'ok' => true,
            'summary' => ['total' => count($eligible), 'sent' => $sentCnt, 'blocked' => $blockedCnt, 'failed' => $failCnt, 'not_configured' => $notCfgCnt],
        ]);
    }

    if (preg_match('#^/email-center/campaigns/([^/]+)$#', $uri, $mCampDel) && $method === 'DELETE') {
        $pdo->prepare('DELETE FROM email_center_campaigns WHERE id = ? AND store_id = ?')->execute([$mCampDel[1], $storeId]);
        souq_email_log_activity($pdo, $storeId, $actorName, 'delete_campaign', 'campaign', $mCampDel[1], 'Deleted campaign.');
        return souq_email_json(200, ['ok' => true]);
    }

    // =========================================================================
    // 6. EMAIL TEMPLATES: CRUD
    // =========================================================================
    if ($uri === '/email-center/templates' && $method === 'GET') {
        $st = $pdo->prepare('SELECT * FROM email_center_templates WHERE store_id = ? ORDER BY is_system DESC, updated_at DESC');
        $st->execute([$storeId]);
        $rows = $st->fetchAll(PDO::FETCH_ASSOC);
        foreach ($rows as &$r) {
            $r['show_store_branding'] = (int) $r['show_store_branding'] === 1;
            $r['is_system'] = (int) $r['is_system'] === 1;
        }
        unset($r);
        return souq_email_json(200, ['ok' => true, 'data' => $rows]);
    }

    if ($uri === '/email-center/templates' && $method === 'POST') {
        $name = trim((string) ($input['name'] ?? ''));
        $bodyAr = trim((string) ($input['body_ar'] ?? ''));
        $bodyEn = trim((string) ($input['body_en'] ?? ''));
        if ($name === '' || ($bodyAr === '' && $bodyEn === '')) {
            return souq_email_json(422, ['ok' => false, 'message' => 'Template name and body are required.', 'message_ar' => 'اسم القالب والمحتوى مطلوبان.']);
        }
        $tid = souq_email_new_id('emtpl');
        $pdo->prepare(
            'INSERT INTO email_center_templates
            (id, store_id, name, category, language, subject_ar, subject_en, body_ar, body_en, cta_label_ar, cta_label_en, cta_url, show_store_branding, is_system, usage_count, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?)'
        )->execute([
            $tid,
            $storeId,
            $name,
            in_array($input['category'] ?? 'marketing', ['order', 'marketing', 'automation', 'customer'], true) ? $input['category'] : 'marketing',
            in_array($input['language'] ?? 'ar', ['ar', 'en'], true) ? $input['language'] : 'ar',
            trim((string) ($input['subject_ar'] ?? '')),
            trim((string) ($input['subject_en'] ?? '')),
            $bodyAr,
            $bodyEn,
            trim((string) ($input['cta_label_ar'] ?? 'تسوّق الآن')),
            trim((string) ($input['cta_label_en'] ?? 'Shop Now')),
            trim((string) ($input['cta_url'] ?? '{{store_link}}')),
            isset($input['show_store_branding']) ? (!empty($input['show_store_branding']) ? 1 : 0) : 1,
            $now,
            $now,
        ]);
        souq_email_log_activity($pdo, $storeId, $actorName, 'create_template', 'template', $tid, 'Created template: ' . $name);
        return souq_email_json(201, ['ok' => true, 'id' => $tid]);
    }

    if (preg_match('#^/email-center/templates/([^/]+)$#', $uri, $mTpl) && in_array($method, ['PUT', 'PATCH'], true)) {
        $tid = $mTpl[1];
        $pdo->prepare(
            'UPDATE email_center_templates
             SET name=?, category=?, language=?, subject_ar=?, subject_en=?, body_ar=?, body_en=?, cta_label_ar=?, cta_label_en=?, cta_url=?, show_store_branding=?, updated_at=?
             WHERE id=? AND store_id=?'
        )->execute([
            trim((string) ($input['name'] ?? 'Untitled Template')),
            in_array($input['category'] ?? 'marketing', ['order', 'marketing', 'automation', 'customer'], true) ? $input['category'] : 'marketing',
            in_array($input['language'] ?? 'ar', ['ar', 'en'], true) ? $input['language'] : 'ar',
            trim((string) ($input['subject_ar'] ?? '')),
            trim((string) ($input['subject_en'] ?? '')),
            trim((string) ($input['body_ar'] ?? '')),
            trim((string) ($input['body_en'] ?? '')),
            trim((string) ($input['cta_label_ar'] ?? 'تسوّق الآن')),
            trim((string) ($input['cta_label_en'] ?? 'Shop Now')),
            trim((string) ($input['cta_url'] ?? '{{store_link}}')),
            isset($input['show_store_branding']) ? (!empty($input['show_store_branding']) ? 1 : 0) : 1,
            $now,
            $tid,
            $storeId,
        ]);
        souq_email_log_activity($pdo, $storeId, $actorName, 'update_template', 'template', $tid, 'Updated template.');
        return souq_email_json(200, ['ok' => true]);
    }

    if (preg_match('#^/email-center/templates/([^/]+)$#', $uri, $mTplDel) && $method === 'DELETE') {
        $pdo->prepare('DELETE FROM email_center_templates WHERE id = ? AND store_id = ?')->execute([$mTplDel[1], $storeId]);
        return souq_email_json(200, ['ok' => true]);
    }

    // =========================================================================
    // 7. EMAIL AUTOMATIONS: GET / PUT / TRIGGER
    // =========================================================================
    if ($uri === '/email-center/automations' && $method === 'GET') {
        $st = $pdo->prepare('SELECT * FROM email_center_automations WHERE store_id = ? ORDER BY id ASC');
        $st->execute([$storeId]);
        $rows = $st->fetchAll(PDO::FETCH_ASSOC);
        $activeCnt = 0;
        $totalSent = 0;
        $totalDel = 0;
        $totalOpen = 0;
        foreach ($rows as &$r) {
            $r['enabled'] = (int) $r['enabled'] === 1;
            if ($r['enabled']) {
                $activeCnt++;
            }
            $totalSent += (int) ($r['total_sent'] ?? 0);
            $totalDel += (int) ($r['total_delivered'] ?? 0);
            $totalOpen += (int) ($r['total_opened'] ?? 0);
        }
        unset($r);

        return souq_email_json(200, [
            'ok' => true,
            'data' => [
                'automations' => $rows,
                'stats' => [
                    'active_count' => $activeCnt,
                    'total_count' => count($rows),
                    'total_sent' => $totalSent,
                    'total_delivered' => $totalDel,
                    'open_rate' => $totalDel > 0 ? round(($totalOpen / $totalDel) * 100, 1) : 0.0,
                ],
            ],
        ]);
    }

    if (preg_match('#^/email-center/automations/([^/]+)$#', $uri, $mAuto) && in_array($method, ['PUT', 'PATCH'], true)) {
        if (!souq_email_can_manage_settings($actorRole)) {
            return souq_email_json(403, ['ok' => false, 'message' => 'Only store admins/managers can configure automations.', 'message_ar' => 'تعديل الأتمتة متاح فقط لمدير المتجر.']);
        }
        $aid = $mAuto[1];
        $stEx = $pdo->prepare('SELECT * FROM email_center_automations WHERE (id = ? OR workflow_key = ?) AND store_id = ? LIMIT 1');
        $stEx->execute([$aid, $aid, $storeId]);
        $existing = $stEx->fetch(PDO::FETCH_ASSOC);
        if (!is_array($existing)) {
            return souq_email_json(404, ['ok' => false, 'message' => 'Automation not found.', 'message_ar' => 'الأتمتة غير موجودة.']);
        }

        $pdo->prepare(
            'UPDATE email_center_automations
             SET enabled=?, delay_minutes=?, cooldown_hours=?, template_id=?, subject_ar=?, subject_en=?, body_ar=?, body_en=?, updated_at=?
             WHERE id=? AND store_id=?'
        )->execute([
            array_key_exists('enabled', $input) ? (!empty($input['enabled']) ? 1 : 0) : (int) $existing['enabled'],
            array_key_exists('delay_minutes', $input) ? max(0, (int) $input['delay_minutes']) : (int) $existing['delay_minutes'],
            array_key_exists('cooldown_hours', $input) ? max(1, (int) $input['cooldown_hours']) : (int) $existing['cooldown_hours'],
            array_key_exists('template_id', $input) ? ($input['template_id'] ?: null) : $existing['template_id'],
            array_key_exists('subject_ar', $input) ? trim((string) $input['subject_ar']) : (string) $existing['subject_ar'],
            array_key_exists('subject_en', $input) ? trim((string) $input['subject_en']) : (string) $existing['subject_en'],
            array_key_exists('body_ar', $input) ? trim((string) $input['body_ar']) : (string) $existing['body_ar'],
            array_key_exists('body_en', $input) ? trim((string) $input['body_en']) : (string) $existing['body_en'],
            $now,
            $existing['id'],
            $storeId,
        ]);
        souq_email_log_activity($pdo, $storeId, $actorName, 'update_automation', 'automation', (string) $existing['id'], 'Updated workflow: ' . $existing['workflow_key']);
        return souq_email_json(200, ['ok' => true, 'message' => 'Automation saved.', 'message_ar' => 'تم حفظ إعدادات الأتمتة.']);
    }

    if (preg_match('#^/email-center/automations/([^/]+)/run$#', $uri, $mAutoRun) && $method === 'POST') {
        $aid = $mAutoRun[1];
        $st = $pdo->prepare('SELECT * FROM email_center_automations WHERE (id = ? OR workflow_key = ?) AND store_id = ? LIMIT 1');
        $st->execute([$aid, $aid, $storeId]);
        $auto = $st->fetch(PDO::FETCH_ASSOC);
        if (!is_array($auto)) {
            return souq_email_json(404, ['ok' => false, 'message' => 'Automation not found.', 'message_ar' => 'الأتمتة غير موجودة.']);
        }
        $testEmail = souq_email_normalize_address((string) ($input['recipient_email'] ?? ''));
        if ($testEmail === null) {
            return souq_email_json(422, ['ok' => false, 'message' => 'Provide a valid recipient_email to execute this workflow.', 'message_ar' => 'يرجى إدخال بريد إلكتروني صالح لتشغيل الأتمتة.']);
        }
        $lang = in_array($input['language'] ?? $settingsRaw['default_language'] ?? 'ar', ['ar', 'en'], true) ? (string) ($input['language'] ?? $settingsRaw['default_language']) : 'ar';
        $storeInfo = souq_email_get_store_info($pdo, $storeId);
        $storeLink = $storeInfo['domain'] !== ''
            ? (str_starts_with($storeInfo['domain'], 'http') ? $storeInfo['domain'] : 'https://' . $storeInfo['domain'])
            : 'https://www.souq-point.com/?store=' . rawurlencode($storeInfo['slug']);
        $vars = [
            'customer_name' => trim((string) ($input['customer_name'] ?? '')) ?: ($lang === 'ar' ? 'عميلنا العزيز' : 'Valued Customer'),
            'store_name' => $lang === 'ar' ? $storeInfo['name_ar'] : $storeInfo['name'],
            'order_number' => trim((string) ($input['order_number'] ?? '')),
            'order_total' => trim((string) ($input['order_total'] ?? '')),
            'product_name' => trim((string) ($input['product_name'] ?? '')),
            'store_link' => $storeLink,
        ];
        $res = souq_email_dispatch_single($pdo, $storeId, [
            'recipient_email' => $testEmail,
            'customer_name' => $vars['customer_name'],
            'automation_id' => (string) $auto['id'],
            'email_type' => 'automation',
            'event_key' => (string) $auto['workflow_key'],
            'is_marketing' => (string) $auto['email_category'] === 'marketing',
            'language' => $lang,
            'subject' => souq_email_render_variables($lang === 'ar' ? (string) $auto['subject_ar'] : (string) $auto['subject_en'], $vars),
            'body' => souq_email_render_variables($lang === 'ar' ? (string) $auto['body_ar'] : (string) $auto['body_en'], $vars),
            'cta_label' => $lang === 'ar' ? 'زيارة المتجر' : 'Visit Store',
            'cta_url' => $storeLink,
            'created_by' => $actorName,
        ]);

        $pdo->prepare('UPDATE email_center_automations SET total_triggered = total_triggered + 1, total_sent = total_sent + ?, last_triggered_at = ?, updated_at = ? WHERE id = ? AND store_id = ?')
            ->execute([$res['status'] === 'sent' ? 1 : 0, $now, $now, $auto['id'], $storeId]);

        return souq_email_json(200, ['ok' => $res['status'] === 'sent', 'data' => $res]);
    }

    // =========================================================================
    // 8. REPORTS & ANALYTICS: GET /email-center/reports?days=30
    // =========================================================================
    if ($uri === '/email-center/reports' && $method === 'GET') {
        $days = (int) ($_GET['days'] ?? 30);
        if (!in_array($days, [7, 14, 30, 90], true)) {
            $days = 30;
        }
        $since = date('Y-m-d 00:00:00', strtotime('-' . ($days - 1) . ' days'));

        $stTot = $pdo->prepare(
            "SELECT
                SUM(CASE WHEN status IN ('sent','delivered','opened','clicked','bounced') THEN 1 ELSE 0 END) AS sent_cnt,
                SUM(CASE WHEN status IN ('delivered','opened','clicked') OR delivered_at IS NOT NULL THEN 1 ELSE 0 END) AS del_cnt,
                SUM(CASE WHEN opened_count > 0 OR opened_at IS NOT NULL THEN 1 ELSE 0 END) AS open_cnt,
                SUM(CASE WHEN clicked_count > 0 OR clicked_at IS NOT NULL THEN 1 ELSE 0 END) AS click_cnt,
                SUM(CASE WHEN status = 'bounced' OR bounced_at IS NOT NULL THEN 1 ELSE 0 END) AS bounce_cnt,
                SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) AS fail_cnt,
                SUM(CASE WHEN status IN ('blocked','not_configured') THEN 1 ELSE 0 END) AS block_cnt,
                COALESCE(SUM(cost_sar), 0) AS cost_sum
             FROM email_center_messages
             WHERE store_id = ? AND created_at >= ?"
        );
        $stTot->execute([$storeId, $since]);
        $t = $stTot->fetch(PDO::FETCH_ASSOC) ?: [];
        $sent = (int) ($t['sent_cnt'] ?? 0);
        $del = (int) ($t['del_cnt'] ?? 0);
        $open = (int) ($t['open_cnt'] ?? 0);
        $click = (int) ($t['click_cnt'] ?? 0);
        $bounce = (int) ($t['bounce_cnt'] ?? 0);
        $fail = (int) ($t['fail_cnt'] ?? 0);

        // By Type Breakdown
        $stType = $pdo->prepare(
            "SELECT email_type,
                SUM(CASE WHEN status IN ('sent','delivered','opened','clicked','bounced') THEN 1 ELSE 0 END) AS sent_cnt,
                SUM(CASE WHEN status IN ('delivered','opened','clicked') OR delivered_at IS NOT NULL THEN 1 ELSE 0 END) AS del_cnt,
                SUM(CASE WHEN opened_count > 0 OR opened_at IS NOT NULL THEN 1 ELSE 0 END) AS open_cnt,
                SUM(CASE WHEN clicked_count > 0 OR clicked_at IS NOT NULL THEN 1 ELSE 0 END) AS click_cnt,
                SUM(CASE WHEN status IN ('bounced','failed') THEN 1 ELSE 0 END) AS fail_cnt,
                COALESCE(SUM(cost_sar), 0) AS cost_sum
             FROM email_center_messages
             WHERE store_id = ? AND created_at >= ?
             GROUP BY email_type"
        );
        $stType->execute([$storeId, $since]);
        $byType = $stType->fetchAll(PDO::FETCH_ASSOC);

        // Campaign Performance + Conversions
        $stCamp = $pdo->prepare(
            'SELECT id, name, status, total_recipients, total_sent, total_delivered, total_opened, total_clicked, total_bounced, total_unsubscribed, conversions_count, attributed_revenue_sar, estimated_cost_sar, sent_at, created_at
             FROM email_center_campaigns
             WHERE store_id = ? AND created_at >= ?
             ORDER BY created_at DESC LIMIT 50'
        );
        $stCamp->execute([$storeId, $since]);
        $campRows = $stCamp->fetchAll(PDO::FETCH_ASSOC);
        $totalConversions = 0;
        $totalRevenue = 0.0;
        foreach ($campRows as $cr) {
            $totalConversions += (int) ($cr['conversions_count'] ?? 0);
            $totalRevenue += (float) ($cr['attributed_revenue_sar'] ?? 0);
        }

        // Unsubscribes in window
        $stUnsub = $pdo->prepare("SELECT COUNT(*) FROM email_center_suppressions WHERE store_id = ? AND reason_type = 'unsubscribed' AND created_at >= ?");
        $stUnsub->execute([$storeId, $since]);
        $unsubCnt = (int) $stUnsub->fetchColumn();

        // Activity log
        $stLogs = $pdo->prepare('SELECT * FROM email_center_activity_logs WHERE store_id = ? ORDER BY created_at DESC LIMIT 40');
        $stLogs->execute([$storeId]);
        $activityLogs = $stLogs->fetchAll(PDO::FETCH_ASSOC);

        return souq_email_json(200, [
            'ok' => true,
            'data' => [
                'days' => $days,
                'totals' => [
                    'sent' => $sent,
                    'delivered' => $del,
                    'delivery_rate' => $sent > 0 ? round(($del / $sent) * 100, 1) : 0.0,
                    'opened' => $open,
                    'open_rate' => $del > 0 ? round(($open / $del) * 100, 1) : ($sent > 0 ? round(($open / $sent) * 100, 1) : 0.0),
                    'clicked' => $click,
                    'click_rate' => $del > 0 ? round(($click / $del) * 100, 1) : ($sent > 0 ? round(($click / $sent) * 100, 1) : 0.0),
                    'bounced' => $bounce,
                    'bounce_rate' => $sent > 0 ? round(($bounce / $sent) * 100, 1) : 0.0,
                    'failed' => $fail,
                    'blocked' => (int) ($t['block_cnt'] ?? 0),
                    'unsubscribed' => $unsubCnt,
                    'conversions' => $totalConversions,
                    'attributed_revenue_sar' => round($totalRevenue, 2),
                    'total_cost_sar' => round((float) ($t['cost_sum'] ?? 0), 2),
                ],
                'by_type' => $byType,
                'campaigns' => $campRows,
                'activity_logs' => $activityLogs,
            ],
        ]);
    }

    // =========================================================================
    // 9. SUPPRESSIONS & CUSTOMER CONSENT
    // =========================================================================
    if ($uri === '/email-center/suppressions' && $method === 'GET') {
        $st = $pdo->prepare('SELECT * FROM email_center_suppressions WHERE store_id = ? ORDER BY created_at DESC LIMIT 300');
        $st->execute([$storeId]);
        return souq_email_json(200, ['ok' => true, 'data' => $st->fetchAll(PDO::FETCH_ASSOC)]);
    }

    if ($uri === '/email-center/suppressions' && $method === 'POST') {
        $normEmail = souq_email_normalize_address((string) ($input['email'] ?? ''));
        if ($normEmail === null) {
            return souq_email_json(422, ['ok' => false, 'message' => 'Valid email address is required.', 'message_ar' => 'يرجى إدخال بريد إلكتروني صالح.']);
        }
        $reason = in_array($input['reason_type'] ?? 'manual', ['unsubscribed', 'hard_bounce', 'spam_complaint', 'manual'], true)
            ? (string) $input['reason_type']
            : 'manual';
        souq_email_add_suppression(
            $pdo,
            $storeId,
            $normEmail,
            $reason,
            'merchant',
            trim((string) ($input['notes'] ?? 'Added by merchant')),
            $input['customer_id'] ?? null,
            trim((string) ($input['customer_name'] ?? '')) ?: null
        );
        souq_email_log_activity($pdo, $storeId, $actorName, 'add_suppression', 'suppression', $normEmail, 'Added to suppression list (' . $reason . ')');
        return souq_email_json(201, ['ok' => true, 'email' => $normEmail]);
    }

    if (preg_match('#^/email-center/suppressions/([^/]+)$#', $uri, $mSup) && $method === 'DELETE') {
        $st = $pdo->prepare('SELECT email FROM email_center_suppressions WHERE id = ? AND store_id = ? LIMIT 1');
        $st->execute([$mSup[1], $storeId]);
        $em = $st->fetchColumn();
        $pdo->prepare('DELETE FROM email_center_suppressions WHERE id = ? AND store_id = ?')->execute([$mSup[1], $storeId]);
        if ($em) {
            $pdo->prepare('UPDATE email_center_customer_prefs SET unsubscribed = 0, updated_at = ? WHERE store_id = ? AND email = ?')
                ->execute([$now, $storeId, (string) $em]);
        }
        return souq_email_json(200, ['ok' => true]);
    }

    if ($uri === '/email-center/customers/consent' && in_array($method, ['PUT', 'POST'], true)) {
        $normEmail = souq_email_normalize_address((string) ($input['email'] ?? ''));
        if ($normEmail === null) {
            return souq_email_json(422, ['ok' => false, 'message' => 'Valid email is required.', 'message_ar' => 'يرجى إدخال بريد إلكتروني صالح.']);
        }
        $consent = !empty($input['marketing_consent']) ? 1 : 0;
        $unsub = !empty($input['unsubscribed']) ? 1 : 0;
        $lang = in_array($input['preferred_language'] ?? 'ar', ['ar', 'en'], true) ? (string) $input['preferred_language'] : 'ar';

        $stEx = $pdo->prepare('SELECT id FROM email_center_customer_prefs WHERE store_id = ? AND email = ? LIMIT 1');
        $stEx->execute([$storeId, $normEmail]);
        $exId = $stEx->fetchColumn();
        if ($exId) {
            $pdo->prepare('UPDATE email_center_customer_prefs SET marketing_consent = ?, unsubscribed = ?, preferred_language = ?, updated_at = ? WHERE id = ? AND store_id = ?')
                ->execute([$consent, $unsub, $lang, $now, $exId, $storeId]);
        } else {
            $pdo->prepare('INSERT INTO email_center_customer_prefs (id, store_id, customer_id, email, marketing_consent, unsubscribed, preferred_language, segment_tag, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
                ->execute([
                    souq_email_new_id('empref'),
                    $storeId,
                    $input['customer_id'] ?? null,
                    $normEmail,
                    $consent,
                    $unsub,
                    $lang,
                    isset($input['segment_tag']) ? trim((string) $input['segment_tag']) : null,
                    $now,
                ]);
        }

        if ($unsub === 1) {
            souq_email_add_suppression($pdo, $storeId, $normEmail, 'unsubscribed', 'preference', 'Unsubscribed via store dashboard', $input['customer_id'] ?? null, $input['customer_name'] ?? null);
        } else {
            $pdo->prepare("DELETE FROM email_center_suppressions WHERE store_id = ? AND email = ? AND reason_type = 'unsubscribed'")
                ->execute([$storeId, $normEmail]);
        }
        return souq_email_json(200, ['ok' => true]);
    }

    // =========================================================================
    // 10. SETTINGS, DNS VERIFICATION & TEST EMAIL
    // =========================================================================
    if ($uri === '/email-center/settings' && $method === 'GET') {
        return souq_email_json(200, ['ok' => true, 'data' => souq_email_public_settings($pdo, $settingsRaw)]);
    }

    if ($uri === '/email-center/settings' && in_array($method, ['PUT', 'POST'], true)) {
        if (!souq_email_can_manage_settings($actorRole)) {
            return souq_email_json(403, ['ok' => false, 'message' => 'Only store admins/managers can update Email Center settings.', 'message_ar' => 'تعديل إعدادات البريد الإلكتروني متاح فقط لمدير المتجر.']);
        }
        $provider = strtolower(trim((string) ($input['provider'] ?? $settingsRaw['provider'])));
        if (!in_array($provider, ['none', 'resend', 'sendgrid', 'postmark', 'mailgun', 'brevo', 'smtp'], true)) {
            $provider = 'none';
        }

        $newApiKey = array_key_exists('provider_api_key', $input) ? trim((string) $input['provider_api_key']) : '';
        $apiKey = ($newApiKey === '' || str_contains($newApiKey, '•')) ? (string) $settingsRaw['provider_api_key'] : $newApiKey;

        $newSmtpPass = array_key_exists('smtp_password', $input) ? trim((string) $input['smtp_password']) : '';
        $smtpPass = ($newSmtpPass === '' || str_contains($newSmtpPass, '•')) ? (string) $settingsRaw['smtp_password'] : $newSmtpPass;

        $newWhSecret = array_key_exists('webhook_secret', $input) ? trim((string) $input['webhook_secret']) : '';
        $whSecret = ($newWhSecret === '' || str_contains($newWhSecret, '•')) ? (string) $settingsRaw['webhook_secret'] : $newWhSecret;

        $vals = [
            $storeId,
            !empty($input['enabled']) ? 1 : 0,
            $provider,
            trim((string) ($input['from_name'] ?? $settingsRaw['from_name'])),
            trim((string) ($input['from_email'] ?? $settingsRaw['from_email'])),
            trim((string) ($input['reply_to_email'] ?? $settingsRaw['reply_to_email'])),
            trim((string) ($input['merchant_alert_email'] ?? $settingsRaw['merchant_alert_email'])),
            in_array($input['default_language'] ?? $settingsRaw['default_language'], ['ar', 'en'], true) ? (string) ($input['default_language'] ?? $settingsRaw['default_language']) : 'ar',
            trim((string) ($input['sending_domain'] ?? $settingsRaw['sending_domain'])),
            trim((string) ($input['dkim_selector'] ?? $settingsRaw['dkim_selector'])) ?: 'souqpoint',
            (string) ($settingsRaw['spf_status'] ?? 'missing'),
            (string) ($settingsRaw['dkim_status'] ?? 'missing'),
            (string) ($settingsRaw['dmarc_status'] ?? 'missing'),
            $settingsRaw['dns_checked_at'] ?? null,
            trim((string) ($input['provider_base_url'] ?? $settingsRaw['provider_base_url'])),
            in_array($input['provider_region'] ?? $settingsRaw['provider_region'], ['us', 'eu'], true) ? (string) ($input['provider_region'] ?? $settingsRaw['provider_region']) : 'us',
            $apiKey,
            trim((string) ($input['smtp_host'] ?? $settingsRaw['smtp_host'])),
            max(1, min(65535, (int) ($input['smtp_port'] ?? $settingsRaw['smtp_port'] ?? 587))),
            trim((string) ($input['smtp_username'] ?? $settingsRaw['smtp_username'])),
            $smtpPass,
            in_array($input['smtp_encryption'] ?? $settingsRaw['smtp_encryption'], ['tls', 'ssl', 'none'], true) ? (string) ($input['smtp_encryption'] ?? $settingsRaw['smtp_encryption']) : 'tls',
            $whSecret,
            trim((string) ($input['brand_logo_url'] ?? $settingsRaw['brand_logo_url'])),
            preg_match('/^#[0-9a-fA-F]{3,8}$/', (string) ($input['brand_color'] ?? '')) ? (string) $input['brand_color'] : (string) $settingsRaw['brand_color'],
            trim((string) ($input['footer_ar'] ?? $settingsRaw['footer_ar'])),
            trim((string) ($input['footer_en'] ?? $settingsRaw['footer_en'])),
            max(10, (int) ($input['daily_limit'] ?? $settingsRaw['daily_limit'] ?? 2000)),
            max(100, (int) ($input['monthly_limit'] ?? $settingsRaw['monthly_limit'] ?? 50000)),
            max(0.0, (float) ($input['cost_per_1k_sar'] ?? $settingsRaw['cost_per_1k_sar'] ?? 3.75)),
            max(0, min(1440, (int) ($input['dedupe_window_minutes'] ?? $settingsRaw['dedupe_window_minutes'] ?? 30))),
            isset($input['require_marketing_consent']) ? (!empty($input['require_marketing_consent']) ? 1 : 0) : 1,
            isset($input['auto_include_unsubscribe']) ? (!empty($input['auto_include_unsubscribe']) ? 1 : 0) : 1,
            isset($input['auto_suppress_bounces']) ? (!empty($input['auto_suppress_bounces']) ? 1 : 0) : 1,
            $now,
        ];

        $stCheck = $pdo->prepare('SELECT store_id FROM email_center_settings WHERE store_id = ? LIMIT 1');
        $stCheck->execute([$storeId]);
        if ($stCheck->fetchColumn()) {
            $pdo->prepare(
                'UPDATE email_center_settings
                 SET enabled=?, provider=?, from_name=?, from_email=?, reply_to_email=?, merchant_alert_email=?, default_language=?,
                     sending_domain=?, dkim_selector=?, spf_status=?, dkim_status=?, dmarc_status=?, dns_checked_at=?,
                     provider_base_url=?, provider_region=?, provider_api_key=?,
                     smtp_host=?, smtp_port=?, smtp_username=?, smtp_password=?, smtp_encryption=?, webhook_secret=?,
                     brand_logo_url=?, brand_color=?, footer_ar=?, footer_en=?,
                     daily_limit=?, monthly_limit=?, cost_per_1k_sar=?, dedupe_window_minutes=?,
                     require_marketing_consent=?, auto_include_unsubscribe=?, auto_suppress_bounces=?, updated_at=?
                 WHERE store_id=?'
            )->execute(array_merge(array_slice($vals, 1), [$storeId]));
        } else {
            $pdo->prepare(
                'INSERT INTO email_center_settings
                (store_id, enabled, provider, from_name, from_email, reply_to_email, merchant_alert_email, default_language, sending_domain, dkim_selector, spf_status, dkim_status, dmarc_status, dns_checked_at, provider_base_url, provider_region, provider_api_key, smtp_host, smtp_port, smtp_username, smtp_password, smtp_encryption, webhook_secret, brand_logo_url, brand_color, footer_ar, footer_en, daily_limit, monthly_limit, cost_per_1k_sar, dedupe_window_minutes, require_marketing_consent, auto_include_unsubscribe, auto_suppress_bounces, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
            )->execute($vals);
        }

        souq_email_log_activity($pdo, $storeId, $actorName, 'update_settings', 'settings', $storeId, 'Updated Email Center settings (provider=' . $provider . ')');
        $updated = souq_email_get_settings_raw($pdo, $storeId);
        return souq_email_json(200, ['ok' => true, 'data' => souq_email_public_settings($pdo, $updated)]);
    }

    if ($uri === '/email-center/settings/verify-dns' && $method === 'POST') {
        if (!souq_email_can_manage_settings($actorRole)) {
            return souq_email_json(403, ['ok' => false, 'message' => 'Insufficient permissions.', 'message_ar' => 'صلاحيات غير كافية.']);
        }
        $domain = trim((string) ($input['sending_domain'] ?? $settingsRaw['sending_domain'] ?? ''));
        $selector = trim((string) ($input['dkim_selector'] ?? $settingsRaw['dkim_selector'] ?? 'souqpoint')) ?: 'souqpoint';
        $provider = (string) ($input['provider'] ?? $settingsRaw['provider'] ?? 'resend');
        $dns = souq_email_verify_domain_dns($domain, $selector, $provider);

        $stCheck = $pdo->prepare('SELECT store_id FROM email_center_settings WHERE store_id = ? LIMIT 1');
        $stCheck->execute([$storeId]);
        if ($stCheck->fetchColumn()) {
            $pdo->prepare('UPDATE email_center_settings SET sending_domain=?, dkim_selector=?, spf_status=?, dkim_status=?, dmarc_status=?, dns_checked_at=?, updated_at=? WHERE store_id=?')
                ->execute([$dns['domain'], $selector, $dns['spf']['status'], $dns['dkim']['status'], $dns['dmarc']['status'], $dns['checked_at'], $now, $storeId]);
        }
        return souq_email_json(200, ['ok' => true, 'data' => $dns]);
    }

    if ($uri === '/email-center/settings/test-connection' && $method === 'POST') {
        if (!souq_email_can_manage_settings($actorRole)) {
            return souq_email_json(403, ['ok' => false, 'message' => 'Insufficient permissions.', 'message_ar' => 'صلاحيات غير كافية.']);
        }
        $check = souq_email_provider_verify_connection($settingsRaw);
        return souq_email_json($check['ok'] ? 200 : 422, $check);
    }

    if ($uri === '/email-center/settings/send-test' && $method === 'POST') {
        if (!souq_email_can_manage_settings($actorRole)) {
            return souq_email_json(403, ['ok' => false, 'message' => 'Insufficient permissions.', 'message_ar' => 'صلاحيات غير كافية.']);
        }
        $toEmail = trim((string) ($input['email'] ?? ''));
        $lang = in_array($input['language'] ?? 'ar', ['ar', 'en'], true) ? (string) $input['language'] : 'ar';
        $storeInfo = souq_email_get_store_info($pdo, $storeId);
        $subject = trim((string) ($input['subject'] ?? '')) ?: (
            $lang === 'ar'
                ? 'رسالة اختبار حقيقية من مركز البريد — ' . $storeInfo['name_ar']
                : 'Real Test Email from Email Center — ' . $storeInfo['name']
        );
        $body = trim((string) ($input['body'] ?? '')) ?: (
            $lang === 'ar'
                ? 'هذه رسالة اختبار حقيقية مرسلة عبر مزود خدمة البريد المرتبط بمتجر ' . $storeInfo['name_ar'] . ' على منصة سوق بوينت.'
                : 'This is a real test email sent through the configured email service provider for ' . $storeInfo['name'] . ' on Souq Point.'
        );

        $res = souq_email_dispatch_single($pdo, $storeId, [
            'recipient_email' => $toEmail,
            'customer_name' => 'Test Recipient',
            'email_type' => 'test',
            'audience_role' => 'merchant',
            'language' => $lang,
            'subject' => $subject,
            'body' => $body,
            'created_by' => $actorName,
        ]);

        return souq_email_json(200, ['ok' => $res['status'] === 'sent', 'data' => $res]);
    }

    return souq_email_json(404, ['ok' => false, 'message' => 'Email Center endpoint not found.']);
}
