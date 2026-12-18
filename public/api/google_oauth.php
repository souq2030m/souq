<?php
/**
 * Google Site Kit–style OAuth for the live Hostinger gateway.
 * Per store_id only — tokens never shared across stores. No fake metrics.
 */
declare(strict_types=1);

function souq_google_env(string $key, string $default = ''): string
{
    $env = function_exists('souq_load_root_env') ? souq_load_root_env() : [];
    $val = trim((string)($env[$key] ?? ''));
    if ($val !== '') {
        return $val;
    }
    $fromServer = trim((string)(getenv($key) ?: ''));
    return $fromServer !== '' ? $fromServer : $default;
}

function souq_google_client_id(): string
{
    $id = souq_google_env('GOOGLE_CLIENT_ID');
    if ($id === '') {
        $id = souq_google_env('VITE_GOOGLE_CLIENT_ID');
    }
    return $id;
}

function souq_google_client_secret(): string
{
    return souq_google_env('GOOGLE_CLIENT_SECRET');
}

function souq_google_http_json(string $method, string $url, ?array $form = null, ?string $bearer = null, bool $jsonBody = false): array
{
    $ch = curl_init($url);
    if ($ch === false) {
        return ['_http' => 0, 'error' => 'curl_init_failed'];
    }
    $headers = ['Accept: application/json'];
    if ($bearer) {
        $headers[] = 'Authorization: Bearer ' . $bearer;
    }
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CUSTOMREQUEST => strtoupper($method),
        CURLOPT_TIMEOUT => 45,
        CURLOPT_HTTPHEADER => $headers,
    ]);
    if ($form !== null) {
        if ($jsonBody) {
            curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($form, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
            $headers[] = 'Content-Type: application/json';
        } else {
            curl_setopt($ch, CURLOPT_POSTFIELDS, http_build_query($form));
            $headers[] = 'Content-Type: application/x-www-form-urlencoded';
        }
        curl_setopt($ch, CURLOPT_HTTPHEADER, $headers);
    }
    $raw = curl_exec($ch);
    $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $err = curl_error($ch);
    curl_close($ch);
    if ($raw === false) {
        return ['_http' => $code, 'error' => $err !== '' ? $err : 'request_failed'];
    }
    $json = json_decode($raw, true);
    if (!is_array($json)) {
        return ['_http' => $code, 'error' => 'non_json', 'raw' => substr($raw, 0, 200)];
    }
    $json['_http'] = $code;
    return $json;
}

function souq_google_load_integration(PDO $pdo, string $storeId): array
{
    $row = souq_store_row($pdo, $storeId);
    if (!$row) {
        return [];
    }
    $data = json_decode((string)($row['data'] ?? '{}'), true);
    if (!is_array($data)) {
        $data = [];
    }
    $int = $data['google_integration'] ?? null;
    return is_array($int) ? $int : [];
}

