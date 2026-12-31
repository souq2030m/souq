<?php
/**
 * Public merchant register (no Master invite). Real email + OTP + rate limits.
 * Invite /join/{token} path stays in session_lite + live_extensions.
 */

function souq_onboard_public_scope(): string
{
    return 'public';
}

function souq_onboard_blocked_domains(): array
{
    return [
        'mailinator.com', 'guerrillamail.com', 'guerrillamail.net', 'sharklasers.com', 'grr.la',
        'tempmail.com', 'temp-mail.org', 'temp-mail.io', '10minutemail.com', '10minutemail.net',
        'yopmail.com', 'trashmail.com', 'trashmail.me', 'getnada.com', 'nada.ltd', 'maildrop.cc',
        'dispostable.com', 'fakeinbox.com', 'throwaway.email', 'mailnesia.com', 'moakt.com',
        'emailondeck.com', 'mintemail.com', 'mytemp.email', 'tmpmail.org', 'tmpmail.net',
        'discard.email', 'mailcatch.com', 'spamgourmet.com', 'example.com', 'example.org',
        'example.net', 'test.com', 'test.test', 'localhost', 'invalid', 'email.invalid',
    ];
}

/** @return array{ok:false,code:string,message:string,message_en:string,message_ar:string}|null */
function souq_onboard_guard_email(string $raw): ?array
{
    $email = strtolower(trim(preg_replace('/[\x{200E}\x{200F}\x{202A}-\x{202E}]/u', '', $raw) ?? $raw));
    $fail = static function (string $code, string $en, string $ar): array {
        return ['ok' => false, 'code' => $code, 'message' => $ar, 'message_en' => $en, 'message_ar' => $ar];
    };
    if ($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || str_contains($email, '..')) {
        return $fail('email_format', 'Enter a valid email address.', 'صيغة البريد الإلكتروني غير صحيحة.');
    }
    $domain = strtolower((string) substr(strrchr($email, '@') ?: '', 1));
    $local = strstr($email, '@', true) ?: '';
    if ($domain === '' || !str_contains($domain, '.')) {
        return $fail('email_format', 'Enter a valid email address.', 'صيغة البريد الإلكتروني غير صحيحة.');
    }
    foreach (souq_onboard_blocked_domains() as $blocked) {
        if ($domain === $blocked || str_ends_with($domain, '.' . $blocked)) {
            return $fail('email_fake', 'Temporary / fake email addresses are not allowed. Use a real email.', 'البريد المؤقت / الوهمي غير مسموح. استخدم بريداً حقيقياً.');
        }
    }
    if (preg_match('/^(test|fake|asdf|qwerty|xxx|noreply|no-reply|dummy|admin)(\+|$)/i', $local)) {
        return $fail('email_fake', 'This email looks invalid. Please use a real address.', 'هذا البريد يبدو غير صالح. جرّب بريداً حقيقياً.');
    }
    if (function_exists('checkdnsrr')) {
        $hasMx = @checkdnsrr($domain, 'MX');
        $hasA = $hasMx ? true : @checkdnsrr($domain, 'A');
        if (!$hasMx && !$hasA) {
            return $fail('email_mx', 'This email domain cannot receive mail. Use a real inbox.', 'نطاق هذا البريد لا يستقبل الرسائل. استخدم بريداً حقيقياً.');
        }
    }

    return null;
}

function souq_onboard_bot_blocked(array $input): bool
{
    if (trim((string) ($input['hp_url'] ?? '')) !== '') {
        return true;
    }
    $ua = trim((string) ($_SERVER['HTTP_USER_AGENT'] ?? ''));
    if ($ua === '') {
        return true;
    }
    return (bool) preg_match('/python-requests|scrapy|httpclient|go-http-client|libwww-perl/i', $ua);
}

function souq_onboard_rl_path(string $name): string
{
    $dir = __DIR__ . '/data';
    if (!is_dir($dir)) {
        @mkdir($dir, 0775, true);
    }

    return $dir . '/' . $name;
}

function souq_onboard_window_limited(string $file, string $key, int $max, int $windowSec): bool
{
    $path = souq_onboard_rl_path($file);
    $now = time();
    $map = [];
    if (is_file($path)) {
        $decoded = json_decode((string) @file_get_contents($path), true);
        if (is_array($decoded)) {
            $map = $decoded;
        }
    }
    $hits = [];
    foreach ((array) ($map[$key] ?? []) as $ts) {
        if ((int) $ts > $now - $windowSec) {
            $hits[] = (int) $ts;
        }
    }
    if (count($hits) >= $max) {
        $map[$key] = $hits;
        @file_put_contents($path, json_encode($map));
        return true;
    }
    $hits[] = $now;
    $map[$key] = $hits;
    foreach ($map as $k => $list) {
        $keep = [];
        foreach ((array) $list as $ts) {
            if ((int) $ts > $now - $windowSec) {
                $keep[] = (int) $ts;
            }
        }
        if ($keep === []) {
            unset($map[$k]);
        } else {
            $map[$k] = $keep;
        }
    }
    @file_put_contents($path, json_encode($map));

    return false;
}

