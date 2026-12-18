<?php

namespace App\Support;

use App\Models\Store;
use App\Models\StoreAiPayment;
use App\Models\StoreAiTrialUsage;
use App\Services\OpenAi\OpenAiAutomationService;
use App\Services\OpenAi\OpenAiConfigService;
use App\Services\OpenAi\OpenAiImageService;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;

/**
 * Store-facing AI Tools suite gate — per store_id, Master-owned payment + limits.
 * Gates: images (Gemini playground + OpenAI images), text, automation.
 * Includes 5-item Free Trial per store, payment proof verification, and limit increment.
 */
final class StoreAiSuiteAccess
{
    /** Payment / quota gates (not the same as SouqAiModules engine ids). */
    public const MODULES = ['images', 'text', 'automation'];

    public const FREE_TRIAL_LIMIT = 5;

    /**
     * Official Souq Bank details for manual transfers.
     * Empty IBAN / placeholder = Not Connected (never decorate fake SA…0123456).
     *
     * @return array<string, mixed>
     */
    public static function bankTransferDetails(): array
    {
        $iban = trim((string) (config('services.souq_ai.bank_iban') ?: env('SOUQ_AI_BANK_IBAN', '')));
        $beneficiaryAr = trim((string) (config('services.souq_ai.bank_beneficiary_ar') ?: env('SOUQ_AI_BANK_BENEFICIARY_AR', '')));
        $beneficiaryEn = trim((string) (config('services.souq_ai.bank_beneficiary_en') ?: env('SOUQ_AI_BANK_BENEFICIARY_EN', '')));
        $stc = trim((string) (config('services.souq_ai.stc_pay_phone') ?: env('SOUQ_AI_STC_PAY_PHONE', '')));
        $vat = trim((string) (config('services.souq_ai.vat_number') ?: env('SOUQ_AI_VAT_NUMBER', '')));
        $configured = $iban !== '' && ! str_contains($iban, '0123456');

        if (! $configured) {
            return [
                'bank_name_ar' => '',
                'bank_name_en' => '',
                'beneficiary_name_ar' => '',
                'beneficiary_name_en' => '',
                'iban' => '',
                'account_number' => '',
                'stc_pay_phone' => $stc,
                'vat_number' => $vat,
                'configured' => false,
            ];
        }

        return [
            'bank_name_ar' => trim((string) (env('SOUQ_AI_BANK_NAME_AR', 'مصرف الراجحي'))),
            'bank_name_en' => trim((string) (env('SOUQ_AI_BANK_NAME_EN', 'Al Rajhi Bank'))),
            'beneficiary_name_ar' => $beneficiaryAr !== '' ? $beneficiaryAr : 'منصة سوق',
            'beneficiary_name_en' => $beneficiaryEn !== '' ? $beneficiaryEn : 'Souq Platform',
            'iban' => $iban,
            'account_number' => trim((string) (env('SOUQ_AI_BANK_ACCOUNT', ''))),
            'stc_pay_phone' => $stc,
            'vat_number' => $vat,
            'configured' => true,
        ];
    }

    /**
     * Payment packages — Master-editable Basic / Pro / Ultra (Central AI API).
     * Source of truth: ai_api_packages via AiApiPackageCatalog (fallback defaults).
     *
     * @return list<array<string, mixed>>
     */
    /**
     * @param  string|null  $storeId  When set, respect Master per-store gates (packages/payment off).
     * @return list<array<string, mixed>>
     */
    public static function paymentPackages(?string $storeId = null): array
    {
        AiApiPackageCatalog::ensureSeeded();

        if ($storeId) {
            $gate = AiApiPackageCatalog::storeGate($storeId);
            if (empty($gate['packages_enabled']) || empty($gate['payment_enabled'])) {
                return [];
            }
        }

        return AiApiPackageCatalog::all(true);
    }

