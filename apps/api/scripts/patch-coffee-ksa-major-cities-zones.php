<?php

/**
 * Add shipping_zones for major KSA cities (Riyadh, Jeddah, Dammam, Madinah) for store-coffee.
 * Does NOT delete existing Makkah zones.
 *
 * Usage: php scripts/patch-coffee-ksa-major-cities-zones.php
 */

require __DIR__.'/../vendor/autoload.php';
$app = require __DIR__.'/../bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use App\Models\ShippingZone;
use Illuminate\Support\Str;

$storeId = 'store-coffee';

function sid(string $prefix): string
{
    return $prefix.'_'.substr(str_replace('-', '', (string) Str::uuid()), 0, 12);
}

/** @return list<string> */
function existingCityKeys(string $storeId): array
{
    $keys = [];
    $zones = ShippingZone::query()->withoutGlobalScopes()->where('store_id', $storeId)->get();
    foreach ($zones as $z) {
        $names = $z->city_names;
        if (is_string($names)) {
            $decoded = json_decode($names, true);
            $names = is_array($decoded) ? $decoded : [];
        }
        if (! is_array($names)) {
            $names = [];
        }
        foreach ($names as $n) {
            if (is_string($n) && trim($n) !== '') {
                $keys[] = mb_strtolower(trim($n));
            }
        }
    }

    return $keys;
}

echo "Patching KSA major city zones for {$storeId}...\n";

$existingKeys = existingCityKeys($storeId);

$toAdd = [
    [
        'name' => 'Riyadh – Standard',
        'region' => 'Central Region',
        'rate' => 28.00,
        'rate_mode' => 'per_kg',
        'rate_per_kg' => 5.50,
        'min_weight_kg' => 0,
        'max_weight_kg' => 40,
        'min_delivery_days' => 1,
        'max_delivery_days' => 3,
        'estimated_delivery' => '1–3 days (Riyadh)',
        'city_names' => ['Riyadh', 'الرياض', 'Al Kharj', 'Diriyah', 'الخرج', 'الدرعية'],
        'cod_available' => true,
    ],
    [
        'name' => 'Jeddah – Standard',
        'region' => 'Western Region',
        'rate' => 30.00,
        'rate_mode' => 'per_kg',
        'rate_per_kg' => 5.50,
        'min_weight_kg' => 0,
        'max_weight_kg' => 40,
        'min_delivery_days' => 1,
        'max_delivery_days' => 3,
        'estimated_delivery' => '1–3 days (Jeddah)',
        'city_names' => ['Jeddah', 'جدة', 'Rabigh', 'رابغ'],
        'cod_available' => true,
    ],
    [
        'name' => 'Dammam – Eastern',
        'region' => 'Eastern Region',
        'rate' => 32.00,
        'rate_mode' => 'per_kg',
        'rate_per_kg' => 6.00,
        'min_weight_kg' => 0,
        'max_weight_kg' => 40,
        'min_delivery_days' => 2,
        'max_delivery_days' => 4,
        'estimated_delivery' => '2–4 days (Eastern)',
        'city_names' => ['Dammam', 'الدمام', 'Khobar', 'Al Khobar', 'الخبر', 'Dhahran', 'الظهران', 'Jubail', 'الجبيل'],
        'cod_available' => true,
    ],
    [
        'name' => 'Madinah – Standard',
        'region' => 'Western Region',
        'rate' => 32.00,
        'rate_mode' => 'per_kg',
        'rate_per_kg' => 5.50,
        'min_weight_kg' => 0,
        'max_weight_kg' => 40,
        'min_delivery_days' => 2,
        'max_delivery_days' => 4,
        'estimated_delivery' => '2–4 days (Madinah)',
        'city_names' => ['Madinah', 'Medina', 'المدينة', 'المدينة المنورة', 'Yanbu', 'ينبع'],
        'cod_available' => true,
    ],
];

$created = 0;
foreach ($toAdd as $z) {
    $cities = $z['city_names'];
    $already = false;
    foreach ($cities as $c) {
        if (in_array(mb_strtolower(trim($c)), $existingKeys, true)) {
            $already = true;
            break;
        }
    }
    if ($already) {
        echo "  skip (cities overlap): {$z['name']}\n";
        continue;
    }
    ShippingZone::query()->create([
        'id' => sid('shipz'),
        'store_id' => $storeId,
        'name' => $z['name'],
        'region' => $z['region'],
        'rate' => $z['rate'],
        'rate_mode' => $z['rate_mode'],
        'rate_per_kg' => $z['rate_per_kg'],
        'per_km_rate' => 0,
        'min_weight_kg' => $z['min_weight_kg'],
        'max_weight_kg' => $z['max_weight_kg'],
        'min_delivery_days' => $z['min_delivery_days'],
        'max_delivery_days' => $z['max_delivery_days'],
        'estimated_delivery' => $z['estimated_delivery'],
        'same_day' => false,
        'free_above' => null,
        'courier_code' => null,
        'cod_available' => $z['cod_available'],
        'city_names' => $cities,
        'status' => 'active',
        'is_active' => true,
    ]);
    $created++;
    echo "  created: {$z['name']}\n";
    foreach ($cities as $c) {
        $existingKeys[] = mb_strtolower(trim($c));
    }
}

echo "Done. Created {$created} zone(s).\n";