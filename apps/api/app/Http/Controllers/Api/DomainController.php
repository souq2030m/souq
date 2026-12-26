<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Domain;
use App\Models\Store;
use App\Models\StoreSetting;
use App\Models\StoreTheme;
use App\Support\HostingerCloud;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class DomainController extends Controller
{
    use ResolvesStoreId;

    /**
     * Resolve incoming domain or subdomain to matching store and active theme.
     * Public endpoint for storefront routing.
     */
    public function resolveDomain(Request $request): JsonResponse
    {
        $inputDomain = (string) ($request->query('domain') ?? $request->header('X-Forwarded-Host') ?? $request->header('Host') ?? '');
        $pathHint = (string) ($request->query('path') ?? '');
        // Support domain=mieraf-ksa.com/bleco (path after host)
        if ($pathHint === '' && str_contains($inputDomain, '/')) {
            $parts = explode('/', preg_replace('#^https?://#i', '', $inputDomain), 2);
            $pathHint = isset($parts[1]) ? '/'.$parts[1] : '';
        }
        $cleanDomain = $this->normalizeDomain($inputDomain);

        if (empty($cleanDomain)) {
            return response()->json([
                'resolved' => false,
                'message' => 'No domain provided for resolution.',
            ], 400);
        }

        // 1. Check exact match in domains table
        $domainRecord = Domain::query()
            ->where('domain_name', $cleanDomain)
            ->orWhere('domain_name', 'www.' . $cleanDomain)
            ->first();

        $store = null;
        $domainType = 'custom';

        // Shared-host path mounts win over apex host defaults (mieraf → coffee).
        // Bleco final custom domain not hung yet → public path = /bleco on central.
        $pathStoreId = $this->storeIdFromPublicPath($pathHint);
        if ($pathStoreId) {
            $store = Store::query()->find($pathStoreId);
            if ($store) {
                $domainType = 'path';
            }
        }

        $coffeeHost = strtolower((string) config('souq.coffee_domain', 'mieraf-ksa.com'));
        if (! $store && ($cleanDomain === $coffeeHost || $cleanDomain === 'www.'.$coffeeHost)) {
            $store = Store::query()->find((string) config('souq.coffee_store_id', 'store-coffee'));
            if ($store) {
                $domainType = 'primary';
            }
        }

        $merchantApex = strtolower((string) config('souq.merchant_public_host', 'souq-point.com'));
        if (! $store && ($cleanDomain === $merchantApex || $cleanDomain === 'www.'.$merchantApex)) {
            return response()->json([
                'resolved' => false,
                'domain' => $cleanDomain,
                'message' => 'Souq Point apex is the platform host, not a merchant storefront.',
            ], 404);
        }

        if (! $store && $domainRecord) {
            $store = Store::query()->find($domainRecord->store_id);
            $domainType = $domainRecord->is_primary ? 'primary' : 'custom';
        }

        // 2. Check direct match in stores table (custom_domain, domain, demo_domain)
        if (!$store) {
            $store = Store::query()
                ->where('custom_domain', $cleanDomain)
                ->orWhere('domain', $cleanDomain)
                ->orWhere('demo_domain', $cleanDomain)
                ->orWhere('custom_domain', 'www.' . $cleanDomain)
                ->orWhere('domain', 'www.' . $cleanDomain)
                ->first();
            if ($store) {
                $domainType = ($store->custom_domain === $cleanDomain || $store->domain === $cleanDomain) ? 'custom' : 'subdomain';
            }
        }

        // 3. Check subdomain matching (e.g. coffee.unityteck.com, car.saasdomain.com, coffee.localhost)
        if (!$store) {
            $parts = explode('.', $cleanDomain);
            if (count($parts) >= 2) {
                $subdomain = strtolower($parts[0]);
                
                // Exclude system reserved subdomains
                if (!in_array($subdomain, ['www', 'app', 'api', 'admin', 'master', 'mail', 'smtp', 'cpanel', 'webmail'])) {
                    // Match against store slug
                    $store = Store::query()
                        ->where('slug', $subdomain)
                        ->orWhere('id', $subdomain)
                        ->orWhere('id', 'store-' . $subdomain)
                        ->first();

                    // Match well-known domain/slug aliases
                    if (!$store) {
                        $targetId = match ($subdomain) {
                            'coffee', 'roasters', 'hibrew', 'specialtycoffee' => 'store-coffee',
                            'car', 'cars', 'bleco', 'tanjeed', 'transport', 'saudia', 'alsaeedi' => 'store-bleco',
                            'makkah', 'hadaya', 'gifts', 'giftshop', 'flowers', 'ward' => 'store-1',
                            'souq-default' => 'store-souq-default',
                            'ahadstore', 'ahad' => 'store-ahadstore',
                            // New merchants: slug already matched above via store-{slug} / slug column.
                            default => null,
                        };

                        if ($targetId) {
                            $store = Store::query()->find($targetId);
                        }
                    }

                    if ($store) {
                        $domainType = 'subdomain';
                    }
                }
            }
        }

        if (!$store) {
            return response()->json([
                'resolved' => false,
                'domain' => $cleanDomain,
                'message' => "Domain '{$cleanDomain}' is not bound to any active store.",
            ], 404);
        }

        // Determine active theme ID for the resolved store
        $activeThemeId = $this->resolveActiveTheme($store);

        $slugForPath = trim((string) ($store->slug ?: ''));
        if ($slugForPath === '' && str_starts_with((string) $store->id, 'store-')) {
            $slugForPath = substr((string) $store->id, strlen('store-'));
        }
        $publicPath = match ((string) $store->id) {
            'store-bleco' => '/bleco',
            'store-coffee' => '/coffee',
            'store-1' => '/flowers',
            'store-souq-default' => '/store/souq-default',
            'store-ahadstore' => '/store/ahadstore',
            // New merchants on central: /store/{slug} (never fall back to coffee path)
            default => $slugForPath !== '' ? '/store/'.$slugForPath : null,
        };

        return response()->json([
            'resolved' => true,
            'store_id' => $store->id,
            'store_slug' => $store->slug,
            'store_name' => $store->name,
            'domain' => $cleanDomain,
            'domain_type' => $domainType,
            'public_path' => $domainType === 'path' ? $publicPath : ($store->id === 'store-bleco' ? '/bleco' : null),
            'active_theme_id' => $activeThemeId,
            'ssl_status' => $domainRecord?->ssl_status ?? $store->ssl_status ?? 'active',
            'store' => [
                'id' => $store->id,
                'name' => $store->name,
                'slug' => $store->slug,
                'category' => $store->category,
                'currency' => $store->currency ?? 'SAR',
                'locale' => $store->locale ?? 'ar',
                'text_direction' => $store->text_direction ?? 'rtl',
                'timezone' => $store->timezone ?? 'Asia/Riyadh',
                'phone' => $store->phone,
                'email' => $store->email,
                'logo' => $store->logo,
                'accent_color' => $store->accent_color,
                'domain' => $store->domain,
                'custom_domain' => $store->custom_domain,
                'demo_domain' => $store->demo_domain,
                'status' => $store->status,
                'plan' => $store->plan,
            ],
        ]);
    }

    /**
     * List domains for store or master admin.
     */
    public function index(Request $request): JsonResponse
    {
        $storeId = $this->resolveStoreId($request);
        $portal = strtolower((string) $request->attributes->get('portal', $request->header('X-Portal', 'store')));

        $query = Domain::query()->with('store:id,name,slug,domain');

        if ($portal !== 'master' && $storeId) {
            $query->where('store_id', $storeId);
        } elseif ($targetStore = $request->query('store_id')) {
            $query->where('store_id', $targetStore);
        }

        if ($search = $request->query('q')) {
            $query->where(function ($q) use ($search) {
                $q->where('domain_name', 'like', "%{$search}%")
                  ->orWhere('store_id', 'like', "%{$search}%");
            });
        }

        $domains = $query->orderByDesc('created_at')->get();

        return response()->json([
            'data' => $domains,
            'count' => $domains->count(),
        ]);
    }

    /**
     * Register a new domain for a store.
     */
    public function store(Request $request): JsonResponse
    {
        $storeId = $this->resolveStoreId($request);
        if (!$storeId && $request->filled('store_id')) {
            $storeId = (string) $request->input('store_id');
        }

        $data = $request->validate([
            'domain_name' => ['required', 'string', 'max:191', 'unique:domains,domain_name'],
            'hosting_tier' => ['nullable', 'string', 'max:100'],
            'is_primary' => ['nullable', 'boolean'],
            'store_id' => ['nullable', 'string', 'max:64', 'exists:stores,id'],
        ]);

        $targetStoreId = $data['store_id'] ?? $storeId;
        if (!$targetStoreId) {
            return response()->json(['message' => 'Store ID is required.'], 422);
        }

        $cleanDomain = $this->normalizeDomain($data['domain_name']);
        $targetStore = Store::query()->findOrFail($targetStoreId);
        // Every merchant may bind a domain they already own via DNS. Buying a domain SKU stays Master-gated.
        $policy = HostingerCloud::domainPolicy($targetStoreId);

        $domain = Domain::query()->create([
            'id' => 'dom-' . Str::lower(Str::random(10)),
            'store_id' => $targetStoreId,
            'domain_name' => $cleanDomain,
            'is_primary' => (bool) ($data['is_primary'] ?? false),
            'ssl_status' => 'pending',
            'dns_configured' => false,
            'dns_verified' => false,
            'hosting_tier' => $data['hosting_tier'] ?? $policy['hosting_tier'],
            'monthly_fee' => $policy['monthly_fee'],
            'payment_received' => false,
            'status' => 'dns_propagation',
            'nameservers' => [],
            'registered_date' => now()->toDateString(),
            'hostinger_plan' => $policy['hostinger_plan'],
            'server_ip' => null,
            'dns_records' => [],
        ]);

        // Sync to stores table if primary
        if ($domain->is_primary) {
            Store::query()->where('id', $targetStoreId)->update([
                'custom_domain' => $cleanDomain,
                'domain' => $cleanDomain,
            ]);
        }

        return response()->json(['data' => $domain], 201);
    }

    /**
     * Trigger DNS verification for a domain.
     */
    public function verify(Request $request, string $id): JsonResponse
    {
        $domain = Domain::query()->findOrFail($id);
        $host = (string) $domain->domain_name;
        $found = function_exists('dns_get_record')
            ? @dns_get_record($host, DNS_A + DNS_CNAME)
            : false;

        if (! is_array($found) || $found === []) {
            return response()->json([
                'success' => false,
                'message' => "DNS is not published for {$host} yet.",
                'data' => $domain,
            ], 422);
        }

        $domain->dns_configured = true;
        $domain->dns_verified = true;
        $domain->status = 'dns_propagation';
        $domain->dns_records = $found;
        $domain->save();

        Store::query()->where('id', $domain->store_id)->update([
            'dns_status' => 'verified',
            'hostinger_status' => 'provisioning',
        ]);

        return response()->json([
            'success' => true,
            'message' => "DNS records found for {$domain->domain_name}.",
            'data' => $domain->fresh(),
            'hosting' => HostingerCloud::domainPolicy($domain->store_id),
        ]);
    }

    /**
     * Toggle or reissue SSL status.
     */
    public function ssl(Request $request, string $id): JsonResponse
    {
        $domain = Domain::query()->findOrFail($id);

        $nextStatus = $domain->ssl_status === 'active' ? 'pending' : 'active';
        $domain->ssl_status = $nextStatus;
        $domain->save();

        return response()->json([
            'success' => true,
            'message' => "SSL status updated to {$nextStatus} for {$domain->domain_name}.",
            'data' => $domain->fresh(),
        ]);
    }

    /**
     * Remove a domain binding.
     */
    public function destroy(Request $request, string $id): JsonResponse
    {
        $domain = Domain::query()->findOrFail($id);
        $domainName = $domain->domain_name;
        $storeId = $domain->store_id;

        $domain->delete();

        // Clear custom domain on store if matched
        Store::query()->where('id', $storeId)
            ->where(function ($q) use ($domainName) {
                $q->where('custom_domain', $domainName)
                  ->orWhere('domain', $domainName);
            })
            ->update([
                'custom_domain' => null,
            ]);

        return response()->json([
            'success' => true,
            'message' => "Domain {$domainName} removed successfully.",
        ]);
    }

    /**
     * Normalize incoming domain string.
     */
    private function normalizeDomain(string $raw): string
    {
        $clean = trim($raw);
        $clean = preg_replace('#^https?://#i', '', $clean);
        $clean = preg_replace('#:[0-9]+$#', '', $clean); // strip port
        $clean = preg_replace('#/.*$#', '', $clean); // strip path
        $clean = strtolower($clean);

        // Strip leading www. if present for unified matching
        if (str_starts_with($clean, 'www.')) {
            $clean = substr($clean, 4);
        }

        return $clean;
    }

    /**
     * Shared central host mounts: /bleco|/cars|/car → store-bleco, /coffee → coffee, etc.
     * Used until Bleco custom domain is hung (tanjeedmakkah.com currently 410).
     */
    private function storeIdFromPublicPath(string $rawPath): ?string
    {
        $p = strtolower(trim($rawPath));
        if ($p === '') {
            return null;
        }
        if ($p[0] !== '/') {
            $p = '/'.$p;
        }
        $p = preg_replace('#\?.*$#', '', $p) ?: $p;

        if (
            str_starts_with($p, '/bleco')
            || str_starts_with($p, '/cars')
            || preg_match('#^/car(/|$)#', $p)
        ) {
            return 'store-bleco';
        }
        if (str_starts_with($p, '/coffee') || str_starts_with($p, '/public_html')) {
            return 'store-coffee';
        }
        if (str_starts_with($p, '/flowers') || str_starts_with($p, '/hadaya')) {
            return 'store-1';
        }
        if (str_starts_with($p, '/store/souq-default')) {
            return 'store-souq-default';
        }
        if (preg_match('#^/store/([a-z0-9][a-z0-9-]{0,62})(?:/|$)#', $p, $m)) {
            $slug = $m[1];
            if (! in_array($slug, ['login', 'register', 'forgot-password', 'reset-password'], true)) {
                $bySlug = Store::query()->where('slug', $slug)->orWhere('id', 'store-'.$slug)->value('id');
                if (is_string($bySlug) && $bySlug !== '') {
                    return $bySlug;
                }
            }
        }

        return null;
    }

    /**
     * Resolve active theme identifier from store configuration or category.
     */
    private function resolveActiveTheme(Store $store): string
    {
        // store_themes is source of truth for active pack
        $themeRow = StoreTheme::withoutGlobalScope('store')
            ->where('store_id', $store->id)
            ->value('theme_id');
        if (is_string($themeRow) && $themeRow !== '') {
            return $themeRow;
        }

        $setting = StoreSetting::query()->where('store_id', $store->id)->first();
        if ($setting) {
            $bag = is_array($setting->settings) ? $setting->settings : [];
            $fromJson = (string) ($bag['active_theme_id'] ?? $bag['theme_id'] ?? '');
            if ($fromJson !== '') {
                return $fromJson;
            }
            if (! empty($setting->active_theme_id)) {
                return (string) $setting->active_theme_id;
            }
        }

        return \App\Support\DefaultTheme::CATALOG_ID;
    }
}
