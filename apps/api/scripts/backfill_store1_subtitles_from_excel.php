<?php

/**
 * store-1: clean comma-junk subtitles + fill empty subtitle from Excel image_alt (وصف صورة).
 * Does NOT invent copy when Excel has no alt.
 *
 * Usage: php scripts/backfill_store1_subtitles_from_excel.php
 */

declare(strict_types=1);

use App\Models\Product;
use Illuminate\Support\Facades\Schema;

require __DIR__.'/../vendor/autoload.php';
$app = require __DIR__.'/../bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

$detailsPath = dirname(__DIR__, 3).'/.qa-tmp/giftsflower-urls/products-details.json';
$packPath = dirname(__DIR__, 3).'/.qa-tmp/giftsflower-urls/flowers-import-pack.json';

if (! is_file($detailsPath)) {
    fwrite(STDERR, "Missing: {$detailsPath}\n");
    exit(1);
}

$details = json_decode((string) file_get_contents($detailsPath), true);
if (! is_array($details)) {
    fwrite(STDERR, "Invalid products-details JSON\n");
    exit(1);
}

$packProducts = [];
if (is_file($packPath)) {
    $pack = json_decode((string) file_get_contents($packPath), true);
    if (is_array($pack) && isset($pack['products']) && is_array($pack['products'])) {
        $packProducts = $pack['products'];
    }
}

$clean = static function (string $raw): string {
    $t = trim($raw);
    if ($t === '' || preg_match('/^[,.\s]+$/u', $t) === 1) {
        return '';
    }

    return mb_substr($t, 0, 200);
};

$bySku = [];
foreach ($details as $r) {
    if (! is_array($r)) {
        continue;
    }
    $sku = strtoupper(trim((string) ($r['sku'] ?? '')));
    if ($sku === '') {
        continue;
    }
    $alt = $clean((string) ($r['image_alt'] ?? ''));
    if ($alt === '') {
        continue;
    }
    $bySku[$sku] = $alt;
    $bySku['GF-'.$sku] = $alt;
    if (str_starts_with($sku, 'GF-')) {
        $bySku[substr($sku, 3)] = $alt;
    }
}

foreach ($packProducts as $r) {
    if (! is_array($r)) {
        continue;
    }
    $sku = strtoupper(trim((string) ($r['sku'] ?? '')));
    if ($sku === '') {
        continue;
    }
    $sub = $clean((string) ($r['subtitle'] ?? $r['subtitle_ar'] ?? ''));
    if ($sub === '') {
        continue;
    }
    if (! isset($bySku[$sku])) {
        $bySku[$sku] = $sub;
        if (str_starts_with($sku, 'GF-')) {
            $bySku[substr($sku, 3)] = $sub;
        } else {
            $bySku['GF-'.$sku] = $sub;
        }
    }
}

if (! Schema::hasColumn('products', 'subtitle')) {
    fwrite(STDERR, "products.subtitle column missing\n");
    exit(1);
}

$hasAr = Schema::hasColumn('products', 'subtitle_ar');
$storeId = 'store-1';

$products = Product::withoutGlobalScope('store')
    ->where('store_id', $storeId)
    ->where(function ($q) {
        $q->whereNull('status')->orWhere('status', '!=', 'archived');
    })
    ->get(['id', 'sku', 'subtitle', 'subtitle_ar']);

$cleanedJunk = 0;
$filled = 0;
$normalized = 0;
$stillEmpty = 0;

foreach ($products as $product) {
    $raw = (string) ($product->subtitle ?? '');
    $current = $clean($raw);
    $sku = strtoupper(trim((string) $product->sku));
    $bare = str_starts_with($sku, 'GF-') ? substr($sku, 3) : $sku;
    $fromExcel = $bySku[$sku] ?? $bySku[$bare] ?? '';

    if ($current !== '') {
        $payload = ['subtitle' => $current];
        if ($hasAr) {
            $payload['subtitle_ar'] = $current;
        }
        if ($raw !== $current || ($hasAr && (string) ($product->subtitle_ar ?? '') !== $current)) {
            $product->fill($payload)->save();
            $normalized++;
        }
        continue;
    }

    if ($fromExcel !== '') {
        $payload = ['subtitle' => $fromExcel];
        if ($hasAr) {
            $payload['subtitle_ar'] = $fromExcel;
        }
        $product->fill($payload)->save();
        $filled++;
        if ($raw !== '') {
            $cleanedJunk++;
        }
        continue;
    }

    if ($raw !== '') {
        $payload = ['subtitle' => null];
        if ($hasAr) {
            $payload['subtitle_ar'] = null;
        }
        $product->fill($payload)->save();
        $cleanedJunk++;
    }
    $stillEmpty++;
}

echo json_encode([
    'store_id' => $storeId,
    'products' => $products->count(),
    'excel_alt_keys' => count($bySku),
    'filled_from_excel' => $filled,
    'cleaned_junk' => $cleanedJunk,
    'normalized_existing' => $normalized,
    'still_empty_no_excel_alt' => $stillEmpty,
], JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT), PHP_EOL;
