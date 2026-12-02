<?php

namespace App\Services\Social;

use App\Models\SocialAccount;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

/**
 * Official TikTok Login Kit (web) OAuth 2.0 — per store_id isolation.
 * Client secret never leaves the API. Tokens encrypted at rest.
 *
 * @see https://developers.tiktok.com/doc/login-kit-web/
 */
final class TikTokOAuthService
{
    private const AUTH_URL = 'https://www.tiktok.com/v2/auth/authorize/';

    private const TOKEN_URL = 'https://open.tiktokapis.com/v2/oauth/token/';

    private const REVOKE_URL = 'https://open.tiktokapis.com/v2/oauth/revoke/';

    private const USER_INFO_URL = 'https://open.tiktokapis.com/v2/user/info/';

    /** Connect + profile only — posting scopes requested separately after TikTok approval. */
    public const CONNECT_SCOPES = [
        'user.info.basic',
        'user.info.profile',
        'user.info.stats',
    ];

    public function getClientKey(): string
    {
        return trim((string) (config('services.tiktok.client_key') ?: ''));
    }

    public function getClientSecret(): string
    {
        return trim((string) (config('services.tiktok.client_secret') ?: ''));
    }

    public function getRedirectUri(): string
    {
        return trim((string) (config('services.tiktok.redirect_uri') ?: ''));
    }

    public function isConfigured(): bool
    {
        return $this->getClientKey() !== ''
            && $this->getClientSecret() !== ''
            && $this->getRedirectUri() !== '';
    }

    /**
     * @return array{auth_url: string, state: string, redirect_uri: string, scopes: list<string>}
     */
    public function beginAuthorization(string $storeId, string $returnUrl): array
    {
        if (! $this->isConfigured()) {
            throw new \RuntimeException('TIKTOK_NOT_CONFIGURED');
        }

        $state = Str::random(48);
        Cache::put($this->stateCacheKey($state), [
            'store_id' => $storeId,
            'return_url' => $returnUrl,
            'created_at' => time(),
        ], now()->addMinutes(15));

        $query = http_build_query([
            'client_key' => $this->getClientKey(),
            'scope' => implode(',', self::CONNECT_SCOPES),
            'response_type' => 'code',
            'redirect_uri' => $this->getRedirectUri(),
            'state' => $state,
        ], '', '&', PHP_QUERY_RFC3986);

        return [
            'auth_url' => self::AUTH_URL.'?'.$query,
            'state' => $state,
            'redirect_uri' => $this->getRedirectUri(),
            'scopes' => self::CONNECT_SCOPES,
        ];
    }

    /**
     * Exchange code, verify profile, persist Connected only after live profile OK.
     *
     * @return array{ok: bool, store_id?: string, return_url?: string, error?: string, message?: string}
     */
    public function handleCallback(string $code, string $state, ?string $error = null, ?string $errorDescription = null): array
    {
        $cached = Cache::pull($this->stateCacheKey($state));
        if (! is_array($cached) || empty($cached['store_id'])) {
            return [
                'ok' => false,
                'error' => 'invalid_state',
                'message' => 'OAuth state expired or invalid. Start Connect TikTok again.',
            ];
        }

        $storeId = (string) $cached['store_id'];
        $returnUrl = (string) ($cached['return_url'] ?? '');

        if ($error) {
            return [
                'ok' => false,
                'store_id' => $storeId,
                'return_url' => $returnUrl,
                'error' => $error,
                'message' => $errorDescription ?: 'TikTok authorization was denied.',
            ];
        }

        if ($code === '') {
            return [
                'ok' => false,
                'store_id' => $storeId,
                'return_url' => $returnUrl,
                'error' => 'missing_code',
                'message' => 'TikTok did not return an authorization code.',
            ];
        }

        $tokenRes = $this->exchangeCode($code);
        if (! ($tokenRes['ok'] ?? false)) {
            return array_merge($tokenRes, [
                'store_id' => $storeId,
                'return_url' => $returnUrl,
            ]);
        }

        $accessToken = (string) $tokenRes['access_token'];
        $profile = $this->fetchProfile($accessToken);
        if (! ($profile['ok'] ?? false)) {
            return [
                'ok' => false,
                'store_id' => $storeId,
                'return_url' => $returnUrl,
                'error' => 'profile_failed',
                'message' => $profile['error'] ?? 'Could not verify TikTok profile after token exchange.',
            ];
        }

        $this->persistConnectedAccount(
            $storeId,
            $accessToken,
            (string) ($tokenRes['refresh_token'] ?? ''),
            (int) ($tokenRes['expires_in'] ?? 7200),
            (int) ($tokenRes['refresh_expires_in'] ?? 0),
            (string) ($tokenRes['scope'] ?? implode(',', self::CONNECT_SCOPES)),
            (string) ($tokenRes['open_id'] ?? ($profile['open_id'] ?? '')),
            $profile,
        );

        return [
            'ok' => true,
            'store_id' => $storeId,
            'return_url' => $returnUrl,
        ];
    }