    /**
     * Resolve sell package by id (suite packs + credits top-up sku).
     *
     * @return array<string, mixed>|null
     */
    public static function resolvePackageById(?string $packageId): ?array
    {
        $id = trim((string) $packageId);
        if ($id === '') {
            return null;
        }

        $hit = AiApiPackageCatalog::findById($id);
        if ($hit !== null) {
            return $hit;
        }

        if ($id === 'addon-ai-credits-pack' || str_contains(strtolower($id), 'credits')) {
            return [
                'id' => 'addon-ai-credits-pack',
                'level' => 'credits',
                'label_en' => 'AI Credits Pack (100)',
                'label_ar' => 'حزمة رصيد الذكاء الاصطناعي (١٠٠)',
                'price_sar' => 50,
                'chat_messages' => 100,
                'image_quota' => 50,
                'video_quota' => 0,
                'text_tokens' => 100000,
                'auto_questions' => 20,
                'calling_minutes' => 0,
                'is_topup' => true,
            ];
        }

        return null;
    }

    /**
     * One-time credits top-up — raises live Gemini/text quotas for this store_id only.
     * 100 credits ≈ +50 images + +100 chat messages (+100k tokens).
     *
     * @return array{ok: bool, images_bonus: int, messages_bonus: int, tokens_bonus: int}
     */
    public static function applyCreditsTopUp(Store $store, int $credits = 100): array
    {
        $credits = max(1, $credits);
        $imagesBonus = max(10, (int) floor($credits / 2));
        $messagesBonus = $credits;
        $tokensBonus = $messagesBonus * 1000;
        $until = Carbon::now()->addDays(30);

        try {
            $imgService = app(OpenAiImageService::class);
            $imgCfg = $imgService->forStore($store);
            $imgCfg->enabled = true;
            $imgCfg->usage_unlocked = true;
            $imgCfg->payment_status = 'paid';
            $imgCfg->payment_required_for_usage = false;
            $imgCfg->usage_unlocked_until = $until;
            $imgCfg->monthly_image_quota = max((int) $imgCfg->monthly_image_quota, 0) + $imagesBonus;
            $imgCfg->save();

            $textConfigs = app(OpenAiConfigService::class);
            $textCfg = $textConfigs->forStore($store);
            $textCfg->enabled = true;
            $textCfg->usage_unlocked = true;
            $textCfg->payment_status = 'paid';
            $textCfg->payment_required_for_usage = false;
            $textCfg->usage_unlocked_until = $until;
            $textCfg->monthly_token_limit = max((int) $textCfg->monthly_token_limit, 0) + $tokensBonus;
            $textCfg->daily_token_limit = max(
                (int) $textCfg->daily_token_limit,
                (int) ceil($tokensBonus / 10)
            );
            $textCfg->save();

            return [
                'ok' => true,
                'images_bonus' => $imagesBonus,
                'messages_bonus' => $messagesBonus,
                'tokens_bonus' => $tokensBonus,
            ];
        } catch (\Throwable $e) {
            \Log::error('AI credits top-up failed: '.$e->getMessage());

            return [
                'ok' => false,
                'images_bonus' => 0,
                'messages_bonus' => 0,
                'tokens_bonus' => 0,
            ];
        }
    }

    /**
     * Get or initialize 5-item Free Trial for store
     */
    public static function getOrCreateTrial(Store $store): StoreAiTrialUsage
    {
        try {
            $row = StoreAiTrialUsage::query()->withoutStoreScope()->where('store_id', $store->id)->first();
            if ($row) {
                return $row;
            }

            return StoreAiTrialUsage::query()->create([
                'id' => 'aitrial-'.Str::lower(Str::random(12)),
                'store_id' => $store->id,
                'trial_items_limit' => self::FREE_TRIAL_LIMIT,
                'trial_items_used' => 0,
                'status' => 'active',
            ]);
        } catch (\Throwable) {
            // Fallback object if table not yet migrated
            $obj = new StoreAiTrialUsage();
            $obj->id = 'aitrial-temp';
            $obj->store_id = $store->id;
            $obj->trial_items_limit = self::FREE_TRIAL_LIMIT;
            $obj->trial_items_used = 0;
            $obj->status = 'active';
            return $obj;
        }
    }

    /**
     * Record a trial item consumption
     */
    public static function recordTrialUse(Store $store): void
    {
        try {
            $trial = self::getOrCreateTrial($store);
            if ($trial->exists) {
                $newCount = $trial->trial_items_used + 1;
                $trial->trial_items_used = $newCount;
                if ($newCount >= $trial->trial_items_limit) {
                    $trial->status = 'exhausted';
                }
                $trial->save();
            }
        } catch (\Throwable) {
            // Silently ignore DB errors during trial update
        }
    }