function souq_onboard_email_taken(PDO $pdo, string $email): bool
{
    $email = strtolower(trim($email));
    try {
        $st = $pdo->prepare('SELECT 1 FROM users WHERE LOWER(TRIM(email)) = ? LIMIT 1');
        $st->execute([$email]);
        if ($st->fetchColumn()) {
            return true;
        }
    } catch (Throwable $e) {
        // table may be absent on a fresh host
    }
    try {
        $st = $pdo->prepare('SELECT 1 FROM stores WHERE LOWER(TRIM(email)) = ? LIMIT 1');
        $st->execute([$email]);
        if ($st->fetchColumn()) {
            return true;
        }
    } catch (Throwable $e) {
        // email column optional
    }

    return false;
}

function souq_onboard_json_fail(int $status, array $body): void
{
    http_response_code($status);
    echo json_encode($body, JSON_UNESCAPED_UNICODE);
}

function souq_onboard_require_real_email(array $input): ?string
{
    $email = strtolower(trim((string) ($input['email'] ?? '')));
    $guard = souq_onboard_guard_email($email);
    if ($guard !== null) {
        souq_onboard_json_fail(422, $guard);
        return null;
    }

    return $email;
}

function souq_lite_public_register_otp_request(PDO $pdo, array $input): void
{
    if (!function_exists('souq_lite_otp_ip_limited')) {
        require_once __DIR__ . '/session_lite.php';
    }
    if (souq_onboard_bot_blocked($input)) {
        souq_onboard_json_fail(422, [
            'ok' => false,
            'code' => 'bot_blocked',
            'message' => 'تعذر إكمال الطلب. حاول من المتصفح.',
            'message_en' => 'Could not complete this request. Try again from the browser.',
            'message_ar' => 'تعذر إكمال الطلب. حاول من المتصفح.',
        ]);
        return;
    }
    if (souq_lite_otp_ip_limited()) {
        souq_onboard_json_fail(429, [
            'ok' => false,
            'message' => 'محاولات كثيرة. انتظر قليلاً ثم أعد طلب رمز التحقق.',
            'retry_after' => 600,
        ]);
        return;
    }
    $email = souq_onboard_require_real_email($input);
    if ($email === null) {
        return;
    }
    if (souq_onboard_window_limited('otp_email_rl.json', sha1($email), 5, 3600)) {
        souq_onboard_json_fail(429, [
            'ok' => false,
            'message' => 'لهذا البريد محاولات كثيرة. انتظر ساعة ثم أعد المحاولة.',
            'message_en' => 'Too many codes for this email. Wait an hour and try again.',
            'message_ar' => 'لهذا البريد محاولات كثيرة. انتظر ساعة ثم أعد المحاولة.',
            'retry_after' => 3600,
        ]);
        return;
    }
    if (souq_onboard_email_taken($pdo, $email)) {
        souq_onboard_json_fail(409, [
            'ok' => false,
            'code' => 'email_taken',
            'message' => 'هذا البريد مسجّل مسبقاً. سجّل الدخول.',
            'message_en' => 'This email is already registered. Sign in instead.',
            'message_ar' => 'هذا البريد مسجّل مسبقاً. سجّل الدخول.',
        ]);
        return;
    }
    $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
    $key = 'onboard:register:' . souq_onboard_public_scope() . ':' . $email;
    $map = souq_lite_otp_read();
    $prev = is_array($map[$key] ?? null) ? $map[$key] : null;
    if (is_array($prev) && (int) ($prev['sent_at'] ?? 0) > time() - 60) {
        souq_onboard_json_fail(429, [
            'ok' => false,
            'message' => 'انتظر قليلاً ثم أعد طلب رمز التحقق.',
            'retry_after' => 60,
        ]);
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
        souq_onboard_json_fail(503, [
            'ok' => false,
            'code' => 'otp_send_failed',
            'message' => 'تعذر إرسال رمز التحقق إلى البريد. حاول لاحقاً.',
            'message_en' => 'Could not send the verification code to email. Try again later.',
            'message_ar' => 'تعذر إرسال رمز التحقق إلى البريد. حاول لاحقاً.',
            'delivery' => 'failed',
        ]);
        return;
    }
    echo json_encode([
        'ok' => true,
        'message' => 'تم إرسال رمز التحقق إلى بريدك.',
        'delivery' => 'email',
        'expires_in' => 300,
    ], JSON_UNESCAPED_UNICODE);
}

