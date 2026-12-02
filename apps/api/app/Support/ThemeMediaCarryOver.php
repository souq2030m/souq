<?php

namespace App\Support;

use App\Models\Category;
use Illuminate\Support\Facades\Schema;

/**
 * Theme switch media keep — ALL merchants (new + old), every store_id.
 *
 * Products already follow MySQL catalog. Banners / hero / featured-category
 * images live in theme settings — on switch, fill empty slots from the
 * previous theme (and from categories.image_url) without wiping catalog.
 */
final class ThemeMediaCarryOver
{
    private const IMAGE_KEYS = [
        'image', 'imageurl', 'image_url', 'src', 'url',
        'desktopimage', 'mobileimage', 'desktop_image', 'mobile_image',
        'banner1image', 'banner2image', 'bannerimage', 'banner_image', 'banner_image_url',
        'logo', 'logourl', 'logo_url', 'logodark', 'logolight', 'logo_dark', 'logo_light',
        'favicon', 'faviconurl', 'favicon_url',
        'backgroundimage', 'background_image', 'bgimage', 'bg_image',
        'poster', 'thumbnail', 'thumbnailurl', 'thumbnail_url',
        'cover', 'coverimage', 'cover_image',
    ];

    /**
     * @param  array<string, mixed>  $target  Settings for the theme being activated
     * @param  array<string, mixed>  $source  Previous theme root settings (pre-archive)
     * @return array<string, mixed>
     */
    public static function apply(array $target, array $source, string $storeId): array
    {
        unset($source['by_theme'], $source['draft'], $source['builder'], $source['globalStyles']);
        unset($target['by_theme'], $target['draft'], $target['builder'], $target['globalStyles']);

        $pool = [];
        self::collectUrls($source, $pool);
        $pool = array_values(array_unique(array_filter($pool, [self::class, 'isUsableMerchantUrl'])));

        if ($pool !== []) {
            $cursor = 0;
            $target = self::fillEmptyImageSlots($target, $pool, $cursor);
        }

        return self::fillFeaturedCategoriesFromCatalog($target, $storeId);
    }

    /**
     * Prefer live categories.image_url (same store_id) for featured / category rails.
     *
     * @param  array<string, mixed>  $settings
     * @return array<string, mixed>
     */
    public static function fillFeaturedCategoriesFromCatalog(array $settings, string $storeId): array
    {
        if ($storeId === '' || ! Schema::hasTable('categories')) {
            return $settings;
        }

        $rows = Category::query()
            ->withoutGlobalScope('store')
            ->where('store_id', $storeId)
            ->where(function ($q) {
                $q->where('is_active', true)->orWhereNull('is_active');
            })
            ->orderBy('sort_order')
            ->orderBy('name')
            ->limit(24)
            ->get(['id', 'name', 'name_ar', 'slug', 'image_url']);

        if ($rows->isEmpty()) {
            return $settings;
        }

        $catalogItems = [];
        foreach ($rows as $row) {
            $img = trim((string) ($row->image_url ?? ''));
            $catalogItems[] = [
                'id' => (string) $row->id,
                'slug' => (string) ($row->slug ?? $row->id),
                'name' => (string) ($row->name ?? ''),
                'nameEn' => (string) ($row->name ?? ''),
                'nameAr' => (string) ($row->name_ar ?: ($row->name ?? '')),
                'title' => [
                    'en' => (string) ($row->name ?? ''),
                    'ar' => (string) ($row->name_ar ?: ($row->name ?? '')),
                ],
                'image' => $img,
                'imageUrl' => $img,
                'image_url' => $img,
                'linkUrl' => $row->slug
                    ? '/category/'.rawurlencode((string) $row->slug)
                    : '/category/'.rawurlencode((string) $row->id),
                'enabled' => true,
                'active' => true,
            ];
        }

        if (isset($settings['featuredCategories']) && is_array($settings['featuredCategories'])) {
            $settings['featuredCategories'] = self::mergeCategoryBlock(
                $settings['featuredCategories'],
                $catalogItems
            );
        } elseif (! isset($settings['featuredCategories'])) {
            $settings['featuredCategories'] = [
                'enabled' => true,
                'items' => array_map(static function (array $item): array {
                    return [
                        'id' => $item['id'],
                        'slug' => $item['slug'],
                        'title' => $item['title'],
                        'nameEn' => $item['nameEn'],
                        'nameAr' => $item['nameAr'],
                        'image' => $item['image'],
                        'imageUrl' => $item['imageUrl'],
                        'enabled' => true,
                        'active' => true,
                        'linkUrl' => $item['linkUrl'],
                    ];
                }, $catalogItems),
            ];
        }

        if (isset($settings['categories']) && is_array($settings['categories'])) {
            $settings['categories'] = self::mergeCategoryBlock($settings['categories'], $catalogItems);
        }

        return $settings;
    }

