<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Store;
use App\Services\WhatsApp\WhatsAppUsageProtectionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * WhatsApp Usage Protection & Service Control Controller.
 *
 * Store endpoints: strictly scoped by store_id (ResolvesStoreId).
 * Master Admin endpoints: strictly gated to authorized platform administrators.
 */
class WhatsAppProtectionController extends Controller
{
    use ResolvesStoreId;

    public function __construct(private readonly WhatsAppUsageProtectionService $protection) {}

    // =========================================================================
    // STORE / MERCHANT ENDPOINTS (Store-Isolated)
    // =========================================================================

    /**
     * GET /api/whatsapp/protection/status
     * Returns service status (active/suspended), suspension notice, usage stats, and thresholds.
     */
    public function storeStatus(Request $request): JsonResponse
    {
        $storeId = $this->requireStoreId($request);
        if ($storeId instanceof JsonResponse) {
            return $storeId;
        }

        return response()->json([
            'success' => true,
            'data' => $this->protection->getStoreProtectionStatus($storeId),
        ]);
    }

    /**
     * POST /api/whatsapp/protection/track
     * Monitor message preparation or link opening activity for the active store.
     */
    public function trackUsage(Request $request): JsonResponse
    {
        $storeId = $this->requireStoreId($request);
        if ($storeId instanceof JsonResponse) {
            return $storeId;
        }

        $validated = $request->validate([
            'event_type' => ['required', 'string', 'in:link_open,message_prepare'],
            'recipient_phone' => ['nullable', 'string', 'max:64'],
            'source_screen' => ['nullable', 'string', 'max:64'],
            'channel_mode' => ['nullable', 'string', 'max:32'],
            'metadata' => ['nullable', 'array'],
        ]);

        $result = $this->protection->checkAndRecordUsage($storeId, $validated['event_type'], [
            'recipient_phone' => $validated['recipient_phone'] ?? null,
            'source_screen' => $validated['source_screen'] ?? 'whatsapp_center',
            'channel_mode' => $validated['channel_mode'] ?? 'wa_me_direct',
            'actor_user_id' => $request->user()?->id,
            'metadata' => $validated['metadata'] ?? [],
        ]);

        if (! $result['allowed']) {
            return response()->json([
                'success' => false,
                'code' => $result['code'] ?? 'WHATSAPP_SERVICE_SUSPENDED',
                'message' => $result['notice']['message'] ?? WhatsAppUsageProtectionService::NOTICE_BODY_EN,
                'notice' => $result['notice'] ?? $this->protection->buildSuspensionNotice(),
                'just_suspended' => (bool) ($result['just_suspended'] ?? false),
                'data' => $result['protection'] ?? $this->protection->getStoreProtectionStatus($storeId),
            ], 403);
        }

        return response()->json([
            'success' => true,
            'warning' => $result['warning'] ?? null,
            'event_id' => $result['event_id'] ?? null,
            'data' => $result['protection'],
        ]);
    }

    /**
     * POST /api/whatsapp/protection/prepare-link
     * Validates phone number, checks usage protection thresholds, and returns an official
     * https://wa.me/ link ONLY if the store's WhatsApp service is active.
     */
    public function prepareLink(Request $request): JsonResponse
    {
        $storeId = $this->requireStoreId($request);
        if ($storeId instanceof JsonResponse) {
            return $storeId;
        }

        $validated = $request->validate([
            'phone_number' => ['required', 'string', 'max:64'],
            'message_content' => ['nullable', 'string', 'max:4096'],
            'source_screen' => ['nullable', 'string', 'max:64'],
            'metadata' => ['nullable', 'array'],
        ]);

        $result = $this->protection->prepareProtectedWaMeLink(
            storeId: $storeId,
            phone: $validated['phone_number'],
            message: (string) ($validated['message_content'] ?? ''),
            context: [
                'source_screen' => $validated['source_screen'] ?? 'whatsapp_center',
                'actor_user_id' => $request->user()?->id,
                'metadata' => $validated['metadata'] ?? [],
            ]
        );

        if (! $result['allowed']) {
            $statusCode = ($result['code'] ?? '') === 'INVALID_PHONE_NUMBER' ? 422 : 403;

            return response()->json([
                'success' => false,
                'code' => $result['code'] ?? 'WHATSAPP_SERVICE_SUSPENDED',
                'message' => $result['message']
                    ?? ($result['notice']['message'] ?? WhatsAppUsageProtectionService::NOTICE_BODY_EN),
                'notice' => $result['notice'] ?? null,
                'just_suspended' => (bool) ($result['just_suspended'] ?? false),
                'data' => $result['protection'] ?? null,
            ], $statusCode);
        }

        return response()->json([
            'success' => true,
            'direct_url' => $result['direct_url'],
            'phone_number' => $result['phone_number'],
            'manual_send_required' => true,
            'warning' => $result['warning'] ?? null,
            'event_id' => $result['event_id'] ?? null,
            'data' => $result['protection'],
        ]);
    }

