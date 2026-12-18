<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AiSubscriptionPlan;
use App\Models\MerchantAiSubscription;
use App\Models\Store;
use App\Models\User;
use App\Services\MasterAuditService;
use App\Support\AiApiPackageCatalog;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class MasterAiSubscriptionController extends Controller
{
    /**
     * List AI sell packages (Basic/Pro/Ultra) + legacy subscription plans when present.
     * Merchant Upgrade modal and Master Control use the same catalog truth.
     */
    public function index(): JsonResponse
    {
        AiApiPackageCatalog::ensureSeeded();
        $sellPackages = collect(AiApiPackageCatalog::all(false))->map(static function (array $pkg) {
            $tier = match ((string) ($pkg['code'] ?? $pkg['id'] ?? '')) {
                'pro', 'ai_pro' => 'advanced',
                'ultra', 'ai_ultra' => 'popular',
                default => 'basic',
            };

            return [
                'id' => (string) ($pkg['id'] ?? ''),
                'code' => (string) ($pkg['code'] ?? ''),
                'billing_cycle' => (string) ($pkg['billing'] ?? 'monthly'),
                'tier' => $tier,
                'name_en' => (string) ($pkg['label_en'] ?? ''),
                'name_ar' => (string) ($pkg['label_ar'] ?? ''),
                'price_sar' => (float) ($pkg['effective_price_sar'] ?? $pkg['price_sar'] ?? 0),
                'list_price_sar' => (float) ($pkg['list_price_sar'] ?? $pkg['price_sar'] ?? 0),
                'currency' => (string) ($pkg['currency'] ?? 'SAR'),
                'credits' => (int) ($pkg['credits'] ?? $pkg['chat_messages'] ?? 0),
                'daily_limit' => 0,
                'monthly_limit' => (int) ($pkg['chat_messages'] ?? 0),
                'image_generation_limit' => (int) ($pkg['image_quota'] ?? 0),
                'calling_minutes' => (int) ($pkg['calling_minutes'] ?? 0),
                'bonus_credits' => 0,
                'is_popular' => $tier === 'popular',
                'is_active' => (bool) ($pkg['is_enabled'] ?? true),
                'offer_active' => (bool) ($pkg['offer_active'] ?? false),
                'includes_en' => (string) ($pkg['includes_en'] ?? ''),
                'includes_ar' => (string) ($pkg['includes_ar'] ?? ''),
                'model_permissions' => array_values(array_filter([
                    $pkg['text_model'] ?? null,
                    $pkg['image_model'] ?? null,
                ])),
                'features' => $pkg['features'] ?? [],
                'source' => 'ai_api_packages',
            ];
        })->values()->all();

        $legacyPlans = [];
        try {
            $legacyPlans = AiSubscriptionPlan::withCount('subscriptions')->orderBy('price_sar', 'asc')->get()->toArray();
        } catch (\Throwable) {
            $legacyPlans = [];
        }

        return response()->json([
            'success' => true,
            'data' => $sellPackages !== [] ? $sellPackages : $legacyPlans,
            'sell_packages' => $sellPackages,
            'legacy_plans' => $legacyPlans,
        ]);
    }

    /**
     * Update AI Plan details (sell package ai_basic/pro/ultra OR legacy subscription plan).
     */
    public function updatePlan(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'name_en' => 'nullable|string',
            'name_ar' => 'nullable|string',
            'price_sar' => 'nullable|numeric',
            'list_price_sar' => 'nullable|numeric',
            'credits' => 'nullable|integer',
            'daily_limit' => 'nullable|integer',
            'monthly_limit' => 'nullable|integer',
            'image_generation_limit' => 'nullable|integer',
            'calling_minutes' => 'nullable|integer',
            'bonus_credits' => 'nullable|integer',
            'model_permissions' => 'nullable|array',
            'features' => 'nullable|array',
            'is_popular' => 'nullable|boolean',
            'is_active' => 'nullable|boolean',
            'includes_en' => 'nullable|string',
            'includes_ar' => 'nullable|string',
            'reason' => 'required|string',
        ]);

        // Merchant sell ladder (same as Upgrade modal)
        $sell = AiApiPackageCatalog::findById($id);
        if ($sell) {
            try {
                $model = \App\Models\AiApiPackage::query()->find($id);
                if ($model) {
                    $before = $model->toArray();
                    $patch = [];
                    if (array_key_exists('name_en', $validated) && $validated['name_en'] !== null) {
                        $patch['label_en'] = $validated['name_en'];
                    }
                    if (array_key_exists('name_ar', $validated) && $validated['name_ar'] !== null) {
                        $patch['label_ar'] = $validated['name_ar'];
                    }
                    if (array_key_exists('price_sar', $validated) && $validated['price_sar'] !== null) {
                        $patch['price_sar'] = $validated['price_sar'];
                    }
                    if (array_key_exists('list_price_sar', $validated) && $validated['list_price_sar'] !== null) {
                        $patch['list_price_sar'] = $validated['list_price_sar'];
                    }
                    if (array_key_exists('image_generation_limit', $validated) && $validated['image_generation_limit'] !== null) {
                        $patch['image_quota'] = $validated['image_generation_limit'];
                    }
                    if (array_key_exists('monthly_limit', $validated) && $validated['monthly_limit'] !== null) {
                        $patch['chat_messages'] = $validated['monthly_limit'];
                        $patch['credits'] = $validated['monthly_limit'];
                    }
                    if (array_key_exists('calling_minutes', $validated) && $validated['calling_minutes'] !== null) {
                        $patch['calling_minutes'] = $validated['calling_minutes'];
                    }
                    if (array_key_exists('is_active', $validated) && $validated['is_active'] !== null) {
                        $patch['is_enabled'] = (bool) $validated['is_active'];
                        $patch['sales_enabled'] = (bool) $validated['is_active'];
                        $patch['payment_enabled'] = (bool) $validated['is_active'];
                    }
                    if (array_key_exists('includes_en', $validated) && $validated['includes_en'] !== null) {
                        $patch['includes_en'] = $validated['includes_en'];
                    }
                    if (array_key_exists('includes_ar', $validated) && $validated['includes_ar'] !== null) {
                        $patch['includes_ar'] = $validated['includes_ar'];
                    }
                    if ($patch !== []) {
                        $model->fill($patch)->save();
                    }
                    MasterAuditService::record(
                        'update_ai_sell_package',
                        'ai_api_packages',
                        null,
                        null,
                        $before,
                        $model->fresh()?->toArray() ?? [],
                        $validated['reason']
                    );

                    return response()->json([
                        'success' => true,
                        'message' => 'AI sell package updated successfully',
                        'data' => $model->fresh()?->toSuiteArray(),
                    ]);
                }
            } catch (\Throwable $e) {
                return response()->json(['success' => false, 'message' => $e->getMessage()], 500);
            }
        }

        $plan = AiSubscriptionPlan::find($id);
        if (!$plan) {
            return response()->json(['success' => false, 'message' => 'AI plan not found'], 404);
        }

        $before = $plan->toArray();

        // If setting this plan to is_popular = true, reset other plans in the same billing cycle
        if (!empty($validated['is_popular']) && $validated['is_popular'] === true) {
            AiSubscriptionPlan::where('billing_cycle', $plan->billing_cycle)->update(['is_popular' => false]);
        }

        $plan->update(collect($validated)->except(['list_price_sar', 'includes_en', 'includes_ar'])->all());

        MasterAuditService::record(
            'update_ai_plan',
            'ai_subscriptions',
            null,
            null,
            $before,
            $plan->toArray(),
            $validated['reason']
        );

        return response()->json([
            'success' => true,
            'message' => 'AI plan updated successfully',
            'data' => $plan,
        ]);
    }

    /**
     * Assign AI Subscription to a Merchant / Store
     */
    public function assignSubscription(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'store_id' => 'required|string|exists:stores,id',
            'merchant_id' => 'nullable|string',
            'plan_id' => 'required|string|exists:ai_subscription_plans,id',
            'status' => 'nullable|string|in:active,trial,suspended',
            'duration_days' => 'nullable|integer',
            'custom_limits' => 'nullable|array',
            'reason' => 'required|string',
        ]);

        $store = Store::findOrFail($validated['store_id']);
        $plan = AiSubscriptionPlan::findOrFail($validated['plan_id']);

        $subscription = MerchantAiSubscription::firstOrNew(['store_id' => $store->id]);
        $before = $subscription->toArray();

        $days = (int) ($validated['duration_days'] ?? ($plan->billing_cycle === 'yearly' ? 365 : 30));

        $subscription->id = $subscription->id ?: 'aisub_' . Str::random(16);
        $subscription->merchant_id = $validated['merchant_id'] ?? $store->owner_name;
        $subscription->plan_id = $plan->id;
        $subscription->status = $validated['status'] ?? 'active';
        $subscription->starts_at = now();
        $subscription->ends_at = now()->addDays($days);
        if (isset($validated['custom_limits'])) {
            $subscription->custom_limits = $validated['custom_limits'];
        }
        $subscription->assigned_by = optional($request->user())->id;
        $subscription->save();

        MasterAuditService::record(
            'assign_ai_subscription',
            'ai_subscriptions',
            $store->id,
            $validated['merchant_id'] ?? null,
            $before,
            $subscription->toArray(),
            $validated['reason']
        );

        return response()->json([
            'success' => true,
            'message' => "Assigned AI plan {$plan->name_en} to store {$store->name}",
            'data' => $subscription->load('plan'),
        ]);
    }

    /**
     * Suspend / Reactivate AI Subscription
     */
    public function toggleSubscriptionStatus(Request $request, string $id): JsonResponse
    {
        $subscription = MerchantAiSubscription::findOrFail($id);
        $validated = $request->validate([
            'status' => 'required|string|in:active,suspended',
            'reason' => 'required|string',
        ]);

        $before = $subscription->status;
        $subscription->status = $validated['status'];
        $subscription->save();

        MasterAuditService::record(
            'toggle_ai_subscription_status',
            'ai_subscriptions',
            $subscription->store_id,
            $subscription->merchant_id,
            ['status' => $before],
            ['status' => $subscription->status],
            $validated['reason']
        );

        return response()->json([
            'success' => true,
            'message' => "AI subscription status updated to {$subscription->status}",
            'data' => $subscription,
        ]);
    }
}
