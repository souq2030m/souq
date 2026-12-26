<?php

namespace App\Support;

use App\Models\Store;
use App\Models\StoreTheme;

/** Branded Arabic OTP email HTML — never includes secrets besides the one-time code body. */
class OtpBrandMail
{
    private static function logoUsable(string $logo): bool
    {
        $logo = trim($logo);
        if ($logo === '' || strlen($logo) < 5) {
            return false;
        }
        if (!preg_match('#^(https?://|/)#i', $logo)) {
            return false;
        }

        return (bool) preg_match('#\.(png|jpe?g|gif|webp|svg)(\?|$)#i', $logo)
            || str_contains($logo, '/images/')
            || str_contains($logo, '/storage/')
            || str_contains($logo, '/media/');
    }

    private static function logoForEmail(string $logo): string
    {
        $swapped = preg_replace('#hibrew_ksa_logo_dark(\.(?:png|svg))#i', 'hibrew_ksa_logo_light$1', $logo);

        return is_string($swapped) && $swapped !== '' ? $swapped : $logo;
    }

    private static function absLogo(string $logo): string
    {
        $base = rtrim((string) config('app.url', 'https://mieraf-ksa.com'), '/');
        if (str_starts_with($logo, 'http')) {
            return $logo;
        }

        return $base . '/' . ltrim($logo, '/');
    }

    private static function storeName(?Store $store): string
    {
        if (!$store) {
            return '';
        }
        $payload = [];
        $raw = $store->getAttribute('data');
        if (is_string($raw) && $raw !== '') {
            $decoded = json_decode($raw, true);
            if (is_array($decoded)) {
                $payload = $decoded;
            }
        } elseif (is_array($raw)) {
            $payload = $raw;
        }
        foreach ([
            $payload['name_ar'] ?? '',
            $payload['nameAr'] ?? '',
            $store->getAttribute('name_ar') ?? '',
            $store->name ?? '',
        ] as $candidate) {
            $name = trim((string) $candidate);
            if ($name !== '') {
                return $name;
            }
        }

        return '';
    }

    private static function storeLogo(?Store $store): string
    {
        if (!$store) {
            return '';
        }
        $payload = [];
        $raw = $store->getAttribute('data');
        if (is_string($raw) && $raw !== '') {
            $decoded = json_decode($raw, true);
            if (is_array($decoded)) {
                $payload = $decoded;
            }
        } elseif (is_array($raw)) {
            $payload = $raw;
        }
        $branding = is_array($payload['settings']['branding'] ?? null) ? $payload['settings']['branding'] : [];
        $theme = [];
        try {
            $row = StoreTheme::query()->where('store_id', $store->id)->first();
            $theme = is_array($row?->settings) ? $row->settings : [];
        } catch (\Throwable $e) {
            $theme = [];
        }
        $published = is_array($theme['selia']['published']['identity'] ?? null) ? $theme['selia']['published']['identity'] : [];
        $identity = is_array($theme['identity'] ?? null) ? $theme['identity'] : [];
        $themeBranding = is_array($theme['branding'] ?? null) ? $theme['branding'] : [];
        foreach ([
            $published['altWhiteLogoUrl'] ?? '',
            $identity['altWhiteLogoUrl'] ?? '',
        ] as $candidate) {
            $logo = trim((string) $candidate);
            if (self::logoUsable($logo)) {
                return self::logoForEmail($logo);
            }
        }
        foreach ([
            $store->logo ?? '',
            $payload['logo'] ?? '',
            $branding['logo'] ?? '',
            $published['logoUrl'] ?? '',
            $identity['logoUrl'] ?? '',
            $themeBranding['logo'] ?? '',
        ] as $candidate) {
            $logo = trim((string) $candidate);
            if (self::logoUsable($logo)) {
                return self::logoForEmail($logo);
            }
        }

        return '';
    }

