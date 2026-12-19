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

class BundleSocialController extends Controller
{
    use ResolvesStoreId;

    private const PLATFORMS = [
        'TIKTOK', 'YOUTUBE', 'INSTAGRAM', 'FACEBOOK', 'TWITTER', 'THREADS', 'LINKEDIN',
        'PINTEREST', 'REDDIT', 'MASTODON', 'DISCORD', 'SLACK', 'BLUESKY', 'GOOGLE_BUSINESS', 'SNAPCHAT',
    ];

    private const COMMENT_PLATFORMS = [
        'TIKTOK', 'YOUTUBE', 'INSTAGRAM', 'FACEBOOK', 'TWITTER', 'THREADS', 'LINKEDIN', 'REDDIT', 'MASTODON', 'DISCORD', 'SLACK', 'BLUESKY',
    ];

    public function __construct(private readonly BundleSocialClient $client) {}

    public function ensureReady(): void
    {
        $this->ensureTables();
    }

    public function status(Request $request): JsonResponse
    {
        $storeId = $this->requireStoreId($request);
        if ($storeId instanceof JsonResponse) {
            return $storeId;
        }
        $this->ensureTables();

        return response()->json(['ok' => true, 'data' => $this->statusPayload($storeId)]);
    }

    public function ensureTeam(Request $request): JsonResponse
    {
        $storeId = $this->requireStoreId($request);
        if ($storeId instanceof JsonResponse) {
            return $storeId;
        }
        $ensured = $this->ensureTeamRow($storeId);
        if (! $ensured['ok']) {
            return response()->json(['ok' => false, 'message' => $ensured['message']], $ensured['code']);
        }

        return response()->json(['ok' => true, 'data' => $this->statusPayload($storeId)]);
    }

