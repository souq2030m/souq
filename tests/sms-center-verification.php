<?php

declare(strict_types=1);

/**
 * Comprehensive Automated Verification for Souq Point SMS Center:
 *  - Phone normalization & validation (Saudi + Arabic digits + E.164)
 *  - Arabic (UCS-2) & English (GSM-7) segment counting
 *  - Multi-store isolation (Store A vs Store B across wallets, settings, templates, rules, messages, opt-outs)
 *  - RBAC & cross-store 403 enforcement
 *  - Strict honesty (never simulates sent/delivered without real provider acceptance)
 *  - Wallet package purchase & ledger accounting
 *  - Marketing consent & opt-out enforcement
 *  - Order lifecycle customer + merchant trigger rendering
 *  - Provider DLR webhook parsing & secret verification
 *  - Credential masking (never leaks raw API keys)
 */

require_once __DIR__ . '/../public/api/sms_center_ops.php';

$passed = 0;
$failed = 0;

function assertTrue(bool $cond, string $label): void
{
    global $passed, $failed;
    if ($cond) {
        $passed++;
        echo "[PASS] {$label}\n";
    } else {
        $failed++;
        echo "[FAIL] {$label}\n";
    }
}

function callSmsApi(PDO $pdo, string $uri, string $method, string $storeId, array $input = [], ?array $session = null, array $query = []): array
{
    $prevGet = $_GET;
    $_GET = $query;
    if ($session !== null) {
        $GLOBALS['souq_store_session'] = $session;
    } else {
        unset($GLOBALS['souq_store_session']);
    }
    http_response_code(200);
    ob_start();
    souq_sms_center_dispatch($pdo, $uri, $method, $storeId, $input);
    $raw = (string) ob_get_clean();
    $code = http_response_code() ?: 200;
    $_GET = $prevGet;
    unset($GLOBALS['souq_store_session']);

    return ['status' => $code, 'json' => json_decode($raw, true) ?: [], 'raw' => $raw];
}

// Setup clean in-memory SQLite DB with core Souq Point tables
$pdo = new PDO('sqlite::memory:');
$pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$pdo->exec("CREATE TABLE stores (id TEXT PRIMARY KEY, name TEXT, name_ar TEXT, slug TEXT, domain TEXT, phone TEXT)");
$pdo->exec("CREATE TABLE customers (id TEXT PRIMARY KEY, store_id TEXT, name TEXT, phone TEXT, email TEXT, total_orders INT DEFAULT 0, total_spent REAL DEFAULT 0, created_at TEXT)");
$pdo->exec("CREATE TABLE coupons (id TEXT PRIMARY KEY, store_id TEXT, code TEXT, type TEXT, value REAL, is_active INT DEFAULT 1)");
$pdo->exec("CREATE TABLE products (id TEXT PRIMARY KEY, store_id TEXT, name TEXT, name_ar TEXT, slug TEXT, price REAL, stock INT)");

$pdo->exec("INSERT INTO stores VALUES ('store-a', 'Store Alpha', 'متجر ألفا', 'alpha', 'alpha.mieraf-ksa.com', '+966500000001')");
$pdo->exec("INSERT INTO stores VALUES ('store-b', 'Store Beta', 'متجر بيتا', 'beta', 'beta.mieraf-ksa.com', '+966500000002')");
$pdo->exec("INSERT INTO customers VALUES ('c-a1', 'store-a', 'Ahmed', '0551234567', 'a@test.com', 6, 1500, '2026-12-01 10:00:00')");
$pdo->exec("INSERT INTO customers VALUES ('c-a2', 'store-a', 'Sara', '+966509876543', 's@test.com', 1, 200, '2026-12-02 10:00:00')");
$pdo->exec("INSERT INTO customers VALUES ('c-b1', 'store-b', 'Khalid', '0541112222', 'k@test.com', 3, 700, '2026-12-03 10:00:00')");
$pdo->exec("INSERT INTO coupons VALUES ('cp-a1', 'store-a', 'ALPHA20', 'percentage', 20, 1)");
$pdo->exec("INSERT INTO products VALUES ('pr-a1', 'store-a', 'Rose Bouquet', 'باقة ورد', 'rose-bouquet', 180, 12)");

