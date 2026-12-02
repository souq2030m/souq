<?php
/**
 * Meta Facebook Login OAuth for Instagram + Facebook Page connect.
 * Per store_id. Connected only after live Graph page/IG verify.
 */
declare(strict_types=1);

function souq_meta_env(string $key, string $default = ''): string
{
    static $env = null;
    if ($env === null) {
        $env = [];
        foreach ([
            __DIR__ . '/.env',
            dirname(__DIR__) . '/.env',
            dirname(__DIR__, 2) . '/.env',
            dirname(__DIR__, 2) . '/apps/api/.env',
        ] as $p) {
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

function souq_meta_app_id(): string
{
    return souq_meta_env('META_APP_ID', souq_meta_env('FACEBOOK_APP_ID'));
}

function souq_meta_app_secret(): string
{
    return souq_meta_env('META_APP_SECRET', souq_meta_env('FACEBOOK_APP_SECRET'));
}

function souq_meta_graph_version(): string
{
    $v = souq_meta_env('META_GRAPH_VERSION', 'v19.0');

    return $v !== '' ? $v : 'v19.0';
}

function souq_meta_redirect_uri(): string
{
    return souq_meta_env('META_OAUTH_REDIRECT_URI', 'https://mieraf-ksa.com/api/meta/callback');
}

function souq_meta_configured(): bool
{
    return souq_meta_app_id() !== '' && souq_meta_app_secret() !== '' && souq_meta_redirect_uri() !== '';
}

function souq_meta_scopes(): array
{
    return [
        'pages_show_list',
        'pages_read_engagement',
        'pages_manage_posts',
        'instagram_basic',
        'instagram_content_publish',
        'business_management',
    ];
}

function souq_meta_state_dir(): string
{
    $dir = __DIR__ . '/cache/meta_oauth';
    if (!is_dir($dir)) {
        @mkdir($dir, 0755, true);
    }

    return $dir;
}

function souq_meta_put_state(string $state, array $payload): void
{
    $file = souq_meta_state_dir() . '/' . preg_replace('/[^a-zA-Z0-9_-]/', '', $state) . '.json';
    @file_put_contents($file, json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
}

function souq_meta_pull_state(string $state): ?array
{
    $file = souq_meta_state_dir() . '/' . preg_replace('/[^a-zA-Z0-9_-]/', '', $state) . '.json';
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

function souq_meta_allowed_return(string $url): bool
{
    $parts = parse_url($url);
    if (!is_array($parts) || empty($parts['host'])) {
        return false;
    }
    $host = strtolower((string)$parts['host']);
    $allowed = ['mieraf-ksa.com', 'www.mieraf-ksa.com', 'giftshop-sa.com', 'www.giftshop-sa.com', 'localhost', '127.0.0.1'];
    if (in_array($host, $allowed, true)) {
        return true;
    }

    return str_ends_with($host, '.mieraf-ksa.com');
}

function souq_meta_http_get(string $url): array
{
    $ch = curl_init($url);
    if ($ch === false) {
        return ['_http' => 0, 'error' => 'curl_init_failed'];
    }
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 25,
        CURLOPT_HTTPHEADER => ['Accept: application/json'],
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

function souq_meta_encrypt(string $plain): string
{
    if (function_exists('souq_tiktok_encrypt')) {
        return souq_tiktok_encrypt($plain);
    }
    $key = hash('sha256', souq_meta_env('APP_KEY', 'souq-meta-fallback'), true);
    $iv = random_bytes(16);
    $cipher = openssl_encrypt($plain, 'AES-256-CBC', $key, OPENSSL_RAW_DATA, $iv);
    if ($cipher === false) {
        return $plain;
    }

    return 'ttenc:' . base64_encode($iv . $cipher);
}

function souq_meta_ensure_social(PDO $pdo): void
{
    if (function_exists('souq_ensure_social_tables')) {
        souq_ensure_social_tables($pdo);
    }
    if (function_exists('souq_tiktok_ensure_columns')) {
        souq_tiktok_ensure_columns($pdo);
    }
}

function souq_meta_upsert_account(
    PDO $pdo,
    string $storeId,
    string $platform,
    string $accessToken,
    string $accountName,
    ?string $handle,
    ?string $pageId,
    ?string $igUserId,
    string $followers,
    string $scopes
): void {
    $enc = souq_meta_encrypt($accessToken);
    $check = $pdo->prepare('SELECT id FROM social_accounts WHERE store_id = ? AND platform = ? LIMIT 1');
    $check->execute([$storeId, $platform]);
    $existingId = $check->fetchColumn();
    if ($existingId) {
        $st = $pdo->prepare('UPDATE social_accounts SET account_name=?, handle=?, page_id=?, ig_user_id=?, access_token=?, followers_count=?, granted_scopes=?, is_connected=1, connection_status=?, last_tested_at=CURRENT_TIMESTAMP, last_error=NULL, updated_at=CURRENT_TIMESTAMP WHERE id=?');
        try {
            $st->execute([$accountName, $handle, $pageId, $igUserId, $enc, $followers, $scopes, 'connected', $existingId]);
        } catch (Throwable $e) {
            $st = $pdo->prepare('UPDATE social_accounts SET account_name=?, handle=?, page_id=?, ig_user_id=?, access_token=?, followers_count=?, is_connected=1, last_tested_at=CURRENT_TIMESTAMP, last_error=NULL, updated_at=CURRENT_TIMESTAMP WHERE id=?');
            $st->execute([$accountName, $handle, $pageId, $igUserId, $enc, $followers, $existingId]);
        }
    } else {
        $accId = 'socacc_' . bin2hex(random_bytes(8));
        try {
            $st = $pdo->prepare('INSERT INTO social_accounts (id, store_id, platform, account_name, handle, page_id, ig_user_id, access_token, followers_count, granted_scopes, is_connected, connection_status, last_tested_at, last_error, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,1,?,CURRENT_TIMESTAMP,NULL,CURRENT_TIMESTAMP)');
            $st->execute([$accId, $storeId, $platform, $accountName, $handle, $pageId, $igUserId, $enc, $followers, $scopes, 'connected']);
        } catch (Throwable $e) {
            $st = $pdo->prepare('INSERT INTO social_accounts (id, store_id, platform, account_name, handle, page_id, ig_user_id, access_token, followers_count, is_connected, last_tested_at, last_error, updated_at) VALUES (?,?,?,?,?,?,?,?,?,1,CURRENT_TIMESTAMP,NULL,CURRENT_TIMESTAMP)');
            $st->execute([$accId, $storeId, $platform, $accountName, $handle, $pageId, $igUserId, $enc, $followers]);
        }
    }
}

/**
 * @return bool true if handled
 */
function souq_meta_oauth_dispatch(PDO $pdo, string $uri, string $method, ?string $storeId, array $inputData): bool
{
    if ($uri === '/meta/callback' && $method === 'GET') {
        souq_meta_ensure_social($pdo);
        $code = trim((string)($_GET['code'] ?? ''));
        $state = trim((string)($_GET['state'] ?? ''));
        $error = trim((string)($_GET['error'] ?? ''));
        $errorDesc = trim((string)($_GET['error_description'] ?? ''));
        $cached = souq_meta_pull_state($state);
        $returnUrl = is_array($cached) ? (string)($cached['return_url'] ?? '') : '';
        $resolvedStore = is_array($cached) ? (string)$cached['store_id'] : '';
        $wantPlatform = is_array($cached) ? (string)($cached['platform'] ?? 'facebook') : 'facebook';
        if (!in_array($wantPlatform, ['instagram', 'facebook'], true)) {
            $wantPlatform = 'facebook';
        }

        if ($returnUrl === '' || !souq_meta_allowed_return($returnUrl)) {
            $returnUrl = 'https://mieraf-ksa.com/admin?tab=social';
            if ($resolvedStore !== '') {
                $returnUrl .= '&store=' . rawurlencode($resolvedStore);
            }
        }
        $sep = str_contains($returnUrl, '?') ? '&' : '?';

        if (!is_array($cached) || $resolvedStore === '') {
            header('Location: ' . $returnUrl . $sep . 'meta_oauth=failed&meta_error=invalid_state');
            exit;
        }
        if ($error !== '') {
            header('Location: ' . $returnUrl . $sep . 'meta_oauth=failed&meta_error=' . rawurlencode($error) . '&meta_msg=' . rawurlencode(mb_substr($errorDesc !== '' ? $errorDesc : 'Authorization denied', 0, 180)));
            exit;
        }
        if ($code === '' || !souq_meta_configured()) {
            header('Location: ' . $returnUrl . $sep . 'meta_oauth=failed&meta_error=missing_code');
            exit;
        }

        $ver = souq_meta_graph_version();
        $tokenUrl = 'https://graph.facebook.com/' . $ver . '/oauth/access_token?' . http_build_query([
            'client_id' => souq_meta_app_id(),
            'client_secret' => souq_meta_app_secret(),
            'redirect_uri' => souq_meta_redirect_uri(),
            'code' => $code,
        ]);
        $tokenJson = souq_meta_http_get($tokenUrl);
        $userToken = is_string($tokenJson['access_token'] ?? null) ? $tokenJson['access_token'] : '';
        if ($userToken === '') {
            $msg = (string)($tokenJson['error']['message'] ?? $tokenJson['error'] ?? 'token_exchange_failed');
            header('Location: ' . $returnUrl . $sep . 'meta_oauth=failed&meta_error=token_exchange_failed&meta_msg=' . rawurlencode(mb_substr($msg, 0, 180)));
            exit;
        }

        // Long-lived user token
        $llUrl = 'https://graph.facebook.com/' . $ver . '/oauth/access_token?' . http_build_query([
            'grant_type' => 'fb_exchange_token',
            'client_id' => souq_meta_app_id(),
            'client_secret' => souq_meta_app_secret(),
            'fb_exchange_token' => $userToken,
        ]);
        $llJson = souq_meta_http_get($llUrl);
        if (is_string($llJson['access_token'] ?? null) && $llJson['access_token'] !== '') {
            $userToken = $llJson['access_token'];
        }

        $pagesJson = souq_meta_http_get('https://graph.facebook.com/' . $ver . '/me/accounts?fields=id,name,access_token,instagram_business_account{id,username,name,followers_count}&access_token=' . rawurlencode($userToken));
        $pages = is_array($pagesJson['data'] ?? null) ? $pagesJson['data'] : [];
        if ($pages === []) {
            header('Location: ' . $returnUrl . $sep . 'meta_oauth=failed&meta_error=no_pages&meta_msg=' . rawurlencode('No Facebook Pages found for this account.'));
            exit;
        }

        $page = $pages[0];
        $pageId = (string)($page['id'] ?? '');
        $pageName = (string)($page['name'] ?? 'Facebook Page');
        $pageToken = is_string($page['access_token'] ?? null) ? $page['access_token'] : $userToken;
        $ig = is_array($page['instagram_business_account'] ?? null) ? $page['instagram_business_account'] : null;
        $scopes = implode(',', souq_meta_scopes());

        if ($wantPlatform === 'instagram') {
            if (!is_array($ig) || empty($ig['id'])) {
                // try other pages for IG
                foreach ($pages as $p) {
                    if (!empty($p['instagram_business_account']['id'])) {
                        $page = $p;
                        $pageId = (string)$p['id'];
                        $pageName = (string)($p['name'] ?? $pageName);
                        $pageToken = is_string($p['access_token'] ?? null) ? $p['access_token'] : $pageToken;
                        $ig = $p['instagram_business_account'];
                        break;
                    }
                }
            }
            if (!is_array($ig) || empty($ig['id'])) {
                header('Location: ' . $returnUrl . $sep . 'meta_oauth=failed&meta_error=no_instagram&meta_msg=' . rawurlencode('No Instagram Business account linked to your Facebook Pages.'));
                exit;
            }
            $igId = (string)$ig['id'];
            $igName = (string)($ig['username'] ?? $ig['name'] ?? 'Instagram');
            $followers = isset($ig['followers_count']) ? (string)(int)$ig['followers_count'] : '0';
            souq_meta_upsert_account($pdo, $resolvedStore, 'instagram', $pageToken, $igName, '@' . ltrim($igName, '@'), $pageId, $igId, $followers, $scopes);
        } else {
            // Facebook Page
            $fan = '0';
            $fanJson = souq_meta_http_get('https://graph.facebook.com/' . $ver . '/' . rawurlencode($pageId) . '?fields=fan_count&access_token=' . rawurlencode($pageToken));
            if (isset($fanJson['fan_count'])) {
                $fan = (string)(int)$fanJson['fan_count'];
            }
            souq_meta_upsert_account($pdo, $resolvedStore, 'facebook', $pageToken, $pageName, $pageName, $pageId, null, $fan, $scopes);
        }

        header('Location: ' . $returnUrl . $sep . 'meta_oauth=connected&meta_platform=' . rawurlencode($wantPlatform));
        exit;
    }

    if ($uri === '/social/meta/oauth/status' && $method === 'GET') {
        $resolved = trim((string)($storeId ?: ($inputData['store_id'] ?? '')));
        echo json_encode([
            'store_id' => $resolved,
            'configured' => souq_meta_configured(),
            'app_id_set' => souq_meta_app_id() !== '',
            'redirect_uri' => souq_meta_redirect_uri() ?: null,
            'scopes' => souq_meta_scopes(),
        ]);
        return true;
    }

    if ($uri === '/social/meta/oauth/start' && $method === 'POST') {
        $resolved = trim((string)($storeId ?: ($inputData['store_id'] ?? '')));
        $platform = trim((string)($inputData['platform'] ?? 'facebook'));
        if (!in_array($platform, ['instagram', 'facebook'], true)) {
            $platform = 'facebook';
        }
        if ($resolved === '') {
            http_response_code(400);
            echo json_encode(['message' => 'store_id required', 'error' => 'missing_store']);
            return true;
        }
        if (!souq_meta_configured()) {
            http_response_code(503);
            echo json_encode([
                'message' => 'Meta OAuth is not configured. Set META_APP_ID, META_APP_SECRET, and META_OAUTH_REDIRECT_URI on the server.',
                'error' => 'not_configured',
            ]);
            return true;
        }
        $returnUrl = trim((string)($inputData['return_url'] ?? ''));
        if ($returnUrl === '' || !souq_meta_allowed_return($returnUrl)) {
            http_response_code(422);
            echo json_encode(['message' => 'A valid return_url on this platform host is required.', 'error' => 'invalid_return_url']);
            return true;
        }
        $state = bin2hex(random_bytes(24));
        souq_meta_put_state($state, [
            'store_id' => $resolved,
            'return_url' => $returnUrl,
            'platform' => $platform,
            'created_at' => time(),
        ]);
        $ver = souq_meta_graph_version();
        $query = http_build_query([
            'client_id' => souq_meta_app_id(),
            'redirect_uri' => souq_meta_redirect_uri(),
            'state' => $state,
            'response_type' => 'code',
            'scope' => implode(',', souq_meta_scopes()),
        ], '', '&', PHP_QUERY_RFC3986);
        echo json_encode([
            'auth_url' => 'https://www.facebook.com/' . $ver . '/dialog/oauth?' . $query,
            'redirect_uri' => souq_meta_redirect_uri(),
            'scopes' => souq_meta_scopes(),
            'store_id' => $resolved,
            'platform' => $platform,
        ]);
        return true;
    }

    // Snapchat placeholder — never fake Connected
    if ($uri === '/social/snapchat/oauth/start' && $method === 'POST') {
        http_response_code(503);
        echo json_encode([
            'message' => 'Snapchat OAuth credentials are not configured. Set SNAPCHAT_CLIENT_ID and SNAPCHAT_CLIENT_SECRET.',
            'error' => 'not_configured',
        ]);
        return true;
    }

    return false;
}
