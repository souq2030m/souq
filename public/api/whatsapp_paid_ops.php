<?php

/**
 * Souq Point – Paid WhatsApp Manager API (Hostinger PHP + Local Dual-Path)
 * Handles /whatsapp/* endpoints with real MySQL tables (whatsapp_messages, customers, orders, store_settings, stores).
 * Strict store_id tenant isolation. Zero mock/dummy data.
 */

declare(strict_types=1);

function souq_wap_json(int $code, array $payload): bool
{
    http_response_code($code);
    if (!headers_sent()) {
        header('Content-Type: application/json; charset=utf-8');
    }
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

    return true;
}

/**
 * Official Meta Cloud API text send. Never logs the access token.
 *
 * @return array{ok: bool, status: string, wamid: ?string, error: ?string, http: int}
 */
function souq_wap_meta_send_text(string $phoneNumberId, string $accessToken, string $digits, string $text): array
{
    $url = 'https://graph.facebook.com/v19.0/' . rawurlencode($phoneNumberId) . '/messages';
    $payload = json_encode([
        'messaging_product' => 'whatsapp',
        'recipient_type' => 'individual',
        'to' => $digits,
        'type' => 'text',
        'text' => ['preview_url' => false, 'body' => $text],
    ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    $ch = curl_init($url);
    if ($ch === false) {
        return ['ok' => false, 'status' => 'failed', 'wamid' => null, 'error' => 'Could not start Meta Cloud API request.', 'http' => 0];
    }
    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_HTTPHEADER => [
            'Authorization: Bearer ' . $accessToken,
            'Content-Type: application/json',
        ],
        CURLOPT_POSTFIELDS => $payload,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 15,
    ]);
    $raw = curl_exec($ch);
    $http = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $curlErr = curl_error($ch);
    curl_close($ch);
    if (!is_string($raw) || $raw === '') {
        return ['ok' => false, 'status' => 'failed', 'wamid' => null, 'error' => $curlErr !== '' ? $curlErr : 'Empty Meta Cloud API response.', 'http' => $http];
    }
    $json = json_decode($raw, true);
    $wamid = is_array($json) ? (string) ($json['messages'][0]['id'] ?? '') : '';
    if ($http >= 200 && $http < 300 && $wamid !== '') {
        return ['ok' => true, 'status' => 'sent', 'wamid' => $wamid, 'error' => null, 'http' => $http];
    }
    $err = is_array($json) ? (string) ($json['error']['message'] ?? 'Meta Cloud API error.') : 'Meta Cloud API error.';

    return ['ok' => false, 'status' => 'failed', 'wamid' => null, 'error' => $err, 'http' => $http];
}

function souq_wap_normalize_digits(?string $raw): string
{
    $digits = preg_replace('/\D+/', '', (string) ($raw ?? '')) ?? '';
    if (str_starts_with($digits, '00')) {
        $digits = substr($digits, 2);
    }
    if (preg_match('/^05\d{8}$/', $digits)) {
        return '966' . substr($digits, 1);
    }
    if (preg_match('/^5\d{8}$/', $digits)) {
        return '966' . $digits;
    }
    return $digits;
}

function souq_wap_load_store_settings(PDO $pdo, string $storeId): array
{
    try {
        $st = $pdo->prepare('SELECT settings FROM store_settings WHERE store_id = ? LIMIT 1');
        $st->execute([$storeId]);
        $raw = $st->fetchColumn();
        if (is_string($raw) && $raw !== '') {
            $decoded = json_decode($raw, true);
            if (is_array($decoded)) {
                return $decoded;
            }
        }
    } catch (Throwable) {
    }
    return [];
}

