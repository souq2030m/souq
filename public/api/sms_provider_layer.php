<?php

/**
 * Souq Point – SMS Center Official Provider Integration Layer
 *
 * Implements real HTTP adapters strictly according to official provider API docs:
 *  - Taqnyat (KSA):  https://api.taqnyat.sa/v1/messages, /account/balance, /v1/messages/senders
 *  - Unifonic (KSA): https://el.cloud.unifonic.com/rest/SMS/messages
 *  - Msegat (KSA):   https://www.msegat.com/gw/sendsms.php, /gw/Credits.php
 *  - Twilio:         https://api.twilio.com/2010-04-01/Accounts/{AccountSid}/Messages.json
 *
 * HONESTY LAW:
 *  - NEVER simulates or fabricates a "sent" or "delivered" SMS result.
 *  - Returns "not_configured" when credentials are missing or disabled.
 *  - Returns "sent" ONLY after a real HTTP 2xx provider acceptance with real response payload.
 *  - Status upgrades to "delivered" ONLY from real provider DLR webhook callbacks.
 */

declare(strict_types=1);

/**
 * Normalize phone number to E.164 format (+9665xxxxxxxx for KSA, or +<country><digits>).
 */
function souq_sms_normalize_phone(?string $raw): ?string
{
    if ($raw === null) {
        return null;
    }
    $trimmed = trim($raw);
    if ($trimmed === '') {
        return null;
    }
    // Convert Arabic-Indic and Eastern Arabic digits to ASCII digits
    $arabicDigits = ['٠','١','٢','٣','٤','٥','٦','٧','٨','٩','۰','۱','۲','۳','۴','۵','۶','۷','۸','۹'];
    $asciiDigits  = ['0','1','2','3','4','5','6','7','8','9','0','1','2','3','4','5','6','7','8','9'];
    $trimmed = str_replace($arabicDigits, $asciiDigits, $trimmed);

    $cleaned = preg_replace('/[^\d+]/', '', $trimmed) ?? '';
    $cleaned = ltrim($cleaned, '+');
    if (str_starts_with($cleaned, '00')) {
        $cleaned = substr($cleaned, 2);
    }

    // KSA formats: 05XXXXXXXX -> +9665XXXXXXXX, 5XXXXXXXX -> +9665XXXXXXXX
    if (preg_match('/^05(\d{8})$/', $cleaned, $m)) {
        return '+9665' . $m[1];
    }
    if (preg_match('/^5(\d{8})$/', $cleaned, $m)) {
        return '+9665' . $m[1];
    }
    if (preg_match('/^9660?5(\d{8})$/', $cleaned, $m)) {
        return '+9665' . $m[1];
    }

    // Generic international E.164 (8 to 15 digits)
    if (preg_match('/^[1-9]\d{7,14}$/', $cleaned)) {
        return '+' . $cleaned;
    }

    return null;
}

function souq_sms_is_valid_phone(?string $raw): bool
{
    return souq_sms_normalize_phone($raw) !== null;
}

/**
 * Calculate accurate SMS encoding (GSM-7 vs UCS-2) and segment count.
 * Supports Arabic & English accurately.
 *
 * @return array{encoding:string,characters:int,segments:int,per_segment:int,has_arabic:bool}
 */
function souq_sms_measure_segments(string $body): array
{
    $len = mb_strlen($body, 'UTF-8');
    if ($len === 0) {
        return [
            'encoding' => 'GSM-7',
            'characters' => 0,
            'segments' => 0,
            'per_segment' => 160,
            'has_arabic' => false,
        ];
    }

    $hasArabic = (bool) preg_match('/[\x{0600}-\x{06FF}\x{0750}-\x{077F}\x{08A0}-\x{08FF}]/u', $body);

    // Standard GSM 03.38 basic + extended character check
    $gsmBasic = "@£\$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà";
    $gsmExt   = "^{}\\[~]|€";

    $isGsm = true;
    $gsmUnits = 0;
    for ($i = 0; $i < $len; $i++) {
        $ch = mb_substr($body, $i, 1, 'UTF-8');
        if (mb_strpos($gsmBasic, $ch, 0, 'UTF-8') !== false) {
            $gsmUnits += 1;
        } elseif (mb_strpos($gsmExt, $ch, 0, 'UTF-8') !== false) {
            $gsmUnits += 2;
        } else {
            $isGsm = false;
            break;
        }
    }

    if ($isGsm) {
        $segments = $gsmUnits <= 160 ? 1 : (int) ceil($gsmUnits / 153);
        $perSeg = $gsmUnits <= 160 ? 160 : 153;
        return [
            'encoding' => 'GSM-7',
            'characters' => $gsmUnits,
            'segments' => $segments,
            'per_segment' => $perSeg,
            'has_arabic' => false,
        ];
    }

    // UCS-2 (Arabic / Unicode)
    $segments = $len <= 70 ? 1 : (int) ceil($len / 67);
    $perSeg = $len <= 70 ? 70 : 67;
    return [
        'encoding' => 'UCS-2',
        'characters' => $len,
        'segments' => $segments,
        'per_segment' => $perSeg,
        'has_arabic' => $hasArabic,
    ];
}