    /**
     * @return array{ok: bool, access_token?: string, refresh_token?: string, expires_in?: int, refresh_expires_in?: int, open_id?: string, scope?: string, error?: string, message?: string}
     */
    public function exchangeCode(string $code): array
    {
        try {
            $response = Http::asForm()
                ->timeout(25)
                ->post(self::TOKEN_URL, [
                    'client_key' => $this->getClientKey(),
                    'client_secret' => $this->getClientSecret(),
                    'code' => $code,
                    'grant_type' => 'authorization_code',
                    'redirect_uri' => $this->getRedirectUri(),
                ]);
        } catch (\Throwable $e) {
            Log::warning('TikTok token exchange network error', ['msg' => $e->getMessage()]);

            return [
                'ok' => false,
                'error' => 'network',
                'message' => 'Could not reach TikTok token endpoint.',
            ];
        }

        $json = $response->json();
        $access = is_array($json) ? ($json['access_token'] ?? null) : null;
        if (! $response->successful() || ! is_string($access) || $access === '') {
            $msg = is_array($json)
                ? (string) ($json['error_description'] ?? $json['message'] ?? $json['error'] ?? 'Token exchange failed')
                : 'Token exchange failed';

            return [
                'ok' => false,
                'error' => 'token_exchange_failed',
                'message' => $this->sanitizeMerchantMessage($msg),
            ];
        }

        return [
            'ok' => true,
            'access_token' => $access,
            'refresh_token' => is_string($json['refresh_token'] ?? null) ? $json['refresh_token'] : '',
            'expires_in' => (int) ($json['expires_in'] ?? 7200),
            'refresh_expires_in' => (int) ($json['refresh_expires_in'] ?? 0),
            'open_id' => is_string($json['open_id'] ?? null) ? $json['open_id'] : '',
            'scope' => is_string($json['scope'] ?? null) ? $json['scope'] : implode(',', self::CONNECT_SCOPES),
        ];
    }

