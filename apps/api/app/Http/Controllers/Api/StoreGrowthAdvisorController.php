<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AiMerchantLimit;
use App\Models\Store;
use App\Models\StoreGrowthAction;
use App\Models\StoreGrowthAdvisorSetting;
use App\Models\StoreGrowthRecommendation;
use App\Services\Growth\StoreDataCollectorService;
use App\Services\Growth\StoreGrowthAdvisorService;
use App\Services\Growth\StoreGrowthExecutorService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

/**
 * Merchant Store Growth Advisor & Optimization API Controller.
 * Fully multi-tenant with strict store isolation via ResolvesStoreId.
 */
class StoreGrowthAdvisorController extends Controller
{
    use ResolvesStoreId;

    public function __construct(
        private readonly StoreDataCollectorService $dataCollector,
        private readonly StoreGrowthAdvisorService $advisor,
        private readonly StoreGrowthExecutorService $executor,
    ) {}

    /**
     * Dashboard Overview (Health Score, Credit Wallet, Mode & Summary Stats).
     */
    public function overview(Request $request): JsonResponse
    {
        $storeId = $this->requireStoreId($request);
        if ($storeId instanceof JsonResponse) {
            return $storeId;
        }

        $store = Store::query()->find($storeId);
        if (!$store) {
            return response()->json(['message' => 'Store not found'], 404);
        }

        $snapshot = $this->dataCollector->collectStoreSnapshot($storeId);
        $settings = StoreGrowthAdvisorSetting::query()->firstOrCreate(
            ['store_id' => $storeId],
            [
                'id' => 'gas-' . Str::lower(Str::random(10)),
                'execution_mode' => 'merchant_approval',
                'auto_daily_audit' => true,
                'daily_credit_limit' => 100,
                'monthly_credit_limit' => 1000,
            ]
        );

        $limit = AiMerchantLimit::query()->where('store_id', $storeId)->first();
        $creditBalance = $limit ? (int) $limit->remaining_credits : 0;

        $pendingCount = StoreGrowthRecommendation::query()->forStore($storeId)->where('status', 'pending')->count();
        $completedCount = StoreGrowthRecommendation::query()->forStore($storeId)->where('status', 'completed')->count();
        $recentActions = StoreGrowthAction::query()->forStore($storeId)->latest()->limit(5)->get();

        $commerce = is_array($snapshot['commerce'] ?? null) ? $snapshot['commerce'] : [];
        $customers = is_array($snapshot['customers'] ?? null) ? $snapshot['customers'] : [];

        return response()->json([
            'ok' => true,
            'health' => [
                'score' => $snapshot['health_score'] ?? 0,
                'grade' => $snapshot['health_grade'] ?? 'B',
                'breakdown' => $snapshot['health_breakdown'] ?? [],
            ],
            'kpis' => [
                'sales_sar' => (float) ($commerce['last_30_days_revenue_sar'] ?? 0),
                'orders' => (int) ($commerce['last_30_days_orders'] ?? 0),
                'avg_order_value_sar' => (float) ($commerce['average_order_value_sar'] ?? 0),
                'abandonment_rate_pct' => (float) ($commerce['cart_abandonment_rate_pct'] ?? 0),
                'total_revenue_sar' => (float) ($commerce['total_revenue_sar'] ?? 0),
                'paid_orders' => (int) ($commerce['paid_orders'] ?? 0),
                'repeat_customers' => (int) ($customers['repeat_customers'] ?? 0),
                'retention_rate_pct' => (float) ($customers['retention_rate_pct'] ?? 0),
            ],
            'wallet' => [
                'remaining_credits' => $creditBalance,
                'daily_limit' => (int) $settings->daily_credit_limit,
                'monthly_limit' => (int) $settings->monthly_credit_limit,
                'used_today' => (int) $settings->credits_used_today,
                'used_month' => (int) $settings->credits_used_month,
            ],
            'settings' => [
                'execution_mode' => $settings->execution_mode,
                'auto_daily_audit' => (bool) $settings->auto_daily_audit,
                'auto_apply_seo' => (bool) $settings->auto_apply_seo,
                'auto_apply_cart_recovery' => (bool) $settings->auto_apply_cart_recovery,
                'last_audited_at' => $settings->last_audited_at?->toIso8601String(),
            ],
            'stats' => [
                'pending_recommendations' => $pendingCount,
                'completed_recommendations' => $completedCount,
            ],
            'recent_actions' => $recentActions,
        ]);
    }

