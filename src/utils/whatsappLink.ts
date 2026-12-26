/**
 * Souq Point – Compliant WhatsApp Link, Validation & Safety Engine
 * Strictly enforces SOUQ_POINT_WHATSAPP_SERVICE_RULES.md:
 * - Official https://wa.me/ links ONLY (no unofficial APIs, no auto-send)
 * - Strict phone number validation (no hardcoded fallback numbers)
 * - Proper UTF-8 URL encoding for Arabic and English text
 * - Sensitive information blocking in shared URLs
 * - Do Not Contact (Suppression), Marketing Consent, and Repeat-Contact guards
 */

export const OFFICIAL_WA_ME_ORIGIN = 'https://wa.me/';

export type PhoneValidationErrorCode =
  | 'empty'
  | 'too_short'
  | 'too_long'
  | 'invalid_format';

export interface ValidatedWhatsAppPhone {
  valid: boolean;
  digits: string;
  formatted: string;
  errorCode: PhoneValidationErrorCode | null;
}

export interface WhatsAppTemplateVariables {
  customer_name?: string | null;
  order_number?: string | null;
  order_total?: string | number | null;
  order_amount?: string | number | null;
  tracking_url?: string | null;
  product_name?: string | null;
  product_url?: string | null;
  store_name?: string | null;
  store_link?: string | null;
}

export type SensitiveFindingType =
  | 'password'
  | 'otp_code'
  | 'payment_card'
  | 'cvv'
  | 'secret_token'
  | 'session_cookie';

export interface SensitiveCheckResult {
  hasSensitiveData: boolean;
  findings: SensitiveFindingType[];
}

export interface OfficialWhatsAppLinkRequest {
  phone?: string | null;
  message: string;
  defaultCountryCode?: string;
  /** True only when generating a general share link (e.g., Product/Store Share without pre-selected recipient). */
  allowRecipientlessShare?: boolean;
}

export interface OfficialWhatsAppLinkResult {
  ok: boolean;
  url: string | null;
  phoneDigits: string;
  formattedPhone: string;
  errorCode: PhoneValidationErrorCode | 'empty_message' | 'sensitive_data' | null;
  sensitiveFindings: SensitiveFindingType[];
}

export interface ComplianceGuardInput {
  phoneDigits: string;
  isMarketing: boolean;
  hasMarketingConsent: boolean;
  requireMarketingConsent?: boolean;
  isSuppressed: boolean;
  recentOpensForPhoneCount: number;
  recentOpensInHourCount: number;
  repeatWarningHours?: number;
  hourlyAlertThreshold?: number;
}

export type ComplianceBlockReason =
  | 'do_not_contact'
  | 'marketing_consent_required';

export type ComplianceWarningType =
  | 'repeated_contact'
  | 'unusual_burst_usage';

export interface ComplianceGuardResult {
  allowed: boolean;
  blockReason: ComplianceBlockReason | null;
  warnings: ComplianceWarningType[];
}

