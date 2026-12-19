<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\StoreUser;
use App\Models\User;
use App\Support\Roles;
use App\Support\StoreTeamCatalog;
use App\Support\StoreTeamRuntime;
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

    public function index(Request $request): JsonResponse
    {
        $storeId = $this->requireStoreId($request);
        if ($storeId instanceof JsonResponse) {
            return $storeId;
        }
        StoreTeamRuntime::ensureSchema(is_string($storeId) ? $storeId : null);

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
        StoreTeamRuntime::ensureSchema(is_string($storeId) ? $storeId : null);

        $actorRole = $this->actorRole($request, $storeId);
        if (! $this->canManageTeam($actorRole)) {
            return response()->json(['message' => 'Only the store owner can add employees.'], 403);
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:190'],
            'role' => ['required', 'string', 'max:64'],
            'permissions' => ['nullable', 'array'],
        ]);

        $emailErr = StoreTeamCatalog::emailGuard($validated['email']);
        if ($emailErr) {
            return response()->json(['message' => $emailErr], 422);
        }

        $role = Roles::normalize($validated['role']);
        if (! StoreTeamCatalog::isAssignableRole($role)) {
            return response()->json(['message' => 'New employees stay below the store owner. Choose a staff role.'], 422);
        }

        $email = strtolower(trim($validated['email']));
        $hasStatus = Schema::hasColumn('store_users', 'status');
        $permissions = StoreTeamCatalog::normalizeMatrix(
            is_array($validated['permissions'] ?? null) ? $validated['permissions'] : StoreTeamRuntime::rolePermissions($storeId, $role),
            $role,
        );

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
        if (Schema::hasColumn('store_users', 'permissions')) {
            $payload['permissions'] = $permissions;
        }

        $member = StoreUser::query()->create($payload);
        $member->setRelation('user', $user);

        StoreTeamRuntime::recordActivity($storeId, $user->id, $email, $user->name, 'employee_invited', $request, [
            'role' => $role,
        ]);
        StoreTeamRuntime::notifyMerchant(
            $storeId,
            'employee_pending_approval',
            'موظف جديد بانتظار موافقة المشرف: '.$email,
            ['employee_id' => $member->id, 'email' => $email],
        );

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
        StoreTeamRuntime::ensureSchema(is_string($storeId) ? $storeId : null);

        $member = StoreUser::query()
            ->where('store_id', $storeId)
            ->where('id', $id)
            ->with('user')
            ->first();

        if (! $member) {
            return response()->json(['message' => 'Employee not found.'], 404);
        }

        $actorRole = $this->actorRole($request, $storeId);
        if (StoreTeamCatalog::isOwnerRole((string) $member->role)) {
            return response()->json(['message' => 'The store owner account cannot be changed.'], 403);
        }
        if (! $this->canManageTeam($actorRole) && $actorRole !== Roles::SUPER_ADMIN) {
            return response()->json(['message' => 'Only the store owner can change employees.'], 403);
        }

        $hasStatus = Schema::hasColumn('store_users', 'status');
        $rules = [
            'name' => ['sometimes', 'string', 'max:120'],
            'role' => ['sometimes', 'string', 'max:64'],
            'permissions' => ['sometimes', 'array'],
        ];
        if ($hasStatus) {
            $rules['status'] = ['sometimes', Rule::in(['active', 'pending', 'suspended'])];
        }

        $validated = $request->validate($rules);

        if (isset($validated['role'])) {
            $role = Roles::normalize($validated['role']);
            if (! StoreTeamCatalog::isAssignableRole($role)) {
                return response()->json(['message' => 'Invalid store role.'], 422);
            }
            $member->role = $role;
        }
        if ($hasStatus && isset($validated['status'])) {
            $next = $validated['status'];
            if ($next === 'active') {
                $alreadyApproved = Schema::hasColumn('store_users', 'approved_at') && $member->approved_at;
                if (! $alreadyApproved) {
                    return response()->json([
                        'message' => 'Master admin must approve this employee once before login.',
                    ], 403);
                }
                $member->status = 'active';
            } else {
                $member->status = $next;
            }
        }
        if (isset($validated['permissions']) && Schema::hasColumn('store_users', 'permissions')) {
            $member->permissions = StoreTeamCatalog::normalizeMatrix($validated['permissions'], (string) $member->role);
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
        StoreTeamRuntime::ensureSchema(is_string($storeId) ? $storeId : null);

        $member = StoreUser::query()
            ->where('store_id', $storeId)
            ->where('id', $id)
            ->first();

        if (! $member) {
            return response()->json(['message' => 'Employee not found.'], 404);
        }

        if (StoreTeamCatalog::isOwnerRole((string) $member->role)) {
            return response()->json(['message' => 'The store owner cannot be removed.'], 403);
        }

        $actorRole = $this->actorRole($request, $storeId);
        if ($actorRole === Roles::MANAGER || ! $this->canManageTeam($actorRole)) {
            return response()->json(['message' => 'Managers cannot delete employees.'], 403);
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
        StoreTeamRuntime::ensureSchema(is_string($storeId) ? $storeId : null);

        $counts = StoreUser::query()
            ->where('store_id', $storeId)
            ->select('role', DB::raw('COUNT(*) as c'))
            ->groupBy('role')
            ->pluck('c', 'role');

        $roles = [];
        foreach (Roles::listForPortal('store') as $meta) {
            $slug = $meta['slug'];
            $roles[] = [
                'slug' => $slug,
                'label' => $this->roleLabelEn($slug),
                'label_ar' => $this->roleLabelAr($slug),
                'description' => $this->roleDescEn($slug),
                'description_ar' => $this->roleDescAr($slug),
                'user_count' => (int) ($counts[$slug] ?? $counts[$this->legacyRoleKey($slug)] ?? 0),
                'permissions' => StoreTeamRuntime::rolePermissions($storeId, $slug),
                'system' => true,
                'locked' => $slug === Roles::ADMIN,
            ];
        }

        return response()->json([
            'data' => $roles,
            'modules' => StoreTeamCatalog::modules(),
            'store_id' => $storeId,
        ]);
    }

    public function saveRolePermissions(Request $request, string $role): JsonResponse
    {
        $storeId = $this->requireStoreId($request);
        if ($storeId instanceof JsonResponse) {
            return $storeId;
        }
        StoreTeamRuntime::ensureSchema(is_string($storeId) ? $storeId : null);

        $actorRole = $this->actorRole($request, $storeId);
        if (! $this->canManageTeam($actorRole) && $actorRole !== Roles::SUPER_ADMIN) {
            return response()->json(['message' => 'Only the store owner can save role permissions.'], 403);
        }

        $slug = Roles::normalize($role);
        if ($slug === Roles::ADMIN || Roles::portal($slug) !== 'store') {
            return response()->json(['message' => 'The store owner role is locked and cannot be changed.'], 403);
        }

        $validated = $request->validate([
            'permissions' => ['required', 'array'],
        ]);
        $matrix = StoreTeamCatalog::normalizeMatrix($validated['permissions'], $slug);

        DB::table('store_role_permissions')->updateOrInsert(
            ['store_id' => $storeId, 'role' => $slug],
            [
                'id' => 'srp_'.Str::lower(Str::random(12)),
                'permissions' => json_encode($matrix),
                'updated_at' => now(),
                'created_at' => now(),
            ],
        );

        return response()->json([
            'ok' => true,
            'role' => $slug,
            'permissions' => $matrix,
            'store_id' => $storeId,
        ]);
    }

    public function activity(Request $request): JsonResponse
    {
        $storeId = $this->requireStoreId($request);
        if ($storeId instanceof JsonResponse) {
            return $storeId;
        }
        StoreTeamRuntime::ensureSchema(is_string($storeId) ? $storeId : null);

        $rows = [];
        if (Schema::hasTable('store_team_activity')) {
            $rows = DB::table('store_team_activity')
                ->where('store_id', $storeId)
                ->orderByDesc('created_at')
                ->limit(100)
                ->get()
                ->map(fn ($r) => [
                    'id' => $r->id,
                    'email' => $r->email,
                    'name' => $r->name,
                    'event' => $r->event,
                    'ip' => $r->ip,
                    'device' => $r->device,
                    'location' => $r->location,
                    'created_at' => $r->created_at,
                ])
                ->values();
        }

        return response()->json(['data' => $rows, 'store_id' => $storeId]);
    }

    public function masterPending(Request $request): JsonResponse
    {
        StoreTeamRuntime::ensureSchema();
        $hasStatus = Schema::hasColumn('store_users', 'status');
        if (! $hasStatus) {
            return response()->json(['data' => []]);
        }

        $rows = StoreUser::query()
            ->where('status', 'pending')
            ->with(['user:id,name,email', 'store:id,name'])
            ->orderByDesc('created_at')
            ->limit(200)
            ->get()
            ->map(function (StoreUser $row) {
                return [
                    'id' => $row->id,
                    'store_id' => $row->store_id,
                    'store_name' => $row->store?->name,
                    'name' => $row->user?->name,
                    'email' => $row->user?->email,
                    'role' => Roles::normalize((string) $row->role),
                    'status' => $row->status,
                    'joined_at' => optional($row->created_at)?->toIso8601String(),
                ];
            })
            ->values();

        return response()->json(['data' => $rows]);
    }

    public function masterApprove(Request $request, string $id): JsonResponse
    {
        StoreTeamRuntime::ensureSchema();
        $member = StoreUser::query()->where('id', $id)->with('user')->first();
        if (! $member) {
            return response()->json(['message' => 'Employee not found.'], 404);
        }
        if (StoreTeamCatalog::isOwnerRole((string) $member->role)) {
            return response()->json(['message' => 'The store owner does not need employee approval.'], 422);
        }
        if (Schema::hasColumn('store_users', 'status')) {
            $member->status = 'active';
        }
        if (Schema::hasColumn('store_users', 'approved_at')) {
            $member->approved_at = now();
            $member->approved_by = (string) ($request->user()?->email ?: 'master');
        }
        $member->save();

        StoreTeamRuntime::recordActivity(
            (string) $member->store_id,
            (string) $member->user_id,
            (string) ($member->user?->email ?? ''),
            (string) ($member->user?->name ?? ''),
            'employee_approved',
            $request,
            ['by' => 'master'],
        );
        StoreTeamRuntime::notifyMerchant(
            (string) $member->store_id,
            'employee_approved',
            'تمت الموافقة على دخول الموظف: '.($member->user?->email ?? ''),
            ['employee_id' => $member->id],
        );

        return response()->json(['ok' => true, 'data' => $this->serializeMember($member->fresh(['user']), true, null)]);
    }

    public function masterReject(Request $request, string $id): JsonResponse
    {
        StoreTeamRuntime::ensureSchema();
        $member = StoreUser::query()->where('id', $id)->first();
        if (! $member) {
            return response()->json(['message' => 'Employee not found.'], 404);
        }
        if (Schema::hasColumn('store_users', 'status')) {
            $member->status = 'suspended';
            $member->save();
        }

        return response()->json(['ok' => true]);
    }

    private function actorRole(Request $request, string $storeId): string
    {
        $user = $request->user();
        if (! $user) {
            return Roles::VIEWER;
        }
        if (Roles::normalize((string) $user->role) === Roles::SUPER_ADMIN) {
            return Roles::SUPER_ADMIN;
        }
        $membership = StoreUser::query()
            ->where('store_id', $storeId)
            ->where('user_id', $user->id)
            ->first();

        return Roles::normalize((string) ($membership?->role ?: $user->role));
    }

    private function canManageTeam(string $role): bool
    {
        return in_array($role, [Roles::ADMIN, Roles::SUPER_ADMIN], true);
    }

    /**
     * @param  list<string>  $userIds
     * @return array<string, string|null>
     */
    private function lastLoginMap(array $userIds): array
    {
        $userIds = array_values(array_unique(array_filter(array_map('strval', $userIds))));
        if ($userIds === []) {
            return [];
        }
        if (Schema::hasTable('store_team_activity')) {
            $rows = DB::table('store_team_activity')
                ->select('user_id', DB::raw('MAX(created_at) as last_login'))
                ->whereIn('user_id', $userIds)
                ->where('event', 'login')
                ->groupBy('user_id')
                ->get();
            $out = [];
            foreach ($rows as $row) {
                $out[(string) $row->user_id] = $row->last_login ? date('c', strtotime((string) $row->last_login)) : null;
            }
            if ($out !== []) {
                return $out;
            }
        }
        if (! Schema::hasTable('sessions')) {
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

    private function serializeMember(StoreUser $row, bool $hasStatus, ?string $lastLoginAt): array
    {
        $user = $row->user;
        $status = $hasStatus
            ? (string) ($row->getAttribute('status') ?: 'active')
            : 'active';

        $role = Roles::normalize((string) $row->role);
        $perms = StoreTeamRuntime::membershipPermissions($row);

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
            'locked' => StoreTeamCatalog::isOwnerRole($role),
            'permissions' => $perms,
            'approved_at' => optional($row->approved_at)?->toIso8601String(),
            'last_login_at' => $lastLoginAt,
            'joined_at' => optional($row->created_at)?->toIso8601String()
                ?? optional($user?->created_at)?->toIso8601String(),
            'updated_at' => optional($row->updated_at)?->toIso8601String(),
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
            Roles::ADMIN => 'Store owner — locked. Full access. Nobody can change this role.',
            Roles::MANAGER => 'Runs daily operations. Cannot delete records or change the owner.',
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
            Roles::ADMIN => 'مالك المتجر — مقفل. صلاحية كاملة. لا يمكن لأحد تغيير هذا الدور.',
            Roles::MANAGER => 'يدير العمليات اليومية. لا يمكنه حذف السجلات أو تغيير المالك.',
            Roles::DEVELOPER => 'صلاحيات القوالب وتحسين البحث والإعدادات للتطوير.',
            Roles::SEO => 'صلاحيات الظهور في البحث والتحليلات.',
            Roles::MARKETING => 'الكوبونات والحملات وأدوات التسويق.',
            Roles::CONTENT => 'إدارة المنتجات ومحتوى الكتالوج',
            Roles::SALES => 'إدارة ومعالجة طلبات العملاء',
            Roles::SUPPORT => 'التعامل مع استفسارات ودعم العملاء',
            default => 'دور فريق المتجر.',
        };
    }

    private function newId(string $prefix): string
    {
        return $prefix.'-'.Str::lower(Str::random(10));
    }
}
