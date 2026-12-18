<?php

namespace App\Services\Growth;

use App\Models\Store;
use App\Models\StoreGrowthAdvisorSetting;
use App\Models\StoreGrowthRecommendation;
use Carbon\Carbon;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

/**
 * Store Growth Advisor — eligibility signals, topic-locked chat, platform verification.
 * Critical RED + calm opportunities. Zero fake Connected / guaranteed sales %.
 */
class StoreGrowthAdvisorService
{
    public function __construct(
        private readonly StoreDataCollectorService $dataCollector,
        private readonly StoreGrowthSignalBuilder $signalBuilder,
    ) {}

    /**
     * Run full store analysis and synchronize growth recommendations.
     *
     * @param Store $store
     * @return array{health: array<string, mixed>, recommendations: array<int, mixed>, count: int}
     */
    public function analyzeAndRecommend(Store $store): array
    {
        $storeId = $store->id;
        $snapshot = $this->dataCollector->collectStoreSnapshot($storeId);

        // Owner spec: deterministic eligibility + severity first (critical RED / calm opportunities).
        // AI may enrich wording later in topic-locked chat — do not dump invent-heavy opportunity lists.
        $recommendations = $this->signalBuilder->build($snapshot);

        // Persist into MySQL (Update or Create without breaking merchant status)
        $persistedRows = [];
        $keepKeys = [];
        foreach ($recommendations as $rec) {
            $keepKeys[] = (string) $rec['action_key'];
            $existing = StoreGrowthRecommendation::query()
                ->where('store_id', $storeId)
                ->where('category', $rec['category'])
                ->where('action_key', $rec['action_key'])
                ->first();

            if ($existing) {
                $nextSupport = is_array($rec['supporting_store_data'] ?? null) ? $rec['supporting_store_data'] : [];
                $prevSupport = is_array($existing->supporting_store_data) ? $existing->supporting_store_data : [];
                if (!empty($prevSupport['accepted_plan'])) {
                    $nextSupport['accepted_plan'] = $prevSupport['accepted_plan'];
                }
                // If merchant already approved/completed, preserve status
                $existing->update([
                    'feature_name' => $rec['feature_name'],
                    'problem_identified' => $rec['problem_identified'],
                    'reason' => $rec['reason'],
                    'supporting_store_data' => $nextSupport,
                    'expected_benefit' => $rec['expected_benefit'],
                    'implementation_steps' => $rec['implementation_steps'],
                    'required_credits' => $rec['required_credits'],
                    'manual_config_url' => $rec['manual_config_url'],
                ]);
                // Re-open if previously completed but condition returned
                if (in_array((string) $existing->status, ['completed', 'skipped'], true)) {
                    $advisor = is_array($rec['supporting_store_data']['advisor'] ?? null)
                        ? $rec['supporting_store_data']['advisor']
                        : [];
                    if (($advisor['severity'] ?? '') === 'critical') {
                        $existing->update(['status' => 'pending']);
                    }
                }
                $persistedRows[] = $existing->fresh();
            } else {
                $created = StoreGrowthRecommendation::create([
                    'id' => 'rec-' . Str::lower(Str::random(12)),
                    'store_id' => $storeId,
                    'category' => $rec['category'],
                    'feature_name' => $rec['feature_name'],
                    'problem_identified' => $rec['problem_identified'],
                    'reason' => $rec['reason'],
                    'supporting_store_data' => $rec['supporting_store_data'],
                    'expected_benefit' => $rec['expected_benefit'],
                    'implementation_steps' => $rec['implementation_steps'],
                    'required_credits' => $rec['required_credits'],
                    'action_key' => $rec['action_key'],
                    'manual_config_url' => $rec['manual_config_url'],
                    'status' => 'pending',
                ]);
                $persistedRows[] = $created;
            }
        }

        // Drop obsolete pending/approved signals that are no longer real for this store
        if ($keepKeys !== []) {
            StoreGrowthRecommendation::query()
                ->where('store_id', $storeId)
                ->whereIn('status', ['pending', 'approved'])
                ->whereNotIn('action_key', $keepKeys)
                ->update(['status' => 'skipped']);
        }

        // Update settings last_audited_at
        StoreGrowthAdvisorSetting::query()->updateOrCreate(
            ['store_id' => $storeId],
            [
                'id' => 'gas-' . Str::lower(Str::random(10)),
                'last_audited_at' => Carbon::now(),
            ]
        );

        return [
            'health' => [
                'score' => $snapshot['health_score'],
                'grade' => $snapshot['health_grade'],
                'breakdown' => $snapshot['health_breakdown'],
                'store_name' => $snapshot['store_name'],
                'collected_at' => $snapshot['collected_at'],
            ],
            'snapshot' => $snapshot,
            'recommendations' => $persistedRows,
            'count' => count($persistedRows),
        ];
    }

