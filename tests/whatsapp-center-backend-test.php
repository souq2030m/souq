<?php

/**
 * Mandatory Backend Compliance & Isolation Tests – Souq Point WhatsApp Service Rules (Rule 9)
 * Tests: auth, permissions, multi-store isolation, DNC enforcement, marketing consent,
 *        repeat-contact warnings, credential rejection, and Arabic/English official wa.me links.
 * Run: php tests/whatsapp-center-backend-test.php
 */

declare(strict_types=1);

require_once __DIR__ . '/../public/api/whatsapp_center_ops.php';

$pdo = new PDO('sqlite::memory:');
$pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

// Minimal core commerce tables to verify real store_id isolation on orders/customers too
$pdo->exec('CREATE TABLE customers (id TEXT PRIMARY KEY, store_id TEXT NOT NULL, name TEXT, email TEXT, phone TEXT, status TEXT, total_orders INT DEFAULT 0, total_spend REAL DEFAULT 0, created_at TEXT)');
$pdo->exec('CREATE TABLE orders (id TEXT PRIMARY KEY, store_id TEXT NOT NULL, order_number TEXT, customer_id TEXT, customer_name TEXT, customer_phone TEXT, total_amount REAL DEFAULT 0, currency TEXT DEFAULT "SAR", status TEXT, payment_status TEXT, created_at TEXT)');

$pdo->prepare('INSERT INTO customers VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')->execute(['c1', 'store-a', 'Sarah A', 's@a.test', '0551234567', 'active', 3, 500, date('Y-m-d H:i:s')]);
$pdo->prepare('INSERT INTO customers VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')->execute(['c2', 'store-b', 'Omar B', 'o@b.test', '0509876543', 'active', 2, 300, date('Y-m-d H:i:s')]);
$pdo->prepare('INSERT INTO orders VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')->execute(['o1', 'store-a', 'ORD-A1', 'c1', 'Sarah A', '0551234567', 320, 'SAR', 'pending', 'pending', date('Y-m-d H:i:s')]);
$pdo->prepare('INSERT INTO orders VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')->execute(['o2', 'store-b', 'ORD-B1', 'c2', 'Omar B', '0509876543', 180, 'SAR', 'pending', 'pending', date('Y-m-d H:i:s')]);

function callApi(PDO $pdo, string $uri, string $method, string $storeId, array $input = [], ?array $session = null): array
{
    if ($session === null) {
        unset($GLOBALS['souq_store_session']);
    } else {
        $GLOBALS['souq_store_session'] = $session;
    }
    $_GET = [];
    http_response_code(200);
    ob_start();
    souq_whatsapp_center_dispatch($pdo, $uri, $method, $storeId, $input);
    $raw = (string) ob_get_clean();
    $code = http_response_code() ?: 200;
    return ['code' => $code, 'body' => json_decode($raw, true) ?: []];
}

function assertEq($actual, $expected, string $label): void
{
    if ($actual !== $expected) {
        fwrite(STDERR, "FAIL [{$label}]: expected " . var_export($expected, true) . ', got ' . var_export($actual, true) . "\n");
        exit(1);
    }
    echo "PASS: {$label}\n";
}

$adminA = ['user_id' => 'u1', 'name' => 'Owner A', 'role' => 'admin', 'store_id' => 'store-a'];
$viewerA = ['user_id' => 'u2', 'name' => 'Viewer A', 'role' => 'viewer', 'store_id' => 'store-a'];
$supportA = ['user_id' => 'u3', 'name' => 'Support A', 'role' => 'support', 'store_id' => 'store-a'];
$adminB = ['user_id' => 'u4', 'name' => 'Owner B', 'role' => 'admin', 'store_id' => 'store-b'];

// 1. Unauthenticated blocked
$r1 = callApi($pdo, '/whatsapp-center/overview', 'GET', 'store-a', [], null);
assertEq($r1['code'], 401, 'Unauthenticated request rejected with 401');

// 2. Cross-store access blocked (Rule 5)
$r2 = callApi($pdo, '/whatsapp-center/overview', 'GET', 'store-b', [], $adminA);
assertEq($r2['code'], 403, 'Store A user blocked from accessing Store B (403)');

// 3. Viewer role blocked from write operations (Rule 5)
$r3 = callApi($pdo, '/whatsapp-center/templates', 'POST', 'store-a', ['title' => 'T1', 'content' => 'Hello'], $viewerA);
assertEq($r3['code'], 403, 'Viewer role blocked from creating templates (403)');

// 4. Support role blocked from changing settings (Rule 5)
$r4 = callApi($pdo, '/whatsapp-center/settings', 'PUT', 'store-a', ['repeat_warning_hours' => 12], $supportA);
assertEq($r4['code'], 403, 'Support role blocked from modifying store settings (403)');

// 5. Rule 2: Reject WhatsApp password / cookie / session submission
$r5 = callApi($pdo, '/whatsapp-center/settings', 'PUT', 'store-a', ['whatsapp_password' => 'secret'], $adminA);
assertEq($r5['code'], 422, 'WhatsApp password submission strictly rejected (422)');
assertEq($r5['body']['code'] ?? '', 'forbidden_credential', 'Rejects forbidden credential with code');

// 6. Store A creates template & Store B cannot see or delete it (Rule 5 isolation)
$tplA = callApi($pdo, '/whatsapp-center/templates', 'POST', 'store-a', [
    'title' => 'Order Ready',
    'category' => 'orders',
    'language' => 'ar',
    'content' => 'مرحباً {{customer_name}} طلبك {{order_number}} جاهز!',
], $adminA);
assertEq($tplA['code'], 201, 'Store A admin creates template');
$tplId = (string) ($tplA['body']['data']['id'] ?? '');