    public static function isUnlocked(?bool $unlocked, mixed $until, string $paymentStatus): bool
    {
        if (! $unlocked) {
            return false;
        }
        if ($until) {
            try {
                if (Carbon::parse($until)->isPast()) {
                    return false;
                }
            } catch (\Throwable) {
                return false;
            }
        }

        return in_array($paymentStatus, ['paid', 'comped'], true) || (bool) $unlocked;
    }

    /**
     * @return array{ok: true, is_trial?: bool, trial_remaining?: int}|array{ok: false, code: string, message: string, payment_required: bool, module: string, is_trial?: bool, trial_remaining?: int}
     */
    public static function assertModule(Store $store, string $module): array
    {
        $module = in_array($module, self::MODULES, true) ? $module : 'text';

        $storeGate = AiApiPackageCatalog::storeGate((string) $store->id);
        if (empty($storeGate['ai_usage_enabled'])) {
            return [
                'ok' => false,
                'code' => 'store_ai_disabled',
                'message' => 'AI usage is disabled for this store by Master Admin.',
                'message_ar' => 'تم إيقاف استخدام الذكاء الاصطناعي لهذا المتجر من لوحة الماستر.',
                'payment_required' => false,
                'module' => $module,
            ];
        }

        $status = self::moduleStatus($store, $module);

        $unlocked = (bool) ($status['unlocked'] ?? false);
        $trial = self::getOrCreateTrial($store);
        $trialRemaining = max(0, (int) $trial->trial_items_limit - (int) $trial->trial_items_used);

        // If module is unlocked via paid subscription, proceed!
        if ($unlocked) {
            return ['ok' => true, 'is_trial' => false];
        }

        // If not paid, check 5-item Free Trial!
        if ($trialRemaining > 0) {
            return [
                'ok' => true,
                'is_trial' => true,
                'trial_remaining' => $trialRemaining,
                'trial_used' => (int) $trial->trial_items_used,
                'trial_limit' => (int) $trial->trial_items_limit,
            ];
        }

        return [
            'ok' => false,
            'code' => 'payment_required',
            'message' => 'Free trial limit reached (5/5 used). Please upgrade to a paid plan or submit payment proof to unlock full limits.',
            'message_ar' => 'لقد استنفدت التجربة المجانية (5 من 5). يرجى الترقية إلى باقة مدفوعة أو إرفاق إيصال الدفع لفتح كافة الميزات.',
            'payment_required' => true,
            'module' => $module,
            'is_trial' => true,
            'trial_remaining' => 0,
        ];
    }

    /**
     * Latest approved AI package for this store (or null on trial / unpaid).
     *
     * @return array<string, mixed>|null
     */
    public static function activePackage(Store $store): ?array
    {
        try {
            $pay = StoreAiPayment::query()
                ->withoutStoreScope()
                ->where('store_id', $store->id)
                ->where('status', 'approved')
                ->orderByDesc('reviewed_at')
                ->orderByDesc('created_at')
                ->first();
            if (! $pay) {
                return null;
            }

            return self::resolvePackageById((string) $pay->package_id);
        } catch (\Throwable) {
            return null;
        }
    }