    /**
     * Trigger fresh live store analysis & AI recommendations sync.
     */
    public function analyze(Request $request): JsonResponse
    {
        $storeId = $this->requireStoreId($request);
        if ($storeId instanceof JsonResponse) {
            return $storeId;
        }

        $store = Store::query()->find($storeId);
        if (!$store) {
            return response()->json(['message' => 'Store not found'], 404);
        }

        $result = $this->advisor->analyzeAndRecommend($store);

        return response()->json([
            'ok' => true,
            'message' => 'Live store analysis completed successfully.',
            'data' => $result,
        ]);
    }

    /**
     * List recommendations with optional status filter.
     */
    public function recommendations(Request $request): JsonResponse
    {
        $storeId = $this->requireStoreId($request);
        if ($storeId instanceof JsonResponse) {
            return $storeId;
        }

        $query = StoreGrowthRecommendation::query()->forStore($storeId);

        if ($request->has('status') && !empty($request->query('status'))) {
            $query->where('status', $request->query('status'));
        }

        $list = $query->orderByRaw("FIELD(status, 'pending', 'approved', 'completed', 'failed', 'skipped')")
            ->latest()
            ->get()
            ->map(fn (StoreGrowthRecommendation $rec) => $this->presentRecommendation($rec))
            ->values();

        // Critical first for merchant UI
        $sorted = $list->sortBy(function (array $row) {
            $sev = $row['severity'] ?? 'opportunity';
            return match ($sev) {
                'critical' => 0,
                'attention' => 1,
                default => 2,
            };
        })->values();

        return response()->json([
            'ok' => true,
            'data' => $sorted,
            'count' => $sorted->count(),
        ]);
    }

    /**
     * Topic-locked chat for one signal.
     */
    public function chat(Request $request, string $id): JsonResponse
    {
        $storeId = $this->requireStoreId($request);
        if ($storeId instanceof JsonResponse) {
            return $storeId;
        }

        $validated = $request->validate([
            'message' => ['required', 'string', 'max:4000'],
            'locale' => ['sometimes', 'in:ar,en'],
            'history' => ['sometimes', 'array', 'max:12'],
            'history.*.role' => ['required_with:history', 'in:user,assistant'],
            'history.*.content' => ['required_with:history', 'string', 'max:4000'],
        ]);

        $store = Store::query()->findOrFail($storeId);
        $rec = StoreGrowthRecommendation::query()->forStore($storeId)->findOrFail($id);
        $result = $this->advisor->chatForRecommendation(
            $store,
            $rec,
            (string) $validated['message'],
            (string) ($validated['locale'] ?? 'en'),
            is_array($validated['history'] ?? null) ? $validated['history'] : []
        );

        return response()->json($result, ($result['ok'] ?? false) ? 200 : 422);
    }

    /**
     * Merchant accepts an option or custom plan (not completed until verify).
     */
    public function accept(Request $request, string $id): JsonResponse
    {
        $storeId = $this->requireStoreId($request);
        if ($storeId instanceof JsonResponse) {
            return $storeId;
        }

        $validated = $request->validate([
            'option_id' => ['nullable', 'string', 'max:64'],
            'custom_plan' => ['nullable', 'string', 'max:4000'],
            'plan_text' => ['nullable', 'string', 'max:8000'],
        ]);

        $rec = StoreGrowthRecommendation::query()->forStore($storeId)->findOrFail($id);
        $data = is_array($rec->supporting_store_data) ? $rec->supporting_store_data : [];
        $data['accepted_plan'] = [
            'option_id' => $validated['option_id'] ?? null,
            'custom_plan' => $validated['custom_plan'] ?? null,
            'plan_text' => $validated['plan_text'] ?? null,
            'execution_mode' => 'merchant_approval',
            'auto_execute' => false,
            'accepted_at' => now()->toIso8601String(),
        ];
        $rec->update([
            'status' => 'approved',
            'supporting_store_data' => $data,
        ]);

        return response()->json([
            'ok' => true,
            'message' => 'Plan accepted — run verification before marking completed.',
            'data' => $this->presentRecommendation($rec->fresh()),
        ]);
    }