    /**
     * Topic-locked chat reply for one recommendation/signal.
     *
     * @param  array<int, array{role: string, content: string}>  $history
     * @return array{ok: bool, reply: string, refused_off_topic?: bool}
     */
    public function chatForRecommendation(Store $store, StoreGrowthRecommendation $rec, string $message, string $locale = 'en', array $history = []): array
    {
        $message = trim($message);
        if ($message === '') {
            return ['ok' => false, 'reply' => $locale === 'ar' ? 'اكتب رسالة أولاً.' : 'Please type a message first.'];
        }

        $advisor = is_array($rec->supporting_store_data['advisor'] ?? null) ? $rec->supporting_store_data['advisor'] : [];
        $topic = (string) ($rec->action_key ?: $rec->category);
        $allowed = is_array($advisor['allowed_actions'] ?? null) ? $advisor['allowed_actions'] : [];

        if ($this->looksOffTopic($message, $rec)) {
            $reply = $locale === 'ar'
                ? 'هذه المحادثة مخصصة لهذه الإشارة فقط. لموضوع آخر افتح بطاقته من مستشار النمو.'
                : 'This chat is locked to this signal only. Open the other card in Growth Advisor for a different topic.';

            return ['ok' => true, 'reply' => $reply, 'refused_off_topic' => true];
        }

        $optionPlan = $this->deterministicOptionPlan($rec, $allowed, $message, $locale);
        if ($optionPlan !== null) {
            return ['ok' => true, 'reply' => $optionPlan, 'refused_off_topic' => false];
        }

        $openAiKey = trim((string) config('services.openai.api_key', ''));
        $geminiKey = trim((string) config('services.gemini.api_key', ''));
        $approvalRule = $locale === 'ar'
            ? ' اقترح خطوات مرقّمة واضحة واطلب موافقة التاجر (نعم) قبل أي تنفيذ. لا تنفّذ تلقائياً ولا تخترع Connected أو نسب مبيعات.'
            : ' Propose numbered concrete steps and ask for merchant Yes approval before any execution. Never auto-execute; never invent Connected or sales %.';
        $system = $locale === 'ar'
            ? "أنت مستشار نمو متجر سعودي. التزم بموضوع الإشارة فقط ({$topic}). لا تخترع Connected أو نسب مبيعات مضمونة. اعرض خيارات من القائمة المسموحة فقط مع رقم لكل خيار. إن خرج المستخدم عن الموضوع ارفض بلطف." . $approvalRule
            : "You are a Saudi store growth advisor. Stay ONLY on signal topic ({$topic}). Never invent Connected or guaranteed sales %. Offer numbered options only from the allowed list. If user goes off-topic, refuse politely." . $approvalRule;

        $context = [
            'signal' => [
                'action_key' => $rec->action_key,
                'category' => $rec->category,
                'feature_name' => $rec->feature_name,
                'problem' => $rec->problem_identified,
                'reason' => $rec->reason,
                'steps' => $rec->implementation_steps,
                'manual_config_url' => $rec->manual_config_url,
                'advisor' => $advisor,
                'evidence' => $rec->supporting_store_data,
            ],
            'allowed_actions' => $allowed,
            'store_id' => $store->id,
        ];

        if ($openAiKey !== '') {
            try {
                $messages = [
                    ['role' => 'system', 'content' => $system],
                    ['role' => 'system', 'content' => 'CONTEXT_JSON: ' . json_encode($context, JSON_UNESCAPED_UNICODE)],
                ];
                foreach (array_slice($history, -8) as $row) {
                    $role = ($row['role'] ?? '') === 'assistant' ? 'assistant' : 'user';
                    $content = trim((string) ($row['content'] ?? ''));
                    if ($content !== '') {
                        $messages[] = ['role' => $role, 'content' => $content];
                    }
                }
                $messages[] = ['role' => 'user', 'content' => $message];

                $model = config('services.openai.text_model', 'gpt-4o-mini');
                $res = Http::timeout(20)->withToken($openAiKey)->post('https://api.openai.com/v1/chat/completions', [
                    'model' => $model,
                    'messages' => $messages,
                    'max_tokens' => 900,
                    'temperature' => 0.3,
                ]);
                if ($res->successful()) {
                    $reply = trim((string) ($res->json('choices.0.message.content') ?? ''));
                    if ($reply !== '') {
                        return ['ok' => true, 'reply' => $reply, 'refused_off_topic' => false];
                    }
                }
            } catch (\Throwable $e) {
                Log::warning('Growth Advisor chat provider error: ' . $e->getMessage());
            }
        }

        if ($geminiKey !== '') {
            try {
                $model = (string) config('services.gemini.text_model', 'gemini-3.5-flash-lite');
                $histText = '';
                foreach (array_slice($history, -8) as $row) {
                    $histText .= (($row['role'] ?? '') === 'assistant' ? 'Assistant: ' : 'User: ') . trim((string) ($row['content'] ?? '')) . "\n";
                }
                $prompt = $system . "\nCONTEXT_JSON: " . json_encode($context, JSON_UNESCAPED_UNICODE) . "\n" . $histText . "USER: " . $message;
                $url = 'https://generativelanguage.googleapis.com/v1beta/models/' . rawurlencode($model) . ':generateContent?key=' . rawurlencode($geminiKey);
                $res = Http::timeout(20)->post($url, [
                    'contents' => [['parts' => [['text' => $prompt]]]],
                    'generationConfig' => ['temperature' => 0.3, 'maxOutputTokens' => 900],
                ]);
                if ($res->successful()) {
                    $reply = trim((string) ($res->json('candidates.0.content.parts.0.text') ?? ''));
                    if ($reply !== '') {
                        return ['ok' => true, 'reply' => $reply, 'refused_off_topic' => false];
                    }
                }
            } catch (\Throwable $e) {
                Log::warning('Growth Advisor Gemini chat error: ' . $e->getMessage());
            }
        }

        // Deterministic fallback (no fake metrics)
        $lines = [];
        $actionKey = (string) ($rec->action_key ?? '');
        $lines[] = $locale === 'ar'
            ? ('الموضوع: ' . \App\Support\GrowthLocaleCopy::titleAr(
                $actionKey,
                (string) ($advisor['title_ar'] ?? ''),
                (string) ($advisor['title_en'] ?? $rec->feature_name ?? ''),
                (string) ($rec->category ?? '')
            ))
            : ('Topic: ' . (string) ($advisor['title_en'] ?? $rec->feature_name));
        $lines[] = $locale === 'ar'
            ? \App\Support\GrowthLocaleCopy::bodyArOrDefault((string) ($advisor['body_ar'] ?? ''))
            : (string) ($advisor['body_en'] ?? $rec->problem_identified);
        $lines[] = $locale === 'ar' ? 'الخيارات المتاحة:' : 'Available options:';
        $tierAr = [
            'platform' => 'المنصة',
            'diy' => 'بنفسك',
            'ai' => 'مساعدة ذكية',
            'upgrade' => 'ترقية الباقة',
            'merchant_services' => 'خدمات التاجر',
        ];
        $i = 1;
        foreach ($allowed as $opt) {
            $label = $locale === 'ar'
                ? (string) (($opt['label_ar'] ?? '') !== '' && ! \App\Support\GrowthLocaleCopy::looksLatinOnly((string) ($opt['label_ar'] ?? ''))
                    ? $opt['label_ar']
                    : 'خيار من المنصة')
                : ($opt['label_en'] ?? $opt['id'] ?? '');
            $tier = (string) ($opt['tier'] ?? 'platform');
            $tierLabel = $locale === 'ar' ? ($tierAr[$tier] ?? 'المنصة') : $tier;
            $lines[] = "{$i}. [{$tierLabel}] {$label}";
            $i++;
        }
        if ($rec->manual_config_url) {
            $lines[] = ($locale === 'ar' ? 'شاشة المنصة: ' : 'Admin screen: ') . $rec->manual_config_url;
        }
        $lines[] = $locale === 'ar'
            ? 'اختر رقماً أو اكتب خطتك. لن يُنفَّذ شيء بدون موافقتك (نعم). الاكتمال بعد فحص المنصة فقط.'
            : 'Pick a number or write your plan. Nothing runs without your Yes approval. Completion only after platform verification.';

        return ['ok' => true, 'reply' => implode("\n", $lines), 'refused_off_topic' => false];
    }

