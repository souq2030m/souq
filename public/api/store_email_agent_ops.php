<?php
/**
 * Merchant Email Agent — Hostinger dual-path (OTP connect + compose send).
 * store_id isolated; never invent Connected / never borrow other store SMTP.
 */

function souq_email_agent_otp_path(): string
{
    $dir = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'souq_email_agent_otp';
    if (!is_dir($dir)) {
        @mkdir($dir, 0700, true);
    }
    return $dir . DIRECTORY_SEPARATOR . 'otps.json';
}

/** @return array<string, array<string, mixed>> */
function souq_email_agent_otp_load(): array
{
    $path = souq_email_agent_otp_path();
    if (!is_file($path)) {
        return [];
    }
    $raw = @file_get_contents($path);
    $data = json_decode((string) $raw, true);
    return is_array($data) ? $data : [];
}

/** @param array<string, array<string, mixed>> $map */
function souq_email_agent_otp_save(array $map): void
{
    @file_put_contents(souq_email_agent_otp_path(), json_encode($map, JSON_UNESCAPED_UNICODE));
}

function souq_email_agent_otp_key(string $storeId, string $email): string
{
    return $storeId . ':' . sha1(strtolower(trim($email)));
}

/**
 * @param array<string, mixed> $input
 */
function souq_store_email_agent_dispatch(PDO $pdo, string $uri, string $method, string $storeId, array $input): bool
{
    if ($storeId === '' || !str_starts_with($uri, '/email-agent/')) {
        return false;
    }
    $GLOBALS['souq_pdo'] = $pdo;

    if (!function_exists('souq_store_get_settings_json')) {
        require_once __DIR__ . '/store_ai_agent_ops.php';
    }
    if (!function_exists('souq_lite_send_otp_mail')) {
        require_once __DIR__ . '/session_lite.php';
    }

    // POST /email-agent/connect/request-otp
    if ($uri === '/email-agent/connect/request-otp' && $method === 'POST') {
        $email = strtolower(trim((string) ($input['email'] ?? '')));
        if ($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            http_response_code(422);
            echo json_encode(['success' => false, 'message' => 'Valid email is required.']);
            return true;
        }

        $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        $map = souq_email_agent_otp_load();
        $map[souq_email_agent_otp_key($storeId, $email)] = [
            'hash' => password_hash($code, PASSWORD_DEFAULT),
            'email' => $email,
            'store_id' => $storeId,
            'expires_at' => time() + 600,
        ];
        souq_email_agent_otp_save($map);

        $env = function_exists('souq_load_root_env') ? souq_load_root_env() : [];
        if (!is_array($env)) {
            $env = [];
        }
        $storeRow = null;
        try {
            $st = $pdo->prepare('SELECT * FROM stores WHERE id = ? LIMIT 1');
            $st->execute([$storeId]);
            $found = $st->fetch();
            $storeRow = is_array($found) ? $found : null;
        } catch (Throwable $e) {
            $storeRow = null;
        }

        $sent = souq_lite_send_otp_mail($email, $code, $env, [
            'portal' => 'store',
            'purpose' => 'email_agent',
            'ttl_min' => 10,
            'store' => $storeRow,
        ]);
        $delivery = !empty($sent['ok']) && ($sent['delivery'] ?? '') === 'email' ? 'email' : 'failed';
        if ($delivery !== 'email') {
            $map = souq_email_agent_otp_load();
            unset($map[souq_email_agent_otp_key($storeId, $email)]);
            souq_email_agent_otp_save($map);
            http_response_code(503);
            echo json_encode([
                'success' => false,
                'ok' => false,
                'store_id' => $storeId,
                'delivery' => 'failed',
                'message' => 'تعذر إرسال رمز التحقق إلى البريد. حاول لاحقاً.',
            ]);
            return true;
        }

        echo json_encode([
            'success' => true,
            'ok' => true,
            'store_id' => $storeId,
            'delivery' => 'email',
            'expires_in' => 600,
            'message' => 'تم إرسال رمز التحقق إلى بريدك.',
        ]);
        return true;
    }

    // POST /email-agent/connect/verify-otp
    if ($uri === '/email-agent/connect/verify-otp' && $method === 'POST') {
        $email = strtolower(trim((string) ($input['email'] ?? '')));
        $code = trim((string) ($input['code'] ?? ''));
        if ($email === '' || $code === '') {
            http_response_code(422);
            echo json_encode(['success' => false, 'message' => 'Email and code are required.']);
            return true;
        }

        $key = souq_email_agent_otp_key($storeId, $email);
        $map = souq_email_agent_otp_load();
        $row = $map[$key] ?? null;
        if (!is_array($row) || ($row['store_id'] ?? '') !== $storeId || (int) ($row['expires_at'] ?? 0) < time()) {
            http_response_code(422);
            echo json_encode(['success' => false, 'message' => 'Invalid or expired verification code. Request a new one.']);
            return true;
        }
        if (!password_verify($code, (string) ($row['hash'] ?? ''))) {
            http_response_code(422);
            echo json_encode(['success' => false, 'message' => 'Invalid verification code.']);
            return true;
        }
        unset($map[$key]);
        souq_email_agent_otp_save($map);

        $settings = souq_email_agent_load_store_settings($pdo, $storeId);
        $notifications = is_array($settings['notifications'] ?? null) ? $settings['notifications'] : [];
        $channels = is_array($notifications['channels'] ?? null) ? $notifications['channels'] : [];
        $emailCh = is_array($channels['email'] ?? null) ? $channels['email'] : [];
        $emailCh['enabled'] = true;
        $emailCh['provider'] = $emailCh['provider'] ?? 'smtp';
        $emailCh['from_address'] = $email;
        $emailCh['verified_address'] = $email;
        $emailCh['verified_at'] = date('c');
        $smtp = is_array($emailCh['smtp'] ?? null) ? $emailCh['smtp'] : [];
        if (empty($smtp['from_address'])) {
            $smtp['from_address'] = $email;
        }
        $emailCh['smtp'] = $smtp;
        $channels['email'] = $emailCh;
        $notifications['channels'] = $channels;
        $notifications['store_id'] = $storeId;
        $settings['notifications'] = $notifications;
        souq_email_agent_save_store_settings($pdo, $storeId, $settings);

        $connected = souq_email_agent_is_connected($emailCh);
        echo json_encode([
            'success' => true,
            'message' => 'Email verified for this store.',
            'data' => [
                'store_id' => $storeId,
                'from_address' => $email,
                'verified' => true,
                'connected' => $connected,
                'note' => $connected ? null : 'Email verified — save SMTP or enable platform mail to send.',
            ],
        ]);
        return true;
    }

    // POST /email-agent/compose-send
    if ($uri === '/email-agent/compose-send' && $method === 'POST') {
        $to = strtolower(trim((string) ($input['to'] ?? '')));
        $subject = trim((string) ($input['subject'] ?? ''));
        $bodyHtml = trim((string) ($input['body_html'] ?? ''));
        $bodyText = trim((string) ($input['body_text'] ?? ''));
        if ($to === '' || !filter_var($to, FILTER_VALIDATE_EMAIL) || $subject === '') {
            http_response_code(422);
            echo json_encode(['success' => false, 'message' => 'Valid to + subject required.']);
            return true;
        }
        if ($bodyHtml === '' && $bodyText === '') {
            http_response_code(422);
            echo json_encode(['success' => false, 'message' => 'Email body is required.']);
            return true;
        }
        if ($bodyHtml === '') {
            $bodyHtml = '<p>' . nl2br(htmlspecialchars($bodyText, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8')) . '</p>';
        }

        $settings = souq_email_agent_load_store_settings($pdo, $storeId);
        $emailCh = is_array($settings['notifications']['channels']['email'] ?? null)
            ? $settings['notifications']['channels']['email']
            : [];
        if (!souq_email_agent_is_connected($emailCh)) {
            http_response_code(422);
            echo json_encode([
                'success' => false,
                'connected' => false,
                'message' => 'Email is Not Connected for this store. Verify OTP and save SMTP (or platform mail).',
            ]);
            return true;
        }

        $send = souq_email_agent_send($emailCh, $to, $subject, $bodyHtml, $storeId);
        $ok = ($send['status'] ?? '') === 'sent';
        http_response_code($ok ? 200 : 422);
        echo json_encode([
            'success' => $ok,
            'connected' => true,
            'message' => $ok ? 'Email sent.' : (string) ($send['error'] ?? 'Email send failed'),
            'data' => [
                'store_id' => $storeId,
                'to' => $to,
                'subject' => $subject,
                'status' => $send['status'] ?? 'failed',
                'provider' => $send['provider'] ?? null,
                'error' => $send['error'] ?? null,
            ],
        ]);
        return true;
    }

    return false;
}

/** @return array<string, mixed> */
function souq_email_agent_load_store_settings(PDO $pdo, string $storeId): array
{
    // Prefer stores.settings (Laravel NotificationSettings path)
    try {
        $st = $pdo->prepare('SELECT settings FROM stores WHERE id = ? LIMIT 1');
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
    if (function_exists('souq_store_get_settings_json')) {
        return souq_store_get_settings_json($pdo, $storeId);
    }
    return [];
}

/** @param array<string, mixed> $settings */
function souq_email_agent_save_store_settings(PDO $pdo, string $storeId, array $settings): void
{
    $json = json_encode($settings, JSON_UNESCAPED_UNICODE);
    $now = date('Y-m-d H:i:s');
    $saved = false;
    try {
        $up = $pdo->prepare('UPDATE stores SET settings = ?, updated_at = ? WHERE id = ?');
        $up->execute([$json, $now, $storeId]);
        $saved = $up->rowCount() > 0;
    } catch (Throwable) {
    }
    if (!$saved && function_exists('souq_store_save_settings_json')) {
        souq_store_save_settings_json($pdo, $storeId, $settings);
    }
}

/** @param array<string, mixed> $email */
function souq_email_agent_is_connected(array $email): bool
{
    $smtp = is_array($email['smtp'] ?? null) ? $email['smtp'] : [];
    $host = trim((string) ($smtp['host'] ?? ''));
    $user = trim((string) ($smtp['username'] ?? ''));
    $pass = (string) ($smtp['password'] ?? '');
    if ($host !== '' && $host !== '127.0.0.1' && $user !== '' && $pass !== '') {
        return true;
    }
    return !empty($email['allow_platform_mail']);
}

/**
 * @param array<string, mixed> $emailCh
 * @return array{status:string,provider:?string,error:?string}
 */
function souq_email_agent_send(array $emailCh, string $to, string $subject, string $html, string $storeId): array
{
    if (!function_exists('souq_lite_smtp_send')) {
        require_once __DIR__ . '/session_lite.php';
    }

    $smtp = is_array($emailCh['smtp'] ?? null) ? $emailCh['smtp'] : [];
    $host = trim((string) ($smtp['host'] ?? ''));
    $user = trim((string) ($smtp['username'] ?? ''));
    $pass = (string) ($smtp['password'] ?? '');
    $port = (int) ($smtp['port'] ?? 465);
    $from = trim((string) (
        $emailCh['from_address']
        ?? $emailCh['verified_address']
        ?? ($smtp['from_address'] ?? '')
    ));
    $fromName = trim((string) ($emailCh['from_name'] ?? ($smtp['from_name'] ?? 'Store')));

    if ($host !== '' && $user !== '' && $pass !== '' && $from !== '') {
        $ok = souq_lite_smtp_send($host, $port, $user, $pass, $from, $fromName, $to, $subject, strip_tags($html));
        return [
            'status' => $ok ? 'sent' : 'failed',
            'provider' => 'email_store_smtp',
            'error' => $ok ? null : 'SMTP send failed for this store.',
        ];
    }

    if (!empty($emailCh['allow_platform_mail'])) {
        $env = [];
        if (is_file(__DIR__ . '/.env')) {
            foreach (file(__DIR__ . '/.env', FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) ?: [] as $line) {
                $line = trim($line);
                if ($line === '' || str_starts_with($line, '#') || !str_contains($line, '=')) {
                    continue;
                }
                [$k, $v] = array_pad(explode('=', $line, 2), 2, '');
                $env[trim($k)] = trim($v, " \t\"'");
            }
        }
        $pHost = trim((string) ($env['MAIL_HOST'] ?? ''));
        $pUser = trim((string) ($env['MAIL_USERNAME'] ?? ''));
        $pPass = (string) ($env['MAIL_PASSWORD'] ?? '');
        $pPort = (int) ($env['MAIL_PORT'] ?? 465);
        $pFrom = $from !== '' ? $from : trim((string) ($env['MAIL_FROM_ADDRESS'] ?? ''));
        $pName = $fromName !== '' ? $fromName : trim((string) ($env['MAIL_FROM_NAME'] ?? 'Store'));
        if ($pHost === '' || $pUser === '' || $pPass === '' || $pFrom === '') {
            return [
                'status' => 'skipped',
                'provider' => 'email_platform',
                'error' => 'Platform SMTP incomplete.',
            ];
        }
        $ok = souq_lite_smtp_send($pHost, $pPort, $pUser, $pPass, $pFrom, $pName, $to, $subject, strip_tags($html));
        return [
            'status' => $ok ? 'sent' : 'failed',
            'provider' => 'email_platform_smtp',
            'error' => $ok ? null : 'Platform SMTP send failed.',
        ];
    }

    return [
        'status' => 'skipped',
        'provider' => 'email_disconnected',
        'error' => 'This store has not connected email SMTP.',
    ];
}