/**
 * Low-level HTTP transport using cURL (with stream fallback) — real HTTP only.
 *
 * @param array<string,string> $headers
 * @return array{ok:bool,http_status:int,body:string,json:?array,error:?string}
 */
function souq_sms_http_request(
    string $method,
    string $url,
    array $headers = [],
    ?string $rawBody = null,
    ?array $basicAuth = null,
    int $timeoutSeconds = 20
): array {
    $method = strtoupper($method);
    require_once __DIR__ . '/session_lite.php';
    $pin = souq_net_pin($url);
    if ($pin === null) {
        return ['ok' => false, 'http_status' => 0, 'body' => '', 'json' => null, 'error' => 'Provider URL must be a public HTTPS address.'];
    }

    if (function_exists('curl_init')) {
        $ch = curl_init($url);
        if ($ch === false) {
            return ['ok' => false, 'http_status' => 0, 'body' => '', 'json' => null, 'error' => 'Failed to initialize cURL.'];
        }
        $headerLines = [];
        foreach ($headers as $k => $v) {
            $headerLines[] = $k . ': ' . $v;
        }
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_CUSTOMREQUEST => $method,
            CURLOPT_TIMEOUT => $timeoutSeconds,
            CURLOPT_CONNECTTIMEOUT => min(10, $timeoutSeconds),
            CURLOPT_HTTPHEADER => $headerLines,
            CURLOPT_FOLLOWLOCATION => false,
            CURLOPT_RESOLVE => [$pin],
            CURLOPT_SSL_VERIFYPEER => true,
        ]);
        if ($rawBody !== null && $method !== 'GET') {
            curl_setopt($ch, CURLOPT_POSTFIELDS, $rawBody);
        }
        if ($basicAuth !== null && count($basicAuth) === 2) {
            curl_setopt($ch, CURLOPT_USERPWD, $basicAuth[0] . ':' . $basicAuth[1]);
        }
        $responseBody = curl_exec($ch);
        $curlErr = curl_error($ch);
        $httpCode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        if ($responseBody === false) {
            return [
                'ok' => false,
                'http_status' => $httpCode,
                'body' => '',
                'json' => null,
                'error' => $curlErr !== '' ? $curlErr : 'HTTP transport error.',
            ];
        }
        $bodyStr = (string) $responseBody;
        $decoded = json_decode($bodyStr, true);
        return [
            'ok' => $httpCode >= 200 && $httpCode < 300,
            'http_status' => $httpCode,
            'body' => $bodyStr,
            'json' => is_array($decoded) ? $decoded : null,
            'error' => null,
        ];
    }

    // Fallback: PHP streams if cURL extension is unavailable
    $headerLines = [];
    foreach ($headers as $k => $v) {
        $headerLines[] = $k . ': ' . $v;
    }
    if ($basicAuth !== null && count($basicAuth) === 2) {
        $headerLines[] = 'Authorization: Basic ' . base64_encode($basicAuth[0] . ':' . $basicAuth[1]);
    }
    $ctx = stream_context_create([
        'http' => [
            'method' => $method,
            'header' => implode("\r\n", $headerLines),
            'content' => $rawBody ?? '',
            'timeout' => $timeoutSeconds,
            'ignore_errors' => true,
            'follow_location' => 0,
        ],
    ]);
    $responseBody = @file_get_contents($url, false, $ctx);
    $httpCode = 0;
    if (isset($http_response_header) && is_array($http_response_header)) {
        foreach ($http_response_header as $h) {
            if (preg_match('#^HTTP/\S+\s+(\d{3})#', $h, $m)) {
                $httpCode = (int) $m[1];
                break;
            }
        }
    }
    if ($responseBody === false) {
        return ['ok' => false, 'http_status' => $httpCode, 'body' => '', 'json' => null, 'error' => 'HTTP request failed.'];
    }
    $decoded = json_decode((string) $responseBody, true);
    return [
        'ok' => $httpCode >= 200 && $httpCode < 300,
        'http_status' => $httpCode,
        'body' => (string) $responseBody,
        'json' => is_array($decoded) ? $decoded : null,
        'error' => null,
    ];
}

