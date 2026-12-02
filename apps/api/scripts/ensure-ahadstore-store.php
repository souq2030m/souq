<?php

/**
 * Provision isolated Ahad Store on central Hostinger MySQL.
 * Domain: ahadstore.mieraf-ksa.com · login: ahadstore@mieraf-ksa.com
 * Theme: Selia DEFULTTHMES (theme-souq-selia-default) — not Flowers/Coffee flagship.
 *
 * Run: php apps/api/scripts/ensure-ahadstore-store.php
 */

declare(strict_types=1);

$base = dirname(__DIR__);
require $base.'/vendor/autoload.php';
$app = require $base.'/bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use App\Models\Domain;
use App\Models\Product;
use App\Models\Store;
use App\Models\StoreTheme;
use App\Models\StoreThemeEntitlement;
use App\Services\Store\ProvisionNewStoreService;
use App\Support\DefaultTheme;
use App\Support\Plans;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

const AHAD_STORE_ID = 'store-ahadstore';
const AHAD_SLUG = 'ahadstore';
const AHAD_EMAIL = 'ahadstore@mieraf-ksa.com';
const AHAD_DOMAIN = 'ahadstore.mieraf-ksa.com';
const AHAD_NAME_AR = 'متجر أحد';
const AHAD_NAME_EN = 'Ahad Store';
const AHAD_THEME_ID = 'theme-souq-selia-default';

/** @var ProvisionNewStoreService $svc */
$svc = app(ProvisionNewStoreService::class);

$store = Store::query()->find(AHAD_STORE_ID);
$created = false;

if (! $store) {
    $payload = [
        'id' => AHAD_STORE_ID,
        'name' => AHAD_NAME_AR,
        'slug' => AHAD_SLUG,
        'status' => 'active',
        'plan' => 'premium',
        'currency' => 'SAR',
        'locale' => 'ar',
        'text_direction' => 'rtl',
        'timezone' => 'Asia/Riyadh',
        'email' => AHAD_EMAIL,
        'owner_name' => 'Ahad Store',
        'country' => 'SA',
        'city' => 'Riyadh',
        'demo_domain' => AHAD_DOMAIN,
        'accent_color' => '#0f766e',
    ];
    if (Schema::hasColumn('stores', 'name_en')) {
        $payload['name_en'] = AHAD_NAME_EN;
    }
    if (Schema::hasColumn('stores', 'name_ar')) {
        $payload['name_ar'] = AHAD_NAME_AR;
    }
    if (Schema::hasColumn('stores', 'login_email_active')) {
        $payload['login_email_active'] = true;
    }

    $store = Store::query()->create($payload);
    $created = true;
    $provision = $svc->bootstrap($store, true);
} else {
    $updates = [
        'name' => AHAD_NAME_AR,
        'slug' => AHAD_SLUG,
        'status' => 'active',
        'plan' => $store->plan ?: 'premium',
        'currency' => $store->currency ?: 'SAR',
        'locale' => $store->locale ?: 'ar',
        'text_direction' => $store->text_direction ?: 'rtl',
        'timezone' => $store->timezone ?: 'Asia/Riyadh',
        'email' => AHAD_EMAIL,
        'demo_domain' => AHAD_DOMAIN,
    ];
    if (Schema::hasColumn('stores', 'login_email_active')) {
        $updates['login_email_active'] = true;
    }
    if (Schema::hasColumn('stores', 'name_en')) {
        $updates['name_en'] = AHAD_NAME_EN;
    }
    if (Schema::hasColumn('stores', 'name_ar')) {
        $updates['name_ar'] = AHAD_NAME_AR;
    }
    $store->fill($updates)->save();

    $theme = StoreTheme::withoutGlobalScope('store')->where('store_id', $store->id)->first();
    if (! $theme) {
        $provision = $svc->bootstrap($store, true);
    } else {
        $svc->assignCentralDomain($store);
        $provision = ['theme' => $theme, 'reused' => true];
    }
}

$store->refresh();

// Ensure Selia DEFULTTHMES catalog + entitlement + active theme (not MeccaGifts/common-retail shell)
if (Schema::hasTable('themes_catalog')) {
    $seliaAttrs = [
        'name' => 'Selia Default Commerce',
        'category' => 'Fashion',
        'preview_color' => '#593342',
        'tier' => 'basic',
        'is_default' => false,
    ];
    if (Schema::hasColumn('themes_catalog', 'name_ar')) {
        $seliaAttrs['name_ar'] = 'سيليا — الثيم الافتراضي';
    }
    if (Schema::hasColumn('themes_catalog', 'price_sar')) {
        $seliaAttrs['price_sar'] = 0;
    }
    if (Schema::hasColumn('themes_catalog', 'included_in_tiers')) {
        $seliaAttrs['included_in_tiers'] = ['starter', 'pro', 'premium', 'custom', 'free', 'paid'];
    }
    if (Schema::hasColumn('themes_catalog', 'is_active')) {
        $seliaAttrs['is_active'] = true;
    }
    \App\Models\ThemeCatalog::query()->updateOrCreate(['id' => AHAD_THEME_ID], $seliaAttrs);
}

