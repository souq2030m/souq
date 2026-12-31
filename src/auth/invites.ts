/**
 * Master onboarding invites — server truth when API live (Phase 1).
 * localStorage path retired on production API; dev mock only when API disabled.
 */

import { isApiEnabled } from '../api/client';
import { DEFAULT_COMMERCE_THEME_ID } from './defaultTheme';
import {
  checkOnboardingInviteTokenApi,
  createOnboardingInviteApi,
  fetchOnboardingInvites,
  redeemOnboardingInviteApi,
  requestOnboardingEmailOtpApi,
  verifyOnboardingEmailOtpApi,
  requestPublicRegisterOtpApi,
  verifyPublicRegisterOtpApi,
  publicRegisterStoreApi,
} from '../api/tenantApi';

export type OnboardingInvitePlan =
  | 'free'
  | 'paid'
  | 'starter'
  | 'pro'
  | 'premium'
  | 'custom';

export type OnboardingInvite = {
  token: string;
  storeId: string;
  plan: OnboardingInvitePlan;
  label: string;
  locale: 'en' | 'ar';
  textDir: 'ltr' | 'rtl';
  currency: 'SAR';
  timezone: string;
  createdAt: string;
  expiresAt: string;
  usedAt?: string | null;
  redeemedStoreId?: string | null;
};

export type OnboardProvisionPayload = {
  name?: string;
  slug?: string;
  owner_name?: string;
  email?: string;
  category?: string;
  phone?: string;
  city?: string;
  seed_starter_catalog?: boolean;
  /** Required by Hostinger onboard redeem — merchant + privacy policies. */
  accept_terms?: boolean;
  accept_privacy?: boolean;
};

export const ONBOARD_TIMEZONES = [
  'Asia/Riyadh',
  'Asia/Dubai',
  'Asia/Kuwait',
  'Asia/Bahrain',
  'Asia/Qatar',
  'Asia/Muscat',
  'Europe/London',
  'UTC',
] as const;

export type InviteCheck =
  | { ok: true; invite: OnboardingInvite }
  | { ok: false; reason: 'missing' | 'invalid' | 'used' | 'expired' };

function mapRow(row: Record<string, unknown>): OnboardingInvite {
  return {
    token: String(row.token ?? ''),
    storeId: String(row.storeId ?? row.store_id ?? ''),
    plan: (row.plan as OnboardingInvite['plan']) ?? 'premium',
    label: String(row.label ?? ''),
    locale: row.locale === 'ar' ? 'ar' : 'en',
    textDir: row.textDir === 'rtl' || row.text_dir === 'rtl' ? 'rtl' : 'ltr',
    currency: 'SAR',
    timezone: String(row.timezone ?? 'Asia/Riyadh'),
    createdAt: String(row.createdAt ?? row.created_at ?? new Date().toISOString()),
    expiresAt: String(row.expiresAt ?? row.expires_at ?? ''),
    usedAt: (row.usedAt ?? row.used_at ?? null) as string | null,
    redeemedStoreId: (row.redeemedStoreId ?? row.redeemed_store_id ?? null) as string | null,
  };
}

export async function createOnboardingInvite(input?: {
  plan?: OnboardingInvite['plan'];
  label?: string;
  daysValid?: number;
  locale?: OnboardingInvite['locale'];
  textDir?: OnboardingInvite['textDir'];
  currency?: OnboardingInvite['currency'];
  timezone?: string;
  storeId?: string;
}): Promise<OnboardingInvite> {
  if (!isApiEnabled()) {
    throw new Error('Onboarding invites require live API — enable VITE_USE_API or deploy.');
  }
  const res = await createOnboardingInviteApi({
    plan: input?.plan ?? 'pro',
    label: input?.label ?? 'Merchant invite',
    days_valid: input?.daysValid ?? 7,
    locale: input?.locale ?? 'en',
    text_dir: input?.textDir,
    currency: input?.currency ?? 'SAR',
    timezone: input?.timezone ?? 'Asia/Riyadh',
    store_id: input?.storeId,
  });
  return mapRow(res.data);
}

export async function listOnboardingInvites(): Promise<OnboardingInvite[]> {
  if (!isApiEnabled()) {
    return [];
  }
  const res = await fetchOnboardingInvites();
  return (res.data ?? []).map((row) => mapRow(row));
}

