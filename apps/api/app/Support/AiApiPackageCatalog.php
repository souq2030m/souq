<?php

namespace App\Support;

use App\Models\AiApiPackage;
use App\Models\AiApiStoreGate;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

/**
 * Master-editable AI API packages (Basic / Pro / Ultra) with limited-time offers.
 * Falls back to hardcoded defaults when table missing.
 */
final class AiApiPackageCatalog
{
    /**
     * @return list<array<string, mixed>>
     */
    public static function defaults(): array
    {
        $ends = Carbon::now()->addDays(14)->toIso8601String();

        return [
            // Limited: 70→50 · ONLY chat + bug fix + images (full Basic quota)
            [
                'id' => 'ai_basic',
                'code' => 'basic',
                'sort_order' => 1,
                'level' => 'low',
                'label_en' => 'AI Basic',
                'label_ar' => 'الذكاء الأساسي',
                'includes_en' => 'Offer 70→50 SAR · 230 images · 3000 chat+bug fix · Video/Voice Coming Soon',
                'includes_ar' => 'عرض ٧٠←٥٠ ر.س · ٢٣٠ صورة · ٣٠٠٠ دردشة+إصلاح · فيديو/صوت قريباً',
                'list_price_sar' => 70,
                'price_sar' => 50,
                'offer_enabled' => true,
                'offer_ends_at' => $ends,
                'billing' => 'monthly',
                'currency' => 'SAR',
                'is_enabled' => true,
                'payment_enabled' => true,
                'sales_enabled' => true,
                'chat_messages' => 3000,
                'image_quota' => 230,
                'video_quota' => 0,
                'text_tokens' => 2500000,
                'auto_questions' => 100,
                'calling_minutes' => 0,
                'credits' => 3000,
                'text_model' => 'gemini-3.1-flash-lite',
                'image_model' => 'gemini-3.1-flash-lite-image',
                'video_model' => null,
                'expiry_days' => 30,
                'feat_chat' => true,
                'feat_customer_support' => false,
                'feat_images' => true,
                'feat_video' => false,
                'feat_voice' => false,
                'feat_video_coming_soon' => true,
                'feat_voice_coming_soon' => true,
                'feat_fix_assistant' => true,
                'feat_automation' => false,
                'feat_product_copy' => true,
                'features' => [
                    'chat' => true,
                    'customer_support' => false,
                    'images' => true,
                    'video' => false,
                    'voice' => false,
                    'fix_assistant' => true,
                    'automation' => false,
                    'product_copy' => true,
                ],
            ],
            // Limited: 150→120
            [
                'id' => 'ai_pro',
                'code' => 'pro',
                'sort_order' => 2,
                'level' => 'medium',
                'label_en' => 'AI Pro',
                'label_ar' => 'الذكاء الاحترافي',
                'includes_en' => 'Offer 150→120 SAR · 550 images · 7200 chat+bug fix · Support · Automation · Video/Voice Soon',
                'includes_ar' => 'عرض ١٥٠←١٢٠ ر.س · ٥٥٠ صورة · ٧٢٠٠ دردشة+إصلاح · دعم · أتمتة · فيديو/صوت قريباً',
                'list_price_sar' => 150,
                'price_sar' => 120,
                'offer_enabled' => true,
                'offer_ends_at' => $ends,
                'billing' => 'monthly',
                'currency' => 'SAR',
                'is_enabled' => true,
                'payment_enabled' => true,
                'sales_enabled' => true,
                'chat_messages' => 7200,
                'image_quota' => 550,
                'video_quota' => 0,
                'text_tokens' => 6000000,
                'auto_questions' => 300,
                'calling_minutes' => 0,
                'credits' => 7200,
                'text_model' => 'gemini-3.1-flash-lite',
                'image_model' => 'gemini-3.1-flash-lite-image',
                'video_model' => null,
                'expiry_days' => 30,
                'feat_chat' => true,
                'feat_customer_support' => true,
                'feat_images' => true,
                'feat_video' => false,
                'feat_voice' => false,
                'feat_video_coming_soon' => true,
                'feat_voice_coming_soon' => true,
                'feat_fix_assistant' => true,
                'feat_automation' => true,
                'feat_product_copy' => true,
                'features' => [
                    'chat' => true,
                    'customer_support' => true,
                    'images' => true,
                    'video' => false,
                    'voice' => false,
                    'fix_assistant' => true,
                    'automation' => true,
                    'product_copy' => true,
                ],
            ],
            // Limited: 250→200
            [
                'id' => 'ai_ultra',
                'code' => 'ultra',
                'sort_order' => 3,
                'level' => 'high',
                'label_en' => 'AI Ultra',
                'label_ar' => 'الذكاء الفائق',
                'includes_en' => 'Offer 250→200 SAR · 920 images · 12000 chat+bug fix · Full tools · Video/Voice Coming Soon',
                'includes_ar' => 'عرض ٢٥٠←٢٠٠ ر.س · ٩٢٠ صورة · ١٢٠٠٠ دردشة+إصلاح · كل الأدوات · فيديو/صوت قريباً',
                'list_price_sar' => 250,
                'price_sar' => 200,
                'offer_enabled' => true,
                'offer_ends_at' => $ends,
                'billing' => 'monthly',
                'currency' => 'SAR',
                'is_enabled' => true,
                'payment_enabled' => true,
                'sales_enabled' => true,
                'chat_messages' => 12000,
                'image_quota' => 920,
                'video_quota' => 0,
                'text_tokens' => 10000000,
                'auto_questions' => 600,
                'calling_minutes' => 0,
                'credits' => 12000,
                'text_model' => 'gemini-3.1-flash-lite',
                'image_model' => 'gemini-3.1-flash-lite-image',
                'video_model' => null,
                'expiry_days' => 30,
                'feat_chat' => true,
                'feat_customer_support' => true,
                'feat_images' => true,
                'feat_video' => false,
                'feat_voice' => false,
                'feat_video_coming_soon' => true,
                'feat_voice_coming_soon' => true,
                'feat_fix_assistant' => true,
                'feat_automation' => true,
                'feat_product_copy' => true,
                'features' => [
                    'chat' => true,
                    'customer_support' => true,
                    'images' => true,
                    'video' => false,
                    'voice' => false,
                    'fix_assistant' => true,
                    'automation' => true,
                    'product_copy' => true,
                ],
            ],
        ];
    }