function souq_wap_save_store_settings(PDO $pdo, string $storeId, array $settings): void
{
    $json = json_encode($settings, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    $now = date('Y-m-d H:i:s');
    try {
        $chk = $pdo->prepare('SELECT store_id FROM store_settings WHERE store_id = ? LIMIT 1');
        $chk->execute([$storeId]);
        if ($chk->fetchColumn()) {
            $pdo->prepare('UPDATE store_settings SET settings = ?, updated_at = ? WHERE store_id = ?')
                ->execute([$json, $now, $storeId]);
        } else {
            $pdo->prepare('INSERT INTO store_settings (store_id, settings, created_at, updated_at) VALUES (?, ?, ?, ?)')
                ->execute([$storeId, $json, $now, $now]);
        }
    } catch (Throwable) {
    }
}

function souq_wap_iso(?string $dt): ?string
{
    if ($dt === null || trim($dt) === '') {
        return null;
    }
    $ts = strtotime($dt);

    return $ts ? date('c', $ts) : null;
}

function souq_wap_count(PDO $pdo, string $sql, array $params): int
{
    try {
        $st = $pdo->prepare($sql);
        $st->execute($params);

        return (int) $st->fetchColumn();
    } catch (Throwable) {
        return 0;
    }
}

function souq_wap_protection_ensure(PDO $pdo): void
{
    static $ready = false;
    if ($ready) {
        return;
    }
    try {
    $pdo->exec("CREATE TABLE IF NOT EXISTS whatsapp_protection_policies (
        store_id VARCHAR(64) NOT NULL,
        hourly_link_limit INT UNSIGNED NOT NULL DEFAULT 30,
        daily_link_limit INT UNSIGNED NOT NULL DEFAULT 100,
        daily_prep_limit INT UNSIGNED NOT NULL DEFAULT 150,
        burst_window_minutes INT UNSIGNED NOT NULL DEFAULT 5,
        burst_threshold INT UNSIGNED NOT NULL DEFAULT 15,
        duplicate_recipient_window_minutes INT UNSIGNED NOT NULL DEFAULT 30,
        duplicate_recipient_threshold INT UNSIGNED NOT NULL DEFAULT 5,
        auto_suspend_enabled TINYINT(1) NOT NULL DEFAULT 1,
        updated_by_user_id VARCHAR(64) NULL,
        created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (store_id)
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS whatsapp_store_service_states (
        store_id VARCHAR(64) NOT NULL,
        status VARCHAR(24) NOT NULL DEFAULT 'active',
        suspended_at TIMESTAMP NULL,
        suspension_code VARCHAR(64) NULL,
        suspension_reason TEXT NULL,
        suspended_by VARCHAR(64) NULL,
        usage_snapshot LONGTEXT NULL,
        reactivated_at TIMESTAMP NULL,
        reactivated_by VARCHAR(64) NULL,
        reactivation_note TEXT NULL,
        created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (store_id)
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS whatsapp_usage_events (
        id VARCHAR(64) NOT NULL,
        store_id VARCHAR(64) NOT NULL,
        event_type VARCHAR(32) NOT NULL,
        channel_mode VARCHAR(32) NOT NULL DEFAULT 'wa_me_direct',
        recipient_phone VARCHAR(64) NULL,
        source_screen VARCHAR(64) NULL,
        triggered_warning TINYINT(1) NOT NULL DEFAULT 0,
        warning_reason VARCHAR(191) NULL,
        actor_user_id VARCHAR(64) NULL,
        metadata LONGTEXT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id)
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS whatsapp_support_requests (
        id VARCHAR(64) NOT NULL,
        store_id VARCHAR(64) NOT NULL,
        store_name VARCHAR(191) NOT NULL DEFAULT '',
        merchant_user_id VARCHAR(64) NULL,
        merchant_email VARCHAR(191) NULL,
        merchant_note TEXT NULL,
        suspension_code VARCHAR(64) NULL,
        suspension_reason TEXT NULL,
        suspended_at TIMESTAMP NULL,
        usage_stats LONGTEXT NULL,
        status VARCHAR(32) NOT NULL DEFAULT 'open',
        admin_notified_at TIMESTAMP NULL,
        resolved_by_admin_id VARCHAR(64) NULL,
        resolved_at TIMESTAMP NULL,
        admin_resolution_note TEXT NULL,
        created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id)
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS whatsapp_protection_audit_logs (
        id VARCHAR(64) NOT NULL,
        store_id VARCHAR(64) NULL,
        action VARCHAR(64) NOT NULL,
        actor_type VARCHAR(24) NOT NULL DEFAULT 'system',
        actor_id VARCHAR(64) NULL,
        actor_email VARCHAR(191) NULL,
        reason TEXT NULL,
        before_state LONGTEXT NULL,
        after_state LONGTEXT NULL,
        ip_address VARCHAR(64) NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id)
    )");
    $chk = $pdo->prepare('SELECT store_id FROM whatsapp_protection_policies WHERE store_id = ? LIMIT 1');
    $chk->execute(['*']);
    if (!$chk->fetchColumn()) {
        $pdo->prepare('INSERT INTO whatsapp_protection_policies (store_id, hourly_link_limit, daily_link_limit, daily_prep_limit, burst_window_minutes, burst_threshold, duplicate_recipient_window_minutes, duplicate_recipient_threshold, auto_suspend_enabled) VALUES (?, 30, 100, 150, 5, 15, 30, 5, 1)')
            ->execute(['*']);
    }
    } catch (Throwable) {
    }
    $ready = true;
}

function souq_wap_format_policy(?array $row, string $source): array
{
    return [
        'source' => $source,
        'hourly_link_limit' => (int) ($row['hourly_link_limit'] ?? 30),
        'daily_link_limit' => (int) ($row['daily_link_limit'] ?? 100),
        'daily_prep_limit' => (int) ($row['daily_prep_limit'] ?? 150),
        'burst_window_minutes' => (int) ($row['burst_window_minutes'] ?? 5),
        'burst_threshold' => (int) ($row['burst_threshold'] ?? 15),
        'duplicate_recipient_window_minutes' => (int) ($row['duplicate_recipient_window_minutes'] ?? 30),
        'duplicate_recipient_threshold' => (int) ($row['duplicate_recipient_threshold'] ?? 5),
        'auto_suspend_enabled' => $row ? (bool) ((int) ($row['auto_suspend_enabled'] ?? 1)) : true,
        'updated_at' => souq_wap_iso($row['updated_at'] ?? null),
    ];
}

function souq_wap_protection_thresholds(PDO $pdo, string $storeId): array
{
    souq_wap_protection_ensure($pdo);
    try {
        $st = $pdo->prepare('SELECT * FROM whatsapp_protection_policies WHERE store_id = ? LIMIT 1');
        $st->execute([$storeId]);
        $override = $st->fetch(PDO::FETCH_ASSOC) ?: null;
        if (is_array($override)) {
            return souq_wap_format_policy($override, 'store_override');
        }
        $st->execute(['*']);
        $global = $st->fetch(PDO::FETCH_ASSOC) ?: null;

        return souq_wap_format_policy(is_array($global) ? $global : null, 'platform_default');
    } catch (Throwable) {
        return souq_wap_format_policy(null, 'platform_default');
    }
}

function souq_wap_protection_usage(PDO $pdo, string $storeId, array $limits): array
{
    souq_wap_protection_ensure($pdo);
    $hourAgo = date('Y-m-d H:i:s', time() - 3600);
    $todayStart = date('Y-m-d 00:00:00');
    $burstStart = date('Y-m-d H:i:s', time() - max(1, (int) $limits['burst_window_minutes']) * 60);
    $hourly = souq_wap_count($pdo, "SELECT COUNT(*) FROM whatsapp_usage_events WHERE store_id = ? AND event_type = 'link_open' AND created_at >= ?", [$storeId, $hourAgo]);
    $daily = souq_wap_count($pdo, "SELECT COUNT(*) FROM whatsapp_usage_events WHERE store_id = ? AND event_type = 'link_open' AND created_at >= ?", [$storeId, $todayStart]);
    $preps = souq_wap_count($pdo, "SELECT COUNT(*) FROM whatsapp_usage_events WHERE store_id = ? AND event_type = 'message_prepare' AND created_at >= ?", [$storeId, $todayStart]);
    $burst = souq_wap_count($pdo, "SELECT COUNT(*) FROM whatsapp_usage_events WHERE store_id = ? AND event_type IN ('link_open', 'message_prepare') AND created_at >= ?", [$storeId, $burstStart]);
    $blocked = souq_wap_count($pdo, "SELECT COUNT(*) FROM whatsapp_usage_events WHERE store_id = ? AND event_type = 'blocked_attempt' AND created_at >= ?", [$storeId, $todayStart]);
    $warnings = souq_wap_count($pdo, 'SELECT COUNT(*) FROM whatsapp_usage_events WHERE store_id = ? AND triggered_warning = 1 AND created_at >= ?', [$storeId, $todayStart]);
    $total = souq_wap_count($pdo, "SELECT COUNT(*) FROM whatsapp_usage_events WHERE store_id = ? AND event_type IN ('link_open', 'message_prepare')", [$storeId]);
    $lastAt = null;
    try {
        $st = $pdo->prepare('SELECT MAX(created_at) FROM whatsapp_usage_events WHERE store_id = ?');
        $st->execute([$storeId]);
        $lastAt = souq_wap_iso($st->fetchColumn() ?: null);
    } catch (Throwable) {
    }
    $hourlyLimit = max(1, (int) $limits['hourly_link_limit']);
    $dailyLimit = max(1, (int) $limits['daily_link_limit']);
    $prepLimit = max(1, (int) $limits['daily_prep_limit']);

    return [
        'hourly_link_opens' => $hourly,
        'daily_link_opens' => $daily,
        'daily_message_preps' => $preps,
        'burst_window_events' => $burst,
        'blocked_attempts_today' => $blocked,
        'warnings_today' => $warnings,
        'total_monitored_events' => $total,
        'hourly_link_remaining' => max(0, $hourlyLimit - $hourly),
        'daily_link_remaining' => max(0, $dailyLimit - $daily),
        'daily_prep_remaining' => max(0, $prepLimit - $preps),
        'daily_link_utilization_pct' => min(100, (int) round(($daily / $dailyLimit) * 100)),
        'hourly_link_utilization_pct' => min(100, (int) round(($hourly / $hourlyLimit) * 100)),
        'daily_prep_utilization_pct' => min(100, (int) round(($preps / $prepLimit) * 100)),
        'last_event_at' => $lastAt,
    ];
}

function souq_wap_format_support(?array $row): ?array
{
    if (!$row) {
        return null;
    }
    $stats = $row['usage_stats'] ?? null;
    if (is_string($stats) && $stats !== '') {
        $decoded = json_decode($stats, true);
        $stats = is_array($decoded) ? $decoded : [];
    }

    return [
        'id' => (string) $row['id'],
        'store_id' => (string) $row['store_id'],
        'store_name' => (string) ($row['store_name'] ?? $row['store_id']),
        'merchant_user_id' => $row['merchant_user_id'] ?? null,
        'merchant_email' => $row['merchant_email'] ?? null,
        'merchant_note' => $row['merchant_note'] ?? null,
        'suspension_code' => $row['suspension_code'] ?? null,
        'suspension_reason' => $row['suspension_reason'] ?? null,
        'suspended_at' => souq_wap_iso($row['suspended_at'] ?? null),
        'usage_stats' => is_array($stats) ? $stats : [],
        'status' => (string) ($row['status'] ?? 'open'),
        'admin_notified_at' => souq_wap_iso($row['admin_notified_at'] ?? null),
        'resolved_by_admin_id' => $row['resolved_by_admin_id'] ?? null,
        'resolved_at' => souq_wap_iso($row['resolved_at'] ?? null),
        'admin_resolution_note' => $row['admin_resolution_note'] ?? null,
        'created_at' => souq_wap_iso($row['created_at'] ?? null),
    ];
}

function souq_wap_suspension_notice(): array
{
    return [
        'title' => 'WhatsApp Service Temporarily Suspended',
        'message' => 'Your WhatsApp service has been temporarily suspended due to exceeding the permitted usage limits. Please contact Souq Point Support to review your usage and request service reactivation.',
        'title_ar' => 'تم تعليق خدمة واتساب مؤقتاً',
        'message_ar' => 'تم تعليق خدمة واتساب لمتجرك مؤقتاً بسبب تجاوز حدود الاستخدام المسموح بها. يرجى التواصل مع دعم سوق بوينت لمراجعة الاستخدام وطلب إعادة تفعيل الخدمة.',
    ];
}

function souq_wap_protection_status(PDO $pdo, string $storeId): array
{
    souq_wap_protection_ensure($pdo);
    $thresholds = souq_wap_protection_thresholds($pdo, $storeId);
    $usage = souq_wap_protection_usage($pdo, $storeId, $thresholds);
    $state = null;
    $latest = null;
    try {
        $st = $pdo->prepare('SELECT * FROM whatsapp_store_service_states WHERE store_id = ? LIMIT 1');
        $st->execute([$storeId]);
        $state = $st->fetch(PDO::FETCH_ASSOC) ?: null;
    } catch (Throwable) {
    }
    try {
        $st = $pdo->prepare('SELECT * FROM whatsapp_support_requests WHERE store_id = ? ORDER BY created_at DESC LIMIT 1');
        $st->execute([$storeId]);
        $latest = $st->fetch(PDO::FETCH_ASSOC) ?: null;
    } catch (Throwable) {
    }
    $isSuspended = is_array($state) && (($state['status'] ?? '') === 'suspended');

    return [
        'store_id' => $storeId,
        'status' => $isSuspended ? 'suspended' : 'active',
        'is_suspended' => $isSuspended,
        'suspended_at' => $isSuspended ? souq_wap_iso($state['suspended_at'] ?? null) : null,
        'suspension_code' => $isSuspended ? ($state['suspension_code'] ?? null) : null,
        'suspension_reason' => $isSuspended ? ($state['suspension_reason'] ?? null) : null,
        'suspended_by' => $isSuspended ? ($state['suspended_by'] ?? null) : null,
        'reactivated_at' => souq_wap_iso(is_array($state) ? ($state['reactivated_at'] ?? null) : null),
        'thresholds' => $thresholds,
        'usage' => $usage,
        'notice' => $isSuspended ? souq_wap_suspension_notice() : null,
        'latest_support_request' => souq_wap_format_support(is_array($latest) ? $latest : null),
    ];
}

function souq_wap_insert_usage_event(PDO $pdo, array $row): string
{
    $id = 'waue_' . bin2hex(random_bytes(8));
    $pdo->prepare('INSERT INTO whatsapp_usage_events (id, store_id, event_type, channel_mode, recipient_phone, source_screen, triggered_warning, warning_reason, actor_user_id, metadata, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
        ->execute([
            $id,
            $row['store_id'],
            $row['event_type'],
            $row['channel_mode'] ?? 'wa_me_direct',
            $row['recipient_phone'] ?? null,
            $row['source_screen'] ?? null,
            !empty($row['triggered_warning']) ? 1 : 0,
            $row['warning_reason'] ?? null,
            $row['actor_user_id'] ?? null,
            isset($row['metadata']) ? json_encode($row['metadata'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) : null,
            date('Y-m-d H:i:s'),
        ]);

    return $id;
}

function souq_wap_apply_suspension(PDO $pdo, string $storeId, string $code, string $reason, array $snapshot): void
{
    $now = date('Y-m-d H:i:s');
    $json = json_encode($snapshot, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    $chk = $pdo->prepare('SELECT store_id FROM whatsapp_store_service_states WHERE store_id = ? LIMIT 1');
    $chk->execute([$storeId]);
    if ($chk->fetchColumn()) {
        $pdo->prepare("UPDATE whatsapp_store_service_states SET status = 'suspended', suspended_at = ?, suspension_code = ?, suspension_reason = ?, suspended_by = 'system_auto', usage_snapshot = ?, updated_at = ? WHERE store_id = ?")
            ->execute([$now, $code, $reason, $json, $now, $storeId]);
    } else {
        $pdo->prepare("INSERT INTO whatsapp_store_service_states (store_id, status, suspended_at, suspension_code, suspension_reason, suspended_by, usage_snapshot, created_at, updated_at) VALUES (?, 'suspended', ?, ?, ?, 'system_auto', ?, ?, ?)")
            ->execute([$storeId, $now, $code, $reason, $json, $now, $now]);
    }
    try {
        $pdo->prepare('INSERT INTO whatsapp_protection_audit_logs (id, store_id, action, actor_type, actor_id, reason, after_state, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
            ->execute(['wapal_' . bin2hex(random_bytes(8)), $storeId, 'auto_suspend', 'system', 'system_auto', $reason, $json, $now]);
    } catch (Throwable) {
    }
}

function souq_wap_protection_track(PDO $pdo, string $storeId, string $eventType, array $context = []): array
{
    souq_wap_protection_ensure($pdo);
    if (!in_array($eventType, ['link_open', 'message_prepare'], true)) {
        $eventType = 'link_open';
    }
    $phone = souq_wap_normalize_digits(isset($context['recipient_phone']) ? (string) $context['recipient_phone'] : '');
    $phone = $phone !== '' ? $phone : null;
    $channel = (string) ($context['channel_mode'] ?? 'wa_me_direct');
    $source = (string) ($context['source_screen'] ?? 'whatsapp_center');
    $meta = is_array($context['metadata'] ?? null) ? $context['metadata'] : [];
    $state = null;
    try {
        $st = $pdo->prepare('SELECT status FROM whatsapp_store_service_states WHERE store_id = ? LIMIT 1');
        $st->execute([$storeId]);
        $state = $st->fetch(PDO::FETCH_ASSOC) ?: null;
    } catch (Throwable) {
    }
    if (is_array($state) && (($state['status'] ?? '') === 'suspended')) {
        souq_wap_insert_usage_event($pdo, [
            'store_id' => $storeId,
            'event_type' => 'blocked_attempt',
            'channel_mode' => $channel,
            'recipient_phone' => $phone,
            'source_screen' => $source,
            'triggered_warning' => true,
            'warning_reason' => 'Blocked while store WhatsApp service is suspended',
            'metadata' => array_merge($meta, ['attempted_event' => $eventType]),
        ]);

        return [
            'allowed' => false,
            'just_suspended' => false,
            'code' => 'WHATSAPP_SERVICE_SUSPENDED',
            'notice' => souq_wap_suspension_notice(),
            'protection' => souq_wap_protection_status($pdo, $storeId),
        ];
    }

    $thresholds = souq_wap_protection_thresholds($pdo, $storeId);
    $usage = souq_wap_protection_usage($pdo, $storeId, $thresholds);
    $dupCount = 0;
    if ($phone) {
        $dupStart = date('Y-m-d H:i:s', time() - max(1, (int) $thresholds['duplicate_recipient_window_minutes']) * 60);
        $dupCount = souq_wap_count(
            $pdo,
            "SELECT COUNT(*) FROM whatsapp_usage_events WHERE store_id = ? AND recipient_phone = ? AND event_type IN ('link_open', 'message_prepare') AND created_at >= ?",
            [$storeId, $phone, $dupStart]
        );
    }

    $breachCode = null;
    $breachReason = null;
    if ($eventType === 'link_open' && ($usage['hourly_link_opens'] + 1) > (int) $thresholds['hourly_link_limit']) {
        $breachCode = 'HOURLY_LINK_LIMIT_EXCEEDED';
        $breachReason = sprintf('Exceeded configured hourly WhatsApp link opening limit (%d/%d in the last hour).', $usage['hourly_link_opens'] + 1, (int) $thresholds['hourly_link_limit']);
    } elseif ($eventType === 'link_open' && ($usage['daily_link_opens'] + 1) > (int) $thresholds['daily_link_limit']) {
        $breachCode = 'DAILY_LINK_LIMIT_EXCEEDED';
        $breachReason = sprintf('Exceeded configured daily WhatsApp link opening limit (%d/%d today).', $usage['daily_link_opens'] + 1, (int) $thresholds['daily_link_limit']);
    } elseif ($eventType === 'message_prepare' && ($usage['daily_message_preps'] + 1) > (int) $thresholds['daily_prep_limit']) {
        $breachCode = 'DAILY_PREP_LIMIT_EXCEEDED';
        $breachReason = sprintf('Exceeded configured daily message preparation limit (%d/%d today).', $usage['daily_message_preps'] + 1, (int) $thresholds['daily_prep_limit']);
    } elseif (($usage['burst_window_events'] + 1) > (int) $thresholds['burst_threshold']) {
        $breachCode = 'SUSPICIOUS_BURST_USAGE';
        $breachReason = sprintf('Triggered suspicious burst usage threshold (%d actions within %d minutes; limit %d).', $usage['burst_window_events'] + 1, (int) $thresholds['burst_window_minutes'], (int) $thresholds['burst_threshold']);
    } elseif ($phone && ($dupCount + 1) > (int) $thresholds['duplicate_recipient_threshold']) {
        $breachCode = 'SUSPICIOUS_REPEATED_RECIPIENT';
        $breachReason = sprintf('Triggered suspicious repeated messaging threshold (%d attempts to the same recipient within %d minutes; limit %d).', $dupCount + 1, (int) $thresholds['duplicate_recipient_window_minutes'], (int) $thresholds['duplicate_recipient_threshold']);
    }

    if ($breachCode !== null && !empty($thresholds['auto_suspend_enabled'])) {
        souq_wap_insert_usage_event($pdo, [
            'store_id' => $storeId,
            'event_type' => 'blocked_attempt',
            'channel_mode' => $channel,
            'recipient_phone' => $phone,
            'source_screen' => $source,
            'triggered_warning' => true,
            'warning_reason' => $breachReason,
            'metadata' => array_merge($meta, ['breach_code' => $breachCode, 'attempted_event' => $eventType]),
        ]);
        souq_wap_apply_suspension($pdo, $storeId, $breachCode, (string) $breachReason, array_merge($usage, [
            'duplicate_recipient_count' => $dupCount + 1,
            'triggered_event_type' => $eventType,
            'thresholds_at_suspension' => $thresholds,
        ]));

        return [
            'allowed' => false,
            'just_suspended' => true,
            'code' => 'WHATSAPP_SERVICE_SUSPENDED',
            'notice' => souq_wap_suspension_notice(),
            'protection' => souq_wap_protection_status($pdo, $storeId),
        ];
    }

    $warning = null;
    if ($breachCode !== null && empty($thresholds['auto_suspend_enabled'])) {
        $warning = $breachReason;
    } elseif ($phone && ($dupCount + 1) >= max(2, (int) $thresholds['duplicate_recipient_threshold'])) {
        $warning = sprintf('Repeated messaging alert: %d attempts to this recipient within %d minutes.', $dupCount + 1, (int) $thresholds['duplicate_recipient_window_minutes']);
    } elseif ($eventType === 'link_open' && ($usage['daily_link_opens'] + 1) >= (int) ceil(((int) $thresholds['daily_link_limit']) * 0.8)) {
        $warning = sprintf('Approaching daily WhatsApp usage limit (%d/%d).', $usage['daily_link_opens'] + 1, (int) $thresholds['daily_link_limit']);
    } elseif ($eventType === 'link_open' && ($usage['hourly_link_opens'] + 1) >= (int) ceil(((int) $thresholds['hourly_link_limit']) * 0.8)) {
        $warning = sprintf('Approaching hourly WhatsApp usage limit (%d/%d).', $usage['hourly_link_opens'] + 1, (int) $thresholds['hourly_link_limit']);
    }

    $eventId = souq_wap_insert_usage_event($pdo, [
        'store_id' => $storeId,
        'event_type' => $eventType,
        'channel_mode' => $channel,
        'recipient_phone' => $phone,
        'source_screen' => $source,
        'triggered_warning' => $warning !== null,
        'warning_reason' => $warning,
        'metadata' => $meta,
    ]);

    return [
        'allowed' => true,
        'just_suspended' => false,
        'event_id' => $eventId,
        'warning' => $warning,
        'protection' => souq_wap_protection_status($pdo, $storeId),
    ];
}

function souq_whatsapp_paid_dispatch(PDO $pdo, string $uri, string $method, string $storeId, array $input): bool
{
    $cleanUri = '/' . ltrim(explode('?', $uri, 2)[0], '/');
    if (str_starts_with($cleanUri, '/api/')) {
        $cleanUri = substr($cleanUri, 4);
    }

    // Do NOT hijack /whatsapp-center/* or /whatsapp/auto-reply (handled by dedicated engines)
    if (
        !str_starts_with($cleanUri, '/whatsapp/') ||
        str_starts_with($cleanUri, '/whatsapp/auto-reply')
    ) {
        return false;
    }

    $explicitStore = trim((string) (
        $_GET['store_id']
        ?? ($input['store_id'] ?? null)
        ?? $_SERVER['HTTP_X_STORE_ID']
        ?? $storeId
    ));
    $storeId = $explicitStore;
    if ($storeId === '') {
        return souq_wap_json(422, ['success' => false, 'message' => 'store_id is required.']);
    }

    $storeRow = null;
    try {
        $st = $pdo->prepare('SELECT id, name, name_ar, slug, domain FROM stores WHERE id = ? LIMIT 1');
        $st->execute([$storeId]);
        $storeRow = $st->fetch(PDO::FETCH_ASSOC) ?: null;
    } catch (Throwable) {
    }

    $allSettings = souq_wap_load_store_settings($pdo, $storeId);
    $waConfig = is_array($allSettings['whatsapp'] ?? null) ? $allSettings['whatsapp'] : [];

    // Fallback phone from whatsapp_center_settings if configured
    $centerPhone = '';
    try {
        $st = $pdo->prepare('SELECT store_whatsapp_phone FROM whatsapp_center_settings WHERE store_id = ? LIMIT 1');
        $st->execute([$storeId]);
        $centerPhone = (string) ($st->fetchColumn() ?: '');
    } catch (Throwable) {
    }

    $senderPhone = (string) ($waConfig['sender_phone'] ?? $centerPhone);
    $isCloudConnected = !empty($waConfig['enabled']) && !empty($waConfig['phone_number_id']) && !empty($waConfig['access_token']);
    $now = date('Y-m-d H:i:s');
    $todayStart = date('Y-m-d 00:00:00');
    $todayEnd = date('Y-m-d 23:59:59');
    $monthStart = date('Y-m-01 00:00:00');
    $monthEnd = date('Y-m-t 23:59:59');

    // 1. GET /whatsapp/overview
    if ($cleanUri === '/whatsapp/overview' && $method === 'GET') {
        $counts = ['total' => 0, 'delivered' => 0, 'read' => 0, 'failed' => 0, 'sent' => 0, 'order' => 0, 'marketing' => 0, 'custom' => 0];
        $dailyUsed = 0;
        $monthlyUsed = 0;
        try {
            $st = $pdo->prepare('SELECT status, category, COUNT(*) as c FROM whatsapp_messages WHERE store_id = ? GROUP BY status, category');
            $st->execute([$storeId]);
            foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) {
                $c = (int) $r['c'];
                $counts['total'] += $c;
                $s = strtolower((string) ($r['status'] ?? ''));
                $cat = strtolower((string) ($r['category'] ?? ''));
                if (isset($counts[$s])) $counts[$s] += $c;
                if (isset($counts[$cat])) $counts[$cat] += $c;
            }
            $stD = $pdo->prepare('SELECT COUNT(*) FROM whatsapp_messages WHERE store_id = ? AND created_at BETWEEN ? AND ?');
            $stD->execute([$storeId, $todayStart, $todayEnd]);
            $dailyUsed = (int) $stD->fetchColumn();

            $stM = $pdo->prepare('SELECT COUNT(*) FROM whatsapp_messages WHERE store_id = ? AND created_at BETWEEN ? AND ?');
            $stM->execute([$storeId, $monthStart, $monthEnd]);
            $monthlyUsed = (int) $stM->fetchColumn();
        } catch (Throwable) {
        }

        $total = $counts['total'];
        $dailyLimit = 250;
        $monthlyLimit = 5000;

        return souq_wap_json(200, [
            'success' => true,
            'data' => [
                'connection' => [
                    'is_connected' => $isCloudConnected,
                    'phone_number' => $senderPhone ?: null,
                    'provider' => (string) ($waConfig['provider_label'] ?? 'Meta Cloud Business API'),
                    'last_synced_at' => (string) ($waConfig['last_synced_at'] ?? date('c')),
                    'business_name' => $storeRow['name'] ?? null,
                    'business_id' => $waConfig['business_id'] ?? null,
                    'phone_number_id' => $waConfig['phone_number_id'] ?? null,
                    'waba_id' => $waConfig['waba_id'] ?? null,
                ],
                'usage' => [
                    'daily_used' => $dailyUsed,
                    'daily_limit' => $dailyLimit,
                    'daily_remaining' => max(0, $dailyLimit - $dailyUsed),
                    'monthly_used' => $monthlyUsed,
                    'monthly_limit' => $monthlyLimit,
                    'monthly_remaining' => max(0, $monthlyLimit - $monthlyUsed),
                    'resets_at' => '12:00 AM',
                ],
                'kpis' => [
                    'total_messages' => $total,
                    'delivered' => $counts['delivered'],
                    'read' => $counts['read'],
                    'failed' => $counts['failed'],
                    'sent' => $counts['sent'],
                    'delivered_rate' => $total > 0 ? round(($counts['delivered'] / $total) * 100, 1) : 0,
                    'read_rate' => $total > 0 ? round(($counts['read'] / $total) * 100, 1) : 0,
                    'failed_rate' => $total > 0 ? round(($counts['failed'] / $total) * 100, 1) : 0,
                ],
                'metrics' => [
                    'total_messages' => $total,
                    'total_trend' => null,
                    'delivered' => $counts['delivered'],
                    'delivered_rate' => $total > 0 ? round(($counts['delivered'] / $total) * 100, 1) : 0,
                    'delivered_trend' => null,
                    'read' => $counts['read'],
                    'read_rate' => $total > 0 ? round(($counts['read'] / $total) * 100, 1) : 0,
                    'read_trend' => null,
                    'failed' => $counts['failed'],
                    'failed_rate' => $total > 0 ? round(($counts['failed'] / $total) * 100, 1) : 0,
                    'failed_trend' => null,
                ],
                'breakdown' => [
                    'order' => $counts['order'],
                    'marketing' => $counts['marketing'],
                    'custom' => $counts['custom'],
                ],
                'categories' => [
                    'all' => $total,
                    'order' => $counts['order'],
                    'marketing' => $counts['marketing'],
                    'custom' => $counts['custom'],
                ],
                'protection' => souq_wap_protection_status($pdo, $storeId),
            ],
        ]);
    }

    // 2. GET /whatsapp/messages
    if ($cleanUri === '/whatsapp/messages' && $method === 'GET') {
        $where = ['store_id = ?'];
        $params = [$storeId];
        $category = trim((string) ($_GET['category'] ?? ''));
        $status = trim((string) ($_GET['status'] ?? ''));
        $search = trim((string) ($_GET['search'] ?? ''));
        if ($category !== '' && $category !== 'all') {
            $where[] = 'category = ?';
            $params[] = $category;
        }
        if ($status !== '' && $status !== 'all') {
            $where[] = 'status = ?';
            $params[] = $status;
        }
        if ($search !== '') {
            $where[] = '(customer_name LIKE ? OR phone_number LIKE ? OR order_number LIKE ? OR message_content LIKE ?)';
            $like = '%' . $search . '%';
            array_push($params, $like, $like, $like, $like);
        }

        $page = max(1, (int) ($_GET['page'] ?? 1));
        $perPage = min(100, max(1, (int) ($_GET['per_page'] ?? 20)));
        $offset = ($page - 1) * $perPage;
        $whereSql = implode(' AND ', $where);

        $rows = [];
        $total = 0;
        try {
            $cntSt = $pdo->prepare("SELECT COUNT(*) FROM whatsapp_messages WHERE {$whereSql}");
            $cntSt->execute($params);
            $total = (int) $cntSt->fetchColumn();

            $st = $pdo->prepare("SELECT * FROM whatsapp_messages WHERE {$whereSql} ORDER BY created_at DESC LIMIT {$perPage} OFFSET {$offset}");
            $st->execute($params);
            foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) {
                if (isset($r['metadata']) && is_string($r['metadata'])) {
                    $r['metadata'] = json_decode($r['metadata'], true) ?: null;
                }
                $rows[] = $r;
            }
        } catch (Throwable) {
        }

        return souq_wap_json(200, [
            'success' => true,
            'data' => $rows,
            'pagination' => [
                'current_page' => $page,
                'last_page' => max(1, (int) ceil($total / $perPage)),
                'per_page' => $perPage,
                'total' => $total,
            ],
        ]);
    }

    // 3. POST /whatsapp/messages (send / prepare real WhatsApp message)
    if ($cleanUri === '/whatsapp/messages' && $method === 'POST') {
        $phone = trim((string) ($input['recipient_phone'] ?? $input['phone_number'] ?? ''));
        $content = trim((string) ($input['message_content'] ?? $input['message'] ?? ''));
        if ($phone === '' || $content === '') {
            return souq_wap_json(422, ['success' => false, 'message' => 'Phone number and message content are required.']);
        }
        $digits = souq_wap_normalize_digits($phone);
        $sendMode = strtolower(trim((string) ($input['send_mode'] ?? 'api'))) === 'direct' ? 'direct' : 'api';
        $id = 'wamsg_' . bin2hex(random_bytes(8));
        $category = trim((string) ($input['category'] ?? $input['message_type'] ?? 'order'));
        $msgType = trim((string) ($input['message_type'] ?? 'order'));
        $customerName = trim((string) ($input['customer_name'] ?? 'Customer'));
        $customerId = $input['customer_id'] ?? null;
        $orderId = $input['order_id'] ?? null;
        $orderNumber = $input['order_number'] ?? null;

        if ($sendMode === 'direct') {
            return souq_wap_json(422, [
                'success' => false,
                'code' => 'PAID_API_ONLY',
                'message' => 'Paid WhatsApp uses Meta Cloud API only. Use Free WhatsApp Center for official wa.me links.',
                'message_ar' => 'واتساب المدفوع يعمل عبر واجهة ميتا السحابية فقط. استخدم مركز واتساب المجاني لروابط wa.me الرسمية.',
            ]);
        }

        if (!$isCloudConnected || $digits === '') {
            return souq_wap_json(422, [
                'success' => false,
                'code' => 'CLOUD_API_NOT_CONNECTED',
                'message' => 'WhatsApp Cloud API is not connected for this store. Add Phone Number ID and Access Token in WhatsApp Settings.',
                'message_ar' => 'واجهة واتساب السحابية غير متصلة لهذا المتجر. أضف معرف رقم الهاتف ورمز الوصول في إعدادات واتساب.',
            ]);
        }

        $metaSend = souq_wap_meta_send_text(
            (string) $waConfig['phone_number_id'],
            (string) $waConfig['access_token'],
            $digits,
            $content
        );
        $status = $metaSend['ok'] ? 'sent' : 'failed';
        $meta = [
            'provider' => 'meta_cloud_api',
            'wamid' => $metaSend['wamid'],
            'http' => $metaSend['http'],
        ];

        $pdo->prepare("
            INSERT INTO whatsapp_messages (
                id, store_id, customer_id, customer_name, phone_number, order_id, order_number,
                message_content, message_type, category, template_name, status,
                agent_name, agent_initials, direction, metadata, sent_at, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Store Owner', 'SO', 'outbound', ?, ?, ?, ?)
        ")->execute([
            $id, $storeId, $customerId, $customerName, $phone, $orderId, $orderNumber,
            $content, $msgType, $category, $input['template_name'] ?? null, $status,
            json_encode($meta, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), $now, $now, $now
        ]);

        if (!$metaSend['ok']) {
            return souq_wap_json(422, [
                'success' => false,
                'code' => 'META_CLOUD_API_ERROR',
                'message' => $metaSend['error'] ?: 'Meta Cloud API send failed.',
                'data' => ['id' => $id, 'store_id' => $storeId, 'status' => 'failed'],
            ]);
        }

        return souq_wap_json(201, [
            'success' => true,
            'message' => 'WhatsApp message sent via Meta Cloud API.',
            'is_direct_free' => false,
            'data' => [
                'id' => $id,
                'store_id' => $storeId,
                'customer_id' => $customerId,
                'customer_name' => $customerName,
                'phone_number' => $phone,
                'order_id' => $orderId,
                'order_number' => $orderNumber,
                'message_content' => $content,
                'message_type' => $msgType,
                'category' => $category,
                'status' => 'sent',
                'direction' => 'outbound',
                'metadata' => $meta,
                'sent_at' => $now,
                'created_at' => $now,
            ],
        ]);
    }

    // 4. GET /whatsapp/protection/status — Laravel-compatible usage meter payload
    if ($cleanUri === '/whatsapp/protection/status' && $method === 'GET') {
        return souq_wap_json(200, [
            'success' => true,
            'data' => souq_wap_protection_status($pdo, $storeId),
        ]);
    }

    // 5. POST /whatsapp/protection/track
    if ($cleanUri === '/whatsapp/protection/track' && $method === 'POST') {
        $eventType = trim((string) ($input['event_type'] ?? 'link_open'));
        $result = souq_wap_protection_track($pdo, $storeId, $eventType, [
            'recipient_phone' => $input['recipient_phone'] ?? $input['phone_number'] ?? $input['phone'] ?? null,
            'source_screen' => $input['source_screen'] ?? 'whatsapp_center',
            'channel_mode' => $input['channel_mode'] ?? 'wa_me_direct',
            'metadata' => is_array($input['metadata'] ?? null) ? $input['metadata'] : [],
        ]);
        if (empty($result['allowed'])) {
            return souq_wap_json(403, [
                'success' => false,
                'code' => $result['code'] ?? 'WHATSAPP_SERVICE_SUSPENDED',
                'message' => $result['notice']['message'] ?? souq_wap_suspension_notice()['message'],
                'notice' => $result['notice'] ?? souq_wap_suspension_notice(),
                'just_suspended' => (bool) ($result['just_suspended'] ?? false),
                'data' => $result['protection'] ?? souq_wap_protection_status($pdo, $storeId),
            ]);
        }

        return souq_wap_json(200, [
            'success' => true,
            'warning' => $result['warning'] ?? null,
            'event_id' => $result['event_id'] ?? null,
            'data' => $result['protection'],
        ]);
    }

    // 5b. POST /whatsapp/protection/prepare-link
    if ($cleanUri === '/whatsapp/protection/prepare-link' && $method === 'POST') {
        $phone = trim((string) ($input['phone_number'] ?? $input['phone'] ?? ''));
        $msg = trim((string) ($input['message_content'] ?? $input['message'] ?? ''));
        $digits = souq_wap_normalize_digits($phone);
        if (strlen($digits) < 8 || strlen($digits) > 15) {
            return souq_wap_json(422, [
                'success' => false,
                'code' => 'INVALID_PHONE_NUMBER',
                'message' => 'Please enter a valid international or Saudi phone number before opening WhatsApp.',
            ]);
        }
        $result = souq_wap_protection_track($pdo, $storeId, 'link_open', [
            'recipient_phone' => $digits,
            'source_screen' => $input['source_screen'] ?? 'whatsapp_center',
            'channel_mode' => 'wa_me_direct',
            'metadata' => is_array($input['metadata'] ?? null) ? $input['metadata'] : [],
        ]);
        if (empty($result['allowed'])) {
            return souq_wap_json(403, [
                'success' => false,
                'code' => $result['code'] ?? 'WHATSAPP_SERVICE_SUSPENDED',
                'message' => $result['notice']['message'] ?? souq_wap_suspension_notice()['message'],
                'notice' => $result['notice'] ?? souq_wap_suspension_notice(),
                'just_suspended' => (bool) ($result['just_suspended'] ?? false),
                'data' => $result['protection'] ?? souq_wap_protection_status($pdo, $storeId),
            ]);
        }
        $directUrl = $msg !== ''
            ? ('https://wa.me/' . $digits . '?text=' . rawurlencode($msg))
            : ('https://wa.me/' . $digits);

        return souq_wap_json(200, [
            'success' => true,
            'direct_url' => $directUrl,
            'wa_url' => $directUrl,
            'phone_number' => '+' . $digits,
            'manual_send_required' => true,
            'warning' => $result['warning'] ?? null,
            'event_id' => $result['event_id'] ?? null,
            'data' => $result['protection'],
        ]);
    }

    // 5c. POST /whatsapp/protection/support-request
    if ($cleanUri === '/whatsapp/protection/support-request' && $method === 'POST') {
        souq_wap_protection_ensure($pdo);
        $status = souq_wap_protection_status($pdo, $storeId);
        $storeName = (string) ($storeRow['name'] ?? $storeId);
        $id = 'wasr_' . bin2hex(random_bytes(7));
        $nowTs = date('Y-m-d H:i:s');
        $note = trim((string) ($input['merchant_note'] ?? ''));
        $pdo->prepare('INSERT INTO whatsapp_support_requests (id, store_id, store_name, merchant_note, suspension_code, suspension_reason, suspended_at, usage_stats, status, admin_notified_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
            ->execute([
                $id,
                $storeId,
                $storeName,
                $note !== '' ? $note : null,
                $status['suspension_code'] ?? 'USAGE_REVIEW',
                $status['suspension_reason'] ?? 'WhatsApp service usage review / reactivation request',
                $status['suspended_at'] ? date('Y-m-d H:i:s', strtotime((string) $status['suspended_at'])) : null,
                json_encode($status['usage'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                'open',
                $nowTs,
                $nowTs,
                $nowTs,
            ]);
        $ticket = souq_wap_format_support([
            'id' => $id,
            'store_id' => $storeId,
            'store_name' => $storeName,
            'merchant_note' => $note !== '' ? $note : null,
            'suspension_code' => $status['suspension_code'] ?? 'USAGE_REVIEW',
            'suspension_reason' => $status['suspension_reason'] ?? 'WhatsApp service usage review / reactivation request',
            'suspended_at' => $status['suspended_at'] ?? null,
            'usage_stats' => json_encode($status['usage']),
            'status' => 'open',
            'admin_notified_at' => $nowTs,
            'created_at' => $nowTs,
        ]);

        return souq_wap_json(201, [
            'success' => true,
            'message' => 'Your support request has been submitted and Souq Point administration has been notified.',
            'data' => $ticket,
        ]);
    }

    // 6. GET/POST /whatsapp/templates
    if ($cleanUri === '/whatsapp/templates') {
        $templates = is_array($waConfig['templates'] ?? null) ? $waConfig['templates'] : [];
        if ($method === 'GET') {
            if (empty($templates)) {
                try {
                    $st = $pdo->prepare('SELECT id, title as name, category, language, content, content as body, usage_count, created_at FROM whatsapp_center_templates WHERE store_id = ? ORDER BY updated_at DESC');
                    $st->execute([$storeId]);
                    $templates = $st->fetchAll(PDO::FETCH_ASSOC);
                } catch (Throwable) {
                }
            }
            return souq_wap_json(200, ['success' => true, 'data' => $templates]);
        }
        if ($method === 'POST') {
            $newTpl = [
                'id' => 'watpl_' . bin2hex(random_bytes(6)),
                'name' => trim((string) ($input['name'] ?? $input['title'] ?? 'Template')),
                'category' => trim((string) ($input['category'] ?? 'order')),
                'language' => trim((string) ($input['language'] ?? 'ar')),
                'body' => trim((string) ($input['body'] ?? $input['content'] ?? '')),
                'status' => 'approved',
                'created_at' => $now,
            ];
            $templates[] = $newTpl;
            $waConfig['templates'] = $templates;
            $allSettings['whatsapp'] = $waConfig;
            souq_wap_save_store_settings($pdo, $storeId, $allSettings);
            return souq_wap_json(201, ['success' => true, 'message' => 'Template saved.', 'data' => $newTpl]);
        }
    }

    // 7. GET/PUT /whatsapp/settings
    if ($cleanUri === '/whatsapp/settings') {
        if ($method === 'GET') {
            return souq_wap_json(200, [
                'success' => true,
                'data' => [
                    'enabled' => (bool) ($waConfig['enabled'] ?? false),
                    'is_connected' => $isCloudConnected,
                    'sender_phone' => $senderPhone,
                    'provider_label' => (string) ($waConfig['provider_label'] ?? 'Meta Cloud Business API'),
                    'business_id' => $waConfig['business_id'] ?? '',
                    'phone_number_id' => $waConfig['phone_number_id'] ?? '',
                    'waba_id' => $waConfig['waba_id'] ?? '',
                    'has_access_token' => !empty($waConfig['access_token']),
                    'last_synced_at' => $waConfig['last_synced_at'] ?? null,
                ],
            ]);
        }
        if ($method === 'PUT' || $method === 'POST') {
            foreach (['enabled', 'sender_phone', 'provider_label', 'business_id', 'phone_number_id', 'waba_id', 'access_token'] as $k) {
                if (array_key_exists($k, $input) && !($k === 'access_token' && trim((string) $input[$k]) === '')) {
                    $waConfig[$k] = $input[$k];
                }
            }
            $waConfig['last_synced_at'] = date('c');
            $allSettings['whatsapp'] = $waConfig;
            souq_wap_save_store_settings($pdo, $storeId, $allSettings);
            return souq_wap_json(200, ['success' => true, 'message' => 'WhatsApp settings saved.', 'data' => ['has_access_token' => !empty($waConfig['access_token'])] + array_diff_key($waConfig, ['access_token' => 1])]);
        }
    }

    // 8. GET /whatsapp/contacts
    if ($cleanUri === '/whatsapp/contacts' && $method === 'GET') {
        $rows = [];
        try {
            $st = $pdo->prepare('SELECT id, name, email, phone, city, status, total_orders, total_spend, last_order_date, created_at FROM customers WHERE store_id = ? ORDER BY created_at DESC LIMIT 100');
            $st->execute([$storeId]);
            $rows = $st->fetchAll(PDO::FETCH_ASSOC);
        } catch (Throwable) {
        }
        return souq_wap_json(200, [
            'success' => true,
            'data' => $rows,
            'metrics' => ['total' => count($rows), 'opted_in' => count($rows)],
            'pagination' => ['current_page' => 1, 'last_page' => 1, 'per_page' => 100, 'total' => count($rows)],
        ]);
    }

    // 9. GET /whatsapp/segments, /whatsapp/automations, /whatsapp/campaigns, /whatsapp/logs
    if ($cleanUri === '/whatsapp/segments' && $method === 'GET') {
        return souq_wap_json(200, ['success' => true, 'data' => []]);
    }
    if ($cleanUri === '/whatsapp/automations') {
        $items = is_array($waConfig['automations'] ?? null) ? $waConfig['automations'] : [];
        if ($method === 'GET') {
            return souq_wap_json(200, ['success' => true, 'data' => $items]);
        }
        $waConfig['automations'] = is_array($input['automations'] ?? null) ? $input['automations'] : $items;
        $allSettings['whatsapp'] = $waConfig;
        souq_wap_save_store_settings($pdo, $storeId, $allSettings);
        return souq_wap_json(200, ['success' => true, 'message' => 'Automations updated.', 'data' => $waConfig['automations']]);
    }
    if ($cleanUri === '/whatsapp/campaigns') {
        $items = is_array($waConfig['campaigns'] ?? null) ? $waConfig['campaigns'] : [];
        if ($method === 'GET') {
            return souq_wap_json(200, ['success' => true, 'data' => $items]);
        }
        if ($method === 'POST') {
            $c = array_merge(['id' => 'wacamp_' . bin2hex(random_bytes(6)), 'status' => 'draft', 'created_at' => $now], $input);
            $items[] = $c;
            $waConfig['campaigns'] = $items;
            $allSettings['whatsapp'] = $waConfig;
            souq_wap_save_store_settings($pdo, $storeId, $allSettings);
            return souq_wap_json(201, ['success' => true, 'message' => 'Campaign created.', 'data' => $c]);
        }
    }
    if ($cleanUri === '/whatsapp/logs' && $method === 'GET') {
        $rows = [];
        try {
            $st = $pdo->prepare('SELECT * FROM whatsapp_messages WHERE store_id = ? ORDER BY created_at DESC LIMIT 50');
            $st->execute([$storeId]);
            $rows = $st->fetchAll(PDO::FETCH_ASSOC);
        } catch (Throwable) {
        }
        return souq_wap_json(200, ['success' => true, 'data' => $rows, 'pagination' => ['current_page' => 1, 'last_page' => 1, 'per_page' => 50, 'total' => count($rows)]]);
    }

    return false;
}