if (Schema::hasTable('store_theme_entitlements')) {
    app(\App\Services\Theme\ThemeEntitlementService::class)->grant(
        $store,
        AHAD_THEME_ID,
        \App\Services\Theme\ThemeEntitlementService::SOURCE_MASTER_GRANT,
        0,
        'ensure-ahadstore-selia'
    );
}

$themeRow = StoreTheme::withoutGlobalScope('store')->where('store_id', AHAD_STORE_ID)->first();
if ($themeRow) {
    if ((string) $themeRow->theme_id !== AHAD_THEME_ID) {
        $settings = is_array($themeRow->settings) ? $themeRow->settings : [];
        $byTheme = is_array($settings['by_theme'] ?? null) ? $settings['by_theme'] : [];
        $oldId = (string) ($themeRow->theme_id ?: '');
        if ($oldId !== '' && $oldId !== AHAD_THEME_ID) {
            $byTheme[$oldId] = [
                'general' => $settings['general'] ?? [],
                'homepage_style' => $themeRow->homepage_style ?? null,
                'archived_at' => now()->toIso8601String(),
            ];
            $settings['by_theme'] = $byTheme;
        }
        $themeRow->theme_id = AHAD_THEME_ID;
        $themeRow->settings = $settings;
        $themeRow->save();
    }
} else {
    StoreTheme::withoutGlobalScope('store')->create([
        'id' => 'sth-'.Str::lower(Str::random(10)),
        'store_id' => AHAD_STORE_ID,
        'theme_id' => AHAD_THEME_ID,
        'homepage_style' => 'selia-maison',
        'settings' => [],
    ]);
}

// Ensure domains row points at this store only (isolated)
if (Schema::hasTable('domains')) {
    Domain::withoutGlobalScope('store')
        ->where('domain_name', AHAD_DOMAIN)
        ->where('store_id', '!=', AHAD_STORE_ID)
        ->delete();

    $dom = Domain::withoutGlobalScope('store')
        ->where('store_id', AHAD_STORE_ID)
        ->where('domain_name', AHAD_DOMAIN)
        ->first();

    if (! $dom) {
        Domain::withoutGlobalScope('store')->create([
            'id' => 'dom-'.Str::lower(Str::random(10)),
            'store_id' => AHAD_STORE_ID,
            'domain_name' => AHAD_DOMAIN,
            'is_primary' => true,
            'ssl_status' => 'active',
            'dns_configured' => true,
            'dns_verified' => true,
            'hosting_tier' => 'Hostinger Cloud',
            'monthly_fee' => 0,
            'payment_received' => true,
            'status' => 'active',
        ]);
    } else {
        $dom->fill([
            'is_primary' => true,
            'ssl_status' => 'active',
            'status' => 'active',
        ])->save();
    }
}

$themeId = StoreTheme::withoutGlobalScope('store')
    ->where('store_id', $store->id)
    ->value('theme_id');

$ents = Schema::hasTable('store_theme_entitlements')
    ? StoreThemeEntitlement::query()->where('store_id', $store->id)->count()
    : 0;

$products = Product::withoutGlobalScope('store')->where('store_id', $store->id)->count();

echo json_encode([
    'ok' => true,
    'created' => $created,
    'store_id' => $store->id,
    'name' => $store->name,
    'slug' => $store->slug,
    'email' => $store->email,
    'login_email_active' => (bool) ($store->login_email_active ?? false),
    'plan' => $store->plan,
    'effective_plan' => Plans::effectiveCode($store),
    'theme_id' => $themeId ?: AHAD_THEME_ID,
    'default_theme' => AHAD_THEME_ID,
    'entitlements' => $ents,
    'products' => $products,
    'demo_domain' => $store->demo_domain,
    'provision' => is_array($provision ?? null) ? [
        'products' => $provision['products'] ?? null,
        'categories' => $provision['categories'] ?? null,
        'entitlements' => $provision['entitlements'] ?? null,
        'demo_domain' => $provision['demo_domain'] ?? null,
    ] : null,
], JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT).PHP_EOL;