    /**
     * Effective sell price (offer if active, else list/price).
     *
     * @param  array<string, mixed>  $pkg
     */
    public static function effectivePriceSar(array $pkg): float
    {
        $list = (float) ($pkg['list_price_sar'] ?? $pkg['price_sar'] ?? 0);
        $offer = (float) ($pkg['price_sar'] ?? $list);
        $enabled = ! empty($pkg['offer_enabled']);
        $ends = $pkg['offer_ends_at'] ?? null;
        $active = $enabled;
        if ($ends) {
            try {
                $active = $active && Carbon::parse((string) $ends)->isFuture();
            } catch (\Throwable) {
                $active = $enabled;
            }
        }

        return $active && $offer > 0 ? $offer : ($list > 0 ? $list : $offer);
    }

    /**
     * @return list<array<string, mixed>>
     */
    public static function all(bool $enabledOnly = false): array
    {
        try {
            if (Schema::hasTable('ai_api_packages')) {
                $q = AiApiPackage::query()->orderBy('sort_order');
                if ($enabledOnly) {
                    $q->where('is_enabled', true)
                        ->where('sales_enabled', true)
                        ->where('payment_enabled', true);
                }
                $rows = $q->get();
                if ($rows->isNotEmpty()) {
                    return $rows->map(fn (AiApiPackage $p) => $p->toSuiteArray())->values()->all();
                }
            }
        } catch (\Throwable) {
            // Fall through
        }

        $defaults = array_map(static function (array $r): array {
            $r['effective_price_sar'] = self::effectivePriceSar($r);
            $r['offer_active'] = $r['effective_price_sar'] < (float) ($r['list_price_sar'] ?? $r['price_sar'] ?? 0)
                && ! empty($r['offer_enabled']);
            $r['coming_soon'] = [
                'video' => (bool) ($r['feat_video_coming_soon'] ?? true),
                'voice' => (bool) ($r['feat_voice_coming_soon'] ?? true),
                'more' => true,
            ];

            return $r;
        }, self::defaults());
        if ($enabledOnly) {
            return array_values(array_filter(
                $defaults,
                static fn (array $r) => ! empty($r['is_enabled'])
                    && ($r['sales_enabled'] ?? true)
                    && ($r['payment_enabled'] ?? true)
            ));
        }

        return $defaults;
    }

