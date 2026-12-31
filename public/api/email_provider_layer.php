<?php

/**
 * Souq Point – Email Center Official Provider Integration & DNS Verification Layer
 *
 * Implements real HTTP/SMTP adapters strictly according to official provider APIs:
 *  - Resend:   POST https://api.resend.com/emails  (Bearer API key)
 *  - SendGrid: POST https://api.sendgrid.com/v3/mail/send (Bearer API key)
 *  - Postmark: POST https://api.postmarkapp.com/email (X-Postmark-Server-Token)
 *  - Mailgun:  POST https://api[.eu].mailgun.net/v3/{domain}/messages (Basic api:{key})
 *  - Brevo:    POST https://api.brevo.com/v3/smtp/email (api-key header)
 *  - SMTP:     Direct TLS/STARTTLS SMTP socket relay (authenticated)
 *
 * HONESTY & ANTI-MOCK LAW:
 *  - NEVER simulates or fabricates a "sent", "delivered", "opened", or "clicked" result.
 *  - Returns "not_configured" when credentials are missing or Email Center is disabled.
 *  - Returns "sent" ONLY after real HTTP 2xx / SMTP 250 acceptance from the provider.
 *  - Status upgrades to "delivered", "opened", "clicked", "bounced", or "complained"
 *    ONLY from real provider webhook callbacks.
 */

declare(strict_types=1);

function souq_email_normalize_address(?string $raw): ?string
{
    if ($raw === null) {
        return null;
    }
    $clean = strtolower(trim($raw));
    if ($clean === '' || strlen($clean) > 254) {
        return null;
    }
    if (!filter_var($clean, FILTER_VALIDATE_EMAIL)) {
        return null;
    }
    return $clean;
}

function souq_email_is_valid_address(?string $raw): bool
{
    return souq_email_normalize_address($raw) !== null;
}

/**
 * Low-level HTTP transport using cURL (with stream fallback) — real HTTP only.
 *
 * @param array<string,string> $headers
 * @return array{ok:bool,http_status:int,body:string,json:?array,error:?string}
 */
function souq_email_http_request(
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
            CURLOPT_SSL_VERIFYHOST => 2,
        ]);
        if ($rawBody !== null) {
            curl_setopt($ch, CURLOPT_POSTFIELDS, $rawBody);
        }
        if ($basicAuth !== null && count($basicAuth) === 2) {
            curl_setopt($ch, CURLOPT_USERPWD, $basicAuth[0] . ':' . $basicAuth[1]);
        }

        $body = curl_exec($ch);
        $curlErr = curl_error($ch);
        $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        if ($body === false) {
            return [
                'ok' => false,
                'http_status' => $status,
                'body' => '',
                'json' => null,
                'error' => $curlErr !== '' ? $curlErr : 'HTTP transport error.',
            ];
        }
        $decoded = json_decode((string) $body, true);
        return [
            'ok' => $status >= 200 && $status < 300,
            'http_status' => $status,
            'body' => (string) $body,
            'json' => is_array($decoded) ? $decoded : null,
            'error' => ($status >= 200 && $status < 300) ? null : ('HTTP ' . $status),
        ];
    }

    $headerStr = '';
    foreach ($headers as $k => $v) {
        $headerStr .= $k . ': ' . $v . "\r\n";
    }
    if ($basicAuth !== null && count($basicAuth) === 2) {
        $headerStr .= 'Authorization: Basic ' . base64_encode($basicAuth[0] . ':' . $basicAuth[1]) . "\r\n";
    }

    $opts = [
        'http' => [
            'method' => $method,
            'header' => $headerStr,
            'content' => $rawBody ?? '',
            'timeout' => $timeoutSeconds,
            'ignore_errors' => true,
            'follow_location' => 0,
        ],
    ];
    $ctx = stream_context_create($opts);
    $body = @file_get_contents($url, false, $ctx);
    $status = 0;
    if (isset($http_response_header) && is_array($http_response_header)) {
        foreach ($http_response_header as $line) {
            if (preg_match('#^HTTP/\S+\s+(\d{3})#', $line, $m)) {
                $status = (int) $m[1];
                break;
            }
        }
    }
    if ($body === false) {
        return ['ok' => false, 'http_status' => $status, 'body' => '', 'json' => null, 'error' => 'Stream HTTP request failed.'];
    }
    $decoded = json_decode((string) $body, true);
    return [
        'ok' => $status >= 200 && $status < 300,
        'http_status' => $status,
        'body' => (string) $body,
        'json' => is_array($decoded) ? $decoded : null,
        'error' => ($status >= 200 && $status < 300) ? null : ('HTTP ' . $status),
    ];
}

/**
 * Evaluate whether a store's Email Service Provider is genuinely ready to send real emails.
 *
 * @param array<string,mixed> $settings
 * @return array{ready:bool,provider:string,reason:?string,reason_ar:?string}
 */