    /**
     * Deterministic multi-step plan for allowed_actions (merchant_approval gate).
     *
     * @param  array<int, array<string, mixed>>  $allowed
     */
    private function deterministicOptionPlan(StoreGrowthRecommendation $rec, array $allowed, string $message, string $locale): ?string
    {
        $optionId = $this->matchAllowedOptionId($allowed, $message);
        if ($optionId === null) {
            return null;
        }

        return $this->buildOptionPlanText($rec, $optionId, $locale);
    }

    /**
     * @param  array<int, array<string, mixed>>  $allowed
     */
    private function matchAllowedOptionId(array $allowed, string $message): ?string
    {
        $trim = trim($message);
        if ($trim === '') {
            return null;
        }
        $lower = mb_strtolower($trim);

        foreach ($allowed as $idx => $opt) {
            if (! is_array($opt)) {
                continue;
            }
            $id = (string) ($opt['id'] ?? '');
            if ($id !== '' && ($lower === mb_strtolower($id) || str_contains($lower, mb_strtolower($id)))) {
                return $id;
            }
            $labelAr = trim((string) ($opt['label_ar'] ?? ''));
            $labelEn = trim((string) ($opt['label_en'] ?? ''));
            if ($labelAr !== '' && (str_contains($trim, $labelAr) || mb_strtolower($trim) === mb_strtolower($labelAr))) {
                return $id !== '' ? $id : null;
            }
            if ($labelEn !== '' && str_contains($lower, mb_strtolower($labelEn))) {
                return $id !== '' ? $id : null;
            }
            $n = $idx + 1;
            if (preg_match('/^(?:الحل\s*)?' . $n . '$/u', $trim) || preg_match('/^(?:solution\s*)?' . $n . '$/i', $trim)) {
                return $id !== '' ? $id : null;
            }
        }

        return null;
    }