    /**
     * @return array<string, mixed>|null
     */
    public static function findById(?string $packageId): ?array
    {
        $id = trim((string) $packageId);
        if ($id === '') {
            return null;
        }

        $legacy = [
            'ai_starter' => 'ai_basic',
            'ai_growth_pro' => 'ai_pro',
            'ai_enterprise' => 'ai_ultra',
            'ai_low' => 'ai_basic',
            'ai_medium' => 'ai_pro',
            'ai_high' => 'ai_ultra',
            'basic' => 'ai_basic',
            'pro' => 'ai_pro',
            'ultra' => 'ai_ultra',
        ];
        if (isset($legacy[$id])) {
            $id = $legacy[$id];
        }

        foreach (self::all(false) as $pkg) {
            if ((string) ($pkg['id'] ?? '') === $id || (string) ($pkg['code'] ?? '') === $id) {
                return $pkg;
            }
        }

        return null;
    }

    public static function ensureSeeded(): void
    {
        try {
            if (! Schema::hasTable('ai_api_packages')) {
                return;
            }
            foreach (self::defaults() as $row) {
                $existing = AiApiPackage::query()->where('id', $row['id'])->first();
                if (! $existing) {
                    AiApiPackage::query()->create(self::rowToCreate($row));
                    continue;
                }
                // Sync legacy flat prices → limited-offer ladder (Master can still edit after)
                $oldPrice = (float) $existing->price_sar;
                $oldLabel = (string) ($existing->label_en ?? '');
                $needsSync = in_array($oldPrice, [99.0, 199.0, 249.0, 399.0, 499.0], true)
                    || str_contains($oldLabel, 'Starter')
                    || str_contains($oldLabel, 'Growth Pro')
                    || str_contains($oldLabel, 'Enterprise')
                    || ($row['id'] === 'ai_basic' && (
                        (int) $existing->chat_messages < 2500
                        || (int) $existing->calling_minutes > 0
                        || (int) $existing->video_quota > 0
                        || (bool) $existing->feat_voice
                    ))
                    || ($row['id'] === 'ai_pro' && $oldPrice >= 199)
                    || ($row['id'] === 'ai_ultra' && ($oldPrice >= 399 || (int) $existing->video_quota > 0));
                if ($needsSync) {
                    $existing->fill(self::rowToCreate($row));
                    $existing->save();
                }
            }
            // Hide legacy Starter/Growth/Enterprise SKUs (UI = Basic/Pro/Ultra only).
            AiApiPackage::query()
                ->whereIn('id', ['ai_low', 'ai_medium', 'ai_high', 'ai_starter', 'ai_growth_pro', 'ai_enterprise'])
                ->update([
                    'is_enabled' => false,
                    'sales_enabled' => false,
                    'payment_enabled' => false,
                ]);
        } catch (\Throwable) {
            // Ignore
        }
    }