function souq_email_check_provider_readiness(array $settings): array
{
    $provider = strtolower(trim((string) ($settings['provider'] ?? 'none')));
    $enabled = !empty($settings['enabled']);
    $fromEmail = souq_email_normalize_address((string) ($settings['from_email'] ?? ''));

    if (!$enabled) {
        return [
            'ready' => false,
            'provider' => $provider ?: 'none',
            'reason' => 'Email Center is currently disabled in store settings.',
            'reason_ar' => 'مركز البريد الإلكتروني معطّل حاليًا في إعدادات المتجر.',
        ];
    }

    if ($provider === '' || $provider === 'none') {
        return [
            'ready' => false,
            'provider' => 'none',
            'reason' => 'No Email Service Provider configured. Connect Resend, SendGrid, Postmark, Mailgun, Brevo, or SMTP in Settings.',
            'reason_ar' => 'لم يتم ربط مزود خدمة بريد إلكتروني بعد. قم بربط Resend أو SendGrid أو Postmark أو Mailgun أو Brevo أو SMTP في الإعدادات.',
        ];
    }

    if ($fromEmail === null) {
        return [
            'ready' => false,
            'provider' => $provider,
            'reason' => 'Valid Sender Email (From Email) is required before sending.',
            'reason_ar' => 'يلزم إدخال بريد مُرسِل صالح قبل الإرسال.',
        ];
    }

    $apiKey = trim((string) ($settings['provider_api_key'] ?? ''));

    if ($provider === 'smtp') {
        $host = trim((string) ($settings['smtp_host'] ?? ''));
        $port = (int) ($settings['smtp_port'] ?? 0);
        $user = trim((string) ($settings['smtp_username'] ?? ''));
        $pass = trim((string) ($settings['smtp_password'] ?? ''));
        if ($host === '' || $port <= 0 || $user === '' || $pass === '') {
            return [
                'ready' => false,
                'provider' => 'smtp',
                'reason' => 'SMTP host, port, username, and password are required.',
                'reason_ar' => 'يلزم إدخال خادم SMTP والمنفذ واسم المستخدم وكلمة المرور.',
            ];
        }
        return ['ready' => true, 'provider' => 'smtp', 'reason' => null, 'reason_ar' => null];
    }

    if ($apiKey === '') {
        return [
            'ready' => false,
            'provider' => $provider,
            'reason' => 'Provider API key is missing.',
            'reason_ar' => 'مفتاح API لمزود البريد مفقود.',
        ];
    }

    if ($provider === 'mailgun') {
        $domain = trim((string) ($settings['sending_domain'] ?? ''));
        if ($domain === '') {
            return [
                'ready' => false,
                'provider' => 'mailgun',
                'reason' => 'Mailgun requires a verified sending domain in settings.',
                'reason_ar' => 'يتطلب Mailgun إدخال نطاق إرسال موثّق في الإعدادات.',
            ];
        }
    }

    return ['ready' => true, 'provider' => $provider, 'reason' => null, 'reason_ar' => null];
}

/**
 * Direct authenticated SMTP relay (TLS 465 or STARTTLS 587) — real delivery only.
 *
 * @param array<string,mixed> $settings
 * @param array<string,mixed> $payload
 * @return array{status:string,provider:string,message_id:?string,http_status:?int,error:?string}
 */
