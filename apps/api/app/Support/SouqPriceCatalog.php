<?php

namespace App\Support;

use App\Models\Plan;
use App\Models\Store;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Laravel twin of public/api/souq_price_catalog.php — Master-saved prices only.
 */
final class SouqPriceCatalog
{
    public static function ensureTables(): void
    {
        if (! Schema::hasTable('souq_addon_prices')) {
            Schema::create('souq_addon_prices', function ($table) {
                $table->string('id', 64)->primary();
                $table->decimal('price_sar', 10, 2);
                $table->timestamps();
            });
        }
        if (! Schema::hasTable('openai_sell_settings')) {
            Schema::create('openai_sell_settings', function ($table) {
                $table->string('id', 32)->primary();
                $table->decimal('margin_pct', 8, 2)->nullable();
                $table->decimal('usd_to_sar', 10, 4)->nullable();
                $table->timestamps();
            });
        }
        if (Schema::hasTable('store_ai_trial_usages') && ! Schema::hasColumn('store_ai_trial_usages', 'basic_granted_at')) {
            Schema::table('store_ai_trial_usages', function ($table) {
                $table->dateTime('basic_granted_at')->nullable();
            });
        }
    }

    /** @return array<string, float> */
    public static function addonPriceMap(): array
    {
        try {
            self::ensureTables();
            $out = [];
            foreach (DB::table('souq_addon_prices')->get() as $row) {
                $out[(string) $row->id] = (float) $row->price_sar;
            }

            return $out;
        } catch (\Throwable) {
            return [];
        }
    }

    /**
     * @param  list<array<string, mixed>>  $catalog
     * @return list<array<string, mixed>>
     */
    public static function overlayAddonPrices(array $catalog): array
    {
        $map = self::addonPriceMap();
        foreach ($catalog as &$row) {
            $id = (string) ($row['id'] ?? '');
            if ($id !== '' && array_key_exists($id, $map)) {
                $row['price_sar'] = $map[$id];
            }
        }
        unset($row);

        return $catalog;
    }

    public static function saveAddonPrice(string $id, float $price): void
    {
        self::ensureTables();
        DB::table('souq_addon_prices')->updateOrInsert(
            ['id' => $id],
            ['price_sar' => max(0, $price), 'updated_at' => now(), 'created_at' => now()]
        );
    }

    /** @return array{margin_pct: float|null, usd_to_sar: float|null} */
    public static function openaiSellSettings(): array
    {
        try {
            self::ensureTables();
            $row = DB::table('openai_sell_settings')->where('id', 'global')->first();
            if (! $row) {
                return ['margin_pct' => null, 'usd_to_sar' => null];
            }

            return [
                'margin_pct' => $row->margin_pct === null ? null : (float) $row->margin_pct,
                'usd_to_sar' => $row->usd_to_sar === null ? null : (float) $row->usd_to_sar,
            ];
        } catch (\Throwable) {
            return ['margin_pct' => null, 'usd_to_sar' => null];
        }
    }

    public static function saveOpenaiSellSettings(?float $marginPct, ?float $usdToSar): array
    {
        self::ensureTables();
        DB::table('openai_sell_settings')->updateOrInsert(
            ['id' => 'global'],
            ['margin_pct' => $marginPct, 'usd_to_sar' => $usdToSar, 'updated_at' => now(), 'created_at' => now()]
        );

        return self::openaiSellSettings();
    }

    /**
     * @param  list<array<string, mixed>>  $models
     * @return list<array<string, mixed>>
     */
    public static function attachOpenaiCostMargin(array $models): array
    {
        $settings = self::openaiSellSettings();
        $margin = $settings['margin_pct'];
        $fx = $settings['usd_to_sar'];
        $pricing = [];
        try {
            app(\App\Services\OpenAi\OpenAiCostService::class)->ensureDefaultPricing();
            foreach (\App\Models\OpenAiModelPricing::query()->where('active', true)->get() as $p) {
                $pricing[strtolower((string) $p->model).'|'.strtolower((string) $p->modality)] = $p;
            }
        } catch (\Throwable) {
            $pricing = [];
        }

        foreach ($models as &$row) {
            $provider = strtolower((string) ($row['provider'] ?? $row['provider_id'] ?? ''));
            if (! str_contains($provider, 'openai')) {
                continue;
            }
            $modelId = (string) ($row['model_id'] ?? $row['id'] ?? '');
            $modality = ! empty($row['supports_image_generation']) || (($row['modality'] ?? '') === 'image') ? 'image' : 'text';
            $hit = $pricing[strtolower($modelId).'|'.$modality] ?? null;
            $costUsd = null;
            if ($hit) {
                if ($modality === 'image' && $hit->image_per_unit_usd !== null) {
                    $costUsd = (float) $hit->image_per_unit_usd;
                } elseif ($modality === 'text') {
                    $costUsd = (float) $hit->input_per_1m_usd + (float) $hit->output_per_1m_usd;
                }
            }
            $computed = null;
            if ($costUsd !== null && $margin !== null && $fx !== null && $fx > 0) {
                $computed = round($costUsd * $fx * (1 + ($margin / 100)), 2);
            }
            $row['provider_cost_usd'] = $costUsd;
            $row['provider_cost_unit'] = $modality === 'image' ? 'per_image' : 'per_1m_tokens_in_out';
            $row['margin_pct'] = $margin;
            $row['usd_to_sar'] = $fx;
            $row['computed_sell_sar'] = $computed;
            $sell = $row['sell_price_sar'] ?? null;
            if (($sell === null || (float) $sell < 1) && $computed !== null && $computed >= 1 && empty($row['is_free'])) {
                $row['sell_price_sar'] = $computed;
                $row['sell_price_source'] = 'cost_plus_margin';
            } else {
                $row['sell_price_source'] = ! empty($row['is_free']) ? 'free' : (($sell !== null && (float) $sell >= 1) ? 'master' : 'pending');
            }
        }
        unset($row);

        return $models;
    }