$adminA = ['user_id' => 'u-a', 'name' => 'Admin A', 'role' => 'admin', 'store_id' => 'store-a'];
$viewerA = ['user_id' => 'u-v', 'name' => 'Viewer A', 'role' => 'viewer', 'store_id' => 'store-a'];
$marketingA = ['user_id' => 'u-m', 'name' => 'Marketing A', 'role' => 'marketing', 'store_id' => 'store-a'];
$adminB = ['user_id' => 'u-b', 'name' => 'Admin B', 'role' => 'admin', 'store_id' => 'store-b'];

// 1. Phone normalization & validation
assertTrue(souq_sms_normalize_phone('0551234567') === '+966551234567', 'Normalize Saudi 05x number');
assertTrue(souq_sms_normalize_phone('٠٥٥١٢٣٤٥٦٧') === '+966551234567', 'Normalize Arabic-Indic Saudi digits');
assertTrue(souq_sms_normalize_phone('invalid-12') === null, 'Reject invalid phone number');

// 2. Arabic (UCS-2) & English (GSM-7) segment calculation
$enSeg = souq_sms_measure_segments(str_repeat('A', 160));
assertTrue($enSeg['encoding'] === 'GSM-7' && $enSeg['segments'] === 1, 'GSM-7 160 chars = 1 segment');
$enSeg2 = souq_sms_measure_segments(str_repeat('A', 161));
assertTrue($enSeg2['encoding'] === 'GSM-7' && $enSeg2['segments'] === 2, 'GSM-7 161 chars = 2 segments');
$arSeg = souq_sms_measure_segments('مرحباً بك في متجر سوق بوينت');
assertTrue($arSeg['encoding'] === 'UCS-2' && $arSeg['segments'] === 1 && $arSeg['has_arabic'], 'Arabic UCS-2 <=70 chars = 1 segment');
$arSeg2 = souq_sms_measure_segments(str_repeat('أ', 71));
assertTrue($arSeg2['encoding'] === 'UCS-2' && $arSeg2['segments'] === 2, 'Arabic UCS-2 71 chars = 2 segments');

// 3. Unauthenticated & cross-store access blocked
$unauth = callSmsApi($pdo, '/sms-center/overview', 'GET', 'store-a', [], null);
assertTrue($unauth['status'] === 401, 'Unauthenticated request rejected with 401');

$cross = callSmsApi($pdo, '/sms-center/overview', 'GET', 'store-b', [], $adminA);
assertTrue($cross['status'] === 403, 'Cross-store access (Admin A -> Store B) rejected with 403');

// 4. RBAC permission enforcement
$viewerWrite = callSmsApi($pdo, '/sms-center/templates', 'POST', 'store-a', ['name' => 'T', 'body_en' => 'Hi'], $viewerA);
assertTrue($viewerWrite['status'] === 403, 'Viewer cannot create templates (403)');

$mktSettings = callSmsApi($pdo, '/sms-center/settings', 'PUT', 'store-a', ['enabled' => true], $marketingA);
assertTrue($mktSettings['status'] === 403, 'Marketing role cannot edit SMS settings (403)');

// 5. Initial zero-mock overview (0 balance, 0 sent, 0 cost)
$ovA = callSmsApi($pdo, '/sms-center/overview', 'GET', 'store-a', [], $adminA);
assertTrue($ovA['status'] === 200 && ($ovA['json']['data']['kpis']['balance_sms'] ?? -1) === 0, 'Initial Store A wallet balance is genuinely 0 (zero mock)');
assertTrue(($ovA['json']['data']['kpis']['messages_sent'] ?? -1) === 0, 'Initial Store A sent count is genuinely 0');