function souq_email_smtp_send(array $settings, array $payload): array
{
    $host = trim((string) ($settings['smtp_host'] ?? ''));
    $port = (int) ($settings['smtp_port'] ?? 587);
    $user = trim((string) ($settings['smtp_username'] ?? ''));
    $pass = trim((string) ($settings['smtp_password'] ?? ''));
    $encryption = strtolower(trim((string) ($settings['smtp_encryption'] ?? ($port === 465 ? 'ssl' : 'tls'))));

    $fromEmail = (string) $payload['from_email'];
    $fromName = (string) ($payload['from_name'] ?? '');
    $replyTo = (string) ($payload['reply_to'] ?? '');
    $toEmail = (string) $payload['to_email'];
    $subject = (string) $payload['subject'];
    $html = (string) $payload['html'];
    $text = (string) $payload['text'];
    $unsubscribeUrl = (string) ($payload['unsubscribe_url'] ?? '');
    $correlationId = (string) ($payload['correlation_id'] ?? ('em_' . bin2hex(random_bytes(6))));

    $transport = ($encryption === 'ssl' || $port === 465) ? ('ssl://' . $host) : $host;
    $errno = 0;
    $errstr = '';
    require_once __DIR__ . '/session_lite.php';
    $fp = false;
    $errstr = 'SMTP host or port is not allowed';
    if (in_array($port, [25, 465, 587, 2525], true) && souq_net_public_ip($host) !== null) {
        $fp = @stream_socket_client($transport . ':' . $port, $errno, $errstr, 15, STREAM_CLIENT_CONNECT);
    }
    if (!$fp) {
        return [
            'status' => 'failed',
            'provider' => 'smtp',
            'message_id' => null,
            'http_status' => null,
            'error' => 'SMTP connection failed: ' . ($errstr ?: "Error #{$errno}"),
        ];
    }

    stream_set_timeout($fp, 15);
    $readResp = static function ($stream): array {
        $lines = [];
        $code = 0;
        while (($line = fgets($stream, 1024)) !== false) {
            $lines[] = rtrim($line, "\r\n");
            if (preg_match('/^(\d{3})([ -])/', $line, $m)) {
                $code = (int) $m[1];
                if ($m[2] === ' ') {
                    break;
                }
            } else {
                break;
            }
        }
        return ['code' => $code, 'text' => implode(' | ', $lines)];
    };
    $cmd = static function ($stream, string $line) use ($readResp): array {
        fwrite($stream, $line . "\r\n");
        return $readResp($stream);
    };

    try {
        $banner = $readResp($fp);
        if ($banner['code'] < 200 || $banner['code'] >= 400) {
            fclose($fp);
            return ['status' => 'failed', 'provider' => 'smtp', 'message_id' => null, 'http_status' => $banner['code'], 'error' => 'SMTP banner rejected: ' . $banner['text']];
        }

        $ehloHost = preg_replace('/[^a-z0-9.-]/i', '', (string) ($_SERVER['HTTP_HOST'] ?? 'souqpoint.local')) ?: 'souqpoint.local';
        $ehlo = $cmd($fp, 'EHLO ' . $ehloHost);
        if ($ehlo['code'] >= 400) {
            fclose($fp);
            return ['status' => 'failed', 'provider' => 'smtp', 'message_id' => null, 'http_status' => $ehlo['code'], 'error' => 'SMTP EHLO failed: ' . $ehlo['text']];
        }

        if ($encryption === 'tls' && $port !== 465) {
            $start = $cmd($fp, 'STARTTLS');
            if ($start['code'] >= 400) {
                fclose($fp);
                return ['status' => 'failed', 'provider' => 'smtp', 'message_id' => null, 'http_status' => $start['code'], 'error' => 'SMTP STARTTLS failed: ' . $start['text']];
            }
            if (!@stream_socket_enable_crypto($fp, true, STREAM_CRYPTO_METHOD_TLS_CLIENT)) {
                fclose($fp);
                return ['status' => 'failed', 'provider' => 'smtp', 'message_id' => null, 'http_status' => null, 'error' => 'Failed to negotiate SMTP TLS encryption.'];
            }
            $cmd($fp, 'EHLO ' . $ehloHost);
        }

        $auth = $cmd($fp, 'AUTH LOGIN');
        if ($auth['code'] >= 400) {
            fclose($fp);
            return ['status' => 'failed', 'provider' => 'smtp', 'message_id' => null, 'http_status' => $auth['code'], 'error' => 'SMTP AUTH LOGIN rejected: ' . $auth['text']];
        }
        $uRes = $cmd($fp, base64_encode($user));
        $pRes = $cmd($fp, base64_encode($pass));
        if ($uRes['code'] >= 400 || $pRes['code'] >= 400) {
            fclose($fp);
            return ['status' => 'failed', 'provider' => 'smtp', 'message_id' => null, 'http_status' => $pRes['code'] ?: $uRes['code'], 'error' => 'SMTP authentication failed: ' . ($pRes['text'] ?: $uRes['text'])];
        }

        $mailFrom = $cmd($fp, 'MAIL FROM:<' . $fromEmail . '>');
        if ($mailFrom['code'] >= 400) {
            fclose($fp);
            return ['status' => 'failed', 'provider' => 'smtp', 'message_id' => null, 'http_status' => $mailFrom['code'], 'error' => 'SMTP MAIL FROM rejected: ' . $mailFrom['text']];
        }
        $rcptTo = $cmd($fp, 'RCPT TO:<' . $toEmail . '>');
        if ($rcptTo['code'] >= 400) {
            fclose($fp);
            return ['status' => 'failed', 'provider' => 'smtp', 'message_id' => null, 'http_status' => $rcptTo['code'], 'error' => 'SMTP RCPT TO rejected: ' . $rcptTo['text']];
        }
        $dataCmd = $cmd($fp, 'DATA');
        if ($dataCmd['code'] >= 400) {
            fclose($fp);
            return ['status' => 'failed', 'provider' => 'smtp', 'message_id' => null, 'http_status' => $dataCmd['code'], 'error' => 'SMTP DATA rejected: ' . $dataCmd['text']];
        }

        $boundary = 'bnd_' . bin2hex(random_bytes(8));
        $msgIdHeader = '<' . $correlationId . '@' . $ehloHost . '>';
        $encodedSubj = '=?UTF-8?B?' . base64_encode($subject) . '?=';
        $fromHeader = $fromName !== ''
            ? '=?UTF-8?B?' . base64_encode($fromName) . '?= <' . $fromEmail . '>'
            : $fromEmail;

        $mimeHeaders = [
            'Date: ' . gmdate('r'),
            'Message-ID: ' . $msgIdHeader,
            'From: ' . $fromHeader,
            'To: <' . $toEmail . '>',
            'Subject: ' . $encodedSubj,
            'MIME-Version: 1.0',
            'X-Souq-Email-Id: ' . $correlationId,
            'Content-Type: multipart/alternative; boundary="' . $boundary . '"',
        ];
        if ($replyTo !== '' && souq_email_is_valid_address($replyTo)) {
            $mimeHeaders[] = 'Reply-To: <' . $replyTo . '>';
        }
        if ($unsubscribeUrl !== '') {
            $mimeHeaders[] = 'List-Unsubscribe: <' . $unsubscribeUrl . '>';
            $mimeHeaders[] = 'List-Unsubscribe-Post: List-Unsubscribe=One-Click';
        }

        $mimeBody = implode("\r\n", $mimeHeaders) . "\r\n\r\n"
            . '--' . $boundary . "\r\n"
            . "Content-Type: text/plain; charset=UTF-8\r\n"
            . "Content-Transfer-Encoding: base64\r\n\r\n"
            . chunk_split(base64_encode($text)) . "\r\n"
            . '--' . $boundary . "\r\n"
            . "Content-Type: text/html; charset=UTF-8\r\n"
            . "Content-Transfer-Encoding: base64\r\n\r\n"
            . chunk_split(base64_encode($html)) . "\r\n"
            . '--' . $boundary . "--\r\n";

        // Dot-stuffing per RFC 5321
        $safeData = preg_replace('/^\./m', '..', $mimeBody) ?? $mimeBody;
        fwrite($fp, $safeData . "\r\n.\r\n");
        $finish = $readResp($fp);
        $cmd($fp, 'QUIT');
        fclose($fp);

        if ($finish['code'] >= 200 && $finish['code'] < 300) {
            return [
                'status' => 'sent',
                'provider' => 'smtp',
                'message_id' => trim($msgIdHeader, '<>'),
                'http_status' => $finish['code'],
                'error' => null,
            ];
        }

        return [
            'status' => 'failed',
            'provider' => 'smtp',
            'message_id' => null,
            'http_status' => $finish['code'],
            'error' => 'SMTP delivery rejected: ' . $finish['text'],
        ];
    } catch (Throwable $e) {
        @fclose($fp);
        return [
            'status' => 'failed',
            'provider' => 'smtp',
            'message_id' => null,
            'http_status' => null,
            'error' => $e->getMessage(),
        ];
    }
}

/**
 * Send one real email through the store's configured Email Service Provider.
 *
 * @param array<string,mixed> $settings
 * @param array<string,mixed> $payload
 * @return array{status:string,provider:string,message_id:?string,http_status:?int,error:?string}
 */