    /**
     * Platform verification for accepted signal.
     */
    public function verify(Request $request, string $id): JsonResponse
    {
        $storeId = $this->requireStoreId($request);
        if ($storeId instanceof JsonResponse) {
            return $storeId;
        }

        $store = Store::query()->findOrFail($storeId);
        $rec = StoreGrowthRecommendation::query()->forStore($storeId)->findOrFail($id);
        $result = $this->advisor->verifyRecommendation($store, $rec);

        return response()->json([
            'ok' => (bool) ($result['ok'] ?? false),
            'verification' => $result,
            'data' => $this->presentRecommendation($rec->fresh()),
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function presentRecommendation(StoreGrowthRecommendation $rec): array
    {
        $row = $rec->toArray();
        $advisor = is_array($rec->supporting_store_data['advisor'] ?? null)
            ? $rec->supporting_store_data['advisor']
            : [];
        $actionKey = (string) ($rec->action_key ?? '');
        $row['severity'] = $advisor['severity'] ?? 'opportunity';
        $row['verification_type'] = $advisor['verification_type'] ?? 'instant';
        $row['stage'] = $advisor['stage'] ?? 'pre_order';
        $titleEn = (string) ($advisor['title_en'] ?? $rec->feature_name ?? '');
        $row['title_ar'] = \App\Support\GrowthLocaleCopy::titleAr(
            $actionKey,
            (string) ($advisor['title_ar'] ?? ''),
            $titleEn,
            (string) ($rec->category ?? '')
        );
        $row['title_en'] = $titleEn !== '' ? $titleEn : ($rec->feature_name ?? '');
        $bodyEn = (string) ($advisor['body_en'] ?? $rec->problem_identified ?? '');
        $row['body_ar'] = \App\Support\GrowthLocaleCopy::bodyArOrDefault(
            (string) ($advisor['body_ar'] ?? ''),
            $actionKey,
            $bodyEn
        );
        $row['body_en'] = $bodyEn !== '' ? $bodyEn : ($rec->problem_identified ?? '');
        $row['allowed_actions'] = $advisor['allowed_actions'] ?? [];
        $row['accepted_plan'] = $rec->supporting_store_data['accepted_plan'] ?? null;
        $row['expected_benefit_en'] = $advisor['expected_benefit_en'] ?? $row['expected_benefit'] ?? '';
        $benefitArRaw = (string) ($advisor['expected_benefit_ar'] ?? '');
        $row['expected_benefit_ar'] = ($benefitArRaw !== '' && ! \App\Support\GrowthLocaleCopy::looksLatinOnly($benefitArRaw))
            ? $benefitArRaw
            : \App\Support\GrowthLocaleCopy::benefitAr($actionKey, (string) ($row['expected_benefit_en'] ?? ''));
        $rawSteps = is_array($advisor['implementation_steps_ar'] ?? null)
            ? $advisor['implementation_steps_ar']
            : (is_array($row['implementation_steps'] ?? null) ? $row['implementation_steps'] : []);
        $row['implementation_steps_ar'] = \App\Support\GrowthLocaleCopy::stepsAr(
            array_values(array_filter(array_map(
                static fn ($s) => is_string($s) ? $s : '',
                $rawSteps
            ), static fn ($s) => $s !== ''))
        );

        return $row;
    }

    /**
     * Inspect plan / diff for a recommendation before approving.
     */
    public function plan(Request $request, string $id): JsonResponse
    {
        $storeId = $this->requireStoreId($request);
        if ($storeId instanceof JsonResponse) {
            return $storeId;
        }

        $store = Store::query()->findOrFail($storeId);
        $rec = StoreGrowthRecommendation::query()->forStore($storeId)->findOrFail($id);

        $plan = $this->executor->planAction($store, $rec);

        return response()->json([
            'ok' => true,
            'data' => $plan,
        ]);
    }

    /**
     * Execute an approved recommendation.
     */
    public function execute(Request $request, string $id): JsonResponse
    {
        $storeId = $this->requireStoreId($request);
        if ($storeId instanceof JsonResponse) {
            return $storeId;
        }

        $store = Store::query()->findOrFail($storeId);
        $rec = StoreGrowthRecommendation::query()->forStore($storeId)->findOrFail($id);

        $setting = StoreGrowthAdvisorSetting::query()->where('store_id', $storeId)->first();
        $mode = $setting ? $setting->execution_mode : 'merchant_approval';

        $userId = $request->user()?->id;
        $result = $this->executor->executeApprovedAction($store, $rec, $userId, $mode);

        $status = ($result['ok'] ?? false) ? 200 : (($result['code'] ?? '') === 'insufficient_credits' ? 402 : 422);

        return response()->json($result, $status);
    }

    /**
     * Skip a recommendation.
     */
    public function skip(Request $request, string $id): JsonResponse
    {
        $storeId = $this->requireStoreId($request);
        if ($storeId instanceof JsonResponse) {
            return $storeId;
        }

        $rec = StoreGrowthRecommendation::query()->forStore($storeId)->findOrFail($id);
        $rec->update(['status' => 'skipped']);

        return response()->json([
            'ok' => true,
            'message' => 'Recommendation dismissed.',
            'data' => $rec,
        ]);
    }

    /**
     * Rollback an executed action and restore previous database state.
     */
    public function rollback(Request $request, string $id): JsonResponse
    {
        $storeId = $this->requireStoreId($request);
        if ($storeId instanceof JsonResponse) {
            return $storeId;
        }

        $action = StoreGrowthAction::query()->forStore($storeId)->findOrFail($id);
        $userId = $request->user()?->id;

        $result = $this->executor->rollbackAction($action, $userId);
        $status = ($result['ok'] ?? false) ? 200 : 422;

        return response()->json($result, $status);
    }

    /**
     * Update Advisor Settings & Execution Mode.
     */
    public function updateSettings(Request $request): JsonResponse
    {
        $storeId = $this->requireStoreId($request);
        if ($storeId instanceof JsonResponse) {
            return $storeId;
        }

        $validated = $request->validate([
            'execution_mode' => ['sometimes', 'in:recommendation_only,merchant_approval,preapproved_automation'],
            'auto_daily_audit' => ['sometimes', 'boolean'],
            'auto_apply_seo' => ['sometimes', 'boolean'],
            'auto_apply_cart_recovery' => ['sometimes', 'boolean'],
            'daily_credit_limit' => ['sometimes', 'integer', 'min:10', 'max:5000'],
            'monthly_credit_limit' => ['sometimes', 'integer', 'min:50', 'max:50000'],
        ]);

        $setting = StoreGrowthAdvisorSetting::query()->firstOrCreate(
            ['store_id' => $storeId],
            ['id' => 'gas-' . Str::lower(Str::random(10))]
        );

        $setting->update($validated);

        return response()->json([
            'ok' => true,
            'message' => 'Advisor settings updated successfully.',
            'data' => $setting->fresh(),
        ]);
    }

    /**
     * Optimization Audit & Rollback History.
     */
    public function history(Request $request): JsonResponse
    {
        $storeId = $this->requireStoreId($request);
        if ($storeId instanceof JsonResponse) {
            return $storeId;
        }

        $history = StoreGrowthAction::query()->forStore($storeId)
            ->with('recommendation')
            ->latest()
            ->paginate(20);

        return response()->json([
            'ok' => true,
            'data' => $history,
        ]);
    }
}