function souq_lite_public_register_otp_verify(array $input): void
{
    if (!function_exists('souq_lite_otp_read')) {
        require_once __DIR__ . '/session_lite.php';
    }
    if (souq_onboard_bot_blocked($input)) {
        souq_onboard_json_fail(422, ['ok' => false, 'message' => 'Invalid or expired code.']);
        return;
    }
    $ip = function_exists('souq_lite_client_ip') ? souq_lite_client_ip() : 'unknown';
    if (souq_onboard_window_limited('otp_verify_ip_rl.json', sha1($ip), 20, 600)) {
        souq_onboard_json_fail(429, [
            'ok' => false,
            'message' => 'محاولات كثيرة. انتظر قليلاً ثم أعد المحاولة.',
            'retry_after' => 600,
        ]);
        return;
    }
    $email = strtolower(trim((string) ($input['email'] ?? '')));
    $code = trim((string) ($input['code'] ?? ''));
    if ($email === '' || !preg_match('/^\d{6}$/', $code) || souq_onboard_guard_email($email) !== null) {
        souq_onboard_json_fail(422, ['ok' => false, 'message' => 'email and 6-digit code are required.']);
        return;
    }
    $key = 'onboard:register:' . souq_onboard_public_scope() . ':' . $email;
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
        souq_onboard_json_fail(422, ['ok' => false, 'message' => 'Invalid or expired code.']);
        return;
    }
    unset($map[$key]);
    souq_lite_otp_write($map);
    souq_lite_onboard_mark_verified(souq_onboard_public_scope(), $email);
    echo json_encode(['ok' => true, 'verified' => true]);
}

function souq_public_register_provision(PDO $pdo, array $input): void
{
    if (!function_exists('souq_lite_onboard_email_verified')) {
        require_once __DIR__ . '/session_lite.php';
    }
    if (souq_onboard_bot_blocked($input)) {
        souq_onboard_json_fail(422, ['ok' => false, 'reason' => 'bot_blocked']);
        return;
    }
    $ip = function_exists('souq_lite_client_ip') ? souq_lite_client_ip() : 'unknown';
    if (souq_onboard_window_limited('register_ip_rl.json', sha1($ip), 4, 3600)) {
        souq_onboard_json_fail(429, [
            'ok' => false,
            'message' => 'محاولات تسجيل كثيرة. انتظر ثم أعد المحاولة.',
            'retry_after' => 3600,
        ]);
        return;
    }
    $acceptedTerms = !empty($input['accept_terms']) || !empty($input['accepted_terms']);
    $acceptedPrivacy = !empty($input['accept_privacy']) || !empty($input['accepted_privacy']);
    if (!$acceptedTerms || !$acceptedPrivacy) {
        souq_onboard_json_fail(422, [
            'ok' => false,
            'reason' => 'terms_required',
            'message' => 'Merchant must accept Terms & Conditions and Privacy Policy before onboarding.',
        ]);
        return;
    }
    $email = souq_onboard_require_real_email($input);
    if ($email === null) {
        return;
    }
    if (!souq_lite_onboard_email_verified(souq_onboard_public_scope(), $email)) {
        souq_onboard_json_fail(422, [
            'ok' => false,
            'reason' => 'otp_required',
            'message' => 'Verify the merchant email OTP before registering.',
        ]);
        return;
    }
    if (souq_onboard_email_taken($pdo, $email)) {
        souq_onboard_json_fail(409, [
            'ok' => false,
            'code' => 'email_taken',
            'message' => 'This email is already registered. Sign in instead.',
        ]);
        return;
    }
    $name = trim((string) ($input['name'] ?? ''));
    if ($name === '') {
        souq_onboard_json_fail(422, ['ok' => false, 'reason' => 'name_required', 'message' => 'Store name is required.']);
        return;
    }
    if (!function_exists('souq_allocate_reserved_store_id') || !function_exists('souq_provision_onboard_store')) {
        souq_onboard_json_fail(500, ['ok' => false, 'message' => 'Provision helper missing.']);
        return;
    }
    $storeId = souq_allocate_reserved_store_id($pdo);
    $locale = strtolower(trim((string) ($input['locale'] ?? 'ar'))) === 'en' ? 'en' : 'ar';
    $invite = [
        'plan' => 'free',
        'locale' => $locale,
        'text_dir' => $locale === 'ar' ? 'rtl' : 'ltr',
        'currency' => 'SAR',
        'timezone' => 'Asia/Riyadh',
        'label' => $name,
    ];
    $input['email'] = $email;
    $prov = souq_provision_onboard_store($pdo, $invite, $storeId, $input);
    souq_lite_ensure_store_owner($pdo, $storeId, $email, trim((string) ($input['owner_name'] ?? '')));
    $ok = souq_lite_onboard_ok_read();
    unset($ok[souq_onboard_public_scope() . ':' . $email]);
    @file_put_contents(souq_lite_onboard_ok_path(), json_encode($ok, JSON_UNESCAPED_UNICODE));
    if (function_exists('souq_audit_write')) {
        souq_audit_write($pdo, $storeId, 'onboarding_public.registered', 'store', $storeId, [
            'store_id' => $storeId,
            'plan' => 'free',
            'status' => 'pending',
        ]);
    }
    echo json_encode([
        'ok' => true,
        'store' => $prov['store'],
        'default_theme_id' => $prov['default_theme_id'],
        'provisioned' => $prov['provisioned'],
        'status' => 'pending',
    ], JSON_UNESCAPED_UNICODE);
}