function souq_email_provider_send(array $settings, array $payload): array
{
    $readiness = souq_email_check_provider_readiness($settings);
    if (!$readiness['ready']) {
        return [
            'status' => 'not_configured',
            'provider' => $readiness['provider'],
            'message_id' => null,
            'http_status' => null,
            'error' => $readiness['reason'],
        ];
    }

    $provider = $readiness['provider'];
    $apiKey = trim((string) ($settings['provider_api_key'] ?? ''));
    $fromEmail = (string) ($payload['from_email'] ?? $settings['from_email'] ?? '');
    $fromName = trim((string) ($payload['from_name'] ?? $settings['from_name'] ?? 'Souq Point'));
    $replyTo = trim((string) ($payload['reply_to'] ?? $settings['reply_to_email'] ?? ''));
    $toEmail = (string) $payload['to_email'];
    $toName = trim((string) ($payload['to_name'] ?? ''));
    $subject = (string) $payload['subject'];
    $html = (string) $payload['html'];
    $text = (string) ($payload['text'] ?? strip_tags($html));
    $correlationId = (string) ($payload['correlation_id'] ?? '');
    $storeId = (string) ($payload['store_id'] ?? '');
    $unsubscribeUrl = (string) ($payload['unsubscribe_url'] ?? '');

    // 1. Resend (https://api.resend.com/emails)
    if ($provider === 'resend') {
        $baseUrl = rtrim(trim((string) ($settings['provider_base_url'] ?? '')) ?: 'https://api.resend.com', '/');
        $body = [
            'from' => $fromName !== '' ? "{$fromName} <{$fromEmail}>" : $fromEmail,
            'to' => [$toEmail],
            'subject' => $subject,
            'html' => $html,
            'text' => $text,
            'tags' => [
                ['name' => 'souq_email_id', 'value' => $correlationId ?: 'email'],
                ['name' => 'store_id', 'value' => preg_replace('/[^a-zA-Z0-9_-]/', '_', $storeId) ?: 'store'],
            ],
        ];
        if ($replyTo !== '' && souq_email_is_valid_address($replyTo)) {
            $body['reply_to'] = $replyTo;
        }
        if ($unsubscribeUrl !== '') {
            $body['headers'] = [
                'List-Unsubscribe' => '<' . $unsubscribeUrl . '>',
                'List-Unsubscribe-Post' => 'List-Unsubscribe=One-Click',
                'X-Souq-Email-Id' => $correlationId,
            ];
        }
        $res = souq_email_http_request('POST', $baseUrl . '/emails', [
            'Authorization' => 'Bearer ' . $apiKey,
            'Content-Type' => 'application/json',
            'Accept' => 'application/json',
        ], json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));

        if ($res['ok'] && is_array($res['json']) && !empty($res['json']['id'])) {
            return [
                'status' => 'sent',
                'provider' => 'resend',
                'message_id' => (string) $res['json']['id'],
                'http_status' => $res['http_status'],
                'error' => null,
            ];
        }
        $errMsg = (string) (($res['json']['message'] ?? '') ?: ($res['error'] ?? 'Resend rejected email.'));
        return [
            'status' => 'failed',
            'provider' => 'resend',
            'message_id' => null,
            'http_status' => $res['http_status'],
            'error' => $errMsg,
        ];
    }

    // 2. SendGrid (https://api.sendgrid.com/v3/mail/send)
    if ($provider === 'sendgrid') {
        $baseUrl = rtrim(trim((string) ($settings['provider_base_url'] ?? '')) ?: 'https://api.sendgrid.com', '/');
        $body = [
            'personalizations' => [[
                'to' => [['email' => $toEmail, 'name' => $toName !== '' ? $toName : $toEmail]],
                'custom_args' => [
                    'souq_email_id' => $correlationId,
                    'store_id' => $storeId,
                ],
            ]],
            'from' => ['email' => $fromEmail, 'name' => $fromName],
            'subject' => $subject,
            'content' => [
                ['type' => 'text/plain', 'value' => $text],
                ['type' => 'text/html', 'value' => $html],
            ],
            'tracking_settings' => [
                'click_tracking' => ['enable' => true],
                'open_tracking' => ['enable' => true],
            ],
        ];
        if ($replyTo !== '' && souq_email_is_valid_address($replyTo)) {
            $body['reply_to'] = ['email' => $replyTo];
        }
        if ($unsubscribeUrl !== '') {
            $body['headers'] = [
                'List-Unsubscribe' => '<' . $unsubscribeUrl . '>',
                'List-Unsubscribe-Post' => 'List-Unsubscribe=One-Click',
            ];
        }

        $res = souq_email_http_request('POST', $baseUrl . '/v3/mail/send', [
            'Authorization' => 'Bearer ' . $apiKey,
            'Content-Type' => 'application/json',
        ], json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));

        if ($res['ok']) {
            return [
                'status' => 'sent',
                'provider' => 'sendgrid',
                'message_id' => $correlationId ?: ('sg_' . bin2hex(random_bytes(6))),
                'http_status' => $res['http_status'],
                'error' => null,
            ];
        }
        $errMsg = '';
        if (is_array($res['json']['errors'] ?? null) && !empty($res['json']['errors'][0]['message'])) {
            $errMsg = (string) $res['json']['errors'][0]['message'];
        }
        return [
            'status' => 'failed',
            'provider' => 'sendgrid',
            'message_id' => null,
            'http_status' => $res['http_status'],
            'error' => $errMsg ?: ($res['error'] ?? 'SendGrid rejected email.'),
        ];
    }

    // 3. Postmark (https://api.postmarkapp.com/email)
    if ($provider === 'postmark') {
        $baseUrl = rtrim(trim((string) ($settings['provider_base_url'] ?? '')) ?: 'https://api.postmarkapp.com', '/');
        $body = [
            'From' => $fromName !== '' ? "{$fromName} <{$fromEmail}>" : $fromEmail,
            'To' => $toEmail,
            'Subject' => $subject,
            'HtmlBody' => $html,
            'TextBody' => $text,
            'TrackOpens' => true,
            'TrackLinks' => 'HtmlAndText',
            'Metadata' => [
                'souq_email_id' => $correlationId,
                'store_id' => $storeId,
            ],
        ];
        if ($replyTo !== '' && souq_email_is_valid_address($replyTo)) {
            $body['ReplyTo'] = $replyTo;
        }
        if ($unsubscribeUrl !== '') {
            $body['Headers'] = [
                ['Name' => 'List-Unsubscribe', 'Value' => '<' . $unsubscribeUrl . '>'],
                ['Name' => 'List-Unsubscribe-Post', 'Value' => 'List-Unsubscribe=One-Click'],
            ];
        }
        $res = souq_email_http_request('POST', $baseUrl . '/email', [
            'X-Postmark-Server-Token' => $apiKey,
            'Content-Type' => 'application/json',
            'Accept' => 'application/json',
        ], json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));

        if ($res['ok'] && is_array($res['json']) && !empty($res['json']['MessageID'])) {
            return [
                'status' => 'sent',
                'provider' => 'postmark',
                'message_id' => (string) $res['json']['MessageID'],
                'http_status' => $res['http_status'],
                'error' => null,
            ];
        }
        return [
            'status' => 'failed',
            'provider' => 'postmark',
            'message_id' => null,
            'http_status' => $res['http_status'],
            'error' => (string) (($res['json']['Message'] ?? '') ?: ($res['error'] ?? 'Postmark rejected email.')),
        ];
    }

    // 4. Mailgun (https://api.mailgun.net/v3/{domain}/messages)
    if ($provider === 'mailgun') {
        $domain = trim((string) ($settings['sending_domain'] ?? ''));
        $region = strtolower(trim((string) ($settings['provider_region'] ?? 'us')));
        $defaultBase = $region === 'eu' ? 'https://api.eu.mailgun.net' : 'https://api.mailgun.net';
        $baseUrl = rtrim(trim((string) ($settings['provider_base_url'] ?? '')) ?: $defaultBase, '/');

        $form = [
            'from' => $fromName !== '' ? "{$fromName} <{$fromEmail}>" : $fromEmail,
            'to' => $toEmail,
            'subject' => $subject,
            'html' => $html,
            'text' => $text,
            'o:tracking' => 'yes',
            'o:tracking-clicks' => 'yes',
            'o:tracking-opens' => 'yes',
            'v:souq_email_id' => $correlationId,
            'v:store_id' => $storeId,
        ];
        if ($replyTo !== '' && souq_email_is_valid_address($replyTo)) {
            $form['h:Reply-To'] = $replyTo;
        }
        if ($unsubscribeUrl !== '') {
            $form['h:List-Unsubscribe'] = '<' . $unsubscribeUrl . '>';
            $form['h:List-Unsubscribe-Post'] = 'List-Unsubscribe=One-Click';
        }
        $res = souq_email_http_request(
            'POST',
            $baseUrl . '/v3/' . rawurlencode($domain) . '/messages',
            ['Content-Type' => 'application/x-www-form-urlencoded'],
            http_build_query($form),
            ['api', $apiKey]
        );
        if ($res['ok'] && is_array($res['json']) && !empty($res['json']['id'])) {
            return [
                'status' => 'sent',
                'provider' => 'mailgun',
                'message_id' => trim((string) $res['json']['id'], '<>'),
                'http_status' => $res['http_status'],
                'error' => null,
            ];
        }
        return [
            'status' => 'failed',
            'provider' => 'mailgun',
            'message_id' => null,
            'http_status' => $res['http_status'],
            'error' => (string) (($res['json']['message'] ?? '') ?: ($res['error'] ?? 'Mailgun rejected email.')),
        ];
    }

    // 5. Brevo / Sendinblue (https://api.brevo.com/v3/smtp/email)
    if ($provider === 'brevo') {
        $baseUrl = rtrim(trim((string) ($settings['provider_base_url'] ?? '')) ?: 'https://api.brevo.com', '/');
        $body = [
            'sender' => ['email' => $fromEmail, 'name' => $fromName],
            'to' => [['email' => $toEmail, 'name' => $toName !== '' ? $toName : $toEmail]],
            'subject' => $subject,
            'htmlContent' => $html,
            'textContent' => $text,
            'headers' => array_filter([
                'X-Souq-Email-Id' => $correlationId,
                'List-Unsubscribe' => $unsubscribeUrl !== '' ? '<' . $unsubscribeUrl . '>' : null,
            ]),
            'tags' => array_values(array_filter([$storeId, $correlationId])),
        ];
        if ($replyTo !== '' && souq_email_is_valid_address($replyTo)) {
            $body['replyTo'] = ['email' => $replyTo];
        }
        $res = souq_email_http_request('POST', $baseUrl . '/v3/smtp/email', [
            'api-key' => $apiKey,
            'Content-Type' => 'application/json',
            'Accept' => 'application/json',
        ], json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));

        if ($res['ok'] && is_array($res['json']) && !empty($res['json']['messageId'])) {
            return [
                'status' => 'sent',
                'provider' => 'brevo',
                'message_id' => trim((string) $res['json']['messageId'], '<>'),
                'http_status' => $res['http_status'],
                'error' => null,
            ];
        }
        return [
            'status' => 'failed',
            'provider' => 'brevo',
            'message_id' => null,
            'http_status' => $res['http_status'],
            'error' => (string) (($res['json']['message'] ?? '') ?: ($res['error'] ?? 'Brevo rejected email.')),
        ];
    }

    // 6. Direct Authenticated SMTP
    if ($provider === 'smtp') {
        return souq_email_smtp_send($settings, [
            'from_email' => $fromEmail,
            'from_name' => $fromName,
            'reply_to' => $replyTo,
            'to_email' => $toEmail,
            'subject' => $subject,
            'html' => $html,
            'text' => $text,
            'unsubscribe_url' => $unsubscribeUrl,
            'correlation_id' => $correlationId,
        ]);
    }

    return [
        'status' => 'not_configured',
        'provider' => $provider,
        'message_id' => null,
        'http_status' => null,
        'error' => 'Unsupported email provider: ' . $provider,
    ];
}

