import { getApiBase } from '../api/client';
import { readSfToken, writeSfToken } from './sfCustomerSession';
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

// One-time proof from the last verified code, held in memory until sign-in completes.
let held: { id: string; code: string; proof: string; at: number } | null = null;
const heldId = (storeId: string, email: string) => `${storeId.trim()}:${email.trim().toLowerCase()}`;

export function storefrontOtpProof(storeId: string, email: string): string | undefined {
  return held && held.id === heldId(storeId, email) && Date.now() - held.at < 540_000 ? held.proof : undefined;
}

export function completeStorefrontSignIn(storeId: string, token: unknown): void {
  held = null;
  writeSfToken(storeId, typeof token === 'string' ? token : '');
}

export function signOutStorefrontCustomer(storeId = ''): void {
  const token = readSfToken(storeId);
  writeSfToken(storeId, '');
  if (!token) return;
  void fetch(`${getApiBase()}/storefront/customers/logout`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Store-Id': storeId },
    body: JSON.stringify({ store_id: storeId, customer_token: token }),
  }).catch(() => undefined);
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
  // Switching between sign in and register resubmits the same verified code.
  if (held?.code === otp && storefrontOtpProof(sid, mail)) return;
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
  held = { id: heldId(sid, mail), code: otp, proof: String(body.proof || ''), at: Date.now() };
}
