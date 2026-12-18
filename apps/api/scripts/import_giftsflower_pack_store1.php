<?php

/**
 * Import curated GiftsFlower pack into store-1 (categories + products).
 * Upserts by id — does NOT delete existing non-gf catalog.
 *
 * Usage: php scripts/import_giftsflower_pack_store1.php
 */

declare(strict_types=1);

use App\Models\Category;
use App\Models\Product;
use App\Models\Store;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

require __DIR__.'/../vendor/autoload.php';
$app = require_once __DIR__.'/../bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

$packPath = dirname(__DIR__, 3).'/.qa-tmp/giftsflower-urls/flowers-import-pack.json';
if (! is_file($packPath)) {
    fwrite(STDERR, "Missing pack: {$packPath}\n");
    exit(1);
}

$pack = json_decode((string) file_get_contents($packPath), true);
if (! is_array($pack)) {
    fwrite(STDERR, "Invalid pack JSON\n");
    exit(1);
}

$storeId = (string) ($pack['store_id'] ?? 'store-1');
$store = Store::query()->find($storeId);
if (! $store) {
    fwrite(STDERR, "Store not found: {$storeId}\n");
    exit(1);
}

$categories = $pack['categories'] ?? [];
$products = $pack['products'] ?? [];

$catOk = 0;
$catUp = 0;
$prodOk = 0;
$prodUp = 0;
$errors = [];

DB::beginTransaction();
try {
    // Parents first (parent_id null), then children
    usort($categories, static function ($a, $b) {
        $ap = empty($a['parent_id']) ? 0 : 1;
        $bp = empty($b['parent_id']) ? 0 : 1;

        return $ap <=> $bp;
    });

    $sort = 100;
    foreach ($categories as $c) {
        $id = (string) ($c['id'] ?? '');
        if ($id === '') {
            continue;
        }
        $payload = [
            'store_id' => $storeId,
            'parent_id' => ! empty($c['parent_id']) ? (string) $c['parent_id'] : null,
            'name' => (string) ($c['name'] ?? $c['name_ar'] ?? 'Category'),
            'name_ar' => (string) ($c['name_ar'] ?? $c['name'] ?? ''),
            'slug' => (string) ($c['slug'] ?? Str::slug((string) ($c['name'] ?? $id))),
            'image_url' => $c['image_url'] !== '' ? (string) $c['image_url'] : null,
            'meta_title' => $c['meta_title'] ?? null,
            'meta_description' => $c['meta_description'] ?? null,
            'sort_order' => $sort++,
            'is_active' => true,
        ];

        $existing = Category::withoutGlobalScope('store')->where('id', $id)->first();
        if ($existing) {
            // Keep store isolation; only update if same store
            if ((string) $existing->store_id !== $storeId) {
                $errors[] = "category id clash other store: {$id}";
                continue;
            }
            $existing->fill($payload)->save();
            $catUp++;
        } else {
            Category::withoutGlobalScope('store')->create(array_merge(['id' => $id], $payload));
            $catOk++;
        }
    }

    foreach ($products as $p) {
        $id = (string) ($p['id'] ?? '');
        $sku = (string) ($p['sku'] ?? '');
        if ($id === '' || $sku === '') {
            continue;
        }

        $slug = Str::slug((string) ($p['name'] ?? $sku));
        if ($slug === '') {
            $slug = 'gf-'.$sku;
        }
        $slug = Str::lower($slug).'-'.Str::lower(Str::random(3));

        $payload = [
            'store_id' => $storeId,
            'category_id' => $p['category_id'] ?? null,
            'name' => (string) ($p['name'] ?? ''),
            'name_ar' => (string) ($p['name_ar'] ?? $p['name'] ?? ''),
            'slug' => $slug,
            'description' => (string) ($p['description'] ?? ''),
            'subtitle' => $p['subtitle'] ?? null,
            'subtitle_ar' => $p['subtitle_ar'] ?? null,
            'price' => (float) ($p['price'] ?? 0),
            'original_price' => isset($p['original_price']) && $p['original_price'] !== null ? (float) $p['original_price'] : null,
            'cost_price' => isset($p['cost_price']) && $p['cost_price'] !== null ? (float) $p['cost_price'] : null,
            'sku' => $sku,
            'stock' => (int) ($p['stock'] ?? 25),
            'category' => $p['category'] ?? null,
            'category_ar' => $p['category_ar'] ?? null,
            'category_list' => $p['category_list'] ?? null,
            'brand' => $p['brand'] ?? null,
            'product_type' => $p['product_type'] ?? 'physical',
            'image_url' => $p['image_url'] ?? null,
            'image_version' => (string) time(),
            'gallery_urls' => $p['gallery_urls'] ?? [],
            'seo_title' => $p['seo_title'] ?? ($p['name'] ?? null),
            'seo_description' => $p['seo_description'] ?? null,
            'status' => 'published',
            'published_at' => now(),
            'is_active' => true,
            'is_featured' => false,
            'weight_kg' => isset($p['weight_kg']) && $p['weight_kg'] !== null ? (float) $p['weight_kg'] : null,
        ];

        $existing = Product::withoutGlobalScope('store')->where('id', $id)->first();
        if (! $existing) {
            // Also match prior import by SKU for this store
            $existing = Product::withoutGlobalScope('store')
                ->where('store_id', $storeId)
                ->where('sku', $sku)
                ->first();
        }

        if ($existing) {
            if ((string) $existing->store_id !== $storeId) {
                $errors[] = "product id/sku clash other store: {$id}/{$sku}";
                continue;
            }
            // Keep existing slug on update
            unset($payload['slug']);
            $existing->fill($payload)->save();
            $prodUp++;
        } else {
            // Ensure SKU unique in store
            $skuClash = Product::withoutGlobalScope('store')
                ->where('store_id', $storeId)
                ->where('sku', $sku)
                ->exists();
            if ($skuClash) {
                $payload['sku'] = $sku.'-'.Str::upper(Str::random(3));
            }
            Product::withoutGlobalScope('store')->create(array_merge(['id' => $id], $payload));
            $prodOk++;
        }
    }

    $count = Product::withoutGlobalScope('store')
        ->where('store_id', $storeId)
        ->where('status', '!=', 'archived')
        ->count();
    if (\Illuminate\Support\Facades\Schema::hasColumn('stores', 'products_count')) {
        $store->products_count = $count;
        $store->save();
    }

    DB::commit();
} catch (Throwable $e) {
    DB::rollBack();
    fwrite(STDERR, 'FATAL: '.$e->getMessage()."\n");
    exit(1);
}

echo json_encode([
    'store_id' => $storeId,
    'categories_created' => $catOk,
    'categories_updated' => $catUp,
    'products_created' => $prodOk,
    'products_updated' => $prodUp,
    'products_count_store' => $count ?? null,
    'errors' => $errors,
], JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT), PHP_EOL;
