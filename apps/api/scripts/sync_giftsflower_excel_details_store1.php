<?php

/**
 * Sync store-1 product details from Excel export (products-details.json) by SKU.
 * Updates name / description / category / weight / brand / tags / price / subtitle — does NOT delete rows.
 * Subtitle source = Excel "وصف صورة" (image_alt); comma-only junk is skipped.
 *
 * Usage: php scripts/sync_giftsflower_excel_details_store1.php
 */

declare(strict_types=1);

use App\Models\Product;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

require __DIR__.'/../vendor/autoload.php';
$app = require_once __DIR__.'/../bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

$detailsPath = dirname(__DIR__, 3).'/.qa-tmp/giftsflower-urls/products-details.json';
if (! is_file($detailsPath)) {
    fwrite(STDERR, "Missing: {$detailsPath}\n");
    exit(1);
}

$rows = json_decode((string) file_get_contents($detailsPath), true);
if (! is_array($rows)) {
    fwrite(STDERR, "Invalid products-details JSON\n");
    exit(1);
}

$storeId = 'store-1';

/** @return list<string> */
function gf_normalize_sku_keys(string $sku): array
{
    $sku = strtoupper(trim($sku));
    if ($sku === '') {
        return [];
    }
    $keys = [$sku];
    if (str_starts_with($sku, 'GF-')) {
        $keys[] = substr($sku, 3);
    } else {
        $keys[] = 'GF-'.$sku;
    }

    return array_values(array_unique($keys));
}

/** @return list<string> */
function gf_extract_tags(string $description, string $categoryCsv): array
{
    $tags = [];
    if (preg_match('/الكلمات المفتاحية\s*:\s*(.+)$/u', $description, $m)) {
        $chunk = $m[1];
        foreach (preg_split('/[،,|]+/u', $chunk) ?: [] as $part) {
            $t = trim((string) $part);
            if ($t !== '' && mb_strlen($t) <= 64) {
                $tags[] = $t;
            }
        }
    }
    foreach (preg_split('/,/u', $categoryCsv) ?: [] as $path) {
        foreach (preg_split('/\s*>\s*/u', trim((string) $path)) ?: [] as $seg) {
            $t = trim((string) $seg);
            if ($t !== '' && mb_strlen($t) <= 64) {
                $tags[] = $t;
            }
        }
    }
    $out = [];
    $seen = [];
    foreach ($tags as $t) {
        $k = mb_strtolower($t);
        if (isset($seen[$k])) {
            continue;
        }
        $seen[$k] = true;
        $out[] = $t;
        if (count($out) >= 12) {
            break;
        }
    }

    return $out;
}

/** @return array{0:string,1:list<string>} leaf + full path list */
function gf_parse_categories(string $categoryCsv): array
{
    $paths = array_values(array_filter(array_map('trim', preg_split('/,/u', $categoryCsv) ?: [])));
    $list = [];
    $leaf = '';
    foreach ($paths as $path) {
        $parts = array_values(array_filter(array_map('trim', preg_split('/\s*>\s*/u', $path) ?: [])));
        if ($parts === []) {
            continue;
        }
        $list[] = $path;
        if ($leaf === '') {
            $leaf = $parts[count($parts) - 1];
        }
    }

    return [$leaf, $list];
}

$bySku = [];
foreach ($rows as $r) {
    if (! is_array($r)) {
        continue;
    }
    $sku = (string) ($r['sku'] ?? '');
    foreach (gf_normalize_sku_keys($sku) as $key) {
        $bySku[$key] = $r;
    }
}

$updated = 0;
$skipped = 0;
$missing = 0;
$errors = [];

$products = Product::withoutGlobalScope('store')
    ->where('store_id', $storeId)
    ->where(function ($q) {
        $q->whereNull('status')->orWhere('status', '!=', 'archived');
    })
    ->get();

