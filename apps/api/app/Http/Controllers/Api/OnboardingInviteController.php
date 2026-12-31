<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuthOtp;
use App\Models\OnboardingInvite;
use App\Models\Plan;
use App\Models\Store;
use App\Models\StoreTheme;
use App\Models\StoreUser;
use App\Models\Subscription;
use App\Models\User;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Schema;
use App\Services\Store\ProvisionNewStoreService;
use App\Support\Audit;
use App\Support\DefaultTheme;
use App\Support\HostingerCloud;
use App\Support\Plans;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/** SOUQ PLUS Phase 1 §4.2 — server-side onboarding invites (no localStorage truth). */
class OnboardingInviteController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        if ($deny = $this->requireMaster($request)) {
            return $deny;
        }

        $rows = OnboardingInvite::query()
            ->orderByDesc('created_at')
            ->limit(50)
            ->get()
            ->map(fn (OnboardingInvite $i) => $this->serializeInvite($i));

        return response()->json([
            'data' => $rows,
            'meta' => [
                'total' => count($rows),
                'last_refresh' => now()->toIso8601String(),
                'source' => 'onboarding_invites',
            ],
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        if ($deny = $this->requireMaster($request)) {
            return $deny;
        }

        $data = $request->validate([
            'plan' => ['nullable', Rule::in(['free', 'paid', 'starter', 'pro', 'premium', 'custom'])],
            'label' => ['nullable', 'string', 'max:191'],
            'days_valid' => ['nullable', 'integer', 'min:1', 'max:90'],
            'locale' => ['nullable', Rule::in(['en', 'ar'])],
            'text_dir' => ['nullable', Rule::in(['ltr', 'rtl'])],
            'currency' => ['nullable', Rule::in(['SAR', 'USD', 'AED', 'EUR'])],
            'timezone' => ['nullable', 'string', 'max:64'],
            'store_id' => ['nullable', 'string', 'max:64', 'unique:onboarding_invites,store_id', 'unique:stores,id'],
        ]);

        $locale = $data['locale'] ?? 'en';
        $textDir = $data['text_dir'] ?? ($locale === 'ar' ? 'rtl' : 'ltr');
        $days = (int) ($data['days_valid'] ?? 7);
        $storeId = $data['store_id'] ?? $this->allocateStoreId();

        $invite = OnboardingInvite::query()->create([
            'id' => 'inv-'.Str::lower((string) Str::ulid()),
            'token' => $this->allocateInviteToken(),
            'store_id' => $storeId,
            'plan' => $data['plan'] ?? 'premium',
            'label' => trim((string) ($data['label'] ?? 'Merchant invite')),
            'locale' => $locale,
            'text_dir' => $textDir,
            'currency' => $data['currency'] ?? 'SAR',
            'timezone' => $data['timezone'] ?? 'Asia/Riyadh',
            'expires_at' => now()->addDays($days),
            'created_by_user_id' => $request->user()?->id,
            'created_at' => now(),
        ]);

        Audit::fromRequest(
            $request,
            'onboarding_invite.created',
            'onboarding_invite',
            $invite->id,
            ['store_id' => $invite->store_id, 'plan' => $invite->plan],
        );

        return response()->json([
            'data' => $this->serializeInvite($invite),
        ], 201);
    }

    /** Public: validate token for register wizard — no merchant PII. */
    public function showPublic(string $token): JsonResponse
    {
        $invite = OnboardingInvite::query()->where('token', $token)->first();
        if (! $invite) {
            return response()->json(['ok' => false, 'reason' => 'invalid'], 404);
        }
        if ($invite->isUsed()) {
            return response()->json(['ok' => false, 'reason' => 'used'], 410);
        }
        if ($invite->isExpired()) {
            return response()->json(['ok' => false, 'reason' => 'expired'], 410);
        }

        return response()->json([
            'ok' => true,
            'invite' => [
                'token' => $invite->token,
                'storeId' => $invite->store_id,
                'plan' => $invite->plan,
                'locale' => $invite->locale,
                'textDir' => $invite->text_dir,
                'currency' => $invite->currency,
                'timezone' => $invite->timezone,
                'expiresAt' => $invite->expires_at?->toIso8601String(),
            ],
        ]);
    }

    /**
     * Public: redeem invite + provision reserved store with Souq common default themes.
     * Register wizard sends merchant fields → creates store + ProvisionNewStoreService
     * (Selia default theme + entitlement).
     */
    public function redeem(Request $request, string $token): JsonResponse
    {
        $data = $request->validate([
            'store_id' => ['required', 'string', 'max:64'],
            'name' => ['nullable', 'string', 'max:191'],
            'slug' => ['nullable', 'string', 'max:191'],
            'owner_name' => ['nullable', 'string', 'max:191'],
            'email' => ['required', 'email', 'max:191'],
            'accept_terms' => ['sometimes', 'boolean'],
            'accept_privacy' => ['sometimes', 'boolean'],
            'category' => ['nullable', 'string', 'max:191'],
            'phone' => ['nullable', 'string', 'max:32'],
            'city' => ['nullable', 'string', 'max:100'],
            'seed_starter_catalog' => ['nullable', 'boolean'],
        ]);

        $invite = OnboardingInvite::query()->where('token', $token)->first();
        if (! $invite) {
            return response()->json(['ok' => false, 'reason' => 'invalid'], 404);
        }

        $storeId = $data['store_id'];
        if ($storeId !== $invite->store_id) {
            return response()->json(['ok' => false, 'reason' => 'store_mismatch'], 422);
        }

        if ($invite->isUsed()) {
            if ($invite->redeemed_store_id === $storeId) {
                $existing = Store::query()->find($storeId);

                return response()->json([
                    'ok' => true,
                    'invite' => $this->serializeInvite($invite),
                    'store' => $existing,
                    'default_theme_id' => DefaultTheme::CATALOG_ID,
                    'provisioned' => false,
                ]);
            }

            return response()->json(['ok' => false, 'reason' => 'used'], 410);
        }

        if ($invite->isExpired()) {
            return response()->json(['ok' => false, 'reason' => 'expired'], 410);
        }

        $acceptedTerms = ! empty($data['accept_terms']) || $request->boolean('accepted_terms') || $request->boolean('terms_accepted');
        $acceptedPrivacy = ! empty($data['accept_privacy']) || $request->boolean('accepted_privacy') || $request->boolean('privacy_accepted');
        if (! $acceptedTerms || ! $acceptedPrivacy) {
            return response()->json([
                'ok' => false,
                'reason' => 'terms_required',
                'message' => 'Merchant must accept Terms & Conditions and Privacy Policy before onboarding.',
            ], 422);
        }

        $email = Str::lower(trim((string) $data['email']));
        if (! Cache::get($this->onboardVerifiedKey($token, $email))) {
            return response()->json(['ok' => false, 'reason' => 'otp_required'], 422);
        }

        // New merchants start with blank catalog + Selia general placeholder theme (unless explicitly opted in).
        $seedCatalog = array_key_exists('seed_starter_catalog', $data)
            ? (bool) $data['seed_starter_catalog']
            : false;

        $provision = null;
        $store = Store::query()->find($storeId);
        $provisioned = false;

        if (! $store) {
            $name = trim((string) ($data['name'] ?? ''));
            if ($name === '') {
                $name = trim((string) ($invite->label ?: 'New Merchant Store'));
            }
            $slugBase = trim((string) ($data['slug'] ?? ''));
            if ($slugBase === '') {
                $slugBase = Str::slug($name) ?: 'store';
            }
            $slug = $this->uniqueSlug($slugBase);

            $payload = HostingerCloud::applyHostingDefaults([
                'id' => $storeId,
                'name' => $name,
                'slug' => $slug,
                'status' => 'pending',
                'plan' => $invite->plan ?: 'premium',
                'master_granted_pro' => in_array($invite->plan, ['pro', 'premium', 'custom'], true),
                'currency' => $invite->currency ?: 'SAR',
                'locale' => $invite->locale ?: 'en',
                'text_direction' => $invite->text_dir ?: (($invite->locale === 'ar') ? 'rtl' : 'ltr'),
                'timezone' => $invite->timezone ?: 'Asia/Riyadh',
                'phone' => $data['phone'] ?? null,
                'email' => $data['email'] ?? null,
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
            $provision = app(ProvisionNewStoreService::class)->bootstrap($store, $seedCatalog);
            $store = $store->fresh();
            $provisioned = true;
        } else {
            $hasTheme = StoreTheme::withoutGlobalScope('store')
                ->where('store_id', $storeId)
                ->exists();
            if (! $hasTheme) {
                $provision = app(ProvisionNewStoreService::class)->bootstrap($store, $seedCatalog);
                $store = $store->fresh();
                $provisioned = true;
            }
        }

        $this->ensureOwnerLogin($store, $email, trim((string) ($data['owner_name'] ?? '')));

        $invite->used_at = now();
        $invite->redeemed_store_id = $storeId;
        $invite->save();
        Cache::forget($this->onboardVerifiedKey($token, $email));

        Audit::record(
            $storeId,
            null,
            'onboarding_invite.redeemed',
            'onboarding_invite',
            $invite->id,
            [
                'store_id' => $storeId,
                'provisioned' => $provisioned,
                'default_theme_id' => DefaultTheme::CATALOG_ID,
            ],
        );

        return response()->json([
            'ok' => true,
            'invite' => $this->serializeInvite($invite),
            'store' => $store,
            'default_theme_id' => DefaultTheme::CATALOG_ID,
            'provisioned' => $provisioned,
            'provision' => $provision,
            'hosting' => HostingerCloud::domainPolicy($storeId),
        ]);
    }

    public function requestEmailOtp(Request $request, string $token): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email', 'max:191'],
        ]);
        $invite = $this->openInvite($token);
        if (! $invite) {
            return response()->json(['ok' => false, 'reason' => 'invalid'], 404);
        }
        $email = Str::lower(trim($data['email']));
        if ($deny = \App\Support\OnboardEmailGuard::reject($email)) {
            return response()->json(['ok' => false] + $deny, 422);
        }
        $ipKey = 'onboard_otp_ip:'.sha1((string) $request->ip());
        $ipHits = (int) Cache::get($ipKey, 0);
        if ($ipHits >= 12) {
            return response()->json(['ok' => false, 'message' => 'محاولات كثيرة. انتظر قليلاً ثم أعد طلب رمز التحقق.', 'retry_after' => 600], 429);
        }
        $resendKey = 'onboard_otp_resend:'.sha1(strtolower(trim($token)).'|'.$email);
        if (Cache::get($resendKey)) {
            return response()->json(['ok' => false, 'message' => 'انتظر قليلاً ثم أعد طلب رمز التحقق.', 'retry_after' => 45], 429);
        }
        Cache::put($ipKey, $ipHits + 1, now()->addMinutes(10));
        Cache::put($resendKey, true, now()->addSeconds(45));
        $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        AuthOtp::query()
            ->where('email', $email)
            ->where('portal', 'store')
            ->where('purpose', 'register')
            ->whereNull('consumed_at')
            ->delete();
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
            Log::warning('onboard.otp_email_failed', ['error' => $e->getMessage()]);
        }
        if ($delivery !== 'email') {
            $otp->delete();

            return response()->json([
                'ok' => false,
                'code' => 'otp_send_failed',
                'message' => 'تعذر إرسال رمز التحقق إلى البريد. حاول لاحقاً.',
                'message_en' => 'Could not send the verification code to email. Try again later.',
                'message_ar' => 'تعذر إرسال رمز التحقق إلى البريد. حاول لاحقاً.',
                'delivery' => 'failed',
            ], 503);
        }

        return response()->json([
            'ok' => true,
            'delivery' => 'email',
            'expires_in' => 300,
        ]);
    }

    public function verifyEmailOtp(Request $request, string $token): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email', 'max:191'],
            'code' => ['required', 'string', 'size:6'],
        ]);
        if (! $this->openInvite($token)) {
            return response()->json(['ok' => false, 'reason' => 'invalid'], 404);
        }
        $email = Str::lower(trim($data['email']));
        $otp = AuthOtp::query()
            ->where('email', $email)
            ->where('portal', 'store')
            ->where('purpose', 'register')
            ->whereNull('consumed_at')
            ->orderByDesc('id')
            ->first();
        $failKey = 'onboard_otp_fail:'.sha1(strtolower(trim($token)).'|'.$email);
        $fails = (int) Cache::get($failKey, 0);
        if ($fails >= 5) {
            return response()->json(['ok' => false, 'message' => 'Invalid or expired code.'], 422);
        }
        if (! $otp || $otp->expires_at->isPast() || ! Hash::check($data['code'], $otp->code_hash)) {
            Cache::put($failKey, $fails + 1, now()->addMinutes(5));

            return response()->json(['ok' => false, 'message' => 'Invalid or expired code.'], 422);
        }
        Cache::forget($failKey);
        $otp->consumed_at = now();
        $otp->save();
        Cache::put($this->onboardVerifiedKey($token, $email), true, now()->addMinutes(30));

        return response()->json(['ok' => true, 'verified' => true]);
    }

    private function openInvite(string $token): ?OnboardingInvite
    {
        $invite = OnboardingInvite::query()->where('token', $token)->first();
        if (! $invite || $invite->isUsed() || $invite->isExpired()) {
            return null;
        }

        return $invite;
    }

    private function onboardVerifiedKey(string $token, string $email): string
    {
        return 'onboard_otp_ok:'.sha1(strtolower(trim($token)).'|'.strtolower(trim($email)));
    }

    private function ensureOwnerLogin(?Store $store, string $email, string $name): void
    {
        if (! $store || $email === '') {
            return;
        }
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
        $exists = StoreUser::query()->where('store_id', $store->id)->where('user_id', $user->id)->exists();
        if ($exists) {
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

    private function uniqueSlug(string $base): string
    {
        $slug = Str::slug($base) ?: 'store';
        $candidate = $slug;
        $i = 0;
        while (Store::query()->where('slug', $candidate)->exists()) {
            $i++;
            $candidate = $slug.'-'.$i;
            if ($i > 50) {
                $candidate = $slug.'-'.Str::lower(Str::random(4));
                break;
            }
        }

        return $candidate;
    }

    private function ensureSubscription(Store $store): void
    {
        $planId = Plans::catalog()[Plans::normalizeCode($store->plan)]['id'] ?? 'plan-premium';
        if (! Plan::query()->where('id', $planId)->exists()) {
            return;
        }

        $existingSub = Subscription::withoutGlobalScope('store')->where('store_id', $store->id)->first();
        if ($existingSub) {
            $existingSub->fill([
                'plan_id' => $planId,
                'status' => 'pending',
                'billing_interval' => 'monthly',
            ])->save();

            return;
        }

        Subscription::withoutGlobalScope('store')->create([
            'id' => 'sub-'.Str::lower(Str::random(10)),
            'store_id' => $store->id,
            'plan_id' => $planId,
            'status' => 'pending',
            'billing_interval' => 'monthly',
            'starts_at' => now(),
            'ends_at' => now()->addMonth(),
        ]);
    }

    private function requireMaster(Request $request): ?JsonResponse
    {
        $portal = strtolower((string) $request->header('X-Portal', $request->attributes->get('portal', '')));
        $user = $request->user();
        if ($portal !== 'master' || ! $user || $user->role !== 'super_admin') {
            return response()->json(['message' => 'Master SuperAdmin required.'], 403);
        }

        return null;
    }

    private function allocateStoreId(): string
    {
        for ($i = 0; $i < 8; $i++) {
            $id = 'store-'.bin2hex(random_bytes(5));
            if (
                ! OnboardingInvite::query()->where('store_id', $id)->exists()
                && ! Store::query()->where('id', $id)->exists()
            ) {
                return $id;
            }
        }

        return 'store-'.Str::lower(Str::random(10));
    }

    /** Short share code for /join/{token} (no ambiguous 0/O/1/l). */
    private function allocateInviteToken(int $length = 8): string
    {
        $alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
        $max = strlen($alphabet) - 1;
        for ($attempt = 0; $attempt < 16; $attempt++) {
            $token = '';
            for ($i = 0; $i < $length; $i++) {
                $token .= $alphabet[random_int(0, $max)];
            }
            if (! OnboardingInvite::query()->where('token', $token)->exists()) {
                return $token;
            }
        }

        return Str::lower(Str::random(10));
    }

    /**
     * @return array<string, mixed>
     */
    private function serializeInvite(OnboardingInvite $invite): array
    {
        return [
            'id' => $invite->id,
            'token' => $invite->token,
            'storeId' => $invite->store_id,
            'plan' => $invite->plan,
            'label' => $invite->label,
            'locale' => $invite->locale,
            'textDir' => $invite->text_dir,
            'currency' => $invite->currency,
            'timezone' => $invite->timezone,
            'createdAt' => $invite->created_at?->toIso8601String(),
            'expiresAt' => $invite->expires_at?->toIso8601String(),
            'usedAt' => $invite->used_at?->toIso8601String(),
            'redeemedStoreId' => $invite->redeemed_store_id,
        ];
    }
}