/** Convert Arabic-Indic (٠-٩) and Eastern Arabic-Indic (۰-۹) digits to ASCII 0-9. */
export function normalizeUnicodeDigits(input: string): string {
  return input
    .replace(/[\u0660-\u0669]/g, (ch) => String(ch.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (ch) => String(ch.charCodeAt(0) - 0x06f0));
}

/**
 * Strictly validate and normalize a phone number for official https://wa.me/{digits} links.
 * NEVER falls back to a hardcoded dummy number.
 */
export function normalizeAndValidateWhatsAppPhone(
  rawPhone?: string | null,
  defaultCountryCode = '966',
): ValidatedWhatsAppPhone {
  if (!rawPhone || !String(rawPhone).trim()) {
    return { valid: false, digits: '', formatted: '', errorCode: 'empty' };
  }

  const ascii = normalizeUnicodeDigits(String(rawPhone).trim());
  const cc = normalizeUnicodeDigits(defaultCountryCode).replace(/\D/g, '') || '966';

  // Reject alphabetic characters (other than whitespace/punctuation allowed in phone numbers)
  if (/[a-zA-Z\u0600-\u065F\u0670-\u06EF\u06FA-\u06FF]/.test(ascii)) {
    return { valid: false, digits: '', formatted: '', errorCode: 'invalid_format' };
  }

  let digits = ascii.replace(/\D/g, '');
  if (!digits) {
    return { valid: false, digits: '', formatted: '', errorCode: 'empty' };
  }

  // Strip international 00 prefix (e.g., 00966551234567 -> 966551234567)
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }

  // Saudi local formats: 05XXXXXXXX (10 digits) or 5XXXXXXXX (9 digits)
  if (cc === '966') {
    if (/^05\d{8}$/.test(digits)) {
      digits = `966${digits.slice(1)}`;
    } else if (/^5\d{8}$/.test(digits)) {
      digits = `966${digits}`;
    } else if (/^96605\d{8}$/.test(digits)) {
      digits = `966${digits.slice(4)}`;
    }
  } else if (digits.startsWith('0') && digits.length >= 9 && digits.length <= 11) {
    digits = `${cc}${digits.slice(1)}`;
  }

  // E.164 international phone numbers: 8 to 15 digits, cannot start with 0
  if (digits.startsWith('0')) {
    return { valid: false, digits: '', formatted: '', errorCode: 'invalid_format' };
  }
  if (digits.length < 8) {
    return { valid: false, digits: '', formatted: '', errorCode: 'too_short' };
  }
  if (digits.length > 15) {
    return { valid: false, digits: '', formatted: '', errorCode: 'too_long' };
  }

  // Specific strict check for Saudi numbers (must be 9665XXXXXXXX = 12 digits if starts with 966)
  if (digits.startsWith('966') && !/^9665\d{8}$/.test(digits)) {
    return { valid: false, digits: '', formatted: '', errorCode: 'invalid_format' };
  }

  return {
    valid: true,
    digits,
    formatted: formatWhatsAppPhoneDisplay(digits),
    errorCode: null,
  };
}

/** Format normalized digits into readable international display (e.g., +966 55 123 4567). */
export function formatWhatsAppPhoneDisplay(digits: string): string {
  const clean = digits.replace(/\D/g, '');
  if (!clean) return '';
  const saMatch = clean.match(/^966(5\d)(\d{3})(\d{4})$/);
  if (saMatch) {
    return `+966 ${saMatch[1]} ${saMatch[2]} ${saMatch[3]}`;
  }
  return `+${clean}`;
}

/** Basic Luhn check to detect real 13-19 digit payment card numbers without flagging order IDs. */
function passesLuhn(digits: string): boolean {
  let sum = 0;
  let alt = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let n = Number(digits[i]);
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
}

/**
 * Rule 6: Never include sensitive information in shared URLs.
 * Detects passwords, OTP codes, payment cards, CVVs, API keys/tokens, and session cookies.
 */
