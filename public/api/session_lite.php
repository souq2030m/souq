<?php
/**
 * Lite Hostinger session + missing SaaS routes (Clerk exchange, store-settings, dashboard-home).
 * Per store_id isolation. No fake commerce metrics.
 */
declare(strict_types=1);

require_once __DIR__ . '/otp_brand_mail.php';

function souq_lite_find_store_by_owner(PDO $pdo, string $email): ?array
{
    $email = strtolower(trim($email));
    if ($email === '') {
        return null;
    }
    // SELECT * — Laravel MySQL has no stores.data JSON blob.
    $st = $pdo->query('SELECT * FROM stores');
    while ($row = $st->fetch()) {
        $data = function_exists('souq_store_payload')
            ? souq_store_payload($row)
            : (json_decode((string)($row['data'] ?? '{}'), true) ?: []);
        if (!is_array($data)) {
            $data = [];
        }
        $owners = [
            strtolower(trim((string)($data['email'] ?? ''))),
            strtolower(trim((string)($data['ownerEmail'] ?? ''))),
            strtolower(trim((string)($data['owner_email'] ?? ''))),
            strtolower(trim((string)($data['loginEmail'] ?? ''))),
            strtolower(trim((string)($row['email'] ?? ''))),
        ];
        $id = (string)$row['id'];
        $alias = match ($id) {
            'store-coffee' => ['mieraf.sa8@gmail.com', 'rayan@specialtycoffee.sa'],
            'store-1' => ['giftshop2030m@gmail.com', 'p4pakistan098@gmail.com'],
            'store-bleco' => ['support@tanjeedmakkah.com', 'admin@bleco.sa', 'alsaeedi@tanjeedmakkah.com'],
            default => [],
        };
        // After Master Change Login Email → exclusive registered email(s) only.
        $exclusive = !empty($data['login_email_exclusive']);
        $allowed = $exclusive
            ? $owners
            : array_merge($owners, $alias);
        $allowed = array_values(array_unique(array_filter(
            $allowed,
            static fn ($e) => is_string($e) && $e !== '' && str_contains($e, '@')
        )));
        if ($allowed !== [] && in_array($email, $allowed, true)) {
            // Attach normalized payload so callers can read login_email_active without data column.
            $row['_payload'] = $data;
            return $row;
        }
    }
    return null;
}

function souq_lite_find_store_by_id(PDO $pdo, string $storeId): ?array
{
    $storeId = trim($storeId);
    if ($storeId === '') {
        return null;
    }
    $st = $pdo->prepare('SELECT * FROM stores WHERE id = ? LIMIT 1');
    $st->execute([$storeId]);
    $row = $st->fetch();
    if (!is_array($row)) {
        return null;
    }
    $data = function_exists('souq_store_payload')
        ? souq_store_payload($row)
        : (json_decode((string) ($row['data'] ?? '{}'), true) ?: []);
    $row['_payload'] = is_array($data) ? $data : [];
    return $row;
}

function souq_lite_store_is_waiting(array $row): bool
{
    $status = strtolower(trim((string) ($row['status'] ?? '')));
    $payload = is_array($row['_payload'] ?? null) ? $row['_payload'] : [];
    if ($status === '') {
        $status = strtolower(trim((string) ($payload['status'] ?? '')));
    }
    if (in_array($status, ['pending', 'inactive', 'suspended'], true)) {
        return true;
    }
    if (array_key_exists('login_email_active', $row) && $row['login_email_active'] !== null) {
        return !(bool) $row['login_email_active'];
    }
    if (array_key_exists('login_email_active', $payload)) {
        return !(bool) $payload['login_email_active'];
    }

    return false;
}

function souq_lite_onboard_ok_path(): string
{
    $dir = __DIR__ . '/data';
    if (!is_dir($dir)) {
        @mkdir($dir, 0775, true);
    }

    return $dir . '/onboard_otp_ok.json';
}

/** @return array<string, int> */
function souq_lite_onboard_ok_read(): array
{
    $path = souq_lite_onboard_ok_path();
    if (!is_file($path)) {
        return [];
    }
    $raw = json_decode((string) @file_get_contents($path), true);

    return is_array($raw) ? $raw : [];
}

function souq_lite_onboard_email_verified(string $token, string $email): bool
{
    $key = strtolower(trim($token)) . ':' . strtolower(trim($email));
    $map = souq_lite_onboard_ok_read();
    $exp = (int) ($map[$key] ?? 0);

    return $exp > time();
}

function souq_lite_onboard_mark_verified(string $token, string $email): void
{
    $key = strtolower(trim($token)) . ':' . strtolower(trim($email));
    $map = souq_lite_onboard_ok_read();
    foreach ($map as $k => $exp) {
        if ((int) $exp < time()) {
            unset($map[$k]);
        }
    }
    $map[$key] = time() + 1800;
    @file_put_contents(souq_lite_onboard_ok_path(), json_encode($map, JSON_UNESCAPED_UNICODE));
}

function souq_lite_ensure_store_owner(PDO $pdo, string $storeId, string $email, string $name): void
{
    $email = strtolower(trim($email));
    if ($storeId === '' || $email === '' || !str_contains($email, '@')) {
        return;
    }
    $st = $pdo->prepare('SELECT id FROM users WHERE LOWER(TRIM(email)) = ? LIMIT 1');
    $st->execute([$email]);
    $userId = (string) ($st->fetchColumn() ?: '');
    $now = date('Y-m-d H:i:s');
    if ($userId === '') {
        $userId = 'usr-' . bin2hex(random_bytes(6));
        $pdo->prepare(
            'INSERT INTO users (id, name, email, password, role, email_verified_at, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
        )->execute([
            $userId,
            $name !== '' ? $name : $email,
            $email,
            password_hash(bin2hex(random_bytes(20)), PASSWORD_BCRYPT),
            'manager',
            $now,
            $now,
            $now,
        ]);
    }
    $dup = $pdo->prepare('SELECT id FROM store_users WHERE store_id = ? AND user_id = ? LIMIT 1');
    $dup->execute([$storeId, $userId]);
    if ($dup->fetchColumn()) {
        return;
    }
    $memberId = 'su-' . bin2hex(random_bytes(6));
    $hasStatus = false;
    try {
        $cols = $pdo->query("SHOW COLUMNS FROM store_users LIKE 'status'");
        $hasStatus = $cols && $cols->fetch();
    } catch (Throwable $e) {
        $hasStatus = false;
    }
    if ($hasStatus) {
        $pdo->prepare(
            'INSERT INTO store_users (id, store_id, user_id, role, status, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?)'
        )->execute([$memberId, $storeId, $userId, 'admin', 'active', $now, $now]);
    } else {
        $pdo->prepare(
            'INSERT INTO store_users (id, store_id, user_id, role, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?)'
        )->execute([$memberId, $storeId, $userId, 'admin', $now, $now]);
    }
}

/** @return array<string, mixed>|null */
function souq_lite_open_invite(PDO $pdo, string $token): ?array
{
    $token = trim($token);
    if ($token === '') {
        return null;
    }
    try {
        $st = $pdo->prepare('SELECT * FROM onboarding_invites WHERE token = ? LIMIT 1');
        $st->execute([$token]);
        $invite = $st->fetch(PDO::FETCH_ASSOC);
    } catch (Throwable $e) {
        return null;
    }
    if (!is_array($invite) || !empty($invite['used_at'])) {
        return null;
    }
    if (!empty($invite['expires_at']) && strtotime((string) $invite['expires_at']) < time()) {
        return null;
    }

    return $invite;
}

function souq_lite_onboard_otp_request(PDO $pdo, string $token, array $input): void
{
    $email = strtolower(trim((string) ($input['email'] ?? '')));
    if ($email === '' || !str_contains($email, '@')) {
        http_response_code(422);
        echo json_encode(['ok' => false, 'message' => 'email is required.']);
        return;
    }
    if (!function_exists('souq_onboard_guard_email')) {
        require_once __DIR__ . '/onboard_public.php';
    }
    if (souq_lite_otp_ip_limited()) {
        http_response_code(429);
        echo json_encode(['ok' => false, 'message' => 'محاولات كثيرة. انتظر قليلاً ثم أعد طلب رمز التحقق.', 'retry_after' => 600], JSON_UNESCAPED_UNICODE);
        return;
    }
    if (souq_onboard_bot_blocked($input)) {
        http_response_code(422);
        echo json_encode(['ok' => false, 'code' => 'bot_blocked', 'message' => 'Could not complete this request.']);
        return;
    }
    $guard = souq_onboard_guard_email($email);
    if ($guard !== null) {
        http_response_code(422);
        echo json_encode($guard, JSON_UNESCAPED_UNICODE);
        return;
    }
    if (souq_onboard_window_limited('otp_email_rl.json', sha1($email), 5, 3600)) {
        http_response_code(429);
        echo json_encode(['ok' => false, 'message' => 'Too many codes for this email. Wait an hour and try again.', 'retry_after' => 3600], JSON_UNESCAPED_UNICODE);
        return;
    }
    if (!souq_lite_open_invite($pdo, $token)) {
        http_response_code(404);
        echo json_encode(['ok' => false, 'reason' => 'invalid']);
        return;
    }
    $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
    $key = 'onboard:register:' . strtolower(trim($token)) . ':' . $email;
    $map = souq_lite_otp_read();
    $prev = is_array($map[$key] ?? null) ? $map[$key] : null;
    if (is_array($prev) && (int) ($prev['sent_at'] ?? 0) > time() - 60) {
        http_response_code(429);
        echo json_encode(['ok' => false, 'message' => 'انتظر قليلاً ثم أعد طلب رمز التحقق.', 'retry_after' => 60], JSON_UNESCAPED_UNICODE);
        return;
    }
    $map[$key] = [
        'hash' => password_hash($code, PASSWORD_DEFAULT),
        'expires' => time() + 300,
        'portal' => 'store',
        'purpose' => 'register',
        'attempts' => 0,
        'sent_at' => time(),
    ];
    souq_lite_otp_write($map);
    $env = function_exists('souq_load_root_env') ? souq_load_root_env() : [];
    $mail = souq_lite_send_otp_mail($email, $code, is_array($env) ? $env : [], [
        'portal' => 'store',
        'purpose' => 'register',
        'ttl_min' => 5,
        'store' => null,
    ]);
    if (($mail['delivery'] ?? '') !== 'email') {
        unset($map[$key]);
        souq_lite_otp_write($map);
        http_response_code(503);
        echo json_encode([
            'ok' => false,
            'code' => 'otp_send_failed',
            'message' => 'تعذر إرسال رمز التحقق إلى البريد. حاول لاحقاً.',
            'message_en' => 'Could not send the verification code to email. Try again later.',
            'message_ar' => 'تعذر إرسال رمز التحقق إلى البريد. حاول لاحقاً.',
            'delivery' => 'failed',
        ], JSON_UNESCAPED_UNICODE);
        return;
    }
    echo json_encode([
        'ok' => true,
        'message' => 'تم إرسال رمز التحقق إلى بريدك.',
        'delivery' => 'email',
        'expires_in' => 300,
    ], JSON_UNESCAPED_UNICODE);
}

function souq_lite_onboard_otp_verify(PDO $pdo, string $token, array $input): void
{
    $email = strtolower(trim((string) ($input['email'] ?? '')));
    $code = trim((string) ($input['code'] ?? ''));
    if ($email === '' || !preg_match('/^\d{6}$/', $code)) {
        http_response_code(422);
        echo json_encode(['ok' => false, 'message' => 'email and 6-digit code are required.']);
        return;
    }
    if (!souq_lite_open_invite($pdo, $token)) {
        http_response_code(404);
        echo json_encode(['ok' => false, 'reason' => 'invalid']);
        return;
    }
    $key = 'onboard:register:' . strtolower(trim($token)) . ':' . $email;
    $map = souq_lite_otp_read();
    $row = is_array($map[$key] ?? null) ? $map[$key] : null;
    if (!$row || (int) ($row['expires'] ?? 0) < time() || !password_verify($code, (string) ($row['hash'] ?? ''))) {
        if (is_array($row)) {
            $map[$key]['attempts'] = (int) ($row['attempts'] ?? 0) + 1;
            if ((int) $map[$key]['attempts'] >= 5) {
                unset($map[$key]);
            }
            souq_lite_otp_write($map);
        }
        http_response_code(422);
        echo json_encode(['ok' => false, 'message' => 'Invalid or expired code.']);
        return;
    }
    unset($map[$key]);
    souq_lite_otp_write($map);
    souq_lite_onboard_mark_verified($token, $email);
    echo json_encode(['ok' => true, 'verified' => true]);
}

