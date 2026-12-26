<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Customer;
use App\Models\Store;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;

/**
 * Public storefront signup. One row per store_id + email.
 * Name, email, phone, and city come from the customer. Nothing is invented.
 */
class StorefrontCustomerController extends Controller
{
    use ResolvesStoreId;

    public function upsert(Request $request): JsonResponse
    {
        $rawStore = (string) ($request->input('store_id') ?: $request->header('X-Store-Id') ?: '');
        if (trim($rawStore) === '') {
            return response()->json(['message' => 'store_id is required.'], 422);
        }

        $storeId = $this->canonicalStoreId($rawStore);
        if (! Store::query()->where('id', $storeId)->exists()) {
            return response()->json(['message' => 'Store not found.'], 404);
        }

        $data = $request->validate([
            'name' => ['nullable', 'string', 'max:191'],
            'email' => ['required', 'email', 'max:191'],
            'phone' => ['nullable', 'string', 'max:32'],
            'city' => ['nullable', 'string', 'max:100'],
            'country' => ['nullable', 'string', 'max:100'],
            'source' => ['nullable', 'in:google,email'],
            /** login = must exist · register = must be new · upsert = create-or-update (Google) */
            'intent' => ['nullable', 'in:login,register,upsert'],
        ]);
        $intent = (string) ($data['intent'] ?? 'upsert');

        $email = Str::lower(trim($data['email']));
        if (! filter_var($email, FILTER_VALIDATE_EMAIL)) {
            return response()->json([
                'message' => 'Email format is invalid.',
                'code' => 'EMAIL_FORMAT',
            ], 422);
        }
        $domain = Str::lower((string) Str::after($email, '@'));
        $blockedDomains = [
            'mailinator.com', 'guerrillamail.com', 'tempmail.com', 'temp-mail.org',
            '10minutemail.com', 'yopmail.com', 'trashmail.com', 'getnada.com',
            'maildrop.cc', 'example.com', 'example.org', 'test.com', 'email.invalid',
        ];
        if (in_array($domain, $blockedDomains, true)) {
            return response()->json([
                'message' => 'Temporary / fake email addresses are not allowed.',
                'code' => 'EMAIL_DISPOSABLE',
            ], 422);
        }
        $phone = trim((string) ($data['phone'] ?? ''));
        if ($phone !== '' && strlen(preg_replace('/\D+/', '', $phone) ?? '') < 8) {
            return response()->json(['message' => 'Phone number is invalid.', 'code' => 'PHONE_INVALID'], 422);
        }
        $name = trim((string) ($data['name'] ?? ''));
        if ($name === '') {
            $local = strstr($email, '@', true);
            $name = $local !== false && $local !== '' ? $local : $email;
        }
        $city = trim((string) ($data['city'] ?? ''));

        $key = 'sf-customer:'.$storeId.':'.$request->ip();
        if (RateLimiter::tooManyAttempts($key, 12)) {
            return response()->json(['message' => 'Too many attempts. Try again shortly.', 'code' => 'RATE_LIMIT'], 429);
        }
        RateLimiter::hit($key, 60);

        $source = ($data['source'] ?? 'email') === 'google' ? 'Google' : 'Direct';
        $otpOkKey = 'sf_otp_ok:' . $storeId . ':' . $email;
        if ($source !== 'Google' && ! Cache::get($otpOkKey)) {
            return response()->json([
                'message' => 'Email OTP verification is required.',
                'code' => 'OTP_REQUIRED',
            ], 401);
        }

        $customer = Customer::query()
            ->where('store_id', $storeId)
            ->where('email', $email)
            ->first();
        $existing = (bool) $customer;

        if ($intent === 'login' && ! $customer) {
            return response()->json([
                'message' => 'No account found for this email.',
                'code' => 'NOT_FOUND',
                'existing' => false,
            ], 404);
        }
        if ($intent === 'register' && $customer) {
            return response()->json([
                'message' => 'This email is already registered. Please sign in.',
                'code' => 'ALREADY_EXISTS',
                'existing' => true,
                'data' => $customer,
            ], 409);
        }

        if ($customer) {
            $patch = [
                'name' => $name,
                'acquisition_source' => $customer->acquisition_source ?: $source,
            ];
            if ($phone !== '') {
                $patch['phone'] = $phone;
            }
            if ($city !== '') {
                $patch['city'] = $city;
            }
            if (isset($data['country'])) {
                $patch['country'] = trim((string) $data['country']);
            }
            $customer->fill($patch)->save();
        } else {
            $customer = Customer::query()->create([
                'id' => $this->newId('cust'),
                'store_id' => $storeId,
                'name' => $name,
                'email' => $email,
                'phone' => $phone !== '' ? $phone : null,
                'city' => $city !== '' ? $city : null,
                'country' => isset($data['country']) && trim((string) $data['country']) !== ''
                    ? trim((string) $data['country'])
                    : null,
                'group' => 'Regular',
                'status' => 'New',
                'acquisition_source' => $source,
                'total_orders' => 0,
                'total_spend' => 0,
                'avg_order_value' => 0,
            ]);
        }

        if ($source !== 'Google') {
            Cache::forget($otpOkKey);
        }

        return response()->json([
            'data' => $customer->fresh(),
            'store_id' => $storeId,
            'existing' => $existing,
        ]);
    }
}