$hasWeight = Schema::hasColumn('products', 'weight_kg');
$hasTags = Schema::hasColumn('products', 'tags');
$hasCatList = Schema::hasColumn('products', 'category_list');
$hasBrand = Schema::hasColumn('products', 'brand');
$hasOrig = Schema::hasColumn('products', 'original_price');
$hasSubtitle = Schema::hasColumn('products', 'subtitle');
$hasSubtitleAr = Schema::hasColumn('products', 'subtitle_ar');

/** Clean Excel image_alt / subtitle — skip comma-only junk. */
$gfCleanSubtitle = static function (string $raw): string {
    $t = trim($raw);
    if ($t === '' || preg_match('/^[,.\s]+$/u', $t) === 1) {
        return '';
    }

    return mb_substr($t, 0, 200);
};

DB::beginTransaction();
try {
    foreach ($products as $product) {
        $sku = (string) $product->sku;
        $match = null;
        foreach (gf_normalize_sku_keys($sku) as $key) {
            if (isset($bySku[$key])) {
                $match = $bySku[$key];
                break;
            }
        }
        if (! $match) {
            $missing++;
            continue;
        }

        $name = trim((string) ($match['name'] ?? ''));
        $description = trim((string) ($match['description'] ?? ''));
        $categoryCsv = trim((string) ($match['category'] ?? ''));
        [$leaf, $catList] = gf_parse_categories($categoryCsv);
        $price = is_numeric($match['price'] ?? null) ? (float) $match['price'] : null;
        $sale = is_numeric($match['sale_price'] ?? null) ? (float) $match['sale_price'] : null;
        $cost = is_numeric($match['cost'] ?? null) ? (float) $match['cost'] : null;
        $weight = is_numeric($match['weight'] ?? null) ? round((float) $match['weight'], 3) : null;
        $brand = trim((string) ($match['brand'] ?? ''));
        $tags = gf_extract_tags($description, $categoryCsv);
        $subtitle = $gfCleanSubtitle((string) ($match['image_alt'] ?? ''));

        $payload = [];
        if ($name !== '') {
            $payload['name'] = $name;
            $payload['name_ar'] = $name;
        }
        if ($description !== '') {
            $payload['description'] = $description;
        }
        if ($leaf !== '') {
            $payload['category'] = $leaf;
            $payload['category_ar'] = $leaf;
        }
        if ($hasCatList && $catList !== []) {
            $payload['category_list'] = $catList;
        }
        if ($price !== null) {
            $payload['price'] = $price;
        }
        if ($hasOrig) {
            if ($sale !== null && $price !== null && $sale > 0 && $sale < $price) {
                // Excel: sale_price = discounted; price = compare-at
                $payload['price'] = $sale;
                $payload['original_price'] = $price;
            } elseif ($sale !== null && $sale > 0) {
                $payload['original_price'] = $sale;
            }
        }
        if ($cost !== null && Schema::hasColumn('products', 'cost_price')) {
            $payload['cost_price'] = $cost;
        }
        if ($hasWeight && $weight !== null) {
            $payload['weight_kg'] = $weight;
        }
        if ($hasBrand) {
            $payload['brand'] = $brand !== '' ? $brand : null;
        }
        if ($hasTags && $tags !== []) {
            $payload['tags'] = $tags;
        }
        if ($subtitle !== '') {
            if ($hasSubtitle) {
                $payload['subtitle'] = $subtitle;
            }
            if ($hasSubtitleAr) {
                $payload['subtitle_ar'] = $subtitle;
            }
        }
        if (Schema::hasColumn('products', 'seo_title') && $name !== '') {
            $payload['seo_title'] = $subtitle !== '' ? $subtitle : $name;
        }

        if ($payload === []) {
            $skipped++;
            continue;
        }

        $product->fill($payload)->save();
        $updated++;
    }

    DB::commit();
} catch (Throwable $e) {
    DB::rollBack();
    fwrite(STDERR, 'FATAL: '.$e->getMessage()."\n");
    exit(1);
}

echo json_encode([
    'store_id' => $storeId,
    'excel_rows' => count($rows),
    'store_products' => $products->count(),
    'updated' => $updated,
    'skipped_empty' => $skipped,
    'no_excel_match' => $missing,
    'errors' => $errors,
], JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT), PHP_EOL;
