<?php
/**
 * Branded Arabic OTP email (Hostinger / Resend / Brevo SMTP).
 * Never logs or returns the plaintext code.
 */
declare(strict_types=1);

function souq_otp_rfc2047(string $text): string
{
    if ($text === '' || preg_match('/^[\x20-\x7E]+$/', $text)) {
        return $text;
    }
    return '=?UTF-8?B?' . base64_encode($text) . '?=';
}

function souq_otp_public_origin(array $env): string
{
    $host = strtolower(trim((string) ($_SERVER['HTTP_HOST'] ?? '')));
    $host = preg_replace('/:\d+$/', '', $host) ?: '';
    if ($host !== '' && $host !== 'localhost' && $host !== '127.0.0.1') {
        return 'https://' . $host;
    }
    $app = rtrim(trim((string) ($env['APP_URL'] ?? '')), '/');
    if ($app !== '' && !str_contains($app, 'localhost') && !str_contains($app, '127.0.0.1')) {
        return $app;
    }
    return 'https://mieraf-ksa.com';
}

function souq_otp_abs_url(string $url, array $env): string
{
    $url = trim($url);
    if ($url === '') {
        return '';
    }
    if (preg_match('#^https?://#i', $url)) {
        return $url;
    }
    if ($url[0] !== '/') {
        $url = '/' . $url;
    }
    return souq_otp_public_origin($env) . $url;
}

function souq_otp_logo_usable(string $logo): bool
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

function souq_otp_is_platform_logo(string $logo): bool
{
    $logo = strtolower($logo);
    return str_contains($logo, 'souq-point-logo') || str_contains($logo, 'souq-placeholder');
}

/** Black-plate wordmarks are unreadable as a block on the white merchant row. */
function souq_otp_logo_ok_on_white(string $logo): bool
{
    return !preg_match('#hibrew_ksa_logo_(?:dark|light)#i', $logo);
}

/**
 * @param array<string, mixed> $storeRow
 * @param array<string, mixed> $payload
 */
function souq_otp_pick_store_name(array $storeRow, array $payload): string
{
    foreach ([
        $payload['name_ar'] ?? '',
        $payload['nameAr'] ?? '',
        $storeRow['name_ar'] ?? '',
        $storeRow['nameAr'] ?? '',
    ] as $candidate) {
        $name = trim((string) $candidate);
        if ($name !== '') {
            return $name;
        }
    }
    return trim((string) ($payload['name'] ?? $storeRow['name'] ?? ''));
}

/**
 * @return array<string, mixed>
 */
function souq_otp_theme_settings_for_store(array $storeRow): array
{
    if (is_array($storeRow['_theme_settings'] ?? null)) {
        return $storeRow['_theme_settings'];
    }
    $storeId = trim((string) ($storeRow['id'] ?? ''));
    $pdo = $GLOBALS['pdo'] ?? ($GLOBALS['souq_pdo'] ?? null);
    if ($storeId === '' || !$pdo instanceof PDO) {
        return [];
    }
    try {
        $st = $pdo->prepare('SELECT settings FROM store_themes WHERE store_id = ? LIMIT 1');
        $st->execute([$storeId]);
        $raw = $st->fetchColumn();
        $decoded = is_string($raw) ? json_decode($raw, true) : (is_array($raw) ? $raw : []);
        return is_array($decoded) ? $decoded : [];
    } catch (Throwable $e) {
        return [];
    }
}

/**
 * @param array<string, mixed> $settings
 * @return array{white:list<string>,main:list<string>}
 */
function souq_otp_theme_logo_candidates(array $settings): array
{
    $published = is_array($settings['selia']['published']['identity'] ?? null)
        ? $settings['selia']['published']['identity']
        : [];
    $identity = is_array($settings['identity'] ?? null) ? $settings['identity'] : [];
    $branding = is_array($settings['branding'] ?? null) ? $settings['branding'] : [];
    return [
        'white' => [
            trim((string) ($published['altWhiteLogoUrl'] ?? '')),
            trim((string) ($identity['altWhiteLogoUrl'] ?? '')),
        ],
        'main' => [
            trim((string) ($published['logoUrl'] ?? '')),
            trim((string) ($identity['logoUrl'] ?? '')),
            trim((string) ($branding['logo'] ?? '')),
        ],
    ];
}

/**
 * @param array<string, mixed> $storeRow
 * @param array<string, mixed> $payload
 */
