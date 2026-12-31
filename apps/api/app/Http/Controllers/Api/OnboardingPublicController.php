<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuthOtp;
use App\Models\Plan;
use App\Models\Store;
use App\Models\StoreUser;
use App\Models\Subscription;
use App\Models\User;
use App\Services\Store\ProvisionNewStoreService;
use App\Support\Audit;
use App\Support\DefaultTheme;
use App\Support\HostingerCloud;
use App\Support\OnboardEmailGuard;
use App\Support\Plans;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

/** Public merchant register — no Master invite. Store stays pending. */
class OnboardingPublicController extends Controller
{
    public function requestEmailOtp(Request $request): JsonResponse
    {
        if (OnboardEmailGuard::botBlocked($request->input('hp_url'), $request->userAgent())) {
            return response()->json(['ok' => false, 'code' => 'bot_blocked', 'message' => 'Could not complete this request.'], 422);
        }
        $ipKey = 'onboard_otp_ip:'.sha1((string) $request->ip());
        $ipHits = (int) Cache::get($ipKey, 0);
        if ($ipHits >= 12) {
            return response()->json(['ok' => false, 'message' => 'محاولات كثيرة. انتظر قليلاً ثم أعد طلب رمز التحقق.', 'retry_after' => 600], 429);
        }
        $email = Str::lower(trim((string) $request->input('email', '')));
        if ($deny = OnboardEmailGuard::reject($email)) {
            return response()->json(['ok' => false] + $deny, 422);
        }
        $emailKey = 'onboard_otp_email:'.sha1($email);
        if ((int) Cache::get($emailKey, 0) >= 5) {
            return response()->json(['ok' => false, 'message' => 'Too many codes for this email. Wait an hour and try again.', 'retry_after' => 3600], 429);
        }
        if ($this->emailTaken($email)) {
            return response()->json(['ok' => false, 'code' => 'email_taken', 'message' => 'This email is already registered. Sign in instead.'], 409);
        }
        $resendKey = 'onboard_otp_resend:public|'.$email;
        if (Cache::get($resendKey)) {
            return response()->json(['ok' => false, 'message' => 'انتظر قليلاً ثم أعد طلب رمز التحقق.', 'retry_after' => 60], 429);
        }
        Cache::put($ipKey, $ipHits + 1, now()->addMinutes(10));
        Cache::put($emailKey, (int) Cache::get($emailKey, 0) + 1, now()->addHour());
        Cache::put($resendKey, true, now()->addSeconds(60));
        $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        AuthOtp::query()->where('email', $email)->where('portal', 'store')->where('purpose', 'register')->whereNull('consumed_at')->delete();
        $otp = AuthOtp::query()->create([
            'email' => $email,
            'portal' => 'store',
            'purpose' => 'register',
            'code_hash' => Hash::make($code),
            'expires_at' => now()->addMinutes(5),
        ]);
        $parts = \App\Support\OtpBrandMail::parts($code, 'store', 'register', null, 5);
        try {
            $mailer = (string) config('mail.default', 'log');
            Mail::mailer($mailer)->html($parts['html'], function ($message) use ($email, $parts) {
                $message->to($email)->subject($parts['subject']);
            });
            $delivery = in_array($mailer, ['log', 'array'], true) ? 'logged' : 'email';
        } catch (\Throwable $e) {
            $delivery = 'failed';
            Log::warning('onboard.public_otp_email_failed', ['error' => $e->getMessage()]);
        }
        if ($delivery !== 'email') {
            $otp->delete();

            return response()->json([
                'ok' => false,
                'code' => 'otp_send_failed',
                'message' => 'تعذر إرسال رمز التحقق إلى البريد. حاول لاحقاً.',
                'delivery' => 'failed',
            ], 503);
        }

        return response()->json(['ok' => true, 'delivery' => 'email', 'expires_in' => 300]);
    }

