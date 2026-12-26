<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Laravel dual-path bridge for Souq Point Compliant WhatsApp Center.
 * Reuses public/api/whatsapp_center_ops.php against the active Laravel PDO connection
 * so local Laravel and Hostinger PHP enforce identical SOUQ_POINT_WHATSAPP_SERVICE_RULES.md rules.
 */
class WhatsAppCenterController extends Controller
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

        // Resolve user role & verify store membership (Rule 5: strict tenant isolation + permissions)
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

        $opsPath = base_path('../../public/api/whatsapp_center_ops.php');
        if (! is_file($opsPath)) {
            return response()->json([
                'ok' => false,
                'message' => 'WhatsApp Center handler unavailable.',
            ], 500);
        }

        if (! function_exists('souq_whatsapp_center_dispatch')) {
            require_once $opsPath;
        }

        $GLOBALS['souq_store_session'] = [
            'user_id' => (string) $user->id,
            'name' => (string) ($user->name ?? ''),
            'email' => (string) ($user->email ?? ''),
            'role' => $role ?: 'viewer',
            'store_id' => $storeId,
        ];

        $uri = '/whatsapp-center' . ($any ? '/' . ltrim($any, '/') : '');
        $method = strtoupper($request->getMethod());
        $input = $request->all();
        $pdo = DB::connection()->getPdo();

        // Populate $_GET query params for ops handler
        $prevGet = $_GET;
        $_GET = array_merge($_GET, $request->query());

        http_response_code(200);
        ob_start();
        try {
            souq_whatsapp_center_dispatch($pdo, $uri, $method, $storeId, is_array($input) ? $input : []);
            $rawOutput = (string) ob_get_clean();
            $statusCode = http_response_code() ?: 200;
        } finally {
            $_GET = $prevGet;
            unset($GLOBALS['souq_store_session']);
        }

        $decoded = json_decode($rawOutput, true);
        if (! is_array($decoded)) {
            return response()->json(['ok' => false, 'message' => 'Invalid response payload.'], 500);
        }

        return response()->json($decoded, (int) $statusCode);
    }
}