function souq_otp_pick_store_logo(array $storeRow, array $payload): string
{
    $theme = souq_otp_theme_logo_candidates(souq_otp_theme_settings_for_store($storeRow));
    $branding = is_array($payload['settings']['branding'] ?? null) ? $payload['settings']['branding'] : [];
    foreach ([
        $storeRow['logo'] ?? '',
        $payload['logo'] ?? '',
        $branding['logo'] ?? '',
        ...$theme['main'],
        ...$theme['white'],
    ] as $candidate) {
        $logo = trim((string) $candidate);
        if (souq_otp_logo_usable($logo) && !souq_otp_is_platform_logo($logo) && souq_otp_logo_ok_on_white($logo)) {
            return $logo;
        }
    }
    return '';
}

/**
 * @param array<string, mixed> $storeRow
 * @return array<string, mixed>
 */
function souq_otp_store_payload(array $storeRow): array
{
    if (is_array($storeRow['_payload'] ?? null)) {
        return $storeRow['_payload'];
    }
    $raw = $storeRow['data'] ?? '';
    if (is_array($raw)) {
        return $raw;
    }
    $decoded = is_string($raw) && $raw !== '' ? json_decode($raw, true) : [];
    return is_array($decoded) ? $decoded : [];
}

/**
 * Shared header: Souq Point mark on navy, then this store's logo or name.
 */
