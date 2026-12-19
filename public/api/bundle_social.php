<?php

/**
 * bundle.social isolated gateway.
 * Master owns the org API key. Each store_id maps to one Bundle team.
 * Free org keeps 3 teams. Extra stores unlock after $100 + Master approve.
 * Twitter/X stays locked until that store is paid. Zero fake Connected.
 */

declare(strict_types=1);

function souq_bundle_platforms(): array
{
    return [
        'TIKTOK', 'YOUTUBE', 'INSTAGRAM', 'FACEBOOK', 'TWITTER', 'THREADS', 'LINKEDIN',
        'PINTEREST', 'REDDIT', 'MASTODON', 'DISCORD', 'SLACK', 'BLUESKY', 'GOOGLE_BUSINESS', 'SNAPCHAT',
    ];
}

function souq_bundle_comment_platforms(): array
{
    return ['TIKTOK', 'YOUTUBE', 'INSTAGRAM', 'FACEBOOK', 'TWITTER', 'THREADS', 'LINKEDIN', 'REDDIT', 'MASTODON', 'DISCORD', 'SLACK', 'BLUESKY'];
}

function souq_bundle_json(int $code, array $payload): void
{
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE);
}

function souq_bundle_ensure_tables(PDO $pdo): void
{
    static $done = false;
    if ($done) {
        return;
    }
    $pdo->exec("CREATE TABLE IF NOT EXISTS bundle_social_org (
        id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
        api_key TEXT NULL,
        plan VARCHAR(16) NOT NULL DEFAULT 'free',
        free_team_limit TINYINT UNSIGNED NOT NULL DEFAULT 3,
        paid_price_usd DECIMAL(8,2) NOT NULL DEFAULT 100.00,
        connection_status VARCHAR(24) NOT NULL DEFAULT 'untested',
        organization_id VARCHAR(80) NULL,
        organization_name VARCHAR(191) NULL,
        last_error TEXT NULL,
        last_tested_at TIMESTAMP NULL,
        created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $pdo->exec("INSERT IGNORE INTO bundle_social_org (id, plan, free_team_limit, paid_price_usd, connection_status)
        VALUES (1, 'free', 3, 100.00, 'untested')");
    $pdo->exec("CREATE TABLE IF NOT EXISTS bundle_social_teams (
        store_id VARCHAR(64) NOT NULL PRIMARY KEY,
        team_id VARCHAR(80) NULL,
        slot_type VARCHAR(16) NOT NULL DEFAULT 'free',
        status VARCHAR(24) NOT NULL DEFAULT 'pending',
        last_error TEXT NULL,
        created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $pdo->exec("CREATE TABLE IF NOT EXISTS bundle_social_payments (
        id VARCHAR(64) NOT NULL PRIMARY KEY,
        store_id VARCHAR(64) NOT NULL,
        amount_usd DECIMAL(8,2) NOT NULL DEFAULT 100.00,
        transaction_ref VARCHAR(128) NOT NULL,
        sender_name VARCHAR(128) NULL,
        payment_method VARCHAR(64) NULL,
        status VARCHAR(24) NOT NULL DEFAULT 'pending',
        notes TEXT NULL,
        reviewed_by VARCHAR(80) NULL,
        reviewed_at TIMESTAMP NULL,
        created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_bundle_pay_store (store_id, status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    souq_bundle_add_column($pdo, 'bundle_social_org', 'enabled', 'enabled TINYINT(1) NOT NULL DEFAULT 1');
    souq_bundle_add_column($pdo, 'bundle_social_org', 'environment', "environment VARCHAR(16) NOT NULL DEFAULT 'live'");
    souq_bundle_add_column($pdo, 'bundle_social_org', 'webhook_url', 'webhook_url VARCHAR(500) NULL');
    souq_bundle_add_column($pdo, 'bundle_social_org', 'webhook_secret', 'webhook_secret TEXT NULL');
    souq_bundle_add_column($pdo, 'bundle_social_org', 'provider_plan', 'provider_plan VARCHAR(24) NULL');
    souq_bundle_add_column($pdo, 'bundle_social_org', 'subscription_status', 'subscription_status VARCHAR(32) NULL');
    souq_bundle_add_column($pdo, 'bundle_social_org', 'trial_starts_at', 'trial_starts_at TIMESTAMP NULL');
    souq_bundle_add_column($pdo, 'bundle_social_org', 'trial_ends_at', 'trial_ends_at TIMESTAMP NULL');
    souq_bundle_add_column($pdo, 'bundle_social_org', 'last_success_at', 'last_success_at TIMESTAMP NULL');
    souq_bundle_add_column($pdo, 'bundle_social_org', 'last_fail_at', 'last_fail_at TIMESTAMP NULL');
    souq_bundle_add_column($pdo, 'bundle_social_org', 'last_http_status', 'last_http_status SMALLINT UNSIGNED NULL');
    souq_bundle_add_column($pdo, 'bundle_social_org', 'last_latency_ms', 'last_latency_ms INT UNSIGNED NULL');
    souq_bundle_add_column($pdo, 'bundle_social_org', 'free_enabled', 'free_enabled TINYINT(1) NOT NULL DEFAULT 1');
    souq_bundle_add_column($pdo, 'bundle_social_org', 'trial_enabled', 'trial_enabled TINYINT(1) NOT NULL DEFAULT 0');
    souq_bundle_add_column($pdo, 'bundle_social_org', 'trial_duration_days', 'trial_duration_days TINYINT UNSIGNED NOT NULL DEFAULT 14');
    souq_bundle_add_column($pdo, 'bundle_social_org', 'merchant_price_sar', 'merchant_price_sar DECIMAL(10,2) NULL');
    souq_bundle_add_column($pdo, 'bundle_social_org', 'provider_cost_usd', 'provider_cost_usd DECIMAL(8,2) NULL');
    souq_bundle_add_column($pdo, 'bundle_social_org', 'billing_interval', 'billing_interval VARCHAR(16) NULL');
    souq_bundle_add_column($pdo, 'bundle_social_org', 'period_starts_at', 'period_starts_at TIMESTAMP NULL');
    souq_bundle_add_column($pdo, 'bundle_social_org', 'period_ends_at', 'period_ends_at TIMESTAMP NULL');
    souq_bundle_add_column($pdo, 'bundle_social_org', 'cancel_at_period_end', 'cancel_at_period_end TINYINT(1) NOT NULL DEFAULT 0');
    souq_bundle_add_column($pdo, 'bundle_social_org', 'max_monthly_posts', 'max_monthly_posts INT UNSIGNED NULL');
    souq_bundle_add_column($pdo, 'bundle_social_org', 'max_monthly_comments', 'max_monthly_comments INT UNSIGNED NULL');
    souq_bundle_add_column($pdo, 'bundle_social_teams', 'access_status', "access_status VARCHAR(24) NOT NULL DEFAULT 'active'");
    souq_bundle_add_column($pdo, 'bundle_social_teams', 'suspend_reason', 'suspend_reason VARCHAR(255) NULL');
    souq_bundle_add_column($pdo, 'bundle_social_teams', 'commercial_manual', 'commercial_manual VARCHAR(16) NULL');
    souq_bundle_add_column($pdo, 'bundle_social_teams', 'manual_activated_at', 'manual_activated_at TIMESTAMP NULL');
    souq_bundle_add_column($pdo, 'bundle_social_payments', 'amount_sar', 'amount_sar DECIMAL(10,2) NULL');
    $pdo->exec("CREATE TABLE IF NOT EXISTS bundle_social_api_logs (
        id VARCHAR(64) NOT NULL PRIMARY KEY,
        action VARCHAR(48) NOT NULL,
        ok TINYINT(1) NOT NULL DEFAULT 0,
        http_status SMALLINT UNSIGNED NULL,
        latency_ms INT UNSIGNED NULL,
        error VARCHAR(500) NULL,
        created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_bundle_log_created (created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $done = true;
}

function souq_bundle_org(PDO $pdo): array
{
    souq_bundle_ensure_tables($pdo);
    $row = $pdo->query('SELECT * FROM bundle_social_org WHERE id = 1 LIMIT 1')->fetch(PDO::FETCH_ASSOC);
    return is_array($row) ? $row : [
        'api_key' => '',
        'plan' => 'free',
        'free_team_limit' => 3,
        'paid_price_usd' => 100,
        'connection_status' => 'untested',
    ];
}

function souq_bundle_env(string $key, string $default = ''): string
{
    static $env = null;
    if ($env === null) {
        $env = [];
        foreach ([__DIR__ . '/.env', dirname(__DIR__) . '/.env', dirname(__DIR__, 2) . '/apps/api/.env'] as $p) {
            if (!is_file($p)) {
                continue;
            }
            foreach (file($p, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) ?: [] as $line) {
                $line = trim($line);
                if ($line === '' || str_starts_with($line, '#') || !str_contains($line, '=')) {
                    continue;
                }
                [$k, $v] = array_pad(explode('=', $line, 2), 2, '');
                $k = trim($k);
                $v = trim($v, " \t\"'");
                if ($k !== '' && !isset($env[$k])) {
                    $env[$k] = $v;
                }
            }
        }
    }
    $val = trim((string) ($env[$key] ?? ''));
    return $val !== '' ? $val : $default;
}

function souq_bundle_secret_key(): string
{
    $k = souq_bundle_env('APP_KEY');
    return $k === '' ? '' : hash('sha256', $k, true);
}

function souq_bundle_encrypt(string $plain): string
{
    $plain = trim($plain);
    $key = souq_bundle_secret_key();
    if ($plain === '' || $key === '') {
        return $plain;
    }
    $iv = random_bytes(16);
    $cipher = openssl_encrypt($plain, 'AES-256-CBC', $key, OPENSSL_RAW_DATA, $iv);
    return $cipher === false ? $plain : 'bsenc:' . base64_encode($iv . $cipher);
}

function souq_bundle_decrypt(?string $stored): string
{
    $stored = trim((string) $stored);
    if ($stored === '' || !str_starts_with($stored, 'bsenc:')) {
        return $stored;
    }
    $raw = base64_decode(substr($stored, 6), true);
    if ($raw === false || strlen($raw) < 17) {
        return '';
    }
    $plain = openssl_decrypt(substr($raw, 16), 'AES-256-CBC', souq_bundle_secret_key(), OPENSSL_RAW_DATA, substr($raw, 0, 16));
    return is_string($plain) ? $plain : '';
}

function souq_bundle_mask(?string $key): array
{
    $key = souq_bundle_decrypt($key);
    if ($key === '') {
        return ['has_key' => false, 'masked' => '', 'length' => 0];
    }
    $len = strlen($key);
    $tail = $len > 4 ? substr($key, -4) : $key;
    return ['has_key' => true, 'masked' => str_repeat('•', max(8, $len - 4)) . $tail, 'length' => $len];
}

function souq_bundle_add_column(PDO $pdo, string $table, string $column, string $ddl): void
{
    $safeTable = preg_replace('/[^a-zA-Z0-9_]/', '', $table) ?: '';
    $safeColumn = preg_replace('/[^a-zA-Z0-9_]/', '', $column) ?: '';
    if ($safeTable === '' || $safeColumn === '') {
        return;
    }
    // MariaDB/Hostinger rejects prepared SHOW COLUMNS … LIKE ? (native prepares).
    $q = $pdo->query('SHOW COLUMNS FROM `' . $safeTable . '` LIKE ' . $pdo->quote($safeColumn));
    if (!$q || !$q->fetch()) {
        $pdo->exec('ALTER TABLE `' . $safeTable . '` ADD COLUMN ' . $ddl);
    }
}

function souq_bundle_log(PDO $pdo, string $action, bool $ok, ?int $status, ?int $latency, ?string $error): void
{
    try {
        $pdo->prepare('INSERT INTO bundle_social_api_logs (id, action, ok, http_status, latency_ms, error, created_at) VALUES (?, ?, ?, ?, ?, ?, NOW())')
            ->execute(['bsl_' . bin2hex(random_bytes(8)), $action, $ok ? 1 : 0, $status, $latency, $error !== null ? mb_substr($error, 0, 500) : null]);
    } catch (Throwable $e) {
        // Logs table may not exist yet on first boot.
    }
}

function souq_bundle_ts(mixed $value): ?string
{
    $raw = trim((string) $value);
    if ($raw === '') {
        return null;
    }
    $ts = strtotime($raw);
    return $ts ? date('Y-m-d H:i:s', $ts) : null;
}

function souq_bundle_master_payload(PDO $pdo): array
{
    $org = souq_bundle_org($pdo);
    $teams = $pdo->query('SELECT store_id, team_id, slot_type, status, access_status, suspend_reason, commercial_manual, last_error, updated_at FROM bundle_social_teams ORDER BY updated_at DESC')->fetchAll(PDO::FETCH_ASSOC) ?: [];
    $payments = $pdo->query('SELECT * FROM bundle_social_payments ORDER BY created_at DESC LIMIT 80')->fetchAll(PDO::FETCH_ASSOC) ?: [];
    return [
        'provider' => 'bundle.social',
        'endpoint' => 'https://api.bundle.social/api/v1',
        'environment' => $org['environment'] ?? 'live',
        'enabled' => !isset($org['enabled']) || (int) $org['enabled'] === 1,
        'plan' => $org['plan'] ?? 'free',
        'provider_plan' => $org['provider_plan'] ?? null,
        'provider_plan_confirmed' => souq_bundle_confirmed_plan($org),
        'subscription_status' => $org['subscription_status'] ?? null,
        'plan_state' => souq_bundle_plan_state($org),
        'trial_starts_at' => $org['trial_starts_at'] ?? null,
        'trial_ends_at' => $org['trial_ends_at'] ?? null,
        'trial_active' => souq_bundle_trial_active($org),
        'trial_remaining_days' => souq_bundle_trial_remaining_days($org),
        'free_enabled' => !isset($org['free_enabled']) || (int) $org['free_enabled'] === 1,
        'trial_enabled' => isset($org['trial_enabled']) && (int) $org['trial_enabled'] === 1,
        'trial_duration_days' => (int) ($org['trial_duration_days'] ?? 14),
        'merchant_price_sar' => isset($org['merchant_price_sar']) && $org['merchant_price_sar'] !== null && $org['merchant_price_sar'] !== '' ? (float) $org['merchant_price_sar'] : null,
        'provider_cost_usd' => souq_bundle_provider_cost($org),
        'provider_cost_override_usd' => isset($org['provider_cost_usd']) && $org['provider_cost_usd'] !== null && $org['provider_cost_usd'] !== '' ? (float) $org['provider_cost_usd'] : null,
        'official_catalog' => souq_bundle_official_catalog(),
        'entitlements' => souq_bundle_entitlements($org),
        'billing_interval' => $org['billing_interval'] ?? null,
        'period_starts_at' => $org['period_starts_at'] ?? null,
        'period_ends_at' => $org['period_ends_at'] ?? null,
        'cancel_at_period_end' => isset($org['cancel_at_period_end']) && (int) $org['cancel_at_period_end'] === 1,
        'free_team_limit' => (int) ($org['free_team_limit'] ?? 3),
        'free_teams_used' => souq_bundle_free_used($pdo),
        'paid_price_usd' => (float) ($org['paid_price_usd'] ?? 100),
        'connection_status' => $org['connection_status'] ?? 'untested',
        'organization_id' => $org['organization_id'] ?? null,
        'organization_name' => $org['organization_name'] ?? null,
        'webhook_url' => $org['webhook_url'] ?? null,
        'webhook_secret' => souq_bundle_mask($org['webhook_secret'] ?? ''),
        'last_error' => $org['last_error'] ?? null,
        'last_tested_at' => $org['last_tested_at'] ?? null,
        'last_success_at' => $org['last_success_at'] ?? null,
        'last_fail_at' => $org['last_fail_at'] ?? null,
        'last_http_status' => isset($org['last_http_status']) ? (int) $org['last_http_status'] : null,
        'last_latency_ms' => isset($org['last_latency_ms']) ? (int) $org['last_latency_ms'] : null,
        'key' => souq_bundle_mask($org['api_key'] ?? ''),
        'teams' => $teams,
        'payments' => $payments,
    ];
}

function souq_bundle_http(string $apiKey, string $method, string $path, array $query = [], ?array $body = null): array
{
    $url = 'https://api.bundle.social/api/v1/' . ltrim($path, '/');
    if ($query) {
        $url .= (str_contains($url, '?') ? '&' : '?') . http_build_query($query);
    }
    $headers = ['Accept: application/json', 'x-api-key: ' . $apiKey];
    $payload = $body !== null ? json_encode($body, JSON_UNESCAPED_UNICODE) : null;
    if ($payload !== null) {
        $headers[] = 'Content-Type: application/json';
    }
    $raw = '';
    $status = 0;
    $started = (int) floor(microtime(true) * 1000);
    if (function_exists('curl_init')) {
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_CUSTOMREQUEST => strtoupper($method),
            CURLOPT_HTTPHEADER => $headers,
            CURLOPT_TIMEOUT => 25,
        ]);
        if ($payload !== null) {
            curl_setopt($ch, CURLOPT_POSTFIELDS, $payload);
        }
        $raw = (string) curl_exec($ch);
        $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $err = curl_error($ch);
        curl_close($ch);
        if ($raw === '' && $err !== '') {
            return ['ok' => false, 'status' => 502, 'json' => null, 'error' => $err, 'latency_ms' => max(0, (int) floor(microtime(true) * 1000) - $started)];
        }
    } else {
        $ctx = stream_context_create(['http' => [
            'method' => strtoupper($method),
            'header' => implode("\r\n", $headers),
            'content' => $payload ?? '',
            'timeout' => 25,
            'ignore_errors' => true,
        ]]);
        $raw = (string) @file_get_contents($url, false, $ctx);
        if (isset($http_response_header[0]) && preg_match('/\s(\d{3})\s/', $http_response_header[0], $m)) {
            $status = (int) $m[1];
        }
    }
    $json = json_decode($raw, true);
    $ok = $status >= 200 && $status < 300;
    $error = null;
    if (!$ok) {
        $error = is_array($json) ? (string) ($json['message'] ?? $json['error'] ?? '') : '';
        if ($error === '') {
            $error = $raw !== '' ? mb_substr($raw, 0, 400) : 'bundle.social request failed';
        }
    }
    return ['ok' => $ok, 'status' => $status ?: 502, 'json' => $json, 'error' => $error, 'latency_ms' => max(0, (int) floor(microtime(true) * 1000) - $started)];
}

function souq_bundle_require_master(): bool
{
    if (!function_exists('souq_require_master_bearer') || !souq_require_master_bearer()) {
        return false;
    }
    $portal = strtolower(trim((string) ($_SERVER['HTTP_X_PORTAL'] ?? '')));
    if ($portal !== 'master') {
        souq_bundle_json(403, ['message' => 'Master SuperAdmin session required.']);
        return false;
    }
    return true;
}

function souq_bundle_official_catalog(): array
{
    return [
        'free' => ['price_usd' => 0, 'posts' => 20, 'comments' => 50, 'teams' => 3, 'dms' => false, 'analytics' => false, 'automations' => false, 'trial_days' => 0],
        'pro' => ['price_usd' => 100, 'posts' => 10000, 'comments' => 5000, 'teams' => null, 'dms' => true, 'analytics' => true, 'automations' => true, 'trial_days' => 14],
        'business' => ['price_usd' => 400, 'posts' => 100000, 'comments' => 50000, 'teams' => null, 'dms' => true, 'analytics' => true, 'automations' => true, 'trial_days' => 0],
        'enterprise' => ['price_usd' => null, 'posts' => null, 'comments' => null, 'teams' => null, 'dms' => true, 'analytics' => true, 'automations' => true, 'trial_days' => 0],
    ];
}

function souq_bundle_confirmed_plan(array $org): ?string
{
    if (($org['connection_status'] ?? '') !== 'connected') {
        return null;
    }
    $plan = strtolower((string) ($org['provider_plan'] ?? ''));
    return in_array($plan, ['free', 'pro', 'business', 'enterprise'], true) ? $plan : null;
}

function souq_bundle_trial_active(array $org): bool
{
    if (strtolower((string) ($org['subscription_status'] ?? '')) !== 'trialing') {
        return false;
    }
    $end = trim((string) ($org['trial_ends_at'] ?? ''));
    if ($end === '') {
        return souq_bundle_confirmed_plan($org) === 'pro';
    }
    return strtotime($end) > time();
}

function souq_bundle_trial_remaining_days(array $org): ?int
{
    if (!souq_bundle_trial_active($org)) {
        return null;
    }
    $end = trim((string) ($org['trial_ends_at'] ?? ''));
    if ($end === '') {
        return null;
    }
    return max(0, (int) ceil((strtotime($end) - time()) / 86400));
}

function souq_bundle_plan_state(array $org, ?array $team = null): string
{
    if ($team && strtolower((string) ($team['access_status'] ?? 'active')) === 'suspended') {
        return 'suspended';
    }
    $sub = strtolower((string) ($org['subscription_status'] ?? ''));
    if (in_array($sub, ['canceled', 'cancelled'], true)) {
        return 'cancelled';
    }
    if (in_array($sub, ['expired', 'incomplete_expired', 'unpaid'], true)) {
        return 'expired';
    }
    if (souq_bundle_trial_active($org)) {
        return 'trial';
    }
    $end = trim((string) ($org['trial_ends_at'] ?? ''));
    if ($sub === 'trialing' && $end !== '' && strtotime($end) <= time()) {
        return 'expired';
    }
    $plan = souq_bundle_confirmed_plan($org);
    if (in_array($plan, ['pro', 'business', 'enterprise'], true)) {
        return 'paid';
    }
    if ($plan === null && ($org['connection_status'] ?? '') !== 'connected') {
        return 'unconfirmed';
    }
    return 'free';
}

function souq_bundle_entitlements(array $org): ?array
{
    $plan = souq_bundle_confirmed_plan($org);
    if ($plan === null) {
        return null;
    }
    $limits = souq_bundle_official_catalog()[$plan];
    if (isset($org['max_monthly_posts']) && $org['max_monthly_posts'] !== null && $org['max_monthly_posts'] !== '') {
        $limits['posts'] = (int) $org['max_monthly_posts'];
    }
    if (isset($org['max_monthly_comments']) && $org['max_monthly_comments'] !== null && $org['max_monthly_comments'] !== '') {
        $limits['comments'] = (int) $org['max_monthly_comments'];
    }
    if (souq_bundle_trial_active($org)) {
        $limits = souq_bundle_official_catalog()['pro'];
    }
    $limits['plan'] = souq_bundle_trial_active($org) ? 'pro' : $plan;
    return $limits;
}

function souq_bundle_provider_cost(array $org): ?float
{
    if (isset($org['provider_cost_usd']) && $org['provider_cost_usd'] !== null && $org['provider_cost_usd'] !== '') {
        return (float) $org['provider_cost_usd'];
    }
    $plan = souq_bundle_confirmed_plan($org);
    if ($plan === null) {
        return null;
    }
    $price = souq_bundle_official_catalog()[$plan]['price_usd'];
    return $price === null ? null : (float) $price;
}

function souq_bundle_store_paid(PDO $pdo, string $storeId): bool
{
    $st = $pdo->prepare("SELECT id FROM bundle_social_payments WHERE store_id = ? AND status = 'approved' LIMIT 1");
    $st->execute([$storeId]);
    if ($st->fetchColumn()) {
        return true;
    }
    $team = souq_bundle_team_row($pdo, $storeId);
    return is_array($team) && strtolower((string) ($team['commercial_manual'] ?? '')) === 'paid';
}

function souq_bundle_free_used(PDO $pdo): int
{
    return (int) $pdo->query("SELECT COUNT(*) FROM bundle_social_teams WHERE slot_type = 'free' AND team_id IS NOT NULL AND team_id <> ''")->fetchColumn();
}

function souq_bundle_team_row(PDO $pdo, string $storeId): ?array
{
    $st = $pdo->prepare('SELECT * FROM bundle_social_teams WHERE store_id = ? LIMIT 1');
    $st->execute([$storeId]);
    $row = $st->fetch(PDO::FETCH_ASSOC);
    return is_array($row) ? $row : null;
}

function souq_bundle_latest_payment(PDO $pdo, string $storeId): ?array
{
    $st = $pdo->prepare('SELECT id, store_id, amount_usd, transaction_ref, sender_name, payment_method, status, notes, reviewed_at, created_at FROM bundle_social_payments WHERE store_id = ? ORDER BY created_at DESC LIMIT 1');
    $st->execute([$storeId]);
    $row = $st->fetch(PDO::FETCH_ASSOC);
    return is_array($row) ? $row : null;
}

function souq_bundle_status_payload(PDO $pdo, string $storeId): array
{
    $org = souq_bundle_org($pdo);
    $team = souq_bundle_team_row($pdo, $storeId);
    $paid = souq_bundle_store_paid($pdo, $storeId);
    $freeUsed = souq_bundle_free_used($pdo);
    $limit = (int) ($org['free_team_limit'] ?? 3);
    $hasTeam = is_array($team) && trim((string) ($team['team_id'] ?? '')) !== '';
    $freeEnabled = !isset($org['free_enabled']) || (int) $org['free_enabled'] === 1;
    $suspended = is_array($team) && strtolower((string) ($team['access_status'] ?? 'active')) === 'suspended';
    $slotOk = !$suspended && ($hasTeam || $paid || ($freeEnabled && $freeUsed < $limit) || (($org['plan'] ?? 'free') !== 'free'));
    $entitlements = souq_bundle_entitlements($org);
    return [
        'store_id' => $storeId,
        'provider' => 'bundle.social',
        'has_key' => souq_bundle_decrypt($org['api_key'] ?? '') !== '',
        'provider_enabled' => !isset($org['enabled']) || (int) $org['enabled'] === 1,
        'org_plan' => (string) ($org['plan'] ?? 'free'),
        'org_status' => (string) ($org['connection_status'] ?? 'untested'),
        'org_name' => $org['organization_name'] ?? null,
        'provider_plan' => souq_bundle_confirmed_plan($org),
        'subscription_status' => $org['subscription_status'] ?? null,
        'plan_state' => souq_bundle_plan_state($org, is_array($team) ? $team : null),
        'trial_active' => souq_bundle_trial_active($org),
        'trial_starts_at' => $org['trial_starts_at'] ?? null,
        'trial_ends_at' => $org['trial_ends_at'] ?? null,
        'trial_remaining_days' => souq_bundle_trial_remaining_days($org),
        'trial_enabled' => isset($org['trial_enabled']) && (int) $org['trial_enabled'] === 1,
        'free_enabled' => $freeEnabled,
        'free_team_limit' => $limit,
        'free_teams_used' => $freeUsed,
        'paid_price_usd' => (float) ($org['paid_price_usd'] ?? 100),
        'merchant_price_sar' => isset($org['merchant_price_sar']) && $org['merchant_price_sar'] !== null && $org['merchant_price_sar'] !== '' ? (float) $org['merchant_price_sar'] : null,
        'provider_cost_usd' => souq_bundle_provider_cost($org),
        'billing_interval' => $org['billing_interval'] ?? null,
        'period_starts_at' => $org['period_starts_at'] ?? null,
        'period_ends_at' => $org['period_ends_at'] ?? null,
        'cancel_at_period_end' => isset($org['cancel_at_period_end']) && (int) $org['cancel_at_period_end'] === 1,
        'entitlements' => $entitlements,
        'store_paid' => $paid,
        'twitter_unlocked' => $paid,
        'access_status' => $suspended ? 'suspended' : (string) ($team['access_status'] ?? 'active'),
        'slot_available' => $slotOk,
        'needs_payment' => !$suspended && !$hasTeam && !$paid && (!$freeEnabled || ($freeUsed >= $limit && (($org['plan'] ?? 'free') === 'free'))),
        'team_id' => $hasTeam ? (string) $team['team_id'] : null,
        'team_status' => $team['status'] ?? 'none',
        'payment' => souq_bundle_latest_payment($pdo, $storeId),
        'platforms' => souq_bundle_platforms(),
        'ads_available' => false,
        'analytics_paid_plan' => (bool) ($entitlements['analytics'] ?? false),
        'messaging_paid_plan' => (bool) ($entitlements['dms'] ?? false),
    ];
}

function souq_bundle_ensure_team(PDO $pdo, string $storeId): array
{
    $org = souq_bundle_org($pdo);
    if (isset($org['enabled']) && (int) $org['enabled'] === 0) {
        return ['ok' => false, 'code' => 403, 'message' => 'Social provider is disabled by Master Admin.'];
    }
    $existing = souq_bundle_team_row($pdo, $storeId);
    if ($existing && strtolower((string) ($existing['access_status'] ?? 'active')) === 'suspended') {
        return ['ok' => false, 'code' => 403, 'message' => 'Social access for this store is suspended by Master Admin.'];
    }
    $key = souq_bundle_decrypt($org['api_key'] ?? '');
    if ($key === '') {
        return ['ok' => false, 'code' => 409, 'message' => 'Master has not saved a bundle.social API key yet.'];
    }
    if ($existing && trim((string) ($existing['team_id'] ?? '')) !== '') {
        return ['ok' => true, 'team_id' => (string) $existing['team_id'], 'slot_type' => (string) $existing['slot_type']];
    }
    $paid = souq_bundle_store_paid($pdo, $storeId);
    $plan = (string) ($org['plan'] ?? 'free');
    $limit = (int) ($org['free_team_limit'] ?? 3);
    $freeUsed = souq_bundle_free_used($pdo);
    $freeEnabled = !isset($org['free_enabled']) || (int) $org['free_enabled'] === 1;
    if (!$paid && !$freeEnabled) {
        return ['ok' => false, 'code' => 402, 'message' => 'Free social slots are disabled by Master Admin. Pay and wait for approval.'];
    }
    if (!$paid && $plan === 'free' && $freeUsed >= $limit) {
        return ['ok' => false, 'code' => 402, 'message' => 'Free bundle.social plan allows 3 stores. Pay the Souq unlock fee and wait for Master approval.'];
    }
    $name = 'Souq ' . $storeId;
    if (strlen($name) < 3) {
        $name = 'Souq store';
    }
    $name = mb_substr($name, 0, 80);
    $res = souq_bundle_http($key, 'POST', 'team/', [], ['name' => $name]);
    if (!$res['ok'] || !is_array($res['json']) || empty($res['json']['id'])) {
        $err = (string) ($res['error'] ?? 'Could not create bundle.social team');
        $pdo->prepare('INSERT INTO bundle_social_teams (store_id, team_id, slot_type, status, last_error) VALUES (?, NULL, ?, ?, ?)
            ON DUPLICATE KEY UPDATE status = VALUES(status), last_error = VALUES(last_error)')
            ->execute([$storeId, $paid ? 'paid' : 'free', 'error', $err]);
        return ['ok' => false, 'code' => (int) ($res['status'] ?: 502), 'message' => $err];
    }
    $teamId = (string) $res['json']['id'];
    $slot = $paid || $plan !== 'free' ? 'paid' : 'free';
    $pdo->prepare('INSERT INTO bundle_social_teams (store_id, team_id, slot_type, status, last_error) VALUES (?, ?, ?, ?, NULL)
        ON DUPLICATE KEY UPDATE team_id = VALUES(team_id), slot_type = VALUES(slot_type), status = VALUES(status), last_error = NULL')
        ->execute([$storeId, $teamId, $slot, 'ready']);
    return ['ok' => true, 'team_id' => $teamId, 'slot_type' => $slot];
}

function souq_bundle_require_store_team(PDO $pdo, string $storeId): array
{
    if ($storeId === '') {
        return ['ok' => false, 'code' => 400, 'message' => 'store_id is required'];
    }
    $ensured = souq_bundle_ensure_team($pdo, $storeId);
    if (!$ensured['ok']) {
        return $ensured;
    }
    $org = souq_bundle_org($pdo);
    return [
        'ok' => true,
        'team_id' => (string) $ensured['team_id'],
        'api_key' => souq_bundle_decrypt($org['api_key'] ?? ''),
        'paid' => souq_bundle_store_paid($pdo, $storeId),
        'org' => $org,
    ];
}

function souq_bundle_map_accounts(?array $teamJson): array
{
    $connected = [];
    $rows = is_array($teamJson) ? ($teamJson['socialAccounts'] ?? []) : [];
    if (is_array($rows)) {
        foreach ($rows as $acc) {
            if (!is_array($acc) || empty($acc['type'])) {
                continue;
            }
            $connected[strtoupper((string) $acc['type'])] = $acc;
        }
    }
    $out = [];
    foreach (souq_bundle_platforms() as $type) {
        $acc = $connected[$type] ?? null;
        $live = is_array($acc) && empty($acc['deletedAt']);
        $out[] = [
            'type' => $type,
            'is_connected' => $live,
            'username' => $live ? ($acc['username'] ?? null) : null,
            'display_name' => $live ? ($acc['displayName'] ?? null) : null,
            'avatar_url' => $live ? ($acc['avatarUrl'] ?? null) : null,
            'social_account_id' => $live ? ($acc['id'] ?? null) : null,
            'connected_at' => $live ? ($acc['createdAt'] ?? $acc['connectedAt'] ?? null) : null,
            'last_sync_at' => $live ? ($acc['updatedAt'] ?? $acc['lastSyncAt'] ?? null) : null,
            'token_expires_at' => $live ? ($acc['tokenExpiresAt'] ?? $acc['expiresAt'] ?? null) : null,
            'followers_count' => 0,
            'comments_supported' => in_array($type, souq_bundle_comment_platforms(), true),
            'messaging_supported' => in_array($type, ['INSTAGRAM', 'FACEBOOK'], true),
            'twitter_paid' => $type === 'TWITTER',
        ];
    }
    return $out;
}

function souq_bundle_proxy_fail(array $res): void
{
    souq_bundle_json((int) ($res['status'] ?: 502), [
        'ok' => false,
        'message' => (string) ($res['error'] ?? 'bundle.social request failed'),
        'data' => $res['json'],
    ]);
}

function souq_bundle_social_dispatch(PDO $pdo, string $uri, string $method, string $storeId, array $input): bool
{
    $isMaster = str_starts_with($uri, '/master/bundle-social');
    $isStore = str_starts_with($uri, '/social/bundle');
    if (!$isMaster && !$isStore) {
        return false;
    }
    souq_bundle_ensure_tables($pdo);

    if ($isStore) {
        if (!function_exists('souq_require_store_bearer')) {
            require_once __DIR__ . '/live_extensions_r2.php';
        }
        if (!function_exists('souq_require_store_bearer') || !souq_require_store_bearer()) {
            return true;
        }
    }

    if ($isMaster) {
        if (!souq_bundle_require_master()) {
            return true;
        }
        if ($uri === '/master/bundle-social' && $method === 'GET') {
            souq_bundle_json(200, ['ok' => true, 'data' => souq_bundle_master_payload($pdo)]);
            return true;
        }
        if ($uri === '/master/bundle-social/key' && $method === 'POST') {
            $key = trim((string) ($input['api_key'] ?? ''));
            if ($key === '' || strlen($key) < 12) {
                souq_bundle_json(422, ['message' => 'A real bundle.social API key is required.']);
                return true;
            }
            $pdo->prepare('UPDATE bundle_social_org SET api_key = ?, connection_status = ?, last_error = NULL, updated_at = NOW() WHERE id = 1')
                ->execute([souq_bundle_encrypt($key), 'untested']);
            souq_bundle_log($pdo, 'save_key', true, null, null, null);
            souq_bundle_json(200, ['ok' => true, 'key' => souq_bundle_mask($key)]);
            return true;
        }
        if ($uri === '/master/bundle-social/plan' && $method === 'POST') {
            $plan = strtolower(trim((string) ($input['plan'] ?? '')));
            if (!in_array($plan, ['free', 'pro', 'business'], true)) {
                souq_bundle_json(422, ['message' => 'plan must be free, pro, or business']);
                return true;
            }
            $pdo->prepare('UPDATE bundle_social_org SET plan = ?, updated_at = NOW() WHERE id = 1')->execute([$plan]);
            souq_bundle_log($pdo, 'save_plan', true, null, null, 'Manual plan record. Provider subscription is confirmed only by Test connection.');
            souq_bundle_json(200, ['ok' => true, 'plan' => $plan]);
            return true;
        }
        if ($uri === '/master/bundle-social/settings' && $method === 'POST') {
            $env = strtolower(trim((string) ($input['environment'] ?? 'live')));
            if (!in_array($env, ['live', 'sandbox'], true)) {
                souq_bundle_json(422, ['message' => 'environment must be live or sandbox']);
                return true;
            }
            $webhookUrl = trim((string) ($input['webhook_url'] ?? ''));
            if ($webhookUrl !== '' && !preg_match('#^https://#i', $webhookUrl)) {
                souq_bundle_json(422, ['message' => 'Webhook URL must be HTTPS.']);
                return true;
            }
            $secret = trim((string) ($input['webhook_secret'] ?? ''));
            if ($secret !== '') {
                $pdo->prepare('UPDATE bundle_social_org SET environment = ?, webhook_url = ?, webhook_secret = ?, updated_at = NOW() WHERE id = 1')
                    ->execute([$env, $webhookUrl !== '' ? $webhookUrl : null, souq_bundle_encrypt($secret)]);
            } else {
                $pdo->prepare('UPDATE bundle_social_org SET environment = ?, webhook_url = ?, updated_at = NOW() WHERE id = 1')
                    ->execute([$env, $webhookUrl !== '' ? $webhookUrl : null]);
            }
            souq_bundle_log($pdo, 'save_settings', true, null, null, null);
            souq_bundle_json(200, ['ok' => true, 'data' => souq_bundle_master_payload($pdo)]);
            return true;
        }
        if ($uri === '/master/bundle-social/enabled' && $method === 'POST') {
            $enabled = filter_var($input['enabled'] ?? true, FILTER_VALIDATE_BOOLEAN);
            $pdo->prepare('UPDATE bundle_social_org SET enabled = ?, updated_at = NOW() WHERE id = 1')->execute([$enabled ? 1 : 0]);
            souq_bundle_log($pdo, $enabled ? 'enable' : 'disable', true, null, null, null);
            souq_bundle_json(200, ['ok' => true, 'enabled' => $enabled]);
            return true;
        }
        if ($uri === '/master/bundle-social/disconnect' && $method === 'POST') {
            $pdo->prepare('UPDATE bundle_social_org SET api_key = NULL, enabled = 0, connection_status = ?, organization_id = NULL, organization_name = NULL, provider_plan = NULL, subscription_status = NULL, trial_starts_at = NULL, trial_ends_at = NULL, last_error = NULL, updated_at = NOW() WHERE id = 1')
                ->execute(['disconnected']);
            souq_bundle_log($pdo, 'disconnect', true, null, null, null);
            souq_bundle_json(200, ['ok' => true, 'connection_status' => 'disconnected']);
            return true;
        }
        if ($uri === '/master/bundle-social/logs' && $method === 'GET') {
            $rows = [];
            try {
                $rows = $pdo->query('SELECT id, action, ok, http_status, latency_ms, error, created_at FROM bundle_social_api_logs ORDER BY created_at DESC LIMIT 80')->fetchAll(PDO::FETCH_ASSOC) ?: [];
            } catch (Throwable $e) {
                $rows = [];
            }
            souq_bundle_json(200, ['ok' => true, 'data' => $rows]);
            return true;
        }
        if ($uri === '/master/bundle-social/test' && $method === 'POST') {
            $org = souq_bundle_org($pdo);
            $key = souq_bundle_decrypt($org['api_key'] ?? '');
            if ($key === '') {
                souq_bundle_json(409, ['ok' => false, 'message' => 'Save the bundle.social API key first.']);
                return true;
            }
            $res = souq_bundle_http($key, 'GET', 'organization/');
            $latency = (int) ($res['latency_ms'] ?? 0);
            $http = (int) ($res['status'] ?: 502);
            if (!$res['ok']) {
                $pdo->prepare('UPDATE bundle_social_org SET connection_status = ?, last_error = ?, last_tested_at = NOW(), last_fail_at = NOW(), last_http_status = ?, last_latency_ms = ?, updated_at = NOW() WHERE id = 1')
                    ->execute(['failed', (string) $res['error'], $http, $latency]);
                souq_bundle_log($pdo, 'test', false, $http, $latency, (string) $res['error']);
                souq_bundle_json($http, [
                    'ok' => false,
                    'message' => 'API Connection Failed',
                    'error' => $res['error'],
                    'http_status' => $http,
                    'latency_ms' => $latency,
                    'data' => $res['json'],
                ]);
                return true;
            }
            $json = is_array($res['json']) ? $res['json'] : [];
            $sub = is_array($json['subscription'] ?? null) ? $json['subscription'] : [];
            $tier = strtolower((string) ($sub['tier'] ?? ''));
            $providerPlan = in_array($tier, ['free', 'pro', 'business', 'enterprise'], true) ? $tier : null;
            $sql = 'UPDATE bundle_social_org SET connection_status = ?, organization_id = ?, organization_name = ?, provider_plan = ?, subscription_status = ?, trial_starts_at = ?, trial_ends_at = ?, billing_interval = ?, period_starts_at = ?, period_ends_at = ?, cancel_at_period_end = ?, max_monthly_posts = ?, max_monthly_comments = ?, last_error = NULL, last_tested_at = NOW(), last_success_at = NOW(), last_http_status = ?, last_latency_ms = ?, updated_at = NOW()';
            $args = [
                'connected',
                (string) ($json['id'] ?? ''),
                (string) ($json['name'] ?? ''),
                $providerPlan,
                isset($sub['status']) ? (string) $sub['status'] : null,
                souq_bundle_ts($sub['trialStart'] ?? null),
                souq_bundle_ts($sub['trialEnd'] ?? null),
                isset($sub['billingInterval']) ? strtolower((string) $sub['billingInterval']) : null,
                souq_bundle_ts($sub['currentPeriodStart'] ?? null),
                souq_bundle_ts($sub['currentPeriodEnd'] ?? null),
                !empty($sub['cancelAtPeriodEnd']) ? 1 : 0,
                isset($sub['maxMonthlyPosts']) ? (int) $sub['maxMonthlyPosts'] : null,
                isset($sub['maxMonthlyComments']) ? (int) $sub['maxMonthlyComments'] : null,
                (int) ($res['status'] ?: 200),
                $latency,
            ];
            if ($providerPlan && in_array($providerPlan, ['free', 'pro', 'business'], true)) {
                $sql .= ', plan = ?';
                $args[] = $providerPlan;
            }
            $sql .= ' WHERE id = 1';
            $pdo->prepare($sql)->execute($args);
            souq_bundle_log($pdo, 'test', true, (int) ($res['status'] ?: 200), $latency, null);
            souq_bundle_json(200, [
                'ok' => true,
                'message' => 'API Connected Successfully',
                'http_status' => (int) ($res['status'] ?: 200),
                'latency_ms' => $latency,
                'data' => souq_bundle_master_payload($pdo),
            ]);
            return true;
        }
        if ($uri === '/master/bundle-social/billing' && $method === 'POST') {
            $days = (int) ($input['trial_duration_days'] ?? 14);
            $limit = (int) ($input['free_team_limit'] ?? 3);
            if ($days < 1 || $days > 30) {
                souq_bundle_json(422, ['message' => 'trial_duration_days must be between 1 and 30']);
                return true;
            }
            if ($limit < 1 || $limit > 3) {
                souq_bundle_json(422, ['message' => 'Free team limit cannot exceed the official 3 teams.']);
                return true;
            }
            $usd = $input['paid_price_usd'] ?? null;
            $sar = $input['merchant_price_sar'] ?? null;
            $cost = $input['provider_cost_usd'] ?? null;
            $paidUsd = ($usd === null || $usd === '') ? null : (float) $usd;
            if ($paidUsd !== null && $paidUsd < 0) {
                souq_bundle_json(422, ['message' => 'paid_price_usd must be 0 or more']);
                return true;
            }
            $sarVal = ($sar === null || $sar === '') ? null : (is_numeric($sar) ? (float) $sar : false);
            $costVal = ($cost === null || $cost === '') ? null : (is_numeric($cost) ? (float) $cost : false);
            if ($sarVal === false || ($sarVal !== null && $sarVal < 0) || $costVal === false || ($costVal !== null && $costVal < 0)) {
                souq_bundle_json(422, ['message' => 'Prices must be empty or 0+']);
                return true;
            }
            $sql = 'UPDATE bundle_social_org SET free_enabled = ?, trial_enabled = ?, trial_duration_days = ?, free_team_limit = ?, merchant_price_sar = ?, provider_cost_usd = ?, updated_at = NOW()';
            $args = [
                filter_var($input['free_enabled'] ?? true, FILTER_VALIDATE_BOOLEAN) ? 1 : 0,
                filter_var($input['trial_enabled'] ?? false, FILTER_VALIDATE_BOOLEAN) ? 1 : 0,
                $days,
                $limit,
                $sarVal,
                $costVal,
            ];
            if ($paidUsd !== null) {
                $sql .= ', paid_price_usd = ?';
                $args[] = $paidUsd;
            }
            $sql .= ' WHERE id = 1';
            $pdo->prepare($sql)->execute($args);
            souq_bundle_log($pdo, 'save_billing', true, null, null, 'Souq merchant price and provider cost saved separately.');
            souq_bundle_json(200, ['ok' => true, 'data' => souq_bundle_master_payload($pdo)]);
            return true;
        }
        if (preg_match('#^/master/bundle-social/stores/([^/]+)/(suspend|reactivate|activate)$#', $uri, $m) && $method === 'POST') {
            $storeKey = rawurldecode((string) $m[1]);
            $action = (string) $m[2];
            $team = souq_bundle_team_row($pdo, $storeKey);
            if (!$team) {
                $pdo->prepare('INSERT INTO bundle_social_teams (store_id, team_id, slot_type, status, access_status) VALUES (?, NULL, ?, ?, ?)')
                    ->execute([$storeKey, 'free', 'pending', 'active']);
            }
            if ($action === 'suspend') {
                $pdo->prepare('UPDATE bundle_social_teams SET access_status = ?, suspend_reason = ?, updated_at = NOW() WHERE store_id = ?')
                    ->execute(['suspended', mb_substr(trim((string) ($input['reason'] ?? 'Suspended by Master Admin')), 0, 255), $storeKey]);
                souq_bundle_log($pdo, 'suspend_store', true, null, null, $storeKey);
                souq_bundle_json(200, ['ok' => true, 'store_id' => $storeKey, 'access_status' => 'suspended']);
                return true;
            }
            if ($action === 'reactivate') {
                $pdo->prepare('UPDATE bundle_social_teams SET access_status = ?, suspend_reason = NULL, updated_at = NOW() WHERE store_id = ?')
                    ->execute(['active', $storeKey]);
                souq_bundle_log($pdo, 'reactivate_store', true, null, null, $storeKey);
                souq_bundle_json(200, ['ok' => true, 'store_id' => $storeKey, 'access_status' => 'active']);
                return true;
            }
            $pdo->prepare('UPDATE bundle_social_teams SET commercial_manual = ?, slot_type = ?, manual_activated_at = NOW(), access_status = ?, updated_at = NOW() WHERE store_id = ?')
                ->execute(['paid', 'paid', 'active', $storeKey]);
            $ensured = souq_bundle_ensure_team($pdo, $storeKey);
            souq_bundle_log($pdo, 'manual_activate', true, null, null, $storeKey);
            souq_bundle_json(200, ['ok' => true, 'store_id' => $storeKey, 'commercial_manual' => 'paid', 'team' => $ensured]);
            return true;
        }
        if (preg_match('#^/master/bundle-social/payments/([^/]+)/(approve|reject)$#', $uri, $m) && $method === 'POST') {
            $id = (string) $m[1];
            $action = (string) $m[2];
            $st = $pdo->prepare('SELECT * FROM bundle_social_payments WHERE id = ? LIMIT 1');
            $st->execute([$id]);
            $pay = $st->fetch(PDO::FETCH_ASSOC);
            if (!$pay) {
                souq_bundle_json(404, ['message' => 'Payment not found']);
                return true;
            }
            $status = $action === 'approve' ? 'approved' : 'rejected';
            $pdo->prepare('UPDATE bundle_social_payments SET status = ?, reviewed_by = ?, reviewed_at = NOW(), notes = COALESCE(?, notes) WHERE id = ?')
                ->execute([$status, 'Master Admin', $input['notes'] ?? null, $id]);
            if ($status === 'approved') {
                $ensured = souq_bundle_ensure_team($pdo, (string) $pay['store_id']);
                souq_bundle_json(200, ['ok' => true, 'status' => $status, 'team' => $ensured]);
                return true;
            }
            souq_bundle_json(200, ['ok' => true, 'status' => $status]);
            return true;
        }
        souq_bundle_json(404, ['message' => 'Unknown master bundle.social route']);
        return true;
    }

    $storeId = trim($storeId);
    if ($storeId === '') {
        souq_bundle_json(400, ['message' => 'store_id is required']);
        return true;
    }

    if ($uri === '/social/bundle/status' && $method === 'GET') {
        souq_bundle_json(200, ['ok' => true, 'data' => souq_bundle_status_payload($pdo, $storeId)]);
        return true;
    }
    if ($uri === '/social/bundle/ensure-team' && $method === 'POST') {
        $ensured = souq_bundle_ensure_team($pdo, $storeId);
        souq_bundle_json($ensured['ok'] ? 200 : (int) $ensured['code'], $ensured['ok']
            ? ['ok' => true, 'data' => souq_bundle_status_payload($pdo, $storeId)]
            : ['ok' => false, 'message' => $ensured['message']]);
        return true;
    }
    if ($uri === '/social/bundle/pay' && $method === 'POST') {
        $ref = trim((string) ($input['transaction_ref'] ?? ''));
        if (strlen($ref) < 3) {
            souq_bundle_json(422, ['message' => 'transaction_ref is required']);
            return true;
        }
        $org = souq_bundle_org($pdo);
        $id = 'bsp_' . bin2hex(random_bytes(8));
        $sar = isset($org['merchant_price_sar']) && $org['merchant_price_sar'] !== null && $org['merchant_price_sar'] !== '' ? (float) $org['merchant_price_sar'] : null;
        $pdo->prepare('INSERT INTO bundle_social_payments (id, store_id, amount_usd, amount_sar, transaction_ref, sender_name, payment_method, status, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
            ->execute([
                $id,
                $storeId,
                (float) ($org['paid_price_usd'] ?? 100),
                $sar,
                $ref,
                trim((string) ($input['sender_name'] ?? '')) ?: null,
                trim((string) ($input['payment_method'] ?? 'bank')) ?: 'bank',
                'pending',
                trim((string) ($input['notes'] ?? '')) ?: null,
            ]);
        souq_bundle_json(200, ['ok' => true, 'status' => 'pending', 'id' => $id, 'message' => 'Payment stays pending until Master approves.']);
        return true;
    }
    if ($uri === '/social/bundle/ads' && $method === 'GET') {
        souq_bundle_json(200, [
            'ok' => true,
            'available' => false,
            'items' => [],
            'message' => 'bundle.social Ads API is not available yet. No campaigns are shown.',
        ]);
        return true;
    }

    $gate = souq_bundle_require_store_team($pdo, $storeId);
    if (!$gate['ok']) {
        souq_bundle_json((int) $gate['code'], ['ok' => false, 'message' => $gate['message'], 'data' => souq_bundle_status_payload($pdo, $storeId)]);
        return true;
    }
    $key = (string) $gate['api_key'];
    $teamId = (string) $gate['team_id'];
    $paid = (bool) $gate['paid'];

    if ($uri === '/social/bundle/accounts' && $method === 'GET') {
        $res = souq_bundle_http($key, 'GET', 'team/' . rawurlencode($teamId));
        if (!$res['ok']) {
            souq_bundle_proxy_fail($res);
            return true;
        }
        souq_bundle_json(200, [
            'ok' => true,
            'store_id' => $storeId,
            'team_id' => $teamId,
            'twitter_unlocked' => $paid,
            'data' => souq_bundle_map_accounts(is_array($res['json']) ? $res['json'] : []),
        ]);
        return true;
    }
    if ($uri === '/social/bundle/connect' && $method === 'POST') {
        $type = strtoupper(trim((string) ($input['type'] ?? '')));
        if (!in_array($type, souq_bundle_platforms(), true)) {
            souq_bundle_json(422, ['message' => 'Unknown platform']);
            return true;
        }
        if ($type === 'TWITTER' && !$paid) {
            souq_bundle_json(402, ['message' => 'Twitter/X opens after $100 payment and Master approval.', 'twitter_locked' => true]);
            return true;
        }
        $redirect = trim((string) ($input['redirectUrl'] ?? ''));
        if ($redirect === '' || !preg_match('#^https?://#i', $redirect)) {
            souq_bundle_json(422, ['message' => 'redirectUrl is required']);
            return true;
        }
        $body = ['type' => $type, 'teamId' => $teamId, 'redirectUrl' => $redirect];
        if (in_array($type, ['INSTAGRAM', 'FACEBOOK'], true)) {
            $body['withMessagingScope'] = true;
        }
        if ($type === 'MASTODON') {
            $server = trim((string) ($input['serverUrl'] ?? ''));
            if ($server === '') {
                souq_bundle_json(422, ['message' => 'Mastodon needs serverUrl']);
                return true;
            }
            $body['serverUrl'] = $server;
        }
        $res = souq_bundle_http($key, 'POST', 'social-account/connect', [], $body);
        if (!$res['ok']) {
            souq_bundle_proxy_fail($res);
            return true;
        }
        souq_bundle_json(200, ['ok' => true, 'data' => $res['json']]);
        return true;
    }
    if ($uri === '/social/bundle/disconnect' && $method === 'POST') {
        $type = strtoupper(trim((string) ($input['type'] ?? '')));
        $res = souq_bundle_http($key, 'DELETE', 'social-account/disconnect', [], ['type' => $type, 'teamId' => $teamId]);
        if (!$res['ok']) {
            souq_bundle_proxy_fail($res);
            return true;
        }
        souq_bundle_json(200, ['ok' => true, 'data' => $res['json']]);
        return true;
    }
    if ($uri === '/social/bundle/posts' && $method === 'GET') {
        $query = ['teamId' => $teamId, 'limit' => 50, 'offset' => 0];
        if (!empty($_GET['status'])) {
            $query['status'] = (string) $_GET['status'];
        }
        $res = souq_bundle_http($key, 'GET', 'post/', $query);
        if (!$res['ok']) {
            souq_bundle_proxy_fail($res);
            return true;
        }
        souq_bundle_json(200, ['ok' => true, 'data' => $res['json']]);
        return true;
    }
    if ($uri === '/social/bundle/posts' && $method === 'POST') {
        $types = $input['socialAccountTypes'] ?? [];
        if (!is_array($types) || !$types) {
            souq_bundle_json(422, ['message' => 'Select at least one connected platform']);
            return true;
        }
        $types = array_values(array_unique(array_map(static fn ($t) => strtoupper((string) $t), $types)));
        if (in_array('TWITTER', $types, true) && !$paid) {
            souq_bundle_json(402, ['message' => 'Twitter/X opens after $100 payment and Master approval.', 'twitter_locked' => true]);
            return true;
        }
        $text = trim((string) ($input['text'] ?? ''));
        if ($text === '') {
            souq_bundle_json(422, ['message' => 'Post text is required']);
            return true;
        }
        $data = [];
        foreach ($types as $type) {
            $data[$type] = ['text' => $text];
        }
        $status = strtoupper((string) ($input['status'] ?? 'SCHEDULED'));
        if (!in_array($status, ['DRAFT', 'SCHEDULED'], true)) {
            $status = 'SCHEDULED';
        }
        $postDate = trim((string) ($input['postDate'] ?? ''));
        if ($postDate === '') {
            $postDate = gmdate('c');
        }
        $mediaUrl = trim((string) ($input['mediaUrl'] ?? ''));
        if ($mediaUrl !== '') {
            $up = souq_bundle_http($key, 'POST', 'upload/from-url', [], ['teamId' => $teamId, 'url' => $mediaUrl]);
            if (!$up['ok'] || !is_array($up['json']) || empty($up['json']['id'])) {
                souq_bundle_proxy_fail($up);
                return true;
            }
            $uploadId = (string) $up['json']['id'];
            foreach ($types as $type) {
                $data[$type]['uploadIds'] = [$uploadId];
            }
        }
        $res = souq_bundle_http($key, 'POST', 'post/', [], [
            'teamId' => $teamId,
            'title' => mb_substr($text, 0, 80),
            'postDate' => $postDate,
            'status' => $status,
            'socialAccountTypes' => $types,
            'data' => $data,
        ]);
        if (!$res['ok']) {
            souq_bundle_proxy_fail($res);
            return true;
        }
        souq_bundle_json(200, ['ok' => true, 'data' => $res['json']]);
        return true;
    }
    if ($uri === '/social/bundle/comments' && $method === 'GET') {
        $postId = trim((string) ($_GET['postId'] ?? $input['postId'] ?? ''));
        if ($postId === '') {
            $res = souq_bundle_http($key, 'GET', 'comment/', ['teamId' => $teamId, 'limit' => 50, 'offset' => 0]);
        } else {
            $res = souq_bundle_http($key, 'GET', 'comment/import/comments', ['teamId' => $teamId, 'postId' => $postId, 'limit' => 50, 'offset' => 0]);
        }
        if (!$res['ok']) {
            souq_bundle_proxy_fail($res);
            return true;
        }
        souq_bundle_json(200, ['ok' => true, 'data' => $res['json']]);
        return true;
    }
    if ($uri === '/social/bundle/comments/import' && $method === 'POST') {
        $postId = trim((string) ($input['postId'] ?? ''));
        $type = strtoupper(trim((string) ($input['socialAccountType'] ?? '')));
        $res = souq_bundle_http($key, 'POST', 'comment/import', [], [
            'teamId' => $teamId,
            'postId' => $postId,
            'socialAccountType' => $type,
        ]);
        if (!$res['ok']) {
            souq_bundle_proxy_fail($res);
            return true;
        }
        souq_bundle_json(200, ['ok' => true, 'data' => $res['json']]);
        return true;
    }
    if ($uri === '/social/bundle/comments' && $method === 'POST') {
        $type = strtoupper(trim((string) ($input['socialAccountType'] ?? '')));
        $text = trim((string) ($input['text'] ?? ''));
        $postId = trim((string) ($input['postId'] ?? ''));
        if ($type === 'TWITTER' && !$paid) {
            souq_bundle_json(402, ['message' => 'Twitter/X comments open after $100 payment and Master approval.']);
            return true;
        }
        $res = souq_bundle_http($key, 'POST', 'comment/', [], [
            'teamId' => $teamId,
            'title' => mb_substr($text !== '' ? $text : 'Comment', 0, 80),
            'internalPostId' => $postId,
            'postDate' => gmdate('c'),
            'status' => 'SCHEDULED',
            'socialAccountTypes' => [$type],
            'data' => [$type => ['text' => $text]],
            'fetchedParentCommentId' => $input['fetchedParentCommentId'] ?? null,
        ]);
        if (!$res['ok']) {
            souq_bundle_proxy_fail($res);
            return true;
        }
        souq_bundle_json(200, ['ok' => true, 'data' => $res['json']]);
        return true;
    }
    if ($uri === '/social/bundle/analytics' && $method === 'GET') {
        $orgGate = souq_bundle_org($pdo);
        $limits = souq_bundle_entitlements($orgGate);
        if (!($limits['analytics'] ?? false)) {
            souq_bundle_json(402, ['ok' => false, 'message' => 'Analytics stay closed until the provider confirms a paid plan or an active Pro trial.']);
            return true;
        }
        $type = strtoupper(trim((string) ($_GET['platformType'] ?? '')));
        if ($type === '') {
            souq_bundle_json(422, ['message' => 'platformType is required']);
            return true;
        }
        $res = souq_bundle_http($key, 'GET', 'analytics/social-account', ['teamId' => $teamId, 'platformType' => $type]);
        if (!$res['ok']) {
            souq_bundle_proxy_fail($res);
            return true;
        }
        souq_bundle_json(200, ['ok' => true, 'data' => $res['json']]);
        return true;
    }
    if ($uri === '/social/bundle/conversations' && $method === 'GET') {
        $limits = souq_bundle_entitlements(souq_bundle_org($pdo));
        if (!($limits['dms'] ?? false)) {
            souq_bundle_json(402, ['ok' => false, 'message' => 'Direct messages stay closed until the provider confirms Pro or Business. Free does not include DMs.']);
            return true;
        }
        $res = souq_bundle_http($key, 'GET', 'conversations/', ['teamId' => $teamId, 'limit' => 40, 'offset' => 0]);
        if (!$res['ok']) {
            souq_bundle_proxy_fail($res);
            return true;
        }
        souq_bundle_json(200, ['ok' => true, 'data' => $res['json']]);
        return true;
    }
    if (preg_match('#^/social/bundle/conversations/([^/]+)/messages$#', $uri, $m)) {
        $cid = rawurlencode((string) $m[1]);
        $limits = souq_bundle_entitlements(souq_bundle_org($pdo));
        if (!($limits['dms'] ?? false)) {
            souq_bundle_json(402, ['ok' => false, 'message' => 'Direct messages stay closed until the provider confirms Pro or Business.']);
            return true;
        }
        if ($method === 'GET') {
            $res = souq_bundle_http($key, 'GET', 'conversations/' . $cid . '/messages', ['limit' => 50]);
            if (!$res['ok']) {
                souq_bundle_proxy_fail($res);
                return true;
            }
            souq_bundle_json(200, ['ok' => true, 'data' => $res['json']]);
            return true;
        }
        if ($method === 'POST') {
            $text = trim((string) ($input['text'] ?? ''));
            if ($text === '') {
                souq_bundle_json(422, ['message' => 'Message text is required']);
                return true;
            }
            $res = souq_bundle_http($key, 'POST', 'conversations/' . $cid . '/messages', [], ['content' => ['text' => $text]]);
            if (!$res['ok']) {
                souq_bundle_proxy_fail($res);
                return true;
            }
            souq_bundle_json(200, ['ok' => true, 'data' => $res['json']]);
            return true;
        }
    }
    if ($uri === '/social/bundle/messaging/enable' && $method === 'POST') {
        $limits = souq_bundle_entitlements(souq_bundle_org($pdo));
        if (!($limits['dms'] ?? false)) {
            souq_bundle_json(402, ['ok' => false, 'message' => 'Direct messages stay closed until the provider confirms Pro or Business.']);
            return true;
        }
        $type = strtoupper(trim((string) ($input['type'] ?? '')));
        if (!in_array($type, ['INSTAGRAM', 'FACEBOOK'], true)) {
            souq_bundle_json(422, ['message' => 'Messaging enable is only for Instagram or Facebook']);
            return true;
        }
        $res = souq_bundle_http($key, 'POST', 'social-account/messaging/enable', [], [
            'teamId' => $teamId,
            'type' => $type,
        ]);
        if (!$res['ok']) {
            souq_bundle_proxy_fail($res);
            return true;
        }
        souq_bundle_json(200, ['ok' => true, 'data' => $res['json']]);
        return true;
    }
    if ($uri === '/social/bundle/automations' && $method === 'GET') {
        $limits = souq_bundle_entitlements(souq_bundle_org($pdo));
        if (!($limits['automations'] ?? false)) {
            souq_bundle_json(402, ['ok' => false, 'message' => 'Automations stay closed until the provider confirms Pro or Business.']);
            return true;
        }
        $res = souq_bundle_http($key, 'GET', 'automations', ['teamId' => $teamId, 'limit' => 50, 'offset' => 0]);
        if (!$res['ok']) {
            souq_bundle_proxy_fail($res);
            return true;
        }
        souq_bundle_json(200, ['ok' => true, 'data' => $res['json']]);
        return true;
    }
    if ($uri === '/social/bundle/automations' && $method === 'POST') {
        $limits = souq_bundle_entitlements(souq_bundle_org($pdo));
        if (!($limits['automations'] ?? false)) {
            souq_bundle_json(402, ['ok' => false, 'message' => 'Automations stay closed until the provider confirms Pro or Business.']);
            return true;
        }
        $platform = strtoupper(trim((string) ($input['platformScope'] ?? $input['platform'] ?? '')));
        $name = trim((string) ($input['name'] ?? ''));
        $accountId = trim((string) ($input['socialAccountId'] ?? ''));
        $reply = trim((string) ($input['publicReply'] ?? ''));
        $dm = trim((string) ($input['privateReply'] ?? ''));
        $keywords = $input['keywords'] ?? [];
        if (!is_array($keywords)) {
            $keywords = preg_split('/[,،]+/u', (string) $keywords) ?: [];
        }
        $keywords = array_values(array_filter(array_map(static fn ($k) => trim((string) $k), $keywords)));
        if (!in_array($platform, ['INSTAGRAM', 'FACEBOOK', 'TIKTOK'], true) || $name === '' || $accountId === '' || ($reply === '' && $dm === '')) {
            souq_bundle_json(422, ['message' => 'Name, connected account, platform, and a reply are required']);
            return true;
        }
        $steps = [];
        if ($dm !== '' && in_array($platform, ['INSTAGRAM', 'FACEBOOK'], true)) {
            $steps[] = ['type' => 'SEND_PRIVATE_REPLY', 'message' => ['text' => $dm]];
        }
        if ($reply !== '') {
            $steps[] = ['type' => 'SEND_PUBLIC_COMMENT_REPLY', 'text' => $reply];
        }
        if (!$steps) {
            souq_bundle_json(422, ['message' => 'A public reply is required']);
            return true;
        }
        $created = souq_bundle_http($key, 'POST', 'automations', [], [
            'teamId' => $teamId,
            'name' => mb_substr($name, 0, 120),
            'platformScope' => $platform,
            'definition' => [
                'trigger' => [
                    'type' => 'COMMENT_CREATED',
                    'platform' => $platform,
                    'socialAccountId' => $accountId,
                    'keywords' => $keywords,
                ],
                'steps' => $steps,
            ],
        ]);
        if (!$created['ok'] || !is_array($created['json']) || empty($created['json']['id'])) {
            souq_bundle_proxy_fail($created);
            return true;
        }
        $flowId = (string) $created['json']['id'];
        $published = souq_bundle_http($key, 'POST', 'automations/' . rawurlencode($flowId) . '/publish', [], []);
        if (!$published['ok']) {
            souq_bundle_json(200, [
                'ok' => true,
                'published' => false,
                'data' => $created['json'],
                'message' => (string) ($published['error'] ?? 'Flow saved as draft. Publish failed.'),
            ]);
            return true;
        }
        souq_bundle_json(200, ['ok' => true, 'published' => true, 'data' => $published['json'] ?: $created['json']]);
        return true;
    }

    souq_bundle_json(404, ['message' => 'Unknown bundle.social route']);
    return true;
}