    public function buildOptionPlanText(StoreGrowthRecommendation $rec, string $optionId, string $locale = 'en'): string
    {
        $ar = $locale === 'ar';
        $support = is_array($rec->supporting_store_data) ? $rec->supporting_store_data : [];
        $stale = (int) ($support['stale_pending_orders'] ?? $support['advisor']['supporting_store_data']['stale_pending_orders'] ?? 0);
        if ($stale <= 0 && isset($support['advisor']) && is_array($support['advisor'])) {
            // count may live only on top-level evidence after pack
        }
        $actionKey = (string) $rec->action_key;

        if ($actionKey === 'process_stale_orders') {
            if ($optionId === 'ai_prioritize_plan') {
                return $ar
                    ? "خطة الأولوية المقترحة (بدون تنفيذ تلقائي):\n"
                        . "1) افتح الطلبات المعلّقة/قيد المعالجة الأقدم أولاً"
                        . ($stale > 0 ? " (حوالي {$stale} طلب معلّق)." : ".") . "\n"
                        . "2) راجع حالة الدفع لكل طلب قبل تغيير الحالة.\n"
                        . "3) عالج الأقدم: حدّث إلى قيد التجهيز أو تم الشحن أو مكتمل — أو ألغِ مع سبب واضح.\n"
                        . "4) إن كان واتساب مفعّلاً، أبلغ العميل بالتحديث.\n"
                        . "5) بعد المعالجة شغّل التحقق من المنصة.\n\n"
                        . "هل توافق على هذه الخطة؟ اكتب «نعم» للموافقة — لن يُنفَّذ شيء بدون موافقتك."
                    : "Proposed priority plan (no auto-execute):\n"
                        . "1) Open oldest pending/processing orders first"
                        . ($stale > 0 ? " (~{$stale} stale)." : ".") . "\n"
                        . "2) Check payment status before changing order status.\n"
                        . "3) Handle oldest: set preparing, shipped, or completed — or cancel with a clear reason.\n"
                        . "4) If WhatsApp is configured, notify the customer.\n"
                        . "5) Run platform verify after processing.\n\n"
                        . "Do you approve? Reply Yes — nothing runs without your approval.";
            }
            if ($optionId === 'ai_status_plan') {
                return $ar
                    ? "مسارات الحالة المتاحة في المنصة (اختر مساراً):\n"
                        . "• قيد التجهيز (preparing) — الطلب مدفوع ويُجهَّز\n"
                        . "• تم الشحن (shipped) / خرج للتسليم — بعد تسليم للشحن\n"
                        . "• مكتمل (completed/delivered) — عند وصول الطلب\n"
                        . "• إلغاء (cancelled) — مع سبب واضح للعميل\n\n"
                        . "خطوات التنفيذ بعد موافقتك:\n"
                        . "1) افتح صفحة الطلبات وفلتر المعلّق/قيد المعالجة.\n"
                        . "2) لكل طلب قديم: اختر المسار المناسب يدوياً (لا تغيير جماعي تلقائي).\n"
                        . "3) احفظ ثم شغّل التحقق من مستشار النمو.\n\n"
                        . "أي مسار تريد اعتماده أولاً؟ أو اكتب «نعم» لاعتماد خطة المراجعة اليدوية أعلاه — بدون موافقة لا تنفيذ."
                    : "Available status paths on the platform (pick a path):\n"
                        . "• preparing — paid order being prepared\n"
                        . "• shipped / out_for_delivery — after handover to courier\n"
                        . "• completed / delivered — when fulfilled\n"
                        . "• cancelled — with a clear customer reason\n\n"
                        . "Steps after your approval:\n"
                        . "1) Open Orders and filter pending/processing.\n"
                        . "2) For each stale order: pick the right status manually (no silent bulk auto-change).\n"
                        . "3) Save, then run Growth Advisor verify.\n\n"
                        . "Which path first? Or reply Yes to adopt this guided review plan — nothing executes without approval.";
            }
            if ($optionId === 'open_orders') {
                return $ar
                    ? "سأفتح لك مسار صفحة الطلبات للمراجعة اليدوية.\n1) راجع الأقدم أولاً.\n2) حدّث الحالة يدوياً.\n3) ارجع للتحقق من المنصة.\n\nاكتب «نعم» لحفظ هذه الخطة — التنفيذ اليدوي من صفحة الطلبات فقط."
                    : "I will guide you to the Orders page for manual review.\n1) Review oldest first.\n2) Update status manually.\n3) Return for platform verify.\n\nReply Yes to save this plan — execution stays manual on Orders.";
            }
        }

        // Generic ladder for other signals (AI review / steps)
        if (in_array($optionId, ['ai_review_plan', 'ai_steps', 'ai_draft', 'ai_prioritize_plan', 'ai_status_plan'], true)) {
            $steps = is_array($rec->implementation_steps) ? $rec->implementation_steps : [];
            $lines = [];
            $lines[] = $ar ? 'الخطة المقترحة (بدون تنفيذ تلقائي):' : 'Proposed plan (no auto-execute):';
            if ($steps === []) {
                $lines[] = $ar ? '1) افتح شاشة المنصة المرتبطة.' : '1) Open the linked admin screen.';
                $lines[] = $ar ? '2) صحّح الصفوف الناقصة من بيانات هذا المتجر فقط.' : '2) Fix missing rows from this store_id only.';
                $lines[] = $ar ? '3) شغّل التحقق من المنصة.' : '3) Run platform verify.';
            } else {
                $n = 1;
                foreach ($steps as $step) {
                    if (! is_string($step) || trim($step) === '') {
                        continue;
                    }
                    $lines[] = "{$n}) " . trim($step);
                    $n++;
                }
            }
            $lines[] = '';
            $lines[] = $ar
                ? 'هل توافق؟ اكتب «نعم» للموافقة — لن يُنفَّذ شيء بدون موافقتك.'
                : 'Do you approve? Reply Yes — nothing runs without your approval.';

            return implode("\n", $lines);
        }

        if (str_starts_with($optionId, 'open_')) {
            return $ar
                ? "مسار المنصة: افتح الشاشة المرتبطة، طبّق الإعداد يدوياً، ثم شغّل التحقق.\nاكتب «نعم» لحفظ الخطة."
                : "Platform path: open the linked screen, apply settings manually, then verify.\nReply Yes to save the plan.";
        }

        if ($optionId === 'merchant_services') {
            return $ar
                ? "خدمات التاجر: يمكن لفريق الخدمات مساعدتك على هذه الإشارة بعد اعتمادك.\nاكتب «نعم» لحفظ طلب المساعدة في الخطة — بدون موافقة لا يُسجَّل تنفيذ."
                : "Merchant Services can help on this signal after you approve.\nReply Yes to save the help request in the plan — nothing is recorded as done without approval.";
        }

        if ($optionId === 'custom') {
            return $ar
                ? 'اكتب خطتك في المربع، ثم اضغط اعتماد خطتي — أو أرسل التفاصيل هنا واكتب «نعم» بعد التوضيح.'
                : 'Write your plan in the box, then Accept my plan — or send details here and reply Yes after clarifying.';
        }

        return $ar
            ? "تم اختيار «{$optionId}». اكتب «نعم» للموافقة على حفظ الخطة — بدون موافقة لا تنفيذ تلقائي."
            : "Option «{$optionId}» selected. Reply Yes to approve saving the plan — no auto-execute without approval.";
    }