export function detectSensitiveInfo(text: string): SensitiveCheckResult {
  const findings = new Set<SensitiveFindingType>();
  const normalized = normalizeUnicodeDigits(text || '');

  // Password / secret assignments
  if (/(?:password|passwd|passcode|كلمة\s*المرور|الرقم\s*السري)\s*[:=：]\s*\S+/i.test(normalized)) {
    findings.add('password');
  }

  // OTP / verification codes with explicit code value
  if (/(?:otp|verification\s*code|رمز\s*التحقق|كود\s*التحقق)\s*[:=：]?\s*\d{4,8}\b/i.test(normalized)) {
    findings.add('otp_code');
  }

  // CVV / CVC security codes
  if (/\b(?:cvv|cvc|security\s*code)\s*[:=：]?\s*\d{3,4}\b/i.test(normalized)) {
    findings.add('cvv');
  }

  // API keys / Bearer tokens / JWTs
  if (
    /\b(?:bearer\s+[A-Za-z0-9._-]{16,}|sk-[A-Za-z0-9_-]{16,}|AIza[0-9A-Za-z_-]{20,}|ghp_[0-9A-Za-z]{20,}|eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,})\b/.test(
      normalized,
    )
  ) {
    findings.add('secret_token');
  }

  // Session / cookie values
  if (/(?:session_id|set-cookie|cookie|auth_token|access_token)\s*[:=]\s*\S{8,}/i.test(normalized)) {
    findings.add('session_cookie');
  }

  // Payment card numbers (13-19 digits, spaced or dashed, matching Visa/MC/Mada/Amex prefixes + Luhn)
  const cardCandidates = normalized.match(/(?:\d[\s-]?){13,19}/g) || [];
  for (const candidate of cardCandidates) {
    const digitsOnly = candidate.replace(/\D/g, '');
    if (
      digitsOnly.length >= 13 &&
      digitsOnly.length <= 19 &&
      /^(?:4|5[1-5]|2[2-7]|3[47]|6(?:011|5))/.test(digitsOnly) &&
      passesLuhn(digitsOnly)
    ) {
      findings.add('payment_card');
      break;
    }
  }

  return {
    hasSensitiveData: findings.size > 0,
    findings: Array.from(findings),
  };
}

/**
 * Rule 6: Interpolate supported dynamic message template variables.
 */
export function interpolateWhatsAppTemplate(
  template: string,
  variables: WhatsAppTemplateVariables,
): string {
  const orderTotal = variables.order_total ?? variables.order_amount ?? '';
  const map: Record<string, string> = {
    customer_name: String(variables.customer_name ?? '').trim(),
    order_number: String(variables.order_number ?? '').trim(),
    order_total: String(orderTotal ?? '').trim(),
    order_amount: String(orderTotal ?? '').trim(),
    tracking_url: String(variables.tracking_url ?? '').trim(),
    product_name: String(variables.product_name ?? '').trim(),
    product_url: String(variables.product_url ?? '').trim(),
    store_name: String(variables.store_name ?? '').trim(),
    store_link: String(variables.store_link ?? '').trim(),
  };

  let output = String(template ?? '');
  for (const [key, value] of Object.entries(map)) {
    if (value !== '') {
      output = output.split(`{{${key}}}`).join(value);
    }
  }
  return output;
}

/**
 * Rule 1 & Rule 6: Build an official https://wa.me/ URL with strict phone validation,
 * sensitive-data guard, and proper Arabic/English UTF-8 URL encoding.
 */
export function buildOfficialWhatsAppLink(
  req: OfficialWhatsAppLinkRequest,
): OfficialWhatsAppLinkResult {
  const message = String(req.message ?? '').trim();
  if (!message) {
    return {
      ok: false,
      url: null,
      phoneDigits: '',
      formattedPhone: '',
      errorCode: 'empty_message',
      sensitiveFindings: [],
    };
  }

  const sensitive = detectSensitiveInfo(message);
  if (sensitive.hasSensitiveData) {
    return {
      ok: false,
      url: null,
      phoneDigits: '',
      formattedPhone: '',
      errorCode: 'sensitive_data',
      sensitiveFindings: sensitive.findings,
    };
  }

  const encodedMessage = encodeURIComponent(message);

  if (!req.phone || !String(req.phone).trim()) {
    if (req.allowRecipientlessShare) {
      return {
        ok: true,
        url: `${OFFICIAL_WA_ME_ORIGIN}?text=${encodedMessage}`,
        phoneDigits: '',
        formattedPhone: '',
        errorCode: null,
        sensitiveFindings: [],
      };
    }
    return {
      ok: false,
      url: null,
      phoneDigits: '',
      formattedPhone: '',
      errorCode: 'empty',
      sensitiveFindings: [],
    };
  }

  const phoneCheck = normalizeAndValidateWhatsAppPhone(req.phone, req.defaultCountryCode || '966');
  if (!phoneCheck.valid) {
    return {
      ok: false,
      url: null,
      phoneDigits: '',
      formattedPhone: '',
      errorCode: phoneCheck.errorCode,
      sensitiveFindings: [],
    };
  }

  return {
    ok: true,
    url: `${OFFICIAL_WA_ME_ORIGIN}${phoneCheck.digits}?text=${encodedMessage}`,
    phoneDigits: phoneCheck.digits,
    formattedPhone: phoneCheck.formatted,
    errorCode: null,
    sensitiveFindings: [],
  };
}