    /**
     * @return array{ok: bool, open_id?: string, name?: string, username?: string, avatar?: string, followers?: string, error?: string}
     */
    public function fetchProfile(string $accessToken): array
    {
        try {
            $response = Http::timeout(20)
                ->withHeaders(['Authorization' => 'Bearer '.$accessToken])
                ->get(self::USER_INFO_URL, [
                    'fields' => 'open_id,union_id,avatar_url,display_name,username,follower_count',
                ]);
        } catch (\Throwable $e) {
            return ['ok' => false, 'error' => 'Network error fetching TikTok profile.'];
        }

        $json = $response->json();
        $user = is_array($json) ? ($json['data']['user'] ?? null) : null;
        if (! $response->successful() || ! is_array($user)) {
            $msg = is_array($json)
                ? (string) ($json['error']['message'] ?? $json['message'] ?? 'Profile request failed')
                : 'Profile request failed';

            return ['ok' => false, 'error' => $this->sanitizeMerchantMessage($msg)];
        }

        $name = trim((string) ($user['display_name'] ?? ''));
        $username = trim((string) ($user['username'] ?? ''));
        if ($name === '' && $username === '') {
            return ['ok' => false, 'error' => 'TikTok profile returned empty identity.'];
        }

        $followers = isset($user['follower_count']) ? (string) (int) $user['follower_count'] : '0';

        return [
            'ok' => true,
            'open_id' => (string) ($user['open_id'] ?? ''),
            'name' => $name !== '' ? $name : $username,
            'username' => $username,
            'avatar' => (string) ($user['avatar_url'] ?? ''),
            'followers' => $followers,
        ];
    }

    /**
     * Refresh access token; rotates refresh_token per TikTok docs.
     *
     * @return array{ok: bool, error?: string, message?: string}
     */
    public function refreshAccount(SocialAccount $account): array
    {
        $refresh = $this->decryptToken((string) ($account->refresh_token ?? ''));
        if ($refresh === '') {
            $account->is_connected = false;
            $account->last_error = 'Reconnection Required — refresh token missing.';
            if (Schema::hasColumn('social_accounts', 'connection_status')) {
                $account->connection_status = 'reconnection_required';
            }
            $account->save();

            return ['ok' => false, 'error' => 'reconnection_required', 'message' => $account->last_error];
        }

        try {
            $response = Http::asForm()
                ->timeout(25)
                ->post(self::TOKEN_URL, [
                    'client_key' => $this->getClientKey(),
                    'client_secret' => $this->getClientSecret(),
                    'grant_type' => 'refresh_token',
                    'refresh_token' => $refresh,
                ]);
        } catch (\Throwable $e) {
            return ['ok' => false, 'error' => 'network', 'message' => 'Could not refresh TikTok token.'];
        }

        $json = $response->json();
        $access = is_array($json) ? ($json['access_token'] ?? null) : null;
        if (! $response->successful() || ! is_string($access) || $access === '') {
            $account->is_connected = false;
            $account->last_error = 'Reconnection Required — TikTok refresh failed.';
            if (Schema::hasColumn('social_accounts', 'connection_status')) {
                $account->connection_status = 'reconnection_required';
            }
            $account->save();

            return [
                'ok' => false,
                'error' => 'refresh_failed',
                'message' => $account->last_error,
            ];
        }

        $account->access_token = $this->encryptToken($access);
        $newRefresh = is_string($json['refresh_token'] ?? null) ? $json['refresh_token'] : $refresh;
        $account->refresh_token = $this->encryptToken($newRefresh);
        $account->token_expires_at = now()->addSeconds(max(60, (int) ($json['expires_in'] ?? 7200)));
        if (Schema::hasColumn('social_accounts', 'refresh_expires_at') && ! empty($json['refresh_expires_in'])) {
            $account->refresh_expires_at = now()->addSeconds((int) $json['refresh_expires_in']);
        }
        if (Schema::hasColumn('social_accounts', 'granted_scopes') && is_string($json['scope'] ?? null)) {
            $account->granted_scopes = $json['scope'];
        }
        $account->is_connected = true;
        $account->last_error = null;
        if (Schema::hasColumn('social_accounts', 'connection_status')) {
            $account->connection_status = 'connected';
        }
        $account->last_tested_at = now();
        $account->save();

        return ['ok' => true];
    }

