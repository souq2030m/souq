<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\NotificationDelivery;
use App\Models\Store;
use App\Services\Notification\Channels\EmailChannel;
use App\Services\Notification\NotificationService;
use App\Support\OtpBrandMail;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;

/**
 * Merchant Email Agent — OTP-connect from-address + AI-drafted compose send.
 * Strict store_id isolation; never borrow another store's SMTP.
 */
class StoreEmailAgentController extends Controller
{
    use ResolvesStoreId;

    private const OTP_TTL_MINUTES = 10;

    public function __construct(
        protected NotificationService $notificationService,
        protected EmailChannel $emailChannel,
    ) {
    }

    /**
     * Send a 6-digit OTP to the merchant From email to prove ownership for THIS store.
     */
    public function requestConnectOtp(Request $request): JsonResponse
    {
        $storeId = $this->requireStoreId($request);
        if ($storeId instanceof JsonResponse) {
            return $storeId;
        }

        $validated = $request->validate([
            'email' => ['required', 'email', 'max:191'],
        ]);

        $email = Str::lower(trim($validated['email']));
        $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        $cacheKey = $this->otpCacheKey($storeId, $email);

        Cache::put($cacheKey, [
            'hash' => Hash::make($code),
            'email' => $email,
            'store_id' => $storeId,
        ], now()->addMinutes(self::OTP_TTL_MINUTES));

        $store = Store::query()->find($storeId);
        $parts = OtpBrandMail::parts($code, 'store', 'email_agent', $store, self::OTP_TTL_MINUTES);

        $delivery = 'failed';
        try {
            $mailer = (string) config('mail.default', 'log');
            Mail::mailer($mailer)->html($parts['html'], function ($message) use ($email, $parts) {
                $message->to($email)->subject($parts['subject']);
            });
            $delivery = in_array($mailer, ['log', 'array'], true) ? 'logged' : 'email';
        } catch (\Throwable $e) {
            Log::warning('email_agent.otp_send_failed', [
                'store_id' => $storeId,
                'email' => $email,
                'error' => $e->getMessage(),
            ]);
            $delivery = 'failed';
        }

        if ($delivery !== 'email') {
            Cache::forget($cacheKey);
            return response()->json([
                'success' => false,
                'ok' => false,
                'store_id' => $storeId,
                'delivery' => 'failed',
                'message' => 'تعذر إرسال رمز التحقق إلى البريد. حاول لاحقاً.',
            ], 503);
        }

        return response()->json([
            'success' => true,
            'ok' => true,
            'store_id' => $storeId,
            'delivery' => 'email',
            'expires_in' => self::OTP_TTL_MINUTES * 60,
            'message' => 'تم إرسال رمز التحقق إلى بريدك.',
        ]);
    }

    /**
     * Verify OTP and persist verified From address on THIS store's notification email channel.
     */
    public function verifyConnectOtp(Request $request): JsonResponse
    {
        $storeId = $this->requireStoreId($request);
        if ($storeId instanceof JsonResponse) {
            return $storeId;
        }

        $validated = $request->validate([
            'email' => ['required', 'email', 'max:191'],
            'code' => ['required', 'string', 'min:4', 'max:12'],
        ]);

        $email = Str::lower(trim($validated['email']));
        $code = trim($validated['code']);
        $cacheKey = $this->otpCacheKey($storeId, $email);
        $row = Cache::get($cacheKey);

        if (!is_array($row) || empty($row['hash']) || ($row['store_id'] ?? '') !== $storeId) {
            return response()->json([
                'success' => false,
                'message' => 'Invalid or expired verification code. Request a new one.',
            ], 422);
        }

        if (!Hash::check($code, (string) $row['hash'])) {
            return response()->json([
                'success' => false,
                'message' => 'Invalid verification code.',
            ], 422);
        }

        Cache::forget($cacheKey);

        $store = Store::query()->where('id', $storeId)->first();
        if (!$store) {
            return response()->json(['success' => false, 'message' => 'Store not found'], 404);
        }

        $settings = is_array($store->settings) ? $store->settings : [];
        $notifications = is_array($settings['notifications'] ?? null) ? $settings['notifications'] : [];
        $channels = is_array($notifications['channels'] ?? null) ? $notifications['channels'] : [];
        $emailCh = is_array($channels['email'] ?? null) ? $channels['email'] : [];

        $emailCh['enabled'] = true;
        $emailCh['provider'] = $emailCh['provider'] ?? 'smtp';
        $emailCh['from_address'] = $email;
        $emailCh['verified_address'] = $email;
        $emailCh['verified_at'] = now()->toIso8601String();
        $smtp = is_array($emailCh['smtp'] ?? null) ? $emailCh['smtp'] : [];
        if (empty($smtp['from_address'])) {
            $smtp['from_address'] = $email;
        }
        $emailCh['smtp'] = $smtp;

        $channels['email'] = $emailCh;
        $notifications['channels'] = $channels;
        $notifications['store_id'] = $storeId;
        $settings['notifications'] = $notifications;
        $store->settings = $settings;
        $store->save();

        $connected = $this->notificationService->isEmailConnected($emailCh);

        return response()->json([
            'success' => true,
            'message' => 'Email verified for this store.',
            'data' => [
                'store_id' => $storeId,
                'from_address' => $email,
                'verified' => true,
                'connected' => $connected,
                'note' => $connected
                    ? null
                    : 'Email verified — save SMTP or enable platform mail to send.',
            ],
        ]);
    }