$listB = callApi($pdo, '/whatsapp-center/templates', 'GET', 'store-b', [], $adminB);
assertEq(count($listB['body']['data'] ?? []), 0, 'Store B sees 0 templates from Store A');

$delCross = callApi($pdo, "/whatsapp-center/templates/{$tplId}", 'DELETE', 'store-b', [], $adminB);
assertEq($delCross['code'], 404, 'Store B cannot delete Store A template');

// 7. Rule 1, 4, 6: Prepare official wa.me link with Arabic text + honest delivery_claim = none
$prep1 = callApi($pdo, '/whatsapp-center/prepare', 'POST', 'store-a', [
    'phone' => '0551234567',
    'message' => 'مرحباً سارة، طلبك رقم #ORD-A1 جاهز للتسليم!',
    'message_type' => 'orders',
    'customer_name' => 'Sarah A',
], $adminA);
assertEq($prep1['code'], 200, 'First official wa.me link prepared cleanly');
assertEq($prep1['body']['requires_confirmation'] ?? true, false, 'No repeat warning on first contact');
assertEq($prep1['body']['manual_send_required'] ?? false, true, 'Manual send required flag true');
assertEq($prep1['body']['delivery_claim'] ?? '', 'none', 'Never claims message sent or read');
$url1 = (string) ($prep1['body']['official_url'] ?? '');
assertEq(str_starts_with($url1, 'https://wa.me/966551234567?text='), true, 'Uses official https://wa.me/ link');

// 8. Rule 4: Repeat contact warning triggers on second open within window
$prep2 = callApi($pdo, '/whatsapp-center/prepare', 'POST', 'store-a', [
    'phone' => '0551234567',
    'message' => 'Follow up message',
    'message_type' => 'follow_ups',
], $adminA);
assertEq($prep2['code'], 200, 'Second contact returns warning confirmation payload');
assertEq($prep2['body']['requires_confirmation'] ?? false, true, 'Repeated contact triggers confirmation warning');
assertEq(array_key_exists('official_url', $prep2['body']) ? $prep2['body']['official_url'] : 'missing', null, 'Does not emit URL before repeat acknowledgment');

// 9. Rule 3: Marketing message blocked without prior customer consent
$mktBlocked = callApi($pdo, '/whatsapp-center/prepare', 'POST', 'store-a', [
    'phone' => '0559998888',
    'message' => 'Special 20% sale!',
    'message_type' => 'marketing',
    'is_marketing' => true,
], $adminA);
assertEq($mktBlocked['code'], 403, 'Marketing message blocked without customer consent (403)');
assertEq($mktBlocked['body']['code'] ?? '', 'marketing_consent_required', 'Exact marketing_consent_required error code');

// Grant consent -> marketing message allowed
callApi($pdo, '/whatsapp-center/customers/meta', 'PUT', 'store-a', [
    'phone' => '0559998888',
    'marketing_consent' => true,
], $adminA);
$mktOk = callApi($pdo, '/whatsapp-center/prepare', 'POST', 'store-a', [
    'phone' => '0559998888',
    'message' => 'Special 20% sale! Reply STOP to opt out.',
    'message_type' => 'marketing',
    'is_marketing' => true,
], $adminA);
assertEq($mktOk['code'], 200, 'Marketing message allowed when prior consent is recorded');

// 10. Rule 3 & 4: Do Not Contact (Suppression) List immediately blocks contact (and stays store-isolated!)
$dncAdd = callApi($pdo, '/whatsapp-center/suppression', 'POST', 'store-a', [
    'phone' => '0551234567',
    'customer_name' => 'Sarah A',
    'reason' => 'Customer requested opt-out',
], $adminA);
assertEq($dncAdd['code'], 201, 'Added number to Store A Do Not Contact list');
$dncId = (string) ($dncAdd['body']['data']['id'] ?? '');

$blockedDnc = callApi($pdo, '/whatsapp-center/prepare', 'POST', 'store-a', [
    'phone' => '+966 55 123 4567',
    'message' => 'Hello again',
    'acknowledge_repeat' => true,
], $adminA);
assertEq($blockedDnc['code'], 403, 'Suppressed number blocked with 403');
assertEq($blockedDnc['body']['code'] ?? '', 'do_not_contact', 'Exact do_not_contact error code');

// Support cannot delete DNC entry, only admin/manager can
$dncDelDenied = callApi($pdo, "/whatsapp-center/suppression/{$dncId}", 'DELETE', 'store-a', [], $supportA);
assertEq($dncDelDenied['code'], 403, 'Support role blocked from removing DNC entry');

// Store B is NOT blocked by Store A's DNC list (independent multi-store suppression)
$storeBPrep = callApi($pdo, '/whatsapp-center/prepare', 'POST', 'store-b', [
    'phone' => '0551234567',
    'message' => 'Store B order update',
    'message_type' => 'orders',
], $adminB);
assertEq($storeBPrep['code'], 200, 'Store B has independent DNC list from Store A');

// 11. Rule 6: Sensitive data rejected server-side
$sensRes = callApi($pdo, '/whatsapp-center/prepare', 'POST', 'store-b', [
    'phone' => '0509876543',
    'message' => 'Your password: topsecret123',
], $adminB);
assertEq($sensRes['code'], 422, 'Sensitive data rejected by backend (422)');
assertEq($sensRes['body']['code'] ?? '', 'sensitive_data', 'Exact sensitive_data error code');

echo "\nAll WhatsApp Center backend compliance & isolation tests passed!\n";
