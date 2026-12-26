<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuthOtp;
use App\Models\Store;
use App\Models\StoreUser;
use App\Models\User;
use App\Support\OtpBrandMail;
use App\Support\Roles;
use App\Support\StoreTeamCatalog;
use App\Support\StoreTeamRuntime;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    private const RESET_TTL_MINUTES = 60;

    private const OTP_TTL_MINUTES = 5;

    private const HANDOFF_TTL_SECONDS = 90;

    /**
     * Souq Point marketing gate — does this email map to an active store merchant?
     * Rate-limited. Never invents accounts. Empty / unknown → onboarding.
     */
    public function lookupStoreEmail(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email'],
            'store_id' => ['nullable', 'string', 'max:64'],
        ]);

        $email = Str::lower(trim($data['email']));
        $wantStore = trim((string) ($data['store_id'] ?? ''));
        $user = User::query()->where('email', $email)->first();

        $exists = false;
        $active = null;
        $kind = null;
        $memberStatus = null;
        $foundStore = null;

        if ($user && $this->userMatchesPortal($user, 'store')) {
            $membershipQuery = StoreUser::query()->where('user_id', $user->id);
            if ($wantStore !== '') {
                $membershipQuery->where('store_id', $wantStore);
            }
            $membership = $membershipQuery->orderBy('created_at')->first();

            if ($membership) {
                $exists = true;
                $foundStore = (string) $membership->store_id;
                $role = Roles::normalize((string) $membership->role);
                $kind = $role === Roles::ADMIN ? 'owner' : 'employee';
                $memberStatus = Schema::hasColumn('store_users', 'status')
                    ? strtolower((string) ($membership->status ?: 'active'))
                    : 'active';
                $store = Store::query()->find($membership->store_id);
                $active = $store
                    ? (bool) ($store->login_email_active ?? true)
                    : true;
                if ($store && in_array(strtolower((string) ($store->status ?? '')), ['pending', 'inactive', 'suspended'], true)) {
                    $active = false;
                }
            }
        }

        // Dual path with Hostinger session_lite aliases (flowers Gmail + flagships).
        if (! $exists && $this->storeLoginEmailAllowed($email, $wantStore)) {
            $sid = $wantStore;
            if ($sid === '') {
                $storeByEmail = Store::query()->whereRaw('LOWER(email) = ?', [$email])->first();
                if ($storeByEmail) {
                    $sid = (string) $storeByEmail->id;
                } else {
                    foreach (['store-1', 'store-coffee', 'store-bleco'] as $aliasStore) {
                        if ($this->storeLoginEmailAllowed($email, $aliasStore)) {
                            $sid = $aliasStore;
                            break;
                        }
                    }
                }
            }
            $store = $sid !== '' ? Store::query()->find($sid) : null;
            if ($store) {
                $exists = true;
                $foundStore = (string) $store->id;
                $kind = 'owner';
                $memberStatus = 'active';
                $active = (bool) ($store->login_email_active ?? true);
                if (in_array(strtolower((string) ($store->status ?? '')), ['pending', 'inactive', 'suspended'], true)) {
                    $active = false;
                }
            }
        }

        $inactive = $exists && $active === false;

        return response()->json([
            'ok' => true,
            'exists' => $exists,
            'active' => $active,
            'store_id' => $foundStore,
            'kind' => $kind,
            'member_status' => $memberStatus,
            'next' => ($exists && ! $inactive) ? 'otp' : 'onboarding',
            'reason' => $inactive ? 'waiting' : null,
        ]);
    }

    /**
     * One-time handoff after OTP on souq-point.com → platform SPA session.
     */
    public function consumeHandoff(Request $request): JsonResponse
    {
        $data = $request->validate([
            'code' => ['required', 'string', 'min:32', 'max:128'],
        ]);

        $payload = Cache::pull('auth_handoff:'.$data['code']);
        if (! is_array($payload) || empty($payload['token']) || empty($payload['user'])) {
            throw ValidationException::withMessages([
                'code' => ['Invalid or expired handoff code.'],
            ]);
        }

        return response()->json(array_merge($payload, [
            'ok' => true,
            'verified' => true,
        ]));
    }

    /**
     * Password login closed — email OTP (Clerk) or /auth/otp/verify only.
     */
    public function masterLogin(Request $request): JsonResponse
    {
        return response()->json([
            'message' => 'Password login is disabled. Use email verification code (OTP).',
            'code' => 'OTP_REQUIRED',
        ], 403);
    }

    /**
     * Password login closed — email OTP (Clerk) or /auth/otp/verify only.
     */
    public function storeLogin(Request $request): JsonResponse
    {
        return response()->json([
            'message' => 'Password login is disabled. Use email verification code (OTP).',
            'code' => 'OTP_REQUIRED',
        ], 403);
    }

    public function me(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $membership = StoreUser::query()
            ->where('user_id', $user->id)
            ->orderBy('created_at')
            ->first();

        $normalized = Roles::normalize($user->role);
        $portal = $normalized === Roles::SUPER_ADMIN ? 'master' : 'store';
        $role = $portal === 'store' && $membership
            ? $this->resolveStorePortalRole($user, $membership->role)
            : $normalized;

        $store = $membership
            ? Store::query()->find($membership->store_id)
            : null;

        $desc = Roles::describe($role);
        $roleLabel = $portal === 'store' && $role === Roles::ADMIN
            ? 'Store Owner'
            : $desc['label'];
        $permissions = $portal === 'store'
            ? StoreTeamRuntime::membershipPermissions($membership)
            : null;
        $abilities = $portal === 'store' && $role !== Roles::ADMIN && is_array($permissions)
            ? StoreTeamCatalog::abilitiesFromMatrix($permissions)
            : $desc['abilities'];

        return response()->json([
            'portal' => $portal,
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'role' => $desc['slug'],
                'role_label' => $roleLabel,
                'role_level' => $desc['level'],
            ],
            'abilities' => $abilities,
            'permissions' => $permissions,
            'store_id' => $membership?->store_id,
            'store_name' => $store?->name,
        ]);
    }

    /** Phase 2.3 — role catalog for portal pickers / docs. */
    public function roles(Request $request): JsonResponse
    {
        $portal = $request->query('portal');
        if ($portal !== null && ! in_array($portal, ['master', 'store'], true)) {
            $portal = null;
        }

        return response()->json([
            'roles' => Roles::listForPortal($portal),
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function authPayload(
        User $user,
        string $portal,
        string $token,
        ?string $storeId,
        ?string $storeName,
        string $role,
    ): array {
        $desc = Roles::describe($role);
        $roleLabel = $portal === 'store' && $role === Roles::ADMIN
            ? 'Store Owner'
            : $desc['label'];
        $membership = ($portal === 'store' && $storeId)
            ? StoreUser::query()->where('user_id', $user->id)->where('store_id', $storeId)->first()
            : null;
        $permissions = $portal === 'store'
            ? StoreTeamRuntime::membershipPermissions($membership)
            : null;
        $abilities = $portal === 'store' && $role !== Roles::ADMIN && is_array($permissions)
            ? StoreTeamCatalog::abilitiesFromMatrix($permissions)
            : $desc['abilities'];

        return [
            'token' => $token,
            'portal' => $portal,
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'role' => $desc['slug'],
                'role_label' => $roleLabel,
                'role_level' => $desc['level'],
            ],
            'abilities' => $abilities,
            'permissions' => $permissions,
            'store_id' => $storeId,
            'store_name' => $storeName,
        ];
    }

    private function assertEmployeeMayLogin(StoreUser $membership): void
    {
        StoreTeamRuntime::ensureSchema();
        $reason = StoreTeamRuntime::loginBlockedReason($membership);
        if ($reason) {
            throw ValidationException::withMessages([
                'email' => [$reason],
            ]);
        }
    }

    private function recordStoreLogin(Request $request, User $user, StoreUser $membership): void
    {
        StoreTeamRuntime::recordActivity(
            (string) $membership->store_id,
            (string) $user->id,
            (string) $user->email,
            (string) $user->name,
            'login',
            $request,
            ['role' => Roles::normalize((string) $membership->role)],
        );
        StoreTeamRuntime::notifyMerchant(
            (string) $membership->store_id,
            'employee_login',
            'تسجيل دخول: '.($user->name ?: $user->email).' · '.StoreTeamCatalog::deviceLabel((string) $request->userAgent()),
            [
                'email' => $user->email,
                'ip' => $request->ip(),
                'device' => StoreTeamCatalog::deviceLabel((string) $request->userAgent()),
            ],
        );
    }

    public function logout(Request $request): JsonResponse
    {
        $token = $request->user()?->currentAccessToken();
        if ($token) {
            $token->delete();
        }

        return response()->json(['ok' => true]);
    }

    /**
     * Phase 2.2 — request password reset. Email delivery stubbed (log + optional reveal).
     */
    public function forgotPassword(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email'],
            'portal' => ['required', 'in:master,store'],
        ]);

        $email = Str::lower($data['email']);
        $user = User::query()->where('email', $email)->first();

        // Always same public message (no email enumeration).
        $public = [
            'ok' => true,
            'message' => 'If that email exists, a reset link was sent.',
            'delivery' => 'stubbed',
        ];

        if (! $user || ! $this->userMatchesPortal($user, $data['portal'])) {
            return response()->json($public);
        }

        $plain = Str::random(64);
        DB::table('password_reset_tokens')->updateOrInsert(
            ['email' => $email],
            [
                'token' => Hash::make($plain),
                'created_at' => now(),
            ]
        );

        Log::info('auth.password_reset_stub', [
            'email' => $email,
            'portal' => $data['portal'],
        ]);

        if ($this->shouldRevealStubSecrets()) {
            $public['dev_token'] = $plain;
            $public['dev_email'] = $email;
        }

        return response()->json($public);
    }

    /**
     * Phase 2.2 — confirm password reset with token; revoke Sanctum tokens.
     */
    public function resetPassword(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email'],
            'token' => ['required', 'string'],
            'password' => ['required', 'string', 'min:10', 'confirmed'],
            'portal' => ['required', 'in:master,store'],
        ]);

        $email = Str::lower($data['email']);
        $user = User::query()->where('email', $email)->first();

        if (! $user || ! $this->userMatchesPortal($user, $data['portal'])) {
            throw ValidationException::withMessages([
                'email' => ['Invalid or expired reset link.'],
            ]);
        }

        $row = DB::table('password_reset_tokens')->where('email', $email)->first();
        if (! $row || ! Hash::check($data['token'], $row->token)) {
            throw ValidationException::withMessages([
                'token' => ['Invalid or expired reset link.'],
            ]);
        }

        $created = $row->created_at ? strtotime((string) $row->created_at) : 0;
        if ($created < now()->subMinutes(self::RESET_TTL_MINUTES)->getTimestamp()) {
            DB::table('password_reset_tokens')->where('email', $email)->delete();
            throw ValidationException::withMessages([
                'token' => ['This reset link has expired. Request a new one.'],
            ]);
        }

        $user->password = $data['password'];
        $user->save();
        $user->tokens()->delete();
        DB::table('password_reset_tokens')->where('email', $email)->delete();

        Log::info('auth.password_reset_done', [
            'email' => $email,
            'portal' => $data['portal'],
        ]);

        return response()->json([
            'ok' => true,
            'message' => 'Password updated. You can sign in now.',
        ]);
    }

    /**
     * Request OTP (1 minute TTL). Login always stores a code.
     * Real inbox delivery requires MAIL_MAILER=smtp; log/array only write to laravel.log.
     */
    public function requestOtp(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email'],
            'portal' => ['required', 'in:master,store,customer'],
            'purpose' => ['required', 'in:login,reset'],
            'store_id' => ['nullable', 'string', 'max:64'],
        ]);

        $email = Str::lower($data['email']);
        $user = User::query()->where('email', $email)->first();
        $userOk = $data['portal'] !== 'customer' && $user && $this->userMatchesPortal($user, $data['portal']);
        if ($data['portal'] === 'master' && $this->isMasterLoginEmail($email)) {
            $userOk = true;
        }
        if ($data['portal'] === 'store' && ! $userOk) {
            $userOk = $this->storeLoginEmailAllowed($email, trim((string) ($data['store_id'] ?? '')));
        }
        if ($data['portal'] === 'customer') {
            return $this->requestCustomerOtp($email, trim((string) ($data['store_id'] ?? '')));
        }
        if ($data['portal'] === 'store' && $userOk) {
            $pendingStore = $this->resolveStoreForOtp(trim((string) ($data['store_id'] ?? '')), $user, $email);
            if ($pendingStore && (($pendingStore->login_email_active ?? true) === false
                || in_array(strtolower((string) ($pendingStore->status ?? '')), ['pending', 'inactive', 'suspended'], true))) {
                return response()->json([
                    'message' => 'طلب التسجيل بانتظار موافقة الإدارة. بعد الموافقة سيصل رمز التحقق إلى بريدك.',
                    'reason' => 'waiting',
                ], 422);
            }
        }

        $ipKey = 'otp_ip:' . sha1((string) $request->ip());
        $ipHits = (int) Cache::get($ipKey, 0);
        if ($ipHits >= 12) {
            return response()->json(['message' => 'محاولات كثيرة. انتظر قليلاً ثم أعد طلب رمز التحقق.', 'retry_after' => 600], 429);
        }
        Cache::put($ipKey, $ipHits + 1, now()->addMinutes(10));

        $public = [
            'ok' => true,
            'message' => 'إذا كان هذا البريد مسجلاً فقد أُرسل رمز التحقق.',
            'delivery' => 'stubbed',
            'expires_in' => self::OTP_TTL_MINUTES * 60,
        ];

        // Login/reset: do not send or reveal whether the account exists
        if (! $userOk) {
            return response()->json($public);
        }

        $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);

        AuthOtp::query()
            ->where('email', $email)
            ->where('portal', $data['portal'])
            ->where('purpose', $data['purpose'])
            ->whereNull('consumed_at')
            ->delete();

        $otp = AuthOtp::query()->create([
            'email' => $email,
            'portal' => $data['portal'],
            'purpose' => $data['purpose'],
            'code_hash' => Hash::make($code),
            'expires_at' => now()->addMinutes(self::OTP_TTL_MINUTES),
        ]);

        $store = null;
        $wantStore = trim((string) ($data['store_id'] ?? ''));
        if ($data['portal'] === 'store') {
            $store = $this->resolveStoreForOtp($wantStore, $user, $email);
        }
        $parts = OtpBrandMail::parts($code, $data['portal'], $data['purpose'], $store, self::OTP_TTL_MINUTES);

        $delivery = 'failed';
        try {
            $mailer = (string) config('mail.default', 'log');
            Mail::mailer($mailer)->html($parts['html'], function ($message) use ($email, $parts) {
                $message->to($email)->subject($parts['subject']);
            });
            $delivery = in_array($mailer, ['log', 'array'], true) ? 'logged' : 'email';
            Log::info('auth.otp_email_sent', [
                'email' => $email,
                'portal' => $data['portal'],
                'purpose' => $data['purpose'],
                'mailer' => $mailer,
            ]);
        } catch (\Throwable $e) {
            $delivery = 'failed';
            Log::warning('auth.otp_email_failed', [
                'email' => $email,
                'error' => $e->getMessage(),
            ]);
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
            'message' => 'تم إرسال رمز التحقق إلى بريدك.',
            'delivery' => 'email',
            'expires_in' => self::OTP_TTL_MINUTES * 60,
        ]);
    }

    /**
     * After Clerk verifies email OTP, mint a Sanctum PAT.
     * Requires clerk_token — email alone cannot mint a session.
     */
    public function exchangeClerkSession(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email'],
            'portal' => ['required', 'in:master,store'],
            'store_id' => ['nullable', 'string'],
            'clerk_token' => ['required', 'string', 'min:20'],
        ]);

        // Hostinger MySQL cold-start can be 20–50s — wake the PDO before Clerk + membership queries.
        try {
            DB::select('select 1 as ok');
        } catch (\Throwable) {
            // assert path / createToken will surface a real DB error if still down
        }

        $email = Str::lower(trim($data['email']));
        // Clerk owns the OTP email (may be +clerk_test). Membership uses registered store email.
        $this->assertClerkTokenOwnsEmail($data['clerk_token'], $email);
        $accountEmail = $this->normalizeClerkDevLoginEmail($email);

        $user = User::query()->where('email', $accountEmail)->first();
        if (! $user && $accountEmail !== $email) {
            $user = User::query()->where('email', $email)->first();
        }

        if (! $user || ! $this->userMatchesPortal($user, $data['portal'])) {
            throw ValidationException::withMessages([
                'email' => ['No matching account for this portal.'],
            ]);
        }

        if ($data['portal'] === 'master') {
            $token = $user->createToken('master', ['portal:master'])->plainTextToken;

            return response()->json($this->authPayload(
                $user,
                'master',
                $token,
                null,
                null,
                Roles::SUPER_ADMIN
            ));
        }

        $membershipQuery = StoreUser::query()->where('user_id', $user->id);
        if (! empty($data['store_id'])) {
            $membershipQuery->where('store_id', $data['store_id']);
        }
        $membership = $membershipQuery->orderBy('created_at')->first();

        if (! $membership) {
            return response()->json([
                'message' => 'No store membership for this account.',
            ], 403);
        }

        $this->assertEmployeeMayLogin($membership);

        $store = Store::query()->find($membership->store_id);
        // Master SuperAdmin Active/Inactive — Hostinger MySQL (default true when column null).
        if ($store && ($store->getAttribute('login_email_active') === false
            || in_array(strtolower((string) ($store->status ?? '')), ['pending', 'inactive', 'suspended'], true))) {
            throw ValidationException::withMessages([
                'email' => ['This store is waiting for Master approval.'],
            ]);
        }
        $role = $this->resolveStorePortalRole($user, $membership->role);

        $token = $user->createToken('store', [
            'portal:store',
            'store:'.$membership->store_id,
        ])->plainTextToken;

        $this->recordStoreLogin($request, $user, $membership);

        return response()->json($this->authPayload(
            $user,
            'store',
            $token,
            $membership->store_id,
            $store?->name,
            $role
        ));
    }

    /**
     * Verify OTP. For purpose=login, issues a lifetime Sanctum session token.
     */
    public function verifyOtp(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email'],
            'portal' => ['required', 'in:master,store,customer'],
            'purpose' => ['required', 'in:login,reset'],
            'code' => ['required', 'string', 'size:6'],
            'handoff' => ['sometimes', 'boolean'],
            'store_id' => ['nullable', 'string', 'max:64'],
        ]);

        // Hostinger MySQL cold-start can be 20–50s — wake PDO before OTP + token writes.
        try {
            DB::select('select 1 as ok');
        } catch (\Throwable) {
            // createToken / OTP queries will surface a real DB error if still down
        }

        $email = Str::lower($data['email']);
        $wantHandoff = (bool) ($data['handoff'] ?? false);

        if ($data['portal'] === 'customer') {
            return $this->verifyCustomerOtp($email, trim((string) ($data['store_id'] ?? '')), (string) $data['code']);
        }

        $otp = AuthOtp::query()
            ->where('email', $email)
            ->where('portal', $data['portal'])
            ->where('purpose', $data['purpose'])
            ->whereNull('consumed_at')
            ->orderByDesc('id')
            ->first();

        if (! $otp || $otp->expires_at->isPast() || ! Hash::check($data['code'], $otp->code_hash)) {
            throw ValidationException::withMessages([
                'code' => ['Invalid or expired code.'],
            ]);
        }

        $otp->consumed_at = now();
        $otp->save();

        if ($data['purpose'] !== 'login') {
            return response()->json([
                'ok' => true,
                'verified' => true,
                'message' => 'Code verified.',
            ]);
        }

        $user = User::query()->where('email', $email)->first();
        if ((! $user || ! $this->userMatchesPortal($user, $data['portal']))
            && $data['portal'] === 'master'
            && $this->isMasterLoginEmail($email)
        ) {
            $user = User::query()->where('role', Roles::SUPER_ADMIN)->orderBy('id')->first()
                ?: User::query()->whereIn('role', ['super_admin', 'master_admin', 'superadmin'])->orderBy('id')->first();
        }
        if ((! $user || ! $this->userMatchesPortal($user, $data['portal']))
            && $data['portal'] === 'store'
            && $this->storeLoginEmailAllowed($email, trim((string) ($data['store_id'] ?? '')))
        ) {
            $sid = trim((string) ($data['store_id'] ?? ''));
            $store = $sid !== '' ? Store::query()->find($sid) : Store::query()->whereRaw('LOWER(email) = ?', [$email])->first();
            if (! $store && $sid === '') {
                foreach (['store-1', 'store-coffee', 'store-bleco'] as $aliasStore) {
                    if ($this->storeLoginEmailAllowed($email, $aliasStore)) {
                        $store = Store::query()->find($aliasStore);
                        break;
                    }
                }
            }
            $ownerEmail = Str::lower(trim((string) ($store->email ?? '')));
            if ($ownerEmail !== '') {
                $user = User::query()->where('email', $ownerEmail)->first();
            }
        }
        if (! $user || ! $this->userMatchesPortal($user, $data['portal'])) {
            throw ValidationException::withMessages([
                'email' => ['No matching account for this portal.'],
            ]);
        }

        if ($data['portal'] === 'master') {
            $token = $user->createToken('master', ['portal:master'])->plainTextToken;
            $payload = $this->authPayload($user, 'master', $token, null, null, Roles::SUPER_ADMIN);

            return response()->json($this->maybeHandoffResponse($payload, $wantHandoff));
        }

        $membershipQuery = StoreUser::query()->where('user_id', $user->id);
        $wantStore = trim((string) ($data['store_id'] ?? ''));
        if ($wantStore !== '') {
            $membershipQuery->where('store_id', $wantStore);
        }
        $membership = $membershipQuery->orderBy('created_at')->first();

        if (! $membership) {
            return response()->json([
                'message' => 'No store membership for this account.',
            ], 403);
        }

        $this->assertEmployeeMayLogin($membership);

        $store = Store::query()->find($membership->store_id);
        if ($store && (($store->login_email_active ?? true) === false
            || in_array(strtolower((string) ($store->status ?? '')), ['pending', 'inactive', 'suspended'], true))) {
            throw ValidationException::withMessages([
                'email' => ['This store is waiting for Master approval.'],
            ]);
        }

        $role = $this->resolveStorePortalRole($user, $membership->role);

        $token = $user->createToken('store', [
            'portal:store',
            'store:'.$membership->store_id,
        ])->plainTextToken;

        $this->recordStoreLogin($request, $user, $membership);

        $payload = $this->authPayload(
            $user,
            'store',
            $token,
            $membership->store_id,
            $store?->name,
            $role
        );

        return response()->json($this->maybeHandoffResponse($payload, $wantHandoff));
    }

    /**
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    private function maybeHandoffResponse(array $payload, bool $wantHandoff): array
    {
        $base = array_merge($payload, [
            'ok' => true,
            'verified' => true,
            'message' => 'Code verified.',
        ]);

        if (! $wantHandoff) {
            return $base;
        }

        $code = Str::random(64);
        Cache::put('auth_handoff:'.$code, $payload, now()->addSeconds(self::HANDOFF_TTL_SECONDS));

        // Marketing domain must never keep the long-lived Sanctum token.
        return [
            'ok' => true,
            'verified' => true,
            'handoff' => true,
            'handoff_code' => $code,
            'expires_in' => self::HANDOFF_TTL_SECONDS,
            'message' => 'Code verified. Complete secure handoff on the platform.',
            'portal' => $payload['portal'] ?? null,
            'store_id' => $payload['store_id'] ?? null,
        ];
    }

    /**
     * Primary merchant seats (flowers / coffee / bleco owners) must keep products.write.
     * Legacy store_owner / bad membership slug must not collapse to viewer.
     */
    private function resolveStorePortalRole(User $user, ?string $membershipRole): string
    {
        $fromMembership = Roles::normalize($membershipRole ?: $user->role);
        $fromUser = Roles::normalize($user->role);

        if (in_array($fromMembership, [Roles::ADMIN, Roles::MANAGER], true)) {
            return $fromMembership;
        }

        // User record says admin/manager but membership slug was legacy/unknown → restore write access
        if (in_array($fromUser, [Roles::ADMIN, Roles::MANAGER], true)) {
            return $fromUser;
        }

        // Explicit limited seats stay limited
        if (in_array($fromMembership, [
            Roles::SUPPORT,
            Roles::SALES,
            Roles::MARKETING,
            Roles::SEO,
            Roles::CONTENT,
            Roles::DEVELOPER,
        ], true)) {
            return $fromMembership;
        }

        // Unknown / viewer on a store login with owner-like user name slug → admin
        $raw = strtolower(trim((string) ($membershipRole ?: $user->role)));
        if (in_array($raw, ['store_owner', 'owner', 'storeowner', ''], true)) {
            return Roles::ADMIN;
        }

        return $fromMembership;
    }

    private function userMatchesPortal(User $user, string $portal): bool
    {
        $role = Roles::normalize($user->role);

        if ($portal === 'master') {
            return $role === Roles::SUPER_ADMIN;
        }

        return $role !== Roles::SUPER_ADMIN;
    }

    private function isMasterLoginEmail(string $email): bool
    {
        return in_array(Str::lower(trim($email)), [
            'souq2030m@gmail.com',
            'info@souq-point.com',
            'master@unityteck.com',
            'admin@unityteck.com',
            'admin@giftshop-sa.com',
        ], true);
    }

    private function storeLoginEmailAllowed(string $email, string $storeId): bool
    {
        $email = Str::lower(trim($email));
        $storeQuery = Store::query()->whereRaw('LOWER(email) = ?', [$email]);
        if ($storeId !== '') {
            $storeQuery->where('id', $storeId);
        }
        if ($storeQuery->exists()) {
            return true;
        }
        $aliases = [
            'store-1' => ['giftshop2030m@gmail.com', 'p4pakistan098@gmail.com'],
            'store-coffee' => ['mieraf.sa8@gmail.com'],
            'store-bleco' => ['support@tanjeedmakkah.com', 'owner@tanjeedmakkah.com'],
        ];
        foreach ($aliases as $sid => $emails) {
            if ($storeId !== '' && $storeId !== $sid) {
                continue;
            }
            if (in_array($email, $emails, true) && Store::query()->where('id', $sid)->exists()) {
                return true;
            }
        }
        $user = User::query()->where('email', $email)->first();
        if (! $user || ! $this->userMatchesPortal($user, 'store')) {
            return false;
        }
        $membership = StoreUser::query()->where('user_id', $user->id);
        if ($storeId !== '') {
            $membership->where('store_id', $storeId);
        }

        return $membership->exists();
    }

    /**
     * Strip Clerk reserved `+clerk_test` subaddress so Sanctum maps to the real store user.
     * Example: mieraf.sa8+clerk_test@gmail.com → mieraf.sa8@gmail.com
     */
    private function normalizeClerkDevLoginEmail(string $email): string
    {
        $email = Str::lower(trim($email));
        if (! str_contains($email, '@')) {
            return $email;
        }

        [$local, $domain] = explode('@', $email, 2);
        $local = (string) preg_replace('/\+clerk_test.*$/i', '', $local);

        return $local.'@'.$domain;
    }

    /**
     * Prove Clerk OTP session owns this email before minting Sanctum.
     * Prefer CLERK_SECRET_KEY (Backend API). Without it, reject in production;
     * local/debug still requires a well-formed JWT with matching email claim.
     */
    private function assertClerkTokenOwnsEmail(string $clerkToken, string $email): void
    {
        $parts = explode('.', $clerkToken);
        if (count($parts) !== 3) {
            throw ValidationException::withMessages([
                'clerk_token' => ['Invalid verification session. Complete email OTP again.'],
            ]);
        }

        $payloadJson = base64_decode(strtr($parts[1], '-_', '+/'), true);
        $payload = is_string($payloadJson) ? json_decode($payloadJson, true) : null;
        if (! is_array($payload)) {
            throw ValidationException::withMessages([
                'clerk_token' => ['Invalid verification session. Complete email OTP again.'],
            ]);
        }

        if (isset($payload['exp']) && (int) $payload['exp'] < time()) {
            throw ValidationException::withMessages([
                'clerk_token' => ['Verification session expired. Request a new OTP.'],
            ]);
        }

        $secret = (string) config('services.clerk.secret', '');
        if ($secret !== '') {
            $sessionId = (string) ($payload['sid'] ?? '');
            if ($sessionId === '') {
                throw ValidationException::withMessages([
                    'clerk_token' => ['Invalid verification session. Complete email OTP again.'],
                ]);
            }

            $sessionResp = $this->clerkHttp($secret)
                ->get('https://api.clerk.com/v1/sessions/'.$sessionId);

            if (! $sessionResp->successful()) {
                throw ValidationException::withMessages([
                    'clerk_token' => ['Could not verify OTP session with identity provider.'],
                ]);
            }

            $status = (string) $sessionResp->json('status');
            if (! in_array($status, ['active', 'pending'], true)) {
                throw ValidationException::withMessages([
                    'clerk_token' => ['OTP session is not active. Request a new code.'],
                ]);
            }

            $userId = (string) ($sessionResp->json('user_id') ?: ($payload['sub'] ?? ''));
            if ($userId === '') {
                throw ValidationException::withMessages([
                    'clerk_token' => ['Could not resolve verified user from OTP session.'],
                ]);
            }

            $userResp = $this->clerkHttp($secret)
                ->get('https://api.clerk.com/v1/users/'.$userId);

            if (! $userResp->successful()) {
                throw ValidationException::withMessages([
                    'clerk_token' => ['Could not verify email ownership after OTP.'],
                ]);
            }

            $emails = collect($userResp->json('email_addresses') ?? [])
                ->pluck('email_address')
                ->filter()
                ->map(fn ($e) => Str::lower((string) $e))
                ->values()
                ->all();

            if (! in_array($email, $emails, true)) {
                throw ValidationException::withMessages([
                    'clerk_token' => ['Verified OTP email does not match login email.'],
                ]);
            }

            return;
        }

        // Unsigned JWT checks are forgeable — never mint Sanctum without Clerk secret.
        throw ValidationException::withMessages([
            'clerk_token' => ['CLERK_SECRET_KEY is required to verify OTP sessions.'],
        ]);
    }

    /**
     * Clerk Backend API client. Local Windows often lacks a CA bundle (cURL 60),
     * which blocks OTP → Sanctum exchange — relax verify only outside production.
     */
    private function clerkHttp(string $secret): \Illuminate\Http\Client\PendingRequest
    {
        // Two sequential Clerk calls (session + user) + Hostinger DB. Client exchange budget is 60s.
        $req = Http::withToken($secret)
            ->acceptJson()
            ->timeout(20)
            ->connectTimeout(8);

        if (! app()->environment('production')) {
            $req = $req->withOptions(['verify' => false]);
        }

        return $req;
    }

    private function requestCustomerOtp(string $email, string $storeId): JsonResponse
    {
        if ($storeId === '') {
            return response()->json(['message' => 'store_id is required.'], 422);
        }
        $store = Store::query()->find($storeId);
        if (! $store) {
            return response()->json(['message' => 'Store not found.'], 404);
        }
        $ipKey = 'otp_ip:' . sha1((string) request()->ip());
        $ipHits = (int) Cache::get($ipKey, 0);
        if ($ipHits >= 12) {
            return response()->json(['message' => 'محاولات كثيرة. انتظر قليلاً ثم أعد طلب رمز التحقق.', 'retry_after' => 600], 429);
        }
        Cache::put($ipKey, $ipHits + 1, now()->addMinutes(10));
        $key = 'sf_otp:' . $storeId . ':' . $email;
        $prev = Cache::get($key);
        if (is_array($prev) && (int) ($prev['sent_at'] ?? 0) > time() - 60) {
            return response()->json(['message' => 'انتظر قليلاً ثم أعد طلب رمز التحقق.', 'retry_after' => 60], 429);
        }
        $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        Cache::put($key, [
            'hash' => Hash::make($code),
            'attempts' => 0,
            'sent_at' => time(),
        ], now()->addMinutes(self::OTP_TTL_MINUTES));

        $parts = OtpBrandMail::parts($code, 'customer', 'login', $store, self::OTP_TTL_MINUTES);
        $delivery = 'failed';
        try {
            $mailer = (string) config('mail.default', 'log');
            Mail::mailer($mailer)->html($parts['html'], function ($message) use ($email, $parts) {
                $message->to($email)->subject($parts['subject']);
            });
            $delivery = in_array($mailer, ['log', 'array'], true) ? 'logged' : 'email';
        } catch (\Throwable $e) {
            $delivery = 'failed';
            Log::warning('auth.customer_otp_email_failed', [
                'email' => $email,
                'store_id' => $storeId,
                'error' => $e->getMessage(),
            ]);
        }
        if ($delivery !== 'email') {
            Cache::forget($key);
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
            'message' => 'تم إرسال رمز التحقق إلى بريدك.',
            'delivery' => 'email',
            'expires_in' => self::OTP_TTL_MINUTES * 60,
        ]);
    }

    private function verifyCustomerOtp(string $email, string $storeId, string $code): JsonResponse
    {
        if ($storeId === '') {
            return response()->json(['message' => 'store_id is required.'], 422);
        }
        $key = 'sf_otp:' . $storeId . ':' . $email;
        $row = Cache::get($key);
        $attempts = is_array($row) ? (int) ($row['attempts'] ?? 0) : 0;
        if (! is_array($row) || $attempts >= 5 || ! Hash::check($code, (string) ($row['hash'] ?? ''))) {
            if (is_array($row)) {
                $row['attempts'] = $attempts + 1;
                if ((int) $row['attempts'] >= 5) {
                    Cache::forget($key);
                } else {
                    Cache::put($key, $row, now()->addMinutes(self::OTP_TTL_MINUTES));
                }
            }
            throw ValidationException::withMessages([
                'code' => ['Invalid or expired code.'],
            ]);
        }
        Cache::forget($key);
        Cache::put('sf_otp_ok:' . $storeId . ':' . $email, 1, now()->addMinutes(10));

        return response()->json([
            'ok' => true,
            'verified' => true,
            'portal' => 'customer',
            'store_id' => $storeId,
            'message' => 'تم التحقق من الرمز.',
        ]);
    }

    private function resolveStoreForOtp(string $wantStore, ?User $user, string $email): ?Store
    {
        if ($wantStore !== '') {
            $store = Store::query()->find($wantStore);
            if ($store) {
                return $store;
            }
        }
        if ($user) {
            $membershipQuery = StoreUser::query()->where('user_id', $user->id);
            if ($wantStore !== '') {
                $membershipQuery->where('store_id', $wantStore);
            }
            $membership = $membershipQuery->orderBy('created_at')->first();
            if ($membership) {
                return Store::query()->find($membership->store_id);
            }
        }

        return Store::query()->where('email', $email)->first();
    }

    /** Reveal stub token/code only in local/debug — never assume production mailer. */
    private function shouldRevealStubSecrets(): bool
    {
        if (filter_var(env('AUTH_STUB_REVEAL', false), FILTER_VALIDATE_BOOLEAN)) {
            return true;
        }

        return (bool) config('app.debug');
    }
}