function souq_lite_is_master_email(string $email): bool
{
    $email = strtolower(trim($email));
    $masters = [
        'souq2030m@gmail.com',
        'info@souq-point.com',
        'master@unityteck.com',
        'admin@unityteck.com',
        'admin@giftshop-sa.com',
    ];
    return in_array($email, $masters, true);
}

function souq_lite_client_ip(): string
{
    $ip = trim((string) ($_SERVER['REMOTE_ADDR'] ?? ''));
    return $ip !== '' ? $ip : 'unknown';
}

/** Soft bot brake: 12 OTP requests / 10 minutes per IP. */
function souq_lite_otp_ip_limited(): bool
{
    $dir = __DIR__ . '/data';
    if (!is_dir($dir)) {
        @mkdir($dir, 0775, true);
    }
    $path = $dir . '/otp_ip_rl.json';
    $now = time();
    $map = [];
    if (is_file($path)) {
        $decoded = json_decode((string) @file_get_contents($path), true);
        if (is_array($decoded)) {
            $map = $decoded;
        }
    }
    $ip = souq_lite_client_ip();
    $hits = [];
    foreach ((array) ($map[$ip] ?? []) as $ts) {
        if ((int) $ts > $now - 600) {
            $hits[] = (int) $ts;
        }
    }
    if (count($hits) >= 12) {
        $map[$ip] = $hits;
        @file_put_contents($path, json_encode($map));
        return true;
    }
    $hits[] = $now;
    $map[$ip] = $hits;
    foreach ($map as $key => $list) {
        $keep = [];
        foreach ((array) $list as $ts) {
            if ((int) $ts > $now - 600) {
                $keep[] = (int) $ts;
            }
        }
        if ($keep === []) {
            unset($map[$key]);
        } else {
            $map[$key] = $keep;
        }
    }
    @file_put_contents($path, json_encode($map));
    return false;
}

function souq_lite_otp_path(): string
{
    $dir = __DIR__ . '/data';
    if (!is_dir($dir)) {
        @mkdir($dir, 0775, true);
    }
    return $dir . '/auth_otps.json';
}

/** @return array<string, array{hash:string,expires:int,portal:string,purpose:string}> */
function souq_lite_otp_read(): array
{
    $path = souq_lite_otp_path();
    if (!is_file($path)) {
        return [];
    }
    $raw = json_decode((string)@file_get_contents($path), true);
    return is_array($raw) ? $raw : [];
}

/** @param array<string, mixed> $map */
function souq_lite_otp_write(array $map): void
{
    $map = array_filter($map, static fn ($row) => is_array($row) && (int) ($row['expires'] ?? 0) > time() - 60);
    @file_put_contents(souq_lite_otp_path(), json_encode($map, JSON_UNESCAPED_UNICODE), LOCK_EX);
}

/**
 * Send branded Arabic OTP via Hostinger/Resend/Brevo SMTP.
 * Only SMTP 250 after AUTH counts as delivery=email. PHP mail() is never treated as inbox delivery.
 * Never returns the plaintext code.
 * @param array<string, string> $env
 * @param array<string, mixed> $meta
 * @return array{delivery:string,ok:bool}
 */
function souq_lite_send_otp_mail(string $to, string $code, array $env, array $meta = []): array
{
    if (!function_exists('souq_otp_brand_parts')) {
        require_once __DIR__ . '/otp_brand_mail.php';
    }
    $portal = strtolower(trim((string) ($meta['portal'] ?? 'store')));
    $purpose = strtolower(trim((string) ($meta['purpose'] ?? 'login')));
    $ttlMin = (int) ($meta['ttl_min'] ?? 5);
    $storeRow = is_array($meta['store'] ?? null) ? $meta['store'] : null;
    $ctx = souq_otp_brand_context($portal, $purpose, $env, $storeRow, $ttlMin);
    $parts = souq_otp_brand_parts($code, $ctx);
    $subject = $parts['subject'];
    $text = $parts['text'];
    $html = $parts['html'];
    $from = trim((string)($env['MAIL_FROM_ADDRESS'] ?? 'noreply@mieraf-ksa.com'));
    $fromName = trim((string)($env['MAIL_FROM_NAME'] ?? ''));
    if ($fromName === '' || strcasecmp($fromName, 'UnityTeck') === 0) {
        $fromName = 'سوق بوينت';
    }
    $host = trim((string)($env['MAIL_HOST'] ?? ''));
    $user = trim((string)($env['MAIL_USERNAME'] ?? ''));
    $pass = (string)($env['MAIL_PASSWORD'] ?? '');
    $port = (int)($env['MAIL_PORT'] ?? 465);

    if (souq_otp_smtp_ready($env)) {
        $sent = souq_lite_smtp_send($host, $port, $user, $pass, $from, $fromName, $to, $subject, $text, $html);
        if ($sent) {
            return ['delivery' => 'email', 'ok' => true];
        }
    }

    return ['delivery' => 'logged', 'ok' => false];
}

function souq_lite_smtp_send(
    string $host,
    int $port,
    string $user,
    string $pass,
    string $from,
    string $fromName,
    string $to,
    string $subject,
    string $body,
    string $html = ''
): bool {
    $ports = [$port > 0 ? $port : 465];
    if ($ports[0] === 465) {
        $ports[] = 587;
    } elseif ($ports[0] === 587) {
        $ports[] = 465;
    }
    foreach ($ports as $tryPort) {
        if (souq_lite_smtp_send_once($host, (int) $tryPort, $user, $pass, $from, $fromName, $to, $subject, $body, $html)) {
            return true;
        }
    }
    return false;
}

function souq_lite_smtp_send_once(
    string $host,
    int $port,
    string $user,
    string $pass,
    string $from,
    string $fromName,
    string $to,
    string $subject,
    string $body,
    string $html = ''
): bool {
    $errno = 0;
    $errstr = '';
    $fp = $port === 465
        ? @fsockopen('ssl://' . $host, $port, $errno, $errstr, 12)
        : @fsockopen($host, $port, $errno, $errstr, 12);
    if (!$fp) {
        return false;
    }
    stream_set_timeout($fp, 12);
    $read = static function () use ($fp): string {
        $data = '';
        while ($line = fgets($fp, 512)) {
            $data .= $line;
            if (isset($line[3]) && $line[3] === ' ') {
                break;
            }
        }
        return $data;
    };
    $write = static function (string $cmd) use ($fp): void {
        fwrite($fp, $cmd . "\r\n");
    };
    $read();
    $write('EHLO unityteck.local');
    $read();
    if ($port === 587) {
        $write('STARTTLS');
        $tls = $read();
        if (!str_starts_with($tls, '220')) {
            fclose($fp);
            return false;
        }
        $crypto = stream_socket_enable_crypto($fp, true, STREAM_CRYPTO_METHOD_TLS_CLIENT);
        if (!$crypto) {
            fclose($fp);
            return false;
        }
        $write('EHLO unityteck.local');
        $read();
    }
    $write('AUTH LOGIN');
    $read();
    $write(base64_encode($user));
    $read();
    $write(base64_encode($pass));
    $auth = $read();
    if (!str_starts_with($auth, '235')) {
        fclose($fp);
        return false;
    }
    $write('MAIL FROM:<' . $from . '>');
    $mailFrom = $read();
    if (!str_starts_with($mailFrom, '250')) {
        fclose($fp);
        return false;
    }
    $write('RCPT TO:<' . $to . '>');
    $rcpt = $read();
    if (!str_starts_with($rcpt, '250') && !str_starts_with($rcpt, '251')) {
        fclose($fp);
        return false;
    }
    $write('DATA');
    $dataReady = $read();
    if (!str_starts_with($dataReady, '354')) {
        fclose($fp);
        return false;
    }
    $encSubject = souq_otp_rfc2047($subject);
    $encFrom = souq_otp_rfc2047($fromName);
    $plain = preg_replace('/^\./m', '..', str_replace(["\r\n", "\r"], "\n", $body)) ?? $body;
    $plain = str_replace("\n", "\r\n", $plain);
    if ($html !== '') {
        $boundary = 'souqotp' . bin2hex(random_bytes(8));
        $htmlSafe = preg_replace('/^\./m', '..', str_replace(["\r\n", "\r"], "\n", $html)) ?? $html;
        $htmlSafe = str_replace("\n", "\r\n", $htmlSafe);
        $payload = 'From: ' . $encFrom . ' <' . $from . ">\r\n"
            . 'To: <' . $to . ">\r\n"
            . 'Subject: ' . $encSubject . "\r\n"
            . "MIME-Version: 1.0\r\n"
            . 'Content-Type: multipart/alternative; boundary="' . $boundary . "\"\r\n\r\n"
            . '--' . $boundary . "\r\n"
            . "Content-Type: text/plain; charset=UTF-8\r\n"
            . "Content-Transfer-Encoding: 8bit\r\n\r\n"
            . $plain . "\r\n"
            . '--' . $boundary . "\r\n"
            . "Content-Type: text/html; charset=UTF-8\r\n"
            . "Content-Transfer-Encoding: 8bit\r\n\r\n"
            . $htmlSafe . "\r\n"
            . '--' . $boundary . "--\r\n.";
    } else {
        $payload = 'From: ' . $encFrom . ' <' . $from . ">\r\n"
            . 'To: <' . $to . ">\r\n"
            . 'Subject: ' . $encSubject . "\r\n"
            . "MIME-Version: 1.0\r\n"
            . "Content-Type: text/plain; charset=UTF-8\r\n\r\n"
            . $plain . "\r\n.";
    }
    $write($payload);
    $dataResp = $read();
    $write('QUIT');
    fclose($fp);
    return str_starts_with($dataResp, '250');
}

/**
 * @return bool true if handled
 */
function souq_lite_handoff_path(): string
{
    $dir = __DIR__ . '/data';
    if (!is_dir($dir)) {
        @mkdir($dir, 0775, true);
    }
    return $dir . '/auth_handoffs.json';
}

/** @return array<string, array{payload:array,expires:int}> */
function souq_lite_handoff_read(): array
{
    $path = souq_lite_handoff_path();
    if (!is_file($path)) {
        return [];
    }
    $raw = @file_get_contents($path);
    $data = is_string($raw) ? json_decode($raw, true) : null;
    return is_array($data) ? $data : [];
}

/** @param array<string, array{payload:array,expires:int}> $map */
function souq_lite_handoff_write(array $map): void
{
    $now = time();
    foreach ($map as $k => $row) {
        if (!is_array($row) || (int)($row['expires'] ?? 0) < $now) {
            unset($map[$k]);
        }
    }
    @file_put_contents(souq_lite_handoff_path(), json_encode($map, JSON_UNESCAPED_UNICODE));
}

/**
 * @param array<string, mixed> $payload
 * @return array<string, mixed>
 */
function souq_lite_maybe_handoff_response(array $payload, bool $wantHandoff): array
{
    $base = array_merge($payload, [
        'ok' => true,
        'verified' => true,
        'message' => 'Code verified.',
    ]);
    if (!$wantHandoff) {
        return $base;
    }
    $code = bin2hex(random_bytes(32));
    $map = souq_lite_handoff_read();
    $map[$code] = [
        'payload' => $payload,
        'expires' => time() + 90,
    ];
    souq_lite_handoff_write($map);
    return [
        'ok' => true,
        'verified' => true,
        'handoff' => true,
        'handoff_code' => $code,
        'expires_in' => 90,
        'message' => 'Code verified. Complete secure handoff on the platform.',
        'portal' => $payload['portal'] ?? null,
        'store_id' => $payload['store_id'] ?? null,
    ];
}

/** Media writes need this store's session (owner aliases included) or a master session. */
function souq_media_require_session(PDO $pdo, string $storeId): bool
{
    if (!preg_match('/^[A-Za-z0-9_-]{1,64}$/D', $storeId)) {
        return souq_media_reject(422, 'Invalid store_id.', 'معرّف المتجر غير صالح.');
    }
    $session = $GLOBALS['souq_gate'] ?? souq_gate_session($pdo);
    if (!$session) {
        return souq_media_reject(401, 'Merchant session required.', 'يلزم تسجيل دخول التاجر.');
    }
    if (empty($session['master']) && (string) ($session['store_id'] ?? '') !== $storeId) {
        return souq_media_reject(403, 'This session is isolated to its own store.', 'هذه الجلسة لهذا المتجر فقط.');
    }
    return true;
}

function souq_media_reject(int $status, string $en, string $ar): bool
{
    http_response_code($status);
    echo json_encode(['message' => $en, 'message_ar' => $ar], JSON_UNESCAPED_UNICODE);
    return false;
}

