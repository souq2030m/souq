<?php

/**
 * Ahad (store-ahadstore): ensure 5 categories + 12 products with Souq placeholders.
 * Merge — never wipe existing rows. Replace fashion /images/souq-selia/* with placeholders.
 *
 * Run: php apps/api/scripts/ensure-ahadstore-catalog-12.php
 */

declare(strict_types=1);

$base = dirname(__DIR__);
require $base.'/vendor/autoload.php';
$app = require $base.'/bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use App\Models\Category;
use App\Models\Product;
use App\Models\Store;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

const STORE_ID = 'store-ahadstore';
const PLACEHOLDER_CAT = '/images/souq-placeholder-category.svg';
const PLACEHOLDER_PROD = '/images/souq-placeholder-product.svg';

$store = Store::query()->find(STORE_ID);
if (! $store) {
    fwrite(STDERR, "Store not found: ".STORE_ID.PHP_EOL);
    exit(1);
}

$catDefs = [
    ['name' => 'Featured', 'name_ar' => 'مميز', 'slug' => 'featured', 'sort' => 1],
    ['name' => 'General', 'name_ar' => 'عام', 'slug' => 'general', 'sort' => 2],
    ['name' => 'Offers', 'name_ar' => 'عروض', 'slug' => 'offers', 'sort' => 3],
    ['name' => 'New', 'name_ar' => 'جديد', 'slug' => 'new', 'sort' => 4],
    ['name' => 'Bestsellers', 'name_ar' => 'الأكثر مبيعاً', 'slug' => 'bestsellers', 'sort' => 5],
];

$catsBySlug = [];
foreach ($catDefs as $def) {
    $existing = Category::withoutGlobalScope('store')
        ->where('store_id', STORE_ID)
        ->where(function ($q) use ($def) {
            $q->where('slug', $def['slug'])->orWhere('name', $def['name']);
        })
        ->first();
    if ($existing) {
        $existing->fill([
            'name' => $def['name'],
            'name_ar' => $def['name_ar'],
            'slug' => $def['slug'],
            'image_url' => PLACEHOLDER_CAT,
            'sort_order' => $def['sort'],
            'is_active' => true,
        ])->save();
        $catsBySlug[$def['slug']] = $existing;
        continue;
    }
    $row = Category::withoutGlobalScope('store')->create([
        'id' => 'cat-'.Str::lower(Str::random(8)),
        'store_id' => STORE_ID,
        'name' => $def['name'],
        'name_ar' => $def['name_ar'],
        'slug' => $def['slug'],
        'image_url' => PLACEHOLDER_CAT,
        'sort_order' => $def['sort'],
        'meta_title' => $def['name_ar'].' | '.$store->name,
        'meta_description' => 'تصنيف '.$def['name_ar'].' — منصة سوق',
        'is_active' => true,
    ]);
    $catsBySlug[$def['slug']] = $row;
}

$productDefs = [
    ['name' => 'Starter Featured Product', 'name_ar' => 'منتج مميز للبداية', 'slug' => 'starter-featured', 'sku' => 'SOUQ-START-01', 'price' => 99, 'cat' => 'featured', 'featured' => true],
    ['name' => 'Starter Best Seller', 'name_ar' => 'الأكثر مبيعاً — بداية', 'slug' => 'starter-best-seller', 'sku' => 'SOUQ-START-02', 'price' => 149, 'cat' => 'featured', 'featured' => true],
    ['name' => 'Starter New Arrival', 'name_ar' => 'وصل حديثاً — بداية', 'slug' => 'starter-new-arrival', 'sku' => 'SOUQ-START-03', 'price' => 79, 'cat' => 'general', 'featured' => false],
    ['name' => 'Starter Gift Set', 'name_ar' => 'طقم هدية للبداية', 'slug' => 'starter-gift-set', 'sku' => 'SOUQ-START-04', 'price' => 199, 'cat' => 'general', 'featured' => false],
    ['name' => 'Starter Offer Item', 'name_ar' => 'منتج عرض للبداية', 'slug' => 'starter-offer', 'sku' => 'SOUQ-START-05', 'price' => 59, 'cat' => 'offers', 'featured' => false],
    ['name' => 'Starter Everyday Item', 'name_ar' => 'منتج يومي للبداية', 'slug' => 'starter-everyday', 'sku' => 'SOUQ-START-06', 'price' => 89, 'cat' => 'new', 'featured' => false],
    ['name' => 'Starter Bundle Pack', 'name_ar' => 'باقة بداية', 'slug' => 'starter-bundle', 'sku' => 'SOUQ-START-07', 'price' => 129, 'cat' => 'bestsellers', 'featured' => true],
    ['name' => 'Starter Home Pick', 'name_ar' => 'اختيار المنزل — بداية', 'slug' => 'starter-home-pick', 'sku' => 'SOUQ-START-08', 'price' => 69, 'cat' => 'general', 'featured' => false],
    ['name' => 'Starter Seasonal', 'name_ar' => 'موسمي — بداية', 'slug' => 'starter-seasonal', 'sku' => 'SOUQ-START-09', 'price' => 109, 'cat' => 'offers', 'featured' => false],
    ['name' => 'Starter Classic', 'name_ar' => 'كلاسيك — بداية', 'slug' => 'starter-classic', 'sku' => 'SOUQ-START-10', 'price' => 119, 'cat' => 'featured', 'featured' => false],
    ['name' => 'Starter Essentials', 'name_ar' => 'أساسيات — بداية', 'slug' => 'starter-essentials', 'sku' => 'SOUQ-START-11', 'price' => 49, 'cat' => 'new', 'featured' => false],
    ['name' => 'Starter Premium Pick', 'name_ar' => 'اختيار مميز — بداية', 'slug' => 'starter-premium', 'sku' => 'SOUQ-START-12', 'price' => 179, 'cat' => 'bestsellers', 'featured' => true],
];

