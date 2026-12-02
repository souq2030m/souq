<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\SeoConfig;
use App\Models\Store;
use App\Models\StoreSetting;
use App\Models\StoreTheme;
use App\Models\ThemeCatalog;
use App\Models\ThemeGlobalStyle;
use App\Models\ThemePage;
use App\Services\Theme\ThemeEntitlementService;
use App\Support\DefaultTheme;
use App\Support\ThemeCache;
use App\Support\ThemeMediaCarryOver;
use App\Support\ThemePageSeo;
use App\Support\ThemeSettingsGuard;
use App\Support\ThemeVisitorGate;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class StoreThemeController extends Controller
{
    use ResolvesStoreId;

    /**
     * List themes in catalog — price-first, unlock via plan / purchase / master grant (CT-3).
     */
    public function catalog(Request $request): JsonResponse
    {
        $query = ThemeCatalog::query()->orderBy('is_default', 'desc');
        if (Schema::hasColumn('themes_catalog', 'is_active')) {
            $query->where(function ($q) {
                $q->where('is_active', true)->orWhereNull('is_active');
            });
        }
        $themes = $query->get();

        $storeId = $request->attributes->get('store_id')
            ?? $request->header('X-Store-Id')
            ?? $request->query('store_id');

        if (is_string($storeId) && trim($storeId) !== '') {
            $canonical = $this->canonicalStoreId($storeId);
            $store = Store::query()->find($canonical);
            if ($store) {
                $svc = app(ThemeEntitlementService::class);

                return response()->json([
                    'success' => true,
                    'data' => $svc->annotateCatalog($store, $themes),
                    'store_id' => $store->id,
                    'plan_code' => \App\Support\Plans::effectiveCode($store),
                ]);
            }
        }

        // No store context — raw catalog (Master / preview)
        return response()->json([
            'success' => true,
            'data' => $themes,
        ]);
    }

    /**
     * Get theme settings for store.
     */
    public function show(Request $request, ?string $storeId = null): JsonResponse
    {
        $id = $this->themeStoreId($request, $storeId);
        if ($id instanceof JsonResponse) {
            return $id;
        }

        $storeTheme = StoreTheme::withoutGlobalScope('store')
            ->with('theme')
            ->where('store_id', $id)
            ->first();

        if (! $storeTheme) {
            $store = Store::query()->find($id);
            if ($store) {
                $storeTheme = DefaultTheme::assignToStore($store, true);
                $storeTheme->load('theme');
            }
        }

        if (! $storeTheme) {
            return response()->json([
                'success' => true,
                'data' => null,
                'store_id' => $id,
            ]);
        }

        $payload = $storeTheme->toArray();
        $settings = is_array($payload['settings'] ?? null) ? $payload['settings'] : [];
        $draft = is_array($settings['draft'] ?? null) ? $settings['draft'] : [];
        $payload['settings'] = $this->mergeThemeSettings($settings, $draft);

        return response()->json([
            'success' => true,
            'data' => $payload,
            'store_id' => $id,
        ]);
    }

    /**
     * Update active theme, homepage style, and theme settings.
     */
    public function update(Request $request, ?string $storeId = null): JsonResponse
    {
        $id = $this->themeStoreId($request, $storeId);
        if ($id instanceof JsonResponse) {
            return $id;
        }

        $data = $request->validate([
            'theme_id' => ['sometimes', 'string', 'max:64'],
            'homepage_style' => ['nullable', 'string', 'max:255'],
            'settings' => ['sometimes', 'array'],
            'publish' => ['sometimes', 'boolean'],
        ]);

        $storeTheme = StoreTheme::withoutGlobalScope('store')
            ->firstOrNew(['store_id' => $id]);

        $oldThemeId = $storeTheme->exists ? $storeTheme->theme_id : null;
        $newThemeId = $data['theme_id'] ?? $oldThemeId ?? DefaultTheme::CATALOG_ID;

        // CT-3/CT-5: activating a theme requires entitlement (also on first create)
        if (isset($data['theme_id']) && $newThemeId && (string) $newThemeId !== (string) ($oldThemeId ?? '')) {
            $store = Store::query()->find($id);
            if ($store && Schema::hasTable('store_theme_entitlements')) {
                $svc = app(ThemeEntitlementService::class);
                if (! $svc->isUnlocked($store, (string) $newThemeId)) {
                    $themeRow = ThemeCatalog::query()->find($newThemeId);
                    $price = $themeRow?->price_sar;

                    return response()->json([
                        'success' => false,
                        'message' => 'Theme locked for this store. Upgrade plan or purchase to unlock.',
                        'message_ar' => 'هذا القالب مقفل لهذا المتجر. قم بترقية الباقة أو شراء القالب لفتحه.',
                        'theme_id' => $newThemeId,
                        'price_sar' => $price !== null ? (int) $price : null,
                        'currency' => 'SAR',
                        'lock_reason' => ($price && (int) $price > 0) ? 'purchase_required' : 'upgrade_plan',
                        'store_id' => $id,
                    ], 403);
                }
            }
        }

        if (! $storeTheme->exists) {
            $storeTheme->id = $this->newId('sth');
            $storeTheme->store_id = $id;
            $storeTheme->theme_id = $newThemeId;
        }

        $existing = is_array($storeTheme->settings) ? $storeTheme->settings : [];
        if (! isset($existing['by_theme']) || ! is_array($existing['by_theme'])) {
            $existing['by_theme'] = [];
        }

        // Theme switch = settings archive only. Never delete products/orders/customers/categories.
        // Preserve current settings for oldThemeId before switching
        $carrySource = [];
        $isThemeSwitch = $oldThemeId && $newThemeId && (string) $newThemeId !== (string) $oldThemeId;
        if ($oldThemeId && ! empty($existing)) {
            $currentRoot = $existing;
            unset($currentRoot['by_theme'], $currentRoot['draft'], $currentRoot['builder']);
            if (! empty($currentRoot)) {
                $carrySource = $currentRoot;
                $existing['by_theme'][$oldThemeId] = array_merge(
                    $existing['by_theme'][$oldThemeId] ?? [],
                    $currentRoot
                );
            }
        }

        if (array_key_exists('homepage_style', $data)) {
            $storeTheme->homepage_style = $data['homepage_style'];
        }

        if (isset($data['settings']) || $request->boolean('publish')) {
            $draft = is_array($existing['draft'] ?? null) ? $existing['draft'] : [];
            if (isset($data['settings'])) {
                $incoming = ThemeSettingsGuard::withoutLoginEmail($data['settings'], $id);
                unset($incoming['draft'], $incoming['by_theme'], $incoming['builder'], $incoming['globalStyles']);
                $draft = $this->mergeThemeSettings($draft, $incoming);
            }
            $existing['draft'] = $draft;
            if ($request->boolean('publish')) {
                $promoted = $draft;
                unset($promoted['draft'], $promoted['by_theme'], $promoted['builder']);
                $existing = $this->mergeThemeSettings($existing, $promoted);
                $existing['draft'] = $draft;
                $archive = [];
                foreach ($promoted as $key => $value) {
                    $archive[$key] = $existing[$key] ?? $value;
                }
                $existing['by_theme'][$newThemeId] = array_merge(
                    is_array($existing['by_theme'][$newThemeId] ?? null) ? $existing['by_theme'][$newThemeId] : [],
                    $archive
                );
                $existing['theme_published_at'] = now()->toIso8601String();
                Cache::forget(ThemeCache::themeKey($id));
                ThemePage::withoutGlobalScope('store')
                    ->where('store_id', $id)
                    ->pluck('slug')
                    ->each(function ($slug) use ($id) {
                        Cache::forget(ThemeCache::pageKey($id, (string) $slug));
                    });
            }
            $storeTheme->settings = $existing;
        } elseif ($isThemeSwitch && isset($existing['by_theme'][$newThemeId])) {
            // Theme switch: safely restore previously customized settings for the new theme
            $restored = $existing['by_theme'][$newThemeId];
            $storeTheme->settings = array_merge($existing, is_array($restored) ? $restored : []);
        } else {
            $storeTheme->settings = $existing;
        }

        // ALL merchants: on theme switch, carry banner/hero/category media into empty slots
        // + hydrate featured categories from this store's MySQL categories.image_url.
        if ($isThemeSwitch) {
            $switched = is_array($storeTheme->settings) ? $storeTheme->settings : [];
            $byTheme = is_array($switched['by_theme'] ?? null) ? $switched['by_theme'] : [];
            $draftKeep = is_array($switched['draft'] ?? null) ? $switched['draft'] : [];
            $builderKeep = $switched['builder'] ?? null;
            $root = $switched;
            unset($root['by_theme'], $root['draft'], $root['builder']);
            $root = ThemeMediaCarryOver::apply($root, $carrySource, $id);
            $root['by_theme'] = $byTheme;
            $root['draft'] = $draftKeep;
            if ($builderKeep !== null) {
                $root['builder'] = $builderKeep;
            }
            // Keep a copy under by_theme[new] so next restore still has media
            $archiveRoot = $root;
            unset($archiveRoot['by_theme'], $archiveRoot['draft'], $archiveRoot['builder']);
            $root['by_theme'][$newThemeId] = array_merge(
                is_array($root['by_theme'][$newThemeId] ?? null) ? $root['by_theme'][$newThemeId] : [],
                $archiveRoot
            );
            $storeTheme->settings = $root;
            Cache::forget(ThemeCache::themeKey($id));
        }

        $storeTheme->theme_id = $newThemeId;
        $savedSettings = is_array($storeTheme->settings) ? $storeTheme->settings : [];
        $storeTheme->settings = ThemeSettingsGuard::withoutLoginEmail($savedSettings, $id);
        $storeTheme->save();
        $storeTheme->load('theme');

        $payload = $storeTheme->toArray();
        $saved = is_array($payload['settings'] ?? null) ? $payload['settings'] : [];
        $savedDraft = is_array($saved['draft'] ?? null) ? $saved['draft'] : [];
        $payload['settings'] = $this->mergeThemeSettings($saved, $savedDraft);

        return response()->json([
            'success' => true,
            'data' => $payload,
            'message' => 'Theme settings updated successfully.',
            'store_id' => $id,
        ]);
    }

    /**
     * Get Visual Page Builder layout (blocks, typography, header settings).
     */
    public function getBuilderLayout(Request $request, ?string $storeId = null): JsonResponse
    {
        $id = $storeId ?? $this->requireStoreId($request);
        if ($id instanceof JsonResponse) {
            return $id;
        }

        $storeTheme = StoreTheme::withoutGlobalScope('store')
            ->where('store_id', $id)
            ->first();

        $themeSettings = is_array($storeTheme?->settings) ? $storeTheme->settings : [];
        $builderData = $this->normalizeBuilderSettings($themeSettings['builder'] ?? null);

        return response()->json([
            'success' => true,
            'data' => [
                'theme_id' => $storeTheme?->theme_id ?? DefaultTheme::CATALOG_ID,
                'homepage_style' => $storeTheme?->homepage_style,
                'blocks' => $builderData['draft_blocks'] ?? $builderData['published_blocks'] ?? [],
                'published_blocks' => $builderData['published_blocks'] ?? [],
                'seasonal_theme' => $builderData['seasonal_theme'] ?? null,
                'typography_settings' => $builderData['typography_settings'] ?? null,
                'header_settings' => $builderData['header_settings'] ?? null,
                'mobile_menu_icon' => $builderData['mobile_menu_icon'] ?? null,
                'updated_at' => $builderData['updated_at'] ?? $storeTheme?->updated_at,
            ],
            'store_id' => $id,
        ]);
    }

    /**
     * Save Visual Page Builder layout (supports draft and published modes).
     */
    public function saveBuilderLayout(Request $request, ?string $storeId = null): JsonResponse
    {
        $id = $storeId ?? $this->requireStoreId($request);
        if ($id instanceof JsonResponse) {
            return $id;
        }

        $data = $request->validate([
            'theme_id' => ['sometimes', 'string', 'max:64'],
            'blocks' => ['required', 'array'],
            'is_published' => ['sometimes', 'boolean'],
            'seasonal_theme' => ['nullable', 'array'],
            'typography_settings' => ['nullable', 'array'],
            'header_settings' => ['nullable', 'array'],
            'mobile_menu_icon' => ['nullable'],
        ]);

        $isPublished = (bool) ($data['is_published'] ?? false);

        $storeTheme = StoreTheme::withoutGlobalScope('store')
            ->firstOrNew(['store_id' => $id]);

        if (! $storeTheme->exists) {
            $storeTheme->id = $this->newId('sth');
            $storeTheme->store_id = $id;
            $storeTheme->theme_id = $data['theme_id'] ?? DefaultTheme::CATALOG_ID;
        }

        if (isset($data['theme_id'])) {
            $storeTheme->theme_id = $data['theme_id'];
        }

        $settings = is_array($storeTheme->settings) ? $storeTheme->settings : [];
        $builder = $this->normalizeBuilderSettings($settings['builder'] ?? null);

        // Save draft blocks
        $builder['draft_blocks'] = $data['blocks'];
        if (isset($data['seasonal_theme'])) {
            $builder['seasonal_theme'] = $data['seasonal_theme'];
        }
        if (isset($data['typography_settings'])) {
            $builder['typography_settings'] = $data['typography_settings'];
        }
        if (isset($data['header_settings'])) {
            $builder['header_settings'] = $data['header_settings'];
        }
        if (array_key_exists('mobile_menu_icon', $data)) {
            $builder['mobile_menu_icon'] = $data['mobile_menu_icon'];
        }
        $builder['updated_at'] = now()->toIso8601String();

        // If published, sync to published_blocks
        if ($isPublished) {
            $builder['published_blocks'] = $data['blocks'];
            $builder['published_at'] = now()->toIso8601String();
        }

        $settings['builder'] = $builder;
        $storeTheme->settings = $settings;
        $storeTheme->save();

        // Also persist in store_settings for cross-system accessibility
        $storeSetting = StoreSetting::withoutGlobalScope('store')
            ->firstOrNew(['store_id' => $id]);
        if (! $storeSetting->exists) {
            $storeSetting->id = $this->newId('sst');
            $storeSetting->store_id = $id;
        }
        $existingStoreSettings = is_array($storeSetting->settings) ? $storeSetting->settings : [];
        $existingStoreSettings['builder'] = $builder;
        $storeSetting->settings = $existingStoreSettings;
        $storeSetting->save();

        return response()->json([
            'success' => true,
            'data' => [
                'theme_id' => $storeTheme->theme_id,
                'is_published' => $isPublished,
                'blocks_count' => count($data['blocks']),
                'updated_at' => $builder['updated_at'],
            ],
            'message' => $isPublished
                ? 'Page builder layout published successfully to database.'
                : 'Page builder draft saved successfully.',
            'store_id' => $id,
        ]);
    }

    /**
     * Public storefront theme & layout endpoint (no auth required).
     */
    public function storefrontTheme(Request $request): JsonResponse
    {
        $storeId = $request->query('store_id')
            ?? $request->header('X-Store-Id');

        $store = null;
        if ($storeId) {
            $store = Store::query()->where('id', $storeId)->orWhere('slug', $storeId)->first();
        } else {
            $host = $request->getHost();
            $store = Store::query()->where('domain', $host)->first();
        }

        if (! $store) {
            return response()->json([
                'success' => false,
                'message' => 'Store not found.',
            ], 404);
        }

        $slug = $request->query('slug');
        if (is_string($slug) && trim($slug) !== '') {
            $slug = trim($slug);
            $cacheKey = ThemeCache::pageKey($store->id, $slug);
            $cached = Cache::get($cacheKey);
            if (is_array($cached)) {
                return response()->json($this->forVisitor($cached, $store, $request));
            }

            $page = ThemePage::withoutGlobalScope('store')
                ->where('store_id', $store->id)
                ->where('slug', $slug)
                ->where('status', 'published')
                ->first();

            if (! $page || $page->published_layout === null) {
                return response()->json([
                    'success' => false,
                    'message' => 'Page not found.',
                ], 404);
            }

            $seo = is_array($page->seo) ? $page->seo : [];
            $layout = is_array($page->published_layout) ? $page->published_layout : [];
            $origin = ThemePageSeo::originForStore((string) ($store->domain ?? ''), $request->getSchemeAndHttpHost());
            $host = ThemePageSeo::hostOf($origin);
            $slug = (string) $page->slug;
            $payload = [
                'success' => true,
                'store_id' => $store->id,
                'page' => [
                    'id' => $page->id,
                    'slug' => $slug,
                    'type' => $page->type,
                    'title_en' => $page->title_en,
                    'title_ar' => $page->title_ar,
                    'published_layout' => $layout,
                    'seo' => $seo,
                    'meta' => [
                        'en' => ThemePageSeo::publicMeta($seo, 'en', $origin, $slug, $host),
                        'ar' => ThemePageSeo::publicMeta($seo, 'ar', $origin, $slug, $host),
                    ],
                    'json_ld' => ThemePageSeo::jsonLd($layout, $store->id),
                    'header_mode' => $page->header_mode,
                    'footer_mode' => $page->footer_mode,
                    'status' => $page->status,
                    'published_at' => $page->published_at,
                ],
                'footer' => ($page->footer_mode ?: 'global') === 'global'
                    ? $this->publishedFooter($store->id)
                    : null,
            ];
            Cache::put($cacheKey, $payload, now()->addHour());

            return response()->json($this->forVisitor($payload, $store, $request));
        }

        $storeTheme = StoreTheme::withoutGlobalScope('store')
            ->with('theme')
            ->where('store_id', $store->id)
            ->first();

        $themeSettings = is_array($storeTheme?->settings) ? $storeTheme->settings : [];
        unset($themeSettings['draft']);
        $builder = $this->normalizeBuilderSettings($themeSettings['builder'] ?? null);
        unset($builder['draft_blocks']);
        $themeSettings['builder'] = $builder;
        $publishedBlocks = $builder['published_blocks'] ?? [];

        return response()->json([
            'success' => true,
            'store' => [
                'id' => $store->id,
                'name' => $store->name,
                'slug' => $store->slug,
                'domain' => $store->domain,
                'logo' => $store->logo,
                'accent_color' => $store->accent_color,
                'currency' => $store->currency,
                'locale' => $store->locale,
                'text_direction' => $store->text_direction,
            ],
            'theme' => [
                'theme_id' => $storeTheme?->theme_id ?? DefaultTheme::CATALOG_ID,
                'name' => $storeTheme?->theme?->name ?? 'Default Theme',
                'homepage_style' => $storeTheme?->homepage_style,
                'settings' => $themeSettings,
                'blocks' => $publishedBlocks,
                'seasonal_theme' => $builder['seasonal_theme'] ?? null,
                'typography_settings' => $builder['typography_settings'] ?? null,
                'header_settings' => $builder['header_settings'] ?? null,
                'tokens' => $this->publishedGlobalStyles($store->id),
                'paintPageBackground' => false,
            ],
        ]);
    }

    /**
     * Keep the other language when a save sends only one side of a bilingual object.
     * Lists replace. Associative maps merge.
     *
     * @param  array<string, mixed>  $base
     * @param  array<string, mixed>  $incoming
     * @return array<string, mixed>
     */
    private function mergeThemeSettings(array $base, array $incoming): array
    {
        foreach ($incoming as $key => $value) {
            if (in_array($key, ['draft', 'by_theme', 'builder'], true)) {
                continue;
            }
            $previous = $base[$key] ?? null;
            if (is_array($value) && is_array($previous) && ! array_is_list($value) && ! array_is_list($previous)) {
                $base[$key] = $this->mergeThemeSettings($previous, $value);
                continue;
            }
            $base[$key] = $value;
        }

        return $base;
    }

    private function themeStoreId(Request $request, ?string $urlStoreId): string|JsonResponse
    {
        $actor = $request->attributes->get('store_id');
        $portal = $request->attributes->get('portal');
        $url = is_string($urlStoreId) && trim($urlStoreId) !== '' ? $urlStoreId : null;

        if ($portal === 'master' && (! is_string($actor) || trim($actor) === '')) {
            if ($url === null) {
                return response()->json(['message' => 'Store id is required.'], 400);
            }

            return $this->canonicalStoreId($url);
        }

        if (! is_string($actor) || trim($actor) === '') {
            return $url !== null ? $this->canonicalStoreId($url) : $this->requireStoreId($request);
        }

        $actorId = $this->canonicalStoreId($actor);
        if ($url !== null && $this->canonicalStoreId($url) !== $actorId) {
            return response()->json(['message' => 'Access denied to this store.'], 403);
        }

        return $actorId;
    }

    public function showGlobalStyles(Request $request, ?string $storeId = null): JsonResponse
    {
        $id = $this->themeStoreId($request, $storeId);
        if ($id instanceof JsonResponse) {
            return $id;
        }

        $row = ThemeGlobalStyle::withoutGlobalScope('store')->where('store_id', $id)->first();
        $styles = is_array($row?->styles) ? $row->styles : [];
        $draft = is_array($styles['draft'] ?? null) ? $styles['draft'] : [];

        return response()->json([
            'success' => true,
            'store_id' => $id,
            'data' => $this->mergeThemeSettings($styles, $draft),
            'paintPageBackground' => false,
        ]);
    }

    public function updateGlobalStyles(Request $request, ?string $storeId = null): JsonResponse
    {
        $id = $this->themeStoreId($request, $storeId);
        if ($id instanceof JsonResponse) {
            return $id;
        }

        $row = ThemeGlobalStyle::withoutGlobalScope('store')->where('store_id', $id)->first();
        $existing = is_array($row?->styles) ? $row->styles : [];
        $draft = is_array($existing['draft'] ?? null) ? $existing['draft'] : [];
        $incoming = $request->input('styles', []);
        if (is_array($incoming)) {
            unset($incoming['draft']);
            $draft = $this->mergeThemeSettings($draft, $incoming);
        }
        $existing['draft'] = $draft;

        if ($request->boolean('publish')) {
            $promoted = $draft;
            unset($promoted['draft']);
            $existing = $this->mergeThemeSettings($existing, $promoted);
            $existing['draft'] = $draft;
            Cache::forget(ThemeCache::themeKey($id));
        }

        if ($row) {
            $row->styles = $existing;
            $row->save();
        } else {
            $row = new ThemeGlobalStyle;
            $row->id = (string) Str::uuid();
            $row->store_id = $id;
            $row->styles = $existing;
            $row->save();
        }

        $saved = is_array($row->styles) ? $row->styles : [];
        $savedDraft = is_array($saved['draft'] ?? null) ? $saved['draft'] : [];

        return response()->json([
            'success' => true,
            'store_id' => $id,
            'data' => $this->mergeThemeSettings($saved, $savedDraft),
            'paintPageBackground' => false,
        ]);
    }

    /**
     * Published tokens only. Coffee must not paint colors.background onto the page.
     *
     * @return array<string, mixed>
     */
    private function publishedGlobalStyles(string $storeId): array
    {
        $row = ThemeGlobalStyle::withoutGlobalScope('store')->where('store_id', $storeId)->first();
        $styles = is_array($row?->styles) ? $row->styles : [];
        unset($styles['draft']);

        return $styles;
    }

    /**
     * Published footer only. Draft text stays off public pages.
     *
     * @return array<string, mixed>|null
     */
    private function publishedFooter(string $storeId): ?array
    {
        $storeTheme = StoreTheme::withoutGlobalScope('store')->where('store_id', $storeId)->first();
        $settings = is_array($storeTheme?->settings) ? $storeTheme->settings : [];
        unset($settings['draft']);
        $footer = $settings['footer'] ?? null;

        return is_array($footer) ? $footer : null;
    }

    public function storefrontSitemap(Request $request): \Symfony\Component\HttpFoundation\Response|JsonResponse
    {
        $store = $this->publicStore($request);
        if ($store instanceof JsonResponse) {
            return $store;
        }
        $origin = ThemePageSeo::originForStore((string) ($store->domain ?? ''), $request->getSchemeAndHttpHost());
        $pages = ThemePage::withoutGlobalScope('store')
            ->where('store_id', $store->id)
            ->where('status', 'published')
            ->whereNotNull('published_layout')
            ->get(['slug', 'seo']);
        $xml = '<?xml version="1.0" encoding="UTF-8"?>'."\n".'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">';
        foreach ($pages as $page) {
            $seo = is_array($page->seo) ? $page->seo : [];
            if (! ThemePageSeo::indexable($seo)) {
                continue;
            }
            $loc = rtrim($origin, '/').'/'.ltrim((string) $page->slug, '/');
            $xml .= '<url><loc>'.htmlspecialchars($loc, ENT_XML1).'</loc></url>';
        }
        $xml .= '</urlset>';

        return response($xml, 200)->header('Content-Type', 'application/xml; charset=utf-8');
    }

    public function storefrontRobots(Request $request): \Symfony\Component\HttpFoundation\Response|JsonResponse
    {
        $store = $this->publicStore($request);
        if ($store instanceof JsonResponse) {
            return $store;
        }
        $origin = ThemePageSeo::originForStore((string) ($store->domain ?? ''), $request->getSchemeAndHttpHost());
        $seo = SeoConfig::query()->forStore((string) $store->id)->first();
        $custom = is_string($seo?->robots_txt) ? trim((string) $seo->robots_txt) : '';
        $body = \App\Support\RobotsTxtGuard::sanitize($custom, (string) $origin);

        return response($body, 200)->header('Content-Type', 'text/plain; charset=utf-8');
    }

    public function storefrontLlms(Request $request): \Symfony\Component\HttpFoundation\Response|JsonResponse
    {
        $store = $this->publicStore($request);
        if ($store instanceof JsonResponse) {
            return $store;
        }
        $origin = rtrim(ThemePageSeo::originForStore((string) ($store->domain ?? ''), $request->getSchemeAndHttpHost()), '/');
        $seo = SeoConfig::query()->forStore((string) $store->id)->first();
        $extra = is_array($seo?->extra) ? $seo->extra : [];
        $custom = isset($extra['llms_txt']) && is_string($extra['llms_txt']) ? trim($extra['llms_txt']) : '';
        if ($custom !== '') {
            $body = $custom;
        } else {
            $name = trim((string) ($store->name ?? 'Store'));
            $body = "# {$name}\n\n> {$name}\n\n## Pages\n\n- [Home]({$origin}/): Store home\n- [Products]({$origin}/products): Product catalog\n- [Sitemap]({$origin}/sitemap.xml): XML sitemap\n";
        }

        return response($body, 200)->header('Content-Type', 'text/plain; charset=utf-8');
    }

    private function publicStore(Request $request): Store|JsonResponse
    {
        $storeId = $request->query('store_id') ?? $request->header('X-Store-Id');
        $store = null;
        if (is_string($storeId) && trim($storeId) !== '') {
            $store = Store::query()->where('id', $storeId)->orWhere('slug', $storeId)->first();
        }
        if (! $store) {
            return response()->json([
                'success' => false,
                'message' => 'Store not found.',
            ], 404);
        }

        return $store;
    }

    /**
     * Builder JSON must be an associative map. Empty list `[]` from MySQL/json
     * breaks draft_blocks / published_blocks reads — normalize to [].
     *
     * @param  mixed  $builder
     * @return array<string, mixed>
     */
    private function normalizeBuilderSettings(mixed $builder): array
    {
        if (! is_array($builder)) {
            return [];
        }
        if ($builder === []) {
            return [];
        }
        if (function_exists('array_is_list') && array_is_list($builder)) {
            return [];
        }

        return $builder;
    }

    /**
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    private function forVisitor(array $payload, Store $store, Request $request): array
    {
        $page = $payload['page'] ?? null;
        if (! is_array($page) || ! is_array($page['published_layout'] ?? null)) {
            return $payload;
        }
        $plan = strtolower((string) ($store->plan ?: 'free'));
        $conditions = (bool) ($store->master_granted_pro ?? false)
            || in_array($plan, ['pro', 'premium', 'custom'], true);
        $audience = $request->query('visitor') === 'user' ? 'user' : 'guest';
        $device = $request->query('device');
        $device = in_array($device, ['mobile', 'tablet', 'desktop'], true) ? $device : 'desktop';
        $page['published_layout'] = ThemeVisitorGate::filter($page['published_layout'], $audience, $device, $conditions);
        $payload['page'] = $page;

        return $payload;
    }
}