/**
 * Resolve effective provider credentials: store settings first, then env fallback (only if store opted into provider).
 *
 * @param array<string,mixed> $settings
 * @return array<string,string>
 */
function souq_sms_resolve_credentials(array $settings): array
{
    $provider = strtolower(trim((string) ($settings['provider'] ?? 'none')));
    $senderId = trim((string) ($settings['sender_id'] ?? ''));
    $apiKey   = trim((string) ($settings['provider_api_key'] ?? ''));
    $appSid   = trim((string) ($settings['provider_app_sid'] ?? ''));
    $username = trim((string) ($settings['provider_username'] ?? ''));
    $baseUrl  = trim((string) ($settings['provider_base_url'] ?? ''));

    return [
        'provider' => $provider,
        'sender_id' => $senderId,
        'api_key' => $apiKey,
        'app_sid' => $appSid,
        'username' => $username,
        'base_url' => $baseUrl,
        'webhook_url' => trim((string) ($settings['webhook_url'] ?? '')),
    ];
}

/**
 * Validate whether provider credentials are complete enough to attempt a real HTTP send.
 *
 * @param array<string,mixed> $settings
 * @return array{ready:bool,provider:string,reason:?string,reason_ar:?string}
 */
function souq_sms_check_provider_readiness(array $settings): array
{
    $enabled = !empty($settings['enabled']);
    $creds = souq_sms_resolve_credentials($settings);
    $provider = $creds['provider'];

    if (!$enabled) {
        return [
            'ready' => false,
            'provider' => $provider,
            'reason' => 'SMS sending is disabled in SMS Settings.',
            'reason_ar' => 'إرسال الرسائل النصية معطّل في إعدادات الرسائل.',
        ];
    }

    if ($provider === '' || $provider === 'none') {
        return [
            'ready' => false,
            'provider' => 'none',
            'reason' => 'No SMS provider is configured. Configure Taqnyat, Unifonic, Msegat, or Twilio in SMS Settings.',
            'reason_ar' => 'لم يتم ربط مزود رسائل نصية بعد. يرجى إعداد تقنيات أو يونيفونيك أو مسجات أو تويليو من الإعدادات.',
        ];
    }

    if ($creds['sender_id'] === '') {
        return [
            'ready' => false,
            'provider' => $provider,
            'reason' => 'Sender ID is required by your SMS provider.',
            'reason_ar' => 'اسم المرسل (Sender ID) مطلوب لدى مزود الرسائل النصية.',
        ];
    }

    switch ($provider) {
        case 'taqnyat':
            if ($creds['api_key'] === '') {
                return [
                    'ready' => false,
                    'provider' => 'taqnyat',
                    'reason' => 'Taqnyat Bearer Token (API Key) is missing.',
                    'reason_ar' => 'مفتاح API (Bearer Token) لمزود تقنيات غير مضبوط.',
                ];
            }
            return ['ready' => true, 'provider' => 'taqnyat', 'reason' => null, 'reason_ar' => null];

        case 'unifonic':
            if ($creds['app_sid'] === '' && $creds['api_key'] === '') {
                return [
                    'ready' => false,
                    'provider' => 'unifonic',
                    'reason' => 'Unifonic AppSid is missing.',
                    'reason_ar' => 'معرف التطبيق (AppSid) لمزود يونيفونيك غير مضبوط.',
                ];
            }
            return ['ready' => true, 'provider' => 'unifonic', 'reason' => null, 'reason_ar' => null];

        case 'msegat':
            if ($creds['username'] === '' || $creds['api_key'] === '') {
                return [
                    'ready' => false,
                    'provider' => 'msegat',
                    'reason' => 'Msegat userName and apiKey are both required.',
                    'reason_ar' => 'اسم المستخدم ومفتاح API لمزود مسجات مطلوبان معاً.',
                ];
            }
            return ['ready' => true, 'provider' => 'msegat', 'reason' => null, 'reason_ar' => null];

        case 'twilio':
            if ($creds['app_sid'] === '' || $creds['api_key'] === '') {
                return [
                    'ready' => false,
                    'provider' => 'twilio',
                    'reason' => 'Twilio Account SID and Auth Token are both required.',
                    'reason_ar' => 'معرف الحساب (Account SID) ورمز المصادقة (Auth Token) لتويليو مطلوبان.',
                ];
            }
            return ['ready' => true, 'provider' => 'twilio', 'reason' => null, 'reason_ar' => null];

        default:
            return [
                'ready' => false,
                'provider' => $provider,
                'reason' => 'Unsupported SMS provider: ' . $provider,
                'reason_ar' => 'مزود الرسائل النصية غير مدعوم: ' . $provider,
            ];
    }
}