    /**
     * @param  array<string, mixed>  $row
     * @return array<string, mixed>
     */
    private static function rowToCreate(array $row): array
    {
        return [
            'id' => $row['id'],
            'code' => $row['code'],
            'sort_order' => $row['sort_order'],
            'label_en' => $row['label_en'],
            'label_ar' => $row['label_ar'],
            'includes_en' => $row['includes_en'] ?? null,
            'includes_ar' => $row['includes_ar'] ?? null,
            'list_price_sar' => $row['list_price_sar'] ?? $row['price_sar'],
            'price_sar' => $row['price_sar'],
            'offer_enabled' => $row['offer_enabled'] ?? true,
            'offer_ends_at' => isset($row['offer_ends_at']) ? Carbon::parse((string) $row['offer_ends_at']) : null,
            'billing' => $row['billing'] ?? 'monthly',
            'currency' => $row['currency'] ?? 'SAR',
            'is_enabled' => $row['is_enabled'] ?? true,
            'payment_enabled' => $row['payment_enabled'] ?? true,
            'sales_enabled' => $row['sales_enabled'] ?? true,
            'chat_messages' => $row['chat_messages'],
            'image_quota' => $row['image_quota'],
            'video_quota' => $row['video_quota'],
            'text_tokens' => $row['text_tokens'],
            'auto_questions' => $row['auto_questions'],
            'calling_minutes' => $row['calling_minutes'],
            'credits' => $row['credits'],
            'text_model' => $row['text_model'],
            'image_model' => $row['image_model'],
            'video_model' => $row['video_model'],
            'feat_chat' => $row['feat_chat'],
            'feat_customer_support' => $row['feat_customer_support'],
            'feat_images' => $row['feat_images'],
            'feat_video' => $row['feat_video'],
            'feat_voice' => $row['feat_voice'],
            'feat_video_coming_soon' => $row['feat_video_coming_soon'] ?? true,
            'feat_voice_coming_soon' => $row['feat_voice_coming_soon'] ?? true,
            'feat_fix_assistant' => $row['feat_fix_assistant'],
            'feat_automation' => $row['feat_automation'],
            'feat_product_copy' => $row['feat_product_copy'],
            'expiry_days' => $row['expiry_days'],
        ];
    }

    /**
     * @return array{packages_enabled: bool, payment_enabled: bool, ai_usage_enabled: bool, disabled_reason: ?string}
     */
    public static function storeGate(string $storeId): array
    {
        $defaults = [
            'packages_enabled' => true,
            'payment_enabled' => true,
            'ai_usage_enabled' => true,
            'disabled_reason' => null,
        ];
        try {
            if (! Schema::hasTable('ai_api_store_gates') || $storeId === '') {
                return $defaults;
            }
            $row = AiApiStoreGate::query()->where('store_id', $storeId)->first();
            if (! $row) {
                return $defaults;
            }

            return [
                'packages_enabled' => (bool) $row->packages_enabled,
                'payment_enabled' => (bool) $row->payment_enabled,
                'ai_usage_enabled' => (bool) $row->ai_usage_enabled,
                'disabled_reason' => $row->disabled_reason,
            ];
        } catch (\Throwable) {
            return $defaults;
        }
    }

    /**
     * @return array<string, mixed>
     */
    public static function upsertStoreGate(string $storeId, array $fields, ?string $actorId = null): array
    {
        $gate = AiApiStoreGate::query()->firstOrNew(['store_id' => $storeId]);
        if (! $gate->exists) {
            $gate->id = 'aigate-'.Str::lower(Str::random(12));
            $gate->packages_enabled = true;
            $gate->payment_enabled = true;
            $gate->ai_usage_enabled = true;
        }
        foreach (['packages_enabled', 'payment_enabled', 'ai_usage_enabled', 'disabled_reason'] as $k) {
            if (array_key_exists($k, $fields)) {
                $gate->{$k} = $fields[$k];
            }
        }
        if ($actorId) {
            $gate->disabled_by = $actorId;
        }
        $gate->save();

        return [
            'store_id' => $storeId,
            'packages_enabled' => (bool) $gate->packages_enabled,
            'payment_enabled' => (bool) $gate->payment_enabled,
            'ai_usage_enabled' => (bool) $gate->ai_usage_enabled,
            'disabled_reason' => $gate->disabled_reason,
        ];
    }
}