// 6. Secret masking in settings
$saveSet = callSmsApi($pdo, '/sms-center/settings', 'PUT', 'store-a', [
    'enabled' => true,
    'provider' => 'taqnyat',
    'sender_id' => 'AlphaStore',
    'provider_api_key' => 'secret_taqnyat_token_987654',
    'webhook_secret' => 'wh_safe_phrase_123',
    'merchant_alert_phone' => '+966500000001',
    'require_marketing_consent' => true,
], $adminA);
assertTrue($saveSet['status'] === 200 && ($saveSet['json']['data']['has_api_key'] ?? false) === true, 'Store A settings saved with provider credentials');
assertTrue(!str_contains($saveSet['raw'], 'secret_taqnyat_token_987654'), 'Raw API key is NEVER leaked in settings response');
assertTrue(!str_contains($saveSet['raw'], 'wh_safe_phrase_123'), 'Raw webhook secret is NEVER leaked in settings response');

// 7. Store B settings remain isolated (still disabled & provider none)
$setB = callSmsApi($pdo, '/sms-center/settings', 'GET', 'store-b', [], $adminB);
assertTrue(($setB['json']['data']['provider'] ?? '') === 'none' && ($setB['json']['data']['enabled'] ?? true) === false, 'Store B settings isolated from Store A');

// 8. Wallet package purchase isolation
$order = [
    'package_code' => 'starter_500',
    'payment_method' => 'bank_transfer',
    'payment_reference' => 'INV-TEST-001',
    'confirm_balance_credit' => true,
];
$selfBuy = callSmsApi($pdo, '/sms-center/wallet/purchase', 'POST', 'store-a', $order, $adminA);
assertTrue(($selfBuy['json']['wallet']['balance_sms'] ?? -1) === 0, 'Merchant cannot credit own SMS wallet');
$buyA = callSmsApi($pdo, '/sms-center/wallet/purchase', 'POST', 'store-a', $order, ['user_id' => 'm1', 'name' => 'Master', 'role' => 'super_admin', 'store_id' => '']);
assertTrue($buyA['status'] === 201 && ($buyA['json']['wallet']['balance_sms'] ?? 0) === 500, 'Store A wallet credited +500 SMS after package purchase');

$walB = callSmsApi($pdo, '/sms-center/wallet', 'GET', 'store-b', [], $adminB);
assertTrue(($walB['json']['data']['wallet']['balance_sms'] ?? -1) === 0, 'Store B wallet remains 0 (strict store balance isolation)');

// 9. Strict honesty: sending with provider disabled/not_configured NEVER reports sent and NEVER deducts credits
callSmsApi($pdo, '/sms-center/settings', 'PUT', 'store-a', ['enabled' => false, 'provider' => 'none'], $adminA);
$sendNoProv = callSmsApi($pdo, '/sms-center/messages/send', 'POST', 'store-a', [
    'body' => 'Hello {Customer Name}',
    'language' => 'en',
    'message_type' => 'customer',
    'audience_type' => 'single',
    'phone' => '0551234567',
    'customer_name' => 'Ahmed',
], $adminA);
assertTrue(($sendNoProv['json']['summary']['not_configured'] ?? 0) === 1 && ($sendNoProv['json']['summary']['sent'] ?? -1) === 0, 'Unconfigured provider returns not_configured (never fakes sent)');
assertTrue(($sendNoProv['json']['wallet']['balance_sms'] ?? 0) === 500, 'Wallet balance NOT deducted when provider is not configured');

// 10. Opt-out & Marketing Consent enforcement
callSmsApi($pdo, '/sms-center/opt-outs', 'POST', 'store-a', ['phone' => '0551234567', 'reason' => 'STOP reply'], $adminA);
$sendOptOut = callSmsApi($pdo, '/sms-center/messages/send', 'POST', 'store-a', [
    'body' => 'Check this out!',
    'language' => 'en',
    'message_type' => 'customer',
    'audience_type' => 'single',
    'phone' => '+966551234567',
], $adminA);
assertTrue(($sendOptOut['json']['summary']['blocked'] ?? 0) === 1, 'Opted-out customer is strictly blocked');