    public function revokeAccount(SocialAccount $account): void
    {
        $token = $this->decryptToken((string) ($account->access_token ?? ''));
        if ($token !== '' && $this->isConfigured()) {
            try {
                Http::asForm()->timeout(15)->post(self::REVOKE_URL, [
                    'client_key' => $this->getClientKey(),
                    'client_secret' => $this->getClientSecret(),
                    'token' => $token,
                ]);
            } catch (\Throwable $e) {
                Log::debug('TikTok revoke soft-fail', ['msg' => $e->getMessage()]);
            }
        }

        $account->access_token = null;
        if (Schema::hasColumn('social_accounts', 'refresh_token')) {
            $account->refresh_token = null;
        }
        $account->is_connected = false;
        $account->last_error = null;
        if (Schema::hasColumn('social_accounts', 'connection_status')) {
            $account->connection_status = 'not_connected';
        }
        if (Schema::hasColumn('social_accounts', 'avatar_url')) {
            $account->avatar_url = null;
        }
        if (Schema::hasColumn('social_accounts', 'platform_user_id')) {
            $account->platform_user_id = null;
        }
        if (Schema::hasColumn('social_accounts', 'granted_scopes')) {
            $account->granted_scopes = null;
        }
        $account->save();
    }

    public function decryptToken(?string $stored): string
    {
        $stored = trim((string) $stored);
        if ($stored === '') {
            return '';
        }
        if (str_starts_with($stored, 'eyJpdiI6')) {
            try {
                return Crypt::decryptString($stored);
            } catch (\Throwable $e) {
                return $stored;
            }
        }

        return $stored;
    }

    public function encryptToken(string $plain): string
    {
        return Crypt::encryptString($plain);
    }

    /**
     * @param  array{ok?: bool, open_id?: string, name?: string, username?: string, avatar?: string, followers?: string}  $profile
     */
    private function persistConnectedAccount(
        string $storeId,
        string $accessToken,
        string $refreshToken,
        int $expiresIn,
        int $refreshExpiresIn,
        string $scope,
        string $openId,
        array $profile,
    ): void {
        $account = SocialAccount::query()->firstOrNew([
            'store_id' => $storeId,
            'platform' => 'tiktok',
        ]);

        if (! $account->exists) {
            $account->id = 'socacc-'.bin2hex(random_bytes(6));
        }

        $account->access_token = $this->encryptToken($accessToken);
        if (Schema::hasColumn('social_accounts', 'refresh_token')) {
            $account->refresh_token = $refreshToken !== '' ? $this->encryptToken($refreshToken) : null;
        }
        $account->token_expires_at = now()->addSeconds(max(60, $expiresIn));
        if (Schema::hasColumn('social_accounts', 'refresh_expires_at') && $refreshExpiresIn > 0) {
            $account->refresh_expires_at = now()->addSeconds($refreshExpiresIn);
        }
        if (Schema::hasColumn('social_accounts', 'platform_user_id')) {
            $account->platform_user_id = $openId !== '' ? $openId : ($profile['open_id'] ?? null);
        }
        if (Schema::hasColumn('social_accounts', 'avatar_url')) {
            $account->avatar_url = $profile['avatar'] ?? null;
        }
        if (Schema::hasColumn('social_accounts', 'granted_scopes')) {
            $account->granted_scopes = $scope;
        }
        if (Schema::hasColumn('social_accounts', 'connection_status')) {
            $account->connection_status = 'connected';
        }

        $username = trim((string) ($profile['username'] ?? ''));
        $account->account_name = (string) ($profile['name'] ?? 'TikTok');
        $account->handle = $username !== '' ? '@'.$username : ($account->handle);
        $account->followers_count = (string) ($profile['followers'] ?? '0');
        $account->is_connected = true;
        $account->last_tested_at = now();
        $account->last_error = null;
        $account->save();
    }

    private function stateCacheKey(string $state): string
    {
        return 'tiktok_oauth_state:'.$state;
    }

    private function sanitizeMerchantMessage(string $msg): string
    {
        $clean = preg_replace('/client_secret|access_token|refresh_token=[^\s&]+/i', '[redacted]', $msg) ?? $msg;

        return mb_substr(trim($clean), 0, 400);
    }
}
