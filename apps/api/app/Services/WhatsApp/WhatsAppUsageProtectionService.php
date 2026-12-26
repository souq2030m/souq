<?php

namespace App\Services\WhatsApp;

use App\Models\Store;
use App\Services\MasterAuditService;
use App\Services\Notification\NotificationService;
use Carbon\Carbon;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

/**
 * Souq Point — WhatsApp Usage Protection & Service Control Engine.
 *
 * Enforces store-isolated usage monitoring, configurable admin thresholds,
 * automatic per-store suspension on excessive/suspicious usage, merchant
 * support requests with admin notification, and immutable audit logging.
 *
 * Strictly complies with SOUQ_POINT_WHATSAPP_SERVICE_RULES.md:
 * - Official https://wa.me/ links only (manual merchant send).
 * - Never claims a message was sent or read just because a link was opened.
 * - Strict store_id isolation — never suspends the whole platform.
 * - Never auto-reactivates a suspended store without authorized admin action.
 */
class WhatsAppUsageProtectionService
{
    public const GLOBAL_POLICY_STORE_ID = '*';

    public const NOTICE_TITLE_EN = 'WhatsApp Service Temporarily Suspended';
    public const NOTICE_BODY_EN = 'Your WhatsApp service has been temporarily suspended due to exceeding the permitted usage limits. Please contact Souq Point Support to review your usage and request service reactivation.';

    public const NOTICE_TITLE_AR = 'تم تعليق خدمة واتساب مؤقتاً';
    public const NOTICE_BODY_AR = 'تم تعليق خدمة واتساب لمتجرك مؤقتاً بسبب تجاوز حدود الاستخدام المسموح بها. يرجى التواصل مع دعم سوق بوينت لمراجعة الاستخدام وطلب إعادة تفعيل الخدمة.';

    private static bool $schemaChecked = false;