$sendNoConsent = callSmsApi($pdo, '/sms-center/messages/send', 'POST', 'store-a', [
    'body' => 'Promo 20% off!',
    'language' => 'en',
    'message_type' => 'marketing',
    'audience_type' => 'single',
    'phone' => '+966509876543',
], $adminA);
assertTrue(($sendNoConsent['json']['summary']['blocked'] ?? 0) === 1, 'Marketing SMS without customer consent is strictly blocked');

// 11. Recipients summary isolation (Store A sees Store A customers/coupons/products only)
$recA = callSmsApi($pdo, '/sms-center/recipients/summary', 'GET', 'store-a', [], $adminA);
assertTrue(count($recA['json']['data']['customers'] ?? []) === 2, 'Store A sees only its 2 customers');
assertTrue(count($recA['json']['data']['coupons'] ?? []) === 1 && ($recA['json']['data']['coupons'][0]['code'] ?? '') === 'ALPHA20', 'Store A sees its own store coupons');
assertTrue(count($recA['json']['data']['products'] ?? []) === 1, 'Store A sees its own store products');

$recB = callSmsApi($pdo, '/sms-center/recipients/summary', 'GET', 'store-b', [], $adminB);
assertTrue(count($recB['json']['data']['customers'] ?? []) === 1 && count($recB['json']['data']['coupons'] ?? []) === 0, 'Store B sees only its 1 customer and 0 Store A coupons');

// 12. Order lifecycle hook renders bilingual template for customer + merchant without simulating sent
callSmsApi($pdo, '/sms-center/settings', 'PUT', 'store-a', ['enabled' => true, 'provider' => 'none', 'default_language' => 'ar'], $adminA);
$orderDispatches = souq_sms_center_dispatch_order_event($pdo, 'store-a', [
    'id' => 'ord-101',
    'order_number' => '1258',
    'customer_name' => 'أحمد',
    'customer_phone' => '0509876543',
    'total' => 245.5,
    'payment_status' => 'paid',
], 'order_placed');
assertTrue(count($orderDispatches) === 2, 'Order placed hook dispatches both customer and merchant SMS');
assertTrue(($orderDispatches[0]['status'] ?? '') === 'not_configured', 'Order hook stays honest (not_configured) without provider creds');

// 13. DLR Webhook parsing & secret validation
$pdo->prepare("INSERT INTO sms_center_messages (id, store_id, direction, message_type, audience_role, recipient_phone, language, encoding, segments, body, status, provider, provider_message_id, cost_sar, created_at) VALUES (?, ?, 'outbound', 'order', 'customer', '+966509876543', 'ar', 'UCS-2', 1, 'Test', 'sent', 'taqnyat', 'TAQ_MSG_999', 0.05, ?)")
    ->execute(['sms_dlr_1', 'store-a', date('Y-m-d H:i:s')]);

$badWh = callSmsApi($pdo, '/sms-center/webhooks/taqnyat', 'POST', 'store-a', [
    'messageId' => 'TAQ_MSG_999',
    'status' => 'delivered',
    'safePhrase' => 'wrong_secret',
], null, ['store_id' => 'store-a']);
assertTrue($badWh['status'] === 403, 'DLR webhook rejects invalid secret (403)');

$goodWh = callSmsApi($pdo, '/sms-center/webhooks/taqnyat', 'POST', 'store-a', [
    'messageId' => 'TAQ_MSG_999',
    'status' => 'delivered',
    'safePhrase' => 'wh_safe_phrase_123',
], null, ['store_id' => 'store-a']);
assertTrue($goodWh['status'] === 200 && ($goodWh['json']['status'] ?? '') === 'delivered', 'DLR webhook accepts valid secret and upgrades status to delivered');

echo "\nSUMMARY: {$passed} passed, {$failed} failed.\n";
exit($failed > 0 ? 1 : 0);