$existing = Product::withoutGlobalScope('store')
    ->where('store_id', STORE_ID)
    ->orderBy('id')
    ->get();

$created = 0;
$updated = 0;

foreach ($existing as $product) {
    $attrs = [
        'image' => PLACEHOLDER_PROD,
        'image_url' => PLACEHOLDER_PROD,
        'status' => 'published',
        'is_active' => true,
    ];
    if (Schema::hasColumn('products', 'gallery_urls')) {
        $attrs['gallery_urls'] = [PLACEHOLDER_PROD];
    }
    if (Schema::hasColumn('products', 'gallery')) {
        $attrs['gallery'] = [PLACEHOLDER_PROD];
    }
    $product->fill($attrs)->save();
    $updated++;
}

$need = max(0, 12 - $existing->count());
$usedSlugs = $existing->pluck('slug')->map(fn ($s) => strtolower((string) $s))->all();
$usedSkus = $existing->pluck('sku')->map(fn ($s) => strtoupper((string) $s))->all();

foreach ($productDefs as $def) {
    if ($need <= 0) {
        break;
    }
    if (in_array(strtolower($def['slug']), $usedSlugs, true)) {
        continue;
    }
    $cat = $catsBySlug[$def['cat']] ?? null;
    if (! $cat) {
        continue;
    }
    $sku = $def['sku'].'-'.Str::upper(Str::random(4));
    while (in_array(strtoupper($sku), $usedSkus, true)) {
        $sku = $def['sku'].'-'.Str::upper(Str::random(4));
    }
    $row = [
        'id' => 'prod-'.Str::lower(Str::random(10)),
        'store_id' => STORE_ID,
        'category_id' => $cat->id,
        'name' => $def['name'],
        'name_ar' => $def['name_ar'],
        'slug' => $def['slug'],
        'description' => 'Replace this starter product with your real catalog. Souq Platform default seed.',
        'price' => $def['price'],
        'original_price' => null,
        'sku' => $sku,
        'stock' => 25,
        'category' => $cat->name,
        'category_ar' => $cat->name_ar,
        'image' => PLACEHOLDER_PROD,
        'image_url' => PLACEHOLDER_PROD,
        'status' => 'published',
        'is_active' => true,
    ];
    if (Schema::hasColumn('products', 'gallery_urls')) {
        $row['gallery_urls'] = [PLACEHOLDER_PROD];
    }
    if (Schema::hasColumn('products', 'is_featured')) {
        $row['is_featured'] = (bool) $def['featured'];
    }
    if (Schema::hasColumn('products', 'published_at')) {
        $row['published_at'] = now();
    }
    Product::withoutGlobalScope('store')->create($row);
    $usedSlugs[] = strtolower($def['slug']);
    $usedSkus[] = strtoupper($sku);
    $created++;
    $need--;
}

$totalProducts = Product::withoutGlobalScope('store')->where('store_id', STORE_ID)->count();
$totalCats = Category::withoutGlobalScope('store')->where('store_id', STORE_ID)->count();

if (Schema::hasColumn('stores', 'products_count')) {
    $store->fill(['products_count' => $totalProducts])->save();
}

echo json_encode([
    'ok' => true,
    'store_id' => STORE_ID,
    'categories' => $totalCats,
    'products' => $totalProducts,
    'products_created' => $created,
    'products_placeholder_updated' => $updated,
    'cat_slugs' => array_keys($catsBySlug),
], JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT).PHP_EOL;
