<?php
/**
 * Theme switch media keep — plain PHP twin of App\Support\ThemeMediaCarryOver
 * for Hostinger router.php (flowers + dual path). ALL merchants / store_id.
 */

declare(strict_types=1);

if (! function_exists('souq_theme_media_is_usable_url')) {
    function souq_theme_media_is_usable_url(string $url): bool
    {
        $url = trim($url);
        if ($url === '' || strlen($url) < 4) {
            return false;
        }
        if (str_contains($url, 'souq-placeholder')) {
            return false;
        }
        if (str_contains($url, '/images/souq-selia/')) {
            return false;
        }

        if (preg_match('#^(data:|javascript:)#i', $url)) {
            return false;
        }

        return (bool) preg_match('#^(/|https?://)#i', $url);
    }
}

if (! function_exists('souq_theme_media_image_key')) {
    function souq_theme_media_image_key(string $key): bool
    {
        $lk = strtolower(preg_replace('/[^a-z0-9_]/i', '', $key) ?? $key);
        static $keys = [
            'image', 'imageurl', 'image_url', 'src', 'url',
            'desktopimage', 'mobileimage', 'desktop_image', 'mobile_image',
            'banner1image', 'banner2image', 'bannerimage', 'banner_image', 'banner_image_url',
            'logo', 'logourl', 'logo_url', 'logodark', 'logolight', 'logo_dark', 'logo_light',
            'favicon', 'faviconurl', 'favicon_url',
            'backgroundimage', 'background_image', 'bgimage', 'bg_image',
            'poster', 'thumbnail', 'thumbnailurl', 'thumbnail_url',
            'cover', 'coverimage', 'cover_image',
        ];
        if (in_array($lk, $keys, true)) {
            return true;
        }

        return str_ends_with($lk, 'image') || str_ends_with($lk, 'imageurl');
    }
}

if (! function_exists('souq_theme_media_collect_urls')) {
    /**
     * @param  array<string, mixed>  $node
     * @param  list<string>  $into
     */
    function souq_theme_media_collect_urls(array $node, array &$into, int $depth = 0): void
    {
        if ($depth > 10) {
            return;
        }
        foreach ($node as $key => $value) {
            if (is_array($value)) {
                souq_theme_media_collect_urls($value, $into, $depth + 1);
                continue;
            }
            if (! is_string($value) || ! souq_theme_media_image_key((string) $key)) {
                continue;
            }
            $url = trim($value);
            if (souq_theme_media_is_usable_url($url)) {
                $into[] = $url;
            }
        }
    }
}

if (! function_exists('souq_theme_media_fill_empty')) {
    /**
     * @param  array<string, mixed>  $node
     * @param  list<string>  $pool
     * @return array<string, mixed>
     */
    function souq_theme_media_fill_empty(array $node, array $pool, int &$cursor, int $depth = 0): array
    {
        if ($depth > 10 || $pool === []) {
            return $node;
        }
        foreach ($node as $key => $value) {
            if (is_array($value)) {
                $node[$key] = souq_theme_media_fill_empty($value, $pool, $cursor, $depth + 1);
                continue;
            }
            if (! is_string($value) && $value !== null) {
                continue;
            }
            if (! souq_theme_media_image_key((string) $key)) {
                continue;
            }
            $current = trim((string) $value);
            if (souq_theme_media_is_usable_url($current)) {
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
}

if (! function_exists('souq_theme_media_fill_categories_pdo')) {
    /**
     * @param  array<string, mixed>  $settings
     * @return array<string, mixed>
     */
    function souq_theme_media_fill_categories_pdo(PDO $pdo, array $settings, string $storeId): array
    {
        if ($storeId === '') {
            return $settings;
        }
        try {
            $st = $pdo->prepare(
                'SELECT id, name, name_ar, slug, image_url FROM categories
                 WHERE store_id = ? AND (is_active = 1 OR is_active IS NULL)
                 ORDER BY sort_order ASC, name ASC LIMIT 24'
            );
            $st->execute([$storeId]);
            $rows = $st->fetchAll(PDO::FETCH_ASSOC) ?: [];
        } catch (Throwable $e) {
            return $settings;
        }
        if ($rows === []) {
            return $settings;
        }

        $catalog = [];
        foreach ($rows as $row) {
            $img = trim((string) ($row['image_url'] ?? ''));
            $catalog[] = [
                'id' => (string) $row['id'],
                'slug' => (string) ($row['slug'] ?? $row['id']),
                'nameEn' => (string) ($row['name'] ?? ''),
                'nameAr' => (string) (($row['name_ar'] ?? '') !== '' ? $row['name_ar'] : ($row['name'] ?? '')),
                'image' => $img,
                'imageUrl' => $img,
                'linkUrl' => ! empty($row['slug'])
                    ? '/category/'.rawurlencode((string) $row['slug'])
                    : '/category/'.rawurlencode((string) $row['id']),
            ];
        }

        $merge = static function (array $block) use ($catalog): array {
            $items = is_array($block['items'] ?? null) ? $block['items'] : [];
            if ($items === []) {
                $block['items'] = array_map(static function (array $c): array {
                    return [
                        'id' => $c['id'],
                        'slug' => $c['slug'],
                        'nameEn' => $c['nameEn'],
                        'nameAr' => $c['nameAr'],
                        'title' => ['en' => $c['nameEn'], 'ar' => $c['nameAr']],
                        'image' => $c['image'],
                        'imageUrl' => $c['imageUrl'],
                        'enabled' => true,
                        'active' => true,
                        'linkUrl' => $c['linkUrl'],
                    ];
                }, $catalog);

                return $block;
            }
            foreach ($items as $i => $item) {
                if (! is_array($item) || ! isset($catalog[$i])) {
                    continue;
                }
                $cat = $catalog[$i];
                $img = trim((string) ($item['image'] ?? $item['imageUrl'] ?? $item['image_url'] ?? ''));
                if (! souq_theme_media_is_usable_url($img) && souq_theme_media_is_usable_url((string) $cat['image'])) {
                    $items[$i]['image'] = $cat['image'];
                    $items[$i]['imageUrl'] = $cat['image'];
                    $items[$i]['image_url'] = $cat['image'];
                }
            }
            $block['items'] = $items;

            return $block;
        };

        if (isset($settings['featuredCategories']) && is_array($settings['featuredCategories'])) {
            $settings['featuredCategories'] = $merge($settings['featuredCategories']);
        } elseif (! isset($settings['featuredCategories'])) {
            $settings['featuredCategories'] = $merge(['enabled' => true, 'items' => []]);
        }
        if (isset($settings['categories']) && is_array($settings['categories'])) {
            $settings['categories'] = $merge($settings['categories']);
        }

        return $settings;
    }
}

if (! function_exists('souq_theme_media_carry_over')) {
    /**
     * @param  array<string, mixed>  $target
     * @param  array<string, mixed>  $source
     * @return array<string, mixed>
     */
    function souq_theme_media_carry_over(PDO $pdo, array $target, array $source, string $storeId): array
    {
        unset($source['by_theme'], $source['draft'], $source['builder'], $source['globalStyles']);
        unset($target['by_theme'], $target['draft'], $target['builder'], $target['globalStyles']);

        $pool = [];
        souq_theme_media_collect_urls($source, $pool);
        $pool = array_values(array_unique(array_filter($pool, 'souq_theme_media_is_usable_url')));
        if ($pool !== []) {
            $cursor = 0;
            $target = souq_theme_media_fill_empty($target, $pool, $cursor);
        }

        return souq_theme_media_fill_categories_pdo($pdo, $target, $storeId);
    }
}