/**
 * Send a real SMS through the configured official provider API.
 * NEVER fakes or simulates a sent result.
 *
 * @param array<string,mixed> $settings
 * @param array<string,mixed> $options  ['correlation_id' => ..., 'scheduled_at' => ..., 'callback_url' => ...]
 * @return array{status:string,provider:string,message_id:?string,http_status:?int,provider_cost:?float,provider_balance:?float,currency:?string,error:?string}
 */
function souq_sms_provider_send(string $toE164, string $body, array $settings, array $options = []): array
{
    $readiness = souq_sms_check_provider_readiness($settings);
    if (!$readiness['ready']) {
        return [
            'status' => 'not_configured',
            'provider' => $readiness['provider'],
            'message_id' => null,
            'http_status' => null,
            'provider_cost' => null,
            'provider_balance' => null,
            'currency' => null,
            'error' => $readiness['reason'],
        ];
    }

    $creds = souq_sms_resolve_credentials($settings);
    $provider = $creds['provider'];
    $digitsOnly = preg_replace('/[^\d]/', '', $toE164) ?? '';
    $correlationId = (string) ($options['correlation_id'] ?? '');
    $callbackUrl = trim((string) ($options['callback_url'] ?? $creds['webhook_url'] ?? ''));

    if ($provider === 'taqnyat') {
        $base = rtrim($creds['base_url'] !== '' ? $creds['base_url'] : 'https://api.taqnyat.sa', '/');
        $payload = [
            'recipients' => [$digitsOnly],
            'body' => $body,
            'sender' => $creds['sender_id'],
        ];
        if (!empty($options['scheduled_at'])) {
            $ts = strtotime((string) $options['scheduled_at']);
            if ($ts !== false) {
                $payload['scheduledDatetime'] = date('Y-m-d\TH:i', $ts);
            }
        }
        $res = souq_sms_http_request(
            'POST',
            $base . '/v1/messages',
            [
                'Authorization' => 'Bearer ' . $creds['api_key'],
                'Content-Type' => 'application/json; charset=UTF-8',
                'Accept' => 'application/json',
            ],
            json_encode($payload, JSON_UNESCAPED_UNICODE)
        );
        $json = $res['json'] ?? [];
        $statusCode = isset($json['statusCode']) ? (int) $json['statusCode'] : $res['http_status'];
        if ($res['ok'] && ($statusCode === 200 || $statusCode === 201 || isset($json['messageId']))) {
            $mid = isset($json['messageId']) ? (string) $json['messageId']
                : (isset($json['data']['messageId']) ? (string) $json['data']['messageId'] : null);
            return [
                'status' => 'sent',
                'provider' => 'taqnyat',
                'message_id' => $mid,
                'http_status' => $res['http_status'],
                'provider_cost' => isset($json['cost']) ? (float) $json['cost'] : null,
                'provider_balance' => null,
                'currency' => 'SAR',
                'error' => null,
            ];
        }
        $err = $res['error'] ?? ($json['message'] ?? $json['error'] ?? ('Taqnyat HTTP ' . $res['http_status']));
        return [
            'status' => 'failed',
            'provider' => 'taqnyat',
            'message_id' => null,
            'http_status' => $res['http_status'] ?: null,
            'provider_cost' => null,
            'provider_balance' => null,
            'currency' => null,
            'error' => is_string($err) ? $err : json_encode($err),
        ];
    }

    if ($provider === 'unifonic') {
        $base = rtrim($creds['base_url'] !== '' ? $creds['base_url'] : 'https://el.cloud.unifonic.com', '/');
        $appSid = $creds['app_sid'] !== '' ? $creds['app_sid'] : $creds['api_key'];
        $form = [
            'AppSid' => $appSid,
            'SenderID' => $creds['sender_id'],
            'Recipient' => $digitsOnly,
            'Body' => $body,
            'responseType' => 'JSON',
        ];
        if ($correlationId !== '') {
            $form['CorrelationID'] = $correlationId;
        }
        if ($callbackUrl !== '' && str_starts_with($callbackUrl, 'https://')) {
            $form['statusCallback'] = $callbackUrl;
        }
        $res = souq_sms_http_request(
            'POST',
            $base . '/rest/SMS/messages',
            [
                'Content-Type' => 'application/x-www-form-urlencoded',
                'Accept' => 'application/json',
            ],
            http_build_query($form)
        );
        $json = $res['json'] ?? [];
        $ok = $res['ok'] && (
            ($json['success'] ?? null) === true
            || ($json['success'] ?? null) === 'true'
            || (($json['errorCode'] ?? '') === 'ER-00')
            || isset($json['data']['MessageID'])
        );
        if ($ok) {
            $data = is_array($json['data'] ?? null) ? $json['data'] : [];
            $mid = isset($data['MessageID']) ? (string) $data['MessageID']
                : (isset($json['MessageID']) ? (string) $json['MessageID'] : null);
            return [
                'status' => 'sent',
                'provider' => 'unifonic',
                'message_id' => $mid,
                'http_status' => $res['http_status'],
                'provider_cost' => isset($data['Cost']) ? (float) $data['Cost'] : null,
                'provider_balance' => isset($data['Balance']) ? (float) $data['Balance'] : null,
                'currency' => isset($data['CurrencyCode']) ? (string) $data['CurrencyCode'] : 'SAR',
                'error' => null,
            ];
        }
        $err = $res['error'] ?? ($json['message'] ?? $json['errorCode'] ?? ('Unifonic HTTP ' . $res['http_status']));
        return [
            'status' => 'failed',
            'provider' => 'unifonic',
            'message_id' => null,
            'http_status' => $res['http_status'] ?: null,
            'provider_cost' => null,
            'provider_balance' => null,
            'currency' => null,
            'error' => is_string($err) ? $err : json_encode($err),
        ];
    }

    if ($provider === 'msegat') {
        $base = rtrim($creds['base_url'] !== '' ? $creds['base_url'] : 'https://www.msegat.com', '/');
        $payload = [
            'userName' => $creds['username'],
            'apiKey' => $creds['api_key'],
            'userSender' => $creds['sender_id'],
            'numbers' => $digitsOnly,
            'msg' => $body,
            'reqBulkId' => true,
            'reqFilter' => true,
            'By' => 'SouqPoint',
        ];
        if ($correlationId !== '') {
            $payload['ReferenceID'] = $correlationId;
        }
        if (!empty($options['scheduled_at'])) {
            $ts = strtotime((string) $options['scheduled_at']);
            if ($ts !== false) {
                $payload['timeToSend'] = 'later';
                $payload['exactTime'] = date('Y-m-d H:i:s', $ts);
            }
        }
        $res = souq_sms_http_request(
            'POST',
            $base . '/gw/sendsms.php',
            [
                'Content-Type' => 'application/json; charset=UTF-8',
                'Accept' => 'application/json',
            ],
            json_encode($payload, JSON_UNESCAPED_UNICODE)
        );
        $json = $res['json'] ?? [];
        $code = (string) ($json['code'] ?? trim($res['body']));
        if ($res['ok'] && ($code === '1' || strcasecmp($code, 'Success') === 0 || str_starts_with($code, '1-'))) {
            $mid = isset($json['bulkId']) ? (string) $json['bulkId']
                : (str_contains($code, '-') ? explode('-', $code, 2)[1] : null);
            return [
                'status' => 'sent',
                'provider' => 'msegat',
                'message_id' => $mid,
                'http_status' => $res['http_status'],
                'provider_cost' => null,
                'provider_balance' => null,
                'currency' => 'SAR',
                'error' => null,
            ];
        }
        $msegatErrors = [
            'M0001' => 'Variables missing',
            'M0002' => 'Invalid Msegat login credentials',
            '1050' => 'Message body is empty',
            '1060' => 'Insufficient Msegat balance',
            '1110' => 'Sender name is missing or not approved',
        ];
        $err = $res['error'] ?? ($json['message'] ?? ($msegatErrors[$code] ?? ('Msegat error ' . $code)));
        return [
            'status' => 'failed',
            'provider' => 'msegat',
            'message_id' => null,
            'http_status' => $res['http_status'] ?: null,
            'provider_cost' => null,
            'provider_balance' => null,
            'currency' => null,
            'error' => is_string($err) ? $err : json_encode($err),
        ];
    }

    if ($provider === 'twilio') {
        $base = rtrim($creds['base_url'] !== '' ? $creds['base_url'] : 'https://api.twilio.com', '/');
        $accountSid = $creds['app_sid'];
        $authToken = $creds['api_key'];
        $form = [
            'From' => $creds['sender_id'],
            'To' => $toE164,
            'Body' => $body,
        ];
        if ($callbackUrl !== '' && str_starts_with($callbackUrl, 'https://')) {
            $form['StatusCallback'] = $callbackUrl;
        }
        $res = souq_sms_http_request(
            'POST',
            $base . '/2010-04-01/Accounts/' . rawurlencode($accountSid) . '/Messages.json',
            [
                'Content-Type' => 'application/x-www-form-urlencoded',
                'Accept' => 'application/json',
            ],
            http_build_query($form),
            [$accountSid, $authToken]
        );
        $json = $res['json'] ?? [];
        if ($res['ok'] && !empty($json['sid'])) {
            return [
                'status' => 'sent',
                'provider' => 'twilio',
                'message_id' => (string) $json['sid'],
                'http_status' => $res['http_status'],
                'provider_cost' => isset($json['price']) && is_numeric($json['price']) ? abs((float) $json['price']) : null,
                'provider_balance' => null,
                'currency' => isset($json['price_unit']) ? (string) $json['price_unit'] : 'USD',
                'error' => null,
            ];
        }
        $err = $res['error'] ?? ($json['message'] ?? ('Twilio HTTP ' . $res['http_status']));
        return [
            'status' => 'failed',
            'provider' => 'twilio',
            'message_id' => null,
            'http_status' => $res['http_status'] ?: null,
            'provider_cost' => null,
            'provider_balance' => null,
            'currency' => null,
            'error' => is_string($err) ? $err : json_encode($err),
        ];
    }

    return [
        'status' => 'not_configured',
        'provider' => $provider,
        'message_id' => null,
        'http_status' => null,
        'provider_cost' => null,
        'provider_balance' => null,
        'currency' => null,
        'error' => 'Unsupported SMS provider.',
    ];
}