    /**
     * @param  array<string, array<string, mixed>>  $catalog
     * @return array<string, array<string, mixed>>
     */
    public static function overlayPlanCatalog(array $catalog): array
    {
        try {
            foreach (Plan::query()->get() as $db) {
                $code = Plans::normalizeCode((string) ($db->code ?? preg_replace('/^plan-/', '', (string) $db->id)));
                if (! isset($catalog[$code])) {
                    continue;
                }
                if ($db->price_sar !== null) {
                    $price = (int) $db->price_sar;
                    if ($code === 'premium' && $price === 500) {
                        $price = 600;
                    }
                    $catalog[$code]['price_sar'] = $price;
                }
                if (! empty($db->name)) {
                    $catalog[$code]['name'] = $db->name;
                }
            }
        } catch (\Throwable) {
            // keep defaults
        }

        return $catalog;
    }

    /** @return array<string, mixed> */
    public static function basicPackage(): array
    {
        $hit = AiApiPackageCatalog::findById('ai_basic');

        return is_array($hit) ? $hit : [
            'id' => 'ai_basic',
            'image_quota' => 230,
            'chat_messages' => 3000,
            'text_tokens' => 2500000,
            'auto_questions' => 100,
            'expiry_days' => 30,
        ];
    }

    public static function grantBasicOnce(Store $store): void
    {
        try {
            self::ensureTables();
            $trial = StoreAiSuiteAccess::getOrCreateTrial($store);
            if (! empty($trial->basic_granted_at)) {
                return;
            }

            $img = app(\App\Services\OpenAi\OpenAiImageService::class)->forStore($store);
            $text = app(\App\Services\OpenAi\OpenAiConfigService::class)->forStore($store);
            $auto = app(\App\Services\OpenAi\OpenAiAutomationService::class)->forStore($store);
            if (in_array((string) $img->payment_status, ['paid'], true) || in_array((string) $text->payment_status, ['paid'], true)) {
                $trial->basic_granted_at = now();
                $trial->save();

                return;
            }

            $pkg = self::basicPackage();
            $days = max(1, (int) ($pkg['expiry_days'] ?? 30));
            $until = now()->addDays($days);
            $images = max(1, (int) ($pkg['image_quota'] ?? 230));
            $tokens = max(1000, (int) ($pkg['text_tokens'] ?? 2500000));
            $questions = max(1, (int) ($pkg['auto_questions'] ?? 100));

            $alreadyComped = (string) $img->payment_status === 'comped' && (bool) $img->usage_unlocked;
            if (! $alreadyComped) {
                $img->enabled = true;
                $img->usage_unlocked = true;
                $img->payment_status = 'comped';
                $img->payment_required_for_usage = true;
                $img->usage_unlocked_until = $until;
                $img->monthly_image_quota = max((int) $img->monthly_image_quota, $images);
                $img->save();

                $text->enabled = true;
                $text->usage_unlocked = true;
                $text->payment_status = 'comped';
                $text->payment_required_for_usage = true;
                $text->usage_unlocked_until = $until;
                $text->monthly_token_limit = max((int) $text->monthly_token_limit, $tokens);
                $text->save();

                $auto->enabled = true;
                $auto->usage_unlocked = true;
                $auto->payment_status = 'comped';
                $auto->payment_required_for_usage = true;
                $auto->usage_unlocked_until = $until;
                $auto->monthly_question_quota = max((int) $auto->monthly_question_quota, $questions);
                $auto->save();
            }

            $trial->status = 'basic_granted';
            $trial->trial_items_limit = $images;
            $trial->basic_granted_at = now();
            $trial->save();
        } catch (\Throwable) {
            // snapshot still honest
        }
    }

    /** @return array<string, mixed> */
    public static function publicAiPriceList(): array
    {
        AiApiPackageCatalog::ensureSeeded();
        $addons = [];
        foreach (SouqAddOns::catalog() as $row) {
            if (in_array((string) ($row['id'] ?? ''), ['addon-ai-calling', 'addon-ai-video'], true)) {
                $addons[] = $row;
            }
        }

        return [
            'packages' => AiApiPackageCatalog::all(true),
            'addons' => $addons,
            'openai_models' => array_values(array_filter(
                self::attachOpenaiCostMargin(AiModelSellCatalog::list()),
                static fn (array $m) => str_contains(strtolower((string) ($m['provider'] ?? '')), 'openai')
            )),
            'openai_sell' => self::openaiSellSettings(),
            'basic_grant' => ['one_time' => true, 'for' => 'new_and_old_merchants', 'package_id' => 'ai_basic', 'includes' => ['images', 'chat']],
            'currency' => 'SAR',
        ];
    }
}