/**
 * Rules 3 & 4: Evaluate Do Not Contact list, marketing consent, repeat contact warning,
 * and unusual usage pattern alerts before opening a WhatsApp link.
 */
export function evaluateComplianceGuards(input: ComplianceGuardInput): ComplianceGuardResult {
  if (input.isSuppressed) {
    return {
      allowed: false,
      blockReason: 'do_not_contact',
      warnings: [],
    };
  }

  const requireConsent = input.requireMarketingConsent !== false;
  if (input.isMarketing && requireConsent && !input.hasMarketingConsent) {
    return {
      allowed: false,
      blockReason: 'marketing_consent_required',
      warnings: [],
    };
  }

  const warnings: ComplianceWarningType[] = [];
  if (input.phoneDigits && input.recentOpensForPhoneCount > 0) {
    warnings.push('repeated_contact');
  }

  const threshold = Math.max(5, input.hourlyAlertThreshold ?? 20);
  if (input.recentOpensInHourCount >= threshold) {
    warnings.push('unusual_burst_usage');
  }

  return {
    allowed: true,
    blockReason: null,
    warnings,
  };
}

/**
 * Verify any generated URL strictly points to official https://wa.me/ only.
 */
export function isOfficialWaMeUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && parsed.hostname === 'wa.me';
  } catch {
    return false;
  }
}

export type WhatsAppLaunchMode = 'desktop_app' | 'web_link';

export const DEFAULT_WHATSAPP_LAUNCH_MODE: WhatsAppLaunchMode = 'desktop_app';
export const WHATSAPP_LAUNCH_MODE_EVENT = 'souqpoint-wa-launch-mode-change';
const WHATSAPP_LAUNCH_MODE_STORAGE_PREFIX = 'souqpoint_wa_launch_mode:';
const WHATSAPP_REUSABLE_TAB_NAME = 'souqpoint_whatsapp_chat';

export function getStoredWhatsAppLaunchMode(storeId?: string | null): WhatsAppLaunchMode {
  if (typeof window === 'undefined') return DEFAULT_WHATSAPP_LAUNCH_MODE;
  try {
    const key = `${WHATSAPP_LAUNCH_MODE_STORAGE_PREFIX}${storeId || 'default'}`;
    const raw = window.localStorage.getItem(key);
    if (raw === 'desktop_app' || raw === 'web_link') {
      return raw;
    }
  } catch {
    /* ignore storage errors */
  }
  return DEFAULT_WHATSAPP_LAUNCH_MODE;
}

export function setStoredWhatsAppLaunchMode(
  mode: WhatsAppLaunchMode,
  storeId?: string | null,
): void {
  if (typeof window === 'undefined') return;
  try {
    const key = `${WHATSAPP_LAUNCH_MODE_STORAGE_PREFIX}${storeId || 'default'}`;
    window.localStorage.setItem(key, mode);
    window.dispatchEvent(
      new CustomEvent(WHATSAPP_LAUNCH_MODE_EVENT, {
        detail: { mode, storeId: storeId || 'default' },
      }),
    );
  } catch {
    /* ignore storage errors */
  }
}

/**
 * Derive an official WhatsApp Desktop / Mobile App deep link (`whatsapp://send?...`)
 * strictly from a verified official `https://wa.me/` URL.
 * Uses `%20` encoding (never `+`) so WhatsApp Desktop renders spaces, Arabic, and emojis cleanly.
 * Still requires manual Send inside the WhatsApp app (never auto-sends).
 */