/**
 * Real API / SMTP connection verification against configured Email Provider.
 *
 * @param array<string,mixed> $settings
 * @return array{ok:bool,provider:string,message:string,message_ar:string,http_status:?int,details?:array<string,mixed>}
 */
function souq_email_provider_verify_connection(array $settings): array
{
    $readiness = souq_email_check_provider_readiness(array_merge($settings, ['enabled' => 1]));
    if (!$readiness['ready']) {
        return [
            'ok' => false,
            'provider' => $readiness['provider'],
            'message' => (string) $readiness['reason'],
            'message_ar' => (string) ($readiness['reason_ar'] ?? $readiness['reason']),
            'http_status' => null,
        ];
    }

    $provider = $readiness['provider'];
    $apiKey = trim((string) ($settings['provider_api_key'] ?? ''));

    if ($provider === 'resend') {
        $base = rtrim(trim((string) ($settings['provider_base_url'] ?? '')) ?: 'https://api.resend.com', '/');
        $res = souq_email_http_request('GET', $base . '/domains', [
            'Authorization' => 'Bearer ' . $apiKey,
            'Accept' => 'application/json',
        ]);
        return [
            'ok' => $res['ok'],
            'provider' => 'resend',
            'http_status' => $res['http_status'],
            'message' => $res['ok'] ? 'Connected to Resend API successfully.' : ('Resend API verification failed: ' . ($res['json']['message'] ?? $res['error'])),
            'message_ar' => $res['ok'] ? 'تم التحقق من الاتصال بـ Resend بنجاح.' : ('فشل التحقق من اتصال Resend: ' . ($res['json']['message'] ?? $res['error'])),
        ];
    }

    if ($provider === 'sendgrid') {
        $base = rtrim(trim((string) ($settings['provider_base_url'] ?? '')) ?: 'https://api.sendgrid.com', '/');
        $res = souq_email_http_request('GET', $base . '/v3/user/profile', [
            'Authorization' => 'Bearer ' . $apiKey,
            'Accept' => 'application/json',
        ]);
        return [
            'ok' => $res['ok'],
            'provider' => 'sendgrid',
            'http_status' => $res['http_status'],
            'message' => $res['ok'] ? 'Connected to SendGrid API successfully.' : ('SendGrid verification failed: ' . ($res['error'] ?? 'Unauthorized')),
            'message_ar' => $res['ok'] ? 'تم التحقق من الاتصال بـ SendGrid بنجاح.' : ('فشل التحقق من اتصال SendGrid: ' . ($res['error'] ?? 'غير مصرح')),
        ];
    }

    if ($provider === 'postmark') {
        $base = rtrim(trim((string) ($settings['provider_base_url'] ?? '')) ?: 'https://api.postmarkapp.com', '/');
        $res = souq_email_http_request('GET', $base . '/server', [
            'X-Postmark-Server-Token' => $apiKey,
            'Accept' => 'application/json',
        ]);
        return [
            'ok' => $res['ok'],
            'provider' => 'postmark',
            'http_status' => $res['http_status'],
            'message' => $res['ok'] ? 'Connected to Postmark Server API successfully.' : ('Postmark verification failed: ' . ($res['json']['Message'] ?? $res['error'])),
            'message_ar' => $res['ok'] ? 'تم التحقق من الاتصال بـ Postmark بنجاح.' : ('فشل التحقق من اتصال Postmark: ' . ($res['json']['Message'] ?? $res['error'])),
        ];
    }

    if ($provider === 'mailgun') {
        $domain = trim((string) ($settings['sending_domain'] ?? ''));
        $region = strtolower(trim((string) ($settings['provider_region'] ?? 'us')));
        $defaultBase = $region === 'eu' ? 'https://api.eu.mailgun.net' : 'https://api.mailgun.net';
        $base = rtrim(trim((string) ($settings['provider_base_url'] ?? '')) ?: $defaultBase, '/');
        $res = souq_email_http_request('GET', $base . '/v3/domains/' . rawurlencode($domain), ['Accept' => 'application/json'], null, ['api', $apiKey]);
        return [
            'ok' => $res['ok'],
            'provider' => 'mailgun',
            'http_status' => $res['http_status'],
            'message' => $res['ok'] ? 'Connected to Mailgun domain API successfully.' : ('Mailgun verification failed: ' . ($res['json']['message'] ?? $res['error'])),
            'message_ar' => $res['ok'] ? 'تم التحقق من نطاق Mailgun بنجاح.' : ('فشل التحقق من اتصال Mailgun: ' . ($res['json']['message'] ?? $res['error'])),
        ];
    }

    if ($provider === 'brevo') {
        $base = rtrim(trim((string) ($settings['provider_base_url'] ?? '')) ?: 'https://api.brevo.com', '/');
        $res = souq_email_http_request('GET', $base . '/v3/account', [
            'api-key' => $apiKey,
            'Accept' => 'application/json',
        ]);
        return [
            'ok' => $res['ok'],
            'provider' => 'brevo',
            'http_status' => $res['http_status'],
            'message' => $res['ok'] ? 'Connected to Brevo API successfully.' : ('Brevo verification failed: ' . ($res['json']['message'] ?? $res['error'])),
            'message_ar' => $res['ok'] ? 'تم التحقق من الاتصال بـ Brevo بنجاح.' : ('فشل التحقق من اتصال Brevo: ' . ($res['json']['message'] ?? $res['error'])),
        ];
    }

    if ($provider === 'smtp') {
        $host = trim((string) ($settings['smtp_host'] ?? ''));
        $port = (int) ($settings['smtp_port'] ?? 587);
        $encryption = strtolower(trim((string) ($settings['smtp_encryption'] ?? ($port === 465 ? 'ssl' : 'tls'))));
        $transport = ($encryption === 'ssl' || $port === 465) ? ('ssl://' . $host) : $host;
        $errno = 0;
        $errstr = '';
        require_once __DIR__ . '/session_lite.php';
    $fp = false;
    $errstr = 'SMTP host or port is not allowed';
    if (in_array($port, [25, 465, 587, 2525], true) && souq_net_public_ip($host) !== null) {
        $fp = @stream_socket_client($transport . ':' . $port, $errno, $errstr, 10, STREAM_CLIENT_CONNECT);
    }
        if (!$fp) {
            return [
                'ok' => false,
                'provider' => 'smtp',
                'http_status' => null,
                'message' => 'SMTP server unreachable: ' . ($errstr ?: "Error #{$errno}"),
                'message_ar' => 'تعذر الوصول إلى خادم SMTP: ' . ($errstr ?: "خطأ #{$errno}"),
            ];
        }
        $banner = fgets($fp, 512) ?: '';
        fclose($fp);
        return [
            'ok' => str_starts_with(trim($banner), '220'),
            'provider' => 'smtp',
            'http_status' => 220,
            'message' => 'SMTP server responded: ' . trim($banner),
            'message_ar' => 'استجاب خادم SMTP بنجاح: ' . trim($banner),
        ];
    }

    return [
        'ok' => false,
        'provider' => $provider,
        'http_status' => null,
        'message' => 'Unsupported provider.',
        'message_ar' => 'مزود غير مدعوم.',
    ];
}

