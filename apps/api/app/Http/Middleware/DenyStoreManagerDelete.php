<?php

namespace App\Http\Middleware;

use App\Models\StoreUser;
use App\Support\Roles;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** Managers may operate the store but cannot DELETE records. */
class DenyStoreManagerDelete
{
    public function handle(Request $request, Closure $next): Response
    {
        if (strtoupper($request->method()) !== 'DELETE') {
            return $next($request);
        }

        $user = $request->user();
        if (! $user) {
            return $next($request);
        }

        $portal = strtolower((string) $request->header('X-Portal', 'store'));
        if ($portal === 'master' || Roles::normalize((string) $user->role) === Roles::SUPER_ADMIN) {
            return $next($request);
        }

        $storeId = (string) ($request->attributes->get('store_id') ?? $request->header('X-Store-Id') ?? '');
        $role = Roles::normalize((string) $user->role);
        if ($storeId !== '') {
            $membership = StoreUser::query()
                ->where('user_id', $user->id)
                ->where('store_id', $storeId)
                ->first();
            if ($membership) {
                $role = Roles::normalize((string) $membership->role);
            }
        }

        if ($role === Roles::MANAGER) {
            return response()->json([
                'message' => 'Managers cannot delete records.',
                'role' => $role,
            ], 403);
        }

        return $next($request);
    }
}
