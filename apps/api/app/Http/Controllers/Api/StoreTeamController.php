<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\StoreUser;
use App\Models\User;
use App\Support\Roles;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/**
 * Store Employees & Permissions — per store_id only (zero mock).
 */
class StoreTeamController extends Controller
{
    use ResolvesStoreId;

    /** @var list<string> */
    private const MODULES = [
        'dashboard',
        'products',
        'inventory',
        'orders',
        'customers',
        'marketing',
        'payments',
        'refunds',
        'reports',
        'settings',
    ];

    public function index(Request $request): JsonResponse
    {
        $storeId = $this->requireStoreId($request);
        if ($storeId instanceof JsonResponse) {
            return $storeId;
        }

        $hasStatus = Schema::hasColumn('store_users', 'status');
        $q = StoreUser::query()
            ->where('store_id', $storeId)
            ->with(['user:id,name,email,email_verified_at,updated_at,created_at'])
            ->orderByDesc('updated_at');

        if ($search = trim((string) $request->query('q', ''))) {
            $q->whereHas('user', function ($uq) use ($search) {
                $uq->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%");
            });
        }

        if ($role = trim((string) $request->query('role', ''))) {
            $q->where('role', Roles::normalize($role));
        }

        if ($hasStatus && ($status = trim((string) $request->query('status', '')))) {
            $q->where('status', $status);
        }

        $rows = $q->get();
        $lastLoginMap = $this->lastLoginMap($rows->pluck('user_id')->filter()->all());

        $data = $rows->map(function (StoreUser $row) use ($hasStatus, $lastLoginMap) {
            return $this->serializeMember($row, $hasStatus, $lastLoginMap[$row->user_id] ?? null);
        })->values();

        $allForStats = StoreUser::query()->where('store_id', $storeId);
        if ($hasStatus) {
            $total = (clone $allForStats)->count();
            $active = (clone $allForStats)->where('status', 'active')->count();
            $pending = (clone $allForStats)->where('status', 'pending')->count();
            $suspended = (clone $allForStats)->where('status', 'suspended')->count();
        } else {
            $total = $data->count();
            $active = $total;
            $pending = 0;
            $suspended = 0;
        }

        return response()->json([
            'data' => $data,
            'store_id' => $storeId,
            'meta' => [
                'total' => $total,
                'active' => $active,
                'pending' => $pending,
                'suspended' => $suspended,
            ],
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $storeId = $this->requireStoreId($request);
        if ($storeId instanceof JsonResponse) {
            return $storeId;
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:190'],
            'role' => ['required', 'string', 'max:64'],
        ]);

        $role = Roles::normalize($validated['role']);
        if (Roles::portal($role) !== 'store' || $role === Roles::VIEWER) {
            return response()->json(['message' => 'Invalid store role.'], 422);
        }

        $email = strtolower(trim($validated['email']));
        $hasStatus = Schema::hasColumn('store_users', 'status');

        $existingUser = User::query()->where('email', $email)->first();
        if ($existingUser) {
            $dup = StoreUser::query()
                ->where('store_id', $storeId)
                ->where('user_id', $existingUser->id)
                ->exists();
            if ($dup) {
                return response()->json(['message' => 'Employee already belongs to this store.'], 422);
            }
            $user = $existingUser;
        } else {
            $user = new User([
                'id' => $this->newId('usr'),
                'name' => trim($validated['name']),
                'email' => $email,
                'password' => Hash::make(Str::random(40)),
                'role' => $role,
            ]);
            $user->email_verified_at = null;
            $user->save();
        }

        $payload = [
            'id' => $this->newId('su'),
            'store_id' => $storeId,
            'user_id' => $user->id,
            'role' => $role,
        ];
        if ($hasStatus) {
            $payload['status'] = 'pending';
        }

        $member = StoreUser::query()->create($payload);
        $member->setRelation('user', $user);

        return response()->json([
            'data' => $this->serializeMember($member, $hasStatus, null),
            'store_id' => $storeId,
        ], 201);
    }

    public function update(Request $request, string $id): JsonResponse
    {
        $storeId = $this->requireStoreId($request);
        if ($storeId instanceof JsonResponse) {
            return $storeId;
        }

        $member = StoreUser::query()
            ->where('store_id', $storeId)
            ->where('id', $id)
            ->with('user')
            ->first();

        if (! $member) {
            return response()->json(['message' => 'Employee not found.'], 404);
        }

        $hasStatus = Schema::hasColumn('store_users', 'status');
        $rules = [
            'name' => ['sometimes', 'string', 'max:120'],
            'role' => ['sometimes', 'string', 'max:64'],
        ];
        if ($hasStatus) {
            $rules['status'] = ['sometimes', Rule::in(['active', 'pending', 'suspended'])];
        }

        $validated = $request->validate($rules);

        if (isset($validated['role'])) {
            $role = Roles::normalize($validated['role']);
            if (Roles::portal($role) !== 'store') {
                return response()->json(['message' => 'Invalid store role.'], 422);
            }
            $member->role = $role;
        }
        if ($hasStatus && isset($validated['status'])) {
            $member->status = $validated['status'];
        }
        $member->save();

        if (isset($validated['name']) && $member->user) {
            $member->user->name = trim($validated['name']);
            $member->user->save();
        }

        $last = $this->lastLoginMap([$member->user_id]);

        return response()->json([
            'data' => $this->serializeMember($member->fresh(['user']), $hasStatus, $last[$member->user_id] ?? null),
            'store_id' => $storeId,
        ]);
    }

    public function destroy(Request $request, string $id): JsonResponse
    {
        $storeId = $this->requireStoreId($request);
        if ($storeId instanceof JsonResponse) {
            return $storeId;
        }

        $member = StoreUser::query()
            ->where('store_id', $storeId)
            ->where('id', $id)
            ->first();

        if (! $member) {
            return response()->json(['message' => 'Employee not found.'], 404);
        }

        $actor = $request->user();
        if ($actor && (string) $actor->id === (string) $member->user_id) {
            return response()->json(['message' => 'You cannot remove your own membership.'], 422);
        }

        $member->delete();

        return response()->json(['ok' => true, 'store_id' => $storeId]);
    }

    public function roles(Request $request): JsonResponse
    {
        $storeId = $this->requireStoreId($request);
        if ($storeId instanceof JsonResponse) {
            return $storeId;
        }

        $counts = StoreUser::query()
            ->where('store_id', $storeId)
            ->select('role', DB::raw('COUNT(*) as c'))
            ->groupBy('role')
            ->pluck('c', 'role');

        $roles = [];
        foreach (Roles::listForPortal('store') as $meta) {
            $slug = $meta['slug'];
            $desc = Roles::describe($slug);
            $abilities = $desc['abilities'];
            $roles[] = [
                'slug' => $slug,
                'label' => $this->roleLabelEn($slug),
                'label_ar' => $this->roleLabelAr($slug),
                'description' => $this->roleDescEn($slug),
                'description_ar' => $this->roleDescAr($slug),
                'user_count' => (int) ($counts[$slug] ?? $counts[$this->legacyRoleKey($slug)] ?? 0),
                'permissions' => $this->permissionsMatrix($abilities),
                'system' => true,
            ];
        }

        return response()->json([
            'data' => $roles,
            'modules' => $this->moduleCatalog(),
            'store_id' => $storeId,
        ]);
    }

    /**
     * @param  list<string>  $userIds
     * @return array<string, string|null>
     */
    private function lastLoginMap(array $userIds): array
    {
        $userIds = array_values(array_unique(array_filter(array_map('strval', $userIds))));
        if ($userIds === [] || ! Schema::hasTable('sessions')) {
            return [];
        }

        $rows = DB::table('sessions')
            ->select('user_id', DB::raw('MAX(last_activity) as last_activity'))
            ->whereIn('user_id', $userIds)
            ->groupBy('user_id')
            ->get();

        $out = [];
        foreach ($rows as $row) {
            $ts = (int) ($row->last_activity ?? 0);
            $out[(string) $row->user_id] = $ts > 0 ? date('c', $ts) : null;
        }

        return $out;
    }

    /**
     * @param  array<string, int|null>  $lastLoginMap unused when passing single
     */
    private function serializeMember(StoreUser $row, bool $hasStatus, ?string $lastLoginAt): array
    {
        $user = $row->user;
        $status = $hasStatus
            ? (string) ($row->getAttribute('status') ?: 'active')
            : 'active';

        $role = Roles::normalize((string) $row->role);

        return [
            'id' => $row->id,
            'store_id' => $row->store_id,
            'user_id' => $row->user_id,
            'name' => $user?->name ?? '',
            'email' => $user?->email ?? '',
            'role' => $role,
            'role_label' => $this->roleLabelEn($role),
            'role_label_ar' => $this->roleLabelAr($role),
            'status' => $status,
            'last_login_at' => $lastLoginAt,
            'joined_at' => optional($row->created_at)?->toIso8601String()
                ?? optional($user?->created_at)?->toIso8601String(),
            'updated_at' => optional($row->updated_at)?->toIso8601String(),
        ];
    }

    /**
     * @param  list<string>  $abilities
     * @return array<string, array{view: bool, create: bool, edit: bool, delete: bool}>
     */
    private function permissionsMatrix(array $abilities): array
    {
        $hasStar = in_array('*', $abilities, true);
        $out = [];
        foreach (self::MODULES as $mod) {
            $readKey = $this->abilityKey($mod, 'read');
            $writeKey = $this->abilityKey($mod, 'write');
            $canRead = $hasStar || in_array($readKey, $abilities, true) || in_array($writeKey, $abilities, true);
            $canWrite = $hasStar || in_array($writeKey, $abilities, true);
            // Dashboard / reports are read-centric
            if ($mod === 'dashboard' || $mod === 'reports') {
                $canWrite = false;
            }
            $out[$mod] = [
                'view' => $canRead || ($mod === 'dashboard' && ($hasStar || in_array('analytics.read', $abilities, true) || in_array('settings.read', $abilities, true) || $canWrite)),
                'create' => $canWrite,
                'edit' => $canWrite,
                'delete' => $canWrite && in_array($mod, ['products', 'orders', 'customers', 'marketing'], true),
            ];
            if ($mod === 'dashboard') {
                $out[$mod]['view'] = $hasStar
                    || in_array('analytics.read', $abilities, true)
                    || in_array('orders.read', $abilities, true)
                    || in_array('products.read', $abilities, true)
                    || in_array('settings.read', $abilities, true);
                $out[$mod]['create'] = false;
                $out[$mod]['edit'] = false;
                $out[$mod]['delete'] = false;
            }
            if ($mod === 'inventory') {
                $out[$mod]['view'] = $hasStar || in_array('products.read', $abilities, true) || in_array('products.write', $abilities, true);
                $out[$mod]['create'] = $hasStar || in_array('products.write', $abilities, true);
                $out[$mod]['edit'] = $out[$mod]['create'];
                $out[$mod]['delete'] = $out[$mod]['create'];
            }
            if ($mod === 'marketing') {
                $out[$mod]['view'] = $hasStar || in_array('coupons.read', $abilities, true) || in_array('coupons.write', $abilities, true) || in_array('analytics.read', $abilities, true);
                $out[$mod]['create'] = $hasStar || in_array('coupons.write', $abilities, true);
                $out[$mod]['edit'] = $out[$mod]['create'];
                $out[$mod]['delete'] = $out[$mod]['create'];
            }
            if ($mod === 'payments' || $mod === 'refunds') {
                $out[$mod]['view'] = $hasStar || in_array('settings.read', $abilities, true) || in_array('orders.read', $abilities, true);
                $out[$mod]['create'] = $hasStar || in_array('settings.write', $abilities, true);
                $out[$mod]['edit'] = $out[$mod]['create'];
                $out[$mod]['delete'] = false;
            }
            if ($mod === 'reports') {
                $out[$mod]['view'] = $hasStar || in_array('analytics.read', $abilities, true);
                $out[$mod]['create'] = false;
                $out[$mod]['edit'] = false;
                $out[$mod]['delete'] = false;
            }
        }

        return $out;
    }

    private function abilityKey(string $mod, string $op): string
    {
        return match ($mod) {
            'inventory' => 'products.'.$op,
            'marketing' => 'coupons.'.$op,
            'payments', 'refunds' => 'settings.'.$op,
            'reports', 'dashboard' => 'analytics.'.$op,
            default => $mod.'.'.$op,
        };
    }

    /** @return list<array{id: string, label: string, label_ar: string}> */
    private function moduleCatalog(): array
    {
        return [
            ['id' => 'dashboard', 'label' => 'Dashboard', 'label_ar' => 'لوحة التحكم'],
            ['id' => 'products', 'label' => 'Products', 'label_ar' => 'المنتجات'],
            ['id' => 'inventory', 'label' => 'Inventory', 'label_ar' => 'المخزون'],
            ['id' => 'orders', 'label' => 'Orders', 'label_ar' => 'الطلبات'],
            ['id' => 'customers', 'label' => 'Customers', 'label_ar' => 'العملاء'],
            ['id' => 'marketing', 'label' => 'Marketing', 'label_ar' => 'التسويق'],
            ['id' => 'payments', 'label' => 'Payments', 'label_ar' => 'المدفوعات'],
            ['id' => 'refunds', 'label' => 'Refunds', 'label_ar' => 'المرتجعات'],
            ['id' => 'reports', 'label' => 'Reports', 'label_ar' => 'التقارير'],
            ['id' => 'settings', 'label' => 'Store Settings', 'label_ar' => 'إعدادات المتجر'],
        ];
    }

    private function legacyRoleKey(string $slug): string
    {
        return match ($slug) {
            Roles::ADMIN => 'store_admin',
            Roles::MANAGER => 'store_manager',
            Roles::SUPPORT => 'store_staff',
            Roles::VIEWER => 'store_viewer',
            default => $slug,
        };
    }

    private function roleLabelEn(string $slug): string
    {
        return match ($slug) {
            Roles::ADMIN => 'Store Owner',
            Roles::MANAGER => 'Manager',
            Roles::DEVELOPER => 'Developer',
            Roles::SEO => 'SEO Manager',
            Roles::MARKETING => 'Marketing Manager',
            Roles::CONTENT => 'Products Manager',
            Roles::SALES => 'Orders Manager',
            Roles::SUPPORT => 'Support Agent',
            default => Roles::label($slug),
        };
    }

    private function roleLabelAr(string $slug): string
    {
        return match ($slug) {
            Roles::ADMIN => 'مالك المتجر',
            Roles::MANAGER => 'مدير',
            Roles::DEVELOPER => 'مطور',
            Roles::SEO => 'مدير تحسين محركات البحث',
            Roles::MARKETING => 'مدير التسويق',
            Roles::CONTENT => 'مدير المنتجات',
            Roles::SALES => 'مدير الطلبات',
            Roles::SUPPORT => 'وكيل الدعم',
            default => Roles::label($slug),
        };
    }

    private function roleDescEn(string $slug): string
    {
        return match ($slug) {
            Roles::ADMIN => 'Full ownership of store settings, team, and all modules.',
            Roles::MANAGER => 'Full management of most store operations',
            Roles::DEVELOPER => 'Themes, SEO tech, and settings access for development.',
            Roles::SEO => 'Search visibility and analytics access.',
            Roles::MARKETING => 'Coupons, campaigns, and marketing tools.',
            Roles::CONTENT => 'Manage products and catalog content',
            Roles::SALES => 'Manage and process customer orders',
            Roles::SUPPORT => 'Handle customer inquiries and support tickets',
            default => 'Store team role.',
        };
    }

    private function roleDescAr(string $slug): string
    {
        return match ($slug) {
            Roles::ADMIN => 'ملكية كاملة لإعدادات المتجر والفريق وكل الأقسام.',
            Roles::MANAGER => 'إدارة كاملة لمعظم عمليات المتجر',
            Roles::DEVELOPER => 'صلاحيات القوالب وتحسين البحث والإعدادات للتطوير.',
            Roles::SEO => 'صلاحيات الظهور في البحث والتحليلات.',
            Roles::MARKETING => 'الكوبونات والحملات وأدوات التسويق.',
            Roles::CONTENT => 'إدارة المنتجات ومحتوى الكتالوج',
            Roles::SALES => 'إدارة ومعالجة طلبات العملاء',
            Roles::SUPPORT => 'التعامل مع استفسارات ودعم العملاء',
            default => 'دور فريق المتجر.',
        };
    }
}
