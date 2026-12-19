/**
 * Storefront email gate — format + disposable/fake domains.
 * Never invent addresses; reject junk before OTP / signup.
 */

const DISPOSABLE_DOMAINS = new Set(
  [
    'mailinator.com',
    'guerrillamail.com',
    'guerrillamail.net',
    'sharklasers.com',
    'grr.la',
    'tempmail.com',
    'temp-mail.org',
    'temp-mail.io',
    '10minutemail.com',
    '10minutemail.net',
    'yopmail.com',
    'trashmail.com',
    'trashmail.me',
    'getnada.com',
    'nada.ltd',
    'maildrop.cc',
    'dispostable.com',
    'fakeinbox.com',
    'throwaway.email',
    'mailnesia.com',
    'moakt.com',
    'emailondeck.com',
    'mintemail.com',
    'mytemp.email',
    'tmpmail.org',
    'tmpmail.net',
    'discard.email',
    'mailcatch.com',
    'spamgourmet.com',
    'example.com',
    'example.org',
    'example.net',
    'test.com',
    'test.test',
    'localhost',
    'invalid',
    'email.invalid',
  ].map((d) => d.toLowerCase()),
);

export type EmailGuardResult =
  | { ok: true; email: string }
  | { ok: false; code: 'EMPTY' | 'FORMAT' | 'DISPOSABLE' | 'FAKE_PATTERN'; email: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i;

export function normalizeEmail(raw: string): string {
  return String(raw || '')
    .replace(/[\u200e\u200f\u202a-\u202e]/g, '')
    .trim()
    .toLowerCase();
}

export function guardStorefrontEmail(raw: string): EmailGuardResult {
  const email = normalizeEmail(raw);
  if (!email) return { ok: false, code: 'EMPTY', email };
  if (!EMAIL_RE.test(email) || email.includes('..') || email.startsWith('.') || email.endsWith('.')) {
    return { ok: false, code: 'FORMAT', email };
  }
  const domain = email.split('@')[1] || '';
  if (!domain || !domain.includes('.')) return { ok: false, code: 'FORMAT', email };
  if (DISPOSABLE_DOMAINS.has(domain)) return { ok: false, code: 'DISPOSABLE', email };
  // Obvious fake local-parts
  if (/^(test|fake|asdf|qwerty|xxx|noreply|no-reply|admin@admin)(\+|$)/i.test(email.split('@')[0] || '')) {
    return { ok: false, code: 'FAKE_PATTERN', email };
  }
  return { ok: true, email };
}

export function emailGuardMessage(code: EmailGuardResult extends { ok: false } ? EmailGuardResult['code'] : never, isAr: boolean): string {
  if (code === 'EMPTY') {
    return isAr ? 'أدخل البريد الإلكتروني.' : 'Enter your email address.';
  }
  if (code === 'FORMAT') {
    return isAr ? 'صيغة البريد الإلكتروني غير صحيحة.' : 'Email format is invalid.';
  }
  if (code === 'DISPOSABLE') {
    return isAr
      ? 'البريد المؤقت / الوهمي غير مسموح. استخدم بريداً حقيقياً.'
      : 'Temporary / fake email addresses are not allowed. Use a real email.';
  }
  return isAr
    ? 'هذا البريد يبدو غير صالح. جرّب بريداً حقيقياً.'
    : 'This email looks invalid. Please use a real address.';
}

/** Client-side OTP / auth attempt lock (per store + email). */
const attemptKey = (storeId: string, email: string) =>
  `unityteck_sf_auth_attempts:${storeId}:${normalizeEmail(email)}`;

export function readAuthAttempts(storeId: string, email: string): { count: number; lockedUntil: number } {
  try {
    const raw = sessionStorage.getItem(attemptKey(storeId, email));
    if (!raw) return { count: 0, lockedUntil: 0 };
    const parsed = JSON.parse(raw) as { count?: number; lockedUntil?: number };
    return {
      count: Number(parsed.count) || 0,
      lockedUntil: Number(parsed.lockedUntil) || 0,
    };
  } catch {
    return { count: 0, lockedUntil: 0 };
  }
}

export function bumpAuthAttempt(
  storeId: string,
  email: string,
  opts?: { max?: number; lockMs?: number },
): { locked: boolean; remaining: number; lockedUntil: number } {
  const max = opts?.max ?? 5;
  const lockMs = opts?.lockMs ?? 5 * 60 * 1000;
  const now = Date.now();
  const cur = readAuthAttempts(storeId, email);
  if (cur.lockedUntil > now) {
    return { locked: true, remaining: 0, lockedUntil: cur.lockedUntil };
  }
  const count = (cur.lockedUntil && cur.lockedUntil <= now ? 0 : cur.count) + 1;
  const lockedUntil = count >= max ? now + lockMs : 0;
  try {
    sessionStorage.setItem(attemptKey(storeId, email), JSON.stringify({ count, lockedUntil }));
  } catch {
    /* ignore */
  }
  return {
    locked: lockedUntil > now,
    remaining: Math.max(0, max - count),
    lockedUntil,
  };
}

export function clearAuthAttempts(storeId: string, email: string): void {
  try {
    sessionStorage.removeItem(attemptKey(storeId, email));
  } catch {
    /* ignore */
  }
}

export function authLockMessage(lockedUntil: number, isAr: boolean): string {
  const mins = Math.max(1, Math.ceil((lockedUntil - Date.now()) / 60000));
  return isAr
    ? `محاولات كثيرة خاطئة. حاول بعد ${mins} دقيقة.`
    : `Too many wrong attempts. Try again in ${mins} minute(s).`;
}