export async function checkInviteToken(
  token: string | null | undefined,
): Promise<InviteCheck> {
  const t = (token || '').trim();
  if (!t) return { ok: false, reason: 'missing' };
  if (!isApiEnabled()) {
    return { ok: false, reason: 'invalid' };
  }
  const res = await checkOnboardingInviteTokenApi(t);
  if (!res.ok) {
    const reason = res.reason === 'expired' || res.reason === 'used' ? res.reason : 'invalid';
    return { ok: false, reason };
  }
  return { ok: true, invite: mapRow(res.invite) };
}

export async function requestInviteEmailOtp(token: string, email: string, hpUrl = ''): Promise<void> {
  if (!isApiEnabled()) {
    throw new Error('Onboarding OTP requires live API.');
  }
  const res = await requestOnboardingEmailOtpApi(token, email, hpUrl);
  if (!res.ok || res.delivery !== 'email') {
    throw new Error(res.message || 'OTP email failed');
  }
}

export async function verifyInviteEmailOtp(token: string, email: string, code: string): Promise<void> {
  if (!isApiEnabled()) {
    throw new Error('Onboarding OTP requires live API.');
  }
  const res = await verifyOnboardingEmailOtpApi(token, email, code);
  if (!res.ok || !res.verified) {
    throw new Error(res.message || 'Invalid or expired code.');
  }
}

export async function requestPublicRegisterOtp(email: string, hpUrl = ''): Promise<void> {
  if (!isApiEnabled()) {
    throw new Error('Onboarding OTP requires live API.');
  }
  const res = await requestPublicRegisterOtpApi(email, hpUrl);
  if (!res.ok || res.delivery !== 'email') {
    throw new Error(res.message || 'OTP email failed');
  }
}

export async function verifyPublicRegisterOtp(email: string, code: string, hpUrl = ''): Promise<void> {
  if (!isApiEnabled()) {
    throw new Error('Onboarding OTP requires live API.');
  }
  const res = await verifyPublicRegisterOtpApi(email, code, hpUrl);
  if (!res.ok || !res.verified) {
    throw new Error(res.message || 'Invalid or expired code.');
  }
}

export async function publicRegisterStore(
  payload: Parameters<typeof publicRegisterStoreApi>[0],
): Promise<{ storeId: string; defaultThemeId?: string }> {
  if (!isApiEnabled()) {
    throw new Error('Onboarding requires live API.');
  }
  const res = await publicRegisterStoreApi(payload);
  const storeId = typeof res.store?.id === 'string' ? res.store.id : '';
  if (!res.ok || !storeId) {
    throw new Error(res.message || 'Store registration failed');
  }
  return { storeId, defaultThemeId: res.default_theme_id };
}

export async function redeemInviteToken(
  token: string,
  storeId: string,
  provision?: OnboardProvisionPayload,
): Promise<InviteCheck & { defaultThemeId?: string; provisioned?: boolean }> {
  if (!isApiEnabled()) {
    return { ok: false, reason: 'invalid' };
  }
  const res = await redeemOnboardingInviteApi(token, storeId, provision);
  if (!res.ok) {
    const reason = res.reason === 'expired' || res.reason === 'used' ? res.reason : 'invalid';
    return { ok: false, reason };
  }
  return {
    ok: true,
    invite: mapRow(res.invite),
    defaultThemeId:
      typeof res.default_theme_id === 'string'
        ? res.default_theme_id
        : DEFAULT_COMMERCE_THEME_ID,
    provisioned: Boolean(res.provisioned),
  };
}

/** Short public share URL — https://host/join/Ab3xK9m2 */
export function buildRegisterUrl(token: string): string {
  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://www.souq-point.com';
  const code = String(token || '').trim();
  if (!code) return `${origin}/store/register`;
  return `${origin}/join/${encodeURIComponent(code)}`;
}

export function readInviteFromLocation(): string | null {
  if (typeof window === 'undefined') return null;
  const q = new URLSearchParams(window.location.search).get('invite');
  if (q && q.trim()) return q.trim();
  const path = window.location.pathname.replace(/\/+$/, '');
  const m = path.match(/^\/(?:join|j|onboard)\/([^/]+)$/i);
  return m?.[1] ? decodeURIComponent(m[1]) : null;
}
