<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Laravel dual-path bridge for Souq Point Email Center.
 * Reuses public/api/email_center_ops.php against the active Laravel PDO connection
 * so local Laravel and Hostinger PHP enforce identical store_id isolation,
 * real Email Service Provider dispatch, webhook handling, suppression & consent rules.
 */
class EmailCenterController extends Controller
{
    use ResolvesStoreId;

    public function handle(Request $request, ?string $any = null): JsonResponse
    {
        $storeId = $this->requireStoreId($request);
        if ($storeId instanceof JsonResponse) {
            return $storeId;
        }

        $user = $request->user();
        if (! $user) {
            return response()->json([
                'ok' => false,
                'message' => 'Authentication required.',
                'message_ar' => 'يلزم تسجيل الدخول.',
            ], 401);
        }

        $role = strtolower(trim((string) ($user->role ?? '')));
        $isSuperAdmin = in_array($role, ['super_admin', 'superadmin', 'master_admin'], true);

        if (! $isSuperAdmin) {
            $membership = DB::table('store_users')
                ->where('store_id', $storeId)
                ->where('user_id', $user->id)
                ->first();

            if (! $membership) {
                $ownsStore = DB::table('stores')
                    ->where('id', $storeId)
                    ->where(function ($q) use ($user) {
                        $q->where('owner_id', $user->id)
                            ->orWhere('email', $user->email);
                    })
                    ->exists();

                if (! $ownsStore) {
                    return response()->json([
                        'ok' => false,
                        'message' => 'Forbidden: You do not have access to this store.',
                        'message_ar' => 'غير مصرح بالوصول إلى هذا المتجر.',
                    ], 403);
                }
                $role = 'admin';
            } else {
                $status = strtolower((string) ($membership->status ?? 'active'));
                if ($status !== 'active' && $status !== '') {
                    return response()->json([
                        'ok' => false,
                        'message' => 'Your store account is not active.',
                        'message_ar' => 'حسابك في هذا المتجر غير نشط.',
                    ], 403);
                }
                $role = strtolower(trim((string) ($membership->role ?? 'viewer')));
            }
        }

        return $this->dispatchOps($request, '/email-center' . ($any ? '/' . ltrim($any, '/') : ''), $storeId, [
            'user_id' => (string) $user->id,
            'name' => (string) ($user->name ?? ''),
            'email' => (string) ($user->email ?? ''),
            'role' => $role ?: 'viewer',
            'store_id' => $storeId,
        ]);
    }

    /**
     * Public provider event webhook receiver (Resend, SendGrid, Postmark, Mailgun, Brevo).
     */
    public function webhook(Request $request, string $provider): JsonResponse
    {
        $storeId = trim((string) ($request->query('store_id') ?? $request->input('store_id') ?? ''));

        return $this->dispatchOps($request, '/email-center/webhooks/' . strtolower(trim($provider)), $storeId, null);
    }

    /**
     * Public HMAC-verified one-click unsubscribe endpoint.
     */
    public function unsubscribe(Request $request): JsonResponse
    {
        $storeId = trim((string) ($request->query('store_id') ?? $request->input('store_id') ?? ''));

        return $this->dispatchOps($request, '/email-center/unsubscribe', $storeId, null);
    }

    private function dispatchOps(Request $request, string $uri, string $storeId, ?array $session): JsonResponse
    {
        $opsPath = base_path('../../public/api/email_center_ops.php');
        if (! is_file($opsPath)) {
            return response()->json([
                'ok' => false,
                'message' => 'Email Center handler unavailable.',
            ], 500);
        }

        if (! function_exists('souq_email_center_dispatch')) {
            require_once $opsPath;
        }

        if ($session !== null) {
            $GLOBALS['souq_store_session'] = $session;
        }

        $method = strtoupper($request->getMethod());
        $rawJson = $request->getContent();
        $decodedBody = is_string($rawJson) && $rawJson !== '' ? json_decode($rawJson, true) : null;
        $input = is_array($decodedBody) ? $decodedBody : $request->all();
        $pdo = DB::connection()->getPdo();

        $prevGet = $_GET;
        $_GET = array_merge($_GET, $request->query());

        http_response_code(200);
        ob_start();
        try {
            souq_email_center_dispatch($pdo, $uri, $method, $storeId, is_array($input) ? $input : []);
            $rawOutput = (string) ob_get_clean();
            $statusCode = http_response_code() ?: 200;
        } finally {
            $_GET = $prevGet;
            if ($session !== null) {
                unset($GLOBALS['souq_store_session']);
            }
        }

        $decoded = json_decode($rawOutput, true);
        if (! is_array($decoded)) {
            return response()->json(['ok' => false, 'message' => 'Invalid response payload.'], 500);
        }

        return response()->json($decoded, (int) $statusCode);
    }
}
