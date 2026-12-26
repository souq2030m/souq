import { getApiBase } from '../api/client';
import { localizeAuthApiMessage, resolveFriendlyLocale } from '../utils/userFriendlyError';

function otpUiIsAr(): boolean {
  return resolveFriendlyLocale() === 'ar';
}

function otpError(body: Record<string, unknown>, fallbackEn: string, fallbackAr: string): Error {
  const loc = otpUiIsAr() ? 'ar' : 'en';
  const localized = loc === 'ar' ? body.message_ar : body.message_en;
  const raw =
    (typeof localized === 'string' && localized.trim()) ||
    (typeof body.message === 'string' ? body.message.trim() : '');
  const mapped = localizeAuthApiMessage(raw, loc);
  if (mapped) return new Error(mapped);
  if (raw && ((loc === 'ar' && /[\u0600-\u06FF]/.test(raw)) || (loc === 'en' && !/[\u0600-\u06FF]/.test(raw)))) {
    return new Error(raw);
  }
  return new Error(loc === 'ar' ? fallbackAr : fallbackEn);
}

/** Hostinger SMTP OTP for storefront customer — never uses Clerk email codes. */
export async function requestStorefrontCustomerOtp(storeId: string, email: string): Promise<void> {
  const sid = storeId.trim();
  const mail = email.trim().toLowerCase();
  if (!sid || !mail.includes('@')) {
    throw new Error('store_id and email are required.');
  }
  const res = await fetch(`${getApiBase()}/auth/otp/request`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'X-Store-Id': sid,
    },
    body: JSON.stringify({
      email: mail,
      portal: 'customer',
      purpose: 'login',
      store_id: sid,
    }),
  });
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  const delivery = String(body.delivery || '').toLowerCase();
  if (!res.ok || delivery !== 'email') {
    throw otpError(
      body,
      'Could not send the verification code to email.',
      'تعذر إرسال رمز التحقق إلى البريد.',
    );
  }
}

export async function verifyStorefrontCustomerOtp(storeId: string, email: string, code: string): Promise<void> {
  const sid = storeId.trim();
  const mail = email.trim().toLowerCase();
  const otp = code.trim();
  if (!sid || !mail.includes('@') || otp.length !== 6) {
    throw new Error('Invalid or expired code.');
  }
  const res = await fetch(`${getApiBase()}/auth/otp/verify`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'X-Store-Id': sid,
    },
    body: JSON.stringify({
      email: mail,
      portal: 'customer',
      purpose: 'login',
      store_id: sid,
      code: otp,
    }),
  });
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok || body.verified !== true) {
    throw otpError(body, 'Invalid or expired code.', 'رمز التحقق غير صحيح أو منتهي.');
  }
}