    /**
     * Re-verify whether a signal's underlying condition is cleared.
     *
     * @return array{ok: bool, status: string, message: string, evidence?: array<string, mixed>}
     */
    public function verifyRecommendation(Store $store, StoreGrowthRecommendation $rec): array
    {
        $snapshot = $this->dataCollector->collectStoreSnapshot($store->id);
        $ops = $snapshot['operations'] ?? [];
        $catalog = $snapshot['catalog'] ?? [];
        $commerce = $snapshot['commerce'] ?? [];
        $seo = $snapshot['seo'] ?? [];
        $advisor = is_array($rec->supporting_store_data['advisor'] ?? null) ? $rec->supporting_store_data['advisor'] : [];
        $vType = (string) ($advisor['verification_type'] ?? 'instant');
        $key = (string) $rec->action_key;

        $cleared = false;
        $evidence = [];

        switch ($key) {
            case 'connect_payment_gateway':
            case 'fix_payment_gateway_connection':
                $cleared = ((int) ($ops['connected_payment_gateways'] ?? 0) > 0)
                    && ((int) ($ops['failed_payment_gateways'] ?? 0) === 0);
                $evidence = [
                    'connected_payment_gateways' => $ops['connected_payment_gateways'] ?? 0,
                    'failed_payment_gateways' => $ops['failed_payment_gateways'] ?? 0,
                ];
                break;
            case 'setup_shipping_basics':
                $cleared = ((int) ($ops['active_shipping_methods'] ?? 0) > 0)
                    || ((int) ($ops['active_shipping_zones'] ?? 0) > 0);
                $evidence = [
                    'active_shipping_methods' => $ops['active_shipping_methods'] ?? 0,
                    'active_shipping_zones' => $ops['active_shipping_zones'] ?? 0,
                ];
                break;
            case 'process_stale_orders':
                $cleared = ((int) ($commerce['stale_pending_orders'] ?? 0) === 0);
                $evidence = ['stale_pending_orders' => $commerce['stale_pending_orders'] ?? 0];
                break;
            case 'publish_first_products':
                $cleared = ((int) ($catalog['active_products'] ?? 0) > 0);
                $evidence = ['active_products' => $catalog['active_products'] ?? 0];
                break;
            case 'add_missing_product_images':
                $cleared = ((int) ($catalog['products_missing_images'] ?? 0) === 0);
                $evidence = ['products_missing_images' => $catalog['products_missing_images'] ?? 0];
                break;
            case 'complete_basic_seo_fields':
                $setupDone = (bool) ($seo['is_global_configured'] ?? false) && ((int) ($seo['products_missing_seo'] ?? 0) === 0);
                if ($setupDone) {
                    $rec->update(['status' => 'completed']);

                    return [
                        'ok' => true,
                        'status' => 'waiting_external',
                        'message' => 'SEO settings saved. Search ranking still takes time.',
                        'evidence' => $seo,
                    ];
                }
                $cleared = false;
                $evidence = $seo;
                break;
            case 'configure_whatsapp_channel':
                $cleared = (bool) ($ops['whatsapp_configured'] ?? false);
                $evidence = ['whatsapp_configured' => $ops['whatsapp_configured'] ?? false];
                break;
            case 'complete_shipping_setup':
                $cleared = ((int) ($ops['active_shipping_methods'] ?? 0) > 0)
                    && ((int) ($ops['active_shipping_zones'] ?? 0) > 0);
                $evidence = [
                    'active_shipping_methods' => $ops['active_shipping_methods'] ?? 0,
                    'active_shipping_zones' => $ops['active_shipping_zones'] ?? 0,
                ];
                break;
            case 'restock_out_of_stock':
                $cleared = ((int) ($catalog['out_of_stock_count'] ?? 0) === 0);
                $evidence = ['out_of_stock_count' => $catalog['out_of_stock_count'] ?? 0];
                break;
            case 'top_up_low_stock':
                $cleared = ((int) ($catalog['low_stock_count'] ?? 0) === 0);
                $evidence = ['low_stock_count' => $catalog['low_stock_count'] ?? 0];
                break;
            case 'create_store_categories':
                $cleared = ((int) ($catalog['categories_count'] ?? 0) > 0);
                $evidence = ['categories_count' => $catalog['categories_count'] ?? 0];
                break;
            case 'setup_homepage_hero':
                $sf = $snapshot['storefront'] ?? [];
                $cleared = (bool) ($sf['has_hero_banner'] ?? false) && ((int) ($sf['sections_count'] ?? 0) > 0);
                $evidence = [
                    'has_hero_banner' => $sf['has_hero_banner'] ?? false,
                    'sections_count' => $sf['sections_count'] ?? 0,
                ];
                break;
            case 'connect_social_channel':
                $mkt = $snapshot['marketing'] ?? [];
                $cleared = ((int) ($mkt['social_accounts'] ?? 0) > 0);
                $evidence = ['social_accounts' => $mkt['social_accounts'] ?? 0];
                break;
            case 'consider_bnpl_gateway':
                $cleared = (bool) ($ops['has_bnpl_gateway'] ?? false);
                $evidence = ['has_bnpl_gateway' => $ops['has_bnpl_gateway'] ?? false];
                break;
            case 'complete_missing_product_names':
            case 'fix_negative_stock':
            case 'review_abandoned_carts':
            case 'review_failed_deliveries':
            case 'review_high_return_products':
            case 'review_open_support_tickets':
            case 'complete_missing_descriptions':
            case 'resolve_duplicate_products':
            case 'fix_invalid_product_prices':
            case 'clear_expired_product_discounts':
            case 'review_below_cost_prices':
            case 'deactivate_expired_coupons':
            case 'resolve_duplicate_coupon_codes':
            case 'fix_order_total_mismatch':
            case 'complete_missing_order_info':
            case 'review_possible_duplicate_orders':
            case 'review_stale_pending_payments':
            case 'review_declined_payments':
            case 'fix_payment_amount_mismatch':
            case 'process_preparing_overdue':
            case 'add_missing_shipment_tracking':
            case 'follow_overdue_deliveries':
            case 'fix_status_shipping_mismatch':
            case 'process_pending_returns':
            case 'process_pending_refunds':
                $life = is_array($snapshot['lifecycle'] ?? null) ? $snapshot['lifecycle'] : [];
                $fieldMap = [
                    'complete_missing_descriptions' => 'missing_descriptions',
                    'resolve_duplicate_products' => 'duplicate_name_groups',
                    'fix_invalid_product_prices' => 'invalid_prices',
                    'clear_expired_product_discounts' => 'expired_discounts',
                    'review_below_cost_prices' => 'below_cost_prices',
                    'deactivate_expired_coupons' => 'expired_active_coupons',
                    'resolve_duplicate_coupon_codes' => 'duplicate_coupon_codes',
                    'fix_order_total_mismatch' => 'order_total_mismatches',
                    'complete_missing_order_info' => 'orders_missing_info',
                    'review_possible_duplicate_orders' => 'possible_duplicate_orders',
                    'review_stale_pending_payments' => 'stale_pending_payments',
                    'review_declined_payments' => 'declined_payments',
                    'fix_payment_amount_mismatch' => 'payment_amount_mismatches',
                    'process_preparing_overdue' => 'preparing_overdue',
                    'add_missing_shipment_tracking' => 'shipped_missing_tracking',
                    'follow_overdue_deliveries' => 'shipped_undelivered_overdue',
                    'fix_status_shipping_mismatch' => 'status_shipping_mismatches',
                    'process_pending_returns' => 'pending_returns',
                    'process_pending_refunds' => 'pending_refunds',
                    'complete_missing_product_names' => 'missing_product_names',
                    'fix_negative_stock' => 'negative_stock',
                    'review_abandoned_carts' => 'abandoned_carts',
                    'review_failed_deliveries' => 'failed_deliveries',
                    'review_high_return_products' => 'high_return_products',
                    'review_open_support_tickets' => 'open_support_tickets',
                ];
                $field = $fieldMap[$key] ?? '';
                $cleared = $field !== '' && ((int) ($life[$field] ?? 0) === 0);
                $evidence = [$field => $life[$field] ?? 0];
                break;
            default:
                // monitoring opportunities: accept moves to monitoring, verify keeps monitoring unless skipped
                if ($vType === 'monitoring') {
                    $rec->update(['status' => 'approved']);

                    return [
                        'ok' => true,
                        'status' => 'monitoring',
                        'message' => 'Plan saved. We will keep watching this store data.',
                        'evidence' => ['verification_type' => 'monitoring'],
                    ];
                }
                break;
        }

        if ($cleared) {
            $rec->update(['status' => 'completed']);

            return [
                'ok' => true,
                'status' => 'completed',
                'message' => 'Setup looks complete for this store.',
                'evidence' => $evidence,
            ];
        }

        return [
            'ok' => true,
            'status' => 'failed',
            'message' => 'This setting is still missing. Not marked complete yet.',
            'evidence' => $evidence,
        ];
    }