function souq_google_save_integration(PDO $pdo, string $storeId, array $integration): bool
{
    $row = souq_store_row($pdo, $storeId);
    if (!$row) {
        return false;
    }
    $data = json_decode((string)($row['data'] ?? '{}'), true);
    if (!is_array($data)) {
        $data = [];
    }
    $data['google_integration'] = $integration;
    $seo = is_array($data['seo'] ?? null) ? $data['seo'] : [];
    if (!empty($integration['is_connected'])) {
        $seo['googleConnected'] = true;
        $seo['googleAccountEmail'] = $integration['google_account_email'] ?? null;
        $seo['connectedAt'] = $integration['connected_at'] ?? date('Y-m-d');
        if (!empty($integration['ga4_measurement_id'])) {
            $seo['ga4MeasurementId'] = $integration['ga4_measurement_id'];
            $data['ga4MeasurementId'] = $integration['ga4_measurement_id'];
        }
        if (!empty($integration['gtm_container_id'])) {
            $seo['gtmContainerId'] = $integration['gtm_container_id'];
        }
        if (!empty($integration['gsc_site_url'])) {
            $seo['searchConsoleConnected'] = true;
        }
    } else {
        $seo['googleConnected'] = false;
        $seo['googleAccountEmail'] = null;
        $seo['searchConsoleConnected'] = false;
    }
    $data['seo'] = $seo;
    $pdo->prepare('UPDATE stores SET data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
        ->execute([json_encode($data, JSON_UNESCAPED_UNICODE), $storeId]);
    return true;
}

function souq_google_public_integration(array $int): ?array
{
    if ($int === [] || empty($int['is_connected'])) {
        return null;
    }
    return [
        'id' => (string)($int['id'] ?? ''),
        'store_id' => (string)($int['store_id'] ?? ''),
        'is_connected' => true,
        'google_account_email' => $int['google_account_email'] ?? null,
        'google_account_name' => $int['google_account_name'] ?? null,
        'google_account_picture' => $int['google_account_picture'] ?? null,
        'ga4_property_id' => $int['ga4_property_id'] ?? null,
        'ga4_property_name' => $int['ga4_property_name'] ?? null,
        'ga4_measurement_id' => $int['ga4_measurement_id'] ?? null,
        'gsc_site_url' => $int['gsc_site_url'] ?? null,
        'gtm_account_id' => $int['gtm_account_id'] ?? null,
        'gtm_container_id' => $int['gtm_container_id'] ?? null,
        'google_ads_customer_id' => $int['google_ads_customer_id'] ?? null,
        'google_ads_account_name' => $int['google_ads_account_name'] ?? null,
        'sync_status' => $int['sync_status'] ?? 'connected',
        'last_synced_at' => $int['last_synced_at'] ?? null,
        'last_error' => $int['last_error'] ?? null,
    ];
}

function souq_google_map_exchange_error(string $error, string $description, string $redirect): string
{
    $e = strtolower($error . ' ' . $description);
    if (str_contains($e, 'redirect_uri')) {
        return 'Google rejected the redirect URL (' . $redirect . '). Add this exact origin in Google Cloud → Credentials → Authorized redirect URIs.';
    }
    if (str_contains($e, 'invalid_client') || str_contains($e, 'unauthorized_client')) {
        return 'Google Client ID or Client Secret on the server does not match. Update GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET.';
    }
    if (str_contains($e, 'invalid_grant') || str_contains($e, 'code')) {
        return 'The Google sign-in code expired or was already used. Click Sign in with Google again.';
    }
    if (str_contains($e, 'not found') || str_contains($e, 'deleted')) {
        return 'This Google OAuth client was not found or was deleted in Google Cloud. Create a new Web client and update server credentials.';
    }
    return 'Could not finish Google sign-in. Confirm OAuth client, secret, and redirect URI, then try again.';
}

function souq_google_discover(string $token): array
{
    $analytics = [];
    $gsc = [];
    $gtm = [];
    $ads = [];

    $sum = souq_google_http_json('GET', 'https://analyticsadmin.googleapis.com/v1beta/accountSummaries?pageSize=50', null, $token);
    if (($sum['_http'] ?? 0) >= 200 && ($sum['_http'] ?? 0) < 300) {
        foreach ($sum['accountSummaries'] ?? [] as $acc) {
            foreach ($acc['propertySummaries'] ?? [] as $prop) {
                $pid = (string)($prop['property'] ?? '');
                $pid = str_replace('properties/', '', $pid);
                if ($pid === '') {
                    continue;
                }
                $analytics[] = [
                    'propertyId' => $pid,
                    'displayName' => (string)($prop['displayName'] ?? $pid),
                    'account' => (string)($acc['displayName'] ?? ''),
                ];
            }
        }
    }

    $sites = souq_google_http_json('GET', 'https://www.googleapis.com/webmasters/v3/sites', null, $token);
    if (($sites['_http'] ?? 0) >= 200 && ($sites['_http'] ?? 0) < 300) {
        foreach ($sites['siteEntry'] ?? [] as $site) {
            $url = (string)($site['siteUrl'] ?? '');
            if ($url === '') {
                continue;
            }
            $gsc[] = [
                'siteUrl' => $url,
                'permissionLevel' => (string)($site['permissionLevel'] ?? ''),
            ];
        }
    }

    $accounts = souq_google_http_json('GET', 'https://tagmanager.googleapis.com/tagmanager/v2/accounts', null, $token);
    if (($accounts['_http'] ?? 0) >= 200 && ($accounts['_http'] ?? 0) < 300) {
        foreach ($accounts['account'] ?? [] as $acc) {
            $aid = (string)($acc['accountId'] ?? '');
            if ($aid === '') {
                continue;
            }
            $containers = souq_google_http_json(
                'GET',
                'https://tagmanager.googleapis.com/tagmanager/v2/accounts/' . rawurlencode($aid) . '/containers',
                null,
                $token
            );
            foreach ($containers['container'] ?? [] as $c) {
                $gtm[] = [
                    'accountId' => $aid,
                    'accountName' => (string)($acc['name'] ?? ''),
                    'containerId' => (string)($c['publicId'] ?? $c['containerId'] ?? ''),
                    'name' => (string)($c['name'] ?? ''),
                ];
            }
        }
    }

    return [
        'analytics' => $analytics,
        'search_console' => $gsc,
        'tag_manager' => $gtm,
        'google_ads' => $ads,
    ];
}

function souq_google_pick_defaults(PDO $pdo, string $storeId, array $discovered, string $accessToken = ''): array
{
    $row = souq_store_row($pdo, $storeId);
    $domain = '';
    $rawHost = '';
    if ($row) {
        $rawHost = (string)($row['custom_domain'] ?: $row['domain'] ?: $row['demo_domain'] ?: '');
    }
    if ($rawHost !== '') {
        $domain = strtolower((string)preg_replace('#^https?://#i', '', $rawHost));
        $domain = explode('/', $domain)[0];
        if (str_starts_with($domain, 'www.')) {
            $domain = substr($domain, 4);
        }
    }
    $suggestedGsc = '';
    foreach ($discovered['search_console'] as $site) {
        $u = strtolower((string)($site['siteUrl'] ?? ''));
        if ($domain !== '' && str_contains($u, $domain)) {
            $suggestedGsc = (string)$site['siteUrl'];
            break;
        }
    }
    if ($suggestedGsc === '' && !empty($discovered['search_console'][0]['siteUrl'])) {
        $suggestedGsc = (string)$discovered['search_console'][0]['siteUrl'];
    }
    $ga4 = (string)($discovered['analytics'][0]['propertyId'] ?? '');
    $ga4Name = (string)($discovered['analytics'][0]['displayName'] ?? '');
    $gtm = (string)($discovered['tag_manager'][0]['containerId'] ?? '');
    $gtmAcc = (string)($discovered['tag_manager'][0]['accountId'] ?? '');
    $public = $domain !== '' ? ('https://' . $domain) : '';
    $measurement = $accessToken !== '' && $ga4 !== ''
        ? souq_google_resolve_measurement_id($accessToken, $ga4)
        : '';
    return [
        'ga4_property_id' => $ga4,
        'ga4_property_name' => $ga4Name,
        'ga4_measurement_id' => $measurement,
        'gsc_site_url' => $suggestedGsc,
        'gtm_account_id' => $gtmAcc,
        'gtm_container_id' => $gtm,
        'google_ads_customer_id' => '',
        'google_ads_account_name' => '',
        'store_public_url' => $public,
        'sitemap_url' => $public !== '' ? ($public . '/sitemap.xml') : '',
    ];
}

/**
 * Live GA4 Data API runReport pack (overview + channels + devices + countries).
 * Empty array on failure — never invent metrics.
 *
 * @return array<string, mixed>
 */
function souq_google_fetch_analytics_snapshot(string $token, string $propertyId): array
{
    $propertyId = trim(str_replace('properties/', '', $propertyId));
    if ($token === '' || $propertyId === '' || !preg_match('/^\d+$/', $propertyId)) {
        return [];
    }
    $url = 'https://analyticsdata.googleapis.com/v1beta/properties/' . rawurlencode($propertyId) . ':runReport';
    $overview = souq_google_http_json('POST', $url, [
        'dateRanges' => [['startDate' => '30daysAgo', 'endDate' => 'today']],
        'metrics' => [
            ['name' => 'activeUsers'],
            ['name' => 'sessions'],
            ['name' => 'newUsers'],
            ['name' => 'screenPageViews'],
            ['name' => 'conversions'],
            ['name' => 'purchaseRevenue'],
            ['name' => 'bounceRate'],
        ],
        'dimensions' => [['name' => 'date']],
    ], $token, true);
    if (($overview['_http'] ?? 0) < 200 || ($overview['_http'] ?? 0) >= 300) {
        return [];
    }
    $channels = souq_google_http_json('POST', $url, [
        'dateRanges' => [['startDate' => '30daysAgo', 'endDate' => 'today']],
        'metrics' => [
            ['name' => 'sessions'],
            ['name' => 'activeUsers'],
            ['name' => 'conversions'],
            ['name' => 'purchaseRevenue'],
        ],
        'dimensions' => [
            ['name' => 'sessionDefaultChannelGroup'],
            ['name' => 'sessionSource'],
            ['name' => 'sessionMedium'],
        ],
        'limit' => 25,
    ], $token, true);
    $devices = souq_google_http_json('POST', $url, [
        'dateRanges' => [['startDate' => '30daysAgo', 'endDate' => 'today']],
        'metrics' => [['name' => 'sessions']],
        'dimensions' => [['name' => 'deviceCategory']],
    ], $token, true);
    $countries = souq_google_http_json('POST', $url, [
        'dateRanges' => [['startDate' => '30daysAgo', 'endDate' => 'today']],
        'metrics' => [['name' => 'sessions']],
        'dimensions' => [['name' => 'country']],
        'limit' => 10,
    ], $token, true);
    $realtimeUsers = 0;
    $rt = souq_google_http_json(
        'POST',
        'https://analyticsdata.googleapis.com/v1beta/properties/' . rawurlencode($propertyId) . ':runRealtimeReport',
        ['metrics' => [['name' => 'activeUsers']]],
        $token,
        true
    );
    if (($rt['_http'] ?? 0) >= 200 && ($rt['_http'] ?? 0) < 300) {
        $realtimeUsers = (int)($rt['rows'][0]['metricValues'][0]['value'] ?? 0);
    }
    $okChannels = ($channels['_http'] ?? 0) >= 200 && ($channels['_http'] ?? 0) < 300;
    $okDevices = ($devices['_http'] ?? 0) >= 200 && ($devices['_http'] ?? 0) < 300;
    $okCountries = ($countries['_http'] ?? 0) >= 200 && ($countries['_http'] ?? 0) < 300;
    unset($overview['_http'], $channels['_http'], $devices['_http'], $countries['_http'], $rt['_http']);
    return [
        'overview' => $overview,
        'channels' => $okChannels ? $channels : null,
        'devices' => $okDevices ? $devices : null,
        'countries' => $okCountries ? $countries : null,
        'realtimeUsers' => $realtimeUsers,
        'fetchedAt' => date('c'),
    ];
}

/**
 * Resolve real GA4 web Measurement ID (G-…) from Analytics Admin data streams.
 */
/**
 * Probe Google Calendar access for THIS store token (never invent Connected).
 * @return array{ready:bool,calendar_id:?string,error:?string}
 */
function souq_google_calendar_probe(string $token): array
{
    $res = souq_google_http_json(
        'GET',
        'https://www.googleapis.com/calendar/v3/users/me/calendarList?maxResults=5&minAccessRole=writer',
        null,
        $token
    );
    $http = (int)($res['_http'] ?? 0);
    if ($http === 401 || $http === 403) {
        return ['ready' => false, 'calendar_id' => null, 'error' => 'calendar_scope_missing'];
    }
    if ($http < 200 || $http >= 300) {
        return ['ready' => false, 'calendar_id' => null, 'error' => 'calendar_probe_failed'];
    }
    $items = is_array($res['items'] ?? null) ? $res['items'] : [];
    $primary = null;
    foreach ($items as $item) {
        if (!empty($item['primary'])) {
            $primary = (string)($item['id'] ?? 'primary');
            break;
        }
    }
    if ($primary === null && !empty($items[0]['id'])) {
        $primary = (string)$items[0]['id'];
    }
    return ['ready' => true, 'calendar_id' => $primary ?: 'primary', 'error' => null];
}

function souq_google_resolve_measurement_id(string $token, string $propertyId): string
{
    $propertyId = trim(str_replace('properties/', '', $propertyId));
    if ($token === '' || $propertyId === '' || !preg_match('/^\d+$/', $propertyId)) {
        return '';
    }
    $res = souq_google_http_json(
        'GET',
        'https://analyticsadmin.googleapis.com/v1beta/properties/' . rawurlencode($propertyId) . '/dataStreams',
        null,
        $token
    );
    $streams = $res['dataStreams'] ?? [];
    if (!is_array($streams)) {
        return '';
    }
    foreach ($streams as $stream) {
        if (!is_array($stream)) {
            continue;
        }
        $mid = trim((string)($stream['webStreamData']['measurementId'] ?? ''));
        if ($mid !== '' && preg_match('/^G-[A-Z0-9]+$/i', $mid)) {
            return strtoupper($mid);
        }
    }
    return '';
}

/**
 * @return bool true if handled
 */
function souq_google_dispatch(PDO $pdo, string $uri, string $method, string $storeId, array $input): bool
{
    if (!str_starts_with($uri, '/google')) {
        return false;
    }

    if ($storeId === '') {
        http_response_code(400);
        echo json_encode(['message' => 'X-Store-Id header is required for store-scoped routes.']);
        return true;
    }

    $resolved = function_exists('resolveLiveStoreId') ? resolveLiveStoreId($pdo, $storeId) : $storeId;
    if ($resolved === null || $resolved === '') {
        $resolved = $storeId;
    }
    if (!souq_store_row($pdo, (string)$resolved)) {
        http_response_code(404);
        echo json_encode(['message' => 'Store not found.']);
        return true;
    }
    $storeId = (string)$resolved;

    // GET /google/auth-url
    if ($uri === '/google/auth-url' && $method === 'GET') {
        $clientId = souq_google_client_id();
        $secret = souq_google_client_secret();
        if ($clientId === '' || $secret === '') {
            http_response_code(400);
            echo json_encode([
                'message' => 'Google OAuth is not configured on the server. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.',
                'error' => 'missing_server_credentials',
                'client_id' => $clientId,
                'configured' => false,
            ]);
            return true;
        }
        $redirect = trim((string)($_GET['redirect_uri'] ?? souq_google_env('GOOGLE_REDIRECT_URI', '')));
        if ($redirect === '') {
            $redirect = 'https://mieraf-ksa.com';
        }
        $scopes = [
            'openid',
            'https://www.googleapis.com/auth/userinfo.email',
            'https://www.googleapis.com/auth/userinfo.profile',
            'https://www.googleapis.com/auth/analytics.readonly',
            'https://www.googleapis.com/auth/webmasters',
            'https://www.googleapis.com/auth/tagmanager.readonly',
            'https://www.googleapis.com/auth/adwords',
            'https://www.googleapis.com/auth/indexing',
            // E-commerce Google Calendar (delivery / appointment / follow-up)
            'https://www.googleapis.com/auth/calendar.events',
            'https://www.googleapis.com/auth/calendar.readonly',
        ];
        $state = base64_encode(json_encode(['store_id' => $storeId, 'ts' => time()], JSON_UNESCAPED_UNICODE));
        $authUrl = 'https://accounts.google.com/o/oauth2/v2/auth?' . http_build_query([
            'client_id' => $clientId,
            'redirect_uri' => $redirect,
            'response_type' => 'code',
            'scope' => implode(' ', $scopes),
            'access_type' => 'offline',
            'prompt' => 'consent select_account',
            'include_granted_scopes' => 'true',
            'state' => $state,
        ]);
        echo json_encode([
            'auth_url' => $authUrl,
            'client_id' => $clientId,
            'redirect_uri' => $redirect,
            'scopes' => $scopes,
            'configured' => true,
        ]);
        return true;
    }

    // GET /google/status
    if ($uri === '/google/status' && $method === 'GET') {
        $int = souq_google_load_integration($pdo, $storeId);
        $pub = souq_google_public_integration($int);
        $connected = $pub !== null;
        $calendar = ['ready' => false, 'calendar_id' => null, 'error' => $connected ? 'not_probed' : 'not_connected'];
        $token = trim((string)($int['access_token'] ?? ''));
        if ($connected && $token !== '') {
            $calendar = souq_google_calendar_probe($token);
        }
        echo json_encode([
            'is_connected' => $connected,
            'integration' => $pub,
            'store_id' => $storeId,
            'calendar' => $calendar,
        ]);
        return true;
    }

    // POST /google/disconnect
    if ($uri === '/google/disconnect' && $method === 'POST') {
        souq_google_save_integration($pdo, $storeId, [
            'id' => 'g_int_' . substr(md5($storeId), 0, 8),
            'store_id' => $storeId,
            'is_connected' => false,
            'sync_status' => 'not_connected',
        ]);
        echo json_encode(['message' => 'Google disconnected for this store.', 'store_id' => $storeId]);
        return true;
    }

    // POST /google/callback
    if ($uri === '/google/callback' && $method === 'POST') {
        $clientId = souq_google_client_id();
        $secret = souq_google_client_secret();
        if ($clientId === '' || $secret === '') {
            http_response_code(400);
            echo json_encode([
                'message' => 'Google OAuth is not configured on the server. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.',
                'error' => 'missing_server_credentials',
            ]);
            return true;
        }

        $code = trim((string)($input['code'] ?? ''));
        $directToken = trim((string)($input['access_token'] ?? ''));
        $redirect = trim((string)($input['redirect_uri'] ?? souq_google_env('GOOGLE_REDIRECT_URI', '')));
        if ($redirect === '') {
            $redirect = 'https://mieraf-ksa.com';
        }

        $accessToken = null;
        $refreshToken = null;
        $expiresIn = 3600;

        if ($code !== '') {
            $tokenRes = souq_google_http_json('POST', 'https://oauth2.googleapis.com/token', [
                'code' => $code,
                'client_id' => $clientId,
                'client_secret' => $secret,
                'redirect_uri' => $redirect,
                'grant_type' => 'authorization_code',
            ]);
            $http = (int)($tokenRes['_http'] ?? 0);
            if ($http < 200 || $http >= 300 || empty($tokenRes['access_token'])) {
                http_response_code(400);
                echo json_encode([
                    'message' => souq_google_map_exchange_error(
                        (string)($tokenRes['error'] ?? ''),
                        (string)($tokenRes['error_description'] ?? ''),
                        $redirect
                    ),
                    'error' => (string)($tokenRes['error'] ?? 'token_exchange_failed'),
                ]);
                return true;
            }
            $accessToken = (string)$tokenRes['access_token'];
            $refreshToken = isset($tokenRes['refresh_token']) ? (string)$tokenRes['refresh_token'] : null;
            $expiresIn = (int)($tokenRes['expires_in'] ?? 3600);
        } elseif ($directToken !== '') {
            $accessToken = $directToken;
            $expiresIn = (int)($input['expires_in'] ?? 3600);
            $refreshToken = isset($input['refresh_token']) ? (string)$input['refresh_token'] : null;
        }

        if (!$accessToken) {
            http_response_code(400);
            echo json_encode([
                'message' => 'Could not obtain Google access token. Please verify authorization code.',
                'error' => 'missing_access_token',
            ]);
            return true;
        }

        $profile = souq_google_http_json('GET', 'https://www.googleapis.com/oauth2/v2/userinfo', null, $accessToken);
        $email = strtolower(trim((string)($profile['email'] ?? $input['email'] ?? '')));
        $name = (string)($profile['name'] ?? $input['name'] ?? ($email !== '' ? explode('@', $email)[0] : 'Google Merchant'));
        $picture = $profile['picture'] ?? null;
        if ($email === '') {
            http_response_code(400);
            echo json_encode([
                'message' => 'Google did not return an account email for this store.',
                'error' => 'missing_email',
            ]);
            return true;
        }

        // Lock connect to this store's owner login email — never borrow another store's Google account
        $storeRow = souq_store_row($pdo, $storeId);
        $storeData = $storeRow ? (json_decode((string)($storeRow['data'] ?? '{}'), true) ?: []) : [];
        $ownerEmail = strtolower(trim((string)(
            $storeData['ownerEmail']
            ?? $storeData['owner_email']
            ?? $storeData['loginEmail']
            ?? ''
        )));
        if ($ownerEmail !== '' && $ownerEmail !== $email) {
            http_response_code(403);
            echo json_encode([
                'message' => 'This store must connect with its own owner Google email (' . $ownerEmail . '). Another account was signed in.',
                'error' => 'owner_email_mismatch',
            ]);
            return true;
        }

        $discovered = souq_google_discover($accessToken);
        $picks = souq_google_pick_defaults($pdo, $storeId, $discovered, $accessToken);
        $existing = souq_google_load_integration($pdo, $storeId);

        $integration = [
            'id' => (string)($existing['id'] ?? ('g_int_' . substr(md5($storeId . $email), 0, 10))),
            'store_id' => $storeId,
            'is_connected' => true,
            'google_account_email' => $email,
            'google_account_name' => $name,
            'google_account_picture' => $picture,
            'access_token' => $accessToken,
            'refresh_token' => $refreshToken ?: ($existing['refresh_token'] ?? null),
            'token_expires_at' => date('c', time() + max(60, $expiresIn - 60)),
            'ga4_property_id' => $picks['ga4_property_id'] ?: ($existing['ga4_property_id'] ?? null),
            'ga4_property_name' => $picks['ga4_property_name'] ?: ($existing['ga4_property_name'] ?? null),
            'ga4_measurement_id' => $picks['ga4_measurement_id'] ?: ($existing['ga4_measurement_id'] ?? null),
            'gsc_site_url' => $picks['gsc_site_url'] ?: ($existing['gsc_site_url'] ?? null),
            'gtm_account_id' => $picks['gtm_account_id'] ?: ($existing['gtm_account_id'] ?? null),
            'gtm_container_id' => $picks['gtm_container_id'] ?: ($existing['gtm_container_id'] ?? null),
            'google_ads_customer_id' => $existing['google_ads_customer_id'] ?? null,
            'google_ads_account_name' => $existing['google_ads_account_name'] ?? null,
            'sync_status' => 'connected',
            'connected_at' => date('Y-m-d'),
            'last_synced_at' => date('c'),
            'last_error' => null,
        ];
        if ($accessToken !== '' && !empty($integration['ga4_property_id'])) {
            $snap = souq_google_fetch_analytics_snapshot($accessToken, (string)$integration['ga4_property_id']);
            if ($snap !== []) {
                $integration['analytics_snapshot'] = $snap;
                $integration['sync_status'] = 'synced';
            }
        }
        souq_google_save_integration($pdo, $storeId, $integration);

        echo json_encode([
            'message' => 'Google Site Kit connected — tools auto-linked and sync started',
            'integration' => souq_google_public_integration($integration),
            'site_kit' => [
                'mode' => 'auto',
                'store_public_url' => $picks['store_public_url'],
                'sitemap_url' => $picks['sitemap_url'],
                'sitemap_submitted' => false,
                'indexing_homepage_pinged' => false,
                'linked' => [
                    'ga4' => !empty($integration['ga4_property_id']),
                    'search_console' => !empty($integration['gsc_site_url']),
                    'gtm' => !empty($integration['gtm_container_id']),
                    'ads' => !empty($integration['google_ads_customer_id']),
                ],
            ],
            'discovered_properties' => $discovered,
            'auto_selection' => [
                'suggested_ga4' => $picks['ga4_property_id'],
                'suggested_gsc' => $picks['gsc_site_url'],
                'suggested_gtm' => $picks['gtm_container_id'],
                'suggested_ads' => '',
                'sitemap_url' => $picks['sitemap_url'],
            ],
            'sync' => ['ok' => true],
        ]);
        return true;
    }

    // GET /google/properties
    if ($uri === '/google/properties' && $method === 'GET') {
        $int = souq_google_load_integration($pdo, $storeId);
        if (empty($int['is_connected']) || empty($int['access_token'])) {
            echo json_encode([
                'is_connected' => false,
                'properties' => [
                    'analytics' => [],
                    'search_console' => [],
                    'tag_manager' => [],
                    'google_ads' => [],
                ],
            ]);
            return true;
        }
        $discovered = souq_google_discover((string)$int['access_token']);
        echo json_encode([
            'is_connected' => true,
            'current_selection' => [
                'ga4_property_id' => $int['ga4_property_id'] ?? null,
                'ga4_measurement_id' => $int['ga4_measurement_id'] ?? null,
                'gsc_site_url' => $int['gsc_site_url'] ?? null,
                'gtm_account_id' => $int['gtm_account_id'] ?? null,
                'gtm_container_id' => $int['gtm_container_id'] ?? null,
                'google_ads_customer_id' => $int['google_ads_customer_id'] ?? null,
            ],
            'properties' => $discovered,
        ]);
        return true;
    }

    // POST /google/properties
    if ($uri === '/google/properties' && $method === 'POST') {
        $int = souq_google_load_integration($pdo, $storeId);
        if (empty($int['is_connected'])) {
            http_response_code(400);
            echo json_encode([
                'message' => 'Connect Google for this store first, then save properties.',
                'error' => 'google_not_connected',
            ]);
            return true;
        }
        foreach ([
            'ga4_property_id', 'ga4_property_name', 'ga4_measurement_id',
            'gsc_site_url', 'gtm_account_id', 'gtm_container_id',
            'google_ads_customer_id', 'google_ads_account_name',
        ] as $key) {
            if (array_key_exists($key, $input) && $input[$key] !== null) {
                $int[$key] = is_string($input[$key]) ? trim($input[$key]) : $input[$key];
            }
        }
        $measurement = trim((string)($int['ga4_measurement_id'] ?? ''));
        $propertyId = trim((string)($int['ga4_property_id'] ?? ''));
        $token = trim((string)($int['access_token'] ?? ''));
        if ($measurement === '' && $propertyId !== '' && $token !== '') {
            $resolved = souq_google_resolve_measurement_id($token, $propertyId);
            if ($resolved !== '') {
                $int['ga4_measurement_id'] = $resolved;
            }
        }
        $int['last_synced_at'] = date('c');
        $int['sync_status'] = 'synced';
        souq_google_save_integration($pdo, $storeId, $int);
        echo json_encode([
            'message' => 'Google properties successfully saved',
            'integration' => souq_google_public_integration($int),
            'sync' => ['ok' => true],
        ]);
        return true;
    }

    // GET /google/calendar/events — e-commerce calendar list (store-scoped)
    if ($uri === '/google/calendar/events' && $method === 'GET') {
        $int = souq_google_load_integration($pdo, $storeId);
        $token = trim((string)($int['access_token'] ?? ''));
        if (empty($int['is_connected']) || $token === '') {
            http_response_code(422);
            echo json_encode([
                'success' => false,
                'connected' => false,
                'calendar_ready' => false,
                'message' => 'Google is Not Connected for this store.',
                'data' => ['store_id' => $storeId, 'events' => []],
            ]);
            return true;
        }
        $probe = souq_google_calendar_probe($token);
        if (empty($probe['ready'])) {
            http_response_code(422);
            echo json_encode([
                'success' => false,
                'connected' => true,
                'calendar_ready' => false,
                'needs_reconnect' => (($probe['error'] ?? '') === 'calendar_scope_missing'),
                'message' => 'Google Calendar permission missing. Reconnect Google and allow Calendar.',
                'data' => ['store_id' => $storeId, 'events' => [], 'error' => $probe['error'] ?? null],
            ]);
            return true;
        }
        $calId = (string)($probe['calendar_id'] ?: 'primary');
        $max = max(1, min(50, (int)($_GET['max'] ?? 25)));
        $timeMin = rawurlencode(gmdate('c', time() - 3600));
        $listUrl = 'https://www.googleapis.com/calendar/v3/calendars/' . rawurlencode($calId)
            . '/events?maxResults=' . $max . '&singleEvents=true&orderBy=startTime&timeMin=' . $timeMin;
        $list = souq_google_http_json('GET', $listUrl, null, $token);
        $http = (int)($list['_http'] ?? 0);
        if ($http < 200 || $http >= 300) {
            http_response_code(422);
            echo json_encode([
                'success' => false,
                'connected' => true,
                'calendar_ready' => false,
                'message' => 'Could not load calendar events.',
                'data' => ['store_id' => $storeId, 'events' => [], 'error' => 'calendar_list_failed'],
            ]);
            return true;
        }
        $events = [];
        foreach ((array)($list['items'] ?? []) as $item) {
            if (!is_array($item)) {
                continue;
            }
            $atts = [];
            foreach ((array)($item['attendees'] ?? []) as $a) {
                if (is_array($a) && !empty($a['email'])) {
                    $atts[] = (string)$a['email'];
                }
            }
            $events[] = [
                'id' => $item['id'] ?? null,
                'summary' => $item['summary'] ?? '',
                'description' => $item['description'] ?? '',
                'location' => $item['location'] ?? '',
                'html_link' => $item['htmlLink'] ?? null,
                'status' => $item['status'] ?? null,
                'start' => $item['start']['dateTime'] ?? ($item['start']['date'] ?? null),
                'end' => $item['end']['dateTime'] ?? ($item['end']['date'] ?? null),
                'attendees' => $atts,
            ];
        }
        echo json_encode([
            'success' => true,
            'connected' => true,
            'calendar_ready' => true,
            'data' => [
                'store_id' => $storeId,
                'calendar_id' => $calId,
                'events' => $events,
            ],
        ]);
        return true;
    }

    // POST /google/calendar/events — create e-commerce calendar event
    if ($uri === '/google/calendar/events' && $method === 'POST') {
        $int = souq_google_load_integration($pdo, $storeId);
        $token = trim((string)($int['access_token'] ?? ''));
        if (empty($int['is_connected']) || $token === '') {
            http_response_code(422);
            echo json_encode([
                'success' => false,
                'connected' => false,
                'calendar_ready' => false,
                'message' => 'Google is Not Connected for this store.',
            ]);
            return true;
        }
        $summary = trim((string)($input['summary'] ?? ''));
        $start = trim((string)($input['start'] ?? ''));
        $end = trim((string)($input['end'] ?? ''));
        if ($summary === '' || $start === '' || $end === '') {
            http_response_code(422);
            echo json_encode(['success' => false, 'message' => 'summary, start, and end are required.']);
            return true;
        }
        $probe = souq_google_calendar_probe($token);
        if (empty($probe['ready'])) {
            http_response_code(422);
            echo json_encode([
                'success' => false,
                'connected' => true,
                'calendar_ready' => false,
                'needs_reconnect' => true,
                'message' => 'Google Calendar permission missing. Reconnect Google and allow Calendar.',
                'error' => $probe['error'] ?? 'calendar_scope_missing',
            ]);
            return true;
        }
        $calId = (string)($probe['calendar_id'] ?: 'primary');
        $tz = trim((string)($input['timezone'] ?? 'Asia/Riyadh')) ?: 'Asia/Riyadh';
        $desc = trim((string)($input['description'] ?? ''));
        $orderNumber = trim((string)($input['order_number'] ?? ''));
        $eventType = trim((string)($input['event_type'] ?? 'ecommerce'));
        if ($orderNumber !== '') {
            $desc = trim($desc . "\n\nOrder: #" . $orderNumber);
        }
        $desc = trim($desc . "\nSource: Souq Platform · " . $eventType);
        $body = [
            'summary' => $summary,
            'description' => $desc,
            'location' => trim((string)($input['location'] ?? '')),
            'start' => ['dateTime' => $start, 'timeZone' => $tz],
            'end' => ['dateTime' => $end, 'timeZone' => $tz],
        ];
        $attendee = strtolower(trim((string)($input['attendee_email'] ?? '')));
        if ($attendee !== '' && filter_var($attendee, FILTER_VALIDATE_EMAIL)) {
            $body['attendees'] = [['email' => $attendee]];
        }
        $created = souq_google_http_json(
            'POST',
            'https://www.googleapis.com/calendar/v3/calendars/' . rawurlencode($calId) . '/events',
            $body,
            $token,
            true
        );
        $http = (int)($created['_http'] ?? 0);
        if ($http < 200 || $http >= 300) {
            http_response_code(422);
            echo json_encode([
                'success' => false,
                'connected' => true,
                'calendar_ready' => false,
                'message' => 'Could not create calendar event.',
                'error' => 'calendar_create_failed',
            ]);
            return true;
        }
        echo json_encode([
            'success' => true,
            'connected' => true,
            'calendar_ready' => true,
            'message' => 'Calendar event created.',
            'data' => [
                'store_id' => $storeId,
                'event' => [
                    'id' => $created['id'] ?? null,
                    'summary' => $created['summary'] ?? $summary,
                    'html_link' => $created['htmlLink'] ?? null,
                    'start' => $created['start']['dateTime'] ?? ($created['start']['date'] ?? $start),
                    'end' => $created['end']['dateTime'] ?? ($created['end']['date'] ?? $end),
                    'calendar_id' => $calId,
                ],
            ],
        ]);
        return true;
    }

    // POST /google/indexing — real Indexing API (store-scoped token)
    if ($uri === '/google/indexing' && $method === 'POST') {
        $pageUrl = trim((string)($input['url'] ?? ''));
        $type = strtoupper(trim((string)($input['type'] ?? 'URL_UPDATED')));
        if (!in_array($type, ['URL_UPDATED', 'URL_DELETED'], true)) {
            $type = 'URL_UPDATED';
        }
        if ($pageUrl === '' || !preg_match('#^https?://#i', $pageUrl)) {
            http_response_code(422);
            echo json_encode([
                'ok' => false,
                'message' => 'A real http(s) URL is required for indexing.',
                'error' => 'invalid_url',
            ]);
            return true;
        }
        $int = souq_google_load_integration($pdo, $storeId);
        if (empty($int['is_connected']) || empty($int['access_token'])) {
            http_response_code(400);
            echo json_encode([
                'ok' => false,
                'message' => 'Connect Google for this store first, then request indexing.',
                'error' => 'google_not_connected',
            ]);
            return true;
        }
        $res = souq_google_http_json(
            'POST',
            'https://indexing.googleapis.com/v3/urlNotifications:publish',
            ['url' => $pageUrl, 'type' => $type],
            (string)$int['access_token'],
            true
        );
        $http = (int)($res['_http'] ?? 0);
        $ok = $http >= 200 && $http < 300;
        if (!$ok) {
            http_response_code(502);
            echo json_encode([
                'ok' => false,
                'url' => $pageUrl,
                'type' => $type,
                'message' => 'Google Indexing API rejected or failed this URL. Verify ownership and Indexing API access.',
                'error' => 'indexing_failed',
            ]);
            return true;
        }
        echo json_encode([
            'ok' => true,
            'url' => $pageUrl,
            'type' => $type,
            'message' => 'Indexing request accepted by Google.',
        ]);
        return true;
    }

    // POST /google/sync — pull live GA4 (+ keep GSC snapshot if site linked)
    if ($uri === '/google/sync' && $method === 'POST') {
        $int = souq_google_load_integration($pdo, $storeId);
        if (empty($int['is_connected'])) {
            http_response_code(400);
            echo json_encode(['error' => 'Store does not have a connected Google Account.']);
            return true;
        }
        $token = trim((string)($int['access_token'] ?? ''));
        $prop = trim((string)($int['ga4_property_id'] ?? ''));
        if ($token !== '' && $prop !== '') {
            $snap = souq_google_fetch_analytics_snapshot($token, $prop);
            if ($snap !== []) {
                $int['analytics_snapshot'] = $snap;
            }
        }
        $int['last_synced_at'] = date('c');
        $int['sync_status'] = 'synced';
        $int['last_error'] = null;
        souq_google_save_integration($pdo, $storeId, $int);
        echo json_encode([
            'message' => 'Real Google data synced successfully',
            'integration' => souq_google_public_integration($int),
            'has_analytics_snapshot' => !empty($int['analytics_snapshot']),
        ]);
        return true;
    }

    // GET /google/analytics — GA4 snapshot for Analytics page (never invent)
    if ($uri === '/google/analytics' && $method === 'GET') {
        $int = souq_google_load_integration($pdo, $storeId);
        if (empty($int['is_connected'])) {
            echo json_encode([
                'is_connected' => false,
                'message' => 'Google Analytics is not connected for this store.',
                'snapshot' => null,
                'realtime_users' => 0,
            ]);
            return true;
        }
        $token = trim((string)($int['access_token'] ?? ''));
        $prop = trim((string)($int['ga4_property_id'] ?? ''));
        $snap = is_array($int['analytics_snapshot'] ?? null) ? $int['analytics_snapshot'] : [];
        $refresh = isset($_GET['refresh']) && (string)$_GET['refresh'] === '1';
        if ($token !== '' && $prop !== '' && ($refresh || $snap === [])) {
            $fresh = souq_google_fetch_analytics_snapshot($token, $prop);
            if ($fresh !== []) {
                $snap = $fresh;
                $int['analytics_snapshot'] = $fresh;
                $int['last_synced_at'] = date('c');
                $int['sync_status'] = 'synced';
                souq_google_save_integration($pdo, $storeId, $int);
            }
        }
        echo json_encode([
            'is_connected' => true,
            'ga4_property_id' => $int['ga4_property_id'] ?? null,
            'ga4_measurement_id' => $int['ga4_measurement_id'] ?? null,
            'last_synced_at' => $int['last_synced_at'] ?? null,
            'snapshot' => $snap !== [] ? $snap : null,
            'realtime_users' => (int)($snap['realtimeUsers'] ?? 0),
        ]);
        return true;
    }

    // GET /google/search-console — real only when site URL linked
    if ($uri === '/google/search-console' && $method === 'GET') {
        $int = souq_google_load_integration($pdo, $storeId);
        $site = trim((string)($int['gsc_site_url'] ?? ''));
        if (empty($int['is_connected']) || $site === '') {
            echo json_encode([
                'is_connected' => false,
                'site_url' => null,
                'snapshot' => null,
                'message' => 'Search Console site is not linked for this store yet.',
            ]);
            return true;
        }
        echo json_encode([
            'is_connected' => true,
            'site_url' => $site,
            'last_synced_at' => $int['last_synced_at'] ?? null,
            'snapshot' => $int['search_console_snapshot'] ?? null,
        ]);
        return true;
    }

    // GET /google/pagespeed — real PSI only when key + URL present
    if ($uri === '/google/pagespeed' && $method === 'GET') {
        $url = trim((string)($_GET['url'] ?? ''));
        $strategy = strtolower(trim((string)($_GET['strategy'] ?? 'mobile')));
        if (!in_array($strategy, ['mobile', 'desktop'], true)) {
            $strategy = 'mobile';
        }
        if ($url === '') {
            $row = souq_store_row($pdo, $storeId);
            $host = '';
            if ($row) {
                $host = trim((string)($row['custom_domain'] ?: $row['domain'] ?: $row['demo_domain'] ?: ''));
            }
            $host = preg_replace('#^https?://#i', '', $host) ?: '';
            $host = explode('/', $host)[0];
            if ($host !== '') {
                $url = 'https://' . $host;
            }
        }
        if ($url !== '' && !preg_match('#^https?://#i', $url)) {
            $url = 'https://' . ltrim($url, '/');
        }
        if ($url === '' || !preg_match('#^https?://#i', $url)) {
            http_response_code(422);
            echo json_encode(['message' => 'A real https URL is required for PageSpeed.']);
            return true;
        }
        $key = souq_google_env('GOOGLE_PAGESPEED_API_KEY');
        if ($key === '') {
            http_response_code(400);
            echo json_encode(['message' => 'PageSpeed API key is not configured on the server.']);
            return true;
        }
        $endpoint = 'https://www.googleapis.com/pagespeedonline/v5/runPagespeed?' . http_build_query([
            'url' => $url,
            'strategy' => $strategy,
            'key' => $key,
            'category' => 'performance',
        ]);
        // category repeated — PSI accepts multiple; keep one for lean response
        $res = souq_google_http_json('GET', $endpoint);
        if (($res['_http'] ?? 0) < 200 || ($res['_http'] ?? 0) >= 300) {
            http_response_code(502);
            echo json_encode(['message' => 'PageSpeed request failed.', 'error' => $res['error']['message'] ?? $res['error'] ?? 'psi_failed']);
            return true;
        }
        $lh = $res['lighthouseResult'] ?? [];
        $cats = $lh['categories'] ?? [];
        $audits = $lh['audits'] ?? [];
        echo json_encode([
            'url' => $url,
            'strategy' => $strategy,
            'performance_score' => isset($cats['performance']['score']) ? (int)round(((float)$cats['performance']['score']) * 100) : null,
            'fcp' => $audits['first-contentful-paint']['displayValue'] ?? null,
            'lcp' => $audits['largest-contentful-paint']['displayValue'] ?? null,
            'cls' => $audits['cumulative-layout-shift']['displayValue'] ?? null,
            'raw' => [
                'fetchTime' => $lh['fetchTime'] ?? null,
                'finalUrl' => $lh['finalUrl'] ?? $url,
            ],
        ]);
        return true;
    }

    return false;
}