/**
 * Live DNS inspection for Custom Domain Authentication (SPF, DKIM, DMARC).
 * Uses real PHP dns_get_record() — never fabricates a "Verified" badge.
 *
 * @return array{domain:string,spf:array<string,mixed>,dkim:array<string,mixed>,dmarc:array<string,mixed>,overall_verified:bool,checked_at:string}
 */
function souq_email_verify_domain_dns(string $domain, string $dkimSelector = 'souqpoint', string $provider = 'resend'): array
{
    $cleanDomain = strtolower(trim(preg_replace('#^https?://#i', '', $domain) ?? $domain));
    $cleanDomain = trim(explode('/', $cleanDomain)[0], '. ');
    $selector = preg_replace('/[^a-z0-9._-]/i', '', trim($dkimSelector)) ?: 'souqpoint';

    $spfExpected = match ($provider) {
        'resend' => 'v=spf1 include:amazonses.com include:_spf.resend.com ~all',
        'sendgrid' => 'v=spf1 include:sendgrid.net ~all',
        'postmark' => 'v=spf1 a mx include:spf.mtasv.net ~all',
        'mailgun' => 'v=spf1 include:mailgun.org ~all',
        'brevo' => 'v=spf1 include:spf.brevo.com ~all',
        default => 'v=spf1 mx a ~all',
    };
    $dmarcExpected = 'v=DMARC1; p=quarantine; rua=mailto:dmarc@' . ($cleanDomain ?: 'example.com');
    $dkimHost = $selector . '._domainkey.' . $cleanDomain;

    if ($cleanDomain === '' || !preg_match('/^[a-z0-9.-]+\.[a-z]{2,}$/i', $cleanDomain)) {
        return [
            'domain' => $cleanDomain,
            'spf' => ['status' => 'missing', 'host' => '@', 'expected' => $spfExpected, 'found' => null],
            'dkim' => ['status' => 'missing', 'host' => $selector . '._domainkey', 'expected' => 'Provider DKIM TXT/CNAME record', 'found' => null],
            'dmarc' => ['status' => 'missing', 'host' => '_dmarc', 'expected' => $dmarcExpected, 'found' => null],
            'overall_verified' => false,
            'checked_at' => date('Y-m-d H:i:s'),
        ];
    }

    $lookupTxt = static function (string $host): array {
        if (!function_exists('dns_get_record')) {
            return [];
        }
        $recs = @dns_get_record($host, DNS_TXT);
        if (!is_array($recs)) {
            return [];
        }
        $vals = [];
        foreach ($recs as $r) {
            if (!empty($r['txt'])) {
                $vals[] = (string) $r['txt'];
            }
        }
        return $vals;
    };

    // 1. SPF
    $rootTxts = $lookupTxt($cleanDomain);
    $spfFound = null;
    foreach ($rootTxts as $txt) {
        if (stripos($txt, 'v=spf1') !== false) {
            $spfFound = $txt;
            break;
        }
    }
    $spfOk = $spfFound !== null;

    // 2. DKIM (TXT or CNAME)
    $dkimTxts = $lookupTxt($dkimHost);
    $dkimFound = null;
    foreach ($dkimTxts as $txt) {
        if (stripos($txt, 'v=DKIM1') !== false || stripos($txt, 'p=') !== false) {
            $dkimFound = $txt;
            break;
        }
    }
    if ($dkimFound === null && function_exists('dns_get_record')) {
        $cnames = @dns_get_record($dkimHost, DNS_CNAME);
        if (is_array($cnames) && !empty($cnames[0]['target'])) {
            $dkimFound = 'CNAME -> ' . (string) $cnames[0]['target'];
        }
    }
    $dkimOk = $dkimFound !== null;

    // 3. DMARC
    $dmarcTxts = $lookupTxt('_dmarc.' . $cleanDomain);
    $dmarcFound = null;
    foreach ($dmarcTxts as $txt) {
        if (stripos($txt, 'v=DMARC1') !== false) {
            $dmarcFound = $txt;
            break;
        }
    }
    $dmarcOk = $dmarcFound !== null;

    return [
        'domain' => $cleanDomain,
        'spf' => [
            'status' => $spfOk ? 'verified' : 'missing',
            'host' => $cleanDomain,
            'expected' => $spfExpected,
            'found' => $spfFound,
        ],
        'dkim' => [
            'status' => $dkimOk ? 'verified' : 'missing',
            'host' => $dkimHost,
            'expected' => 'Add your provider DKIM key at ' . $dkimHost,
            'found' => $dkimFound,
        ],
        'dmarc' => [
            'status' => $dmarcOk ? 'verified' : 'missing',
            'host' => '_dmarc.' . $cleanDomain,
            'expected' => $dmarcExpected,
            'found' => $dmarcFound,
        ],
        'overall_verified' => $spfOk && $dkimOk && $dmarcOk,
        'checked_at' => date('Y-m-d H:i:s'),
    ];
}