    /**
     * Lightweight off-topic heuristic before calling the LLM.
     */
    private function looksOffTopic(string $message, StoreGrowthRecommendation $rec): bool
    {
        $msg = mb_strtolower($message);
        $key = mb_strtolower((string) $rec->action_key . ' ' . (string) $rec->category);

        $topics = [
            'payment' => ['payment', 'gateway', 'moyasar', 'tabby', 'تمارا', 'دفع', 'بوابة', 'فيزا', 'مدى'],
            'shipping' => ['shipping', 'zone', 'courier', 'شحن', 'توصيل', 'منطقة'],
            'order' => ['order', 'طلبات', 'طلب', 'pending'],
            'seo' => ['seo', 'google', 'meta', 'سيو', 'محركات'],
            'whatsapp' => ['whatsapp', 'واتساب', 'واتس'],
            'product' => ['product', 'image', 'catalog', 'منتج', 'صورة', 'كتالوج'],
            'marketing' => ['coupon', 'campaign', 'كوبون', 'حملة', 'عرض'],
            'retention' => ['retention', 'loyalty', 'ولاء', 'تكرار'],
        ];

        $signalBucket = 'product';
        if (str_contains($key, 'payment') || str_contains($key, 'checkout')) {
            $signalBucket = 'payment';
        } elseif (str_contains($key, 'shipping')) {
            $signalBucket = 'shipping';
        } elseif (str_contains($key, 'order') || str_contains($key, 'stale')) {
            $signalBucket = 'order';
        } elseif (str_contains($key, 'seo')) {
            $signalBucket = 'seo';
        } elseif (str_contains($key, 'whatsapp')) {
            $signalBucket = 'whatsapp';
        } elseif (str_contains($key, 'coupon') || str_contains($key, 'campaign') || str_contains($key, 'marketing')) {
            $signalBucket = 'marketing';
        } elseif (str_contains($key, 'retention') || str_contains($key, 'repeat')) {
            $signalBucket = 'retention';
        }

        $foreignHits = 0;
        foreach ($topics as $bucket => $words) {
            if ($bucket === $signalBucket) {
                continue;
            }
            foreach ($words as $w) {
                if (str_contains($msg, $w)) {
                    $foreignHits++;
                    break;
                }
            }
        }

        $ownHits = 0;
        foreach ($topics[$signalBucket] as $w) {
            if (str_contains($msg, $w)) {
                $ownHits++;
            }
        }

        // Off-topic if clearly talking another domain and not the signal domain
        return $foreignHits >= 1 && $ownHits === 0 && mb_strlen($msg) > 12;
    }
}