    /**
     * POST /api/whatsapp/protection/support-request
     * Submit merchant reactivation/review support request to Souq Point administration.
     */
    public function submitSupportRequest(Request $request): JsonResponse
    {
        $storeId = $this->requireStoreId($request);
        if ($storeId instanceof JsonResponse) {
            return $storeId;
        }

        $validated = $request->validate([
            'merchant_note' => ['nullable', 'string', 'max:2000'],
        ]);

        $ticket = $this->protection->submitSupportRequest(
            storeId: $storeId,
            merchantNote: $validated['merchant_note'] ?? null,
            user: $request->user(),
            ipAddress: $request->ip()
        );

        return response()->json([
            'success' => true,
            'message' => 'Your support request has been submitted and Souq Point administration has been notified.',
            'data' => $ticket,
        ], 201);
    }

    // =========================================================================
    // MASTER ADMIN ENDPOINTS (Platform Administration Only)
    // =========================================================================

    /**
     * GET /api/master/whatsapp/protection/overview
     */
    public function masterOverview(Request $request): JsonResponse
    {
        if ($deny = $this->denyUnlessMasterAdmin($request)) {
            return $deny;
        }

        $status = $request->query('status');
        $search = $request->query('search');

        return response()->json([
            'success' => true,
            'data' => $this->protection->getMasterOverview(
                is_string($status) ? $status : null,
                is_string($search) ? $search : null
            ),
        ]);
    }

    /**
     * PUT /api/master/whatsapp/protection/global-policy
     */
    public function updateGlobalPolicy(Request $request): JsonResponse
    {
        if ($deny = $this->denyUnlessMasterAdmin($request)) {
            return $deny;
        }

        $validated = $request->validate($this->policyValidationRules());

        $updated = $this->protection->updateGlobalPolicy($validated, $request->user(), $request->ip());

        return response()->json([
            'success' => true,
            'message' => 'Global WhatsApp usage protection thresholds updated successfully.',
            'data' => $updated,
        ]);
    }

    /**
     * PUT /api/master/whatsapp/protection/stores/{storeId}/limits
     */
    public function updateStoreLimits(Request $request, string $storeId): JsonResponse
    {
        if ($deny = $this->denyUnlessMasterAdmin($request)) {
            return $deny;
        }

        if (! Store::query()->where('id', $storeId)->exists()) {
            return response()->json(['success' => false, 'message' => 'Store not found.'], 404);
        }

        if ($request->boolean('reset_to_default')) {
            $validated = $request->validate([
                'reset_to_default' => ['required', 'boolean'],
                'reason' => ['nullable', 'string', 'max:500'],
            ]);
        } else {
            $validated = $request->validate($this->policyValidationRules());
        }

        $updated = $this->protection->updateStoreLimits($storeId, $validated, $request->user(), $request->ip());

        return response()->json([
            'success' => true,
            'message' => 'Store WhatsApp usage thresholds updated successfully.',
            'data' => $updated,
        ]);
    }