export function buildWhatsAppDesktopAppUrl(officialWaMeUrl: string): string | null {
  if (!isOfficialWaMeUrl(officialWaMeUrl)) {
    return null;
  }
  try {
    const parsed = new URL(officialWaMeUrl);
    const rawPath = parsed.pathname.replace(/^\/+|\/+$/g, '');
    if (rawPath && !/^\d{8,15}$/.test(rawPath)) {
      return null;
    }
    const text = parsed.searchParams.get('text') || '';
    const params: string[] = [];
    if (rawPath) {
      params.push(`phone=${encodeURIComponent(rawPath)}`);
    }
    if (text) {
      params.push(`text=${encodeURIComponent(text)}`);
    }
    return params.length > 0 ? `whatsapp://send?${params.join('&')}` : 'whatsapp://send';
  } catch {
    return null;
  }
}

export function isOfficialWhatsAppDesktopUrl(url: string): boolean {
  return /^whatsapp:\/\/send(?:\?.*)?$/i.test(String(url || '').trim());
}

/**
 * Open a verified official `https://wa.me/` URL using either:
 * - `desktop_app`: official `whatsapp://send?...` protocol (zero browser tab & zero WhatsApp Web reload)
 * - `web_link`: official `https://wa.me/` in a single reusable browser tab (avoids duplicate tabs)
 */
export function openOfficialWhatsAppUrl(
  officialWaMeUrl: string,
  mode: WhatsAppLaunchMode = DEFAULT_WHATSAPP_LAUNCH_MODE,
): { ok: boolean; modeUsed: WhatsAppLaunchMode; launchedUrl: string | null } {
  if (!isOfficialWaMeUrl(officialWaMeUrl)) {
    return { ok: false, modeUsed: mode, launchedUrl: null };
  }

  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return { ok: false, modeUsed: mode, launchedUrl: null };
  }

  if (mode === 'desktop_app') {
    const desktopUrl = buildWhatsAppDesktopAppUrl(officialWaMeUrl);
    if (desktopUrl) {
      const anchor = document.createElement('a');
      anchor.href = desktopUrl;
      anchor.rel = 'noopener noreferrer';
      anchor.style.display = 'none';
      document.body.appendChild(anchor);
      anchor.click();
      window.setTimeout(() => anchor.remove(), 0);
      return { ok: true, modeUsed: 'desktop_app', launchedUrl: desktopUrl };
    }
  }

  const win = window.open(officialWaMeUrl, WHATSAPP_REUSABLE_TAB_NAME);
  if (win) {
    try {
      win.focus();
    } catch {
      /* cross-origin focus ignore */
    }
  }
  return { ok: true, modeUsed: 'web_link', launchedUrl: officialWaMeUrl };
}

export const SUPPORTED_WHATSAPP_VARIABLES: Array<{
  key: keyof WhatsAppTemplateVariables;
  token: string;
  labelEn: string;
  labelAr: string;
}> = [
  { key: 'customer_name', token: '{{customer_name}}', labelEn: 'Customer Name', labelAr: 'اسم العميل' },
  { key: 'order_number', token: '{{order_number}}', labelEn: 'Order Number', labelAr: 'رقم الطلب' },
  { key: 'order_total', token: '{{order_total}}', labelEn: 'Order Total', labelAr: 'إجمالي الطلب' },
  { key: 'tracking_url', token: '{{tracking_url}}', labelEn: 'Tracking URL', labelAr: 'رابط التتبع' },
  { key: 'product_name', token: '{{product_name}}', labelEn: 'Product Name', labelAr: 'اسم المنتج' },
  { key: 'product_url', token: '{{product_url}}', labelEn: 'Product URL', labelAr: 'رابط المنتج' },
  { key: 'store_link', token: '{{store_link}}', labelEn: 'Store Link', labelAr: 'رابط المتجر' },
];
