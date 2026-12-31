<?php

namespace App\Support;

/** Real inbox check for public + invite merchant register. */
class OnboardEmailGuard
{
    /** @return array{code:string,message:string,message_en:string,message_ar:string}|null */
    public static function reject(string $raw): ?array
    {
        $email = strtolower(trim(preg_replace('/[\x{200E}\x{200F}\x{202A}-\x{202E}]/u', '', $raw) ?? $raw));
        $fail = static fn (string $code, string $en, string $ar): array => [
            'code' => $code,
            'message' => $ar,
            'message_en' => $en,
            'message_ar' => $ar,
        ];
        if ($email === '' || ! filter_var($email, FILTER_VALIDATE_EMAIL) || str_contains($email, '..')) {
            return $fail('email_format', 'Enter a valid email address.', 'صيغة البريد الإلكتروني غير صحيحة.');
        }
        $domain = strtolower((string) substr(strrchr($email, '@') ?: '', 1));
        $local = strstr($email, '@', true) ?: '';
        $blocked = [
            'mailinator.com', 'guerrillamail.com', 'guerrillamail.net', 'sharklasers.com', 'grr.la',
            'tempmail.com', 'temp-mail.org', 'temp-mail.io', '10minutemail.com', 'yopmail.com',
            'trashmail.com', 'getnada.com', 'maildrop.cc', 'dispostable.com', 'fakeinbox.com',
            'example.com', 'example.org', 'example.net', 'test.com', 'test.test', 'localhost',
            'invalid', 'email.invalid',
        ];
        if ($domain === '' || ! str_contains($domain, '.')) {
            return $fail('email_format', 'Enter a valid email address.', 'صيغة البريد الإلكتروني غير صحيحة.');
        }
        foreach ($blocked as $bad) {
            if ($domain === $bad || str_ends_with($domain, '.'.$bad)) {
                return $fail('email_fake', 'Temporary / fake email addresses are not allowed. Use a real email.', 'البريد المؤقت / الوهمي غير مسموح. استخدم بريداً حقيقياً.');
            }
        }
        if (preg_match('/^(test|fake|asdf|qwerty|xxx|noreply|no-reply|dummy|admin)(\+|$)/i', $local)) {
            return $fail('email_fake', 'This email looks invalid. Please use a real address.', 'هذا البريد يبدو غير صالح. جرّب بريداً حقيقياً.');
        }
        if (function_exists('checkdnsrr') && ! @checkdnsrr($domain, 'MX') && ! @checkdnsrr($domain, 'A')) {
            return $fail('email_mx', 'This email domain cannot receive mail. Use a real inbox.', 'نطاق هذا البريد لا يستقبل الرسائل. استخدم بريداً حقيقياً.');
        }

        return null;
    }

    public static function botBlocked(?string $hpUrl, ?string $userAgent): bool
    {
        if (trim((string) $hpUrl) !== '') {
            return true;
        }
        $ua = trim((string) $userAgent);
        if ($ua === '') {
            return true;
        }

        return (bool) preg_match('/python-requests|scrapy|httpclient|go-http-client|libwww-perl/i', $ua);
    }
}