/** Keep only drawing elements and safe attributes; null when the file is not a usable SVG. */
function souq_media_clean_svg(string $xml): ?string
{
    $xml = (string) preg_replace('/<!DOCTYPE[^>\[]*>/i', '', $xml);
    if (stripos($xml, '<!DOCTYPE') !== false || stripos($xml, '<!ENTITY') !== false || !class_exists('DOMDocument')) {
        return null;
    }
    $dom = new DOMDocument();
    $prev = libxml_use_internal_errors(true);
    $ok = $dom->loadXML($xml, LIBXML_NONET);
    libxml_clear_errors();
    libxml_use_internal_errors($prev);
    $root = $ok ? $dom->documentElement : null;
    if (!$root || $root->localName !== 'svg') {
        return null;
    }
    $allowed = ['svg', 'g', 'defs', 'title', 'desc', 'symbol', 'use', 'path', 'rect', 'circle', 'ellipse', 'line',
        'polyline', 'polygon', 'text', 'tspan', 'linearGradient', 'radialGradient', 'stop', 'clipPath', 'mask',
        'pattern', 'marker', 'style', 'image', 'filter', 'feGaussianBlur', 'feOffset', 'feBlend', 'feColorMatrix',
        'feComposite', 'feFlood', 'feMerge', 'feMergeNode', 'feDropShadow'];
    $unsafe = static function (string $v): bool {
        $v = (string) preg_replace(['#/\*.*?\*/#s', '/url\(\s*[\'"]?\s*#/i'], '', $v);
        return (bool) preg_match('/javascript:|vbscript:|expression\(|image-set|@import|\\\\|url\(/i', $v);
    };
    $walk = static function (DOMElement $el) use (&$walk, $allowed, $unsafe): void {
        foreach (iterator_to_array($el->attributes) as $attr) {
            $name = strtolower($attr->localName);
            $val = trim($attr->value);
            $badLink = $name === 'href' && !str_starts_with($val, '#')
                && !preg_match('#^data:image/(png|jpe?g|gif|webp);base64,#i', $val);
            if (str_starts_with($name, 'on') || $badLink || ($name !== 'href' && $unsafe($val))) {
                $el->removeAttributeNode($attr);
            }
        }
        foreach (iterator_to_array($el->childNodes) as $child) {
            if ($child instanceof DOMElement && in_array($child->localName, $allowed, true)
                && in_array($child->namespaceURI, [null, 'http://www.w3.org/2000/svg'], true)
                && !($child->localName === 'style' && $unsafe($child->textContent))) {
                $walk($child);
            } elseif (!$child instanceof DOMText) {
                $el->removeChild($child);
            }
        }
    };
    $walk($root);
    return (string) $dom->saveXML($root);
}

/**
 * Detect the real file type from its bytes.
 * @return array{0:string,1:string,2:string}|null [extension, mime, bytes]
 */
function souq_media_sniff(string $bin, string $claimed = ''): ?array
{
    $head = substr($bin, 0, 16);
    $magic = [
        "\xFF\xD8\xFF" => ['jpg', 'image/jpeg'],
        "\x89PNG\r\n\x1A\n" => ['png', 'image/png'],
        'GIF87a' => ['gif', 'image/gif'],
        'GIF89a' => ['gif', 'image/gif'],
        "\x1A\x45\xDF\xA3" => ['webm', 'video/webm'],
        '%PDF-' => ['pdf', 'application/pdf'],
    ];
    foreach ($magic as $sig => [$ext, $mime]) {
        if (str_starts_with($head, (string) $sig)) {
            return [$ext, $mime, $bin];
        }
    }
    if (str_starts_with($head, 'RIFF') && substr($head, 8, 4) === 'WEBP') {
        return ['webp', 'image/webp', $bin];
    }
    if (substr($head, 4, 4) === 'ftyp') {
        $brand = substr($head, 8, 4);
        return match (true) {
            in_array($brand, ['avif', 'avis'], true) => ['avif', 'image/avif', $bin],
            in_array($brand, ['heic', 'heix', 'hevc', 'mif1', 'msf1'], true) => ['heic', 'image/heic', $bin],
            $brand === 'qt  ' => ['mov', 'video/quicktime', $bin],
            default => ['mp4', 'video/mp4', $bin],
        };
    }
    $info = @getimagesizefromstring($bin);
    if (is_array($info) && in_array($info[2], [IMAGETYPE_BMP, IMAGETYPE_ICO], true)) {
        return [$info[2] === IMAGETYPE_BMP ? 'bmp' : 'ico', (string) $info['mime'], $bin];
    }
    if (preg_match('/<svg[\s>]/i', substr($bin, 0, 4096))) {
        $svg = souq_media_clean_svg($bin);
        return $svg === null ? null : ['svg', 'image/svg+xml', $svg];
    }
    if (str_starts_with(strtolower($claimed), 'text/plain') && !str_contains($bin, "\0")) {
        return ['txt', 'text/plain', $bin];
    }
    return null;
}

/** Validate client bytes and save them. Returns null after sending an error. */
function souq_media_store_upload(PDO $pdo, string $storeId, string $bin, string $claimed, array $meta): ?array
{
    if (strlen($bin) > 35 * 1024 * 1024) {
        souq_media_reject(413, 'File is too large (max 35 MB).', 'حجم الملف كبير جداً (الحد 35 ميجابايت).');
        return null;
    }
    $file = $bin === '' ? null : souq_media_sniff($bin, $claimed);
    if ($file === null) {
        souq_media_reject(422, 'This file type is not allowed.', 'نوع الملف غير مسموح.');
        return null;
    }
    $text = static fn (string $k): ?string => isset($meta[$k]) && is_scalar($meta[$k]) ? (string) $meta[$k] : null;
    return souq_save_binary_media(
        $pdo, $storeId, $file[2], $file[1], $text('file_name') ?? 'media-asset', $text('folder') ?? 'general',
        $text('alt'), $text('caption'), is_array($meta['metadata'] ?? null) ? $meta['metadata'] : null
    );
}

// ── Server secrets, outbound requests and proof uploads ──

function souq_sec_env(string $key): string
{
    static $env = null;
    if ($env === null) {
        $env = [];
        foreach ([__DIR__ . '/.env', dirname(__DIR__) . '/public_html/api/.env', dirname(__DIR__) . '/.env',
            dirname(__DIR__, 2) . '/.env', dirname(__DIR__, 2) . '/apps/api/.env'] as $path) {
            foreach (is_readable($path) ? (file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) ?: []) : [] as $line) {
                if (preg_match('/^\s*([A-Za-z0-9_]+)\s*=\s*(.*)$/', $line, $m) && !isset($env[$m[1]])) {
                    $env[$m[1]] = trim($m[2], " \t\"'");
                }
            }
        }
    }
    $val = trim((string) ($env[$key] ?? ''));
    return $val !== '' ? $val : trim((string) (getenv($key) ?: ''));
}

/** Per-purpose key derived from a server-only secret. Empty when none is configured. */
function souq_sec_key(string $purpose): string
{
    foreach (['APP_KEY', 'SOUQ_TOKEN_KEY', 'DB_PASSWORD', 'FLOWERS_DB_PASSWORD'] as $name) {
        $secret = souq_sec_env($name);
        if ($secret !== '') {
            return hash_hmac('sha256', $purpose, $secret, true);
        }
    }
    return '';
}

/** Public IPv4 address of a host, or null for private, reserved and unresolvable hosts. */
function souq_net_public_ip(string $host): ?string
{
    $host = strtolower(trim($host));
    if (!preg_match('/^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/D', $host) || !str_contains($host, '.')) {
        return null;
    }
    $ips = filter_var($host, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4) ? [$host] : (@gethostbynamel($host) ?: []);
    foreach ($ips as $ip) {
        if (!filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)
            || preg_match('/^(100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])|198\.1[89]|192\.0\.0|22[4-9]|23\d)\./', $ip)) {
            return null;
        }
    }
    return $ips[0] ?? null;
}

/** CURLOPT_RESOLVE entry pinning an http(s) URL to a checked public address. */
function souq_net_pin(string $url, bool $allowHttp = false): ?string
{
    $p = preg_match('~[\s\\\\]~', $url) ? false : parse_url($url);
    $scheme = strtolower((string) ($p['scheme'] ?? ''));
    if (!$p || isset($p['user']) || !($scheme === 'https' || ($allowHttp && $scheme === 'http'))) {
        return null;
    }
    $port = (int) ($p['port'] ?? ($scheme === 'https' ? 443 : 80));
    $host = strtolower((string) ($p['host'] ?? ''));
    $ip = in_array($port, [80, 443], true) ? souq_net_public_ip($host) : null;
    return $ip === null ? null : "{$host}:{$port}:{$ip}";
}

/** GET a user-supplied URL. Every redirect hop is checked again. */
function souq_net_get(string $url, int $maxBytes, int $timeout = 18, string $agent = 'SouqFetch/1.0'): array
{
    $fail = ['ok' => false, 'status' => 0, 'body' => '', 'headers' => [], 'too_large' => false];
    for ($hop = 0; $hop <= 6; $hop++) {
        $pin = souq_net_pin($url, true);
        $ch = $pin !== null && function_exists('curl_init') ? curl_init($url) : false;
        if ($ch === false) {
            return $fail;
        }
        $body = '';
        $headers = [];
        $tooLarge = false;
        curl_setopt_array($ch, [
            CURLOPT_RESOLVE => [$pin], CURLOPT_FOLLOWLOCATION => false, CURLOPT_PROXY => '',
            CURLOPT_PROTOCOLS => CURLPROTO_HTTP | CURLPROTO_HTTPS, CURLOPT_TIMEOUT => $timeout,
            CURLOPT_CONNECTTIMEOUT => 8, CURLOPT_USERAGENT => $agent,
            CURLOPT_HEADERFUNCTION => static function ($c, string $line) use (&$headers): int {
                $kv = explode(':', $line, 2);
                if (count($kv) === 2) {
                    $headers[strtolower(trim($kv[0]))] = trim($kv[1]);
                }
                return strlen($line);
            },
            CURLOPT_WRITEFUNCTION => static function ($c, string $chunk) use (&$body, &$tooLarge, $maxBytes): int {
                if (strlen($body) + strlen($chunk) > $maxBytes) {
                    $tooLarge = true;
                    return 0;
                }
                $body .= $chunk;
                return strlen($chunk);
            },
        ]);
        $done = curl_exec($ch);
        $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $next = (string) curl_getinfo($ch, CURLINFO_REDIRECT_URL);
        curl_close($ch);
        if ($tooLarge) {
            return ['too_large' => true, 'status' => $status] + $fail;
        }
        if ($status >= 300 && $status < 400 && $next !== '') {
            $url = str_replace(' ', '%20', $next);
            continue;
        }
        return ['ok' => $done !== false && $status >= 200 && $status < 300, 'status' => $status,
            'body' => $body, 'headers' => $headers, 'too_large' => false];
    }
    return $fail;
}

/** Real extension of a payment proof (image or PDF up to 15 MB), or null. */
function souq_proof_ext(string $bin): ?string
{
    $file = $bin === '' || strlen($bin) > 15 * 1024 * 1024 ? null : souq_media_sniff($bin);
    return $file && ($file[0] === 'pdf' || (str_starts_with($file[1], 'image/') && $file[0] !== 'svg')) ? $file[0] : null;
}

// ── API access gate: every route needs a verified session unless listed as public ──

function souq_gate_is_public(string $uri, string $method): bool
{
    if (preg_match('#^/(auth|storefront|onboarding/invites|onboarding/register)/#', $uri) || preg_match('#^/support-chat(/|$)#', $uri)
        || $uri === '/onboarding/register'
        || in_array($uri, ['/health', '/email-center/unsubscribe', '/whatsapp/webhook'], true)) {
        return true;
    }
    if ($method === 'POST') {
        return $uri === '/shipping/calculate'
            || (bool) preg_match('#^/(email|sms)-center/webhooks/[a-z0-9_-]+$#i', $uri)
            || (bool) preg_match('#^(/stores/[^/]+)?/reviews$#', $uri);
    }
    if ($method !== 'GET' && $method !== 'HEAD') {
        return false;
    }
    if (in_array($uri, ['/stores', '/products', '/categories', '/category-field-definitions', '/shipping',
        '/shipping-methods', '/seo', '/themes-catalog', '/plans', '/marketplace/addons', '/platform/login-branding',
        '/platform/blog/posts', '/meta/callback', '/tiktok/callback', '/blog/articles'], true)) {
        return true;
    }
    return (bool) preg_match('#^/(products/[^/]+(/(variations|group-members))?|categories/[^/]+|platform/blog/posts/[^/]+'
        . '|studio-designs/[^/]+/preview|(stores/[^/]+/)?(theme-settings|pages(/[^/]+)?|reviews|banners|brands)'
        . '|stores/[^/]+/(builder-layout|blog/(articles(/[^/]+)?|settings|commerce-tools/[^/]+)))$#', $uri);
}