    /**
     * Ensure required tables exist safely (protects Hostinger MariaDB deployments).
     */
    public function ensureSchema(): void
    {
        if (self::$schemaChecked && Schema::hasTable('whatsapp_protection_policies')) {
            return;
        }

        if (! Schema::hasTable('whatsapp_protection_policies')) {
            Schema::create('whatsapp_protection_policies', function (Blueprint $table) {
                $table->string('store_id', 64)->primary();
                $table->unsignedInteger('hourly_link_limit')->default(30);
                $table->unsignedInteger('daily_link_limit')->default(100);
                $table->unsignedInteger('daily_prep_limit')->default(150);
                $table->unsignedInteger('burst_window_minutes')->default(5);
                $table->unsignedInteger('burst_threshold')->default(15);
                $table->unsignedInteger('duplicate_recipient_window_minutes')->default(30);
                $table->unsignedInteger('duplicate_recipient_threshold')->default(5);
                $table->boolean('auto_suspend_enabled')->default(true);
                $table->string('updated_by_user_id', 64)->nullable();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('whatsapp_store_service_states')) {
            Schema::create('whatsapp_store_service_states', function (Blueprint $table) {
                $table->string('store_id', 64)->primary();
                $table->string('status', 24)->default('active')->index();
                $table->timestamp('suspended_at')->nullable();
                $table->string('suspension_code', 64)->nullable()->index();
                $table->text('suspension_reason')->nullable();
                $table->string('suspended_by', 64)->nullable();
                $table->json('usage_snapshot')->nullable();
                $table->timestamp('reactivated_at')->nullable();
                $table->string('reactivated_by', 64)->nullable();
                $table->text('reactivation_note')->nullable();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('whatsapp_usage_events')) {
            Schema::create('whatsapp_usage_events', function (Blueprint $table) {
                $table->string('id', 64)->primary();
                $table->string('store_id', 64)->index();
                $table->string('event_type', 32)->index();
                $table->string('channel_mode', 32)->default('wa_me_direct');
                $table->string('recipient_phone', 64)->nullable()->index();
                $table->string('source_screen', 64)->nullable();
                $table->boolean('triggered_warning')->default(false);
                $table->string('warning_reason', 191)->nullable();
                $table->string('actor_user_id', 64)->nullable();
                $table->json('metadata')->nullable();
                $table->timestamp('created_at')->useCurrent()->index();
            });
        }

        if (! Schema::hasTable('whatsapp_support_requests')) {
            Schema::create('whatsapp_support_requests', function (Blueprint $table) {
                $table->string('id', 64)->primary();
                $table->string('store_id', 64)->index();
                $table->string('store_name', 191)->default('');
                $table->string('merchant_user_id', 64)->nullable();
                $table->string('merchant_email', 191)->nullable();
                $table->text('merchant_note')->nullable();
                $table->string('suspension_code', 64)->nullable();
                $table->text('suspension_reason')->nullable();
                $table->timestamp('suspended_at')->nullable();
                $table->json('usage_stats')->nullable();
                $table->string('status', 32)->default('open')->index();
                $table->timestamp('admin_notified_at')->nullable();
                $table->string('resolved_by_admin_id', 64)->nullable();
                $table->timestamp('resolved_at')->nullable();
                $table->text('admin_resolution_note')->nullable();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('whatsapp_protection_audit_logs')) {
            Schema::create('whatsapp_protection_audit_logs', function (Blueprint $table) {
                $table->string('id', 64)->primary();
                $table->string('store_id', 64)->nullable()->index();
                $table->string('action', 64)->index();
                $table->string('actor_type', 24)->default('system');
                $table->string('actor_id', 64)->nullable();
                $table->string('actor_email', 191)->nullable();
                $table->text('reason')->nullable();
                $table->json('before_state')->nullable();
                $table->json('after_state')->nullable();
                $table->string('ip_address', 64)->nullable();
                $table->timestamp('created_at')->useCurrent()->index();
            });
        }

        // Seed configurable platform default row if missing
        $hasGlobal = DB::table('whatsapp_protection_policies')
            ->where('store_id', self::GLOBAL_POLICY_STORE_ID)
            ->exists();
        if (! $hasGlobal) {
            DB::table('whatsapp_protection_policies')->insert([
                'store_id' => self::GLOBAL_POLICY_STORE_ID,
                'hourly_link_limit' => 30,
                'daily_link_limit' => 100,
                'daily_prep_limit' => 150,
                'burst_window_minutes' => 5,
                'burst_threshold' => 15,
                'duplicate_recipient_window_minutes' => 30,
                'duplicate_recipient_threshold' => 5,
                'auto_suspend_enabled' => true,
                'updated_by_user_id' => null,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }

        self::$schemaChecked = true;
    }

    /**
     * Get platform-wide admin-configurable default thresholds.
     */
    public function getGlobalPolicy(): array
    {
        $this->ensureSchema();
        $row = DB::table('whatsapp_protection_policies')
            ->where('store_id', self::GLOBAL_POLICY_STORE_ID)
            ->first();

        return $this->formatPolicyRow($row, 'platform_default');
    }

    /**
     * Get effective configurable thresholds for a specific store
     * (per-store override if configured by Master Admin, otherwise platform default).
     */
    public function getEffectiveThresholds(string $storeId): array
    {
        $this->ensureSchema();

        $override = DB::table('whatsapp_protection_policies')
            ->where('store_id', $storeId)
            ->first();

        if ($override) {
            return $this->formatPolicyRow($override, 'store_override');
        }

        return $this->getGlobalPolicy();
    }

    /**
     * Get store-isolated real-time usage statistics.
     */
    public function getStoreUsageStats(string $storeId, ?array $thresholds = null): array
    {
        $this->ensureSchema();
        $limits = $thresholds ?? $this->getEffectiveThresholds($storeId);
        $now = Carbon::now();
        $todayStart = $now->copy()->startOfDay();
        $hourAgo = $now->copy()->subHour();
        $burstStart = $now->copy()->subMinutes(max(1, (int) $limits['burst_window_minutes']));

        $hourlyLinkOpens = DB::table('whatsapp_usage_events')
            ->where('store_id', $storeId)
            ->where('event_type', 'link_open')
            ->where('created_at', '>=', $hourAgo)
            ->count();

        $dailyLinkOpens = DB::table('whatsapp_usage_events')
            ->where('store_id', $storeId)
            ->where('event_type', 'link_open')
            ->where('created_at', '>=', $todayStart)
            ->count();

        $dailyMessagePreps = DB::table('whatsapp_usage_events')
            ->where('store_id', $storeId)
            ->where('event_type', 'message_prepare')
            ->where('created_at', '>=', $todayStart)
            ->count();

        $burstCount = DB::table('whatsapp_usage_events')
            ->where('store_id', $storeId)
            ->whereIn('event_type', ['link_open', 'message_prepare'])
            ->where('created_at', '>=', $burstStart)
            ->count();

        $blockedToday = DB::table('whatsapp_usage_events')
            ->where('store_id', $storeId)
            ->where('event_type', 'blocked_attempt')
            ->where('created_at', '>=', $todayStart)
            ->count();

        $warningsToday = DB::table('whatsapp_usage_events')
            ->where('store_id', $storeId)
            ->where('triggered_warning', true)
            ->where('created_at', '>=', $todayStart)
            ->count();

        $totalEvents = DB::table('whatsapp_usage_events')
            ->where('store_id', $storeId)
            ->whereIn('event_type', ['link_open', 'message_prepare'])
            ->count();

        $lastEventAt = DB::table('whatsapp_usage_events')
            ->where('store_id', $storeId)
            ->max('created_at');

        $dailyLinkLimit = max(1, (int) $limits['daily_link_limit']);
        $hourlyLinkLimit = max(1, (int) $limits['hourly_link_limit']);
        $dailyPrepLimit = max(1, (int) $limits['daily_prep_limit']);

        return [
            'hourly_link_opens' => $hourlyLinkOpens,
            'daily_link_opens' => $dailyLinkOpens,
            'daily_message_preps' => $dailyMessagePreps,
            'burst_window_events' => $burstCount,
            'blocked_attempts_today' => $blockedToday,
            'warnings_today' => $warningsToday,
            'total_monitored_events' => $totalEvents,
            'hourly_link_remaining' => max(0, (int) $limits['hourly_link_limit'] - $hourlyLinkOpens),
            'daily_link_remaining' => max(0, (int) $limits['daily_link_limit'] - $dailyLinkOpens),
            'daily_prep_remaining' => max(0, (int) $limits['daily_prep_limit'] - $dailyMessagePreps),
            'daily_link_utilization_pct' => min(100, (int) round(($dailyLinkOpens / $dailyLinkLimit) * 100)),
            'hourly_link_utilization_pct' => min(100, (int) round(($hourlyLinkOpens / $hourlyLinkLimit) * 100)),
            'daily_prep_utilization_pct' => min(100, (int) round(($dailyMessagePreps / $dailyPrepLimit) * 100)),
            'last_event_at' => $lastEventAt ? Carbon::parse($lastEventAt)->toIso8601String() : null,
        ];
    }

    /**
     * Get complete WhatsApp service protection status for a store.
     */
    public function getStoreProtectionStatus(string $storeId): array
    {
        $this->ensureSchema();

        $stateRow = DB::table('whatsapp_store_service_states')
            ->where('store_id', $storeId)
            ->first();

        $thresholds = $this->getEffectiveThresholds($storeId);
        $usage = $this->getStoreUsageStats($storeId, $thresholds);
        $isSuspended = ($stateRow && $stateRow->status === 'suspended');

        $latestSupport = DB::table('whatsapp_support_requests')
            ->where('store_id', $storeId)
            ->orderByDesc('created_at')
            ->first();

        return [
            'store_id' => $storeId,
            'status' => $isSuspended ? 'suspended' : 'active',
            'is_suspended' => $isSuspended,
            'suspended_at' => $stateRow?->suspended_at ? Carbon::parse($stateRow->suspended_at)->toIso8601String() : null,
            'suspension_code' => $stateRow?->suspension_code,
            'suspension_reason' => $stateRow?->suspension_reason,
            'suspended_by' => $stateRow?->suspended_by,
            'reactivated_at' => $stateRow?->reactivated_at ? Carbon::parse($stateRow->reactivated_at)->toIso8601String() : null,
            'thresholds' => $thresholds,
            'usage' => $usage,
            'notice' => $isSuspended ? $this->buildSuspensionNotice() : null,
            'latest_support_request' => $latestSupport ? $this->formatSupportRequest($latestSupport) : null,
        ];
    }

    /**
     * Check store service state & configurable thresholds, and record usage event.
     *
     * Rules:
     * - If store is already suspended -> NEVER auto-reactivate; log blocked_attempt & deny.
     * - If configurable threshold or suspicious pattern is exceeded -> auto-suspend ONLY this store.
     * - Otherwise record usage event and return allowed=true with optional near-limit warning.
     */
    public function checkAndRecordUsage(string $storeId, string $eventType, array $context = []): array
    {
        $this->ensureSchema();

        if (! in_array($eventType, ['link_open', 'message_prepare'], true)) {
            $eventType = 'link_open';
        }

        $channelMode = (string) ($context['channel_mode'] ?? 'wa_me_direct');
        $sourceScreen = (string) ($context['source_screen'] ?? 'whatsapp_center');
        $actorUserId = isset($context['actor_user_id']) ? (string) $context['actor_user_id'] : null;
        $rawPhone = isset($context['recipient_phone']) ? (string) $context['recipient_phone'] : null;
        $normalizedPhone = $rawPhone ? $this->normalizePhoneDigits($rawPhone) : null;
        $metadata = is_array($context['metadata'] ?? null) ? $context['metadata'] : [];

        // 1. Check existing suspension state — NEVER auto-reactivate without authorization
        $stateRow = DB::table('whatsapp_store_service_states')
            ->where('store_id', $storeId)
            ->first();

        if ($stateRow && $stateRow->status === 'suspended') {
            $this->insertUsageEvent([
                'store_id' => $storeId,
                'event_type' => 'blocked_attempt',
                'channel_mode' => $channelMode,
                'recipient_phone' => $normalizedPhone,
                'source_screen' => $sourceScreen,
                'triggered_warning' => true,
                'warning_reason' => 'Blocked while store WhatsApp service is suspended',
                'actor_user_id' => $actorUserId,
                'metadata' => array_merge($metadata, ['attempted_event' => $eventType]),
            ]);

            $status = $this->getStoreProtectionStatus($storeId);

            return [
                'allowed' => false,
                'suspended' => true,
                'just_suspended' => false,
                'code' => 'WHATSAPP_SERVICE_SUSPENDED',
                'notice' => $this->buildSuspensionNotice(),
                'protection' => $status,
            ];
        }

        // 2. Load configurable thresholds & compute current store-isolated usage
        $thresholds = $this->getEffectiveThresholds($storeId);
        $usage = $this->getStoreUsageStats($storeId, $thresholds);

        // Compute duplicate recipient count in configured window
        $duplicateRecipientCount = 0;
        if ($normalizedPhone !== null && $normalizedPhone !== '') {
            $dupWindowStart = Carbon::now()->subMinutes(max(1, (int) $thresholds['duplicate_recipient_window_minutes']));
            $duplicateRecipientCount = DB::table('whatsapp_usage_events')
                ->where('store_id', $storeId)
                ->where('recipient_phone', $normalizedPhone)
                ->whereIn('event_type', ['link_open', 'message_prepare'])
                ->where('created_at', '>=', $dupWindowStart)
                ->count();
        }

        // Evaluate threshold breaches (next event would push count over limit)
        $breachCode = null;
        $breachReason = null;

        if ($eventType === 'link_open' && ($usage['hourly_link_opens'] + 1) > (int) $thresholds['hourly_link_limit']) {
            $breachCode = 'HOURLY_LINK_LIMIT_EXCEEDED';
            $breachReason = sprintf(
                'Exceeded configured hourly WhatsApp link opening limit (%d/%d in the last hour).',
                $usage['hourly_link_opens'] + 1,
                (int) $thresholds['hourly_link_limit']
            );
        } elseif ($eventType === 'link_open' && ($usage['daily_link_opens'] + 1) > (int) $thresholds['daily_link_limit']) {
            $breachCode = 'DAILY_LINK_LIMIT_EXCEEDED';
            $breachReason = sprintf(
                'Exceeded configured daily WhatsApp link opening limit (%d/%d today).',
                $usage['daily_link_opens'] + 1,
                (int) $thresholds['daily_link_limit']
            );
        } elseif ($eventType === 'message_prepare' && ($usage['daily_message_preps'] + 1) > (int) $thresholds['daily_prep_limit']) {
            $breachCode = 'DAILY_PREP_LIMIT_EXCEEDED';
            $breachReason = sprintf(
                'Exceeded configured daily message preparation limit (%d/%d today).',
                $usage['daily_message_preps'] + 1,
                (int) $thresholds['daily_prep_limit']
            );
        } elseif (($usage['burst_window_events'] + 1) > (int) $thresholds['burst_threshold']) {
            $breachCode = 'SUSPICIOUS_BURST_USAGE';
            $breachReason = sprintf(
                'Triggered suspicious burst usage threshold (%d actions within %d minutes; limit %d).',
                $usage['burst_window_events'] + 1,
                (int) $thresholds['burst_window_minutes'],
                (int) $thresholds['burst_threshold']
            );
        } elseif (
            $normalizedPhone !== null
            && $normalizedPhone !== ''
            && ($duplicateRecipientCount + 1) > (int) $thresholds['duplicate_recipient_threshold']
        ) {
            $breachCode = 'SUSPICIOUS_REPEATED_RECIPIENT';
            $breachReason = sprintf(
                'Triggered suspicious repeated messaging threshold (%d attempts to the same recipient within %d minutes; limit %d).',
                $duplicateRecipientCount + 1,
                (int) $thresholds['duplicate_recipient_window_minutes'],
                (int) $thresholds['duplicate_recipient_threshold']
            );
        }

        // 3. Auto-suspend ONLY this store if breach detected and auto-suspend is enabled
        if ($breachCode !== null && ! empty($thresholds['auto_suspend_enabled'])) {
            $snapshot = array_merge($usage, [
                'duplicate_recipient_count' => $duplicateRecipientCount + 1,
                'triggered_event_type' => $eventType,
                'thresholds_at_suspension' => $thresholds,
            ]);

            $this->insertUsageEvent([
                'store_id' => $storeId,
                'event_type' => 'blocked_attempt',
                'channel_mode' => $channelMode,
                'recipient_phone' => $normalizedPhone,
                'source_screen' => $sourceScreen,
                'triggered_warning' => true,
                'warning_reason' => $breachReason,
                'actor_user_id' => $actorUserId,
                'metadata' => array_merge($metadata, [
                    'breach_code' => $breachCode,
                    'attempted_event' => $eventType,
                ]),
            ]);

            $this->applySuspension(
                storeId: $storeId,
                code: $breachCode,
                reason: $breachReason,
                actorType: 'system',
                actorId: 'system_auto',
                actorEmail: null,
                usageSnapshot: $snapshot,
                ipAddress: request()?->ip()
            );

            $status = $this->getStoreProtectionStatus($storeId);

            return [
                'allowed' => false,
                'suspended' => true,
                'just_suspended' => true,
                'code' => 'WHATSAPP_SERVICE_SUSPENDED',
                'breach_code' => $breachCode,
                'notice' => $this->buildSuspensionNotice(),
                'protection' => $status,
            ];
        }

        // 4. Allowed — check if approaching threshold (>= 80%) or repeated recipient warning
        $warning = null;
        if ($breachCode !== null && empty($thresholds['auto_suspend_enabled'])) {
            $warning = $breachReason;
        } elseif ($normalizedPhone && ($duplicateRecipientCount + 1) >= max(2, (int) $thresholds['duplicate_recipient_threshold'])) {
            $warning = sprintf(
                'Repeated messaging alert: %d attempts to this recipient within %d minutes.',
                $duplicateRecipientCount + 1,
                (int) $thresholds['duplicate_recipient_window_minutes']
            );
        } elseif ($eventType === 'link_open' && ($usage['daily_link_opens'] + 1) >= (int) ceil(((int) $thresholds['daily_link_limit']) * 0.8)) {
            $warning = sprintf(
                'Approaching daily WhatsApp usage limit (%d/%d).',
                $usage['daily_link_opens'] + 1,
                (int) $thresholds['daily_link_limit']
            );
        } elseif ($eventType === 'link_open' && ($usage['hourly_link_opens'] + 1) >= (int) ceil(((int) $thresholds['hourly_link_limit']) * 0.8)) {
            $warning = sprintf(
                'Approaching hourly WhatsApp usage limit (%d/%d).',
                $usage['hourly_link_opens'] + 1,
                (int) $thresholds['hourly_link_limit']
            );
        }

        $eventId = $this->insertUsageEvent([
            'store_id' => $storeId,
            'event_type' => $eventType,
            'channel_mode' => $channelMode,
            'recipient_phone' => $normalizedPhone,
            'source_screen' => $sourceScreen,
            'triggered_warning' => $warning !== null,
            'warning_reason' => $warning,
            'actor_user_id' => $actorUserId,
            'metadata' => $metadata,
        ]);

        $status = $this->getStoreProtectionStatus($storeId);

        return [
            'allowed' => true,
            'suspended' => false,
            'just_suspended' => false,
            'event_id' => $eventId,
            'warning' => $warning,
            'protection' => $status,
        ];
    }

    /**
     * Validate phone number, enforce usage protection, and generate official https://wa.me/ link.
     * Prevents generating new WhatsApp links when store is suspended.
     */
    public function prepareProtectedWaMeLink(string $storeId, string $phone, string $message, array $context = []): array
    {
        $cleanPhone = $this->normalizePhoneDigits($phone);
        if (strlen($cleanPhone) < 8 || strlen($cleanPhone) > 15) {
            return [
                'allowed' => false,
                'suspended' => false,
                'code' => 'INVALID_PHONE_NUMBER',
                'message' => 'Please enter a valid international or Saudi phone number before opening WhatsApp.',
            ];
        }

        $check = $this->checkAndRecordUsage($storeId, 'link_open', array_merge($context, [
            'channel_mode' => 'wa_me_direct',
            'recipient_phone' => $cleanPhone,
        ]));

        if (! $check['allowed']) {
            return $check;
        }

        $trimmedMessage = trim($message);
        $directUrl = $trimmedMessage !== ''
            ? "https://wa.me/{$cleanPhone}?text=" . rawurlencode($trimmedMessage)
            : "https://wa.me/{$cleanPhone}";

        return array_merge($check, [
            'direct_url' => $directUrl,
            'phone_number' => '+' . $cleanPhone,
            'manual_send_required' => true,
        ]);
    }

    /**
     * Allow suspended merchant to submit a technical support reactivation request.
     * Automatically includes store ID, suspension reason, usage statistics, and suspension date,
     * and notifies Souq Point platform administration.
     */
    public function submitSupportRequest(string $storeId, ?string $merchantNote, $user = null, ?string $ipAddress = null): array
    {
        $this->ensureSchema();

        $store = Store::query()->where('id', $storeId)->first();
        $status = $this->getStoreProtectionStatus($storeId);
        $now = Carbon::now();

        $requestId = 'wasr_' . Str::lower(Str::random(14));
        $usageStats = $status['usage'];
        $suspensionReason = $status['suspension_reason']
            ?? 'WhatsApp service usage review / reactivation request';
        $suspensionCode = $status['suspension_code'] ?? 'USAGE_REVIEW';
        $suspendedAt = $status['suspended_at'] ? Carbon::parse($status['suspended_at']) : null;

        DB::table('whatsapp_support_requests')->insert([
            'id' => $requestId,
            'store_id' => $storeId,
            'store_name' => (string) ($store?->name ?? $storeId),
            'merchant_user_id' => $user?->id ? (string) $user->id : null,
            'merchant_email' => $user?->email ? (string) $user->email : null,
            'merchant_note' => $merchantNote ? trim($merchantNote) : null,
            'suspension_code' => $suspensionCode,
            'suspension_reason' => $suspensionReason,
            'suspended_at' => $suspendedAt,
            'usage_stats' => json_encode($usageStats),
            'status' => 'open',
            'admin_notified_at' => $now,
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        // Notify Souq Point Platform Administration via audit trail & system log
        $this->recordAudit(
            storeId: $storeId,
            action: 'support_request_submitted',
            actorType: 'merchant',
            actorId: $user?->id ? (string) $user->id : null,
            actorEmail: $user?->email ? (string) $user->email : null,
            reason: $merchantNote ?: 'Merchant requested WhatsApp service review and reactivation.',
            beforeState: ['service_status' => $status['status']],
            afterState: [
                'support_request_id' => $requestId,
                'store_id' => $storeId,
                'suspension_reason' => $suspensionReason,
                'suspended_at' => $status['suspended_at'],
                'usage_stats' => $usageStats,
                'admin_notified_at' => $now->toIso8601String(),
            ],
            ipAddress: $ipAddress
        );

        Log::info('[SouqPoint][WhatsAppProtection] Platform admin notified of reactivation support request', [
            'request_id' => $requestId,
            'store_id' => $storeId,
            'store_name' => $store?->name ?? $storeId,
            'suspension_reason' => $suspensionReason,
            'suspended_at' => $status['suspended_at'],
        ]);

        $created = DB::table('whatsapp_support_requests')->where('id', $requestId)->first();

        return $this->formatSupportRequest($created);
    }

    /**
     * Master Admin: Full overview of suspended stores, usage stats, configurable thresholds,
     * support requests, and audit history.
     */
    public function getMasterOverview(?string $statusFilter = null, ?string $search = null): array
    {
        $this->ensureSchema();

        $globalPolicy = $this->getGlobalPolicy();
        $storesQuery = Store::query()->orderBy('name');
        if ($search && trim($search) !== '') {
            $term = '%' . trim($search) . '%';
            $storesQuery->where(function ($q) use ($term) {
                $q->where('name', 'like', $term)
                    ->orWhere('id', 'like', $term)
                    ->orWhere('slug', 'like', $term);
            });
        }
        $stores = $storesQuery->get();

        $statesByStore = DB::table('whatsapp_store_service_states')
            ->get()
            ->keyBy('store_id');

        $overridesByStore = DB::table('whatsapp_protection_policies')
            ->where('store_id', '!=', self::GLOBAL_POLICY_STORE_ID)
            ->get()
            ->keyBy('store_id');

        $openSupportByStore = DB::table('whatsapp_support_requests')
            ->whereIn('status', ['open', 'in_review'])
            ->select('store_id', DB::raw('COUNT(*) as cnt'))
            ->groupBy('store_id')
            ->pluck('cnt', 'store_id');

        $rows = [];
        $suspendedCount = 0;
        $activeCount = 0;
        $todayMonitoredTotal = 0;

        foreach ($stores as $store) {
            $sid = (string) $store->id;
            $state = $statesByStore->get($sid);
            $isSuspended = $state && $state->status === 'suspended';

            if ($isSuspended) {
                $suspendedCount++;
            } else {
                $activeCount++;
            }

            $overrideRow = $overridesByStore->get($sid);
            $thresholds = $overrideRow
                ? $this->formatPolicyRow($overrideRow, 'store_override')
                : $globalPolicy;

            $usage = $this->getStoreUsageStats($sid, $thresholds);
            $todayMonitoredTotal += (int) $usage['daily_link_opens'] + (int) $usage['daily_message_preps'];

            if ($statusFilter === 'suspended' && ! $isSuspended) {
                continue;
            }
            if ($statusFilter === 'active' && $isSuspended) {
                continue;
            }

            $rows[] = [
                'store_id' => $sid,
                'store_name' => (string) ($store->name ?? $sid),
                'store_name_ar' => (string) ($store->name_ar ?? $store->name ?? $sid),
                'slug' => (string) ($store->slug ?? ''),
                'plan' => (string) ($store->plan ?? 'free'),
                'status' => $isSuspended ? 'suspended' : 'active',
                'is_suspended' => $isSuspended,
                'suspended_at' => $state?->suspended_at ? Carbon::parse($state->suspended_at)->toIso8601String() : null,
                'suspension_code' => $state?->suspension_code,
                'suspension_reason' => $state?->suspension_reason,
                'suspended_by' => $state?->suspended_by,
                'reactivated_at' => $state?->reactivated_at ? Carbon::parse($state->reactivated_at)->toIso8601String() : null,
                'reactivated_by' => $state?->reactivated_by,
                'has_custom_limits' => (bool) $overrideRow,
                'thresholds' => $thresholds,
                'usage' => $usage,
                'open_support_requests' => (int) ($openSupportByStore[$sid] ?? 0),
            ];
        }

        // Sort suspended stores first, then highest daily usage
        usort($rows, function ($a, $b) {
            if ($a['is_suspended'] !== $b['is_suspended']) {
                return $a['is_suspended'] ? -1 : 1;
            }
            return ($b['usage']['daily_link_opens'] + $b['usage']['daily_message_preps'])
                <=> ($a['usage']['daily_link_opens'] + $a['usage']['daily_message_preps']);
        });

        $supportRequests = DB::table('whatsapp_support_requests')
            ->orderByDesc('created_at')
            ->limit(100)
            ->get()
            ->map(fn ($r) => $this->formatSupportRequest($r))
            ->values()
            ->all();

        $openSupportCount = DB::table('whatsapp_support_requests')
            ->whereIn('status', ['open', 'in_review'])
            ->count();

        $auditLogs = $this->getAuditLogs(null, 80);

        return [
            'summary' => [
                'total_stores' => $stores->count(),
                'active_stores' => $activeCount,
                'suspended_stores' => $suspendedCount,
                'open_support_requests' => $openSupportCount,
                'today_monitored_events' => $todayMonitoredTotal,
            ],
            'global_policy' => $globalPolicy,
            'stores' => $rows,
            'support_requests' => $supportRequests,
            'audit_logs' => $auditLogs,
        ];
    }

    /**
     * Master Admin: Update platform-wide configurable usage thresholds.
     */
    public function updateGlobalPolicy(array $validated, $adminUser, ?string $ipAddress = null): array
    {
        $this->ensureSchema();
        $before = $this->getGlobalPolicy();
        $now = Carbon::now();

        $payload = [
            'hourly_link_limit' => (int) $validated['hourly_link_limit'],
            'daily_link_limit' => (int) $validated['daily_link_limit'],
            'daily_prep_limit' => (int) $validated['daily_prep_limit'],
            'burst_window_minutes' => (int) $validated['burst_window_minutes'],
            'burst_threshold' => (int) $validated['burst_threshold'],
            'duplicate_recipient_window_minutes' => (int) $validated['duplicate_recipient_window_minutes'],
            'duplicate_recipient_threshold' => (int) $validated['duplicate_recipient_threshold'],
            'auto_suspend_enabled' => (bool) ($validated['auto_suspend_enabled'] ?? true),
            'updated_by_user_id' => $adminUser?->id ? (string) $adminUser->id : null,
            'updated_at' => $now,
        ];

        DB::table('whatsapp_protection_policies')->updateOrInsert(
            ['store_id' => self::GLOBAL_POLICY_STORE_ID],
            array_merge($payload, ['created_at' => $now])
        );

        $after = $this->getGlobalPolicy();

        $this->recordAudit(
            storeId: null,
            action: 'global_policy_updated',
            actorType: 'master_admin',
            actorId: $adminUser?->id ? (string) $adminUser->id : null,
            actorEmail: $adminUser?->email ? (string) $adminUser->email : null,
            reason: $validated['reason'] ?? 'Updated platform-wide WhatsApp usage protection thresholds',
            beforeState: $before,
            afterState: $after,
            ipAddress: $ipAddress
        );

        return $after;
    }

    /**
     * Master Admin: Set or clear configurable per-store usage thresholds.
     */
    public function updateStoreLimits(string $storeId, array $validated, $adminUser, ?string $ipAddress = null): array
    {
        $this->ensureSchema();
        $before = $this->getEffectiveThresholds($storeId);
        $now = Carbon::now();

        if (! empty($validated['reset_to_default'])) {
            DB::table('whatsapp_protection_policies')
                ->where('store_id', $storeId)
                ->delete();

            $after = $this->getEffectiveThresholds($storeId);

            $this->recordAudit(
                storeId: $storeId,
                action: 'limits_updated',
                actorType: 'master_admin',
                actorId: $adminUser?->id ? (string) $adminUser->id : null,
                actorEmail: $adminUser?->email ? (string) $adminUser->email : null,
                reason: $validated['reason'] ?? 'Reset store WhatsApp thresholds to platform default',
                beforeState: $before,
                afterState: $after,
                ipAddress: $ipAddress
            );

            return $after;
        }

        $payload = [
            'hourly_link_limit' => (int) $validated['hourly_link_limit'],
            'daily_link_limit' => (int) $validated['daily_link_limit'],
            'daily_prep_limit' => (int) $validated['daily_prep_limit'],
            'burst_window_minutes' => (int) $validated['burst_window_minutes'],
            'burst_threshold' => (int) $validated['burst_threshold'],
            'duplicate_recipient_window_minutes' => (int) $validated['duplicate_recipient_window_minutes'],
            'duplicate_recipient_threshold' => (int) $validated['duplicate_recipient_threshold'],
            'auto_suspend_enabled' => (bool) ($validated['auto_suspend_enabled'] ?? true),
            'updated_by_user_id' => $adminUser?->id ? (string) $adminUser->id : null,
            'updated_at' => $now,
        ];

        DB::table('whatsapp_protection_policies')->updateOrInsert(
            ['store_id' => $storeId],
            array_merge($payload, ['created_at' => $now])
        );

        $after = $this->getEffectiveThresholds($storeId);

        $this->recordAudit(
            storeId: $storeId,
            action: 'limits_updated',
            actorType: 'master_admin',
            actorId: $adminUser?->id ? (string) $adminUser->id : null,
            actorEmail: $adminUser?->email ? (string) $adminUser->email : null,
            reason: $validated['reason'] ?? 'Updated per-store WhatsApp usage limits',
            beforeState: $before,
            afterState: $after,
            ipAddress: $ipAddress
        );

        return $after;
    }

    /**
     * Master Admin: Manually suspend WhatsApp service for a single store ONLY.
     */
    public function manualSuspendStore(string $storeId, string $reason, $adminUser, ?string $ipAddress = null): array
    {
        $this->ensureSchema();
        $usage = $this->getStoreUsageStats($storeId);

        $this->applySuspension(
            storeId: $storeId,
            code: 'MANUAL_ADMIN_SUSPENSION',
            reason: trim($reason) !== '' ? trim($reason) : 'Manually suspended by Souq Point administrator.',
            actorType: 'master_admin',
            actorId: $adminUser?->id ? (string) $adminUser->id : 'master_admin',
            actorEmail: $adminUser?->email ? (string) $adminUser->email : null,
            usageSnapshot: $usage,
            ipAddress: $ipAddress
        );

        return $this->getStoreProtectionStatus($storeId);
    }

    /**
     * Master Admin: Explicitly reactivate WhatsApp service for a single store.
     */
    public function reactivateStore(
        string $storeId,
        ?string $note,
        $adminUser,
        bool $resolveSupportRequests = true,
        ?string $ipAddress = null
    ): array {
        $this->ensureSchema();
        $before = $this->getStoreProtectionStatus($storeId);
        $now = Carbon::now();
        $adminId = $adminUser?->id ? (string) $adminUser->id : 'master_admin';
        $reasonNote = trim((string) ($note ?? '')) ?: 'Authorized reactivation by Souq Point administrator.';

        DB::table('whatsapp_store_service_states')->updateOrInsert(
            ['store_id' => $storeId],
            [
                'status' => 'active',
                'reactivated_at' => $now,
                'reactivated_by' => $adminId,
                'reactivation_note' => $reasonNote,
                'updated_at' => $now,
                'created_at' => $now,
            ]
        );

        if ($resolveSupportRequests) {
            DB::table('whatsapp_support_requests')
                ->where('store_id', $storeId)
                ->whereIn('status', ['open', 'in_review'])
                ->update([
                    'status' => 'resolved',
                    'resolved_by_admin_id' => $adminId,
                    'resolved_at' => $now,
                    'admin_resolution_note' => $reasonNote,
                    'updated_at' => $now,
                ]);
        }

        $after = $this->getStoreProtectionStatus($storeId);

        $this->recordAudit(
            storeId: $storeId,
            action: 'reactivated',
            actorType: 'master_admin',
            actorId: $adminId,
            actorEmail: $adminUser?->email ? (string) $adminUser->email : null,
            reason: $reasonNote,
            beforeState: [
                'status' => $before['status'],
                'suspension_reason' => $before['suspension_reason'],
                'suspended_at' => $before['suspended_at'],
            ],
            afterState: [
                'status' => $after['status'],
                'reactivated_at' => $after['reactivated_at'],
                'reactivated_by' => $adminId,
            ],
            ipAddress: $ipAddress
        );

        return $after;
    }

    /**
     * Master Admin: Update status/note on a merchant support request.
     */
    public function updateSupportRequest(
        string $requestId,
        string $status,
        ?string $resolutionNote,
        $adminUser,
        ?string $ipAddress = null
    ): ?array {
        $this->ensureSchema();

        $existing = DB::table('whatsapp_support_requests')->where('id', $requestId)->first();
        if (! $existing) {
            return null;
        }

        $now = Carbon::now();
        $adminId = $adminUser?->id ? (string) $adminUser->id : 'master_admin';

        DB::table('whatsapp_support_requests')
            ->where('id', $requestId)
            ->update([
                'status' => $status,
                'resolved_by_admin_id' => in_array($status, ['resolved', 'rejected'], true) ? $adminId : $existing->resolved_by_admin_id,
                'resolved_at' => in_array($status, ['resolved', 'rejected'], true) ? $now : $existing->resolved_at,
                'admin_resolution_note' => $resolutionNote !== null ? trim($resolutionNote) : $existing->admin_resolution_note,
                'updated_at' => $now,
            ]);

        $updated = DB::table('whatsapp_support_requests')->where('id', $requestId)->first();

        $this->recordAudit(
            storeId: (string) $existing->store_id,
            action: 'support_request_updated',
            actorType: 'master_admin',
            actorId: $adminId,
            actorEmail: $adminUser?->email ? (string) $adminUser->email : null,
            reason: $resolutionNote ?: "Support request status updated to {$status}",
            beforeState: ['request_id' => $requestId, 'status' => $existing->status],
            afterState: ['request_id' => $requestId, 'status' => $status],
            ipAddress: $ipAddress
        );

        return $this->formatSupportRequest($updated);
    }

    /**
     * Master Admin: List protection audit logs (optional filter by store_id).
     */
    public function getAuditLogs(?string $storeId = null, int $limit = 100): array
    {
        $this->ensureSchema();

        $q = DB::table('whatsapp_protection_audit_logs')->orderByDesc('created_at');
        if ($storeId !== null && trim($storeId) !== '') {
            $q->where('store_id', trim($storeId));
        }

        return $q->limit(max(1, min(500, $limit)))
            ->get()
            ->map(function ($row) {
                return [
                    'id' => (string) $row->id,
                    'store_id' => $row->store_id ? (string) $row->store_id : null,
                    'action' => (string) $row->action,
                    'actor_type' => (string) $row->actor_type,
                    'actor_id' => $row->actor_id ? (string) $row->actor_id : null,
                    'actor_email' => $row->actor_email ? (string) $row->actor_email : null,
                    'reason' => $row->reason ? (string) $row->reason : null,
                    'before_state' => $this->decodeJson($row->before_state),
                    'after_state' => $this->decodeJson($row->after_state),
                    'ip_address' => $row->ip_address ? (string) $row->ip_address : null,
                    'created_at' => $row->created_at ? Carbon::parse($row->created_at)->toIso8601String() : null,
                ];
            })
            ->values()
            ->all();
    }

    /**
     * Standard suspension notice payload (EN required verbatim + AR equivalent).
     */
    public function buildSuspensionNotice(): array
    {
        return [
            'title' => self::NOTICE_TITLE_EN,
            'message' => self::NOTICE_BODY_EN,
            'title_ar' => self::NOTICE_TITLE_AR,
            'message_ar' => self::NOTICE_BODY_AR,
        ];
    }

    /**
     * Normalize phone number to international digits (supports Saudi 05xxxxxxxx -> 9665xxxxxxxx).
     */
    public function normalizePhoneDigits(string $rawPhone): string
    {
        $normalized = NotificationService::normalizeSaudiPhoneNumber($rawPhone) ?? $rawPhone;
        $digits = preg_replace('/[^\d]/', '', $normalized) ?? '';
        if (str_starts_with($digits, '00')) {
            $digits = substr($digits, 2);
        }
        if (str_starts_with($digits, '05') && strlen($digits) === 10) {
            $digits = '966' . substr($digits, 1);
        } elseif (str_starts_with($digits, '5') && strlen($digits) === 9) {
            $digits = '966' . $digits;
        }

        return $digits;
    }

    private function applySuspension(
        string $storeId,
        string $code,
        string $reason,
        string $actorType,
        string $actorId,
        ?string $actorEmail,
        array $usageSnapshot,
        ?string $ipAddress
    ): void {
        $existing = DB::table('whatsapp_store_service_states')
            ->where('store_id', $storeId)
            ->first();

        $before = [
            'status' => $existing?->status ?? 'active',
            'suspension_code' => $existing?->suspension_code,
            'suspension_reason' => $existing?->suspension_reason,
        ];

        $now = Carbon::now();

        DB::table('whatsapp_store_service_states')->updateOrInsert(
            ['store_id' => $storeId],
            [
                'status' => 'suspended',
                'suspended_at' => $now,
                'suspension_code' => $code,
                'suspension_reason' => $reason,
                'suspended_by' => $actorId,
                'usage_snapshot' => json_encode($usageSnapshot),
                'updated_at' => $now,
                'created_at' => $existing?->created_at ?? $now,
            ]
        );

        $action = $actorType === 'system' ? 'auto_suspended' : 'manual_suspended';

        $this->recordAudit(
            storeId: $storeId,
            action: $action,
            actorType: $actorType,
            actorId: $actorId,
            actorEmail: $actorEmail,
            reason: $reason,
            beforeState: $before,
            afterState: [
                'status' => 'suspended',
                'suspension_code' => $code,
                'suspension_reason' => $reason,
                'suspended_at' => $now->toIso8601String(),
                'usage_snapshot' => $usageSnapshot,
            ],
            ipAddress: $ipAddress
        );
    }

    private function insertUsageEvent(array $data): string
    {
        $id = 'waue_' . Str::lower(Str::random(14));
        DB::table('whatsapp_usage_events')->insert([
            'id' => $id,
            'store_id' => $data['store_id'],
            'event_type' => $data['event_type'],
            'channel_mode' => $data['channel_mode'] ?? 'wa_me_direct',
            'recipient_phone' => $data['recipient_phone'] ?? null,
            'source_screen' => $data['source_screen'] ?? null,
            'triggered_warning' => ! empty($data['triggered_warning']),
            'warning_reason' => $data['warning_reason'] ?? null,
            'actor_user_id' => $data['actor_user_id'] ?? null,
            'metadata' => ! empty($data['metadata']) ? json_encode($data['metadata']) : null,
            'created_at' => Carbon::now(),
        ]);

        return $id;
    }

    private function recordAudit(
        ?string $storeId,
        string $action,
        string $actorType,
        ?string $actorId,
        ?string $actorEmail,
        ?string $reason,
        ?array $beforeState,
        ?array $afterState,
        ?string $ipAddress
    ): void {
        DB::table('whatsapp_protection_audit_logs')->insert([
            'id' => 'wapal_' . Str::lower(Str::random(14)),
            'store_id' => $storeId,
            'action' => $action,
            'actor_type' => $actorType,
            'actor_id' => $actorId,
            'actor_email' => $actorEmail,
            'reason' => $reason,
            'before_state' => $beforeState !== null ? json_encode($beforeState) : null,
            'after_state' => $afterState !== null ? json_encode($afterState) : null,
            'ip_address' => $ipAddress,
            'created_at' => Carbon::now(),
        ]);

        // Mirror to MasterCentralAuditLog if available (never fail request if table absent)
        try {
            if (Schema::hasTable('master_central_audit_logs')) {
                MasterAuditService::record(
                    action: 'whatsapp_protection.' . $action,
                    domain: 'whatsapp_usage_protection',
                    storeId: $storeId,
                    merchantId: null,
                    beforeState: $beforeState,
                    afterState: $afterState,
                    reason: $reason
                );
            }
        } catch (\Throwable $e) {
            Log::debug('MasterAuditService mirror skipped: ' . $e->getMessage());
        }
    }

    private function formatPolicyRow(?object $row, string $source): array
    {
        return [
            'source' => $source,
            'hourly_link_limit' => (int) ($row->hourly_link_limit ?? 30),
            'daily_link_limit' => (int) ($row->daily_link_limit ?? 100),
            'daily_prep_limit' => (int) ($row->daily_prep_limit ?? 150),
            'burst_window_minutes' => (int) ($row->burst_window_minutes ?? 5),
            'burst_threshold' => (int) ($row->burst_threshold ?? 15),
            'duplicate_recipient_window_minutes' => (int) ($row->duplicate_recipient_window_minutes ?? 30),
            'duplicate_recipient_threshold' => (int) ($row->duplicate_recipient_threshold ?? 5),
            'auto_suspend_enabled' => $row ? (bool) $row->auto_suspend_enabled : true,
            'updated_at' => ($row && $row->updated_at) ? Carbon::parse($row->updated_at)->toIso8601String() : null,
        ];
    }

    private function formatSupportRequest(?object $row): array
    {
        if (! $row) {
            return [];
        }

        return [
            'id' => (string) $row->id,
            'store_id' => (string) $row->store_id,
            'store_name' => (string) ($row->store_name ?? $row->store_id),
            'merchant_user_id' => $row->merchant_user_id ? (string) $row->merchant_user_id : null,
            'merchant_email' => $row->merchant_email ? (string) $row->merchant_email : null,
            'merchant_note' => $row->merchant_note ? (string) $row->merchant_note : null,
            'suspension_code' => $row->suspension_code ? (string) $row->suspension_code : null,
            'suspension_reason' => $row->suspension_reason ? (string) $row->suspension_reason : null,
            'suspended_at' => $row->suspended_at ? Carbon::parse($row->suspended_at)->toIso8601String() : null,
            'usage_stats' => $this->decodeJson($row->usage_stats) ?? [],
            'status' => (string) ($row->status ?? 'open'),
            'admin_notified_at' => $row->admin_notified_at ? Carbon::parse($row->admin_notified_at)->toIso8601String() : null,
            'resolved_by_admin_id' => $row->resolved_by_admin_id ? (string) $row->resolved_by_admin_id : null,
            'resolved_at' => $row->resolved_at ? Carbon::parse($row->resolved_at)->toIso8601String() : null,
            'admin_resolution_note' => $row->admin_resolution_note ? (string) $row->admin_resolution_note : null,
            'created_at' => $row->created_at ? Carbon::parse($row->created_at)->toIso8601String() : null,
        ];
    }

    private function decodeJson(mixed $value): ?array
    {
        if (is_array($value)) {
            return $value;
        }
        if (is_string($value) && $value !== '') {
            $decoded = json_decode($value, true);
            return is_array($decoded) ? $decoded : null;
        }
        return null;
    }
}