/**
 * Normalize real Email Service Provider webhook payloads into standard events.
 * Supports Resend, SendGrid (batch or single), Postmark, Mailgun, Brevo, and generic JSON.
 *
 * @param array<string,mixed> $payload
 * @return array<int,array{event:string,provider_message_id:?string,correlation_id:?string,recipient_email:?string,reason:?string,bounce_type:?string,url:?string}>
 */
function souq_email_parse_webhook_events(string $provider, array $payload): array
{
    $provider = strtolower(trim($provider));
    $events = [];

    $mapEvent = static function (string $raw): ?string {
        $e = strtolower(trim($raw));
        return match (true) {
            in_array($e, ['delivered', 'email.delivered', 'delivery', 'deliver'], true) => 'delivered',
            in_array($e, ['opened', 'open', 'email.opened', 'unique_opened'], true) => 'opened',
            in_array($e, ['clicked', 'click', 'email.clicked'], true) => 'clicked',
            in_array($e, ['bounced', 'bounce', 'hard_bounce', 'soft_bounce', 'email.bounced', 'dropped', 'failed', 'permanent_fail'], true) => 'bounced',
            in_array($e, ['complained', 'spam', 'spamreport', 'spam_report', 'email.complained', 'complaint'], true) => 'complained',
            in_array($e, ['unsubscribed', 'unsubscribe', 'group_unsubscribe'], true) => 'unsubscribed',
            default => null,
        };
    };

    // SendGrid sends an array of events at top-level (or wrapped)
    if ($provider === 'sendgrid' && array_is_list($payload)) {
        foreach ($payload as $item) {
            if (!is_array($item)) {
                continue;
            }
            $norm = $mapEvent((string) ($item['event'] ?? ''));
            if ($norm === null) {
                continue;
            }
            $events[] = [
                'event' => $norm,
                'provider_message_id' => isset($item['sg_message_id']) ? explode('.', (string) $item['sg_message_id'])[0] : null,
                'correlation_id' => isset($item['souq_email_id']) ? (string) $item['souq_email_id'] : null,
                'recipient_email' => souq_email_normalize_address((string) ($item['email'] ?? '')),
                'reason' => isset($item['reason']) ? (string) $item['reason'] : (isset($item['response']) ? (string) $item['response'] : null),
                'bounce_type' => ($item['type'] ?? '') === 'bounce' ? 'hard' : null,
                'url' => isset($item['url']) ? (string) $item['url'] : null,
            ];
        }
        return $events;
    }

    // Resend: { type: 'email.delivered', data: { email_id, to: [...], tags: {...} } }
    if ($provider === 'resend' && isset($payload['type'])) {
        $norm = $mapEvent((string) $payload['type']);
        if ($norm !== null) {
            $data = is_array($payload['data'] ?? null) ? $payload['data'] : [];
            $toList = is_array($data['to'] ?? null) ? $data['to'] : [];
            $tags = is_array($data['tags'] ?? null) ? $data['tags'] : [];
            $corr = null;
            if (isset($tags['souq_email_id'])) {
                $corr = (string) $tags['souq_email_id'];
            }
            $events[] = [
                'event' => $norm,
                'provider_message_id' => isset($data['email_id']) ? (string) $data['email_id'] : null,
                'correlation_id' => $corr,
                'recipient_email' => souq_email_normalize_address((string) ($toList[0] ?? '')),
                'reason' => isset($data['bounce']['message']) ? (string) $data['bounce']['message'] : null,
                'bounce_type' => isset($data['bounce']['type']) ? strtolower((string) $data['bounce']['type']) : ($norm === 'bounced' ? 'hard' : null),
                'url' => isset($data['click']['link']) ? (string) $data['click']['link'] : null,
            ];
        }
        return $events;
    }

    // Postmark: { RecordType: 'Delivery'|'Open'|'Click'|'Bounce'|'SpamComplaint', MessageID, Recipient, Metadata }
    if ($provider === 'postmark' && isset($payload['RecordType'])) {
        $rt = strtolower((string) $payload['RecordType']);
        $norm = match ($rt) {
            'delivery' => 'delivered',
            'open' => 'opened',
            'click' => 'clicked',
            'bounce' => 'bounced',
            'spamcomplaint' => 'complained',
            'subscriptionchange' => !empty($payload['SuppressSending']) ? 'unsubscribed' : null,
            default => $mapEvent($rt),
        };
        if ($norm !== null) {
            $meta = is_array($payload['Metadata'] ?? null) ? $payload['Metadata'] : [];
            $events[] = [
                'event' => $norm,
                'provider_message_id' => isset($payload['MessageID']) ? (string) $payload['MessageID'] : null,
                'correlation_id' => isset($meta['souq_email_id']) ? (string) $meta['souq_email_id'] : null,
                'recipient_email' => souq_email_normalize_address((string) ($payload['Recipient'] ?? $payload['Email'] ?? '')),
                'reason' => isset($payload['Description']) ? (string) $payload['Description'] : (isset($payload['Details']) ? (string) $payload['Details'] : null),
                'bounce_type' => (isset($payload['Type']) && stripos((string) $payload['Type'], 'Hard') !== false) ? 'hard' : 'soft',
                'url' => isset($payload['OriginalLink']) ? (string) $payload['OriginalLink'] : null,
            ];
        }
        return $events;
    }

    // Mailgun: { 'event-data': { event, recipient, message: { headers: { 'message-id' } }, 'user-variables': { souq_email_id } } }
    if ($provider === 'mailgun' && is_array($payload['event-data'] ?? null)) {
        $ed = $payload['event-data'];
        $norm = $mapEvent((string) ($ed['event'] ?? ''));
        if ($norm !== null) {
            $uv = is_array($ed['user-variables'] ?? null) ? $ed['user-variables'] : [];
            $msgId = (string) ($ed['message']['headers']['message-id'] ?? '');
            $events[] = [
                'event' => $norm,
                'provider_message_id' => $msgId !== '' ? trim($msgId, '<>') : null,
                'correlation_id' => isset($uv['souq_email_id']) ? (string) $uv['souq_email_id'] : null,
                'recipient_email' => souq_email_normalize_address((string) ($ed['recipient'] ?? '')),
                'reason' => isset($ed['delivery-status']['message']) ? (string) $ed['delivery-status']['message'] : (isset($ed['reason']) ? (string) $ed['reason'] : null),
                'bounce_type' => ($ed['severity'] ?? '') === 'permanent' ? 'hard' : 'soft',
                'url' => isset($ed['url']) ? (string) $ed['url'] : null,
            ];
        }
        return $events;
    }

    // Brevo or generic single-event payload
    $rawEv = (string) ($payload['event'] ?? $payload['type'] ?? $payload['status'] ?? '');
    $norm = $mapEvent($rawEv);
    if ($norm !== null) {
        $rawMsgId = (string) ($payload['message-id'] ?? $payload['message_id'] ?? $payload['provider_message_id'] ?? '');
        $events[] = [
            'event' => $norm,
            'provider_message_id' => $rawMsgId !== '' ? trim($rawMsgId, '<>') : null,
            'correlation_id' => isset($payload['souq_email_id']) ? (string) $payload['souq_email_id'] : (isset($payload['correlation_id']) ? (string) $payload['correlation_id'] : null),
            'recipient_email' => souq_email_normalize_address((string) ($payload['email'] ?? $payload['recipient'] ?? '')),
            'reason' => isset($payload['reason']) ? (string) $payload['reason'] : null,
            'bounce_type' => stripos($rawEv, 'hard') !== false ? 'hard' : ($norm === 'bounced' ? 'hard' : null),
            'url' => isset($payload['link']) ? (string) $payload['link'] : (isset($payload['url']) ? (string) $payload['url'] : null),
        ];
    }

    return $events;
}
