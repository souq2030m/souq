/**
 * Honest AI pay: strip fake bank IBAN, add Moyasar online when secret present,
 * never Instant-approve without gateway.
 */
import fs from 'fs';

const FILES = ['public/api/live_extensions.php', 'public/api/live_extensions_r2.php'];

const FAKE_BANK = `            'bank_transfer_details' => [
                'bank_name_ar' => 'مصرف الراجحي',
                'bank_name_en' => 'Al Rajhi Bank',
                'beneficiary_name_ar' => 'منصة سوق للحلول التقنية (يونيتيك السعودية)',
                'beneficiary_name_en' => 'Souq Platform E-Commerce (Unityteck KSA)',
                'iban' => 'SA0380000456608010123456',
                'account_number' => '456608010123456',
                'stc_pay_phone' => '+966 50 123 4567',
                'vat_number' => '310123456700003',
            ],`;

const REAL_BANK = `            'bank_transfer_details' => (static function () {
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
            })(),`;

const ONLINE_ROUTE = `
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
        $pkgMap = [
            'ai_low' => ['label_en' => 'AI Starter Suite', 'label_ar' => 'باقة الذكاء الأساسية', 'price_sar' => 99, 'image_quota' => 50, 'text_tokens' => 150000, 'auto_questions' => 50, 'calling_minutes' => 30],
            'ai_medium' => ['label_en' => 'AI Growth Pro', 'label_ar' => 'باقة ذكاء النمو المتقدم', 'price_sar' => 249, 'image_quota' => 200, 'text_tokens' => 500000, 'auto_questions' => 200, 'calling_minutes' => 120],
            'ai_high' => ['label_en' => 'AI Enterprise Unlimited', 'label_ar' => 'باقة المؤسسات اللامحدودة', 'price_sar' => 499, 'image_quota' => 1000, 'text_tokens' => 2000000, 'auto_questions' => 1000, 'calling_minutes' => 500],
        ];
        if ($packageId === '' || !isset($pkgMap[$packageId])) {
            http_response_code(422);
            echo json_encode(['ok' => false, 'message' => 'Invalid package_id.']);
            return true;
        }
        $pkg = $pkgMap[$packageId];
        $amountHalalas = (int) round(((float)$pkg['price_sar']) * 100);
        $cardNumber = preg_replace('/\\s+/', '', (string)($body['card_number'] ?? ''));
        $name = trim((string)($body['cardholder_name'] ?? ''));
        $month = str_pad(preg_replace('/\\D/', '', (string)($body['expiry_month'] ?? '')), 2, '0', STR_PAD_LEFT);
        $year = preg_replace('/\\D/', '', (string)($body['expiry_year'] ?? ''));
        if (strlen($year) === 2) {
            $year = '20' . $year;
        }
        $cvc = preg_replace('/\\D/', '', (string)($body['cvc'] ?? ''));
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

`;

for (const file of FILES) {
  let s = fs.readFileSync(file, 'utf8');
  if (s.includes(FAKE_BANK)) {
    s = s.replace(FAKE_BANK, REAL_BANK);
    console.log(file, 'bank details → env/real-only');
  } else if (s.includes("'online_payment' =>")) {
    console.log(file, 'bank already patched');
  } else {
    console.warn(file, 'fake bank block not found');
  }
  if (!s.includes("'/ai-suite/payment/online'")) {
    const anchor = `    if ($uri === '/ai-suite/payment/submit' && $method === 'POST') {`;
    if (!s.includes(anchor)) throw new Error('payment/submit anchor missing in ' + file);
    s = s.replace(anchor, ONLINE_ROUTE + anchor);
    console.log(file, 'added payment/online');
  } else {
    console.log(file, 'payment/online already present');
  }
  fs.writeFileSync(file, s);
}
console.log('OK');
