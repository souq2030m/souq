<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\SocialAccount;
use App\Models\SocialAiAgentDraft;
use App\Models\SocialAiAgentSetting;
use App\Models\SocialPost;
use App\Models\Store;
use App\Services\Social\MetaGraphPublisher;
use App\Services\Social\SnapchatPublisher;
use App\Services\Social\SocialAiResearchService;
use App\Services\Social\TikTokPublisher;
use App\Support\StoreAiSuiteAccess;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class SocialAiAgentController extends Controller
{
    use ResolvesStoreId;

    public function __construct(
        private readonly SocialAiResearchService $research,
    ) {}

    public function settings(Request $request): JsonResponse
    {
        $storeId = $this->requireStoreId($request);
        if ($storeId instanceof JsonResponse) {
            return $storeId;
        }

        if (! Schema::hasTable('social_ai_agent_settings')) {
            return response()->json([
                'data' => [
                    'store_id' => $storeId,
                    'enabled' => false,
                    'default_platform' => 'instagram',
                    'competitor_hint' => null,
                    'tables_ready' => false,
                ],
                'message' => 'Social AI agent tables not migrated yet.',
            ]);
        }

        $row = $this->settingsFor($storeId);

        return response()->json([
            'data' => [
                'store_id' => $storeId,
                'enabled' => (bool) $row->enabled,
                'default_platform' => $row->default_platform ?: 'instagram',
                'competitor_hint' => $row->competitor_hint,
                'tables_ready' => true,
                'agents' => SocialAiResearchService::AGENTS,
            ],
        ]);
    }

    public function updateSettings(Request $request): JsonResponse
    {
        $storeId = $this->requireStoreId($request);
        if ($storeId instanceof JsonResponse) {
            return $storeId;
        }

        if (! Schema::hasTable('social_ai_agent_settings')) {
            return response()->json(['message' => 'Social AI agent tables not migrated yet.'], 503);
        }

        $data = $request->validate([
            'enabled' => ['sometimes', 'boolean'],
            'default_platform' => ['nullable', Rule::in(['instagram', 'facebook', 'tiktok', 'snapchat'])],
            'competitor_hint' => ['nullable', 'string', 'max:255'],
        ]);

        $row = $this->settingsFor($storeId);
        if (array_key_exists('enabled', $data)) {
            $row->enabled = (bool) $data['enabled'];
        }
        if (array_key_exists('default_platform', $data)) {
            $row->default_platform = $data['default_platform'];
        }
        if (array_key_exists('competitor_hint', $data)) {
            $row->competitor_hint = $data['competitor_hint'] !== null ? trim((string) $data['competitor_hint']) : null;
        }
        $row->save();

        return response()->json([
            'data' => [
                'store_id' => $storeId,
                'enabled' => (bool) $row->enabled,
                'default_platform' => $row->default_platform ?: 'instagram',
                'competitor_hint' => $row->competitor_hint,
                'tables_ready' => true,
            ],
        ]);
    }

    public function run(Request $request): JsonResponse
    {
        $storeId = $this->requireStoreId($request);
        if ($storeId instanceof JsonResponse) {
            return $storeId;
        }

        if (! Schema::hasTable('social_ai_agent_drafts') || ! Schema::hasTable('social_ai_agent_settings')) {
            return response()->json(['message' => 'Social AI agent tables not migrated yet.'], 503);
        }

        $settings = $this->settingsFor($storeId);
        if (! $settings->enabled) {
            return response()->json([
                'message' => 'Enable Social AI Agents toggle first.',
                'message_ar' => 'فعّل مفتاح وكلاء الذكاء الاصطناعي أولاً.',
            ], 422);
        }

        $store = Store::query()->find($storeId);
        if (! $store) {
            return response()->json(['message' => 'Store not found.'], 404);
        }

        $gate = StoreAiSuiteAccess::assertModule($store, 'automation');
        if (! ($gate['ok'] ?? false)) {
            return response()->json([
                'ok' => false,
                'code' => $gate['code'] ?? 'payment_required',
                'message' => $gate['message'] ?? 'AI automation unlock required.',
                'payment_required' => (bool) ($gate['payment_required'] ?? true),
                'is_trial' => (bool) ($gate['is_trial'] ?? false),
                'trial_remaining' => $gate['trial_remaining'] ?? null,
            ], 402);
        }

        $data = $request->validate([
            'agent_type' => ['required', Rule::in(SocialAiResearchService::AGENTS)],
            'competitor_hint' => ['nullable', 'string', 'max:255'],
            'prompt' => ['nullable', 'string', 'max:1000'],
            'save_drafts' => ['nullable', 'boolean'],
        ]);

        $hint = trim((string) ($data['competitor_hint'] ?? $settings->competitor_hint ?? ''));
        $result = $this->research->run(
            $store,
            (string) $data['agent_type'],
            $hint !== '' ? $hint : null,
            isset($data['prompt']) ? trim((string) $data['prompt']) : null,
        );

        if (! ($result['ok'] ?? false)) {
            return response()->json([
                'ok' => false,
                'code' => $result['code'] ?? 'run_failed',
                'message' => $result['message'] ?? 'Research failed.',
            ], 422);
        }

        if ($gate['is_trial'] ?? false) {
            StoreAiSuiteAccess::recordTrialUse($store);
        }

        $payload = $result['data'] ?? [];
        $saved = [];
        $saveDrafts = $request->boolean('save_drafts', true);

        if ($saveDrafts && ! empty($payload['drafts']) && is_array($payload['drafts'])) {
            foreach ($payload['drafts'] as $draft) {
                if (! is_array($draft)) {
                    continue;
                }
                $row = SocialAiAgentDraft::query()->create([
                    'id' => 'socai-'.Str::lower(Str::random(12)),
                    'store_id' => $storeId,
                    'agent_type' => (string) $data['agent_type'],
                    'status' => 'pending_approval',
                    'platform' => $draft['platform'] ?? ($settings->default_platform ?: 'instagram'),
                    'caption' => $draft['caption'] ?? null,
                    'caption_ar' => $draft['caption_ar'] ?? null,
                    'image_url' => $draft['image_url'] ?? null,
                    'media_type' => $draft['media_type'] ?? 'text',
                    'research' => [
                        'insights' => $payload['insights'] ?? [],
                        'hook' => $draft['hook'] ?? null,
                        'hook_ar' => $draft['hook_ar'] ?? null,
                        'search_query' => $payload['search_query'] ?? null,
                    ],
                    'sources' => $payload['sources'] ?? [],
                ]);
                $saved[] = $this->serializeDraft($row);
            }
        }

        return response()->json([
            'ok' => true,
            'data' => [
                'agent_type' => $data['agent_type'],
                'insights' => $payload['insights'] ?? [],
                'sources' => $payload['sources'] ?? [],
                'search_query' => $payload['search_query'] ?? null,
                'empty' => (bool) ($payload['empty'] ?? false),
                'message' => $payload['message'] ?? null,
                'drafts' => $saved !== [] ? $saved : ($payload['drafts'] ?? []),
            ],
        ]);
    }

    public function drafts(Request $request): JsonResponse
    {
        $storeId = $this->requireStoreId($request);
        if ($storeId instanceof JsonResponse) {
            return $storeId;
        }

        if (! Schema::hasTable('social_ai_agent_drafts')) {
            return response()->json(['data' => [], 'store_id' => $storeId]);
        }

        $status = $request->query('status');
        $q = SocialAiAgentDraft::query()->where('store_id', $storeId)->orderByDesc('created_at');
        if (is_string($status) && $status !== '') {
            $q->where('status', $status);
        }

        $rows = $q->limit(50)->get()->map(fn (SocialAiAgentDraft $d) => $this->serializeDraft($d))->values();

        return response()->json(['data' => $rows, 'store_id' => $storeId]);
    }

    public function reject(Request $request, string $id): JsonResponse
    {
        $storeId = $this->requireStoreId($request);
        if ($storeId instanceof JsonResponse) {
            return $storeId;
        }

        $draft = SocialAiAgentDraft::query()->where('store_id', $storeId)->where('id', $id)->first();
        if (! $draft) {
            return response()->json(['message' => 'Draft not found.'], 404);
        }
        if ($draft->status !== 'pending_approval') {
            return response()->json(['message' => 'Only pending drafts can be rejected.'], 422);
        }
        $draft->status = 'rejected';
        $draft->save();

        return response()->json(['data' => $this->serializeDraft($draft)]);
    }

    public function approve(Request $request, string $id): JsonResponse
    {
        $storeId = $this->requireStoreId($request);
        if ($storeId instanceof JsonResponse) {
            return $storeId;
        }

        $draft = SocialAiAgentDraft::query()->where('store_id', $storeId)->where('id', $id)->first();
        if (! $draft) {
            return response()->json(['message' => 'Draft not found.'], 404);
        }
        if ($draft->status !== 'pending_approval') {
            return response()->json(['message' => 'Only pending drafts can be approved.'], 422);
        }

        $data = $request->validate([
            'publish_now' => ['nullable', 'boolean'],
            'scheduled_for' => ['nullable', 'date'],
            'platform' => ['nullable', Rule::in(['instagram', 'facebook', 'tiktok', 'snapchat'])],
            'caption' => ['nullable', 'string', 'max:2200'],
            'image_url' => ['nullable', 'string', 'max:1024'],
            'locale' => ['nullable', Rule::in(['ar', 'en'])],
        ]);

        if (! empty($data['platform'])) {
            $draft->platform = $data['platform'];
        }
        if (array_key_exists('caption', $data) && $data['caption'] !== null) {
            $draft->caption = $data['caption'];
        }
        if (array_key_exists('image_url', $data) && $data['image_url'] !== null) {
            $draft->image_url = $data['image_url'];
            $draft->media_type = trim((string) $data['image_url']) !== '' ? 'image' : 'text';
        }

        $locale = $data['locale'] ?? 'ar';
        $caption = $locale === 'ar'
            ? (trim((string) ($draft->caption_ar ?: $draft->caption)) )
            : (trim((string) ($draft->caption ?: $draft->caption_ar)));

        $platform = (string) ($draft->platform ?: 'instagram');
        $imageUrl = trim((string) ($draft->image_url ?? ''));
        $mediaType = $imageUrl !== '' ? 'image' : 'text';

        if ($mediaType === 'text' && $platform !== 'facebook') {
            return response()->json([
                'message' => 'Image required for this platform — attach a product/media image before approve.',
                'message_ar' => 'هذه المنصة تحتاج صورة — أرفق صورة منتج قبل الموافقة.',
            ], 422);
        }
        if ($mediaType === 'text' && $caption === '') {
            return response()->json(['message' => 'Caption is required.'], 422);
        }
        if ($mediaType === 'image' && $imageUrl === '') {
            return response()->json(['message' => 'Image URL is required.'], 422);
        }

        $account = SocialAccount::query()
            ->where('store_id', $storeId)
            ->where('platform', $platform)
            ->where('is_connected', true)
            ->first();

        if (! $account) {
            return response()->json([
                'message' => 'Not Connected — connect this platform for this store first.',
                'message_ar' => 'غير متصل — اربط هذه المنصة لهذا المتجر أولاً.',
            ], 422);
        }

        $publishNow = $request->boolean('publish_now');
        $scheduledFor = isset($data['scheduled_for'])
            ? \Carbon\Carbon::parse($data['scheduled_for'])
            : null;

        if (! $publishNow && (! $scheduledFor || $scheduledFor->isPast())) {
            return response()->json([
                'message' => 'scheduled_for must be a future time, or set publish_now=true.',
            ], 422);
        }

        $payload = [
            'id' => 'socpost-'.Str::lower(Str::random(10)),
            'store_id' => $storeId,
            'platform' => $platform,
            'image_url' => $mediaType === 'text' ? '' : $imageUrl,
            'caption' => $caption,
            'scheduled_for' => $publishNow ? now() : $scheduledFor,
            'status' => $publishNow ? 'publishing' : 'scheduled',
        ];
        if (Schema::hasColumn('social_posts', 'media_type')) {
            $payload['media_type'] = $mediaType;
        }

        $post = new SocialPost($payload);
        $post->save();

        if ($publishNow) {
            $account->makeVisible(['access_token']);
            $publisher = match ($platform) {
                'tiktok' => new TikTokPublisher,
                'snapchat' => new SnapchatPublisher,
                default => new MetaGraphPublisher,
            };
            $result = $publisher->publish($post, $account);
            if ($result['ok'] ?? false) {
                $post->status = 'published';
                $post->published_at = now();
                $post->meta_container_id = $result['container_id'] ?? null;
                $post->external_post_id = $result['external_id'] ?? null;
                $post->error_message = null;
                $draft->status = 'published';
            } else {
                $post->status = 'failed';
                $post->error_message = $result['error'] ?? 'Publish failed.';
                $draft->status = 'failed';
                $draft->error_message = $post->error_message;
            }
            $post->save();
        } else {
            $draft->status = 'scheduled';
            $draft->scheduled_for = $scheduledFor;
        }

        $draft->social_post_id = $post->id;
        $draft->save();

        if ($publishNow && $post->status === 'failed') {
            return response()->json([
                'message' => $post->error_message,
                'data' => [
                    'draft' => $this->serializeDraft($draft),
                    'post' => $post,
                ],
            ], 422);
        }

        return response()->json([
            'data' => [
                'draft' => $this->serializeDraft($draft->fresh()),
                'post' => $post->fresh(),
            ],
        ]);
    }

    private function settingsFor(string $storeId): SocialAiAgentSetting
    {
        $row = SocialAiAgentSetting::query()->where('store_id', $storeId)->first();
        if ($row) {
            return $row;
        }

        return SocialAiAgentSetting::query()->create([
            'id' => 'socaiset-'.Str::lower(Str::random(10)),
            'store_id' => $storeId,
            'enabled' => false,
            'default_platform' => 'instagram',
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function serializeDraft(SocialAiAgentDraft $d): array
    {
        return [
            'id' => $d->id,
            'store_id' => $d->store_id,
            'agent_type' => $d->agent_type,
            'status' => $d->status,
            'platform' => $d->platform,
            'caption' => $d->caption,
            'caption_ar' => $d->caption_ar,
            'image_url' => $d->image_url,
            'media_type' => $d->media_type,
            'research' => $d->research,
            'sources' => $d->sources,
            'scheduled_for' => $d->scheduled_for?->toIso8601String(),
            'social_post_id' => $d->social_post_id,
            'error_message' => $d->error_message,
            'created_at' => $d->created_at?->toIso8601String(),
        ];
    }
}
