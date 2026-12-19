<?php

namespace App\Support;

use App\Models\Store;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

/**
 * Master-owned AI model sell catalog (Laravel twin of public/api/ai_model_sell.php).
 */
final class AiModelSellCatalog
{
    /**
     * @return list<array<string, mixed>>
     */
    public static function defaults(): array
    {
        return [
            self::row('gemini-3.5-flash-lite', 'provider-gemini', 'gemini', 'Gemini Flash Lite', 'جيميني فلاش لايت', 'standard', 'text', false, true, 0, 1),
            self::row('gemini-3.1-flash-lite-image', 'provider-gemini', 'gemini', 'Gemini Flash Lite Image', 'جيميني فلاش لايت صورة', 'standard', 'image', true, true, 0, 2),
            self::row('gemini-2.5-flash-image', 'provider-gemini', 'gemini', 'Gemini 2.5 Flash Image', 'جيميني ٢٫٥ فلاش صورة', 'standard', 'image', true, false, null, 3),
            self::row('gemini-3.1-flash-image', 'provider-gemini', 'gemini', 'Gemini 3.1 Flash Image', 'جيميني ٣٫١ فلاش صورة', 'balanced', 'image', true, false, null, 4),
            self::row('gemini-3-pro-image', 'provider-gemini', 'gemini', 'Gemini 3 Pro Image', 'جيميني ٣ برو صورة', 'pro', 'image', true, false, null, 5),
            self::row('gpt-5.4-mini', 'provider-openai', 'openai', 'ChatGPT 5.4 Mini', 'شات جي بي تي ٥٫٤ ميني', 'standard', 'text', false, false, null, 10),
            self::row('gpt-5.4', 'provider-openai', 'openai', 'ChatGPT 5.4', 'شات جي بي تي ٥٫٤', 'balanced', 'text', false, false, null, 11),
            self::row('gpt-5.4-pro', 'provider-openai', 'openai', 'ChatGPT 5.4 Pro', 'شات جي بي تي ٥٫٤ برو', 'pro', 'text', false, false, null, 12),
            self::row('gpt-image-2.6-flare', 'provider-openai', 'openai', 'ChatGPT Image Flare', 'شات جي بي تي صورة فلير', 'pro', 'image', true, false, null, 13),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private static function row(
        string $id,
        string $providerId,
        string $provider,
        string $nameEn,
        string $nameAr,
        string $tier,
        string $modality,
        bool $image,
        bool $free,
        ?float $price,
        int $priority,
    ): array {
        return [
            'id' => $id,
            'model_id' => $id,
            'provider_id' => $providerId,
            'provider' => $provider,
            'name_en' => $nameEn,
            'name_ar' => $nameAr,
            'label_en' => $nameEn,
            'label_ar' => $nameAr,
            'tier' => $tier,
            'modality' => $modality,
            'supports_image_generation' => $image,
            'is_free' => $free,
            'is_enabled' => true,
            'sell_price_sar' => $free ? 0.0 : $price,
            'priority' => $priority,
            'is_default' => $id === 'gemini-3.1-flash-lite-image',
        ];
    }

    public static function openaiKeyReady(): bool
    {
        $key = trim((string) config('services.openai.api_key', ''));

        return $key !== '' && ! str_contains(strtolower($key), 'your_') && $key !== 'MY_OPENAI_API_KEY';
    }

    public static function ensureTables(): void
    {
        if (! Schema::hasTable('ai_model_sell')) {
            Schema::create('ai_model_sell', function ($table) {
                $table->string('id', 80)->primary();
                $table->string('model_id', 80)->unique();
                $table->string('provider_id', 64);
                $table->string('provider', 24);
                $table->string('name_en', 120);
                $table->string('name_ar', 120);
                $table->string('tier', 24)->default('standard');
                $table->string('modality', 16)->default('image');
                $table->boolean('supports_image_generation')->default(false);
                $table->boolean('is_free')->default(false);
                $table->boolean('is_enabled')->default(true);
                $table->decimal('sell_price_sar', 10, 2)->nullable();
                $table->unsignedInteger('priority')->default(1);
                $table->timestamps();
            });
        }
        if (! Schema::hasTable('ai_model_store_unlocks')) {
            Schema::create('ai_model_store_unlocks', function ($table) {
                $table->string('id', 64)->primary();
                $table->string('store_id', 64);
                $table->string('model_id', 80);
                $table->string('payment_id', 64)->nullable();
                $table->string('status', 24)->default('approved');
                $table->timestamps();
                $table->unique(['store_id', 'model_id']);
            });
        }
        if (Schema::hasTable('ai_model_sell') && DB::table('ai_model_sell')->count() === 0) {
            foreach (self::defaults() as $row) {
                DB::table('ai_model_sell')->insert([
                    'id' => $row['id'],
                    'model_id' => $row['model_id'],
                    'provider_id' => $row['provider_id'],
                    'provider' => $row['provider'],
                    'name_en' => $row['name_en'],
                    'name_ar' => $row['name_ar'],
                    'tier' => $row['tier'],
                    'modality' => $row['modality'],
                    'supports_image_generation' => $row['supports_image_generation'],
                    'is_free' => $row['is_free'],
                    'is_enabled' => true,
                    'sell_price_sar' => $row['sell_price_sar'],
                    'priority' => $row['priority'],
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }
        }
    }

    /**
     * @return list<array<string, mixed>>
     */
    public static function list(): array
    {
        try {
            self::ensureTables();
            $rows = DB::table('ai_model_sell')->orderBy('priority')->orderBy('model_id')->get();
            if ($rows->isNotEmpty()) {
                $mapped = $rows->map(function ($r) {
                    $free = (bool) $r->is_free;

                    return [
                        'id' => (string) $r->id,
                        'model_id' => (string) $r->model_id,
                        'provider_id' => (string) $r->provider_id,
                        'provider' => (string) $r->provider,
                        'name_en' => (string) $r->name_en,
                        'name_ar' => (string) $r->name_ar,
                        'label_en' => (string) $r->name_en,
                        'label_ar' => (string) $r->name_ar,
                        'tier' => (string) $r->tier,
                        'modality' => (string) $r->modality,
                        'supports_image_generation' => (bool) $r->supports_image_generation,
                        'is_free' => $free,
                        'is_enabled' => (bool) $r->is_enabled,
                        'sell_price_sar' => $free ? 0.0 : ($r->sell_price_sar === null ? null : (float) $r->sell_price_sar),
                        'priority' => (int) $r->priority,
                        'is_default' => (string) $r->model_id === 'gemini-3.1-flash-lite-image',
                        'capabilities' => $r->supports_image_generation ? ['text-to-image'] : ['text'],
                        'supports_image_editing' => false,
                        'availability_status' => 'available',
                        'input_token_price_per_1m_usd' => 0,
                        'output_token_price_per_1m_usd' => 0,
                        'image_generation_price_usd' => 0,
                    ];
                })->all();
                return SouqPriceCatalog::attachOpenaiCostMargin($mapped);
            }
        } catch (\Throwable) {
            // defaults
        }

        return SouqPriceCatalog::attachOpenaiCostMargin(self::defaults());
    }

    /**
     * @return array<string, mixed>|null
     */
    public static function find(string $id): ?array
    {
        foreach (self::list() as $row) {
            if ($row['id'] === $id || $row['model_id'] === $id) {
                return $row;
            }
        }

        return null;
    }

    /**
     * @param  array<string, mixed>  $input
     * @return array<string, mixed>|null
     */
    public static function update(string $id, array $input): ?array
    {
        self::ensureTables();
        $found = self::find($id);
        if (! $found) {
            return null;
        }
        $isFree = array_key_exists('is_free', $input) ? (bool) $input['is_free'] : (bool) $found['is_free'];
        $enabled = array_key_exists('is_enabled', $input) ? (bool) $input['is_enabled'] : (bool) $found['is_enabled'];
        $price = $found['sell_price_sar'];
        if (array_key_exists('sell_price_sar', $input)) {
            $raw = $input['sell_price_sar'];
            $price = ($raw === null || $raw === '') ? null : max(0, (float) $raw);
        }
        if ($isFree) {
            $price = 0;
        }
        DB::table('ai_model_sell')->where('id', $found['id'])->update([
            'is_free' => $isFree,
            'is_enabled' => $enabled,
            'sell_price_sar' => $price,
            'name_en' => trim((string) ($input['name_en'] ?? $found['name_en'])) ?: $found['name_en'],
            'name_ar' => trim((string) ($input['name_ar'] ?? $found['name_ar'])) ?: $found['name_ar'],
            'updated_at' => now(),
        ]);

        return self::find($found['id']);
    }

    /**
     * @return list<string>
     */
    public static function unlockedModelIds(string $storeId): array
    {
        try {
            self::ensureTables();

            return DB::table('ai_model_store_unlocks')
                ->where('store_id', $storeId)
                ->where('status', 'approved')
                ->pluck('model_id')
                ->map(fn ($v) => (string) $v)
                ->all();
        } catch (\Throwable) {
            return [];
        }
    }

    public static function unlockStoreModel(string $storeId, string $modelId, ?string $paymentId = null): void
    {
        self::ensureTables();
        $existing = DB::table('ai_model_store_unlocks')
            ->where('store_id', $storeId)
            ->where('model_id', $modelId)
            ->first();
        if ($existing) {
            DB::table('ai_model_store_unlocks')->where('id', $existing->id)->update([
                'status' => 'approved',
                'payment_id' => $paymentId,
                'updated_at' => now(),
            ]);

            return;
        }
        DB::table('ai_model_store_unlocks')->insert([
            'id' => 'amu-'.Str::lower(Str::random(12)),
            'store_id' => $storeId,
            'model_id' => $modelId,
            'payment_id' => $paymentId,
            'status' => 'approved',
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    public static function access(Store $store, string $modelId): array
    {
        $row = self::find($modelId);
        if (! $row || empty($row['is_enabled'])) {
            return ['ok' => false, 'code' => 'model_disabled', 'payment_required' => false, 'message' => 'This AI model is disabled by Master.'];
        }
        if (($row['provider'] ?? '') === 'openai' && ! self::openaiKeyReady()) {
            return [
                'ok' => false,
                'code' => 'provider_not_connected',
                'payment_required' => false,
                'message' => 'ChatGPT is not connected. Master must set the OpenAI key first.',
                'message_ar' => 'شات جي بي تي غير متصل. يجب على الماستر ضبط المفتاح أولاً.',
            ];
        }
        if (($row['provider'] ?? '') === 'openai') {
            return [
                'ok' => false,
                'code' => 'provider_not_connected',
                'payment_required' => false,
                'message' => 'ChatGPT generation from this path is not wired yet. Model stays locked.',
                'message_ar' => 'توليد شات جي بي تي من هذا المسار بعد غير مربوط. النموذج مقفل.',
            ];
        }
        if (! empty($row['is_free'])) {
            return ['ok' => true, 'model' => $row];
        }
        $unlocked = self::unlockedModelIds((string) $store->id);
        if (in_array($row['model_id'], $unlocked, true)) {
            return ['ok' => true, 'model' => $row];
        }
        $price = $row['sell_price_sar'];
        if ($price === null || (float) $price < 1) {
            return [
                'ok' => false,
                'code' => 'model_price_pending',
                'payment_required' => true,
                'message' => 'Master has not set a SAR price for this model yet.',
                'message_ar' => 'الماستر لم يحدد سعر هذا النموذج بالريال بعد.',
            ];
        }

        return [
            'ok' => false,
            'code' => 'model_payment_required',
            'payment_required' => true,
            'message' => 'This model needs extra payment. Master unlocks after payment.',
            'message_ar' => 'هذا النموذج يحتاج دفعاً إضافياً. الماستر يفتحه بعد الدفع.',
            'sell_price_sar' => (float) $price,
            'package_id' => 'model:'.$row['model_id'],
        ];
    }

    /**
     * @return list<array<string, mixed>>
     */
    public static function storeCatalog(Store $store, bool $imagesOnly = true): array
    {
        $out = [];
        foreach (self::list() as $row) {
            if (empty($row['is_enabled'])) {
                continue;
            }
            if ($imagesOnly && empty($row['supports_image_generation'])) {
                continue;
            }
            $access = self::access($store, (string) $row['model_id']);
            $row['unlocked'] = ! empty($access['ok']);
            $row['locked'] = empty($access['ok']);
            $row['lock_code'] = $access['code'] ?? null;
            $row['package_id'] = empty($row['is_free']) ? ('model:'.$row['model_id']) : null;
            $out[] = $row;
        }

        return $out;
    }

    /**
     * @return array<string, mixed>|null
     */
    public static function packageFromId(string $packageId): ?array
    {
        if (! str_starts_with($packageId, 'model:')) {
            return null;
        }
        $row = self::find(substr($packageId, 6));
        if (! $row || ! empty($row['is_free'])) {
            return null;
        }
        $price = $row['sell_price_sar'];
        if ($price === null || (float) $price < 1) {
            return null;
        }

        return [
            'id' => 'model:'.$row['model_id'],
            'label_en' => $row['name_en'],
            'label_ar' => $row['name_ar'],
            'price_sar' => (float) $price,
            'image_quota' => 0,
            'text_tokens' => 0,
            'auto_questions' => 0,
            'calling_minutes' => 0,
            'model_id' => $row['model_id'],
            'is_model_addon' => true,
        ];
    }
}
