<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\Social\TikTokOAuthService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

/**
 * TikTok Login Kit OAuth — start (auth) + public callback redirect.
 */
class TikTokOAuthController extends Controller
{
    use ResolvesStoreId;

    public function __construct(private readonly TikTokOAuthService $tiktok) {}

    public function configStatus(Request $request): JsonResponse
    {
        $storeId = $this->requireStoreId($request);
        if ($storeId instanceof JsonResponse) {
            return $storeId;
        }

        return response()->json([
            'store_id' => $storeId,
            'configured' => $this->tiktok->isConfigured(),
            'client_key_set' => $this->tiktok->getClientKey() !== '',
            'redirect_uri' => $this->tiktok->getRedirectUri() ?: null,
            'scopes' => TikTokOAuthService::CONNECT_SCOPES,
            // Never expose client_secret
        ]);
    }

    public function start(Request $request): JsonResponse
    {
        $storeId = $this->requireStoreId($request);
        if ($storeId instanceof JsonResponse) {
            return $storeId;
        }

        if (! $this->tiktok->isConfigured()) {
            return response()->json([
                'message' => 'TikTok OAuth is not configured on the server. Set TIKTOK_CLIENT_KEY, TIKTOK_CLIENT_SECRET, and TIKTOK_REDIRECT_URI.',
                'error' => 'not_configured',
            ], 503);
        }

        $returnUrl = trim((string) $request->input('return_url', ''));
        if ($returnUrl === '' || ! $this->isAllowedReturnUrl($returnUrl)) {
            return response()->json([
                'message' => 'A valid return_url on this platform host is required.',
                'error' => 'invalid_return_url',
            ], 422);
        }

        try {
            $payload = $this->tiktok->beginAuthorization($storeId, $returnUrl);
        } catch (\RuntimeException $e) {
            return response()->json([
                'message' => 'TikTok OAuth is not configured.',
                'error' => $e->getMessage(),
            ], 503);
        }

        return response()->json([
            'auth_url' => $payload['auth_url'],
            'redirect_uri' => $payload['redirect_uri'],
            'scopes' => $payload['scopes'],
            'store_id' => $storeId,
        ]);
    }

    /**
     * Public TikTok redirect target — exchanges code, then sends merchant back to admin SPA.
     */
    public function callback(Request $request): RedirectResponse
    {
        $code = trim((string) $request->query('code', ''));
        $state = trim((string) $request->query('state', ''));
        $error = $request->query('error');
        $errorDescription = $request->query('error_description');

        $result = $this->tiktok->handleCallback(
            $code,
            $state,
            is_string($error) ? $error : null,
            is_string($errorDescription) ? $errorDescription : null,
        );

        $returnUrl = (string) ($result['return_url'] ?? '');
        if ($returnUrl === '' || ! $this->isAllowedReturnUrl($returnUrl)) {
            $returnUrl = 'https://mieraf-ksa.com/admin?tab=social';
            if (! empty($result['store_id'])) {
                $returnUrl .= '&store='.rawurlencode((string) $result['store_id']);
            }
        }

        $sep = str_contains($returnUrl, '?') ? '&' : '?';
        if ($result['ok'] ?? false) {
            return redirect()->away($returnUrl.$sep.'tiktok_oauth=connected');
        }

        $err = rawurlencode((string) ($result['error'] ?? 'failed'));
        $msg = rawurlencode(mb_substr((string) ($result['message'] ?? 'TikTok connect failed'), 0, 180));

        return redirect()->away($returnUrl.$sep.'tiktok_oauth=failed&tiktok_error='.$err.'&tiktok_msg='.$msg);
    }

    private function isAllowedReturnUrl(string $url): bool
    {
        $parts = parse_url($url);
        if (! is_array($parts) || empty($parts['scheme']) || empty($parts['host'])) {
            return false;
        }
        if (strtolower((string) $parts['scheme']) !== 'https' && ! app()->environment('local')) {
            // local Vite may use http://localhost
            if (! in_array(strtolower((string) $parts['host']), ['localhost', '127.0.0.1'], true)) {
                return false;
            }
        }

        $host = strtolower((string) $parts['host']);
        $allowed = [
            'souq-point.com',
            'www.souq-point.com',
            'mieraf-ksa.com',
            'www.mieraf-ksa.com',
            'giftshop-sa.com',
            'www.giftshop-sa.com',
            'localhost',
            '127.0.0.1',
        ];

        if (in_array($host, $allowed, true)) {
            return true;
        }

        // Tenant subdomains on central: *.mieraf-ksa.com
        return str_ends_with($host, '.mieraf-ksa.com');
    }
}