    public function verifyEmailOtp(Request $request): JsonResponse
    {
        if (OnboardEmailGuard::botBlocked($request->input('hp_url'), $request->userAgent())) {
            return response()->json(['ok' => false, 'message' => 'Invalid or expired code.'], 422);
        }
        $data = $request->validate([
            'email' => ['required', 'email', 'max:191'],
            'code' => ['required', 'string', 'size:6'],
        ]);
        $email = Str::lower(trim($data['email']));
        if (OnboardEmailGuard::reject($email)) {
            return response()->json(['ok' => false, 'message' => 'Invalid or expired code.'], 422);
        }
        $failKey = 'onboard_otp_fail:public|'.$email;
        $fails = (int) Cache::get($failKey, 0);
        if ($fails >= 5) {
            return response()->json(['ok' => false, 'message' => 'Invalid or expired code.'], 422);
        }
        $otp = AuthOtp::query()->where('email', $email)->where('portal', 'store')->where('purpose', 'register')->whereNull('consumed_at')->orderByDesc('id')->first();
        if (! $otp || $otp->expires_at->isPast() || ! Hash::check($data['code'], $otp->code_hash)) {
            Cache::put($failKey, $fails + 1, now()->addMinutes(5));

            return response()->json(['ok' => false, 'message' => 'Invalid or expired code.'], 422);
        }
        Cache::forget($failKey);
        $otp->consumed_at = now();
        $otp->save();
        Cache::put($this->verifiedKey($email), true, now()->addMinutes(30));

        return response()->json(['ok' => true, 'verified' => true]);
    }

    public function register(Request $request): JsonResponse
    {
        if (OnboardEmailGuard::botBlocked($request->input('hp_url'), $request->userAgent())) {
            return response()->json(['ok' => false, 'reason' => 'bot_blocked'], 422);
        }
        $regKey = 'onboard_reg_ip:'.sha1((string) $request->ip());
        if ((int) Cache::get($regKey, 0) >= 4) {
            return response()->json(['ok' => false, 'message' => 'Too many register attempts.', 'retry_after' => 3600], 429);
        }
        $data = $request->validate([
            'name' => ['required', 'string', 'max:191'],
            'slug' => ['nullable', 'string', 'max:191'],
            'owner_name' => ['nullable', 'string', 'max:191'],
            'email' => ['required', 'email', 'max:191'],
            'phone' => ['nullable', 'string', 'max:32'],
            'city' => ['nullable', 'string', 'max:100'],
            'category' => ['nullable', 'string', 'max:191'],
            'locale' => ['nullable', 'string', 'max:8'],
            'accept_terms' => ['sometimes', 'boolean'],
            'accept_privacy' => ['sometimes', 'boolean'],
        ]);
        if (empty($data['accept_terms']) || empty($data['accept_privacy'])) {
            return response()->json(['ok' => false, 'reason' => 'terms_required'], 422);
        }
        $email = Str::lower(trim($data['email']));
        if ($deny = OnboardEmailGuard::reject($email)) {
            return response()->json(['ok' => false] + $deny, 422);
        }
        if (! Cache::get($this->verifiedKey($email))) {
            return response()->json(['ok' => false, 'reason' => 'otp_required'], 422);
        }
        if ($this->emailTaken($email)) {
            return response()->json(['ok' => false, 'code' => 'email_taken'], 409);
        }
        Cache::put($regKey, (int) Cache::get($regKey, 0) + 1, now()->addHour());
        $storeId = $this->allocateStoreId();
        $locale = strtolower((string) ($data['locale'] ?? 'ar')) === 'en' ? 'en' : 'ar';
        $slugBase = trim((string) ($data['slug'] ?? '')) ?: (Str::slug($data['name']) ?: 'store');
        $payload = HostingerCloud::applyHostingDefaults([
            'id' => $storeId,
            'name' => trim($data['name']),
            'slug' => $this->uniqueSlug($slugBase),
            'status' => 'pending',
            'plan' => 'free',
            'master_granted_pro' => false,
            'currency' => 'SAR',
            'locale' => $locale,
            'text_direction' => $locale === 'ar' ? 'rtl' : 'ltr',
            'timezone' => 'Asia/Riyadh',
            'phone' => $data['phone'] ?? null,
            'email' => $email,
            'owner_name' => $data['owner_name'] ?? null,
            'city' => $data['city'] ?? 'Riyadh',
            'country' => 'SA',
            'category' => $data['category'] ?? 'General',
            'logo' => 'store',
            'accent_color' => DefaultTheme::PREVIEW_COLOR,
            'subscription_status' => 'pending',
            'login_email_active' => false,
        ], $storeId);
        $store = Store::query()->create($payload);
        $this->ensureSubscription($store);
        app(ProvisionNewStoreService::class)->bootstrap($store, false);
        $this->ensureOwnerLogin($store, $email, trim((string) ($data['owner_name'] ?? '')));
        Cache::forget($this->verifiedKey($email));
        Audit::record($storeId, null, 'onboarding_public.registered', 'store', $storeId, [
            'store_id' => $storeId,
            'plan' => 'free',
            'status' => 'pending',
        ]);

        return response()->json([
            'ok' => true,
            'store' => $store->fresh(),
            'default_theme_id' => DefaultTheme::CATALOG_ID,
            'provisioned' => true,
            'status' => 'pending',
        ]);
    }