    /**
     * Enforce Master package feature flags for engine modules (after payment).
     * Trial users keep access to chat/fix/images; voice stays Coming Soon.
     *
     * @return array{ok: true}|array{ok: false, code: string, message: string, message_ar?: string, payment_required: bool, feature?: string}
     */
    public static function assertPackageFeature(Store $store, string $moduleId): array
    {
        $moduleId = trim($moduleId);

        // Voice / video sold as Coming Soon — never run as live.
        if (in_array($moduleId, ['voice_partner', 'ai_video', 'video'], true)) {
            return [
                'ok' => false,
                'code' => 'coming_soon',
                'message' => 'Voice / Video AI is Coming Soon. Not available in current packages.',
                'message_ar' => 'الصوت والفيديو قريباً — غير متاحين في الباقات الحالية.',
                'payment_required' => false,
                'feature' => 'feat_voice',
            ];
        }

        $map = [
            'customer_support' => 'feat_customer_support',
            'developer_diagnostics' => 'feat_fix_assistant',
            'product_description' => 'feat_product_copy',
            'marketing_assistant' => 'feat_product_copy',
            'seo_assistant' => 'feat_chat',
            'store_advisor' => 'feat_chat',
            'translation' => 'feat_chat',
            'automation' => 'feat_automation',
        ];
        $featKey = $map[$moduleId] ?? 'feat_chat';

        $pkg = self::activePackage($store);
        if ($pkg === null) {
            // Trial / unpaid — chat + bug fix allowed; customer support only on Pro+ after pay
            if ($featKey === 'feat_customer_support' || $featKey === 'feat_automation') {
                $status = self::moduleStatus($store, 'text');
                if (! empty($status['unlocked'])) {
                    return [
                        'ok' => false,
                        'code' => 'feature_locked',
                        'message' => 'This feature needs AI Pro or Ultra. Upgrade your AI package.',
                        'message_ar' => 'هذه الميزة تحتاج باقة احترافية أو فائقة. يرجى ترقية باقة الذكاء.',
                        'payment_required' => true,
                        'feature' => $featKey,
                    ];
                }
            }

            return ['ok' => true];
        }

        if (empty($pkg[$featKey])) {
            return [
                'ok' => false,
                'code' => 'feature_locked',
                'message' => 'Your AI package does not include this feature. Upgrade to unlock.',
                'message_ar' => 'باقتك الحالية لا تشمل هذه الميزة. رقِّ الباقة للفتح.',
                'payment_required' => true,
                'feature' => $featKey,
            ];
        }

        return ['ok' => true];
    }

    /**
     * Apply limits and unlock store after payment proof approval
     */
    public static function applyPaymentUnlock(Store $store, array $pkg): void
    {
        $now = Carbon::now();
        $expiryDays = max(1, (int) ($pkg['expiry_days'] ?? 30));
        $until = $now->copy()->addDays($expiryDays);

        try {
            // 1. Text config unlock & limits
            $textConfigs = app(OpenAiConfigService::class);
            $textCfg = $textConfigs->forStore($store);
            $textCfg->enabled = true;
            $textCfg->usage_unlocked = true;
            $textCfg->payment_status = 'paid';
            $textCfg->payment_required_for_usage = false;
            $textCfg->usage_unlocked_until = $until;
            $textCfg->monthly_token_limit = (int) ($pkg['text_tokens'] ?? 500000);
            $textCfg->daily_token_limit = max(50000, (int) (($pkg['text_tokens'] ?? 500000) / 10));
            $textCfg->save();

            // 2. Images config unlock & limits
            $imgService = app(OpenAiImageService::class);
            $imgCfg = $imgService->forStore($store);
            $imgCfg->enabled = true;
            $imgCfg->usage_unlocked = true;
            $imgCfg->payment_status = 'paid';
            $imgCfg->payment_required_for_usage = false;
            $imgCfg->usage_unlocked_until = $until;
            $imgQuota = (int) ($pkg['image_quota'] ?? 100);
            $imgCfg->monthly_image_quota = max((int) $imgCfg->monthly_image_quota, $imgQuota);
            $imgCfg->save();

            // 3. Automation config unlock & limits
            $autoService = app(OpenAiAutomationService::class);
            $autoCfg = $autoService->forStore($store);
            $autoCfg->enabled = true;
            $autoCfg->usage_unlocked = true;
            $autoCfg->payment_status = 'paid';
            $autoCfg->payment_required_for_usage = false;
            $autoCfg->usage_unlocked_until = $until;
            $autoCfg->monthly_question_quota = (int) ($pkg['auto_questions'] ?? 100);
            $autoCfg->daily_question_quota = max(20, (int) (($pkg['auto_questions'] ?? 100) / 10));
            $autoCfg->save();

            // 4. Mark trial as paid/upgraded
            $trial = self::getOrCreateTrial($store);
            if ($trial->exists) {
                $trial->status = 'paid';
                $trial->save();
            }

            // 5. Wallet + Gemini monthly image hard-cap stay in sync (selling + security)
            try {
                $wallet = \App\Models\AiMerchantLimit::query()->firstOrCreate(
                    ['store_id' => $store->id],
                    [
                        'id' => 'ailimit-'.Str::lower(Str::random(12)),
                        'remaining_credits' => 0,
                        'daily_image_limit' => max(3, (int) ceil($imgQuota / 10)),
                        'monthly_image_limit' => $imgQuota,
                    ]
                );
                $wallet->monthly_image_limit = max((int) $wallet->monthly_image_limit, $imgQuota);
                $wallet->daily_image_limit = max(
                    (int) $wallet->daily_image_limit,
                    max(3, (int) ceil($imgQuota / 10))
                );
                $wallet->remaining_credits = max((int) $wallet->remaining_credits, 0) + max(
                    (int) ($pkg['chat_messages'] ?? 0),
                    (int) ($pkg['image_quota'] ?? 0)
                );
                $wallet->save();
            } catch (\Throwable) {
                /* wallet table optional on older hosts */
            }
        } catch (\Throwable $e) {
            \Log::error('Error applying AI payment unlock: '.$e->getMessage());
        }
    }

