import React, { useEffect, useState } from 'react';
import { completeStorefrontSignIn } from '../../../auth/storefrontOtp';
import { getLaravelApiBase } from '../../../themes/souqSelia/services/apiClient';
import type { AuthUser } from '../../../themes/souqSelia/types/theme';
import { SOUQ_GOOGLE_CLIENT_ID, preloadCustomerGoogleScript, startCustomerGoogleSignIn, type GoogleUserProfile } from '../../../utils/googleRealAuth';

/** The server only accepts tokens issued to the platform client. */
const CLIENT = String(import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim() || SOUQ_GOOGLE_CLIENT_ID;
const MARK = [
  ['#4285F4', 'M23 12.3c0-.8-.1-1.5-.2-2.3H12v4.4h6.2a5.3 5.3 0 0 1-2.3 3.5v2.9h3.7c2.2-2 3.4-5 3.4-8.5z'],
  ['#34A853', 'M12 23.5c3.1 0 5.7-1 7.6-2.8l-3.7-2.9c-1 .7-2.3 1.1-3.9 1.1-3 0-5.5-2-6.4-4.7H1.8v3A11.5 11.5 0 0 0 12 23.5z'],
  ['#FBBC05', 'M5.6 14.2a6.9 6.9 0 0 1 0-4.4v-3H1.8a11.5 11.5 0 0 0 0 10.4z'],
  ['#EA4335', 'M12 5.1c1.7 0 3.2.6 4.4 1.7l3.3-3.3A11.5 11.5 0 0 0 1.8 6.8l3.8 3C6.5 7.1 9 5.1 12 5.1z'],
];

/** Opens a customer session for this store from a verified email code or Google token. */
export async function openCustomerSession(storeId: string, body: Record<string, string | undefined>, avatarUrl?: string): Promise<[string, AuthUser]> {
  const res = await fetch(`${getLaravelApiBase(storeId)}/storefront/customers`, {
    method: 'POST', signal: AbortSignal.timeout(30000),
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-Store-Id': storeId },
    body: JSON.stringify({ ...body, store_id: storeId, intent: 'upsert' }),
  });
  const { data, token, code } = await res.json();
  if (!res.ok || !data?.id || !token) throw Object.assign(new Error('rejected'), { code });
  completeStorefrontSignIn(storeId, token);
  return [`sf_${storeId}_${data.id}`, {
    id: String(data.id), name: data.name || body.name || '', email: data.email || body.email || '', phone: data.phone || '', city: data.city || '',
    avatarUrl, role: 'customer', loyaltyPoints: 0, createdAt: data.created_at || new Date().toISOString(),
  }];
}

/** Customer sign-in with Google. The server verifies the token before opening a session for this store. Without `storeId` (preview) no session is opened. */
export function GoogleSignIn({ storeId, ar, onDone }: { storeId: string; ar: boolean; onDone: (token: string, user: AuthUser) => void }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(preloadCustomerGoogleScript, []);
  const finish = async (g: GoogleUserProfile, token: string) => {
    if (!storeId) return onDone('', { id: 'preview', name: g.name || g.email, email: g.email, phone: '', city: '', avatarUrl: g.picture, role: 'customer', loyaltyPoints: 0, createdAt: '' });
    setBusy(true);
    try {
      onDone(...await openCustomerSession(storeId, { name: g.name || '', email: g.email, source: 'google', google_token: token }, g.picture));
    } catch { setFailed(true); } finally { setBusy(false); }
  };
  const start = () => {
    setFailed(false);
    preloadCustomerGoogleScript();
    startCustomerGoogleSignIn(CLIENT, { onSuccess: (g, token) => void finish(g, token), onError: () => setFailed(true) });
  };
  return (
    <div className="space-y-2">
      <button type="button" disabled={busy} aria-busy={busy} onClick={start}
        className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-3 rounded-full border border-[#dadce0] bg-white text-sm font-semibold text-[#3c4043] hover:bg-[#f6f7f8] disabled:opacity-50">
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>{MARK.map(([c, d]) => <path key={c} fill={c} d={d} />)}</svg>
        {ar ? 'المتابعة باستخدام جوجل' : 'Continue with Google'}
      </button>
      {failed && import.meta.env.DEV && location.hostname === '127.0.0.1' && <a className="block text-xs underline" href={location.href.replace('127.0.0.1', 'localhost')}>{ar ? 'افتح الصفحة على العنوان المحلي المسموح لدى جوجل' : 'Open this page on localhost, which Google allows'}</a>}
      {failed && <p role="alert" className="text-xs text-rose-600">{ar ? 'تعذر تسجيل الدخول بجوجل. حاول مرة أخرى أو استخدم بريدك الإلكتروني.' : 'Google sign-in did not finish. Try again or use your email.'}</p>}
    </div>
  );
}