    public function pay(Request $request): JsonResponse
    {
        $storeId = $this->requireStoreId($request);
        if ($storeId instanceof JsonResponse) {
            return $storeId;
        }
        $this->ensureTables();
        $data = $request->validate([
            'transaction_ref' => ['required', 'string', 'min:3', 'max:128'],
            'sender_name' => ['nullable', 'string', 'max:128'],
            'payment_method' => ['nullable', 'string', 'max:64'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);
        $org = $this->org();
        $id = 'bsp_'.Str::lower(Str::random(16));
        $row = [
            'id' => $id,
            'store_id' => $storeId,
            'amount_usd' => (float) ($org->paid_price_usd ?? 100),
            'transaction_ref' => $data['transaction_ref'],
            'sender_name' => $data['sender_name'] ?? null,
            'payment_method' => $data['payment_method'] ?? 'bank',
            'status' => 'pending',
            'notes' => $data['notes'] ?? null,
            'created_at' => now(),
            'updated_at' => now(),
        ];
        if (Schema::hasColumn('bundle_social_payments', 'amount_sar') && isset($org->merchant_price_sar) && $org->merchant_price_sar !== null) {
            $row['amount_sar'] = (float) $org->merchant_price_sar;
        }
        DB::table('bundle_social_payments')->insert($row);

        return response()->json(['ok' => true, 'status' => 'pending', 'id' => $id, 'message' => 'Payment stays pending until Master approves.']);
    }

    public function ads(): JsonResponse
    {
        return response()->json([
            'ok' => true,
            'available' => false,
            'items' => [],
            'message' => 'bundle.social Ads API is not available yet. No campaigns are shown.',
        ]);
    }

    public function accounts(Request $request): JsonResponse
    {
        $gate = $this->gate($request);
        if ($gate instanceof JsonResponse) {
            return $gate;
        }
        $res = $this->client->request($gate['key'], 'GET', 'team/'.$gate['team_id']);
        if (! $res['ok']) {
            return $this->fail($res);
        }

        return response()->json([
            'ok' => true,
            'store_id' => $gate['store_id'],
            'team_id' => $gate['team_id'],
            'twitter_unlocked' => $gate['paid'],
            'data' => $this->mapAccounts(is_array($res['json']) ? $res['json'] : []),
        ]);
    }

    public function connect(Request $request): JsonResponse
    {
        $gate = $this->gate($request);
        if ($gate instanceof JsonResponse) {
            return $gate;
        }
        $type = strtoupper((string) $request->input('type', ''));
        if (! in_array($type, self::PLATFORMS, true)) {
            return response()->json(['message' => 'Unknown platform'], 422);
        }
        if ($type === 'TWITTER' && ! $gate['paid']) {
            return response()->json(['message' => 'Twitter/X opens after $100 payment and Master approval.', 'twitter_locked' => true], 402);
        }
        $redirect = (string) $request->input('redirectUrl', '');
        if ($redirect === '' || ! preg_match('#^https?://#i', $redirect)) {
            return response()->json(['message' => 'redirectUrl is required'], 422);
        }
        $body = ['type' => $type, 'teamId' => $gate['team_id'], 'redirectUrl' => $redirect];
        if (in_array($type, ['INSTAGRAM', 'FACEBOOK'], true)) {
            $body['withMessagingScope'] = true;
        }
        if ($type === 'MASTODON') {
            $server = trim((string) $request->input('serverUrl', ''));
            if ($server === '') {
                return response()->json(['message' => 'Mastodon needs serverUrl'], 422);
            }
            $body['serverUrl'] = $server;
        }
        $res = $this->client->request($gate['key'], 'POST', 'social-account/connect', [], $body);

        return $res['ok'] ? response()->json(['ok' => true, 'data' => $res['json']]) : $this->fail($res);
    }

    public function disconnect(Request $request): JsonResponse
    {
        $gate = $this->gate($request);
        if ($gate instanceof JsonResponse) {
            return $gate;
        }
        $type = strtoupper((string) $request->input('type', ''));
        $res = $this->client->request($gate['key'], 'DELETE', 'social-account/disconnect', [], [
            'type' => $type,
            'teamId' => $gate['team_id'],
        ]);

        return $res['ok'] ? response()->json(['ok' => true, 'data' => $res['json']]) : $this->fail($res);
    }

    public function posts(Request $request): JsonResponse
    {
        $gate = $this->gate($request);
        if ($gate instanceof JsonResponse) {
            return $gate;
        }
        $query = ['teamId' => $gate['team_id'], 'limit' => 50, 'offset' => 0];
        if ($request->filled('status')) {
            $query['status'] = (string) $request->query('status');
        }
        $res = $this->client->request($gate['key'], 'GET', 'post/', $query);

        return $res['ok'] ? response()->json(['ok' => true, 'data' => $res['json']]) : $this->fail($res);
    }

    public function createPost(Request $request): JsonResponse
    {
        $gate = $this->gate($request);
        if ($gate instanceof JsonResponse) {
            return $gate;
        }
        $types = array_values(array_unique(array_map('strtoupper', (array) $request->input('socialAccountTypes', []))));
        $text = trim((string) $request->input('text', ''));
        if ($types === [] || $text === '') {
            return response()->json(['message' => 'Select platforms and enter post text'], 422);
        }
        if (in_array('TWITTER', $types, true) && ! $gate['paid']) {
            return response()->json(['message' => 'Twitter/X opens after $100 payment and Master approval.', 'twitter_locked' => true], 402);
        }
        $data = [];
        foreach ($types as $type) {
            $data[$type] = ['text' => $text];
        }
        $mediaUrl = trim((string) $request->input('mediaUrl', ''));
        if ($mediaUrl !== '') {
            $up = $this->client->request($gate['key'], 'POST', 'upload/from-url', [], ['teamId' => $gate['team_id'], 'url' => $mediaUrl]);
            if (! $up['ok'] || empty($up['json']['id'])) {
                return $this->fail($up);
            }
            foreach ($types as $type) {
                $data[$type]['uploadIds'] = [(string) $up['json']['id']];
            }
        }
        $status = strtoupper((string) $request->input('status', 'SCHEDULED'));
        if (! in_array($status, ['DRAFT', 'SCHEDULED'], true)) {
            $status = 'SCHEDULED';
        }
        $res = $this->client->request($gate['key'], 'POST', 'post/', [], [
            'teamId' => $gate['team_id'],
            'title' => mb_substr($text, 0, 80),
            'postDate' => (string) ($request->input('postDate') ?: now()->toIso8601String()),
            'status' => $status,
            'socialAccountTypes' => $types,
            'data' => $data,
        ]);

        return $res['ok'] ? response()->json(['ok' => true, 'data' => $res['json']]) : $this->fail($res);
    }

    public function comments(Request $request): JsonResponse
    {
        $gate = $this->gate($request);
        if ($gate instanceof JsonResponse) {
            return $gate;
        }
        $postId = trim((string) $request->query('postId', ''));
        $res = $postId === ''
            ? $this->client->request($gate['key'], 'GET', 'comment/', ['teamId' => $gate['team_id'], 'limit' => 50, 'offset' => 0])
            : $this->client->request($gate['key'], 'GET', 'comment/import/comments', ['teamId' => $gate['team_id'], 'postId' => $postId, 'limit' => 50, 'offset' => 0]);

        return $res['ok'] ? response()->json(['ok' => true, 'data' => $res['json']]) : $this->fail($res);
    }

    public function importComments(Request $request): JsonResponse
    {
        $gate = $this->gate($request);
        if ($gate instanceof JsonResponse) {
            return $gate;
        }
        $res = $this->client->request($gate['key'], 'POST', 'comment/import', [], [
            'teamId' => $gate['team_id'],
            'postId' => (string) $request->input('postId', ''),
            'socialAccountType' => strtoupper((string) $request->input('socialAccountType', '')),
        ]);

        return $res['ok'] ? response()->json(['ok' => true, 'data' => $res['json']]) : $this->fail($res);
    }

    public function createComment(Request $request): JsonResponse
    {
        $gate = $this->gate($request);
        if ($gate instanceof JsonResponse) {
            return $gate;
        }
        $type = strtoupper((string) $request->input('socialAccountType', ''));
        $text = trim((string) $request->input('text', ''));
        if ($type === 'TWITTER' && ! $gate['paid']) {
            return response()->json(['message' => 'Twitter/X comments open after $100 payment and Master approval.'], 402);
        }
        $res = $this->client->request($gate['key'], 'POST', 'comment/', [], [
            'teamId' => $gate['team_id'],
            'title' => mb_substr($text !== '' ? $text : 'Comment', 0, 80),
            'internalPostId' => (string) $request->input('postId', ''),
            'postDate' => now()->toIso8601String(),
            'status' => 'SCHEDULED',
            'socialAccountTypes' => [$type],
            'data' => [$type => ['text' => $text]],
            'fetchedParentCommentId' => $request->input('fetchedParentCommentId'),
        ]);

        return $res['ok'] ? response()->json(['ok' => true, 'data' => $res['json']]) : $this->fail($res);
    }

    public function analytics(Request $request): JsonResponse
    {
        $gate = $this->gate($request);
        if ($gate instanceof JsonResponse) {
            return $gate;
        }
        $type = strtoupper((string) $request->query('platformType', ''));
        if ($type === '') {
            return response()->json(['message' => 'platformType is required'], 422);
        }
        if (! BundleSocialBilling::analyticsAllowed($this->org())) {
            return response()->json([
                'ok' => false,
                'message' => 'Analytics stay closed until the provider confirms a paid plan or an active Pro trial.',
            ], 402);
        }
        $res = $this->client->request($gate['key'], 'GET', 'analytics/social-account', [
            'teamId' => $gate['team_id'],
            'platformType' => $type,
        ]);

        return $res['ok'] ? response()->json(['ok' => true, 'data' => $res['json']]) : $this->fail($res);
    }

    public function conversations(Request $request): JsonResponse
    {
        $gate = $this->gate($request);
        if ($gate instanceof JsonResponse) {
            return $gate;
        }
        if (! BundleSocialBilling::messagingAllowed($this->org())) {
            return response()->json([
                'ok' => false,
                'message' => 'Direct messages stay closed until the provider confirms Pro or Business. Free does not include DMs.',
            ], 402);
        }
        $res = $this->client->request($gate['key'], 'GET', 'conversations/', [
            'teamId' => $gate['team_id'],
            'limit' => 40,
            'offset' => 0,
        ]);

        return $res['ok'] ? response()->json(['ok' => true, 'data' => $res['json']]) : $this->fail($res);
    }

    public function messages(Request $request, string $id): JsonResponse
    {
        $gate = $this->gate($request);
        if ($gate instanceof JsonResponse) {
            return $gate;
        }
        if (! BundleSocialBilling::messagingAllowed($this->org())) {
            return response()->json(['ok' => false, 'message' => 'Direct messages stay closed until the provider confirms Pro or Business.'], 402);
        }
        $res = $this->client->request($gate['key'], 'GET', 'conversations/'.$id.'/messages', ['limit' => 50]);

        return $res['ok'] ? response()->json(['ok' => true, 'data' => $res['json']]) : $this->fail($res);
    }

    public function sendMessage(Request $request, string $id): JsonResponse
    {
        $gate = $this->gate($request);
        if ($gate instanceof JsonResponse) {
            return $gate;
        }
        if (! BundleSocialBilling::messagingAllowed($this->org())) {
            return response()->json(['ok' => false, 'message' => 'Direct messages stay closed until the provider confirms Pro or Business.'], 402);
        }
        $text = trim((string) $request->input('text', ''));
        if ($text === '') {
            return response()->json(['message' => 'Message text is required'], 422);
        }
        $res = $this->client->request($gate['key'], 'POST', 'conversations/'.$id.'/messages', [], [
            'content' => ['text' => $text],
        ]);

        return $res['ok'] ? response()->json(['ok' => true, 'data' => $res['json']]) : $this->fail($res);
    }

    public function automations(Request $request): JsonResponse
    {
        $gate = $this->gate($request);
        if ($gate instanceof JsonResponse) {
            return $gate;
        }
        $limits = BundleSocialBilling::entitlements($this->org());
        if (! ($limits['automations'] ?? false)) {
            return response()->json(['ok' => false, 'message' => 'Automations stay closed until the provider confirms Pro or Business.'], 402);
        }
        $res = $this->client->request($gate['key'], 'GET', 'automations', [
            'teamId' => $gate['team_id'],
            'limit' => 50,
            'offset' => 0,
        ]);

        return $res['ok'] ? response()->json(['ok' => true, 'data' => $res['json']]) : $this->fail($res);
    }

    public function enableMessaging(Request $request): JsonResponse
    {
        $gate = $this->gate($request);
        if ($gate instanceof JsonResponse) {
            return $gate;
        }
        if (! BundleSocialBilling::messagingAllowed($this->org())) {
            return response()->json(['ok' => false, 'message' => 'Direct messages stay closed until the provider confirms Pro or Business.'], 402);
        }
        $type = strtoupper((string) $request->input('type', ''));
        if (! in_array($type, ['INSTAGRAM', 'FACEBOOK'], true)) {
            return response()->json(['message' => 'Messaging enable is only for Instagram or Facebook'], 422);
        }
        $res = $this->client->request($gate['key'], 'POST', 'social-account/messaging/enable', [], [
            'teamId' => $gate['team_id'],
            'type' => $type,
        ]);

        return $res['ok'] ? response()->json(['ok' => true, 'data' => $res['json']]) : $this->fail($res);
    }

    public function createAutomation(Request $request): JsonResponse
    {
        $gate = $this->gate($request);
        if ($gate instanceof JsonResponse) {
            return $gate;
        }
        $limits = BundleSocialBilling::entitlements($this->org());
        if (! ($limits['automations'] ?? false)) {
            return response()->json(['ok' => false, 'message' => 'Automations stay closed until the provider confirms Pro or Business.'], 402);
        }
        $platform = strtoupper((string) $request->input('platformScope', $request->input('platform', '')));
        $name = trim((string) $request->input('name', ''));
        $accountId = trim((string) $request->input('socialAccountId', ''));
        $reply = trim((string) $request->input('publicReply', ''));
        $dm = trim((string) $request->input('privateReply', ''));
        $keywords = $request->input('keywords', []);
        if (! is_array($keywords)) {
            $keywords = preg_split('/[,،]+/u', (string) $keywords) ?: [];
        }
        $keywords = array_values(array_filter(array_map(static fn ($k) => trim((string) $k), $keywords)));
        if (! in_array($platform, ['INSTAGRAM', 'FACEBOOK', 'TIKTOK'], true) || $name === '' || $accountId === '' || ($reply === '' && $dm === '')) {
            return response()->json(['message' => 'Name, connected account, platform, and a reply are required'], 422);
        }
        $steps = [];
        if ($dm !== '' && in_array($platform, ['INSTAGRAM', 'FACEBOOK'], true)) {
            $steps[] = ['type' => 'SEND_PRIVATE_REPLY', 'message' => ['text' => $dm]];
        }
        if ($reply !== '') {
            $steps[] = ['type' => 'SEND_PUBLIC_COMMENT_REPLY', 'text' => $reply];
        }
        if ($steps === []) {
            return response()->json(['message' => 'A public reply is required'], 422);
        }
        $created = $this->client->request($gate['key'], 'POST', 'automations', [], [
            'teamId' => $gate['team_id'],
            'name' => mb_substr($name, 0, 120),
            'platformScope' => $platform,
            'definition' => [
                'trigger' => [
                    'type' => 'COMMENT_CREATED',
                    'platform' => $platform,
                    'socialAccountId' => $accountId,
                    'keywords' => $keywords,
                ],
                'steps' => $steps,
            ],
        ]);
        if (! $created['ok'] || empty($created['json']['id'])) {
            return $this->fail($created);
        }
        $flowId = (string) $created['json']['id'];
        $published = $this->client->request($gate['key'], 'POST', 'automations/'.$flowId.'/publish', [], []);
        if (! $published['ok']) {
            return response()->json([
                'ok' => true,
                'published' => false,
                'data' => $created['json'],
                'message' => $published['error'] ?? 'Flow saved as draft. Publish failed.',
            ]);
        }

        return response()->json(['ok' => true, 'published' => true, 'data' => $published['json'] ?: $created['json']]);
    }

    public function ensureTeamForStore(string $storeId): array
    {
        return $this->ensureTeamRow($storeId);
    }

    private function gate(Request $request): array|JsonResponse
    {
        $storeId = $this->requireStoreId($request);
        if ($storeId instanceof JsonResponse) {
            return $storeId;
        }
        $ensured = $this->ensureTeamRow($storeId);
        if (! $ensured['ok']) {
            return response()->json([
                'ok' => false,
                'message' => $ensured['message'],
                'data' => $this->statusPayload($storeId),
            ], $ensured['code']);
        }
        $org = $this->org();
        if (isset($org->enabled) && ! (bool) $org->enabled) {
            return response()->json(['ok' => false, 'message' => 'Social provider is disabled by Master Admin.'], 403);
        }
        $team = DB::table('bundle_social_teams')->where('store_id', $storeId)->first();
        if ($team && strtolower((string) ($team->access_status ?? 'active')) === 'suspended') {
            return response()->json(['ok' => false, 'message' => 'Social access for this store is suspended by Master Admin.'], 403);
        }

        return [
            'store_id' => $storeId,
            'team_id' => $ensured['team_id'],
            'key' => BundleSocialSecrets::decrypt($org->api_key ?? ''),
            'paid' => $this->storePaid($storeId),
        ];
    }

    private function fail(array $res): JsonResponse
    {
        return response()->json([
            'ok' => false,
            'message' => $res['error'] ?? 'bundle.social request failed',
            'data' => $res['json'],
        ], (int) ($res['status'] ?: 502));
    }

    private function ensureTables(): void
    {
        if (Schema::hasTable('bundle_social_org')) {
            $this->ensureProviderColumns();

            return;
        }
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
        Schema::create('bundle_social_teams', function ($table) {
            $table->string('store_id', 64)->primary();
            $table->string('team_id', 80)->nullable();
            $table->string('slot_type', 16)->default('free');
            $table->string('status', 24)->default('pending');
            $table->text('last_error')->nullable();
            $table->timestamps();
        });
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
        DB::table('bundle_social_org')->insert([
            'id' => 1,
            'plan' => 'free',
            'free_team_limit' => 3,
            'paid_price_usd' => 100,
            'connection_status' => 'untested',
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        $this->ensureProviderColumns();
    }

    private function ensureProviderColumns(): void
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
        $this->ensureBillingColumns();
    }

    private function ensureBillingColumns(): void
    {
        if (Schema::hasTable('bundle_social_org')) {
            $orgCols = ['free_enabled', 'trial_enabled', 'trial_duration_days', 'merchant_price_sar', 'provider_cost_usd', 'billing_interval', 'period_starts_at', 'period_ends_at', 'cancel_at_period_end', 'max_monthly_posts', 'max_monthly_comments'];
            $missing = false;
            foreach ($orgCols as $column) {
                if (! Schema::hasColumn('bundle_social_org', $column)) {
                    $missing = true;
                    break;
                }
            }
            if ($missing) {
                Schema::table('bundle_social_org', function ($table) {
                    if (! Schema::hasColumn('bundle_social_org', 'free_enabled')) {
                        $table->boolean('free_enabled')->default(true);
                    }
                    if (! Schema::hasColumn('bundle_social_org', 'trial_enabled')) {
                        $table->boolean('trial_enabled')->default(false);
                    }
                    if (! Schema::hasColumn('bundle_social_org', 'trial_duration_days')) {
                        $table->unsignedTinyInteger('trial_duration_days')->default(14);
                    }
                    if (! Schema::hasColumn('bundle_social_org', 'merchant_price_sar')) {
                        $table->decimal('merchant_price_sar', 10, 2)->nullable();
                    }
                    if (! Schema::hasColumn('bundle_social_org', 'provider_cost_usd')) {
                        $table->decimal('provider_cost_usd', 8, 2)->nullable();
                    }
                    if (! Schema::hasColumn('bundle_social_org', 'billing_interval')) {
                        $table->string('billing_interval', 16)->nullable();
                    }
                    if (! Schema::hasColumn('bundle_social_org', 'period_starts_at')) {
                        $table->timestamp('period_starts_at')->nullable();
                    }
                    if (! Schema::hasColumn('bundle_social_org', 'period_ends_at')) {
                        $table->timestamp('period_ends_at')->nullable();
                    }
                    if (! Schema::hasColumn('bundle_social_org', 'cancel_at_period_end')) {
                        $table->boolean('cancel_at_period_end')->default(false);
                    }
                    if (! Schema::hasColumn('bundle_social_org', 'max_monthly_posts')) {
                        $table->unsignedInteger('max_monthly_posts')->nullable();
                    }
                    if (! Schema::hasColumn('bundle_social_org', 'max_monthly_comments')) {
                        $table->unsignedInteger('max_monthly_comments')->nullable();
                    }
                });
            }
        }
        if (Schema::hasTable('bundle_social_teams')) {
            $missingTeam = ! Schema::hasColumn('bundle_social_teams', 'access_status')
                || ! Schema::hasColumn('bundle_social_teams', 'suspend_reason')
                || ! Schema::hasColumn('bundle_social_teams', 'commercial_manual')
                || ! Schema::hasColumn('bundle_social_teams', 'manual_activated_at');
            if ($missingTeam) {
                Schema::table('bundle_social_teams', function ($table) {
                    if (! Schema::hasColumn('bundle_social_teams', 'access_status')) {
                        $table->string('access_status', 24)->default('active');
                    }
                    if (! Schema::hasColumn('bundle_social_teams', 'suspend_reason')) {
                        $table->string('suspend_reason', 255)->nullable();
                    }
                    if (! Schema::hasColumn('bundle_social_teams', 'commercial_manual')) {
                        $table->string('commercial_manual', 16)->nullable();
                    }
                    if (! Schema::hasColumn('bundle_social_teams', 'manual_activated_at')) {
                        $table->timestamp('manual_activated_at')->nullable();
                    }
                });
            }
        }
        if (Schema::hasTable('bundle_social_payments') && ! Schema::hasColumn('bundle_social_payments', 'amount_sar')) {
            Schema::table('bundle_social_payments', function ($table) {
                $table->decimal('amount_sar', 10, 2)->nullable();
            });
        }
    }

    private function org(): object
    {
        $this->ensureTables();
        $row = DB::table('bundle_social_org')->where('id', 1)->first();
        if (! $row) {
            DB::table('bundle_social_org')->insert([
                'id' => 1,
                'plan' => 'free',
                'free_team_limit' => 3,
                'paid_price_usd' => 100,
                'connection_status' => 'untested',
                'created_at' => now(),
                'updated_at' => now(),
            ]);
            $row = DB::table('bundle_social_org')->where('id', 1)->first();
        }

        return $row;
    }

    private function storePaid(string $storeId): bool
    {
        if (DB::table('bundle_social_payments')->where('store_id', $storeId)->where('status', 'approved')->exists()) {
            return true;
        }
        $team = DB::table('bundle_social_teams')->where('store_id', $storeId)->first();

        return $team && strtolower((string) ($team->commercial_manual ?? '')) === 'paid';
    }

    private function freeUsed(): int
    {
        return (int) DB::table('bundle_social_teams')->where('slot_type', 'free')->whereNotNull('team_id')->where('team_id', '!=', '')->count();
    }

    private function statusPayload(string $storeId): array
    {
        $org = $this->org();
        $team = DB::table('bundle_social_teams')->where('store_id', $storeId)->first();
        $paid = $this->storePaid($storeId);
        $freeUsed = $this->freeUsed();
        $limit = (int) ($org->free_team_limit ?? 3);
        $hasTeam = $team && trim((string) ($team->team_id ?? '')) !== '';
        $plan = (string) ($org->plan ?? 'free');
        $payment = DB::table('bundle_social_payments')->where('store_id', $storeId)->orderByDesc('created_at')->first();
        $freeEnabled = (bool) ($org->free_enabled ?? true);
        $confirmed = BundleSocialBilling::confirmedPlan($org);
        $entitlements = BundleSocialBilling::entitlements($org);
        $suspended = $team && strtolower((string) ($team->access_status ?? 'active')) === 'suspended';

        return [
            'store_id' => $storeId,
            'provider' => 'bundle.social',
            'has_key' => BundleSocialSecrets::decrypt($org->api_key ?? '') !== '',
            'provider_enabled' => (bool) ($org->enabled ?? true),
            'org_plan' => $plan,
            'org_status' => (string) ($org->connection_status ?? 'untested'),
            'org_name' => $org->organization_name ?? null,
            'provider_plan' => $confirmed,
            'subscription_status' => $org->subscription_status ?? null,
            'plan_state' => BundleSocialBilling::planState($org, $team),
            'trial_active' => BundleSocialBilling::trialActive($org),
            'trial_starts_at' => $org->trial_starts_at ?? null,
            'trial_ends_at' => $org->trial_ends_at ?? null,
            'trial_remaining_days' => BundleSocialBilling::trialRemainingDays($org),
            'trial_enabled' => (bool) ($org->trial_enabled ?? false),
            'free_enabled' => $freeEnabled,
            'free_team_limit' => $limit,
            'free_teams_used' => $freeUsed,
            'paid_price_usd' => (float) ($org->paid_price_usd ?? 100),
            'merchant_price_sar' => isset($org->merchant_price_sar) && $org->merchant_price_sar !== null ? (float) $org->merchant_price_sar : null,
            'provider_cost_usd' => BundleSocialBilling::providerCostUsd($org),
            'billing_interval' => $org->billing_interval ?? null,
            'period_starts_at' => $org->period_starts_at ?? null,
            'period_ends_at' => $org->period_ends_at ?? null,
            'cancel_at_period_end' => (bool) ($org->cancel_at_period_end ?? false),
            'entitlements' => $entitlements,
            'store_paid' => $paid,
            'twitter_unlocked' => $paid,
            'access_status' => $suspended ? 'suspended' : (string) ($team->access_status ?? 'active'),
            'slot_available' => ! $suspended && ($hasTeam || $paid || ($freeEnabled && $freeUsed < $limit) || $plan !== 'free'),
            'needs_payment' => ! $suspended && ! $hasTeam && ! $paid && ((! $freeEnabled) || ($freeUsed >= $limit && $plan === 'free')),
            'team_id' => $hasTeam ? (string) $team->team_id : null,
            'team_status' => $team->status ?? 'none',
            'payment' => $payment,
            'platforms' => self::PLATFORMS,
            'ads_available' => false,
            'analytics_paid_plan' => BundleSocialBilling::analyticsAllowed($org),
            'messaging_paid_plan' => BundleSocialBilling::messagingAllowed($org),
        ];
    }

    private function ensureTeamRow(string $storeId): array
    {
        $org = $this->org();
        if (isset($org->enabled) && ! (bool) $org->enabled) {
            return ['ok' => false, 'code' => 403, 'message' => 'Social provider is disabled by Master Admin.'];
        }
        $existing = DB::table('bundle_social_teams')->where('store_id', $storeId)->first();
        if ($existing && strtolower((string) ($existing->access_status ?? 'active')) === 'suspended') {
            return ['ok' => false, 'code' => 403, 'message' => 'Social access for this store is suspended by Master Admin.'];
        }
        $key = BundleSocialSecrets::decrypt($org->api_key ?? '');
        if ($key === '') {
            return ['ok' => false, 'code' => 409, 'message' => 'Master has not saved a bundle.social API key yet.'];
        }
        if ($existing && trim((string) ($existing->team_id ?? '')) !== '') {
            return ['ok' => true, 'team_id' => (string) $existing->team_id];
        }
        $paid = $this->storePaid($storeId);
        $plan = (string) ($org->plan ?? 'free');
        $freeEnabled = (bool) ($org->free_enabled ?? true);
        if (! $paid && ! $freeEnabled) {
            return ['ok' => false, 'code' => 402, 'message' => 'Free social slots are disabled by Master Admin. Pay and wait for approval.'];
        }
        if (! $paid && $plan === 'free' && $this->freeUsed() >= (int) ($org->free_team_limit ?? 3)) {
            return ['ok' => false, 'code' => 402, 'message' => 'Free bundle.social plan allows 3 stores. Pay the Souq unlock fee and wait for Master approval.'];
        }
        $res = $this->client->request($key, 'POST', 'team/', [], ['name' => mb_substr('Souq '.$storeId, 0, 80)]);
        if (! $res['ok'] || empty($res['json']['id'])) {
            return ['ok' => false, 'code' => (int) ($res['status'] ?: 502), 'message' => (string) ($res['error'] ?? 'Could not create bundle.social team')];
        }
        $teamId = (string) $res['json']['id'];
        DB::table('bundle_social_teams')->updateOrInsert(
            ['store_id' => $storeId],
            [
                'team_id' => $teamId,
                'slot_type' => ($paid || $plan !== 'free') ? 'paid' : 'free',
                'status' => 'ready',
                'last_error' => null,
                'updated_at' => now(),
                'created_at' => now(),
            ]
        );

        return ['ok' => true, 'team_id' => $teamId];
    }

    private function mapAccounts(array $teamJson): array
    {
        $connected = [];
        foreach (($teamJson['socialAccounts'] ?? []) as $acc) {
            if (is_array($acc) && ! empty($acc['type'])) {
                $connected[strtoupper((string) $acc['type'])] = $acc;
            }
        }
        $out = [];
        foreach (self::PLATFORMS as $type) {
            $acc = $connected[$type] ?? null;
            $live = is_array($acc) && empty($acc['deletedAt']);
            $out[] = [
                'type' => $type,
                'is_connected' => $live,
                'username' => $live ? ($acc['username'] ?? null) : null,
                'display_name' => $live ? ($acc['displayName'] ?? null) : null,
                'avatar_url' => $live ? ($acc['avatarUrl'] ?? null) : null,
                'social_account_id' => $live ? ($acc['id'] ?? null) : null,
                'connected_at' => $live ? ($acc['createdAt'] ?? $acc['connectedAt'] ?? null) : null,
                'last_sync_at' => $live ? ($acc['updatedAt'] ?? $acc['lastSyncAt'] ?? null) : null,
                'token_expires_at' => $live ? ($acc['tokenExpiresAt'] ?? $acc['expiresAt'] ?? null) : null,
                'followers_count' => 0,
                'comments_supported' => in_array($type, self::COMMENT_PLATFORMS, true),
                'messaging_supported' => in_array($type, ['INSTAGRAM', 'FACEBOOK'], true),
                'twitter_paid' => $type === 'TWITTER',
            ];
        }

        return $out;
    }
}