    /**
     * @return array<string, mixed>
     */
    public static function moduleStatus(Store $store, string $module): array
    {
        $configs = app(OpenAiConfigService::class);
        $pro = $configs->storeIsProEligible($store);

        if ($module === 'images') {
            $images = app(OpenAiImageService::class);
            $cfg = $images->forStore($store);
            $payRequired = (bool) $cfg->payment_required_for_usage;
            $unlocked = ! $payRequired || self::isUnlocked(
                (bool) $cfg->usage_unlocked,
                $cfg->usage_unlocked_until,
                (string) $cfg->payment_status,
            );
            $gemini = AiMediaCredits::snapshot($store);

            return [
                'module' => 'images',
                'pro_eligible' => $pro,
                'enabled' => (bool) $cfg->enabled || $unlocked,
                'unlocked' => $unlocked,
                'payment_status' => (string) $cfg->payment_status,
                'usage_unlocked_until' => optional($cfg->usage_unlocked_until)?->toIso8601String(),
                'payment_required_for_usage' => $payRequired,
                'intelligence_level' => 'medium',
                'quality' => (string) $cfg->default_quality,
                'monthly_image_quota' => (int) $cfg->monthly_image_quota,
                'gemini_quota' => $gemini,
            ];
        }

        if ($module === 'automation') {
            $auto = app(OpenAiAutomationService::class);
            $cfg = $auto->forStore($store);
            $payRequired = (bool) $cfg->payment_required_for_usage;
            $unlocked = ! $payRequired || self::isUnlocked(
                (bool) $cfg->usage_unlocked,
                $cfg->usage_unlocked_until,
                (string) $cfg->payment_status,
            );

            return [
                'module' => 'automation',
                'pro_eligible' => $pro,
                'enabled' => (bool) $cfg->enabled,
                'unlocked' => $unlocked,
                'payment_status' => (string) $cfg->payment_status,
                'usage_unlocked_until' => optional($cfg->usage_unlocked_until)?->toIso8601String(),
                'payment_required_for_usage' => $payRequired,
                'intelligence_level' => OpenAiLevels::normalize((string) $cfg->intelligence_level),
                'daily_question_quota' => (int) $cfg->daily_question_quota,
                'monthly_question_quota' => (int) $cfg->monthly_question_quota,
            ];
        }

        $cfg = $configs->forStore($store);
        $payRequired = (bool) $cfg->payment_required_for_usage;
        $unlocked = ! $payRequired || self::isUnlocked(
            (bool) $cfg->usage_unlocked,
            $cfg->usage_unlocked_until,
            (string) $cfg->payment_status,
        );

        return [
            'module' => 'text',
            'pro_eligible' => $pro,
            'enabled' => (bool) $cfg->enabled,
            'unlocked' => $unlocked,
            'payment_status' => (string) $cfg->payment_status,
            'usage_unlocked_until' => optional($cfg->usage_unlocked_until)?->toIso8601String(),
            'payment_required_for_usage' => $payRequired,
            'intelligence_level' => OpenAiLevels::normalize((string) $cfg->intelligence_level),
            'daily_token_limit' => (int) $cfg->daily_token_limit,
            'monthly_token_limit' => (int) $cfg->monthly_token_limit,
            'level_catalog' => OpenAiLevels::catalog(),
        ];
    }