function souq_mail_brand_header_html(string $platformLogo, string $merchantLogo, string $merchantName, string $tagline): string
{
    $en = $tagline === 'Saudi Stores Platform';
    $safeTag = htmlspecialchars($tagline, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    $safePlat = htmlspecialchars($platformLogo, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    $platAlt = $en ? 'Souq Point' : 'سوق بوينت';
    $platFallback = $en ? 'Souq Point' : 'سوق بوينت';
    $platImg = $platformLogo !== ''
        ? '<div style="display:inline-block;background:#ffffff;border-radius:12px;padding:8px 12px;"><img src="' . $safePlat . '" alt="' . $platAlt . '" width="220" style="display:block;margin:0 auto;max-height:72px;max-width:240px;height:auto;width:auto;border:0;"></div>'
        : '<div style="color:#ffffff;font-size:20px;font-weight:800;line-height:1.5;">' . $platFallback . '</div>';

    $merchantHtml = '';
    if ($merchantLogo !== '') {
        $safeLogo = htmlspecialchars($merchantLogo, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
        $safeName = htmlspecialchars($merchantName !== '' ? $merchantName : ($en ? 'Store' : 'المتجر'), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
        $merchantHtml = '<img src="' . $safeLogo . '" alt="' . $safeName . '" style="display:block;margin:0 auto;max-height:56px;max-width:220px;height:auto;width:auto;border:0;">';
    } elseif ($merchantName !== '') {
        $merchantHtml = '<div style="color:#102848;font-size:22px;font-weight:800;line-height:1.4;text-align:center;">' . htmlspecialchars($merchantName, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8') . '</div>';
    }

    $tagHtml = $tagline !== ''
        ? '<div style="color:#8a7040;font-size:14px;font-weight:700;margin-top:' . ($merchantHtml !== '' ? '10' : '0') . 'px;text-align:center;line-height:1.5;">' . $safeTag . '</div>'
        : '';

    return '<tr><td dir="rtl" align="center" bgcolor="#102848" style="background:#102848;padding:20px 16px;text-align:center;direction:rtl;">' . $platImg . '</td></tr>'
        . '<tr><td dir="rtl" align="center" bgcolor="#ffffff" style="background:#ffffff;padding:18px 20px 10px;text-align:center;direction:rtl;">'
        . $merchantHtml
        . $tagHtml
        . '</td></tr>';
}

/**
 * @param array<string, mixed> $storeRow
 * @return array{portal:string,purpose:string,brand_ar:string,store_ar:string,logo:string,store_logo:string,ttl_min:int}
 */
function souq_otp_brand_context(string $portal, string $purpose, array $env, ?array $storeRow = null, int $ttlMin = 5): array
{
    $platformLogo = souq_otp_abs_url('/images/souq-point-logo-20270101b.png?v=20270101b', $env);
    $storeName = '';
    $storeLogo = '';
    if ($portal !== 'master' && is_array($storeRow)) {
        $payload = souq_otp_store_payload($storeRow);
        $storeName = souq_otp_pick_store_name($storeRow, $payload);
        $picked = souq_otp_pick_store_logo($storeRow, $payload);
        $storeLogo = $picked !== '' ? souq_otp_abs_url($picked, $env) : '';
    }
    return [
        'portal' => $portal,
        'purpose' => $purpose,
        'brand_ar' => 'سوق بوينت',
        'store_ar' => $storeName,
        'logo' => $platformLogo,
        'store_logo' => $storeLogo,
        'ttl_min' => max(1, $ttlMin),
    ];
}

/**
 * @param array{portal?:string,purpose?:string,brand_ar?:string,store_ar?:string,logo?:string,ttl_min?:int} $ctx
 * @return array{subject:string,text:string,html:string}
 */
function souq_otp_brand_parts(string $code, array $ctx): array
{
    $brand = (string) ($ctx['brand_ar'] ?? 'سوق بوينت');
    $purpose = (string) ($ctx['purpose'] ?? 'login');
    $ttl = (int) ($ctx['ttl_min'] ?? 5);
    $logo = (string) ($ctx['logo'] ?? '');
    $storeName = trim((string) ($ctx['store_ar'] ?? ''));
    $storeLogo = trim((string) ($ctx['store_logo'] ?? ''));

    if ($purpose === 'register') {
        $subject = $brand . ' — رمز التحقق لتسجيل التاجر';
        $lead = 'رمز التحقق لتسجيل متجرك:';
    } elseif ($purpose === 'reset') {
        $subject = $brand . ' — رمز إعادة تعيين كلمة المرور';
        $lead = 'رمز إعادة تعيين كلمة المرور الخاص بك:';
    } elseif ($purpose === 'email_agent') {
        $subject = $brand . ' — رمز توثيق بريد المتجر';
        $lead = 'رمز توثيق بريد المتجر الخاص بك:';
    } else {
        $subject = $brand . ' — رمز التحقق لتسجيل الدخول';
        $lead = 'رمز تسجيل الدخول الخاص بك:';
    }

    $safeCode = htmlspecialchars($code, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    $safeBrand = htmlspecialchars($brand, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    $safeLead = htmlspecialchars($lead, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    $headerHtml = souq_mail_brand_header_html($logo, $storeLogo, $storeName, '');
    $footer = $safeBrand . ' · منصة المتاجر';
    $rtl = 'dir="rtl" align="right"';

    $textWho = $storeName !== '' ? ($brand . "\n" . $storeName) : $brand;
    $text = "{$textWho}\n{$lead} {$code}\nينتهي خلال {$ttl} دقائق.\nلا تشارك هذا الرمز مع أي شخص.\nإذا لم تطلب هذا الرمز فتجاهل الرسالة.\n{$brand}";

    $html = '<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>'
        . '<body dir="rtl" style="margin:0;padding:0;background:#f4f6f8;font-family:Tahoma,Arial,sans-serif;direction:rtl;">'
        . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" dir="rtl" style="background:#f4f6f8;padding:24px 12px;"><tr><td align="center">'
        . '<table role="presentation" width="560" cellpadding="0" cellspacing="0" dir="rtl" style="max-width:560px;width:100%;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e5e7eb;">'
        . $headerHtml
        . '<tr><td dir="rtl" align="right" style="padding:24px;color:#0f172a;text-align:right;direction:rtl;line-height:1.8;">'
        . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" dir="rtl" style="width:100%;">'
        . '<tr><td ' . $rtl . ' style="text-align:right;direction:rtl;unicode-bidi:embed;font-size:20px;font-weight:800;padding:0 0 8px;color:#0f172a;">رمز التحقق</td></tr>'
        . '<tr><td ' . $rtl . ' style="text-align:right;direction:rtl;unicode-bidi:embed;font-size:14px;padding:0 0 16px;color:#0f172a;">' . $safeLead . '</td></tr>'
        . '<tr><td dir="ltr" align="center" style="text-align:center;direction:ltr;font-size:32px;letter-spacing:8px;font-weight:800;color:#102848;background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:14px 8px;">' . $safeCode . '</td></tr>'
        . '<tr><td ' . $rtl . ' style="text-align:right;direction:rtl;unicode-bidi:embed;font-size:13px;padding:16px 0 0;color:#0f172a;">ينتهي هذا الرمز خلال ' . $ttl . ' دقائق. لا تشارك الرمز مع أي شخص.</td></tr>'
        . '<tr><td ' . $rtl . ' style="text-align:right;direction:rtl;unicode-bidi:embed;font-size:13px;padding:8px 0 0;color:#475569;">إذا لم تطلب هذا الرمز فتجاهل هذه الرسالة.</td></tr>'
        . '</table></td></tr>'
        . '<tr><td dir="rtl" align="center" style="padding:14px 20px;text-align:center;color:#64748b;font-size:12px;background:#f8fafc;direction:rtl;">' . $footer . '</td></tr>'
        . '</table></td></tr></table></body></html>';

    return ['subject' => $subject, 'text' => $text, 'html' => $html];
}

function souq_otp_smtp_ready(array $env): bool
{
    $mailer = strtolower(trim((string) ($env['MAIL_MAILER'] ?? 'smtp')));
    $host = trim((string) ($env['MAIL_HOST'] ?? ''));
    $user = trim((string) ($env['MAIL_USERNAME'] ?? ''));
    $pass = (string) ($env['MAIL_PASSWORD'] ?? '');
    return $mailer !== 'log' && $host !== '' && $user !== '' && $pass !== '' && $pass !== 'null';
}