    private function verifiedKey(string $email): string
    {
        return 'onboard_otp_ok:'.sha1('public|'.strtolower(trim($email)));
    }

    private function emailTaken(string $email): bool
    {
        if (User::query()->where('email', $email)->exists()) {
            return true;
        }

        return Schema::hasColumn('stores', 'email') && Store::query()->where('email', $email)->exists();
    }

    private function allocateStoreId(): string
    {
        for ($i = 0; $i < 8; $i++) {
            $id = 'store-'.bin2hex(random_bytes(5));
            if (! Store::query()->where('id', $id)->exists()) {
                return $id;
            }
        }

        return 'store-'.Str::lower(Str::random(10));
    }

    private function uniqueSlug(string $base): string
    {
        $slug = Str::slug($base) ?: 'store';
        $candidate = $slug;
        $i = 0;
        while (Store::query()->where('slug', $candidate)->exists()) {
            $i++;
            $candidate = $slug.'-'.$i;
            if ($i > 50) {
                return $slug.'-'.Str::lower(Str::random(4));
            }
        }

        return $candidate;
    }

    private function ensureSubscription(Store $store): void
    {
        $planId = Plans::catalog()[Plans::normalizeCode($store->plan)]['id'] ?? 'plan-free';
        if (! Plan::query()->where('id', $planId)->exists()) {
            return;
        }
        Subscription::withoutGlobalScope('store')->create([
            'id' => 'sub-'.Str::lower(Str::random(12)),
            'store_id' => $store->id,
            'plan_id' => $planId,
            'status' => 'pending',
            'billing_interval' => 'monthly',
            'starts_at' => now(),
            'ends_at' => now()->addMonth(),
        ]);
    }

    private function ensureOwnerLogin(Store $store, string $email, string $name): void
    {
        $user = User::query()->where('email', $email)->first();
        if (! $user) {
            $payload = [
                'id' => 'usr-'.Str::lower(Str::random(12)),
                'name' => $name !== '' ? $name : $email,
                'email' => $email,
                'password' => Hash::make(Str::random(32)),
                'role' => 'manager',
            ];
            if (Schema::hasColumn('users', 'portal')) {
                $payload['portal'] = 'store';
            }
            $user = User::query()->create($payload);
        }
        if (StoreUser::query()->where('store_id', $store->id)->where('user_id', $user->id)->exists()) {
            return;
        }
        $member = [
            'id' => 'su-'.Str::lower(Str::random(12)),
            'store_id' => $store->id,
            'user_id' => $user->id,
            'role' => 'admin',
        ];
        if (Schema::hasColumn('store_users', 'status')) {
            $member['status'] = 'active';
        }
        StoreUser::query()->create($member);
    }
}
