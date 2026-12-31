<?php
/**
 * TikTok Login Kit OAuth for Hostinger public/api gateway.
 * Per store_id isolation. Client secret never sent to SPA.
 * Connected only after live token exchange + user/info profile OK.
 */
declare(strict_types=1);

function souq_tiktok_env(string $key, string $default = ''): string
{
    static $env = null;
    if ($env === null) {
        $env = [];
        $paths = [
            __DIR__ . '/.env',
            dirname(__DIR__) . '/.env',
            dirname(__DIR__, 2) . '/.env',
            dirname(__DIR__, 2) . '/apps/api/.env',
        ];
        foreach ($paths as $p) {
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
    $val = trim((string)($env[$key] ?? ''));
    if ($val !== '') {
        return $val;
    }
    $g = trim((string)(getenv($key) ?: ''));

    return $g !== '' ? $g : $default;
}

function souq_tiktok_client_key(): string
{
    $k = souq_tiktok_env('TIKTOK_CLIENT_KEY');
    if ($k === '') {
        $k = souq_tiktok_env('TIKTOK_APP_ID');
    }

    return $k;
}

function souq_tiktok_client_secret(): string
{
    return souq_tiktok_env('TIKTOK_CLIENT_SECRET');
}

function souq_tiktok_redirect_uri(): string
{
    return souq_tiktok_env('TIKTOK_REDIRECT_URI', 'https://mieraf-ksa.com/api/tiktok/callback');
}

function souq_tiktok_configured(): bool
{
    return souq_tiktok_client_key() !== ''
        && souq_tiktok_client_secret() !== ''
        && souq_tiktok_redirect_uri() !== '';
}

function souq_tiktok_scopes(): array
{
    return ['user.info.basic', 'user.info.profile', 'user.info.stats'];
}

function souq_tiktok_state_dir(): string
{
    $dir = __DIR__ . '/cache/tiktok_oauth';
    if (!is_dir($dir)) {
        @mkdir($dir, 0755, true);
    }

    return $dir;
}

function souq_tiktok_put_state(string $state, array $payload): void
{
    $file = souq_tiktok_state_dir() . '/' . preg_replace('/[^a-zA-Z0-9_-]/', '', $state) . '.json';
    @file_put_contents($file, json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
}

function souq_tiktok_pull_state(string $state): ?array
{
    $file = souq_tiktok_state_dir() . '/' . preg_replace('/[^a-zA-Z0-9_-]/', '', $state) . '.json';
    if (!is_file($file)) {
        return null;
    }
    $raw = @file_get_contents($file);
    @unlink($file);
    $json = is_string($raw) ? json_decode($raw, true) : null;
    if (!is_array($json) || empty($json['store_id'])) {
        return null;
    }
    if (!empty($json['created_at']) && (time() - (int)$json['created_at']) > 900) {
        return null;
    }

    return $json;
}

function souq_tiktok_app_key(): string
{
    require_once __DIR__ . '/session_lite.php';
    $key = souq_sec_key('social-token');
    if ($key === '') {
        throw new RuntimeException('Token encryption key is not configured.');
    }
    return $key;
}

function souq_tiktok_encrypt(string $plain): string
{
    $iv = random_bytes(16);
    $cipher = openssl_encrypt($plain, 'AES-256-CBC', souq_tiktok_app_key(), OPENSSL_RAW_DATA, $iv);
    if ($cipher === false) {
        throw new RuntimeException('Token encryption failed.');
    }

    return 'ttenc:' . base64_encode($iv . $cipher);
}

function souq_tiktok_decrypt(string $stored): string
{
    $stored = trim($stored);
    if ($stored === '') {
        return '';
    }
    if (!str_starts_with($stored, 'ttenc:')) {
        return $stored;
    }
    $raw = base64_decode(substr($stored, 6), true);
    if ($raw === false || strlen($raw) < 17) {
        return '';
    }
    $iv = substr($raw, 0, 16);
    $cipher = substr($raw, 16);
    $plain = openssl_decrypt($cipher, 'AES-256-CBC', souq_tiktok_app_key(), OPENSSL_RAW_DATA, $iv);

    return is_string($plain) ? $plain : '';
}

function souq_tiktok_http_form(string $url, array $form): array
{
    $ch = curl_init($url);
    if ($ch === false) {
        return ['_http' => 0, 'error' => 'curl_init_failed'];
    }
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_POST => true,
        CURLOPT_TIMEOUT => 25,
        CURLOPT_HTTPHEADER => ['Content-Type: application/x-www-form-urlencoded', 'Accept: application/json'],
        CURLOPT_POSTFIELDS => http_build_query($form),
    ]);
    $raw = curl_exec($ch);
    $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    $json = is_string($raw) ? json_decode($raw, true) : null;
    if (!is_array($json)) {
        return ['_http' => $code, 'error' => 'non_json'];
    }
    $json['_http'] = $code;

    return $json;
}

function souq_tiktok_http_get(string $url, string $bearer, array $query = []): array
{
    if ($query !== []) {
        $url .= (str_contains($url, '?') ? '&' : '?') . http_build_query($query);
    }
    $ch = curl_init($url);
    if ($ch === false) {
        return ['_http' => 0, 'error' => 'curl_init_failed'];
    }
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 20,
        CURLOPT_HTTPHEADER => [
            'Authorization: Bearer ' . $bearer,
            'Accept: application/json',
        ],
    ]);
    $raw = curl_exec($ch);
    $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    $json = is_string($raw) ? json_decode($raw, true) : null;
    if (!is_array($json)) {
        return ['_http' => $code, 'error' => 'non_json'];
    }
    $json['_http'] = $code;

    return $json;
}