/** Verified caller: master session, or an active session of an active store. */
function souq_gate_session(PDO $pdo): ?array
{
    require_once __DIR__ . '/master_phase1_ops.php';
    require_once __DIR__ . '/store_team_catalog.php';
    $token = souq_store_session_token_from_request();
    if ($token === '' || str_starts_with($token, 'sf|') || str_starts_with($token, 'mock-')) {
        return null;
    }
    try {
        if (souq_master_session_state($pdo, $token) === 'active') {
            $st = $pdo->prepare('SELECT id, email FROM master_sessions WHERE token_hash = ? LIMIT 1');
            $st->execute([hash('sha256', $token)]);
            $row = $st->fetch(PDO::FETCH_ASSOC) ?: [];
            return ['id' => (string) ($row['id'] ?? 'master'), 'store_id' => '', 'user_id' => '',
                'email' => (string) ($row['email'] ?? ''), 'name' => 'Master Admin', 'role' => 'super_admin',
                'status' => 'active', 'master' => true];
        }
        $session = souq_store_session_lookup($pdo, $token);
        if (!$session) {
            // Owner alias emails sign in with user_id NULL.
            $st = $pdo->prepare('SELECT * FROM store_portal_sessions WHERE token_hash = ? AND revoked_at IS NULL AND user_id IS NULL LIMIT 1');
            $st->execute([hash('sha256', $token)]);
            $row = $st->fetch(PDO::FETCH_ASSOC);
            $owner = $row ? souq_lite_find_store_by_owner($pdo, (string) $row['email']) : null;
            if (!$owner || (string) $owner['id'] !== (string) $row['store_id']) {
                return null;
            }
            $session = ['role' => 'admin', 'status' => 'active'] + $row;
        }
        $store = souq_lite_find_store_by_id($pdo, (string) ($session['store_id'] ?? ''));
        if (!$store || souq_lite_store_is_waiting($store)) {
            return null;
        }
        // A store membership can never carry platform powers.
        if (in_array(strtolower((string) ($session['role'] ?? '')), ['super_admin', 'master_admin', 'superadmin'], true)) {
            $session['role'] = 'admin';
        }
        return $session + ['master' => false];
    } catch (Throwable) {
        return null;
    }
}

function souq_gate_owns(string $storeId): bool
{
    $s = $GLOBALS['souq_gate'] ?? null;
    return is_array($s) && (!empty($s['master']) || ($storeId !== '' && (string) $s['store_id'] === $storeId));
}

function souq_gate_is_master(): bool
{
    return !empty($GLOBALS['souq_gate']['master']);
}

/** Inner guard used by modules; trusts the session the gate already verified. */
function souq_gate_require(?PDO $pdo = null, string $storeId = ''): bool
{
    $s = $GLOBALS['souq_gate'] ?? null;
    if (!is_array($s)) {
        // Laravel and CLI hosts set the session themselves.
        if (!function_exists('souq_require_bound_store_session') && !empty($GLOBALS['souq_store_session'])) {
            return true;
        }
        require_once __DIR__ . '/store_team_catalog.php';
        return souq_require_bound_store_session($pdo, $storeId);
    }
    if ($storeId !== '' && !souq_gate_owns($storeId)) {
        return souq_media_reject(403, 'This session is isolated to its own store.', 'هذه الجلسة لهذا المتجر فقط.');
    }
    $GLOBALS['souq_store_session'] = $s;
    return true;
}

/** Runs before routing. Binds every store id in the request to the caller's store. */
function souq_api_gate(PDO $pdo, string &$uri, string $method, mixed &$storeId, mixed &$input): void
{
    unset($GLOBALS['souq_gate']);
    $public = souq_gate_is_public($uri, $method);
    if ($public && (preg_match('#^/(auth|onboarding|support-chat)#', $uri) || $uri === '/health')) {
        return;
    }
    $session = souq_gate_session($pdo);
    if (!$public && !$session) {
        souq_media_reject(401, 'Merchant session required.', 'يلزم تسجيل دخول التاجر.');
        exit;
    }
    if (!$session) {
        unset($_SERVER['HTTP_X_PORTAL']);
        return;
    }
    if (!empty($session['master'])) {
        $GLOBALS['souq_gate'] = $session;
        return;
    }
    unset($_SERVER['HTTP_X_PORTAL']);
    $own = (string) $session['store_id'];
    $body = is_array($input) ? $input : [];
    $pathId = preg_match('#^/(?:stores|storefront/cart-intercept)/([^/]+)#', $uri, $m) ? $m[1] : null;
    $given = [$_SERVER['HTTP_X_STORE_ID'] ?? null, $pathId];
    foreach (['store_id', 'storeId'] as $k) {
        array_push($given, $_GET[$k] ?? null, $_POST[$k] ?? null, $body[$k] ?? null);
    }
    $given = array_values(array_filter($given, static fn ($v) => $v !== null && $v !== ''));
    foreach ($given as $v) {
        $v = is_scalar($v) ? trim(rawurldecode((string) $v)) : '';
        if ($v !== $own && ($v === '' || !function_exists('resolveLiveStoreId') || resolveLiveStoreId($pdo, $v) !== $own)) {
            if ($public) {
                return;
            }
            souq_media_reject(403, 'This session is isolated to its own store.', 'هذه الجلسة لهذا المتجر فقط.');
            exit;
        }
    }
    if ($public) {
        // Host default may point elsewhere; only an explicit own-store request gets private fields.
        if ($given !== [] || $uri === '/stores' || $uri === '/storefront/resolve-domain') {
            $GLOBALS['souq_gate'] = $session;
            if ($given !== []) {
                $storeId = $own;
                $_SERVER['HTTP_X_STORE_ID'] = $own;
                $_GET['store_id'] = $own;
            }
        }
        return;
    }
    if ($uri === '/master' || str_starts_with($uri, '/master/')
        || in_array($uri, ['/platform/settings', '/subscriptions', '/audit-logs'], true)) {
        souq_media_reject(403, 'Master SuperAdmin session required.', 'يلزم تسجيل دخول مدير المنصة.');
        exit;
    }
    $GLOBALS['souq_gate'] = $session;
    $storeId = $own;
    $_SERVER['HTTP_X_STORE_ID'] = $own;
    $_GET['store_id'] = $own;
    unset($_GET['storeId'], $_POST['storeId']);
    if (isset($_POST['store_id'])) {
        $_POST['store_id'] = $own;
    }
    if ($pathId !== null) {
        $uri = '/stores/' . $own . substr($uri, 8 + strlen($pathId));
    }
    foreach (['store_id', 'storeId'] as $k) {
        if (array_key_exists($k, $body)) {
            $input[$k] = $own;
        }
    }
    $GLOBALS['souq_json_body'] = is_array($input) ? $input : [];
    souq_gate_check_row_ids($pdo, $uri, $method, $own, is_array($input) ? $input : []);
}

/** Upsert handlers accept client ids; refuse ids that belong to another store. */
function souq_gate_check_row_ids(PDO $pdo, string $uri, string $method, string $own, array $input): void
{
    if ($method === 'GET' || $method === 'DELETE'
        || !preg_match('#^(?:/stores/[^/]+)?/(products|categories|blog/articles|reviews|banners|pages|brands)(?:/([^/]+))?#', $uri, $m)) {
        return;
    }
    $tables = ['products' => ['products'], 'categories' => ['categories'], 'blog/articles' => ['blog_articles'],
        'reviews' => ['reviews'], 'banners' => ['banners'], 'pages' => ['pages', 'theme_pages'], 'brands' => ['brands']][$m[1]];
    $rows = $m[1] === 'banners' ? (is_array($input['banners'] ?? null) ? $input['banners'] : $input) : [$input];
    $ids = [$m[2] ?? ''];
    foreach ($rows as $row) {
        if (is_array($row) && is_scalar($row['id'] ?? null)) {
            $ids[] = (string) $row['id'];
        }
    }
    $ids = array_values(array_unique(array_filter($ids, 'strlen')));
    if ($ids === []) {
        return;
    }
    $in = implode(',', array_fill(0, count($ids), '?'));
    foreach ($tables as $table) {
        try {
            $st = $pdo->prepare("SELECT 1 FROM {$table} WHERE id IN ({$in}) AND store_id <> ? LIMIT 1");
            $st->execute([...$ids, $own]);
            $taken = (bool) $st->fetchColumn();
        } catch (Throwable) {
            $taken = false;
        }
        if ($taken) {
            souq_media_reject(409, 'This id is already in use.', 'هذا المعرّف مستخدم بالفعل.');
            exit;
        }
    }
}

/** Store row for anonymous callers: identity and storefront fields only. */
function souq_public_store(array $store, string $storeId): array
{
    if (souq_gate_owns($storeId)) {
        return $store;
    }
    return array_intersect_key($store, array_flip(['id', 'name', 'name_ar', 'name_en', 'nameAr', 'nameEn', 'slug',
        'domain', 'demo_domain', 'custom_domain', 'status', 'plan', 'currency', 'locale', 'text_direction', 'timezone',
        'phone', 'whatsapp', 'city', 'country', 'category', 'logo', 'favicon', 'accent_color', 'ssl_status',
        'products_count', 'productsCount', 'subscription_status', 'deployment_status', 'visitors_count',
        'master_granted_pro', 'masterGrantedPro', 'login_email_active', 'ga4MeasurementId', 'ga4_measurement_id',
        'appearance_customize', 'appearanceCustomize', 'canva_templates_per_category', 'active_theme_id', 'themeId',
        'created_at', 'updated_at']));
}

