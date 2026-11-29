<?php

namespace App\Support;

use App\Models\AiProviderConfiguration;
use App\Models\Store;
use App\Models\StoreAiGenerationUsage;
use App\Models\StoreOpenAiImageConfig;
use Illuminate\Support\Str;

/**
 * Monthly + daily AI image/video generation quotas — isolated per store_id.
 * Daily caps protect the shared Gemini key so one store cannot burn the whole month in a day.
 */
final class AiMediaCredits
{
    /**
     * Plan base caps (Souq Central AI blueprint) — Free tight for upsell; paid unlocks sell.
     *
     * @return array{images: int, videos: int, images_daily: int, videos_daily: int, messages: int}
     */
    public static function limitsForStore(Store $store): array
    {
        $code = Plans::effectiveCode($store);

        // Free/Starter 0 SAR: 30 msgs / 3 imgs / 0 video
        // Paid+Pro Growth: 300 msgs / 30 imgs / 0 video
        // Premium: 1,500 msgs / 120 imgs / 3 videos
        // Enterprise custom: pooled high caps
        $base = match ($code) {
            'free' => ['images' => 3, 'videos' => 0, 'images_daily' => 1, 'videos_daily' => 0, 'messages' => 30],
            'paid' => ['images' => 30, 'videos' => 0, 'images_daily' => 3, 'videos_daily' => 0, 'messages' => 300],
            'pro' => ['images' => 30, 'videos' => 0, 'images_daily' => 5, 'videos_daily' => 0, 'messages' => 300],
            'premium' => ['images' => 120, 'videos' => 3, 'images_daily' => 10, 'videos_daily' => 1, 'messages' => 1500],
            'custom' => ['images' => 500, 'videos' => 50, 'images_daily' => 20, 'videos_daily' => 3, 'messages' => 5000],
            default => ['images' => 3, 'videos' => 0, 'images_daily' => 1, 'videos_daily' => 0, 'messages' => 30],
        };

        // Master can raise Gemini image caps via store_openai_image_configs (increment panel).
        try {
            $cfg = StoreOpenAiImageConfig::query()->where('store_id', $store->id)->first();
            if ($cfg) {
                $month = (int) ($cfg->monthly_image_quota ?? 0);
                if ($month > $base['images']) {
                    $base['images'] = $month;
                }
                $attrs = $cfg->getAttributes();
                if (array_key_exists('daily_image_quota', $attrs)) {
                    $day = (int) ($attrs['daily_image_quota'] ?? 0);
                    if ($day > $base['images_daily']) {
                        $base['images_daily'] = $day;
                    }
                } elseif ($month > 0) {
                    $base['images_daily'] = max($base['images_daily'], (int) ceil($month / 12));
                }
            }
        } catch (\Throwable) {
            /* table / column missing — keep plan defaults */
        }

        return $base;
    }

    public static function periodKey(?\DateTimeInterface $now = null): string
    {
        $tz = new \DateTimeZone('Asia/Riyadh');
        $dt = $now
            ? \DateTimeImmutable::createFromInterface($now)->setTimezone($tz)
            : new \DateTimeImmutable('now', $tz);

        return $dt->format('Y-m');
    }

    public static function dayKey(?\DateTimeInterface $now = null): string
    {
        $tz = new \DateTimeZone('Asia/Riyadh');
        $dt = $now
            ? \DateTimeImmutable::createFromInterface($now)->setTimezone($tz)
            : new \DateTimeImmutable('now', $tz);

        return $dt->format('Y-m-d');
    }

    public static function usageRow(Store $store, ?string $periodKey = null): StoreAiGenerationUsage
    {
        $period = $periodKey ?? self::periodKey();
        $row = StoreAiGenerationUsage::query()
            ->where('store_id', $store->id)
            ->where('period_key', $period)
            ->first();

        if ($row) {
            return $row;
        }

        return StoreAiGenerationUsage::query()->create([
            'id' => 'aigu-'.Str::lower(Str::random(12)),
            'store_id' => $store->id,
            'period_key' => $period,
            'images_used' => 0,
            'videos_used' => 0,
        ]);
    }