/**
 * Live connection & balance check against official provider endpoints (Taqnyat / Msegat / Twilio).
 *
 * @param array<string,mixed> $settings
 * @return array{ok:bool,provider:string,connected:bool,balance:?string,currency:?string,account_status:?string,senders:array<int,array{name:string,status:string}>,error:?string}
 */
function souq_sms_provider_verify_connection(array $settings): array
{
    $creds = souq_sms_resolve_credentials($settings);
    $provider = $creds['provider'];

    if ($provider === '' || $provider === 'none') {
        return [
            'ok' => false,
            'provider' => 'none',
            'connected' => false,
            'balance' => null,
            'currency' => null,
            'account_status' => 'not_configured',
            'senders' => [],
            'error' => 'Select an SMS provider and enter credentials first.',
        ];
    }

    if ($provider === 'taqnyat') {
        if ($creds['api_key'] === '') {
            return [
                'ok' => false, 'provider' => 'taqnyat', 'connected' => false,
                'balance' => null, 'currency' => null, 'account_status' => 'missing_credentials',
                'senders' => [], 'error' => 'Taqnyat Bearer Token is required.',
            ];
        }
        $base = rtrim($creds['base_url'] !== '' ? $creds['base_url'] : 'https://api.taqnyat.sa', '/');
        $balRes = souq_sms_http_request('GET', $base . '/account/balance', [
            'Authorization' => 'Bearer ' . $creds['api_key'],
            'Accept' => 'application/json',
        ]);
        if (!$balRes['ok']) {
            return [
                'ok' => false, 'provider' => 'taqnyat', 'connected' => false,
                'balance' => null, 'currency' => null, 'account_status' => 'error',
                'senders' => [],
                'error' => $balRes['error'] ?? ($balRes['json']['message'] ?? ('Taqnyat HTTP ' . $balRes['http_status'])),
            ];
        }
        $balJson = $balRes['json'] ?? [];
        $sendersRes = souq_sms_http_request('GET', $base . '/v1/messages/senders', [
            'Authorization' => 'Bearer ' . $creds['api_key'],
            'Accept' => 'application/json',
        ]);
        $senders = [];
        if ($sendersRes['ok'] && is_array($sendersRes['json']['senders'] ?? null)) {
            foreach ($sendersRes['json']['senders'] as $s) {
                if (is_array($s) && !empty($s['senderName'])) {
                    $senders[] = [
                        'name' => (string) $s['senderName'],
                        'status' => strtolower((string) ($s['status'] ?? 'active')),
                    ];
                }
            }
        }
        return [
            'ok' => true,
            'provider' => 'taqnyat',
            'connected' => true,
            'balance' => isset($balJson['balance']) ? (string) $balJson['balance'] : null,
            'currency' => (string) ($balJson['currency'] ?? 'SAR'),
            'account_status' => (string) ($balJson['accountStatus'] ?? 'active'),
            'senders' => $senders,
            'error' => null,
        ];
    }

    if ($provider === 'msegat') {
        if ($creds['username'] === '' || $creds['api_key'] === '') {
            return [
                'ok' => false, 'provider' => 'msegat', 'connected' => false,
                'balance' => null, 'currency' => null, 'account_status' => 'missing_credentials',
                'senders' => [], 'error' => 'Msegat userName and apiKey are required.',
            ];
        }
        $base = rtrim($creds['base_url'] !== '' ? $creds['base_url'] : 'https://www.msegat.com', '/');
        $res = souq_sms_http_request(
            'POST',
            $base . '/gw/Credits.php',
            ['Content-Type' => 'application/json', 'Accept' => 'application/json'],
            json_encode(['userName' => $creds['username'], 'apiKey' => $creds['api_key']])
        );
        $raw = trim($res['body']);
        if ($res['ok'] && is_numeric($raw)) {
            return [
                'ok' => true, 'provider' => 'msegat', 'connected' => true,
                'balance' => $raw, 'currency' => 'SAR', 'account_status' => 'active',
                'senders' => $creds['sender_id'] !== '' ? [['name' => $creds['sender_id'], 'status' => 'configured']] : [],
                'error' => null,
            ];
        }
        return [
            'ok' => false, 'provider' => 'msegat', 'connected' => false,
            'balance' => null, 'currency' => null, 'account_status' => 'error',
            'senders' => [],
            'error' => $res['error'] ?? ('Msegat rejected credentials: ' . ($raw !== '' ? $raw : 'HTTP ' . $res['http_status'])),
        ];
    }

    if ($provider === 'twilio') {
        if ($creds['app_sid'] === '' || $creds['api_key'] === '') {
            return [
                'ok' => false, 'provider' => 'twilio', 'connected' => false,
                'balance' => null, 'currency' => null, 'account_status' => 'missing_credentials',
                'senders' => [], 'error' => 'Twilio Account SID and Auth Token are required.',
            ];
        }
        $base = rtrim($creds['base_url'] !== '' ? $creds['base_url'] : 'https://api.twilio.com', '/');
        $res = souq_sms_http_request(
            'GET',
            $base . '/2010-04-01/Accounts/' . rawurlencode($creds['app_sid']) . '/Balance.json',
            ['Accept' => 'application/json'],
            null,
            [$creds['app_sid'], $creds['api_key']]
        );
        if ($res['ok'] && is_array($res['json'])) {
            return [
                'ok' => true, 'provider' => 'twilio', 'connected' => true,
                'balance' => isset($res['json']['balance']) ? (string) $res['json']['balance'] : null,
                'currency' => (string) ($res['json']['currency'] ?? 'USD'),
                'account_status' => 'active',
                'senders' => $creds['sender_id'] !== '' ? [['name' => $creds['sender_id'], 'status' => 'configured']] : [],
                'error' => null,
            ];
        }
        return [
            'ok' => false, 'provider' => 'twilio', 'connected' => false,
            'balance' => null, 'currency' => null, 'account_status' => 'error',
            'senders' => [],
            'error' => $res['error'] ?? ($res['json']['message'] ?? ('Twilio HTTP ' . $res['http_status'])),
        ];
    }

    if ($provider === 'unifonic') {
        $appSid = $creds['app_sid'] !== '' ? $creds['app_sid'] : $creds['api_key'];
        if ($appSid === '') {
            return [
                'ok' => false, 'provider' => 'unifonic', 'connected' => false,
                'balance' => null, 'currency' => null, 'account_status' => 'missing_credentials',
                'senders' => [], 'error' => 'Unifonic AppSid is required.',
            ];
        }
        // Unifonic NextGen returns live Balance inside Send responses; verify AppSid via Account/GetBalance if available
        $base = rtrim($creds['base_url'] !== '' ? $creds['base_url'] : 'https://el.cloud.unifonic.com', '/');
        $res = souq_sms_http_request(
            'POST',
            $base . '/rest/Account/GetBalance',
            ['Content-Type' => 'application/x-www-form-urlencoded', 'Accept' => 'application/json'],
            http_build_query(['AppSid' => $appSid])
        );
        $json = $res['json'] ?? [];
        if ($res['ok'] && (($json['success'] ?? null) === true || ($json['success'] ?? null) === 'true' || isset($json['data']['Balance']))) {
            return [
                'ok' => true,
                'provider' => 'unifonic',
                'connected' => true,
                'balance' => isset($json['data']['Balance']) ? (string) $json['data']['Balance'] : null,
                'currency' => (string) ($json['data']['CurrencyCode'] ?? 'SAR'),
                'account_status' => 'active',
                'senders' => $creds['sender_id'] !== '' ? [['name' => $creds['sender_id'], 'status' => 'configured']] : [],
                'error' => null,
            ];
        }
        return [
            'ok' => false,
            'provider' => 'unifonic',
            'connected' => false,
            'balance' => null,
            'currency' => null,
            'account_status' => 'error',
            'senders' => [],
            'error' => $res['error'] ?? ($json['message'] ?? $json['errorCode'] ?? ('Unifonic HTTP ' . $res['http_status'])),
        ];
    }

    return [
        'ok' => false, 'provider' => $provider, 'connected' => false,
        'balance' => null, 'currency' => null, 'account_status' => 'unsupported',
        'senders' => [], 'error' => 'Unsupported provider.',
    ];
}