function souq_tiktok_ensure_columns(PDO $pdo): void
{
    static $done = false;
    if ($done) {
        return;
    }
    $done = true;
    $cols = [
        'refresh_token' => 'TEXT NULL',
        'refresh_expires_at' => 'TIMESTAMP NULL',
        'platform_user_id' => 'VARCHAR(128) NULL',
        'avatar_url' => 'VARCHAR(1024) NULL',
        'granted_scopes' => 'VARCHAR(500) NULL',
        'connection_status' => 'VARCHAR(48) NULL',
        'token_expires_at' => 'TIMESTAMP NULL',
        'handle' => 'VARCHAR(191) NULL',
        'followers_count' => 'VARCHAR(32) NULL',
    ];
    foreach ($cols as $name => $ddl) {
        try {
            $st = $pdo->query("SHOW COLUMNS FROM social_accounts LIKE " . $pdo->quote($name));
            if ($st && !$st->fetch()) {
                $pdo->exec("ALTER TABLE social_accounts ADD COLUMN {$name} {$ddl}");
            }
        } catch (Throwable $e) {
            // ignore — table may differ
        }
    }
}

function souq_tiktok_allowed_return(string $url): bool
{
    $parts = parse_url($url);
    if (!is_array($parts) || empty($parts['host'])) {
        return false;
    }
    $host = strtolower((string)$parts['host']);
    $allowed = ['souq-point.com', 'www.souq-point.com', 'mieraf-ksa.com', 'www.mieraf-ksa.com', 'giftshop-sa.com', 'www.giftshop-sa.com', 'localhost', '127.0.0.1'];
    if (in_array($host, $allowed, true)) {
        return true;
    }

    return str_ends_with($host, '.mieraf-ksa.com');
}

/**
 * @return bool true if request handled (caller must exit)
 */
