<?php
/**
 * Lite Hostinger session + missing SaaS routes (Clerk exchange, store-settings, dashboard-home).
 * Per store_id isolation. No fake commerce metrics.
 */
declare(strict_types=1);

function souq_lite_b64url_decode(string $data): string
{
    $remainder = strlen($data) % 4;
    if ($remainder) {
        $data .= str_repeat('=', 4 - $remainder);
    }
    return (string)base64_decode(strtr($data, '-_', '+/'));
}

/** @return array<string, mixed>|null */
function souq_lite_jwt_payload(string $jwt): ?array
{
    $parts = explode('.', $jwt);
    if (count($parts) !== 3) {
        return null;
    }
    $json = souq_lite_b64url_decode($parts[1]);
    $payload = json_decode($json, true);
    return is_array($payload) ? $payload : null;
}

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

function souq_lite_is_master_email(string $email): bool
{
    $email = strtolower(trim($email));
    $masters = [
        'master@unityteck.com',
        'admin@unityteck.com',
        'admin@giftshop-sa.com',
    ];
    return in_array($email, $masters, true);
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
    @file_put_contents(souq_lite_otp_path(), json_encode($map, JSON_UNESCAPED_UNICODE));
}

/**
 * Send OTP via Hostinger/Resend/Brevo SMTP when configured; otherwise PHP mail(); else logged.
 * Only SMTP 250 after AUTH counts as delivery=email. PHP mail() often returns true on
 * Hostinger without inbox delivery — never treat it as real email (keeps on-screen OTP).
 * @param array<string, string> $env
 * @return array{delivery:string,ok:bool}
 */