    /**
     * @return array{
     *   store_id: string,
     *   period_key: string,
     *   day_key: string,
     *   plan_code: string,
     *   images_limit: int,
     *   images_used: int,
     *   images_remaining: int,
     *   images_daily_limit: int,
     *   images_used_today: int,
     *   images_remaining_today: int,
     *   videos_limit: int,
     *   videos_used: int,
     *   videos_remaining: int,
     *   videos_daily_limit: int,
     *   videos_used_today: int,
     *   videos_remaining_today: int,
     *   messages_limit: int,
     *   upgrade_hint: array{en: string, ar: string},
     *   image_provider_ready: bool,
     *   video_provider_ready: bool
     * }
     */
    public static function snapshot(Store $store): array
    {
        $limits = self::limitsForStore($store);
        $usage = self::usageRow($store);
        $dayUsage = self::usageRow($store, self::dayKey());
        $plan = Plans::forStore($store);
        $apiKey = trim((string) config('services.gemini.api_key', ''));
        if ($apiKey === '' || $apiKey === 'MY_GEMINI_API_KEY') {
            try {
                $dbKey = AiProviderConfiguration::query()->where('is_enabled', true)->whereNotNull('api_key')->value('api_key');
                if (! empty($dbKey)) {
                    $apiKey = trim((string) $dbKey);
                }
            } catch (\Throwable) {
                // Ignore fallback error
            }
        }
        $imageReady = $apiKey !== '' && $apiKey !== 'MY_GEMINI_API_KEY';
        $videoReady = $imageReady && (bool) config('services.gemini.video_enabled', false);

        $imagesRemainingMonth = max(0, $limits['images'] - (int) $usage->images_used);
        $imagesRemainingDay = max(0, $limits['images_daily'] - (int) $dayUsage->images_used);
        $videosRemainingMonth = max(0, $limits['videos'] - (int) $usage->videos_used);
        $videosRemainingDay = max(0, $limits['videos_daily'] - (int) $dayUsage->videos_used);

        return [
            'store_id' => $store->id,
            'period_key' => $usage->period_key,
            'day_key' => $dayUsage->period_key,
            'plan_code' => $plan['code'],
            'images_limit' => $limits['images'],
            'images_used' => (int) $usage->images_used,
            'images_remaining' => min($imagesRemainingMonth, $imagesRemainingDay),
            'images_daily_limit' => $limits['images_daily'],
            'images_used_today' => (int) $dayUsage->images_used,
            'images_remaining_today' => $imagesRemainingDay,
            'videos_limit' => $limits['videos'],
            'videos_used' => (int) $usage->videos_used,
            'videos_remaining' => min($videosRemainingMonth, $videosRemainingDay),
            'videos_daily_limit' => $limits['videos_daily'],
            'videos_used_today' => (int) $dayUsage->videos_used,
            'videos_remaining_today' => $videosRemainingDay,
            'messages_limit' => (int) ($limits['messages'] ?? 30),
            'upgrade_hint' => [
                'en' => 'Quota reached. Buy AI Growth Pro, Premium, or an AI Credits Pack to continue.',
                'ar' => 'انتهت الحصة. اشترِ باقة النمو أو المميزة أو حزمة رصيد الذكاء للمتابعة.',
            ],
            'image_provider_ready' => $imageReady,
            'video_provider_ready' => $videoReady,
        ];
    }

    /**
     * @return array{ok: true, usage: StoreAiGenerationUsage}|array{ok: false, code: string, message: string, snapshot: array}
     */
    public static function consume(Store $store, string $kind): array
    {
        $kind = $kind === 'video' ? 'video' : 'image';
        $snap = self::snapshot($store);

        if ($kind === 'image') {
            if (($snap['images_remaining_today'] ?? 0) <= 0) {
                return [
                    'ok' => false,
                    'code' => 'image_daily_quota_exhausted',
                    'message' => 'Daily AI image generation limit reached for this store. Try again tomorrow or buy extra AI credits.',
                    'snapshot' => $snap,
                    'upgrade_required' => true,
                ];
            }
            if ($snap['images_remaining'] <= 0 || (($snap['images_limit'] - $snap['images_used']) <= 0)) {
                return [
                    'ok' => false,
                    'code' => 'image_quota_exhausted',
                    'message' => 'Monthly AI image generation limit reached. Upgrade plan or buy AI Credits Pack (50 SAR).',
                    'snapshot' => $snap,
                    'upgrade_required' => true,
                ];
            }
        }

        if ($kind === 'video') {
            if (($snap['videos_remaining_today'] ?? 0) <= 0) {
                return [
                    'ok' => false,
                    'code' => 'video_daily_quota_exhausted',
                    'message' => 'Daily AI video generation limit reached. Premium includes short promo clips.',
                    'snapshot' => $snap,
                    'upgrade_required' => true,
                ];
            }
            if ($snap['videos_remaining'] <= 0 || (($snap['videos_limit'] - $snap['videos_used']) <= 0)) {
                return [
                    'ok' => false,
                    'code' => 'video_quota_exhausted',
                    'message' => 'Monthly AI video limit reached. Upgrade to Premium Suite for promo clips.',
                    'snapshot' => $snap,
                    'upgrade_required' => true,
                ];
            }
        }

        $usage = self::usageRow($store);
        $dayUsage = self::usageRow($store, self::dayKey());
        if ($kind === 'video') {
            $usage->videos_used = (int) $usage->videos_used + 1;
            $dayUsage->videos_used = (int) $dayUsage->videos_used + 1;
        } else {
            $usage->images_used = (int) $usage->images_used + 1;
            $dayUsage->images_used = (int) $dayUsage->images_used + 1;
        }
        $usage->save();
        $dayUsage->save();

        return ['ok' => true, 'usage' => $usage];
    }
}