    /**
     * Full suite snapshot for the store AI Tools hub.
     *
     * @return array<string, mixed>
     */
    /**
     * Flagship / old merchants: one-time real AI unlock (comped). New stores keep 5 free trial.
     */
    public static function ensureLegacyMerchantAiFree(Store $store): void
    {
        $flagships = ['store-1', 'store-coffee', 'store-bleco'];
        if (! in_array((string) $store->id, $flagships, true)) {
            return;
        }

        try {
            $until = Carbon::now()->addDays(365);
            $img = app(OpenAiImageService::class)->forStore($store);
            if (! $img->usage_unlocked || ! in_array((string) $img->payment_status, ['paid', 'comped'], true)) {
                $img->enabled = true;
                $img->usage_unlocked = true;
                $img->payment_status = 'comped';
                $img->payment_required_for_usage = true;
                $img->usage_unlocked_until = $until;
                $img->monthly_image_quota = max((int) $img->monthly_image_quota, 230);
                $img->save();
            }

            $text = app(OpenAiConfigService::class)->forStore($store);
            if (! $text->usage_unlocked || ! in_array((string) $text->payment_status, ['paid', 'comped'], true)) {
                $text->enabled = true;
                $text->usage_unlocked = true;
                $text->payment_status = 'comped';
                $text->payment_required_for_usage = true;
                $text->usage_unlocked_until = $until;
                $text->monthly_token_limit = max((int) $text->monthly_token_limit, 2500000);
                $text->save();
            }

            $auto = app(OpenAiAutomationService::class)->forStore($store);
            if (! $auto->usage_unlocked || ! in_array((string) $auto->payment_status, ['paid', 'comped'], true)) {
                $auto->enabled = true;
                $auto->usage_unlocked = true;
                $auto->payment_status = 'comped';
                $auto->payment_required_for_usage = true;
                $auto->usage_unlocked_until = $until;
                $auto->monthly_question_quota = max((int) $auto->monthly_question_quota, 100);
                $auto->save();
            }

            $trial = self::getOrCreateTrial($store);
            if (in_array((string) $trial->status, ['active', 'exhausted'], true)) {
                $trial->status = 'paid';
                $trial->save();
            }
        } catch (\Throwable) {
            // ignore — snapshot still returns honest state
        }
    }