    /**
     * @return array{subject:string,html:string,text:string}
     */
    public static function parts(string $code, string $portal, string $purpose, ?Store $store = null, int $ttlMin = 5): array
    {
        $brand = 'سوق بوينت';
        $logo = self::absLogo('/images/souq-point-logo.png?v=20261218a');
        $who = $brand;
        $ttlMin = max(1, $ttlMin);

        if ($purpose === 'reset') {
            $subject = $brand . ' — رمز إعادة تعيين كلمة المرور';
            $lead = 'رمز إعادة تعيين كلمة المرور الخاص بك:';
        } elseif ($purpose === 'email_agent') {
            $subject = $who . ' — رمز توثيق بريد المتجر';
            $lead = 'رمز توثيق بريد المتجر الخاص بك:';
        } elseif ($purpose === 'register') {
            $subject = $brand . ' — رمز التحقق لتسجيل التاجر';
            $lead = 'رمز التحقق لتسجيل متجرك:';
        } else {
            $subject = $who . ' — رمز التحقق لتسجيل الدخول';
            $lead = 'رمز تسجيل الدخول الخاص بك:';
        }

        $safeCode = e($code);
        $safeWho = e($who);
        $safeBrand = e($brand);
        $safeLead = e($lead);
        $safeLogo = e($logo);
        $logoAlt = $safeBrand;
        $logoImg = '<img src="' . $safeLogo . '" alt="' . $logoAlt . '" width="220" style="display:block;margin:0 auto;max-height:72px;max-width:240px;height:auto;width:auto;border:0;">';
        $logoBlock = '<div style="display:inline-block;background:#ffffff;border-radius:12px;padding:8px 12px;margin:0 auto 12px;">' . $logoImg . '</div>';

        $headerTitle = $safeBrand;
        $headerSub = '<div style="color:#c0a870;font-size:12px;margin-top:6px;text-align:center;line-height:1.5;">منصة المتاجر السعودية</div>';
        $footer = $safeBrand . ' · منصة المتاجر';
        $rtl = 'dir="rtl" align="right"';

        $text = "{$who}\n{$lead} {$code}\nينتهي خلال {$ttlMin} دقائق.\nلا تشارك هذا الرمز مع أي شخص.\n{$brand}";
        $html = '<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>'
            . '<body dir="rtl" style="margin:0;padding:0;background:#f4f6f8;font-family:Tahoma,Arial,sans-serif;direction:rtl;">'
            . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" dir="rtl" style="background:#f4f6f8;padding:24px 12px;"><tr><td align="center">'
            . '<table role="presentation" width="560" cellpadding="0" cellspacing="0" dir="rtl" style="max-width:560px;width:100%;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e5e7eb;">'
            . '<tr><td dir="rtl" align="center" bgcolor="#102848" style="background:#102848;padding:22px 20px;text-align:center;direction:rtl;">'
            . $logoBlock
            . '<div style="color:#ffffff;font-size:20px;font-weight:800;text-align:center;line-height:1.5;">' . $headerTitle . '</div>'
            . $headerSub
            . '</td></tr>'
            . '<tr><td dir="rtl" align="right" style="padding:24px;color:#0f172a;text-align:right;direction:rtl;line-height:1.8;">'
            . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" dir="rtl" style="width:100%;">'
            . '<tr><td ' . $rtl . ' style="text-align:right;direction:rtl;unicode-bidi:embed;font-size:20px;font-weight:800;padding:0 0 8px;color:#0f172a;">رمز التحقق</td></tr>'
            . '<tr><td ' . $rtl . ' style="text-align:right;direction:rtl;unicode-bidi:embed;font-size:14px;padding:0 0 16px;color:#0f172a;">' . $safeLead . '</td></tr>'
            . '<tr><td dir="ltr" align="center" style="text-align:center;direction:ltr;font-size:32px;letter-spacing:8px;font-weight:800;color:#102848;background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:14px 8px;">' . $safeCode . '</td></tr>'
            . '<tr><td ' . $rtl . ' style="text-align:right;direction:rtl;unicode-bidi:embed;font-size:13px;padding:16px 0 0;color:#0f172a;">ينتهي هذا الرمز خلال ' . $ttlMin . ' دقائق. لا تشارك الرمز مع أي شخص.</td></tr>'
            . '<tr><td ' . $rtl . ' style="text-align:right;direction:rtl;unicode-bidi:embed;font-size:13px;padding:8px 0 0;color:#475569;">إذا لم تطلب هذا الرمز فتجاهل هذه الرسالة.</td></tr>'
            . '</table></td></tr>'
            . '<tr><td dir="rtl" align="center" style="padding:14px 20px;text-align:center;color:#64748b;font-size:12px;background:#f8fafc;direction:rtl;">' . $footer . '</td></tr>'
            . '</table></td></tr></table></body></html>';

        return ['subject' => $subject, 'html' => $html, 'text' => $text];
    }
}
