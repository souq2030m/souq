<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\Social\BundleSocialClient;
use App\Services\Social\BundleSocialSecrets;
use App\Support\BundleSocialBilling;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class MasterBundleSocialController extends Controller
{
    public function __construct(private readonly BundleSocialClient $client) {}

    public function show(Request $request): JsonResponse
    {
        if ($deny = $this->deny($request)) {
            return $deny;
        }
        $this->ensure();

        return response()->json(['ok' => true, 'data' => $this->payload()]);
    }

    public function saveKey(Request $request): JsonResponse
    {
        if ($deny = $this->deny($request)) {
            return $deny;
        }
        $this->ensure();
        $key = trim((string) $request->input('api_key', ''));
        if (strlen($key) < 12) {
            return response()->json(['message' => 'A real bundle.social API key is required.'], 422);
        }
        DB::table('bundle_social_org')->where('id', 1)->update([
            'api_key' => BundleSocialSecrets::encrypt($key),
            'connection_status' => 'untested',
            'last_error' => null,
            'updated_at' => now(),
        ]);
        $this->log('save_key', true, null, null, null);

        return response()->json(['ok' => true, 'key' => BundleSocialSecrets::mask($key)]);
    }

    public function savePlan(Request $request): JsonResponse
    {
        if ($deny = $this->deny($request)) {
            return $deny;
        }
        $this->ensure();
        $plan = strtolower((string) $request->input('plan', ''));
        if (! in_array($plan, ['free', 'pro', 'business'], true)) {
            return response()->json(['message' => 'plan must be free, pro, or business'], 422);
        }
        DB::table('bundle_social_org')->where('id', 1)->update(['plan' => $plan, 'updated_at' => now()]);
        $this->log('save_plan', true, null, null, 'Manual plan record. Provider subscription is confirmed only by Test connection.');

        return response()->json(['ok' => true, 'plan' => $plan]);
    }

    public function saveSettings(Request $request): JsonResponse
    {
        if ($deny = $this->deny($request)) {
            return $deny;
        }
        $this->ensure();
        $env = strtolower(trim((string) $request->input('environment', 'live')));
        if (! in_array($env, ['live', 'sandbox'], true)) {
            return response()->json(['message' => 'environment must be live or sandbox'], 422);
        }
        $webhookUrl = trim((string) $request->input('webhook_url', ''));
        if ($webhookUrl !== '' && ! preg_match('#^https://#i', $webhookUrl)) {
            return response()->json(['message' => 'Webhook URL must be HTTPS.'], 422);
        }
        $update = [
            'environment' => $env,
            'webhook_url' => $webhookUrl !== '' ? $webhookUrl : null,
            'updated_at' => now(),
        ];
        $secret = trim((string) $request->input('webhook_secret', ''));
        if ($secret !== '') {
            $update['webhook_secret'] = BundleSocialSecrets::encrypt($secret);
        }
        DB::table('bundle_social_org')->where('id', 1)->update($update);
        $this->log('save_settings', true, null, null, null);

        return response()->json(['ok' => true, 'data' => $this->payload()]);
    }

    public function setEnabled(Request $request): JsonResponse
    {
        if ($deny = $this->deny($request)) {
            return $deny;
        }
        $this->ensure();
        $enabled = filter_var($request->input('enabled', true), FILTER_VALIDATE_BOOLEAN);
        DB::table('bundle_social_org')->where('id', 1)->update([
            'enabled' => $enabled ? 1 : 0,
            'updated_at' => now(),
        ]);
        $this->log($enabled ? 'enable' : 'disable', true, null, null, null);

        return response()->json(['ok' => true, 'enabled' => $enabled]);
    }

    public function disconnect(Request $request): JsonResponse
    {
        if ($deny = $this->deny($request)) {
            return $deny;
        }
        $this->ensure();
        DB::table('bundle_social_org')->where('id', 1)->update([
            'api_key' => null,
            'enabled' => 0,
            'connection_status' => 'disconnected',
            'organization_id' => null,
            'organization_name' => null,
            'provider_plan' => null,
            'subscription_status' => null,
            'trial_starts_at' => null,
            'trial_ends_at' => null,
            'last_error' => null,
            'updated_at' => now(),
        ]);
        $this->log('disconnect', true, null, null, null);

        return response()->json(['ok' => true, 'connection_status' => 'disconnected']);
    }

    public function logs(Request $request): JsonResponse
    {
        if ($deny = $this->deny($request)) {
            return $deny;
        }
        $this->ensure();
        $rows = Schema::hasTable('bundle_social_api_logs')
            ? DB::table('bundle_social_api_logs')->orderByDesc('created_at')->limit(80)->get()
            : [];

        return response()->json(['ok' => true, 'data' => $rows]);
    }

    public function test(Request $request): JsonResponse
    {
        if ($deny = $this->deny($request)) {
            return $deny;
        }
        $this->ensure();
        $org = DB::table('bundle_social_org')->where('id', 1)->first();
        $key = BundleSocialSecrets::decrypt($org->api_key ?? '');
        if ($key === '') {
            return response()->json(['ok' => false, 'message' => 'Save the bundle.social API key first.'], 409);
        }
        $res = $this->client->request($key, 'GET', 'organization/');
        $latency = (int) ($res['latency_ms'] ?? 0);
        if (! $res['ok']) {
            DB::table('bundle_social_org')->where('id', 1)->update([
                'connection_status' => 'failed',
                'last_error' => $res['error'],
                'last_tested_at' => now(),
                'last_fail_at' => now(),
                'last_http_status' => (int) ($res['status'] ?: 502),
                'last_latency_ms' => $latency,
                'updated_at' => now(),
            ]);
            $this->log('test', false, (int) ($res['status'] ?: 502), $latency, (string) $res['error']);

            return response()->json([
                'ok' => false,
                'message' => 'API Connection Failed',
                'error' => $res['error'],
                'http_status' => (int) ($res['status'] ?: 502),
                'latency_ms' => $latency,
                'data' => $res['json'],
            ], (int) ($res['status'] ?: 502));
        }
        $json = is_array($res['json']) ? $res['json'] : [];
        $sub = is_array($json['subscription'] ?? null) ? $json['subscription'] : [];
        $tier = strtolower((string) ($sub['tier'] ?? ''));
        $providerPlan = in_array($tier, ['free', 'pro', 'business', 'enterprise'], true) ? $tier : null;
        $update = [
            'connection_status' => 'connected',
            'organization_id' => (string) ($json['id'] ?? ''),
            'organization_name' => (string) ($json['name'] ?? ''),
            'provider_plan' => $providerPlan,
            'subscription_status' => isset($sub['status']) ? (string) $sub['status'] : null,
            'trial_starts_at' => $this->ts($sub['trialStart'] ?? null),
            'trial_ends_at' => $this->ts($sub['trialEnd'] ?? null),
            'billing_interval' => isset($sub['billingInterval']) ? strtolower((string) $sub['billingInterval']) : null,
            'period_starts_at' => $this->ts($sub['currentPeriodStart'] ?? null),
            'period_ends_at' => $this->ts($sub['currentPeriodEnd'] ?? null),
            'cancel_at_period_end' => ! empty($sub['cancelAtPeriodEnd']) ? 1 : 0,
            'max_monthly_posts' => isset($sub['maxMonthlyPosts']) ? (int) $sub['maxMonthlyPosts'] : null,
            'max_monthly_comments' => isset($sub['maxMonthlyComments']) ? (int) $sub['maxMonthlyComments'] : null,
            'last_error' => null,
            'last_tested_at' => now(),
            'last_success_at' => now(),
            'last_http_status' => (int) ($res['status'] ?: 200),
            'last_latency_ms' => $latency,
            'updated_at' => now(),
        ];
        if ($providerPlan && in_array($providerPlan, ['free', 'pro', 'business'], true)) {
            $update['plan'] = $providerPlan;
        }
        DB::table('bundle_social_org')->where('id', 1)->update($update);
        $this->log('test', true, (int) ($res['status'] ?: 200), $latency, null);

        return response()->json([
            'ok' => true,
            'message' => 'API Connected Successfully',
            'http_status' => (int) ($res['status'] ?: 200),
            'latency_ms' => $latency,
            'data' => $this->payload(),
        ]);
    }

    public function review(Request $request, string $id, string $action): JsonResponse
    {
        if ($deny = $this->deny($request)) {
            return $deny;
        }
        $this->ensure();
        $pay = DB::table('bundle_social_payments')->where('id', $id)->first();
        if (! $pay) {
            return response()->json(['message' => 'Payment not found'], 404);
        }
        $status = $action === 'approve' ? 'approved' : 'rejected';
        DB::table('bundle_social_payments')->where('id', $id)->update([
            'status' => $status,
            'reviewed_by' => 'Master Admin',
            'reviewed_at' => now(),
            'notes' => $request->input('notes', $pay->notes),
            'updated_at' => now(),
        ]);
        $team = null;
        if ($status === 'approved') {
            $team = app(BundleSocialController::class)->ensureTeamForStore((string) $pay->store_id);
        }

        return response()->json(['ok' => true, 'status' => $status, 'store_id' => $pay->store_id, 'team' => $team]);
    }

    public function saveBilling(Request $request): JsonResponse
    {
        if ($deny = $this->deny($request)) {
            return $deny;
        }
        $this->ensure();
        $freeEnabled = filter_var($request->input('free_enabled', true), FILTER_VALIDATE_BOOLEAN);
        $trialEnabled = filter_var($request->input('trial_enabled', false), FILTER_VALIDATE_BOOLEAN);
        $days = (int) $request->input('trial_duration_days', 14);
        if ($days < 1 || $days > 30) {
            return response()->json(['message' => 'trial_duration_days must be between 1 and 30'], 422);
        }
        $limit = (int) $request->input('free_team_limit', 3);
        if ($limit < 1 || $limit > 3) {
            return response()->json(['message' => 'Free team limit cannot exceed the official 3 teams.'], 422);
        }
        $usd = $request->input('paid_price_usd', null);
        $sar = $request->input('merchant_price_sar', null);
        $cost = $request->input('provider_cost_usd', null);
        $update = [
            'free_enabled' => $freeEnabled ? 1 : 0,
            'trial_enabled' => $trialEnabled ? 1 : 0,
            'trial_duration_days' => $days,
            'free_team_limit' => $limit,
            'updated_at' => now(),
        ];
        if ($usd !== null && $usd !== '') {
            if ((float) $usd < 0) {
                return response()->json(['message' => 'paid_price_usd must be 0 or more'], 422);
            }
            $update['paid_price_usd'] = (float) $usd;
        }
        if ($sar === '' || $sar === null) {
            $update['merchant_price_sar'] = null;
        } elseif (is_numeric($sar) && (float) $sar >= 0) {
            $update['merchant_price_sar'] = (float) $sar;
        } else {
            return response()->json(['message' => 'merchant_price_sar must be empty or 0+'], 422);
        }
        if ($cost === '' || $cost === null) {
            $update['provider_cost_usd'] = null;
        } elseif (is_numeric($cost) && (float) $cost >= 0) {
            $update['provider_cost_usd'] = (float) $cost;
        } else {
            return response()->json(['message' => 'provider_cost_usd must be empty or 0+'], 422);
        }
        DB::table('bundle_social_org')->where('id', 1)->update($update);
        $this->log('save_billing', true, null, null, 'Souq merchant price and provider cost saved separately. Paid status still needs provider confirmation or Master payment approve.');

        return response()->json(['ok' => true, 'data' => $this->payload()]);
    }

    public function storeAccess(Request $request, string $storeId, string $action): JsonResponse
    {
        if ($deny = $this->deny($request)) {
            return $deny;
        }
        $this->ensure();
        $storeId = trim($storeId);
        if ($storeId === '') {
            return response()->json(['message' => 'store_id is required'], 422);
        }
        $team = DB::table('bundle_social_teams')->where('store_id', $storeId)->first();
        if (! $team) {
            DB::table('bundle_social_teams')->insert([
                'store_id' => $storeId,
                'team_id' => null,
                'slot_type' => 'free',
                'status' => 'pending',
                'access_status' => 'active',
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
        if ($action === 'suspend') {
            DB::table('bundle_social_teams')->where('store_id', $storeId)->update([
                'access_status' => 'suspended',
                'suspend_reason' => mb_substr(trim((string) $request->input('reason', 'Suspended by Master Admin')), 0, 255),
                'updated_at' => now(),
            ]);
            $this->log('suspend_store', true, null, null, $storeId);

            return response()->json(['ok' => true, 'store_id' => $storeId, 'access_status' => 'suspended']);
        }
        if ($action === 'reactivate') {
            DB::table('bundle_social_teams')->where('store_id', $storeId)->update([
                'access_status' => 'active',
                'suspend_reason' => null,
                'updated_at' => now(),
            ]);
            $this->log('reactivate_store', true, null, null, $storeId);

            return response()->json(['ok' => true, 'store_id' => $storeId, 'access_status' => 'active']);
        }
        if ($action === 'activate') {
            DB::table('bundle_social_teams')->where('store_id', $storeId)->update([
                'commercial_manual' => 'paid',
                'slot_type' => 'paid',
                'manual_activated_at' => now(),
                'access_status' => 'active',
                'updated_at' => now(),
            ]);
            $ensured = app(BundleSocialController::class)->ensureTeamForStore($storeId);
            $this->log('manual_activate', true, null, null, $storeId);

            return response()->json(['ok' => true, 'store_id' => $storeId, 'commercial_manual' => 'paid', 'team' => $ensured]);
        }

        return response()->json(['message' => 'Unknown store action'], 422);
    }

    private function payload(): array
    {
        $org = DB::table('bundle_social_org')->where('id', 1)->first();

        return [
            'provider' => 'bundle.social',
            'endpoint' => BundleSocialClient::BASE,
            'environment' => $org->environment ?? 'live',
            'enabled' => (bool) ($org->enabled ?? true),
            'plan' => $org->plan ?? 'free',
            'provider_plan' => $org->provider_plan ?? null,
            'subscription_status' => $org->subscription_status ?? null,
            'trial_starts_at' => $org->trial_starts_at ?? null,
            'trial_ends_at' => $org->trial_ends_at ?? null,
            'trial_active' => BundleSocialBilling::trialActive($org),
            'trial_remaining_days' => BundleSocialBilling::trialRemainingDays($org),
            'plan_state' => BundleSocialBilling::planState($org),
            'provider_plan_confirmed' => BundleSocialBilling::confirmedPlan($org),
            'free_enabled' => (bool) ($org->free_enabled ?? true),
            'trial_enabled' => (bool) ($org->trial_enabled ?? false),
            'trial_duration_days' => (int) ($org->trial_duration_days ?? 14),
            'merchant_price_sar' => isset($org->merchant_price_sar) && $org->merchant_price_sar !== null ? (float) $org->merchant_price_sar : null,
            'provider_cost_usd' => BundleSocialBilling::providerCostUsd($org),
            'provider_cost_override_usd' => isset($org->provider_cost_usd) && $org->provider_cost_usd !== null ? (float) $org->provider_cost_usd : null,
            'official_catalog' => BundleSocialBilling::officialCatalog(),
            'entitlements' => BundleSocialBilling::entitlements($org),
            'billing_interval' => $org->billing_interval ?? null,
            'period_starts_at' => $org->period_starts_at ?? null,
            'period_ends_at' => $org->period_ends_at ?? null,
            'cancel_at_period_end' => (bool) ($org->cancel_at_period_end ?? false),
            'free_team_limit' => (int) ($org->free_team_limit ?? 3),
            'free_teams_used' => (int) DB::table('bundle_social_teams')->where('slot_type', 'free')->whereNotNull('team_id')->where('team_id', '!=', '')->count(),
            'paid_price_usd' => (float) ($org->paid_price_usd ?? 100),
            'connection_status' => $org->connection_status ?? 'untested',
            'organization_id' => $org->organization_id ?? null,
            'organization_name' => $org->organization_name ?? null,
            'webhook_url' => $org->webhook_url ?? null,
            'webhook_secret' => BundleSocialSecrets::mask($org->webhook_secret ?? ''),
            'last_error' => $org->last_error ?? null,
            'last_tested_at' => $org->last_tested_at ?? null,
            'last_success_at' => $org->last_success_at ?? null,
            'last_fail_at' => $org->last_fail_at ?? null,
            'last_http_status' => $org->last_http_status ?? null,
            'last_latency_ms' => $org->last_latency_ms ?? null,
            'key' => BundleSocialSecrets::mask($org->api_key ?? ''),
            'teams' => DB::table('bundle_social_teams')->orderByDesc('updated_at')->get(),
            'payments' => DB::table('bundle_social_payments')->orderByDesc('created_at')->limit(80)->get(),
        ];
    }

    private function deny(Request $request): ?JsonResponse
    {
        $user = $request->user();
        if (! $user || ($user->role ?? '') !== 'super_admin') {
            return response()->json(['message' => 'Super Admin access required.'], 403);
        }

        return null;
    }

    private function log(string $action, bool $ok, ?int $status, ?int $latency, ?string $error): void
    {
        if (! Schema::hasTable('bundle_social_api_logs')) {
            return;
        }
        DB::table('bundle_social_api_logs')->insert([
            'id' => 'bsl_'.Str::lower(Str::random(16)),
            'action' => $action,
            'ok' => $ok ? 1 : 0,
            'http_status' => $status,
            'latency_ms' => $latency,
            'error' => $error !== null ? mb_substr($error, 0, 500) : null,
            'created_at' => now(),
        ]);
    }

    private function ts(mixed $value): ?string
    {
        $raw = trim((string) $value);
        if ($raw === '') {
            return null;
        }
        try {
            return \Carbon\Carbon::parse($raw)->toDateTimeString();
        } catch (\Throwable $e) {
            return null;
        }
    }

    private function ensure(): void
    {
        if (! Schema::hasTable('bundle_social_org')) {
            Schema::create('bundle_social_org', function ($table) {
                $table->unsignedTinyInteger('id')->primary();
                $table->text('api_key')->nullable();
                $table->string('plan', 16)->default('free');
                $table->unsignedTinyInteger('free_team_limit')->default(3);
                $table->decimal('paid_price_usd', 8, 2)->default(100);
                $table->string('connection_status', 24)->default('untested');
                $table->string('organization_id', 80)->nullable();
                $table->string('organization_name', 191)->nullable();
                $table->text('last_error')->nullable();
                $table->timestamp('last_tested_at')->nullable();
                $table->timestamps();
            });
        }
        if (! Schema::hasTable('bundle_social_teams')) {
            Schema::create('bundle_social_teams', function ($table) {
                $table->string('store_id', 64)->primary();
                $table->string('team_id', 80)->nullable();
                $table->string('slot_type', 16)->default('free');
                $table->string('status', 24)->default('pending');
                $table->text('last_error')->nullable();
                $table->timestamps();
            });
        }
        if (! Schema::hasTable('bundle_social_payments')) {
            Schema::create('bundle_social_payments', function ($table) {
                $table->string('id', 64)->primary();
                $table->string('store_id', 64);
                $table->decimal('amount_usd', 8, 2)->default(100);
                $table->string('transaction_ref', 128);
                $table->string('sender_name', 128)->nullable();
                $table->string('payment_method', 64)->nullable();
                $table->string('status', 24)->default('pending');
                $table->text('notes')->nullable();
                $table->string('reviewed_by', 80)->nullable();
                $table->timestamp('reviewed_at')->nullable();
                $table->timestamps();
            });
        }
        $this->ensureColumns();
        app(BundleSocialController::class)->ensureReady();
        if (! DB::table('bundle_social_org')->where('id', 1)->exists()) {
            DB::table('bundle_social_org')->insert([
                'id' => 1,
                'plan' => 'free',
                'free_team_limit' => 3,
                'paid_price_usd' => 100,
                'connection_status' => 'untested',
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
    }

    private function ensureColumns(): void
    {
        if (! Schema::hasTable('bundle_social_org')) {
            return;
        }
        $missing = false;
        foreach (['enabled', 'environment', 'webhook_url', 'webhook_secret', 'provider_plan', 'subscription_status', 'trial_starts_at', 'trial_ends_at', 'last_success_at', 'last_fail_at', 'last_http_status', 'last_latency_ms'] as $column) {
            if (! Schema::hasColumn('bundle_social_org', $column)) {
                $missing = true;
                break;
            }
        }
        if ($missing) {
        Schema::table('bundle_social_org', function ($table) {
            if (! Schema::hasColumn('bundle_social_org', 'enabled')) {
                $table->boolean('enabled')->default(true);
            }
            if (! Schema::hasColumn('bundle_social_org', 'environment')) {
                $table->string('environment', 16)->default('live');
            }
            if (! Schema::hasColumn('bundle_social_org', 'webhook_url')) {
                $table->string('webhook_url', 500)->nullable();
            }
            if (! Schema::hasColumn('bundle_social_org', 'webhook_secret')) {
                $table->text('webhook_secret')->nullable();
            }
            if (! Schema::hasColumn('bundle_social_org', 'provider_plan')) {
                $table->string('provider_plan', 24)->nullable();
            }
            if (! Schema::hasColumn('bundle_social_org', 'subscription_status')) {
                $table->string('subscription_status', 32)->nullable();
            }
            if (! Schema::hasColumn('bundle_social_org', 'trial_starts_at')) {
                $table->timestamp('trial_starts_at')->nullable();
            }
            if (! Schema::hasColumn('bundle_social_org', 'trial_ends_at')) {
                $table->timestamp('trial_ends_at')->nullable();
            }
            if (! Schema::hasColumn('bundle_social_org', 'last_success_at')) {
                $table->timestamp('last_success_at')->nullable();
            }
            if (! Schema::hasColumn('bundle_social_org', 'last_fail_at')) {
                $table->timestamp('last_fail_at')->nullable();
            }
            if (! Schema::hasColumn('bundle_social_org', 'last_http_status')) {
                $table->unsignedSmallInteger('last_http_status')->nullable();
            }
            if (! Schema::hasColumn('bundle_social_org', 'last_latency_ms')) {
                $table->unsignedInteger('last_latency_ms')->nullable();
            }
        });
        }
        if (! Schema::hasTable('bundle_social_api_logs')) {
            Schema::create('bundle_social_api_logs', function ($table) {
                $table->string('id', 64)->primary();
                $table->string('action', 48);
                $table->boolean('ok')->default(false);
                $table->unsignedSmallInteger('http_status')->nullable();
                $table->unsignedInteger('latency_ms')->nullable();
                $table->string('error', 500)->nullable();
                $table->timestamp('created_at')->nullable();
            });
        }
    }
}