function souq_lite_send_otp_mail(string $to, string $code, array $env): array
{
    $subject = 'UnityTeck login verification code';
    $body = "Your verification code is {$code}. It expires in 5 minutes.";
    $from = trim((string)($env['MAIL_FROM_ADDRESS'] ?? 'noreply@giftshop-sa.com'));
    $fromName = trim((string)($env['MAIL_FROM_NAME'] ?? 'UnityTeck'));
    $host = trim((string)($env['MAIL_HOST'] ?? ''));
    $user = trim((string)($env['MAIL_USERNAME'] ?? ''));
    $pass = (string)($env['MAIL_PASSWORD'] ?? '');
    $port = (int)($env['MAIL_PORT'] ?? 465);
    $mailer = strtolower(trim((string)($env['MAIL_MAILER'] ?? 'smtp')));

    if ($mailer !== 'log' && $host !== '' && $user !== '' && $pass !== '' && $pass !== 'null') {
        $sent = souq_lite_smtp_send($host, $port, $user, $pass, $from, $fromName, $to, $subject, $body);
        if ($sent) {
            return ['delivery' => 'email', 'ok' => true];
        }
    }

    // Best-effort local MTA — do not claim inbox delivery (no on-screen OTP otherwise).
    $headers = [
        'MIME-Version: 1.0',
        'Content-type: text/plain; charset=UTF-8',
        'From: ' . $fromName . ' <' . $from . '>',
    ];
    @mail($to, $subject, $body, implode("\r\n", $headers));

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
    string $body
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
    $payload = 'From: ' . $fromName . ' <' . $from . ">\r\n"
        . 'To: <' . $to . ">\r\n"
        . 'Subject: ' . $subject . "\r\n"
        . "MIME-Version: 1.0\r\n"
        . "Content-Type: text/plain; charset=UTF-8\r\n\r\n"
        . $body . "\r\n.";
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
        $wantStore = trim((string)($input['store_id'] ?? $storeId));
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
            } elseif (array_key_exists('login_email_active', $storeData)) {
                $active = (bool)$storeData['login_email_active'];
            }
        } elseif ($wantStore !== '') {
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
            'reason' => $inactive ? 'inactive' : null,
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
        if ($email === '' || !str_contains($email, '@') || !in_array($portal, ['master', 'store'], true)) {
            http_response_code(422);
            echo json_encode(['message' => 'email and portal are required.']);
            return true;
        }
        if (!in_array($purpose, ['login', 'reset'], true)) {
            $purpose = 'login';
        }

        if ($portal === 'master' && !souq_lite_is_master_email($email)) {
            echo json_encode([
                'ok' => true,
                'message' => 'If that email exists, a code was sent.',
                'delivery' => 'stubbed',
                'expires_in' => 300,
            ]);
            return true;
        }
        if ($portal === 'store') {
            $row = souq_lite_find_store_by_owner($pdo, $email);
            $reqStore = trim((string)($input['store_id'] ?? $storeId));
            if ($row && $reqStore !== '' && (string)($row['id'] ?? '') !== $reqStore) {
                $row = null;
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
                        'message' => 'If that email exists, a code was sent.',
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
            }
        }

        $code = str_pad((string)random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        $key = $portal . ':' . $purpose . ':' . $email;
        $map = souq_lite_otp_read();
        $map[$key] = [
            'hash' => password_hash($code, PASSWORD_DEFAULT),
            'expires' => time() + 300,
            'portal' => $portal,
            'purpose' => $purpose,
        ];
        souq_lite_otp_write($map);

        $env = function_exists('souq_load_root_env') ? souq_load_root_env() : [];
        if (!is_array($env)) {
            $env = [];
        }
        $mail = souq_lite_send_otp_mail($email, $code, $env);
        $alwaysReveal = filter_var((string)($env['AUTH_STUB_REVEAL'] ?? ''), FILTER_VALIDATE_BOOLEAN)
            || filter_var((string)($env['OTP_ALWAYS_REVEAL'] ?? '1'), FILTER_VALIDATE_BOOLEAN);
        $public = [
            'ok' => true,
            'message' => $mail['delivery'] === 'email'
                ? ($alwaysReveal
                    ? 'Verification code sent — also shown on screen.'
                    : 'Verification code sent to your email.')
                : 'SMTP not configured for real inbox — use on-screen / returned code.',
            'delivery' => $mail['delivery'],
            'expires_in' => 300,
        ];
        // Merchant login: reveal unless real SMTP succeeded AND reveal flags are off.
        if ($mail['delivery'] !== 'email' || $alwaysReveal) {
            $public['dev_code'] = $code;
        }
        echo json_encode($public);
        return true;
    }

    // POST /auth/otp/verify — mint lite Sanctum-compatible session token
    if ($uri === '/auth/otp/verify' && $method === 'POST') {
        $email = strtolower(trim((string)($input['email'] ?? '')));
        $portal = strtolower(trim((string)($input['portal'] ?? 'store')));
        $purpose = strtolower(trim((string)($input['purpose'] ?? 'login')));
        $code = trim((string)($input['code'] ?? ''));
        if ($email === '' || $code === '' || !in_array($portal, ['master', 'store'], true)) {
            http_response_code(422);
            echo json_encode(['message' => 'email, portal, and code are required.']);
            return true;
        }

        $key = $portal . ':' . $purpose . ':' . $email;
        $map = souq_lite_otp_read();
        $rowOtp = $map[$key] ?? null;
        if (!is_array($rowOtp) || (int)($rowOtp['expires'] ?? 0) < time() || !password_verify($code, (string)($rowOtp['hash'] ?? ''))) {
            http_response_code(422);
            echo json_encode(['message' => 'Invalid or expired code.', 'errors' => ['code' => ['Invalid or expired code.']]]);
            return true;
        }
        unset($map[$key]);
        souq_lite_otp_write($map);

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
        if ($loginActive === false) {
            http_response_code(422);
            echo json_encode([
                'message' => 'This store login email is inactive. Contact platform support.',
                'errors' => ['email' => ['This store login email is inactive.']],
            ]);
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

    // POST /auth/clerk/exchange
    if ($uri === '/auth/clerk/exchange' && $method === 'POST') {
        try {
        $email = strtolower(trim((string)($input['email'] ?? '')));
        $portal = strtolower(trim((string)($input['portal'] ?? 'store')));
        $clerkToken = trim((string)($input['clerk_token'] ?? ''));
        $reqStore = trim((string)($input['store_id'] ?? $storeId));

        if ($email === '' || $clerkToken === '' || !in_array($portal, ['master', 'store'], true)) {
            http_response_code(422);
            echo json_encode(['message' => 'email, portal, and clerk_token are required.']);
            return true;
        }

        $payload = souq_lite_jwt_payload($clerkToken);
        if ($payload === null) {
            http_response_code(422);
            echo json_encode(['message' => 'Invalid verification session. Complete email OTP again.']);
            return true;
        }
        $exp = (int)($payload['exp'] ?? 0);
        if ($exp > 0 && $exp < time()) {
            http_response_code(422);
            echo json_encode(['message' => 'Verification session expired. Sign in again.']);
            return true;
        }
        $claimEmail = strtolower(trim((string)(
            $payload['email']
            ?? ($payload['primary_email_address'] ?? '')
            ?? ''
        )));
        // Clerk session JWTs often put email under nested claims
        if ($claimEmail === '' && isset($payload['email_address'])) {
            $claimEmail = strtolower(trim((string)$payload['email_address']));
        }
        if ($claimEmail !== '' && $claimEmail !== $email) {
            http_response_code(422);
            echo json_encode(['message' => 'Clerk session email does not match.']);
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
            echo json_encode([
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
            ]);
            return true;
        }

        $row = null;
        if ($reqStore !== '') {
            // Resolve by registered login email first, then confirm store_id match (no cross-tenant).
            $byEmail = souq_lite_find_store_by_owner($pdo, $email);
            if ($byEmail && (string)$byEmail['id'] === $reqStore) {
                $row = $byEmail;
            }
        }
        if (!$row) {
            $row = souq_lite_find_store_by_owner($pdo, $email);
        }
        if (!$row) {
            if (!function_exists('souq_store_team_dispatch')) {
                require_once __DIR__ . '/store_team_ops.php';
            }
            $emp = souq_team_find_membership_by_email($pdo, $email, $reqStore);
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
                $perms = souq_team_normalize_matrix(
                    isset($emp['permissions']) ? (is_string($emp['permissions']) ? json_decode($emp['permissions'], true) : $emp['permissions']) : null,
                    $role
                );
                $token = 'lite|' . bin2hex(random_bytes(24));
                souq_store_session_register($pdo, $token, (string)$emp['store_id'], (string)$emp['user_id'], $email, $role);
                souq_team_record_activity($pdo, (string)$emp['store_id'], (string)$emp['user_id'], $email, (string)($emp['user_name'] ?? ''), 'login', $input);
                souq_team_notify_merchant($pdo, (string)$emp['store_id'], 'employee_login', 'تسجيل دخول: ' . (($emp['user_name'] ?? '') ?: $email));
                echo json_encode([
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
                ]);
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
        // Master SuperAdmin Active/Inactive — MySQL column or SQLite JSON blob.
        $loginActive = true;
        if (array_key_exists('login_email_active', $row) && $row['login_email_active'] !== null) {
            $loginActive = (bool) $row['login_email_active'];
        } elseif (array_key_exists('login_email_active', $storeData)) {
            $loginActive = (bool) $storeData['login_email_active'];
        }
        if ($loginActive === false) {
            http_response_code(422);
            echo json_encode([
                'message' => 'This store login email is inactive. Contact platform support.',
                'errors' => ['email' => ['This store login email is inactive.']],
            ]);
            return true;
        }

        $token = 'lite|' . bin2hex(random_bytes(24));
        if (!function_exists('souq_store_session_register')) {
            require_once __DIR__ . '/store_team_ops.php';
        }
        souq_store_session_register($pdo, $token, (string)$row['id'], null, $email, 'admin');
        $name = (string)($row['name'] ?? 'Store Admin');
        // Store owner = full store admin (products/categories write, etc.)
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
        echo json_encode([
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
        ]);
        return true;
        } catch (Throwable $exchangeErr) {
            http_response_code(500);
            echo json_encode([
                'message' => 'Session exchange failed. Please try again shortly.',
                'error' => $exchangeErr->getMessage(),
            ]);
            return true;
        }
    }

    // PATCH /stores/{id} — Master login email + Active/Inactive (reason + audit for sensitive fields)
    if (preg_match('#^/stores/([^/]+)$#', $uri, $m) && in_array($method, ['PATCH', 'PUT', 'POST'], true)) {
        $sid = (string)$m[1];
        $portalHdr = strtolower(trim((string)($_SERVER['HTTP_X_PORTAL'] ?? '')));
        $sensitiveTouch = array_key_exists('status', $input)
            || array_key_exists('login_email_active', $input)
            || isset($input['email'])
            || isset($input['owner_email']);
        if ($sensitiveTouch) {
            if ($portalHdr !== 'master') {
                http_response_code(403);
                echo json_encode(['message' => 'Master portal required for store lifecycle changes.']);
                return true;
            }
            if (function_exists('souq_require_master_bearer') && !souq_require_master_bearer()) {
                return true;
            }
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
        if (array_key_exists('status', $input)) {
            $stIn = strtolower(trim((string) $input['status']));
            if (!in_array($stIn, ['active', 'pending', 'suspended', 'maintenance'], true)) {
                http_response_code(422);
                echo json_encode(['message' => 'Invalid store status.']);
                return true;
            }
            $input['status'] = $stIn;
            $data['status'] = $stIn;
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