    /**
     * @param  array<string, mixed>  $block
     * @param  list<array<string, mixed>>  $catalogItems
     * @return array<string, mixed>
     */
    private static function mergeCategoryBlock(array $block, array $catalogItems): array
    {
        $items = is_array($block['items'] ?? null) ? $block['items'] : [];
        if ($items === []) {
            $block['items'] = array_map(static function (array $item): array {
                return [
                    'id' => $item['id'],
                    'slug' => $item['slug'],
                    'title' => $item['title'],
                    'nameEn' => $item['nameEn'],
                    'nameAr' => $item['nameAr'],
                    'image' => $item['image'],
                    'imageUrl' => $item['imageUrl'],
                    'enabled' => true,
                    'active' => true,
                    'linkUrl' => $item['linkUrl'],
                ];
            }, $catalogItems);

            return $block;
        }

        foreach ($items as $i => $item) {
            if (! is_array($item)) {
                continue;
            }
            $cat = $catalogItems[$i] ?? null;
            if (! $cat) {
                break;
            }
            $img = trim((string) ($item['image'] ?? $item['imageUrl'] ?? $item['image_url'] ?? ''));
            if (! self::isUsableMerchantUrl($img) && self::isUsableMerchantUrl((string) $cat['image'])) {
                $items[$i]['image'] = $cat['image'];
                $items[$i]['imageUrl'] = $cat['image'];
                $items[$i]['image_url'] = $cat['image'];
            }
            if (empty($item['id']) || str_starts_with((string) $item['id'], 'cat_')) {
                $items[$i]['id'] = $cat['id'];
                $items[$i]['slug'] = $cat['slug'];
            }
        }
        $block['items'] = $items;

        return $block;
    }

    /**
     * @param  array<string, mixed>  $node
     * @param  list<string>  $into
     */
    private static function collectUrls(array $node, array &$into, int $depth = 0): void
    {
        if ($depth > 10) {
            return;
        }
        foreach ($node as $key => $value) {
            if (is_array($value)) {
                self::collectUrls($value, $into, $depth + 1);

                continue;
            }
            if (! is_string($value)) {
                continue;
            }
            $lk = strtolower(preg_replace('/[^a-z0-9_]/i', '', (string) $key) ?? (string) $key);
            if (! in_array($lk, self::IMAGE_KEYS, true) && ! str_ends_with($lk, 'image') && ! str_ends_with($lk, 'imageurl')) {
                continue;
            }
            $url = trim($value);
            if (self::isUsableMerchantUrl($url)) {
                $into[] = $url;
            }
        }
    }

    /**
     * @param  array<string, mixed>  $node
     * @param  list<string>  $pool
     * @return array<string, mixed>
     */
    private static function fillEmptyImageSlots(array $node, array $pool, int &$cursor, int $depth = 0): array
    {
        if ($depth > 10 || $pool === []) {
            return $node;
        }
        foreach ($node as $key => $value) {
            if (is_array($value)) {
                $node[$key] = self::fillEmptyImageSlots($value, $pool, $cursor, $depth + 1);

                continue;
            }
            if (! is_string($value) && $value !== null) {
                continue;
            }
            $lk = strtolower(preg_replace('/[^a-z0-9_]/i', '', (string) $key) ?? (string) $key);
            if (! in_array($lk, self::IMAGE_KEYS, true) && ! str_ends_with($lk, 'image') && ! str_ends_with($lk, 'imageurl')) {
                continue;
            }
            $current = trim((string) $value);
            if (self::isUsableMerchantUrl($current)) {
                continue;
            }
            if ($cursor >= count($pool)) {
                break;
            }
            $node[$key] = $pool[$cursor];
            $cursor++;
        }

        return $node;
    }

    public static function isUsableMerchantUrl(string $url): bool
    {
        $url = trim($url);
        if ($url === '' || strlen($url) < 4) {
            return false;
        }
        // Pack defaults (not merchant media) — allow carry to fill these slots
        if (str_contains($url, 'souq-placeholder')) {
            return false;
        }
        if (str_contains($url, '/images/souq-selia/')) {
            return false;
        }
        if (preg_match('#^(data:|javascript:)#i', $url)) {
            return false;
        }
        // Relative store/theme media or absolute CDN / same-host uploads
        if (preg_match('#^(/|https?://)#i', $url)) {
            return true;
        }

        return false;
    }
}
