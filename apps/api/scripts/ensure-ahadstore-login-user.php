<?php

/**
 * Ensure ahadstore@mieraf-ksa.com can OTP-login to store-ahadstore dashboard.
 * Creates users + store_users membership (same pattern as fix-flowers-login-user.php).
 *
 * Run: php apps/api/scripts/ensure-ahadstore-login-user.php
 */

declare(strict_types=1);

$base = dirname(__DIR__);
require $base.'/vendor/autoload.php';
$app = require $base.'/bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use App\Models\Store;
use App\Models\StoreUser;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

$storeId = 'store-ahadstore';
$loginEmail = 'ahadstore@mieraf-ksa.com';

DB::transaction(function () use ($storeId, $loginEmail) {
    $user = User::query()->where('email', $loginEmail)->first();
    if (! $user) {
        $payload = [
            'id' => 'user-ahadstore-owner',
            'name' => 'Ahad Store Owner',
            'email' => $loginEmail,
            'password' => Hash::make(Str::random(32)),
            'role' => 'manager',
        ];
        if (Schema::hasColumn('users', 'portal')) {
            $payload['portal'] = 'store';
        }
        $user = User::query()->create($payload);
        echo "CREATED user {$user->id}\n";
    } else {
        $user->role = 'manager';
        if (Schema::hasColumn('users', 'portal') && empty($user->portal)) {
            $user->portal = 'store';
        }
        $user->save();
        echo "UPDATED existing user {$user->id}\n";
    }

    $membership = StoreUser::query()
        ->where('user_id', $user->id)
        ->where('store_id', $storeId)
        ->first();

    if (! $membership) {
        StoreUser::query()->create([
            'id' => 'su-'.Str::lower(Str::random(12)),
            'store_id' => $storeId,
            'user_id' => $user->id,
            'role' => 'manager',
        ]);
        echo "CREATED store_user membership {$storeId}\n";
    } else {
        $membership->role = 'manager';
        $membership->save();
        echo "OK membership already exists\n";
    }

    $store = Store::query()->where('id', $storeId)->first();
    if ($store) {
        $store->email = $loginEmail;
        if (Schema::hasColumn('stores', 'login_email_active')) {
            $store->login_email_active = true;
        }
        if (empty($store->owner_name)) {
            $store->owner_name = 'Ahad Store';
        }
        $store->save();
        echo "UPDATED stores.email → {$loginEmail}\n";
    }
});

echo json_encode([
    'ok' => true,
    'store_id' => $storeId,
    'email' => $loginEmail,
    'user_id' => User::query()->where('email', $loginEmail)->value('id'),
    'memberships' => StoreUser::query()->where('store_id', $storeId)->count(),
], JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT).PHP_EOL;