function souq_tiktok_oauth_dispatch(PDO $pdo, string $uri, string $method, ?string $storeId, array $inputData): bool
{
    // GET /tiktok/callback — public redirect from TikTok
    if ($uri === '/tiktok/callback' && $method === 'GET') {
        souq_tiktok_ensure_columns($pdo);
        $code = trim((string)($_GET['code'] ?? ''));
        $state = trim((string)($_GET['state'] ?? ''));
        $error = trim((string)($_GET['error'] ?? ''));
        $errorDesc = trim((string)($_GET['error_description'] ?? ''));
        $cached = souq_tiktok_pull_state($state);
        $returnUrl = is_array($cached) ? (string)($cached['return_url'] ?? '') : '';
        $resolvedStore = is_array($cached) ? (string)$cached['store_id'] : '';

        if ($returnUrl === '' || !souq_tiktok_allowed_return($returnUrl)) {
            $returnUrl = 'https://mieraf-ksa.com/admin?tab=social';
            if ($resolvedStore !== '') {
                $returnUrl .= '&store=' . rawurlencode($resolvedStore);
            }
        }
        $sep = str_contains($returnUrl, '?') ? '&' : '?';

        if (!is_array($cached) || $resolvedStore === '') {
            header('Location: ' . $returnUrl . $sep . 'tiktok_oauth=failed&tiktok_error=invalid_state');
            exit;
        }
        if ($error !== '') {
            header('Location: ' . $returnUrl . $sep . 'tiktok_oauth=failed&tiktok_error=' . rawurlencode($error) . '&tiktok_msg=' . rawurlencode(mb_substr($errorDesc !== '' ? $errorDesc : 'Authorization denied', 0, 180)));
            exit;
        }
        if ($code === '' || !souq_tiktok_configured()) {
            header('Location: ' . $returnUrl . $sep . 'tiktok_oauth=failed&tiktok_error=missing_code');
            exit;
        }

        $tokenJson = souq_tiktok_http_form('https://open.tiktokapis.com/v2/oauth/token/', [
            'client_key' => souq_tiktok_client_key(),
            'client_secret' => souq_tiktok_client_secret(),
            'code' => $code,
            'grant_type' => 'authorization_code',
            'redirect_uri' => souq_tiktok_redirect_uri(),
        ]);
        $access = is_string($tokenJson['access_token'] ?? null) ? $tokenJson['access_token'] : '';
        if ($access === '' || (int)($tokenJson['_http'] ?? 0) >= 400) {
            $msg = (string)($tokenJson['error_description'] ?? $tokenJson['message'] ?? $tokenJson['error'] ?? 'token_exchange_failed');
            header('Location: ' . $returnUrl . $sep . 'tiktok_oauth=failed&tiktok_error=token_exchange_failed&tiktok_msg=' . rawurlencode(mb_substr($msg, 0, 180)));
            exit;
        }

        $profile = souq_tiktok_http_get(
            'https://open.tiktokapis.com/v2/user/info/',
            $access,
            ['fields' => 'open_id,union_id,avatar_url,display_name,username,follower_count']
        );
        $user = is_array($profile['data']['user'] ?? null) ? $profile['data']['user'] : null;
        if (!is_array($user)) {
            $msg = (string)($profile['error']['message'] ?? $profile['message'] ?? 'profile_failed');
            header('Location: ' . $returnUrl . $sep . 'tiktok_oauth=failed&tiktok_error=profile_failed&tiktok_msg=' . rawurlencode(mb_substr($msg, 0, 180)));
            exit;
        }

        $name = trim((string)($user['display_name'] ?? ''));
        $username = trim((string)($user['username'] ?? ''));
        if ($name === '' && $username === '') {
            header('Location: ' . $returnUrl . $sep . 'tiktok_oauth=failed&tiktok_error=empty_profile');
            exit;
        }
        $display = $name !== '' ? $name : $username;
        $handle = $username !== '' ? '@' . $username : null;
        $openId = (string)($user['open_id'] ?? ($tokenJson['open_id'] ?? ''));
        $avatar = (string)($user['avatar_url'] ?? '');
        $followers = isset($user['follower_count']) ? (string)(int)$user['follower_count'] : '0';
        $refresh = is_string($tokenJson['refresh_token'] ?? null) ? $tokenJson['refresh_token'] : '';
        $expiresIn = max(60, (int)($tokenJson['expires_in'] ?? 7200));
        $refreshExpiresIn = (int)($tokenJson['refresh_expires_in'] ?? 0);
        $scope = is_string($tokenJson['scope'] ?? null) ? $tokenJson['scope'] : implode(',', souq_tiktok_scopes());
        $encAccess = souq_tiktok_encrypt($access);
        $encRefresh = $refresh !== '' ? souq_tiktok_encrypt($refresh) : null;
        $tokenExpires = date('Y-m-d H:i:s', time() + $expiresIn);
        $refreshExpires = $refreshExpiresIn > 0 ? date('Y-m-d H:i:s', time() + $refreshExpiresIn) : null;

        $check = $pdo->prepare('SELECT id FROM social_accounts WHERE store_id = ? AND platform = ? LIMIT 1');
        $check->execute([$resolvedStore, 'tiktok']);
        $existingId = $check->fetchColumn();

        if ($existingId) {
            $st = $pdo->prepare('UPDATE social_accounts SET account_name=?, handle=?, access_token=?, refresh_token=?, token_expires_at=?, refresh_expires_at=?, platform_user_id=?, avatar_url=?, granted_scopes=?, followers_count=?, is_connected=1, connection_status=?, last_tested_at=CURRENT_TIMESTAMP, last_error=NULL, updated_at=CURRENT_TIMESTAMP WHERE id=?');
            $st->execute([
                $display, $handle, $encAccess, $encRefresh, $tokenExpires, $refreshExpires,
                $openId !== '' ? $openId : null, $avatar !== '' ? $avatar : null, $scope, $followers,
                'connected', $existingId,
            ]);
        } else {
            $accId = 'socacc_' . bin2hex(random_bytes(8));
            $st = $pdo->prepare('INSERT INTO social_accounts (id, store_id, platform, account_name, handle, access_token, refresh_token, token_expires_at, refresh_expires_at, platform_user_id, avatar_url, granted_scopes, followers_count, is_connected, connection_status, last_tested_at, last_error, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,1,?,CURRENT_TIMESTAMP,NULL,CURRENT_TIMESTAMP)');
            $st->execute([
                $accId, $resolvedStore, 'tiktok', $display, $handle, $encAccess, $encRefresh, $tokenExpires, $refreshExpires,
                $openId !== '' ? $openId : null, $avatar !== '' ? $avatar : null, $scope, $followers, 'connected',
            ]);
        }

        header('Location: ' . $returnUrl . $sep . 'tiktok_oauth=connected');
        exit;
    }

    // Authenticated OAuth start / status
    if ($uri === '/social/tiktok/oauth/status' && $method === 'GET') {
        $resolved = trim((string)($storeId ?: ($inputData['store_id'] ?? '')));
        if ($resolved === '') {
            http_response_code(400);
            echo json_encode(['message' => 'store_id required']);
            return true;
        }
        echo json_encode([
            'store_id' => $resolved,
            'configured' => souq_tiktok_configured(),
            'client_key_set' => souq_tiktok_client_key() !== '',
            'redirect_uri' => souq_tiktok_redirect_uri() ?: null,
            'scopes' => souq_tiktok_scopes(),
        ]);
        return true;
    }

    if ($uri === '/social/tiktok/oauth/start' && $method === 'POST') {
        $resolved = trim((string)($storeId ?: ($inputData['store_id'] ?? '')));
        if ($resolved === '') {
            http_response_code(400);
            echo json_encode(['message' => 'store_id required', 'error' => 'missing_store']);
            return true;
        }
        if (!souq_tiktok_configured()) {
            http_response_code(503);
            echo json_encode([
                'message' => 'TikTok OAuth is not configured on the server. Set TIKTOK_CLIENT_KEY, TIKTOK_CLIENT_SECRET, and TIKTOK_REDIRECT_URI.',
                'error' => 'not_configured',
            ]);
            return true;
        }
        $returnUrl = trim((string)($inputData['return_url'] ?? ''));
        if ($returnUrl === '' || !souq_tiktok_allowed_return($returnUrl)) {
            http_response_code(422);
            echo json_encode(['message' => 'A valid return_url on this platform host is required.', 'error' => 'invalid_return_url']);
            return true;
        }
        $state = bin2hex(random_bytes(24));
        souq_tiktok_put_state($state, [
            'store_id' => $resolved,
            'return_url' => $returnUrl,
            'created_at' => time(),
        ]);
        $query = http_build_query([
            'client_key' => souq_tiktok_client_key(),
            'scope' => implode(',', souq_tiktok_scopes()),
            'response_type' => 'code',
            'redirect_uri' => souq_tiktok_redirect_uri(),
            'state' => $state,
        ], '', '&', PHP_QUERY_RFC3986);
        echo json_encode([
            'auth_url' => 'https://www.tiktok.com/v2/auth/authorize/?' . $query,
            'redirect_uri' => souq_tiktok_redirect_uri(),
            'scopes' => souq_tiktok_scopes(),
            'store_id' => $resolved,
        ]);
        return true;
    }

    return false;
}
