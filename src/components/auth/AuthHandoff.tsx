import React, { useEffect, useRef, useState } from 'react';
import { LoaderCircle, ShieldAlert, ShieldCheck } from 'lucide-react';
import { consumeAuthHandoff } from '../../auth/api';
import type { AuthSession } from '../../auth/session';
import { usePrefs } from '../../i18n/PrefsContext';
import { SOUQ_POINT_BRAND } from '../../brand/souqPointBrand';

type AuthHandoffProps = {
  onSuccess: (session: AuthSession) => void;
};

/**
 * Platform landing for souq-point.com OTP handoff.
 * One-time code → Sanctum/lite session → /admin (never stores token on marketing domain).
 */
export const AuthHandoff: React.FC<AuthHandoffProps> = ({ onSuccess }) => {
  const { locale } = usePrefs();
  const isAr = locale === 'ar';
  const [error, setError] = useState<string | null>(null);
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;

    const params = new URLSearchParams(window.location.search);
    const code = (params.get('code') || '').trim();
    if (!code) {
      setError(
        isAr
          ? 'رمز التحويل مفقود. أعد تسجيل الدخول من سوق بوينت.'
          : 'Missing handoff code. Sign in again from Souq Point.',
      );
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const session = await consumeAuthHandoff(code);
        if (cancelled) return;
        onSuccess(session);
      } catch (err) {
        if (cancelled) return;
        const msg =
          err instanceof Error
            ? err.message
            : isAr
              ? 'تعذّر إكمال التحويل الآمن.'
              : 'Could not complete secure handoff.';
        setError(msg);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isAr, onSuccess]);

  return (
    <div
      className="min-h-screen flex items-center justify-center px-4"
      style={{ background: 'var(--surface, #f4f7f8)', fontFamily: 'var(--font-ui, inherit)' }}
      dir={isAr ? 'rtl' : 'ltr'}
    >
      <div
        className="w-full max-w-md rounded-2xl border p-8 text-center shadow-sm"
        style={{ background: 'var(--surface, #fff)', borderColor: 'var(--border, #d7e2e5)' }}
      >
        <img
          src={SOUQ_POINT_BRAND.logoUrl}
          alt={isAr ? SOUQ_POINT_BRAND.nameAr : SOUQ_POINT_BRAND.nameEn}
          className="mx-auto mb-5 h-12 w-auto object-contain"
        />
        {error ? (
          <>
            <ShieldAlert className="mx-auto mb-3 text-rose-500" size={36} />
            <h1 className="text-lg font-bold" style={{ color: 'var(--text, #0b2a30)' }}>
              {isAr ? 'فشل التحويل الآمن' : 'Secure handoff failed'}
            </h1>
            <p className="mt-2 text-sm" style={{ color: 'var(--muted, #5a7178)' }}>
              {error}
            </p>
            <a
              href={`${SOUQ_POINT_BRAND.domain}/login`}
              className="unity-btn-primary mt-6 inline-flex items-center justify-center rounded-xl px-5 py-2.5 text-sm font-semibold text-white"
            >
              {isAr ? 'العودة لتسجيل الدخول' : 'Back to login'}
            </a>
          </>
        ) : (
          <>
            <ShieldCheck className="mx-auto mb-3" style={{ color: 'var(--accent, #0d9488)' }} size={36} />
            <h1 className="text-lg font-bold" style={{ color: 'var(--text, #0b2a30)' }}>
              {isAr ? 'جاري فتح لوحة التحكم…' : 'Opening your dashboard…'}
            </h1>
            <p className="mt-2 text-sm" style={{ color: 'var(--muted, #5a7178)' }}>
              {isAr
                ? 'تحقق آمن مكتمل — يتم تحميل حسابك الحقيقي الآن.'
                : 'Secure verification complete — loading your real account.'}
            </p>
            <LoaderCircle
              className="mx-auto mt-6 animate-spin"
              style={{ color: 'var(--accent, #0d9488)' }}
              size={28}
            />
          </>
        )}
      </div>
    </div>
  );
};
