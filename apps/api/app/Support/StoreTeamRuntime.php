<?php

namespace App\Support;

use App\Models\NotificationDelivery;
use App\Models\StoreUser;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

final class StoreTeamRuntime
{
    public static function ensureSchema(?string $storeId = null): void
    {
        if ($storeId && Schema::hasTable('store_users') && Schema::hasTable('stores') && Schema::hasTable('users')) {
            try {
                DB::update(
                    "UPDATE store_users su
                     INNER JOIN users u ON u.id = su.user_id
                     INNER JOIN stores s ON s.id = su.store_id
                     SET su.role = 'admin'
                     WHERE su.store_id = ? AND LOWER(TRIM(u.email)) = LOWER(TRIM(s.email)) AND su.role <> 'admin'",
                    [$storeId],
                );
            } catch (\Throwable) {
                // Keep listing available if a host blocks the join update.
            }
        }
        if (Schema::hasTable('store_users')) {
            Schema::table('store_users', function ($table) {
                if (! Schema::hasColumn('store_users', 'status')) {
                    $table->string('status', 32)->default('active');
                }
                if (! Schema::hasColumn('store_users', 'permissions')) {
                    $table->json('permissions')->nullable();
                }
                if (! Schema::hasColumn('store_users', 'approved_at')) {
                    $table->timestamp('approved_at')->nullable();
                }
                if (! Schema::hasColumn('store_users', 'approved_by')) {
                    $table->string('approved_by', 190)->nullable();
                }
            });
        }
        if (! Schema::hasTable('store_role_permissions')) {
            Schema::create('store_role_permissions', function ($table) {
                $table->string('id', 64)->primary();
                $table->string('store_id', 64)->index();
                $table->string('role', 64);
                $table->json('permissions');
                $table->timestamps();
                $table->unique(['store_id', 'role']);
            });
        }
        if (! Schema::hasTable('store_team_activity')) {
            Schema::create('store_team_activity', function ($table) {
                $table->string('id', 64)->primary();
                $table->string('store_id', 64)->index();
                $table->string('user_id', 64)->nullable()->index();
                $table->string('email', 190)->nullable();
                $table->string('name', 120)->nullable();
                $table->string('event', 64)->index();
                $table->string('ip', 64)->nullable();
                $table->string('device', 190)->nullable();
                $table->string('location', 190)->nullable();
                $table->text('user_agent')->nullable();
                $table->json('meta')->nullable();
                $table->timestamps();
            });
        }
    }

    public static function membershipPermissions(?StoreUser $member): array
    {
        if (! $member) {
            return StoreTeamCatalog::defaultMatrix(Roles::ADMIN);
        }
        $role = Roles::normalize((string) $member->role);
        $raw = $member->getAttribute('permissions');
        if (is_string($raw) && $raw !== '') {
            $decoded = json_decode($raw, true);
            $raw = is_array($decoded) ? $decoded : null;
        }

        return StoreTeamCatalog::normalizeMatrix(is_array($raw) ? $raw : null, $role);
    }

    public static function rolePermissions(string $storeId, string $role): array
    {
        $role = Roles::normalize($role);
        if (Schema::hasTable('store_role_permissions')) {
            $row = DB::table('store_role_permissions')
                ->where('store_id', $storeId)
                ->where('role', $role)
                ->first();
            if ($row) {
                $decoded = is_string($row->permissions) ? json_decode($row->permissions, true) : $row->permissions;

                return StoreTeamCatalog::normalizeMatrix(is_array($decoded) ? $decoded : null, $role);
            }
        }

        return StoreTeamCatalog::defaultMatrix($role);
    }

    public static function loginBlockedReason(?StoreUser $member): ?string
    {
        if (! $member || ! Schema::hasColumn('store_users', 'status')) {
            return null;
        }
        $role = Roles::normalize((string) $member->role);
        if ($role === Roles::ADMIN) {
            return null;
        }
        $status = strtolower((string) ($member->getAttribute('status') ?: 'active'));
        if ($status === 'pending') {
            return 'This employee account is waiting for one-time Master approval.';
        }
        if ($status === 'suspended') {
            return 'This employee account is suspended.';
        }

        return null;
    }

    public static function recordActivity(
        string $storeId,
        ?string $userId,
        string $email,
        string $name,
        string $event,
        Request $request,
        array $meta = [],
    ): void {
        self::ensureSchema();
        if (! Schema::hasTable('store_team_activity') || $storeId === '') {
            return;
        }
        $ua = (string) $request->userAgent();
        $tz = trim((string) ($request->input('timezone') ?: $request->header('X-Client-Timezone', '')));
        $country = trim((string) ($request->header('CF-IPCountry') ?: $request->header('X-Country', '')));
        $locationParts = array_values(array_filter([$country !== '' && $country !== 'XX' ? $country : null, $tz !== '' ? $tz : null]));
        $ip = (string) $request->ip();
        if ($locationParts === [] && $ip !== '') {
            $locationParts[] = $ip;
        }

        DB::table('store_team_activity')->insert([
            'id' => 'sta_'.Str::lower(Str::random(12)),
            'store_id' => $storeId,
            'user_id' => $userId,
            'email' => $email,
            'name' => $name,
            'event' => $event,
            'ip' => $ip !== '' ? $ip : null,
            'device' => StoreTeamCatalog::deviceLabel($ua),
            'location' => $locationParts !== [] ? implode(' · ', $locationParts) : null,
            'user_agent' => $ua !== '' ? Str::limit($ua, 500, '') : null,
            'meta' => $meta === [] ? null : json_encode($meta),
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    public static function notifyMerchant(string $storeId, string $event, string $preview, array $meta = []): void
    {
        if ($storeId === '' || ! Schema::hasTable('notification_deliveries')) {
            return;
        }
        try {
            NotificationDelivery::query()->create([
                'id' => 'nd_'.Str::lower(Str::random(12)),
                'store_id' => $storeId,
                'event' => $event,
                'channel' => 'in_app',
                'audience' => 'merchant',
                'recipient' => 'store-admin',
                'status' => 'recorded',
                'provider' => 'store_team',
                'preview' => $preview,
                'merchant_read' => false,
                'meta' => $meta,
            ]);
        } catch (\Throwable) {
            // Notifications table shape may differ on older hosts.
        }
    }
}