    /**
     * POST /api/master/whatsapp/protection/stores/{storeId}/suspend
     */
    public function manualSuspend(Request $request, string $storeId): JsonResponse
    {
        if ($deny = $this->denyUnlessMasterAdmin($request)) {
            return $deny;
        }

        if (! Store::query()->where('id', $storeId)->exists()) {
            return response()->json(['success' => false, 'message' => 'Store not found.'], 404);
        }

        $validated = $request->validate([
            'reason' => ['required', 'string', 'min:3', 'max:1000'],
        ]);

        $status = $this->protection->manualSuspendStore(
            storeId: $storeId,
            reason: $validated['reason'],
            adminUser: $request->user(),
            ipAddress: $request->ip()
        );

        return response()->json([
            'success' => true,
            'message' => 'WhatsApp service has been suspended for the selected store only.',
            'data' => $status,
        ]);
    }

    /**
     * POST /api/master/whatsapp/protection/stores/{storeId}/reactivate
     */
    public function reactivate(Request $request, string $storeId): JsonResponse
    {
        if ($deny = $this->denyUnlessMasterAdmin($request)) {
            return $deny;
        }

        if (! Store::query()->where('id', $storeId)->exists()) {
            return response()->json(['success' => false, 'message' => 'Store not found.'], 404);
        }

        $validated = $request->validate([
            'note' => ['nullable', 'string', 'max:1000'],
            'resolve_support_requests' => ['nullable', 'boolean'],
        ]);

        $status = $this->protection->reactivateStore(
            storeId: $storeId,
            note: $validated['note'] ?? null,
            adminUser: $request->user(),
            resolveSupportRequests: (bool) ($validated['resolve_support_requests'] ?? true),
            ipAddress: $request->ip()
        );

        return response()->json([
            'success' => true,
            'message' => 'WhatsApp service has been reactivated for this store.',
            'data' => $status,
        ]);
    }

    /**
     * PATCH /api/master/whatsapp/protection/support-requests/{id}
     */
    public function updateSupportRequest(Request $request, string $id): JsonResponse
    {
        if ($deny = $this->denyUnlessMasterAdmin($request)) {
            return $deny;
        }

        $validated = $request->validate([
            'status' => ['required', 'string', 'in:open,in_review,resolved,rejected'],
            'admin_resolution_note' => ['nullable', 'string', 'max:1000'],
        ]);

        $updated = $this->protection->updateSupportRequest(
            requestId: $id,
            status: $validated['status'],
            resolutionNote: $validated['admin_resolution_note'] ?? null,
            adminUser: $request->user(),
            ipAddress: $request->ip()
        );

        if (! $updated) {
            return response()->json(['success' => false, 'message' => 'Support request not found.'], 404);
        }

        return response()->json([
            'success' => true,
            'message' => 'Support request updated.',
            'data' => $updated,
        ]);
    }

    /**
     * GET /api/master/whatsapp/protection/audit-logs
     */
    public function auditLogs(Request $request): JsonResponse
    {
        if ($deny = $this->denyUnlessMasterAdmin($request)) {
            return $deny;
        }

        $storeId = $request->query('store_id');
        $limit = (int) $request->query('limit', 100);

        return response()->json([
            'success' => true,
            'data' => $this->protection->getAuditLogs(
                is_string($storeId) ? $storeId : null,
                $limit
            ),
        ]);
    }

    private function policyValidationRules(): array
    {
        return [
            'hourly_link_limit' => ['required', 'integer', 'min:1', 'max:100000'],
            'daily_link_limit' => ['required', 'integer', 'min:1', 'max:500000'],
            'daily_prep_limit' => ['required', 'integer', 'min:1', 'max:500000'],
            'burst_window_minutes' => ['required', 'integer', 'min:1', 'max:1440'],
            'burst_threshold' => ['required', 'integer', 'min:1', 'max:10000'],
            'duplicate_recipient_window_minutes' => ['required', 'integer', 'min:1', 'max:1440'],
            'duplicate_recipient_threshold' => ['required', 'integer', 'min:1', 'max:1000'],
            'auto_suspend_enabled' => ['nullable', 'boolean'],
            'reason' => ['nullable', 'string', 'max:500'],
        ];
    }

    private function denyUnlessMasterAdmin(Request $request): ?JsonResponse
    {
        $user = $request->user();
        if (! $user || $user->role !== 'super_admin') {
            return response()->json([
                'success' => false,
                'message' => 'Authorized Souq Point platform administrator access required.',
            ], 403);
        }

        return null;
    }
}
