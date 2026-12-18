<?php
/**
 * Restore empty product image_url from known Makkah Fresh Flowers catalog paths.
 * Never invents Unsplash/stock — only prior seed / hadaya / Salla CDN paths.
 * Only fills when image_url is null/empty; never overwrites merchant uploads.
 */
declare(strict_types=1);

if (!function_exists('souq_repair_empty_product_images')) {
    /**
     * @return array{updated:int,activated:int}
     */
    function souq_repair_empty_product_images(PDO $pdo, string $storeId = 'store-1'): array
    {
        $storeId = trim($storeId);
        if ($storeId === '') {
            return ['updated' => 0, 'activated' => 0];
        }

        // Real catalog map (id => image) — store-1 flowers / gifts only.
        $map = [
            'cake-1' => 'https://cdn.salla.sa/form-builder/iN2hGSe4EYU7Jl2Jt6U5uk9swZaHsPbJnnqpNpac.png',
            'cake-2' => 'https://cdn.salla.sa/form-builder/JnIWUYX47T9XyXPQlFx76ihWwhqD2N3xXKcYBMbh.png',
            'cake-3' => '/images/hadaya_luxury_velvet_cake_1791218716453.jpg',
            'cake-4' => 'https://cdn.files.salla.network/other/246985580/526058e5-3543-4d24-b93f-1ced5ca0d974-original.webp',
            'choc-1' => 'https://cdn.salla.sa/form-builder/vXd8gFVPfRavCrvqEUF68BHdHHn8pqj3mMglFTIt.png',
            'choc-2' => 'https://cdn.salla.sa/form-builder/JEDxluyY7LbYdo5So7sLrPqqupntM3LUhIxV3gXD.png',
            'choc-3' => 'https://cdn.salla.sa/form-builder/qk6gpVW76xoVeFb6kZrmFFGOFOXQ4q8JalQmKw0R.png',
            'choc-4' => '/images/hadaya_luxury_gift_set_1791216170853.jpg',
            'cof-1' => 'https://cdn.salla.sa/form-builder/2fomvXwpTYOOx8h3JMZGP3r5dnXelUxxIUDuzepj.png',
            'cof-2' => '/images/hadaya_luxury_gift_noir_1791218956267.jpg',
            'cof-3' => 'https://cdn.files.salla.network/other/246985580/1b671cbc-3ffd-423d-97b8-f51660a118a4-original.webp',
            'cof-4' => '/images/hadaya_luxury_gift_noir_1791218956267.jpg',
            'vase-1' => 'https://cdn.salla.sa/form-builder/vMIFvv8ErCIt8W4npNMOB0Oj6Secf5lLWWByluvd.png',
            'vase-2' => '/images/hadaya_white_orchid_penthouse_1791218732789.jpg',
            'vase-3' => '/images/hadaya_white_orchid_penthouse_1791218732789.jpg',
            'vase-4' => '/images/hadaya_pink_peonies_1791216156090.jpg',
            'disc-1' => '/images/hadaya_red_roses_bouquet_1791276749666.jpg',
            'disc-2' => '/images/hadaya_white_roses_bouquet_1791276726730.jpg',
            'disc-3' => '/images/hadaya_pink_peonies_1791216156090.jpg',
            'disc-4' => 'https://cdn.salla.sa/form-builder/tWCbNfZyZC271qgyhdROpC6ZdS6rCXbqmtvPD8hx.png',
            'disc-5' => '/images/hadaya_luxury_gift_noir_1791218956267.jpg',
            'nat-1' => '/images/hadaya_red_roses_bouquet_1791276749666.jpg',
            'nat-2' => '/images/hadaya_pink_peonies_1791216156090.jpg',
            'nat-3' => '/images/hadaya_white_roses_bouquet_1791276726730.jpg',
            'nat-4' => 'https://cdn.salla.sa/form-builder/Y0Yt8LLfhRt46ljjaZjTaANumrZvYodYnv5CGQ7o.png',
            'maw-1' => 'https://cdn.files.salla.network/products/246985580/539625c7-703f-4c13-aa4c-24d982e20865-original.webp',
            'maw-2' => '/images/hadaya_luxury_gift_noir_1791218956267.jpg',
            'new-1' => 'https://cdn.salla.sa/form-builder/h7hTylc4cMiriSfxe2sGsX0mL5Sc7akjxHAAUqHp.png',
            'new-2' => '/images/hadaya_pink_peonies_1791216156090.jpg',
            'grad-1' => 'https://cdn.salla.sa/form-builder/unEMJIoOHLnWigTn0DpvQZbQMxNjU4QgVOT2BdUM.png',
            'grad-2' => '/images/hadaya_luxury_gift_set_1791216170853.jpg',
            'men-gift-1' => '/images/hadaya_men_luxury_gift_1791219799100.jpg',
            'women-gift-1' => '/images/hadaya_women_luxury_gift_zedaan.webp',
            'wm-peony-05' => '/images/hadaya_pink_peonies_1791216156090.jpg',
            'wm-val-06' => '/images/hadaya_red_roses_bouquet_1791276749666.jpg',
            'wm-lily-02' => '/images/hadaya_white_roses_bouquet_1791276726730.jpg',
            'wm-vip-03' => '/images/hadaya_luxury_gift_set_1791216170853.jpg',
        ];

        $driver = '';
        try {
            $driver = strtolower((string) $pdo->getAttribute(PDO::ATTR_DRIVER_NAME));
        } catch (Throwable) {
            $driver = 'mysql';
        }
        $nowExpr = $driver === 'sqlite' ? "datetime('now')" : 'NOW()';

        $updated = 0;
        $activated = 0;

        $sel = $pdo->prepare(
            'SELECT id, status, is_active, image_url FROM products WHERE store_id = ? AND id = ? LIMIT 1'
        );
        $updImg = $pdo->prepare(
            "UPDATE products SET image_url = ?, gallery_urls = ?, updated_at = {$nowExpr}
             WHERE store_id = ? AND id = ? AND (image_url IS NULL OR image_url = '')"
        );
        $updActive = $pdo->prepare(
            "UPDATE products SET status = 'active', is_active = 1, updated_at = {$nowExpr}
             WHERE store_id = ? AND id = ?
               AND (is_active = 0 OR is_active IS NULL OR status IS NULL OR status IN ('draft','inactive','disabled'))
               AND image_url IS NOT NULL AND image_url <> ''"
        );

        foreach ($map as $id => $image) {
            try {
                $sel->execute([$storeId, $id]);
                $row = $sel->fetch(PDO::FETCH_ASSOC);
                if (!$row) {
                    continue;
                }
                $cur = trim((string) ($row['image_url'] ?? ''));
                if ($cur === '') {
                    $gallery = json_encode([$image], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
                    $updImg->execute([$image, $gallery, $storeId, $id]);
                    if ($updImg->rowCount() > 0) {
                        $updated++;
                    }
                }
                // Restore visibility for catalog rows that lost images and fell to draft.
                $updActive->execute([$storeId, $id]);
                if ($updActive->rowCount() > 0) {
                    $activated++;
                }
            } catch (Throwable) {
                /* skip one row — never break catalog GET */
            }
        }

        return ['updated' => $updated, 'activated' => $activated];
    }
}