/**
 * Parse a real Delivery Receipt (DLR) webhook callback from Taqnyat / Unifonic / Msegat / Twilio.
 *
 * @param array<string,mixed> $payload
 * @return array{provider_message_id:?string,correlation_id:?string,status:?string,error_message:?string}
 */
function souq_sms_parse_dlr_webhook(string $provider, array $payload): array
{
    $provider = strtolower(trim($provider));
    $rawStatus = '';
    $msgId = null;
    $corrId = null;
    $errMsg = null;

    if ($provider === 'taqnyat') {
        $msgId = isset($payload['messageId']) ? (string) $payload['messageId']
            : (isset($payload['msgId']) ? (string) $payload['msgId'] : null);
        $rawStatus = strtolower(trim((string) ($payload['status'] ?? $payload['deliveryStatus'] ?? '')));
        $errMsg = isset($payload['errorMessage']) ? (string) $payload['errorMessage'] : null;
    } elseif ($provider === 'unifonic') {
        $msgId = isset($payload['MessageID']) ? (string) $payload['MessageID']
            : (isset($payload['messageId']) ? (string) $payload['messageId'] : null);
        $corrId = isset($payload['CorrelationID']) ? (string) $payload['CorrelationID'] : null;
        $rawStatus = strtolower(trim((string) ($payload['Status'] ?? $payload['status'] ?? '')));
        $errMsg = isset($payload['ErrorReason']) ? (string) $payload['ErrorReason'] : null;
    } elseif ($provider === 'msegat') {
        $msgId = isset($payload['bulkId']) ? (string) $payload['bulkId']
            : (isset($payload['msgId']) ? (string) $payload['msgId'] : null);
        $corrId = isset($payload['ReferenceID']) ? (string) $payload['ReferenceID'] : null;
        $rawStatus = strtolower(trim((string) ($payload['status'] ?? $payload['dlrStatus'] ?? '')));
    } elseif ($provider === 'twilio') {
        $msgId = isset($payload['MessageSid']) ? (string) $payload['MessageSid'] : null;
        $rawStatus = strtolower(trim((string) ($payload['MessageStatus'] ?? $payload['SmsStatus'] ?? '')));
        $errMsg = isset($payload['ErrorMessage']) ? (string) $payload['ErrorMessage']
            : (isset($payload['ErrorCode']) ? ('Twilio Error ' . $payload['ErrorCode']) : null);
    }

    $mapped = null;
    if (in_array($rawStatus, ['delivered', 'delivrd', 'success', 'completed', 'dlvrd'], true)) {
        $mapped = 'delivered';
    } elseif (in_array($rawStatus, ['sent', 'submitted', 'queued', 'accepted', 'sending'], true)) {
        $mapped = 'sent';
    } elseif (in_array($rawStatus, ['failed', 'undelivered', 'undeliv', 'rejected', 'expired', 'absent_subscriber', 'error'], true)) {
        $mapped = 'failed';
    }

    return [
        'provider_message_id' => $msgId !== '' ? $msgId : null,
        'correlation_id' => $corrId !== '' ? $corrId : null,
        'status' => $mapped,
        'error_message' => $errMsg,
    ];
}