    public static function suiteSnapshot(Store $store): array
    {
        self::ensureLegacyMerchantAiFree($store);
        $configs = app(OpenAiConfigService::class);
        $images = self::moduleStatus($store, 'images');
        $text = self::moduleStatus($store, 'text');
        $automation = self::moduleStatus($store, 'automation');
        $storeGate = AiApiPackageCatalog::storeGate((string) $store->id);
        $usageAllowed = ! empty($storeGate['ai_usage_enabled']);

        $trial = self::getOrCreateTrial($store);
        $trialUsed = (int) $trial->trial_items_used;
        $trialLimit = (int) $trial->trial_items_limit;
        $trialRemaining = max(0, $trialLimit - $trialUsed);
        $hasActivePaid = (bool) ($text['unlocked'] || $images['unlocked'] || $automation['unlocked']);

        $engine = [];
        foreach (SouqAiModules::catalog() as $mod) {
            $gateKey = (string) ($mod['gate'] ?? SouqAiModules::GATE_NONE);
            $gateStatus = null;
            if ($gateKey === SouqAiModules::GATE_IMAGES) {
                $gateStatus = $images;
            } elseif ($gateKey === SouqAiModules::GATE_AUTOMATION) {
                $gateStatus = $automation;
            } elseif ($gateKey === SouqAiModules::GATE_TEXT) {
                $gateStatus = $text;
            }

            $unlocked = $gateStatus ? (bool) ($gateStatus['unlocked'] ?? false) : false;
            // Free trial unlocks all modules while credits remain!
            if (! $unlocked && $trialRemaining > 0) {
                $unlocked = true;
            }
            // Master per-store AI usage kill switch
            if (! $usageAllowed) {
                $unlocked = false;
            }

            $engine[] = [
                'id' => $mod['id'],
                'name_en' => $mod['name_en'],
                'name_ar' => $mod['name_ar'],
                'description_en' => $mod['description_en'],
                'description_ar' => $mod['description_ar'],
                'status' => $mod['status'],
                'gate' => $gateKey,
                'provider' => $mod['provider'],
                'unlocked' => $unlocked,
                'pro_eligible' => true,
                'payment_status' => $gateStatus['payment_status'] ?? 'trial',
            ];
        }

        // Fetch recent payments for this store
        $payments = [];
        try {
            $payments = StoreAiPayment::query()
                ->withoutStoreScope()
                ->where('store_id', $store->id)
                ->orderByDesc('created_at')
                ->limit(10)
                ->get()
                ->toArray();
        } catch (\Throwable) {
            $payments = [];
        }

        return [
            'store_id' => $store->id,
            'pro_eligible' => true,
            'plan_code' => Plans::effectiveCode($store),
            'openai_key_configured' => $configs->apiKeyStatus()['configured'],
            'gemini_ready' => (bool) ($images['gemini_quota']['image_provider_ready'] ?? false),
            'trial' => [
                'limit' => $trialLimit,
                'used' => $trialUsed,
                'remaining' => $trialRemaining,
                // Paid/comped stores are not on free trial — even if trial row still has remaining.
                'status' => $hasActivePaid ? 'paid' : ($trialRemaining > 0 ? 'active' : 'exhausted'),
                'is_active' => ! $hasActivePaid && $trialRemaining > 0,
                'is_paid' => $hasActivePaid,
            ],
            'bank_transfer_details' => self::bankTransferDetails(),
            'online_payment' => self::onlinePaymentStatus(),
            'payments' => $payments,
            'modules' => [
                'images' => $images,
                'text' => $text,
                'automation' => $automation,
            ],
            'engine_modules' => $engine,
            'payment_packages' => self::paymentPackages((string) $store->id),
            'store_ai_gate' => AiApiPackageCatalog::storeGate((string) $store->id),
            'active_package' => self::activePackage($store),
            'addons' => array_values(array_filter(
                SouqAddOns::forStore($store),
                static fn (array $row) => in_array((string) ($row['category'] ?? ''), ['ai', 'credits'], true)
                    || str_starts_with((string) ($row['id'] ?? ''), 'addon-ai')
            )),
            'levels' => OpenAiLevels::catalog(),
            'master_owned' => true,
            'merchant_tiers' => [
                'free_trial' => ['limit' => self::FREE_TRIAL_LIMIT, 'for' => 'new_merchants'],
                'basic' => ['package_id' => 'ai_basic', 'price_sar' => 50],
                'upgrade' => ['package_ids' => ['ai_pro', 'ai_ultra'], 'prices_sar' => [120, 200]],
                'legacy_flagship_free' => ['store_ids' => ['store-1', 'store-coffee', 'store-bleco']],
            ],
            'note_en' => 'New merchants: 5 free AI uses once. Then Basic (50) / Pro (120) / Ultra (200) with real slip. Flagship stores get one-time free AI unlock.',
            'note_ar' => 'التاجر الجديد: 5 استخدامات مجانية مرة واحدة. ثم أساسي (٥٠) / احترافي (١٢٠) / فائق (٢٠٠) بإيصال حقيقي. المتاجر الرائدة تحصل على فتح مجاني لمرة واحدة.',
        ];
    }

    /**
     * Moyasar / card gateway — real env only (never Instant Connected).
     *
     * @return array{ready: bool, gateway: string, methods: list<string>, status: string}
     */
    public static function onlinePaymentStatus(): array
    {
        $secret = trim((string) (config('services.moyasar.secret_key') ?: env('MOYASAR_SECRET_KEY', '')));
        $ready = $secret !== ''
            && ! str_contains(strtolower($secret), 'your_')
            && ! str_contains($secret, 'xxx');

        return [
            'ready' => $ready,
            'gateway' => 'moyasar',
            'methods' => $ready ? ['mada', 'visa', 'mastercard'] : [],
            'status' => $ready ? 'connected' : 'not_connected',
        ];
    }

    /**
     * When Master raises paid capacity, force re-payment (lock usage again).
     *
     * @param  array<string, mixed>  $before
     * @param  array<string, mixed>  $after
     * @param  list<string>  $limitKeys
     */
    public static function shouldRelockForLimitRaise(array $before, array $after, array $limitKeys): bool
    {
        foreach ($limitKeys as $key) {
            if (! array_key_exists($key, $after)) {
                continue;
            }
            $old = (float) ($before[$key] ?? 0);
            $new = (float) $after[$key];
            if ($new > $old + 0.00001) {
                return true;
            }
        }

        return false;
    }

    /**
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    public static function applyRelockPayload(array $payload): array
    {
        $payload['usage_unlocked'] = false;
        $payload['payment_status'] = 'unpaid';
        $payload['usage_unlocked_until'] = null;
        if (! array_key_exists('payment_required_for_usage', $payload)) {
            $payload['payment_required_for_usage'] = true;
        }

        return $payload;
    }
}