function souq_session_lite_dispatch(PDO $pdo, string $uri, string $method, string $storeId, array $input): bool
{
    $GLOBALS['souq_pdo'] = $pdo;
    if (!function_exists('souq_store_session_register')) {
        require_once __DIR__ . '/store_team_ops.php';
    }

    // POST /auth/store/lookup — Souq Point gate (exists → OTP, else onboarding)
    if ($uri === '/auth/store/lookup' && $method === 'POST') {
        $email = strtolower(trim((string)($input['email'] ?? '')));
        if ($email === '' || !str_contains($email, '@')) {
            http_response_code(422);
            echo json_encode(['message' => 'email is required.']);
            return true;
        }
        // any_store: generic souq-point login finds the store by email, ignoring the host default.
        $anyStore = !empty($input['any_store']);
        $wantStore = $anyStore ? '' : trim((string)($input['store_id'] ?? $storeId));
        $row = souq_lite_find_store_by_owner($pdo, $email);
        $exists = is_array($row);
        $active = null;
        $kind = $exists ? 'owner' : null;
        $memberStatus = null;
        $foundStore = $exists ? (string)($row['id'] ?? '') : '';
        if ($exists && $wantStore !== '' && $foundStore !== $wantStore) {
            $exists = false;
            $kind = null;
            $foundStore = '';
            $row = null;
        }
        if ($exists) {
            $storeData = is_array($row['_payload'] ?? null) ? $row['_payload'] : [];
            $active = true;
            if (array_key_exists('login_email_active', $row) && $row['login_email_active'] !== null) {
                $active = (bool)$row['login_email_active'];
            } else            if (array_key_exists('login_email_active', $storeData)) {
                $active = (bool)$storeData['login_email_active'];
            }
            if (souq_lite_store_is_waiting($row)) {
                $active = false;
            }
        } elseif ($wantStore !== '' || $anyStore) {
            if (!function_exists('souq_team_find_membership_by_email')) {
                require_once __DIR__ . '/store_team_ops.php';
            }
            $emp = souq_team_find_membership_by_email($pdo, $email, $wantStore);
            if ($emp) {
                $exists = true;
                $kind = 'employee';
                $foundStore = (string)($emp['store_id'] ?? $wantStore);
                $memberStatus = strtolower((string)($emp['status'] ?? 'active'));
                $stStore = $pdo->prepare('SELECT * FROM stores WHERE id = ? LIMIT 1');
                $stStore->execute([$foundStore]);
                $storeRow = $stStore->fetch(PDO::FETCH_ASSOC) ?: [];
                $active = true;
                if (array_key_exists('login_email_active', $storeRow) && $storeRow['login_email_active'] !== null) {
                    $active = (bool)$storeRow['login_email_active'];
                }
            }
        }
        $inactive = $exists && $active === false;
        echo json_encode([
            'ok' => true,
            'exists' => $exists,
            'active' => $active,
            'store_id' => $foundStore !== '' ? $foundStore : ($wantStore !== '' ? $wantStore : null),
            'kind' => $kind,
            'member_status' => $memberStatus,
            'next' => ($exists && !$inactive) ? 'otp' : 'onboarding',
            'reason' => $inactive ? (souq_lite_store_is_waiting($row ?? []) ? 'waiting' : 'inactive') : null,
        ]);
        return true;
    }

    // POST /auth/handoff/consume — one-time code → session payload (Souq Point → mieraf)
    if ($uri === '/auth/handoff/consume' && $method === 'POST') {
        $code = trim((string)($input['code'] ?? ''));
        if (strlen($code) < 32) {
            http_response_code(422);
            echo json_encode(['message' => 'Invalid or expired handoff code.', 'errors' => ['code' => ['Invalid or expired handoff code.']]]);
            return true;
        }
        $map = souq_lite_handoff_read();
        $row = $map[$code] ?? null;
        unset($map[$code]);
        souq_lite_handoff_write($map);
        if (!is_array($row) || (int)($row['expires'] ?? 0) < time() || !is_array($row['payload'] ?? null) || empty($row['payload']['token'])) {
            http_response_code(422);
            echo json_encode(['message' => 'Invalid or expired handoff code.', 'errors' => ['code' => ['Invalid or expired handoff code.']]]);
            return true;
        }
        echo json_encode(array_merge($row['payload'], ['ok' => true, 'verified' => true]));
        return true;
    }

    // POST /auth/otp/request — Laravel-compatible free email OTP (Hostinger/Resend/Brevo SMTP)
    if ($uri === '/auth/otp/request' && $method === 'POST') {
        $email = strtolower(trim((string)($input['email'] ?? '')));
        $portal = strtolower(trim((string)($input['portal'] ?? 'store')));
        $purpose = strtolower(trim((string)($input['purpose'] ?? 'login')));
        if ($email === '' || !str_contains($email, '@') || !in_array($portal, ['master', 'store', 'customer'], true)) {
            http_response_code(422);
            echo json_encode(['message' => 'email and portal are required.']);
            return true;
        }
        if (souq_lite_otp_ip_limited()) {
            http_response_code(429);
            echo json_encode(['message' => 'محاولات كثيرة. انتظر قليلاً ثم أعد طلب رمز التحقق.', 'retry_after' => 600]);
            return true;
        }
        if (!in_array($purpose, ['login', 'reset'], true)) {
            $purpose = 'login';
        }
        if ($portal === 'customer') {
            $purpose = 'login';
        }

        if ($portal === 'master' && !souq_lite_is_master_email($email)) {
            echo json_encode([
                'ok' => true,
                'message' => 'إذا كان هذا البريد مسجلاً فقد أُرسل رمز التحقق.',
                'delivery' => 'stubbed',
                'expires_in' => 300,
            ]);
            return true;
        }
        $brandStore = null;
        $reqStore = trim((string)($input['store_id'] ?? $storeId));
        if ($portal === 'customer') {
            if ($reqStore === '') {
                http_response_code(422);
                echo json_encode(['message' => 'store_id is required.']);
                return true;
            }
            $brandStore = souq_lite_find_store_by_id($pdo, $reqStore);
            if (!$brandStore) {
                http_response_code(404);
                echo json_encode(['message' => 'Store not found.']);
                return true;
            }
        }
        if ($portal === 'store') {
            $row = souq_lite_find_store_by_owner($pdo, $email);
            if ($row && $reqStore !== '' && (string)($row['id'] ?? '') !== $reqStore) {
                $row = null;
            }
            $brandStore = $row;
            if ($row && souq_lite_store_is_waiting($row)) {
                http_response_code(422);
                echo json_encode([
                    'message' => 'طلب التسجيل بانتظار موافقة الإدارة. بعد الموافقة سيصل رمز التحقق إلى بريدك.',
                    'reason' => 'waiting',
                ], JSON_UNESCAPED_UNICODE);
                return true;
            }
            if (!$row) {
                if (!function_exists('souq_team_find_membership_by_email')) {
                    require_once __DIR__ . '/store_team_ops.php';
                }
                $emp = souq_team_find_membership_by_email($pdo, $email, $reqStore);
                $empStatus = strtolower((string)($emp['status'] ?? 'active'));
                $empRole = function_exists('souq_team_normalize_role')
                    ? souq_team_normalize_role((string)($emp['role'] ?? 'support'))
                    : strtolower((string)($emp['role'] ?? 'support'));
                if (!$emp) {
                    echo json_encode([
                        'ok' => true,
                        'message' => 'إذا كان هذا البريد مسجلاً فقد أُرسل رمز التحقق.',
                        'delivery' => 'stubbed',
                        'expires_in' => 300,
                    ]);
                    return true;
                }
                if ($empRole !== 'admin' && $empStatus === 'suspended') {
                    http_response_code(403);
                    echo json_encode(['message' => 'This employee account is suspended.']);
                    return true;
                }
                $brandStore = souq_lite_find_store_by_id($pdo, (string) ($emp['store_id'] ?? $reqStore));
                if (!$brandStore || souq_lite_store_is_waiting($brandStore)) {
                    souq_media_reject(403, 'This store login is inactive.', 'تسجيل الدخول لهذا المتجر غير نشط.');
                    return true;
                }
            }
        }

        $code = str_pad((string)random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        $key = $portal === 'customer'
            ? ('customer:' . $purpose . ':' . $reqStore . ':' . $email)
            : ($portal . ':' . $purpose . ':' . $email);
        $map = souq_lite_otp_read();
        $prev = is_array($map[$key] ?? null) ? $map[$key] : null;
        if (is_array($prev) && (int) ($prev['sent_at'] ?? 0) > time() - 60) {
            http_response_code(429);
            echo json_encode(['message' => 'انتظر قليلاً ثم أعد طلب رمز التحقق.', 'retry_after' => 60]);
            return true;
        }
        $map[$key] = [
            'hash' => password_hash($code, PASSWORD_DEFAULT),
            'expires' => time() + 300,
            'portal' => $portal,
            'purpose' => $purpose,
            'attempts' => 0,
            'sent_at' => time(),
        ];
        souq_lite_otp_write($map);

        $env = function_exists('souq_load_root_env') ? souq_load_root_env() : [];
        if (!is_array($env)) {
            $env = [];
        }
        $mail = souq_lite_send_otp_mail($email, $code, $env, [
            'portal' => $portal,
            'purpose' => $purpose,
            'ttl_min' => 5,
            'store' => $brandStore,
        ]);
        if (($mail['delivery'] ?? '') !== 'email') {
            unset($map[$key]);
            souq_lite_otp_write($map);
            http_response_code(503);
            echo json_encode([
                'ok' => false,
                'code' => 'otp_send_failed',
                'message' => 'تعذر إرسال رمز التحقق إلى البريد. حاول لاحقاً.',
                'message_en' => 'Could not send the verification code to email. Try again later.',
                'message_ar' => 'تعذر إرسال رمز التحقق إلى البريد. حاول لاحقاً.',
                'delivery' => 'failed',
            ], JSON_UNESCAPED_UNICODE);
            return true;
        }
        echo json_encode([
            'ok' => true,
            'message' => 'تم إرسال رمز التحقق إلى بريدك.',
            'delivery' => 'email',
            'expires_in' => 300,
        ]);
        return true;
    }

    // POST /auth/otp/verify — mint lite Sanctum-compatible session token
    if ($uri === '/auth/otp/verify' && $method === 'POST') {
        $email = strtolower(trim((string)($input['email'] ?? '')));
        $portal = strtolower(trim((string)($input['portal'] ?? 'store')));
        $purpose = strtolower(trim((string)($input['purpose'] ?? 'login')));
        $code = trim((string)($input['code'] ?? ''));
        if ($email === '' || $code === '' || !in_array($portal, ['master', 'store', 'customer'], true)) {
            http_response_code(422);
            echo json_encode(['message' => 'email, portal, and code are required.']);
            return true;
        }
        $reqStore = trim((string)($input['store_id'] ?? $storeId));
        if ($portal === 'customer' && $reqStore === '') {
            http_response_code(422);
            echo json_encode(['message' => 'store_id is required.']);
            return true;
        }
        if ($portal === 'customer') {
            $purpose = 'login';
        }

        $key = $portal === 'customer'
            ? ('customer:' . $purpose . ':' . $reqStore . ':' . $email)
            : ($portal . ':' . $purpose . ':' . $email);
        $map = souq_lite_otp_read();
        $rowOtp = $map[$key] ?? null;
        $attempts = is_array($rowOtp) ? (int) ($rowOtp['attempts'] ?? 0) : 0;
        if (!is_array($rowOtp) || (int)($rowOtp['expires'] ?? 0) < time() || $attempts >= 5 || !password_verify($code, (string)($rowOtp['hash'] ?? ''))) {
            if (is_array($rowOtp)) {
                $rowOtp['attempts'] = $attempts + 1;
                $map[$key] = $rowOtp;
                souq_lite_otp_write($map);
            }
            http_response_code(422);
            echo json_encode(['message' => 'رمز غير صالح أو منتهي.', 'errors' => ['code' => ['رمز غير صالح أو منتهي.']]]);
            return true;
        }
        unset($map[$key]);
        $proof = bin2hex(random_bytes(24));
        if ($portal === 'customer') {
            $map['ok:customer:' . $reqStore . ':' . $email] = [
                'proof' => hash('sha256', $proof),
                'expires' => time() + 600,
                'portal' => 'customer',
                'store_id' => $reqStore,
            ];
        }
        souq_lite_otp_write($map);

        if ($portal === 'customer') {
            echo json_encode([
                'ok' => true,
                'verified' => true,
                'portal' => 'customer',
                'store_id' => $reqStore,
                'proof' => $proof,
                'message' => 'تم التحقق من الرمز.',
            ]);
            return true;
        }

        if ($purpose !== 'login') {
            echo json_encode(['ok' => true, 'verified' => true, 'message' => 'Code verified.']);
            return true;
        }

        if ($portal === 'master') {
            if (!souq_lite_is_master_email($email)) {
                if (!function_exists('souq_master_login_attempt')) {
                    require_once __DIR__ . '/master_phase1_ops.php';
                }
                souq_master_login_attempt($pdo, $email, false);
                http_response_code(422);
                echo json_encode(['message' => 'No matching account for this portal.']);
                return true;
            }
            $token = 'lite|' . bin2hex(random_bytes(24));
            if (!function_exists('souq_master_session_register')) {
                require_once __DIR__ . '/master_phase1_ops.php';
            }
            souq_master_session_register($pdo, $token, $email);
            souq_master_login_attempt($pdo, $email, true);
            $wantHandoff = filter_var($input['handoff'] ?? false, FILTER_VALIDATE_BOOLEAN);
            echo json_encode(souq_lite_maybe_handoff_response([
                'token' => $token,
                'portal' => 'master',
                'user' => [
                    'id' => 'master-' . substr(md5($email), 0, 10),
                    'name' => 'Souq Platform SuperAdmin',
                    'email' => $email,
                    'role' => 'super_admin',
                    'role_label' => 'Super Admin',
                    'role_level' => 100,
                ],
                'abilities' => ['*'],
                'store_id' => null,
                'store_name' => null,
            ], $wantHandoff));
            return true;
        }

        $row = souq_lite_find_store_by_owner($pdo, $email);
        if (!$row) {
            if (!function_exists('souq_store_team_dispatch')) {
                require_once __DIR__ . '/store_team_ops.php';
            }
            $emp = souq_team_find_membership_by_email($pdo, $email, trim((string)($input['store_id'] ?? $storeId)));
            if ($emp) {
                $role = souq_team_normalize_role((string)($emp['role'] ?? 'support'));
                $status = strtolower((string)($emp['status'] ?? 'active'));
                if ($role !== 'admin' && $status === 'pending') {
                    http_response_code(403);
                    echo json_encode(['message' => 'This employee account is waiting for one-time Master approval.']);
                    return true;
                }
                if ($role !== 'admin' && $status === 'suspended') {
                    http_response_code(403);
                    echo json_encode(['message' => 'This employee account is suspended.']);
                    return true;
                }
                $stStore = $pdo->prepare('SELECT * FROM stores WHERE id = ? LIMIT 1');
                $stStore->execute([(string)$emp['store_id']]);
                $storeRow = $stStore->fetch(PDO::FETCH_ASSOC) ?: [];
                $empStore = souq_lite_find_store_by_id($pdo, (string) $emp['store_id']);
                if (!$empStore || souq_lite_store_is_waiting($empStore)) {
                    souq_media_reject(403, 'This store login is inactive.', 'تسجيل الدخول لهذا المتجر غير نشط.');
                    return true;
                }
                $perms = souq_team_normalize_matrix(
                    isset($emp['permissions']) ? (is_string($emp['permissions']) ? json_decode($emp['permissions'], true) : $emp['permissions']) : null,
                    $role
                );
                $token = 'lite|' . bin2hex(random_bytes(24));
                souq_store_session_register($pdo, $token, (string)$emp['store_id'], (string)$emp['user_id'], $email, $role);
                souq_team_record_activity($pdo, (string)$emp['store_id'], (string)$emp['user_id'], $email, (string)($emp['user_name'] ?? ''), 'login', $input);
                souq_team_notify_merchant($pdo, (string)$emp['store_id'], 'employee_login', 'تسجيل دخول: ' . (($emp['user_name'] ?? '') ?: $email));
                $wantHandoff = filter_var($input['handoff'] ?? false, FILTER_VALIDATE_BOOLEAN);
                echo json_encode(souq_lite_maybe_handoff_response([
                    'token' => $token,
                    'portal' => 'store',
                    'user' => [
                        'id' => (string)$emp['user_id'],
                        'name' => (string)($emp['user_name'] ?? $email),
                        'email' => $email,
                        'role' => $role,
                        'role_label' => souq_team_role_label_en($role),
                        'role_level' => 40,
                    ],
                    'abilities' => $role === 'admin' ? souq_team_abilities('admin') : souq_team_abilities_from_matrix($perms),
                    'permissions' => $perms,
                    'store_id' => (string)$emp['store_id'],
                    'store_name' => (string)($storeRow['name'] ?? ''),
                ], $wantHandoff));
                return true;
            }
            http_response_code(403);
            echo json_encode(['message' => 'No store membership for this account.']);
            return true;
        }
        $storeData = is_array($row['_payload'] ?? null)
            ? $row['_payload']
            : (function_exists('souq_store_payload')
                ? souq_store_payload($row)
                : (json_decode((string)($row['data'] ?? '{}'), true) ?: []));
        if (!is_array($storeData)) {
            $storeData = [];
        }
        $loginActive = true;
        if (array_key_exists('login_email_active', $row) && $row['login_email_active'] !== null) {
            $loginActive = (bool)$row['login_email_active'];
        } elseif (array_key_exists('login_email_active', $storeData)) {
            $loginActive = (bool)$storeData['login_email_active'];
        }
        if ($loginActive === false || souq_lite_store_is_waiting($row)) {
            http_response_code(422);
            echo json_encode([
                'message' => 'طلب التسجيل بانتظار موافقة الإدارة. بعد الموافقة سيصل رمز التحقق إلى بريدك.',
                'reason' => 'waiting',
                'errors' => ['email' => ['This store is waiting for Master approval.']],
            ], JSON_UNESCAPED_UNICODE);
            return true;
        }

        $token = 'lite|' . bin2hex(random_bytes(24));
        if (!function_exists('souq_store_session_register')) {
            require_once __DIR__ . '/store_team_ops.php';
        }
        souq_store_session_register($pdo, $token, (string)$row['id'], null, $email, 'admin');
        $name = (string)($row['name'] ?? 'Store Admin');
        $storeAbilities = [
            'products.read', 'products.write',
            'orders.read', 'orders.write',
            'customers.read', 'customers.write',
            'coupons.read', 'coupons.write',
            'shipping.read', 'shipping.write',
            'seo.read', 'seo.write',
            'themes.read', 'themes.write',
            'settings.read', 'settings.write',
            'team.read', 'team.write',
            'analytics.read',
            'stores.read',
        ];
        if (!function_exists('souq_store_team_dispatch')) {
            require_once __DIR__ . '/store_team_ops.php';
        }
        souq_team_record_activity($pdo, (string)$row['id'], null, $email, $name, 'login', $input);
        souq_team_notify_merchant($pdo, (string)$row['id'], 'employee_login', 'تسجيل دخول: ' . $name);
        $wantHandoff = filter_var($input['handoff'] ?? false, FILTER_VALIDATE_BOOLEAN);
        echo json_encode(souq_lite_maybe_handoff_response([
            'token' => $token,
            'portal' => 'store',
            'user' => [
                'id' => 'usr-' . substr(md5($email . $row['id']), 0, 10),
                'name' => $name,
                'email' => $email,
                'role' => 'admin',
                'role_label' => 'Store Owner',
                'role_level' => 90,
            ],
            'abilities' => $storeAbilities,
            'store_id' => (string)$row['id'],
            'store_name' => $name,
        ], $wantHandoff));
        return true;
    }

    if ($uri === '/auth/logout' && $method === 'POST') {
        $token = souq_store_session_token_from_request();
        foreach ($token === '' ? [] : ['store_portal_sessions', 'master_sessions'] as $table) {
            try {
                $pdo->prepare("UPDATE {$table} SET revoked_at = ? WHERE token_hash = ? AND revoked_at IS NULL")
                    ->execute([date('Y-m-d H:i:s'), hash('sha256', $token)]);
            } catch (Throwable) {
            }
        }
        echo json_encode(['ok' => true]);
        return true;
    }

    // POST /auth/clerk/exchange — retired: this gateway cannot verify Clerk tokens. Use /auth/otp/*.
    if ($uri === '/auth/clerk/exchange' && $method === 'POST') {
        http_response_code(422);
        echo json_encode(['message' => 'Invalid verification session. Complete email OTP again.']);
        return true;
    }

    // PATCH /stores/{id} — Master login email + Active/Inactive (reason + audit for sensitive fields)
    if (preg_match('#^/stores/([^/]+)$#', $uri, $m) && in_array($method, ['PATCH', 'PUT', 'POST'], true)) {
        $sid = (string)$m[1];
        $portalHdr = strtolower(trim((string)($_SERVER['HTTP_X_PORTAL'] ?? '')));
        if ($portalHdr !== 'master') {
            http_response_code(403);
            echo json_encode(['message' => 'Master portal required for store lifecycle changes.']);
            return true;
        }
        require_once __DIR__ . '/master_phase1_ops.php';
        if (!souq_require_master_bearer_ops($pdo)) {
            return true;
        }
        $st = $pdo->prepare('SELECT * FROM stores WHERE id = ?');
        $st->execute([$sid]);
        $row = $st->fetch();
        if (!$row) {
            http_response_code(404);
            echo json_encode(['message' => 'Store not found.']);
            return true;
        }
        $data = function_exists('souq_store_payload')
            ? souq_store_payload($row)
            : (json_decode((string)($row['data'] ?? '{}'), true) ?: []);
        if (!is_array($data)) {
            $data = [];
        }
        $name = (string)$row['name'];
        $slug = (string)$row['slug'];
        $domain = (string)$row['domain'];
        $emailCol = strtolower(trim((string)($row['email'] ?? ($data['email'] ?? ''))));
        $loginActive = array_key_exists('login_email_active', $row) && $row['login_email_active'] !== null
            ? (bool)$row['login_email_active']
            : (array_key_exists('login_email_active', $data) ? (bool)$data['login_email_active'] : true);
        $prevStatus = (string)($row['status'] ?? ($data['status'] ?? 'pending'));
        $prevLogin = $loginActive;
        $prevEmail = $emailCol;

        if (isset($input['name']) && is_string($input['name']) && trim($input['name']) !== '') {
            $name = trim($input['name']);
            $data['name'] = $name;
        }
        if (isset($input['slug']) && is_string($input['slug']) && trim($input['slug']) !== '') {
            $slug = trim($input['slug']);
            $data['slug'] = $slug;
        }
        if (array_key_exists('domain', $input)) {
            $domain = trim((string)$input['domain']);
            $data['domain'] = $domain;
        }
        if (array_key_exists('name_ar', $input)) {
            $data['name_ar'] = is_string($input['name_ar']) ? trim($input['name_ar']) : null;
            $data['nameAr'] = $data['name_ar'];
        }
        if (array_key_exists('name_en', $input)) {
            $data['name_en'] = is_string($input['name_en']) ? trim($input['name_en']) : null;
            $data['nameEn'] = $data['name_en'];
            // Prefer English display name as primary `name` when provided.
            if (is_string($data['name_en']) && $data['name_en'] !== '') {
                $name = $data['name_en'];
                $data['name'] = $name;
            }
        }
        if (array_key_exists('custom_domain', $input)) {
            $data['custom_domain'] = trim((string) $input['custom_domain']);
        }
        if (array_key_exists('demo_domain', $input)) {
            $data['demo_domain'] = trim((string) $input['demo_domain']);
        }
        $nextEmail = null;
        if (isset($input['email']) && is_string($input['email'])) {
            $nextEmail = strtolower(trim($input['email']));
        } elseif (isset($input['owner_email']) && is_string($input['owner_email'])) {
            $nextEmail = strtolower(trim($input['owner_email']));
        }
        if ($nextEmail !== null && $nextEmail !== '' && str_contains($nextEmail, '@')) {
            $emailCol = $nextEmail;
            $data['email'] = $nextEmail;
            $data['ownerEmail'] = $nextEmail;
            $data['owner_email'] = $nextEmail;
            $data['loginEmail'] = $nextEmail;
            // Master Change Login Email: lock store to this email only (drop seed aliases).
            $data['login_email_exclusive'] = true;
        }
        if (array_key_exists('login_email_active', $input)) {
            $parsed = filter_var($input['login_email_active'], FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
            $loginActive = $parsed === null ? (bool)$input['login_email_active'] : $parsed;
            $data['login_email_active'] = $loginActive;
        }
        foreach ([
            'plan',
            'status',
            'phone',
            'owner_name',
            'city',
            'country',
            'category',
            'logo',
            'accent_color',
            'subscription_status',
            'currency',
            'locale',
            'timezone',
            'text_direction',
            'master_granted_pro',
            'appearance_customize',
            'db_isolation',
        ] as $k) {
            if (array_key_exists($k, $input)) {
                $data[$k] = $input[$k];
            }
        }
        if (array_key_exists('master_granted_pro', $input)) {
            $granted = filter_var($input['master_granted_pro'], FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
            $data['master_granted_pro'] = $granted === null ? (bool) $input['master_granted_pro'] : $granted;
            $data['masterGrantedPro'] = $data['master_granted_pro'];
        }
        if (array_key_exists('appearance_customize', $input)) {
            $appearance = filter_var($input['appearance_customize'], FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
            $data['appearance_customize'] = $appearance === null ? (bool) $input['appearance_customize'] : $appearance;
            $data['appearanceCustomize'] = $data['appearance_customize'];
        }
        if (array_key_exists('status', $input)) {
            $stIn = strtolower(trim((string) $input['status']));
            if (!in_array($stIn, ['active', 'pending', 'suspended', 'maintenance'], true)) {
                http_response_code(422);
                echo json_encode(['message' => 'Invalid store status.']);
                return true;
            }
            $input['status'] = $stIn;
            $data['status'] = $stIn;
            if ($stIn === 'active' && $prevStatus !== 'active') {
                $loginActive = true;
                $data['login_email_active'] = true;
                $prevSub = strtolower(trim((string) ($row['subscription_status'] ?? ($data['subscription_status'] ?? ''))));
                if ($prevSub === 'pending' && !array_key_exists('subscription_status', $input)) {
                    $data['subscription_status'] = 'active';
                    $input['subscription_status'] = 'active';
                }
            }
        }
        if (array_key_exists('subscription_status', $input)) {
            $subIn = strtolower(trim((string) $input['subscription_status']));
            if (!in_array($subIn, ['active', 'trial', 'grace', 'cancelled', 'pending'], true)) {
                http_response_code(422);
                echo json_encode(['message' => 'Invalid subscription_status.']);
                return true;
            }
            $input['subscription_status'] = $subIn;
            $data['subscription_status'] = $subIn;
        }

        $nextStatus = array_key_exists('status', $input) ? (string)$input['status'] : $prevStatus;
        $statusChanging = array_key_exists('status', $input) && $nextStatus !== $prevStatus;
        $loginChanging = array_key_exists('login_email_active', $input) && $loginActive !== $prevLogin;
        $emailChanging = $nextEmail !== null && $nextEmail !== '' && $nextEmail !== $prevEmail;
        $reason = trim((string)($input['reason'] ?? ''));
        if (($statusChanging || $loginChanging) && $reason === '') {
            http_response_code(422);
            echo json_encode([
                'message' => 'Reason is required for status or login email changes.',
                'errors' => ['reason' => ['Reason is required.']],
            ]);
            return true;
        }

        $isMysql = function_exists('souq_driver_is_mysql') && souq_driver_is_mysql($pdo);
        $hasDataCol = function_exists('souq_table_has_column') && souq_table_has_column($pdo, 'stores', 'data');
        if ($isMysql || !$hasDataCol) {
            if (function_exists('souq_ensure_mysql_store_login_column')) {
                souq_ensure_mysql_store_login_column($pdo);
            }
            if (function_exists('souq_ensure_mysql_store_name_i18n_columns')) {
                souq_ensure_mysql_store_name_i18n_columns($pdo);
            }
            $sets = ['name = ?', 'slug = ?', 'domain = ?', 'email = ?', 'updated_at = CURRENT_TIMESTAMP'];
            $params = [$name, $slug, $domain, $emailCol !== '' ? $emailCol : null];
            if (function_exists('souq_table_has_column') && souq_table_has_column($pdo, 'stores', 'login_email_active')) {
                $sets[] = 'login_email_active = ?';
                $params[] = $loginActive ? 1 : 0;
            }
            foreach ([
                'plan',
                'status',
                'phone',
                'owner_name',
                'city',
                'country',
                'category',
                'logo',
                'accent_color',
                'subscription_status',
                'currency',
                'locale',
                'timezone',
                'text_direction',
                'db_isolation',
                'custom_domain',
                'demo_domain',
                'name_ar',
                'name_en',
            ] as $k) {
                $src = array_key_exists($k, $input) ? $input : $data;
                if (array_key_exists($k, $src) && function_exists('souq_table_has_column') && souq_table_has_column($pdo, 'stores', $k)) {
                    $sets[] = '`' . $k . '` = ?';
                    $params[] = $src[$k];
                }
            }
            if (array_key_exists('master_granted_pro', $data) && function_exists('souq_table_has_column') && souq_table_has_column($pdo, 'stores', 'master_granted_pro')) {
                $sets[] = 'master_granted_pro = ?';
                $params[] = !empty($data['master_granted_pro']) ? 1 : 0;
            }
            if (array_key_exists('appearance_customize', $data) && function_exists('souq_table_has_column') && souq_table_has_column($pdo, 'stores', 'appearance_customize')) {
                $sets[] = 'appearance_customize = ?';
                $params[] = !empty($data['appearance_customize']) ? 1 : 0;
            }
            // Persist bilingual names into JSON `data` when column exists (MySQL shared path).
            if ($hasDataCol) {
                $sets[] = '`data` = ?';
                $params[] = json_encode($data, JSON_UNESCAPED_UNICODE);
            }
            $params[] = $sid;
            $pdo->prepare('UPDATE stores SET ' . implode(', ', $sets) . ' WHERE id = ?')->execute($params);
        } else {
            $pdo->prepare('UPDATE stores SET name = ?, slug = ?, domain = ?, data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
                ->execute([$name, $slug, $domain, json_encode($data, JSON_UNESCAPED_UNICODE), $sid]);
        }

        if (($statusChanging || $loginChanging || $emailChanging) && function_exists('souq_audit_write')) {
            souq_audit_write($pdo, $sid, 'store.master_update', 'store', $sid, [
                'previous' => [
                    'status' => $prevStatus,
                    'login_email_active' => $prevLogin,
                    'email' => $prevEmail,
                ],
                'next' => [
                    'status' => $nextStatus,
                    'login_email_active' => $loginActive,
                    'email' => $emailCol,
                ],
                'reason' => $reason !== '' ? $reason : null,
            ]);
        }

        $out = $data;
        $out['id'] = $sid;
        $out['name'] = $name;
        $out['slug'] = $slug;
        $out['domain'] = $domain;
        $out['email'] = $emailCol !== '' ? $emailCol : ($data['email'] ?? ($data['ownerEmail'] ?? null));
        $out['owner_email'] = $out['email'];
        $out['ownerEmail'] = $out['email'];
        $out['login_email_active'] = $loginActive;
        if (array_key_exists('name_ar', $data)) {
            $out['name_ar'] = $data['name_ar'];
            $out['nameAr'] = $data['name_ar'];
        }
        if (array_key_exists('name_en', $data)) {
            $out['name_en'] = $data['name_en'];
            $out['nameEn'] = $data['name_en'];
        }
        if (array_key_exists('custom_domain', $data)) {
            $out['custom_domain'] = $data['custom_domain'];
        }
        if (array_key_exists('status', $input)) {
            $out['status'] = $nextStatus;
        }
        echo json_encode(['data' => $out]);
        return true;
    }

    // GET|PUT /stores/{id}/store-settings
    if (preg_match('#^/stores/([^/]+)/store-settings$#', $uri, $m) && in_array($method, ['GET', 'PUT', 'PATCH', 'POST'], true)) {
        $sid = (string)$m[1];
        $st = $pdo->prepare('SELECT * FROM stores WHERE id = ?');
        $st->execute([$sid]);
        $row = $st->fetch();
        if (!$row) {
            http_response_code(404);
            echo json_encode(['message' => 'Store not found.']);
            return true;
        }
        $data = function_exists('souq_store_payload')
            ? souq_store_payload($row)
            : (json_decode((string)($row['data'] ?? '{}'), true) ?: []);
        if (!is_array($data)) {
            $data = [];
        }
        $hasDataCol = function_exists('souq_table_has_column') && souq_table_has_column($pdo, 'stores', 'data');
        if ($method === 'GET') {
            $settings = is_array($data['settings'] ?? null) ? $data['settings'] : [];
            // Merge common identity fields merchants expect
            if (!isset($settings['branding']) && isset($data['branding'])) {
                $settings['branding'] = $data['branding'];
            }
            if (!isset($settings['branding'])) {
                $settings['branding'] = [
                    'name' => (string)($row['name'] ?? ''),
                    'logo' => (string)($row['logo'] ?? ''),
                    'accent_color' => (string)($row['accent_color'] ?? ''),
                    'email' => (string)($row['email'] ?? ''),
                    'phone' => (string)($row['phone'] ?? ''),
                ];
            }
            echo json_encode(['success' => true, 'data' => $settings, 'store_id' => $sid]);
            return true;
        }
        $incoming = $input['settings'] ?? $input;
        if (!is_array($incoming)) {
            $incoming = [];
        }
        $prev = is_array($data['settings'] ?? null) ? $data['settings'] : [];
        $appearanceOn = false;
        if (array_key_exists('appearance_customize', $row) && $row['appearance_customize'] !== null) {
            $appearanceOn = filter_var($row['appearance_customize'], FILTER_VALIDATE_BOOLEAN);
        }
        if (!$appearanceOn && isset($incoming['chromeBrand']) && is_array($incoming['chromeBrand'])) {
            $prevChrome = is_array($prev['chromeBrand'] ?? null) ? $prev['chromeBrand'] : [];
            $fontKeys = ['fontAr', 'fontWeight', 'customFontFamilyAr', 'customFontUrlAr', 'fontSizePx'];
            $kept = $prevChrome;
            foreach ($fontKeys as $fk) {
                if (array_key_exists($fk, $incoming['chromeBrand'])) {
                    $kept[$fk] = $incoming['chromeBrand'][$fk];
                }
            }
            $incoming['chromeBrand'] = $kept;
        }
        $data['settings'] = array_replace_recursive($prev, $incoming);
        if ($hasDataCol) {
            $pdo->prepare('UPDATE stores SET data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
                ->execute([json_encode($data, JSON_UNESCAPED_UNICODE), $sid]);
        } else {
            // MySQL: persist identity fields that map to real columns; keep settings in response only.
            $logo = $data['settings']['branding']['logo'] ?? ($data['logo'] ?? null);
            $accent = $data['settings']['branding']['accent_color'] ?? ($data['accent_color'] ?? null);
            $phone = $data['settings']['branding']['phone'] ?? ($data['phone'] ?? null);
            $sets = ['updated_at = CURRENT_TIMESTAMP'];
            $params = [];
            if ($logo !== null) {
                $sets[] = 'logo = ?';
                $params[] = $logo;
            }
            if ($accent !== null) {
                $sets[] = 'accent_color = ?';
                $params[] = $accent;
            }
            if ($phone !== null) {
                $sets[] = 'phone = ?';
                $params[] = $phone;
            }
            $params[] = $sid;
            $pdo->prepare('UPDATE stores SET ' . implode(', ', $sets) . ' WHERE id = ?')->execute($params);
        }
        echo json_encode(['success' => true, 'data' => $data['settings'], 'store_id' => $sid]);
        return true;
    }

    // GET /analytics/dashboard-home — storefront events only (never seeded store_metrics)
    if ($uri === '/analytics/dashboard-home' && $method === 'GET') {
        if ($storeId === '') {
            http_response_code(400);
            echo json_encode(['message' => 'X-Store-Id header is required for store-scoped routes.']);
            return true;
        }
        $visitors = 0;
        $trafficSources = [];
        $isMysql = false;
        try {
            $isMysql = $pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql';
        } catch (Throwable) {
            $isMysql = false;
        }
        $range = strtolower(trim((string)($_GET['range'] ?? 'month')));
        $fromRaw = trim((string)($_GET['from'] ?? ''));
        $toRaw = trim((string)($_GET['to'] ?? ''));
        $rangeBind = []; // extra PDO binds after store_id for custom from/to
        // Align with Store Overview date pills (+ custom date-time)
        if ($range === 'custom' && $fromRaw !== '' && $toRaw !== '') {
            try {
                $fromDt = new DateTimeImmutable($fromRaw);
                $toDt = new DateTimeImmutable($toRaw);
                if ($fromDt > $toDt) {
                    [$fromDt, $toDt] = [$toDt, $fromDt];
                }
                $visitSince = 'created_at BETWEEN ? AND ?';
                $weekdaySince = $visitSince;
                $srcSince = $visitSince;
                $rangeBind = [$fromDt->format('Y-m-d H:i:s'), $toDt->format('Y-m-d H:i:s')];
            } catch (Throwable) {
                $range = 'month';
            }
        }
        if ($range !== 'custom' || $rangeBind === []) {
            if ($range === 'today') {
                $visitSince = $isMysql ? 'DATE(created_at) = CURDATE()' : "date(created_at) = date('now')";
                $weekdaySince = $visitSince;
                $srcSince = $visitSince;
            } elseif ($range === 'yesterday') {
                $visitSince = $isMysql
                    ? 'DATE(created_at) = DATE_SUB(CURDATE(), INTERVAL 1 DAY)'
                    : "date(created_at) = date('now', '-1 day')";
                $weekdaySince = $visitSince;
                $srcSince = $visitSince;
            } elseif ($range === 'week' || $range === '7d') {
                $visitSince = $isMysql
                    ? 'created_at >= (NOW() - INTERVAL 7 DAY)'
                    : "created_at >= datetime('now', '-7 days')";
                $weekdaySince = $visitSince;
                $srcSince = $visitSince;
            } elseif ($range === 'all' || $range === 'all_time') {
                // Cap all-time scan — avoid Hostinger hang on huge analytics_events tables
                $visitSince = $isMysql
                    ? 'created_at >= (NOW() - INTERVAL 365 DAY)'
                    : "created_at >= datetime('now', '-365 days')";
                $weekdaySince = $isMysql
                    ? 'created_at >= (NOW() - INTERVAL 90 DAY)'
                    : "created_at >= datetime('now', '-90 days')";
                $srcSince = $visitSince;
            } else {
                // month = calendar month (matches Monthly Summary default)
                $visitSince = $isMysql
                    ? 'created_at >= DATE_FORMAT(NOW(), \'%Y-%m-01\')'
                    : "created_at >= date('now', 'start of month')";
                $weekdaySince = $visitSince;
                $srcSince = $visitSince;
            }
            $rangeBind = [];
        }
        try {
            $st = $pdo->prepare(
                "SELECT COUNT(DISTINCT CASE WHEN session_key IS NOT NULL AND session_key != '' THEN session_key END) AS sessions,
                        SUM(CASE WHEN session_key IS NULL OR session_key = '' THEN 1 ELSE 0 END) AS orphans
                 FROM analytics_events
                 WHERE store_id = ? AND event_name = 'page_view' AND {$visitSince}"
            );
            $st->execute(array_merge([$storeId], $rangeBind));
            $row = $st->fetch() ?: [];
            $visitors = (int)($row['sessions'] ?? 0) + (int)($row['orphans'] ?? 0);
        } catch (Throwable) {
            $visitors = 0;
        }

        // Visits-by-day = calendar days in selected range (prefer full month, not weekday aggregate)
        $weekday = [];
        try {
            $dayExpr = $isMysql
                ? 'DATE(created_at)'
                : "date(created_at)";
            $q = $pdo->prepare(
                "SELECT {$dayExpr} AS d, COUNT(*) AS c
                 FROM analytics_events
                 WHERE store_id = ? AND event_name = 'page_view' AND {$weekdaySince}
                 GROUP BY d
                 ORDER BY d ASC"
            );
            $q->execute(array_merge([$storeId], $rangeBind));
            $byDate = [];
            $total = 0;
            while ($r = $q->fetch()) {
                $d = substr((string)($r['d'] ?? ''), 0, 10);
                if ($d === '') {
                    continue;
                }
                $c = (int)$r['c'];
                $byDate[$d] = $c;
                $total += $c;
            }

            // Build contiguous day axis for the selected range (month = full calendar month)
            $axis = [];
            $tzNow = new DateTimeImmutable('now');
            if ($range === 'custom' && count($rangeBind) === 2) {
                try {
                    $axisFrom = (new DateTimeImmutable($rangeBind[0]))->setTime(0, 0, 0);
                    $axisTo = (new DateTimeImmutable($rangeBind[1]))->setTime(0, 0, 0);
                    if ($axisFrom > $axisTo) {
                        [$axisFrom, $axisTo] = [$axisTo, $axisFrom];
                    }
                    // Cap axis length (Hostinger-safe)
                    $days = (int)$axisFrom->diff($axisTo)->days;
                    if ($days > 62) {
                        $axisFrom = $axisTo->modify('-62 days');
                    }
                    $cursor = $axisFrom;
                    while ($cursor <= $axisTo) {
                        $axis[] = $cursor->format('Y-m-d');
                        $cursor = $cursor->modify('+1 day');
                    }
                } catch (Throwable) {
                    $axis = [];
                }
            } elseif ($range === 'today') {
                $axis[] = $tzNow->format('Y-m-d');
            } elseif ($range === 'yesterday') {
                $axis[] = $tzNow->modify('-1 day')->format('Y-m-d');
            } elseif ($range === 'week' || $range === '7d') {
                for ($i = 6; $i >= 0; $i--) {
                    $axis[] = $tzNow->modify("-{$i} day")->format('Y-m-d');
                }
            } elseif ($range === 'all' || $range === 'all_time') {
                for ($i = 29; $i >= 0; $i--) {
                    $axis[] = $tzNow->modify("-{$i} day")->format('Y-m-d');
                }
            } else {
                // month (default): every day 1..last of current month
                $start = $tzNow->modify('first day of this month')->setTime(0, 0, 0);
                $daysInMonth = (int)$start->format('t');
                for ($i = 0; $i < $daysInMonth; $i++) {
                    $axis[] = $start->modify("+{$i} day")->format('Y-m-d');
                }
            }

            $maxCount = $byDate ? max($byDate) : 0;
            foreach ($axis as $d) {
                $c = (int)($byDate[$d] ?? 0);
                $dayNum = (string)(int)substr($d, 8, 2);
                $weekday[] = [
                    'dayEn' => $dayNum,
                    'dayAr' => $dayNum,
                    'date' => $d,
                    'percentage' => $total > 0 ? (int)round(($c / $total) * 100) : 0,
                    'highlighted' => $maxCount > 0 && $c === $maxCount && $c > 0,
                ];
            }
        } catch (Throwable) {
            $weekday = [];
        }

        try {
            // Same unit as Total Visits: distinct sessions + orphan hits (never invent min 1%)
            $srcQ = $pdo->prepare(
                "SELECT COALESCE(NULLIF(TRIM(source), ''), 'Direct') AS src,
                        COUNT(DISTINCT CASE WHEN session_key IS NOT NULL AND session_key != '' THEN session_key END) AS sessions,
                        SUM(CASE WHEN session_key IS NULL OR session_key = '' THEN 1 ELSE 0 END) AS orphans
                 FROM analytics_events
                 WHERE store_id = ? AND event_name = 'page_view' AND {$srcSince}
                 GROUP BY src
                 ORDER BY sessions DESC
                 LIMIT 12"
            );
            $srcQ->execute(array_merge([$storeId], $rangeBind));
            $srcRows = [];
            $srcTotal = 0;
            while ($r = $srcQ->fetch()) {
                $visits = (int)($r['sessions'] ?? 0) + (int)($r['orphans'] ?? 0);
                if ($visits <= 0) {
                    continue;
                }
                $srcRows[] = ['src' => (string)$r['src'], 'visits' => $visits];
                $srcTotal += $visits;
            }
            // Largest-remainder so percentages always sum to 100 (no 100%+1% fake look)
            $floors = [];
            $fracs = [];
            foreach ($srcRows as $i => $r) {
                $exact = $srcTotal > 0 ? (($r['visits'] / $srcTotal) * 100.0) : 0.0;
                $floor = (int)floor($exact);
                $floors[$i] = $floor;
                $fracs[$i] = $exact - $floor;
            }
            $remaining = 100 - array_sum($floors);
            if ($srcTotal > 0 && $remaining > 0) {
                arsort($fracs);
                foreach (array_keys($fracs) as $i) {
                    if ($remaining <= 0) {
                        break;
                    }
                    $floors[$i]++;
                    $remaining--;
                }
            }
            foreach ($srcRows as $i => $r) {
                $pct = (int)($floors[$i] ?? 0);
                if ($pct <= 0) {
                    continue;
                }
                $srcKey = strtolower(trim((string)$r['src']));
                $meta = [
                    'name' => (string)$r['src'],
                    'name_ar' => (string)$r['src'],
                    'color' => '#64748b',
                    'icon_type' => 'other',
                ];
                if ($srcKey === 'direct' || $srcKey === '') {
                    $meta = ['name' => 'Direct', 'name_ar' => 'مباشر', 'color' => '#48cae4', 'icon_type' => 'direct'];
                } elseif (str_contains($srcKey, 'google ads') || $srcKey === 'googleads' || $srcKey === 'cpc') {
                    $meta = ['name' => 'Google Ads', 'name_ar' => 'إعلانات جوجل', 'color' => '#7b2cbf', 'icon_type' => 'google'];
                } elseif (str_contains($srcKey, 'organic')) {
                    $meta = ['name' => 'Organic Search', 'name_ar' => 'بحث عضوي', 'color' => '#80ed99', 'icon_type' => 'google'];
                } elseif (str_contains($srcKey, 'whatsapp')) {
                    $meta = ['name' => 'WhatsApp', 'name_ar' => 'واتساب', 'color' => '#80ed99', 'icon_type' => 'whatsapp'];
                } elseif (str_contains($srcKey, 'instagram')) {
                    $meta = ['name' => 'Instagram', 'name_ar' => 'إنستغرام', 'color' => '#9d4edd', 'icon_type' => 'instagram'];
                } elseif (str_contains($srcKey, 'tiktok')) {
                    $meta = ['name' => 'TikTok', 'name_ar' => 'تيك توك', 'color' => '#0077b6', 'icon_type' => 'tiktok'];
                } elseif (str_contains($srcKey, 'snapchat')) {
                    $meta = ['name' => 'Snapchat', 'name_ar' => 'سناب شات', 'color' => '#a0c4ff', 'icon_type' => 'snapchat'];
                } elseif (str_contains($srcKey, 'facebook')) {
                    $meta = ['name' => 'Facebook', 'name_ar' => 'فيسبوك', 'color' => '#90e0ef', 'icon_type' => 'facebook'];
                } elseif (str_contains($srcKey, 'email') || str_contains($srcKey, 'mail')) {
                    $meta = ['name' => 'Email', 'name_ar' => 'البريد الإلكتروني', 'color' => '#9d4edd', 'icon_type' => 'email'];
                } elseif (str_contains($srcKey, 'youtube')) {
                    $meta = ['name' => 'YouTube', 'name_ar' => 'يوتيوب', 'color' => '#0077b6', 'icon_type' => 'youtube'];
                }
                $trafficSources[] = [
                    'id' => 'src_' . preg_replace('/[^a-z0-9]+/i', '_', $srcKey !== '' ? $srcKey : 'direct'),
                    'name' => $meta['name'],
                    'name_ar' => $meta['name_ar'],
                    'percentage' => $pct,
                    'color' => $meta['color'],
                    'icon_type' => $meta['icon_type'],
                    'visits' => $r['visits'],
                ];
            }
            usort($trafficSources, static function ($a, $b) {
                return ($b['visits'] <=> $a['visits']) ?: ($b['percentage'] <=> $a['percentage']);
            });
        } catch (Throwable) {
            $trafficSources = [];
        }

        // Top Products — real units from order_items (lean order lists omit nested items)
        $salesByProduct = [];
        $salesByProductRows = [];
        try {
            $orderDateCol = (function_exists('souq_table_has_column') && souq_table_has_column($pdo, 'orders', 'order_date'))
                ? 'o.order_date'
                : 'o.created_at';
            $hasOiName = function_exists('souq_table_has_column') && souq_table_has_column($pdo, 'order_items', 'product_name');
            $hasOiImage = function_exists('souq_table_has_column') && souq_table_has_column($pdo, 'order_items', 'image_url');
            $salesSelect = 'oi.product_id AS product_id, SUM(oi.quantity) AS units';
            if ($hasOiName) {
                $salesSelect .= ', MAX(oi.product_name) AS product_name';
            }
            if ($hasOiImage) {
                $salesSelect .= ', MAX(oi.image_url) AS image_url';
            }
            $salesSql = "SELECT {$salesSelect}
                 FROM order_items oi
                 INNER JOIN orders o ON o.id = oi.order_id AND o.store_id = oi.store_id
                 WHERE oi.store_id = ? AND oi.product_id IS NOT NULL AND oi.product_id != ''
                   AND o.status != 'cancelled'";
            $salesParams = [$storeId];
            if ($range === 'custom' && count($rangeBind) === 2) {
                $salesSql .= " AND {$orderDateCol} BETWEEN ? AND ?";
                $salesParams[] = $rangeBind[0];
                $salesParams[] = $rangeBind[1];
            } elseif ($range === 'today') {
                $salesSql .= $isMysql
                    ? " AND DATE({$orderDateCol}) = CURDATE()"
                    : " AND date({$orderDateCol}) = date('now')";
            } elseif ($range === 'yesterday') {
                $salesSql .= $isMysql
                    ? " AND DATE({$orderDateCol}) = DATE_SUB(CURDATE(), INTERVAL 1 DAY)"
                    : " AND date({$orderDateCol}) = date('now', '-1 day')";
            } elseif ($range === 'week' || $range === '7d') {
                $salesSql .= $isMysql
                    ? " AND {$orderDateCol} >= (NOW() - INTERVAL 7 DAY)"
                    : " AND {$orderDateCol} >= datetime('now', '-7 days')";
            } elseif ($range === 'all' || $range === 'all_time') {
                // no extra date filter
            } else {
                // month
                $salesSql .= $isMysql
                    ? " AND {$orderDateCol} >= DATE_FORMAT(NOW(), '%Y-%m-01')"
                    : " AND {$orderDateCol} >= date('now', 'start of month')";
            }
            $salesSql .= ' GROUP BY oi.product_id ORDER BY units DESC LIMIT 50';
            $salesSt = $pdo->prepare($salesSql);
            $salesSt->execute($salesParams);
            $salesRowsRaw = [];
            while ($sr = $salesSt->fetch(PDO::FETCH_ASSOC)) {
                $pid = (string)($sr['product_id'] ?? '');
                $units = (int)($sr['units'] ?? 0);
                if ($pid !== '' && $units > 0) {
                    $salesByProduct[$pid] = $units;
                    $salesRowsRaw[] = $sr;
                }
            }
            // Catalog fill for archived / renamed products
            $catalogById = [];
            if ($salesRowsRaw !== []) {
                try {
                    $pids = array_values(array_unique(array_map(static fn($r) => (string)$r['product_id'], $salesRowsRaw)));
                    $ph = implode(',', array_fill(0, count($pids), '?'));
                    $cst = $pdo->prepare("SELECT id, name, image_url FROM products WHERE store_id = ? AND id IN ({$ph})");
                    $cst->execute(array_merge([$storeId], $pids));
                    while ($cr = $cst->fetch(PDO::FETCH_ASSOC)) {
                        $catalogById[(string)$cr['id']] = $cr;
                    }
                } catch (Throwable) {
                    $catalogById = [];
                }
            }
            foreach ($salesRowsRaw as $sr) {
                $pid = (string)$sr['product_id'];
                $units = (int)$sr['units'];
                $cat = $catalogById[$pid] ?? null;
                $name = trim((string)($sr['product_name'] ?? ''));
                if ($name === '' && $cat) {
                    $name = trim((string)($cat['name'] ?? ''));
                }
                if ($name === '') {
                    $name = $pid;
                }
                $image = trim((string)($sr['image_url'] ?? ''));
                if ($image === '' && $cat) {
                    $image = trim((string)($cat['image_url'] ?? ''));
                }
                $salesByProductRows[] = [
                    'product_id' => $pid,
                    'units' => $units,
                    'name' => $name,
                    'image_url' => $image !== '' ? $image : null,
                ];
            }
        } catch (Throwable) {
            $salesByProduct = [];
            $salesByProductRows = [];
        }

        echo json_encode([
            'store_id' => $storeId,
            'visitors_count' => $visitors,
            'visits_growth' => null,
            'visits_by_weekday' => $weekday,
            'traffic_sources' => $trafficSources,
            'sales_by_product' => $salesByProduct,
            'sales_by_product_rows' => $salesByProductRows,
            'range' => $range,
        ]);
        return true;
    }

    // /customer-activities + /delivery-drivers → souq_gateway_bank_wallet_activity_dispatch (real MySQL).

    return false;
}