    /**
     * Merchant compose send — real EmailChannel for THIS store only (AI drafts on client via ai-suite/text).
     */
    public function composeSend(Request $request): JsonResponse
    {
        $storeId = $this->requireStoreId($request);
        if ($storeId instanceof JsonResponse) {
            return $storeId;
        }

        $validated = $request->validate([
            'to' => ['required', 'email', 'max:191'],
            'subject' => ['required', 'string', 'max:250'],
            'body_html' => ['nullable', 'string', 'max:50000'],
            'body_text' => ['nullable', 'string', 'max:50000'],
        ]);

        $to = Str::lower(trim($validated['to']));
        $subject = trim($validated['subject']);
        $bodyHtml = trim((string) ($validated['body_html'] ?? ''));
        $bodyText = trim((string) ($validated['body_text'] ?? ''));

        if ($bodyHtml === '' && $bodyText === '') {
            return response()->json([
                'success' => false,
                'message' => 'Email body is required.',
            ], 422);
        }

        if ($bodyHtml === '') {
            $bodyHtml = '<p>' . nl2br(e($bodyText)) . '</p>';
        }

        $config = $this->notificationService->resolveStoreConfig($storeId);
        $emailCfg = is_array($config['channels']['email'] ?? null) ? $config['channels']['email'] : [];

        if (!$this->notificationService->isEmailConnected($emailCfg)) {
            return response()->json([
                'success' => false,
                'connected' => false,
                'message' => 'Email is Not Connected for this store. Verify OTP and save SMTP (or platform mail).',
            ], 422);
        }

        $fromAddress = trim((string) (
            $emailCfg['from_address']
            ?? $emailCfg['verified_address']
            ?? ($emailCfg['smtp']['from_address'] ?? '')
        ));

        $result = $this->emailChannel->send($to, $subject, $bodyHtml, [
            'store_id' => $storeId,
            'address' => $fromAddress !== '' ? $fromAddress : null,
            'name' => $emailCfg['from_name'] ?? ($emailCfg['smtp']['from_name'] ?? null),
            'smtp' => $emailCfg['smtp'] ?? [],
            'allow_platform_mail' => !empty($emailCfg['allow_platform_mail']),
        ]);

        $status = (string) ($result['status'] ?? 'failed');
        try {
            NotificationDelivery::query()->create([
                'id' => 'nd_' . Str::lower(Str::random(16)),
                'store_id' => $storeId,
                'order_id' => null,
                'order_number' => null,
                'event' => 'merchant_compose',
                'channel' => 'email',
                'audience' => 'customer',
                'recipient' => $to,
                'status' => $status,
                'provider' => $result['provider'] ?? null,
                'provider_message_id' => $result['message_id'] ?? null,
                'preview' => mb_substr((string) ($result['preview'] ?? $subject), 0, 2000),
                'error' => $result['error'] ?? null,
                'merchant_read' => false,
                'meta' => [
                    'subject' => $subject,
                    'http_status' => $result['http_status'] ?? null,
                    'source' => 'email_agent',
                ],
            ]);
        } catch (\Throwable $e) {
            Log::warning('email_agent.delivery_log_failed', [
                'store_id' => $storeId,
                'error' => $e->getMessage(),
            ]);
        }

        $ok = $status === 'sent';

        return response()->json([
            'success' => $ok,
            'connected' => true,
            'message' => $ok
                ? 'Email sent.'
                : ((string) ($result['error'] ?? 'Email send failed')),
            'data' => [
                'store_id' => $storeId,
                'to' => $to,
                'subject' => $subject,
                'status' => $status,
                'provider' => $result['provider'] ?? null,
                'error' => $result['error'] ?? null,
            ],
        ], $ok ? 200 : 422);
    }

    private function otpCacheKey(string $storeId, string $email): string
    {
        return 'email_agent_otp:' . $storeId . ':' . sha1($email);
    }
}
