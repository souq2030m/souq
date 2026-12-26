<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Plan;
use App\Models\Store;
use App\Models\StoreUser;
use App\Models\Subscription;
use App\Models\User;
use App\Services\Store\ProvisionNewStoreService;
use App\Support\Audit;
use App\Support\HostingerCloud;
use App\Support\Plans;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class StoreController extends Controller
{
    use ResolvesStoreId;

    public function index(Request $request): JsonResponse
    {
        $query = Store::query()->orderBy('name');

        $portal = strtolower((string) $request->attributes->get(
            'portal',
            $request->header('X-Portal', 'store')
        ));
        $user = $request->user();

        // Store portal: only stores the user belongs to (never leak other tenants)
        if ($portal !== 'master' && $user) {
            $memberIds = StoreUser::query()
                ->where('user_id', $user->id)
                ->pluck('store_id')
                ->all();
            $query->whereIn('id', $memberIds ?: ['__none__']);
        }

        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }

        if ($search = $request->query('q')) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('slug', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%");
            });
        }

        return response()->json([
            'data' => $query->get(),
            'portal' => $request->attributes->get('portal'),
        ]);
    }

    public function show(string $id): JsonResponse
    {
        $store = Store::query()->findOrFail($id);

        return response()->json(['data' => $store]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'id' => ['nullable', 'string', 'max:64', 'unique:stores,id'],
            'name' => ['required', 'string', 'max:191'],
            'slug' => ['required', 'string', 'max:191', 'unique:stores,slug'],
            'domain' => ['nullable', 'string', 'max:191'],
            'status' => ['nullable', Rule::in(['active', 'inactive', 'pending', 'suspended'])],
            'plan' => ['nullable', Rule::in(['free', 'paid', 'starter', 'pro', 'premium', 'custom'])],
            'master_granted_pro' => ['nullable', 'boolean'],
            'appearance_customize' => ['nullable', 'boolean'],
            'canva_templates_per_category' => ['nullable', 'integer', 'min:1', 'max:100'],
            'currency' => ['nullable', 'string', 'max:10'],
            'phone' => ['nullable', 'string', 'max:32'],
            'email' => ['nullable', 'email', 'max:191'],
            'owner_name' => ['nullable', 'string', 'max:191'],
            'city' => ['nullable', 'string', 'max:100'],
            'country' => ['nullable', 'string', 'max:100'],
            'category' => ['nullable', 'string', 'max:191'],
            'logo' => ['nullable', 'string', 'max:255'],
            'accent_color' => ['nullable', 'string', 'max:32'],
            'hosting_mode' => ['nullable', Rule::in(['shared', 'dedicated', 'client'])],
            'db_isolation' => ['nullable', Rule::in(['shared_store_id', 'dedicated_mysql'])],
            'zatca_vat_number' => ['nullable', 'string', 'max:32'],
            'seed_starter_catalog' => ['nullable', 'boolean'],
        ]);

        // New merchants start with blank catalog + Selia general placeholder theme (unless explicitly opted in).
        $seedCatalog = array_key_exists('seed_starter_catalog', $data)
            ? (bool) $data['seed_starter_catalog']
            : false;
        unset($data['seed_starter_catalog']);

        // Lifetime: prefer store-{slug} so subdomain/{slug}.mieraf + ?store={slug} match session.
        $slug = Str::lower(trim((string) ($data['slug'] ?? '')));
        if ($slug === '') {
            $slug = Str::slug((string) $data['name']) ?: 'store';
            $data['slug'] = $slug;
        }
        if (empty($data['id'])) {
            $candidate = 'store-'.$slug;
            $data['id'] = Store::query()->where('id', $candidate)->exists()
                ? 'store-'.Str::lower(Str::random(8))
                : $candidate;
        }
        $data['status'] = $data['status'] ?? 'pending';
        // docs/38 — new merchants default Premium 500 (Pro features + full common themes)
        $data['plan'] = $data['plan'] ?? 'premium';
        $data['currency'] = $data['currency'] ?? 'SAR';
        // LOCKED: new stores → central Hostinger. Flowers (store-1) stays dedicated/separate.
        $data = HostingerCloud::applyHostingDefaults($data, (string) $data['id']);
        $data['master_granted_pro'] = (bool) ($data['master_granted_pro'] ?? false);
        // New + old merchants can customize Appearance; Master can still turn OFF per store.
        $data['appearance_customize'] = array_key_exists('appearance_customize', $data)
            ? (bool) $data['appearance_customize']
            : true;
        $data['accent_color'] = $data['accent_color'] ?? '#0f766e';
        // Login email Active by default (Master can deactivate later).
        if (Schema::hasColumn('stores', 'login_email_active') && ! array_key_exists('login_email_active', $data)) {
            $data['login_email_active'] = true;
        }

        $probe = new Store($data);
        if (! empty($data['domain']) && ! Plans::hasFeature($probe, 'custom_domain')) {
            $data['domain'] = null;
        }

        $store = Store::query()->create($data);

        $planId = Plans::catalog()[Plans::normalizeCode($store->plan)]['id'] ?? 'plan-premium';
        if (Plan::query()->where('id', $planId)->exists()) {
            $existingSub = Subscription::withoutGlobalScope('store')->where('store_id', $store->id)->first();
            if ($existingSub) {
                $existingSub->fill([
                    'plan_id' => $planId,
                    'status' => 'active',
                    'billing_interval' => 'monthly',
                ])->save();
            } else {
                Subscription::withoutGlobalScope('store')->create([
                    'id' => 'sub-'.Str::lower(Str::random(10)),
                    'store_id' => $store->id,
                    'plan_id' => $planId,
                    'status' => 'active',
                    'billing_interval' => 'monthly',
                    'starts_at' => now(),
                    'ends_at' => now()->addMonth(),
                ]);
            }
        }

        $provision = app(ProvisionNewStoreService::class)->bootstrap($store, $seedCatalog);

        return response()->json([
            'data' => $store->fresh(),
            'hosting' => HostingerCloud::domainPolicy($store->id),
            'provision' => $provision,
        ], 201);
    }

    public function update(Request $request, string $id): JsonResponse
    {
        $store = Store::query()->findOrFail($id);

        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:191'],
            'name_ar' => ['nullable', 'string', 'max:191'],
            'name_en' => ['nullable', 'string', 'max:191'],
            'slug' => ['sometimes', 'string', 'max:191', Rule::unique('stores', 'slug')->ignore($store->id)],
            'domain' => ['nullable', 'string', 'max:191'],
            'custom_domain' => ['nullable', 'string', 'max:191'],
            'demo_domain' => ['nullable', 'string', 'max:191'],
            'status' => ['sometimes', Rule::in(['active', 'inactive', 'pending', 'suspended', 'maintenance'])],
            'plan' => ['sometimes', Rule::in(['free', 'paid', 'starter', 'pro', 'premium', 'custom'])],
            'master_granted_pro' => ['sometimes', 'boolean'],
            'appearance_customize' => ['sometimes', 'boolean'],
            'canva_templates_per_category' => ['nullable', 'integer', 'min:1', 'max:100'],
            'currency' => ['sometimes', 'string', 'max:10'],
            'locale' => ['sometimes', Rule::in(['en', 'ar'])],
            'text_direction' => ['sometimes', Rule::in(['ltr', 'rtl'])],
            'timezone' => ['nullable', 'string', 'max:64'],
            'subscription_status' => ['sometimes', Rule::in(['active', 'trial', 'grace', 'cancelled', 'pending'])],
            'phone' => ['nullable', 'string', 'max:32'],
            'email' => ['nullable', 'email', 'max:191'],
            'owner_email' => ['nullable', 'email', 'max:191'],
            'login_email_active' => ['sometimes', 'boolean'],
            'owner_name' => ['nullable', 'string', 'max:191'],
            'city' => ['nullable', 'string', 'max:100'],
            'country' => ['nullable', 'string', 'max:100'],
            'category' => ['nullable', 'string', 'max:191'],
            // Logo URLs (CDN / media paths) often exceed 191 — column is string(255)
            'logo' => ['nullable', 'string', 'max:255'],
            'accent_color' => ['nullable', 'string', 'max:32'],
            'hosting_mode' => ['sometimes', Rule::in(['shared', 'dedicated', 'client'])],
            'db_isolation' => ['sometimes', Rule::in(['shared_store_id', 'dedicated_mysql'])],
            'zatca_vat_number' => ['nullable', 'string', 'max:32'],
            'products_count' => ['sometimes', 'integer', 'min:0'],
            'orders_count' => ['sometimes', 'integer', 'min:0'],
            'revenue' => ['sometimes', 'numeric', 'min:0'],
            'visitors_count' => ['sometimes', 'integer', 'min:0'],
            'reason' => ['nullable', 'string', 'max:500'],
        ]);

        $reason = trim((string) ($data['reason'] ?? ''));
        unset($data['reason']);

        $statusChanging = array_key_exists('status', $data) && (string) $data['status'] !== (string) $store->status;
        $loginChanging = array_key_exists('login_email_active', $data)
            && (bool) $data['login_email_active'] !== (bool) $store->login_email_active;
        if (($statusChanging || $loginChanging) && $reason === '') {
            return response()->json([
                'message' => 'Reason is required for status or login email changes.',
                'errors' => ['reason' => ['Reason is required.']],
            ], 422);
        }

        // Master login email uses stores.email — accept owner_email alias from SPA.
        if (array_key_exists('owner_email', $data) && ! array_key_exists('email', $data)) {
            $data['email'] = $data['owner_email'];
        }
        unset($data['owner_email']);

        // Bilingual labels may live outside fillable columns; prefer name_en for primary name.
        $nameEn = array_key_exists('name_en', $data) ? trim((string) ($data['name_en'] ?? '')) : null;
        $nameAr = array_key_exists('name_ar', $data) ? trim((string) ($data['name_ar'] ?? '')) : null;
        unset($data['name_en'], $data['name_ar']);
        if ($nameEn !== null && $nameEn !== '' && ! array_key_exists('name', $data)) {
            $data['name'] = $nameEn;
        } elseif ($nameEn !== null && $nameEn !== '') {
            $data['name'] = $nameEn;
        }

        $previous = [
            'status' => $store->status,
            'login_email_active' => $store->login_email_active,
            'email' => $store->email,
        ];
        $previousEmail = Str::lower(trim((string) $store->email));
        // Hosting split is policy-locked (flowers dedicated; everyone else central shared).
        $data = HostingerCloud::applyHostingDefaults($data, $store->id);
        if (($data['status'] ?? null) === 'active' && (string) $store->status !== 'active'
            && Schema::hasColumn('stores', 'login_email_active')
            && ! array_key_exists('login_email_active', $data)) {
            $data['login_email_active'] = true;
        }
        if (($data['status'] ?? null) === 'active' && (string) $store->status !== 'active'
            && ! array_key_exists('subscription_status', $data)
            && strtolower((string) ($store->subscription_status ?? '')) === 'pending') {
            $data['subscription_status'] = 'active';
        }
        $store->fill($data)->save();

        if ($statusChanging || $loginChanging || array_key_exists('email', $data)) {
            Audit::fromRequest(
                $request,
                'store.master_update',
                'store',
                $store->id,
                [
                    'previous' => $previous,
                    'next' => [
                        'status' => $store->status,
                        'login_email_active' => $store->login_email_active,
                        'email' => $store->email,
                    ],
                    'reason' => $reason !== '' ? $reason : null,
                ],
                $store->id,
            );
        }

        // Keep store-owner User.email in sync when Master changes login email.
        if (array_key_exists('email', $data)) {
            $nextEmail = Str::lower(trim((string) $data['email']));
            if ($nextEmail !== '' && $nextEmail !== $previousEmail) {
                $ownerMembership = StoreUser::query()
                    ->where('store_id', $store->id)
                    ->orderBy('created_at')
                    ->first();
                if ($ownerMembership) {
                    $owner = User::query()->find($ownerMembership->user_id);
                    if ($owner) {
                        $taken = User::query()
                            ->where('email', $nextEmail)
                            ->where('id', '!=', $owner->id)
                            ->exists();
                        if (! $taken) {
                            $owner->email = $nextEmail;
                            $owner->save();
                        }
                    }
                }
            }
        }

        return response()->json(['data' => $store->fresh()]);
    }

    public function destroy(string $id): JsonResponse
    {
        $store = Store::query()->findOrFail($id);
        $store->delete();

        return response()->json(['data' => null, 'message' => 'Store deleted.']);
    }
}
