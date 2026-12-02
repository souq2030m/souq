<?php

/**
 * Replace starter SVG placeholders with Selia product photos (store-ahadstore only).
 * Run: php apps/api/scripts/patch-ahadstore-product-images.php
 */

declare(strict_types=1);

$base = dirname(__DIR__);
require $base.'/vendor/autoload.php';
$app = require $base.'/bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use App\Models\Product;

const STORE_ID = 'store-ahadstore';

$pool = [
    '/images/souq-selia/prod_silk_abaya_pearl_1795974666120.jpg',
    '/images/souq-selia/prod_leather_handbag_1795974667593.jpg',
    '/images/souq-selia/prod_chronograph_watch_1795974668025.jpg',
    '/images/souq-selia/prod_amber_incense_1795974669999.jpg',
    '/images/souq-selia/prod_evening_kaftan_1795974671338.jpg',
    '/images/souq-selia/saudi_via_handbag_shoes_1795980640249.jpg',
];

$products = Product::withoutGlobalScope('store')
    ->where('store_id', STORE_ID)
    ->orderBy('id')
    ->get();

$updated = [];
$i = 0;
foreach ($products as $product) {
    $img = $pool[$i % count($pool)];
    $i++;
    $attrs = [
        'image' => $img,
        'image_url' => $img,
    ];
    if (\Illuminate\Support\Facades\Schema::hasColumn('products', 'gallery_urls')) {
        $attrs['gallery_urls'] = [$img];
    }
    if (\Illuminate\Support\Facades\Schema::hasColumn('products', 'gallery')) {
        $attrs['gallery'] = [$img];
    }
    $product->fill($attrs)->save();
    $updated[] = [
        'id' => $product->id,
        'name' => $product->name,
        'image' => $img,
    ];
}

echo json_encode([
    'ok' => true,
    'store_id' => STORE_ID,
    'updated' => count($updated),
    'rows' => $updated,
], JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT).PHP_EOL;
