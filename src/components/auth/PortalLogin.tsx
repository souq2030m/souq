import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Clock,
  KeyRound,
  Layers,
  Lock,
  Mail,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Store,
} from 'lucide-react';
import type { AuthPortal, AuthSession } from '../../auth/session';
import {
  assertStoreLoginEmailAllowed,
  isMasterLoginEmail,
  loginWithEmailOtp,
  lookupStoreLoginEmail,
  normalizeClerkDevLoginEmail,
  requestOtp,
  resolveStoreIdFromLoginParam,
} from '../../auth/api';
import { hydrateStoreLoginEmailAccess } from '../../auth/storeEmailAccess';
import { resolveTenantSlugFromHostname } from '../../auth/storeTenantSlug';
import { isApiEnabled, apiFetch } from '../../api/client';
import {
  getRateLimitStatus,
  recordFailedAttempt,
  resetRateLimit,
  validateAuthInput,
  type RateLimitStatus,
} from '../../auth/security';
import { useToast } from '../common/ToastProvider';
import { localizeAuthApiMessage } from '../../utils/userFriendlyError';
import { PrefsSwitcher } from '../common/PrefsSwitcher';
import { usePrefs } from '../../i18n/PrefsContext';
import {
  DEFAULT_LOGIN_SIDE_IMAGE,
  isDefaultLoginSideImage,
  resolveLoginSideImageUrl,
} from '../../themes/settings/storeIdentity';
import { fetchLoginBranding } from '../../api/tenantApi';
import { absolutizeMediaUrl } from '../../utils/mediaUrl';
import { applyPortalHead } from '../../utils/portalHead';
import { SOUQ_POINT_BRAND } from '../../brand/souqPointBrand';

type PortalLoginProps = {
  portal: AuthPortal;
  onSuccess: (portal: AuthPortal, storeId?: string | null, session?: AuthSession | null) => void;
  onSwitchPortal: (portal: AuthPortal) => void;
  onForgotPassword?: () => void;
  /** Domain / App resolved store slug or id (giftshop → flowers) when URL has no ?store= */
  storeHint?: string | null;
};

type OtpStep = 'email' | 'otp';

const OTP_LOCK_SECONDS = 60;

function resolveLoginStoreParam(hint?: string | null): string {
  if (typeof window === 'undefined') return String(hint || '').toLowerCase().trim();
  const q = new URLSearchParams(window.location.search);
  const fromUrl = (q.get('store') || q.get('demo') || '').toLowerCase().trim();
  if (fromUrl) return fromUrl;
  const fromHint = String(hint || '').toLowerCase().trim();
  if (fromHint) return fromHint;
  // Lifetime: subdomain / dedicated host first — never host.includes('mieraf') → coffee
  return resolveTenantSlugFromHostname(window.location.hostname);
}

/**
 * Admin / Master login — Hostinger gateway email OTP + SMTP only.
 * Master Admin never uses Clerk (no password Clerk, no pk_ Dev keys on /master*).
 */
export const PortalLogin: React.FC<PortalLoginProps> = ({
  portal,
  onSuccess,
  storeHint = null,
}) => {
  const { toast } = useToast();
  const { theme, locale, dir, setLocale } = usePrefs();
  const isMaster = portal === 'master';
  const isAr = locale === 'ar';

  // Master login defaults to Arabic (KSA). Store login keeps merchant prefs unless already AR.
  // PrefsSwitcher can still switch EN for this session.
  useEffect(() => {
    if (!isMaster) return;
    try {
      const key = 'unityteck_master_login_ar_boot';
      if (sessionStorage.getItem(key) === '1') return;
      sessionStorage.setItem(key, '1');
    } catch {
      /* sessionStorage may be blocked */
    }
    if (locale !== 'ar') setLocale('ar');
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per browser session on master login
  }, [isMaster]);

  // Login has no session yet — still set Souq Master / Store Admin title (never coffee SEO leak).
  useEffect(() => {
    applyPortalHead(isMaster ? { portal: 'master' } : { portal: 'store', storeName: null });
  }, [isMaster, locale]);

  const storeParam = useMemo(() => resolveLoginStoreParam(storeHint), [storeHint]);
  const resolvedStoreId = useMemo(
    () => (isMaster ? null : resolveStoreIdFromLoginParam(storeParam)),
    [isMaster, storeParam],
  );
  const isCoffee = resolvedStoreId === 'store-coffee';
  const isBleco = resolvedStoreId === 'store-bleco';
  const isFlowers = resolvedStoreId === 'store-1';
  const isSouqDefault = resolvedStoreId === 'store-souq-default';
  const isAhadStore = resolvedStoreId === 'store-ahadstore';

  const [loginSideImageUrl, setLoginSideImageUrl] = useState(DEFAULT_LOGIN_SIDE_IMAGE);
  const [identifier, setIdentifier] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpStep, setOtpStep] = useState<OtpStep>('email');
  const [otpExpiresIn, setOtpExpiresIn] = useState(0);
  const [busy, setBusy] = useState(false);
  const verifyGenRef = useRef(0);
  const employeeOtpLocalRef = useRef(false);
  const [securityWarning, setSecurityWarning] = useState<string | null>(null);
  const [rateLimit, setRateLimit] = useState<RateLimitStatus>({
    isLocked: false,
    remainingSeconds: 0,
    attempts: 0,
    maxAttempts: 5,
  });

  useEffect(() => {
    let cancelled = false;
    const applyPlatformOrDefault = (storeUrl?: string) => {
      const local = String(storeUrl || '').trim();
      if (local && !isDefaultLoginSideImage(local)) {
        setLoginSideImageUrl(absolutizeMediaUrl(local, resolvedStoreId || undefined) || local);
        return;
      }
      void fetchLoginBranding()
        .then((brand) => {
          if (cancelled) return;
          const platformUrl = String(brand.loginSideImageUrl || '').trim();
          if (platformUrl && !isDefaultLoginSideImage(platformUrl)) {
            setLoginSideImageUrl(absolutizeMediaUrl(platformUrl) || platformUrl);
            return;
          }
          setLoginSideImageUrl(DEFAULT_LOGIN_SIDE_IMAGE);
        })
        .catch(() => {
          if (!cancelled) setLoginSideImageUrl(DEFAULT_LOGIN_SIDE_IMAGE);
        });
    };

    if (isMaster || !resolvedStoreId) {
      applyPlatformOrDefault();
      return () => {
        cancelled = true;
      };
    }
    applyPlatformOrDefault(resolveLoginSideImageUrl(resolvedStoreId));
    const onIdentity = (e: Event) => {
      const detail = (e as CustomEvent<{ storeId?: string }>).detail;
      if (detail?.storeId && detail.storeId !== resolvedStoreId) return;
      applyPlatformOrDefault(resolveLoginSideImageUrl(resolvedStoreId));
    };
    window.addEventListener('unityteck-theme-identity', onIdentity);
    return () => {
      cancelled = true;
      window.removeEventListener('unityteck-theme-identity', onIdentity);
    };
  }, [isMaster, resolvedStoreId]);

  // Login chrome stays generic — never show coffee / flowers / Bleco store brand names.
  const portalInfo = useMemo(() => {
    if (isMaster) {
      return {
        title: isAr ? 'سوق بوينت' : 'Souq Point',
        badge: isAr ? 'لوحة تحكم سوق بوينت' : 'Souq Point Control Plane',
        scopeNote: isAr
          ? 'صلاحيات الإشراف الشامل على جميع المتاجر والاشتراكات في المملكة'
          : 'Global master scope across all merchant stores and Saudi infrastructure',
      };
    }
    return {
      title: isAr ? 'بوابة المتاجر السعودية الموحدة' : 'Saudi Unified Merchants Portal',
      badge: isAr ? 'بوابة التاجر' : 'Merchant Portal',
      scopeNote: isAr
        ? 'كل تاجر يفتح لوحة تحكم مستقلة ومحمية بالكامل ومعزولة برقم متجره الخاص'
        : 'Every merchant accesses a strictly isolated session scoped to their store',
    };
  }, [isMaster, isAr]);

  const expectedLoginHint = useMemo(() => {
    if (isMaster) return 'souq2030m@gmail.com';
    if (isCoffee) return 'mieraf.sa8@gmail.com';
    if (isFlowers) return 'p4pakistan098@gmail.com';
    if (isBleco) return 'support@tanjeedmakkah.com';
    if (isSouqDefault) return 'default@souq.mieraf-ksa.com';
    if (isAhadStore) return 'ahadstore@mieraf-ksa.com';
    return '';
  }, [isMaster, isCoffee, isFlowers, isBleco, isSouqDefault, isAhadStore]);

  useEffect(() => {
    document.documentElement.setAttribute('data-portal', portal);
  }, [portal]);

  useEffect(() => {
    if (!isApiEnabled() || isMaster) return;
    let cancelled = false;
    void (async () => {
      try {
        const res = await apiFetch<{
          data?: Array<{
            id?: string;
            email?: string;
            ownerEmail?: string;
            owner_email?: string;
            login_email_active?: boolean | null;
            loginEmailActive?: boolean | null;
          }>;
        }>('/stores', { skipAuth: true, timeoutMs: 20_000 });
        if (cancelled || !Array.isArray(res?.data)) return;
        hydrateStoreLoginEmailAccess(
          res.data.map((s) => ({
            id: String(s.id || ''),
            email: s.email || s.ownerEmail || s.owner_email || '',
            ownerEmail: s.ownerEmail || s.owner_email || s.email || '',
            loginEmailActive:
              typeof s.loginEmailActive === 'boolean'
                ? s.loginEmailActive
                : typeof s.login_email_active === 'boolean'
                  ? s.login_email_active
                  : null,
          })),
        );
      } catch {
        /* seeded DEMO emails still gate login */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isMaster]);

  useEffect(() => {
    setIdentifier('');
    setOtpCode('');
    setOtpStep('email');
    setSecurityWarning(null);
  }, [portal]);

  useEffect(() => {
    if (!rateLimit.isLocked || rateLimit.remainingSeconds <= 0) return;
    const interval = setInterval(() => {
      setRateLimit((prev) => {
        if (prev.remainingSeconds <= 1) {
          return { ...prev, isLocked: false, remainingSeconds: 0 };
        }
        return { ...prev, remainingSeconds: prev.remainingSeconds - 1 };
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [rateLimit.isLocked, rateLimit.remainingSeconds]);

  useEffect(() => {
    if (otpExpiresIn <= 0) return;
    const interval = setInterval(() => {
      setOtpExpiresIn((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [otpExpiresIn]);

  // HMR / remount can leave busy=true with a dead in-flight verify — never stick forever.
  useEffect(() => {
    if (!busy) return;
    const timer = window.setTimeout(() => {
      setBusy(false);
      toast(
        isAr
          ? 'انتهت مهلة التحقق. أعد طلب الرمز أو أعد المحاولة.'
          : 'Verification timed out. Request a new code or try again.',
        'error',
      );
    }, 95_000);
    return () => window.clearTimeout(timer);
  }, [busy, isAr, toast]);

  useEffect(() => {
    return () => {
      verifyGenRef.current += 1;
    };
  }, []);

  const handleIdentifierChange = (val: string) => {
    setIdentifier(val);
    const check = validateAuthInput(val, '000000');
    if (!check.isSecure) {
      setSecurityWarning(
        isAr
          ? check.messageAr || 'تم رصد نمط إدخال غير آمن'
          : check.messageEn || 'Insecure input pattern detected',
      );
    } else {
      setSecurityWarning(null);
      if (val.trim()) setRateLimit(getRateLimitStatus(val));
    }
  };

  const gateEmailForPortal = async (email: string): Promise<void> => {
    employeeOtpLocalRef.current = false;
    if (isMaster) {
      if (!isMasterLoginEmail(email)) {
        throw new Error(
          isAr
            ? 'لوحة الماستر تقبل فقط البريد الإلكتروني المسجّل لإدارة المنصة.'
            : 'Master portal accepts only the registered platform admin email.',
        );
      }
      return;
    }
    try {
      assertStoreLoginEmailAllowed(email, storeParam || null);
      employeeOtpLocalRef.current = Boolean(import.meta.env.DEV);
      return;
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      if (code === 'STORE_EMAIL_INACTIVE' || /inactive|غير نشط/i.test(code)) {
        throw new Error(
          isAr
            ? 'بريد الدخول لهذا المتجر غير نشط حالياً. يرجى تفعيله من لوحة تحكم الماستر أدمن.'
            : 'This store login email is inactive. Ask Master Admin to activate it.',
        );
      }
      if (code === 'STORE_EMAIL_WRONG_STORE') {
        throw new Error(
          isAr
            ? expectedLoginHint
              ? `هذا البريد يتبع متجراً آخر. لهذا المتجر استخدم: ${expectedLoginHint}`
              : 'هذا البريد يتبع متجراً آخر. استخدم البريد المسجّل لهذا المتجر فقط.'
            : expectedLoginHint
              ? `This email belongs to another store. For this store use: ${expectedLoginHint}`
              : 'This email belongs to another store. Use only this store’s registered email.',
        );
      }
    }

    const storeId = resolvedStoreId || resolveStoreIdFromLoginParam(storeParam) || '';
    if (storeId) {
      try {
        const localDev = Boolean(import.meta.env.DEV);
        const look = await lookupStoreLoginEmail(email, storeId, localDev);
        const lookStore = String(look.store_id || storeId);
        if (look.exists && lookStore === storeId && look.active !== false) {
          if (String(look.member_status || '').toLowerCase() === 'suspended') {
            throw new Error(
              isAr
                ? 'حساب هذا الموظف موقوف. تواصل مع مالك المتجر.'
                : 'This employee account is suspended. Contact the store owner.',
            );
          }
          employeeOtpLocalRef.current = localDev;
          return;
        }
        if (look.exists && look.active === false) {
          throw new Error(
            isAr
              ? 'طلب التسجيل بانتظار موافقة الإدارة. بعد الموافقة سيصل رمز التحقق إلى بريدك.'
              : 'Registration is waiting for Master approval. After approval the OTP will arrive in your email.',
          );
        }
      } catch (lookErr) {
        if (lookErr instanceof Error && /موقوف|suspended|غير نشط|inactive/i.test(lookErr.message)) {
          throw lookErr;
        }
      }
    }

    throw new Error(
      isAr
        ? expectedLoginHint
          ? `هذا البريد غير مسجّل لهذا المتجر. استخدم بريد المالك أو بريد موظف مسجّل. بريد المالك: ${expectedLoginHint}`
          : 'هذا البريد غير مسجّل لهذا المتجر. استخدم بريد المالك أو بريد موظف مسجّل في الموظفين.'
        : expectedLoginHint
          ? `This email is not registered for this store. Use the owner email or a registered employee email. Owner: ${expectedLoginHint}`
          : 'This email is not registered for this store. Use the owner email or a registered employee email.',
    );
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;

    const email = normalizeClerkDevLoginEmail(identifier.trim().toLowerCase());
    if (!email || !email.includes('@')) {
      toast(isAr ? 'يرجى إدخال بريد إلكتروني صحيح' : 'Please enter a valid email', 'error');
      return;
    }

    const secCheck = validateAuthInput(email, '000000');
    if (!secCheck.isSecure) {
      setSecurityWarning(
        isAr
          ? secCheck.messageAr || 'تم رصد إدخال غير آمن.'
          : secCheck.messageEn || 'Insecure input detected.',
      );
      toast(isAr ? 'تم حظر الإدخال لحماية النظام.' : 'Input blocked for protection.', 'error');
      return;
    }

    const currentRate = getRateLimitStatus(email);
    if (currentRate.isLocked) {
      setRateLimit(currentRate);
      toast(
        isAr
          ? `الحساب مؤمن مؤقتاً. انتظر${currentRate.remainingSeconds}ث`
          : `Account locked. Wait ${currentRate.remainingSeconds}s`,
        'error',
      );
      return;
    }

    try {
      await gateEmailForPortal(email);
    } catch (gateErr) {
      const msg =
        gateErr instanceof Error
          ? gateErr.message
          : isAr
            ? 'هذا البريد غير مسموح به لهذا المتجر.'
            : 'This email is not allowed for this store.';
      setSecurityWarning(msg);
      toast(msg, 'error');
      return;
    }

    if (!isApiEnabled()) {
      toast(
        isAr
          ? 'واجهة البرمجة غير مفعّلة — شغّل الخادم المحلي ثم أعد المحاولة.'
          : 'API is disabled — start the local API server and try again.',
        'error',
      );
      return;
    }

    setBusy(true);
    setSecurityWarning(null);
    try {
      await requestOtp(portal, email, 'login', resolvedStoreId, {
        localApi: employeeOtpLocalRef.current,
      });
      setOtpStep('otp');
      setOtpCode('');
      setOtpExpiresIn(OTP_LOCK_SECONDS);
      toast(
        isAr
          ? 'تم إرسال رمز التحقق إلى بريدك — تحقق من صندوق الوارد'
          : 'Verification code sent to your email — check your inbox',
        'success',
      );
    } catch (err) {
      const raw = err instanceof Error ? err.message : '';
      toast(
        localizeAuthApiMessage(raw, isAr ? 'ar' : 'en') ||
          (raw && ((isAr && /[\u0600-\u06FF]/.test(raw)) || (!isAr && !/[\u0600-\u06FF]/.test(raw)))
            ? raw
            : isAr
              ? 'فشل إرسال رمز التحقق إلى البريد'
              : 'Failed to send email verification code'),
        'error',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;

    const email = normalizeClerkDevLoginEmail(identifier.trim().toLowerCase());
    const code = otpCode.trim();
    if (code.length !== 6) {
      toast(isAr ? 'أدخل رمز التحقق المكون من 6 أرقام' : 'Enter the 6-digit code', 'error');
      return;
    }

    const gen = ++verifyGenRef.current;
    setBusy(true);
    try {
      await gateEmailForPortal(email);
      const session = await loginWithEmailOtp(portal, email, code, resolvedStoreId, {
        localApi: employeeOtpLocalRef.current,
      });
      if (gen !== verifyGenRef.current) return;
      resetRateLimit(email);
      try {
        localStorage.setItem('unityteck_last_login_email', email);
        sessionStorage.setItem('unityteck_just_logged_in', String(Date.now()));
      } catch {
        /* ignore */
      }
      toast(
        isMaster
          ? isAr
            ? 'مرحباً بك! تم تسجيل الدخول بنجاح.'
            : 'Welcome! Signed in successfully.'
          : isAr
            ? `تم تسجيل الدخول بنجاح ·${session.storeName ?? portalInfo.title}`
            : `Signed in successfully · ${session.storeName ?? portalInfo.title}`,
        'success',
      );
      onSuccess(session.portal, session.storeId, session);
    } catch (err) {
      if (gen !== verifyGenRef.current) return;
      const nextRate = recordFailedAttempt(email);
      setRateLimit(nextRate);
      const raw = err instanceof Error ? err.message : '';
      toast(
        localizeAuthApiMessage(raw, isAr ? 'ar' : 'en') ||
          (raw && ((isAr && /[\u0600-\u06FF]/.test(raw)) || (!isAr && !/[\u0600-\u06FF]/.test(raw)))
            ? raw
            : isAr
              ? 'رمز التحقق غير صحيح أو منتهٍ.'
              : 'Incorrect or expired verification code.'),
        'error',
      );
    } finally {
      if (gen === verifyGenRef.current) setBusy(false);
    }
  };

  return (
    <div
      dir={dir}
      lang={locale}
      data-theme={theme}
      data-portal={portal}
      className="portal-auth-shell min-h-screen flex flex-col relative overflow-hidden"
      style={{
        color: 'var(--text)',
        fontFamily: 'var(--font-ui)',
      }}
    >
      {/* Full-page hero image behind header + centered card */}
      <div
        className="portal-auth-full-bg"
        aria-hidden
        style={{ backgroundImage: `url(${loginSideImageUrl || DEFAULT_LOGIN_SIDE_IMAGE})` }}
      >
        <img
          src={loginSideImageUrl || DEFAULT_LOGIN_SIDE_IMAGE}
          alt=""
          className="portal-auth-full-bg-img"
          onError={(e) => {
            const img = e.currentTarget;
            const fallback = DEFAULT_LOGIN_SIDE_IMAGE;
            if (img.getAttribute('data-fallback') === '1') return;
            img.setAttribute('data-fallback', '1');
            img.src = fallback;
            const wrap = img.parentElement;
            if (wrap) wrap.style.backgroundImage = `url(${fallback})`;
            setLoginSideImageUrl(fallback);
          }}
        />
        <div className="portal-auth-full-bg-veil" />
      </div>

      <header
        className="portal-auth-glass-header relative z-20 shrink-0 px-3 sm:px-8 py-3 sm:py-3.5"
        style={{ color: 'var(--text)' }}
      >
        {/* One clean row on phone — no icon/text overlap */}
        <div className="flex items-center justify-between gap-2 sm:gap-4 w-full min-w-0">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div
              className={`portal-auth-brand-mark shrink-0 overflow-hidden flex items-center justify-center bg-transparent ${
                isMaster
                  ? 'h-9 sm:h-10 w-auto max-w-[160px] sm:max-w-[200px]'
                  : 'w-9 h-9 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl'
              }`}
              style={
                isMaster
                  ? undefined
                  : { color: 'var(--active-fg, #ffffff)', background: 'var(--portal-cta, var(--accent))' }
              }
              aria-hidden
            >
              {isMaster ? (
                <img
                  src={SOUQ_POINT_BRAND.logoUrl}
                  alt=""
                  className="h-full w-auto max-h-10 object-contain object-left bg-transparent"
                  decoding="async"
                />
              ) : (
                <Store className="w-4 h-4 sm:w-5 sm:h-5" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 min-w-0">
                <p
                  className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider leading-snug line-clamp-2 sm:truncate min-w-0"
                  style={{ color: 'var(--muted)' }}
                >
                  {isMaster
                    ? isAr
                      ? 'سوق بوينت'
                      : 'SOUQ POINT'
                    : isAr
                      ? 'سوق بوينت — منصة المتاجر السعودية'
                      : 'SOUQ POINT — SAUDI STORES'}
                </p>
                <span
                  className="portal-auth-chip hidden sm:inline-flex items-center gap-1 text-[9px] font-extrabold px-1.5 py-0.5 rounded-md shrink-0"
                  style={{ color: 'var(--accent)' }}
                >
                  {isAr ? 'تحقق بالبريد' : 'Email verification'}
                </span>
              </div>
              <p className="text-[13px] sm:text-sm font-extrabold truncate leading-tight mt-0.5" style={{ color: 'var(--text)' }}>
                {portalInfo.title}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div
              className="portal-auth-badge-pill flex items-center justify-center gap-1.5 w-9 h-9 sm:w-auto sm:h-auto sm:px-3.5 sm:py-1.5 rounded-full text-xs font-bold"
              style={{ background: 'var(--active-bg)', color: 'var(--active-fg)' }}
              title={portalInfo.badge}
            >
              {isMaster ? (
                <ShieldCheck className="w-4 h-4" aria-hidden />
              ) : (
                <Shield className="w-4 h-4" aria-hidden />
              )}
              <span className="hidden sm:inline">{portalInfo.badge}</span>
            </div>
            <PrefsSwitcher showCurrency={!isMaster} compact />
          </div>
        </div>

        <div className="mt-2 flex sm:hidden">
          <span
            className="portal-auth-chip inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded-md"
            style={{ color: 'var(--accent)' }}
          >
            {isAr ? 'تحقق بالبريد' : 'Email verification'}
          </span>
        </div>
      </header>

      <main
        className="portal-auth-glass-stage relative z-10 flex-1 flex items-center justify-center p-4 sm:p-8 lg:p-12 overflow-y-auto"
        style={{ color: 'var(--text)' }}
      >
          <div
            className="portal-auth-glass-card relative w-full max-w-[460px] p-6 sm:p-9 mx-auto"
            style={{ color: 'var(--text)' }}
          >
            <div className="flex items-start justify-between gap-3 mb-6">
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-full animate-pulse"
                    style={{ background: 'var(--accent)' }}
                  />
                  <p
                    className="text-[11px] font-black uppercase tracking-wider"
                    style={{ color: 'var(--accent)' }}
                  >
                    {isMaster
                      ? isAr
                        ? 'مشرف المنصة · مصادقة آمنة'
                        : 'SUPERADMIN · SECURE AUTH'
                      : isAr
                        ? 'مصادقة التاجر السحابية'
                        : 'MERCHANT CLOUD AUTH'}
                  </p>
                </div>
                <h2 className="text-xl sm:text-2xl font-black mt-1" style={{ color: 'var(--text)', fontFamily: 'var(--font-ui)' }}>
                  {isAr ? 'تسجيل الدخول الآمن' : 'Secure Sign-In'}
                </h2>
                <p className="text-xs mt-1" style={{ color: 'var(--muted)' }}>
                  {otpStep === 'email'
                    ? isMaster
                      ? isAr
                        ? 'أدخل البريد الإلكتروني المسجّل لإدارة المنصة فقط.'
                        : 'Enter only the registered platform admin email.'
                      : isAr
                        ? 'أدخل بريد مالك المتجر أو بريد موظف مسجّل لهذا المتجر — بريد متجر آخر لن يفتح تسجيل الدخول.'
                        : 'Enter the store owner email or a registered employee email for this store — another store’s email will not open login.'
                    : isAr
                      ? 'أدخل رمز التحقق المرسل إلى بريدك.'
                      : 'Enter the verification code sent to your email.'}
                </p>
              </div>
              <div
                className="portal-auth-brand-mark w-12 h-12 rounded-2xl flex items-center justify-center shrink-0"
                style={{ color: 'var(--active-fg, #ffffff)' }}
              >
                <Mail className="w-6 h-6" />
              </div>
            </div>

            {securityWarning && (
              <div
                className="mb-5 p-3.5 rounded-2xl border text-xs flex items-start gap-2.5"
                style={{ background: 'rgba(239, 68, 68, 0.1)', borderColor: 'rgba(239, 68, 68, 0.35)', color: '#EF4444' }}
              >
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">{isAr ? 'تنبيه أمان' : 'Security Alert'}</p>
                  <p className="mt-0.5">{securityWarning}</p>
                </div>
              </div>
            )}

            {rateLimit.isLocked && (
              <div className="mb-5 p-4 rounded-2xl border text-xs flex items-center justify-between gap-3 bg-red-500/10 border-red-500/30 text-red-600">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 animate-spin" />
                  <span className="font-bold">{isAr ? 'حظر مؤقت' : 'Temporarily locked'}</span>
                </div>
                <span className="font-black px-2.5 py-1 rounded-lg bg-red-500 text-white text-xs">{rateLimit.remainingSeconds}s</span>
              </div>
            )}

            {otpStep === 'email' ? (
              <form onSubmit={handleSendOtp} className="space-y-4" autoComplete="off">
                <div>
                  <label className="text-xs font-bold block mb-1.5">{isAr ? 'البريد الإلكتروني' : 'Email Address'}</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 absolute start-3.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--muted)' }} />
                    <input
                      type="email"
                      value={identifier}
                      onChange={(e) => handleIdentifierChange(e.target.value)}
                      placeholder={isAr ? 'البريد@مثال.com' : 'name@example.com'}
                      required
                      autoComplete="email"
                      className="portal-auth-input w-full ps-10 pe-3 py-3 text-sm rounded-2xl border outline-none font-medium"
                      style={{ color: 'var(--input-fg, var(--text))' }}
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busy || rateLimit.isLocked}
                  className="unity-btn-primary w-full py-3.5 rounded-2xl text-sm font-black flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {busy ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                      <span>{isAr ? 'جارٍ إرسال رمز التحقق...' : 'Sending verification code...'}</span>
                    </>
                  ) : (
                    <>
                      <Mail className="w-4 h-4" />
                      <span>{isAr ? 'إرسال رمز التحقق للبريد' : 'Send email code'}</span>
                      <ArrowRight className="w-4 h-4 rtl:rotate-180 ms-1" />
                    </>
                  )}
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-4" autoComplete="off">
                <div
                  className="p-3 rounded-2xl border text-xs flex items-center justify-between gap-2"
                  style={{ background: 'var(--hover-bg)', borderColor: 'var(--border)' }}
                >
                  <div className="min-w-0">
                    <p className="font-bold truncate">{identifier}</p>
                    <p style={{ color: 'var(--muted)' }}>
                      {otpExpiresIn > 0
                        ? isAr
                          ? `يمكنك تغيير البريد بعد 0:${String(otpExpiresIn).padStart(2, '0')}`
                          : `Change email after 0:${String(otpExpiresIn).padStart(2, '0')}`
                        : isAr
                          ? 'يمكنك الآن تغيير البريد أو إعادة الإرسال'
                          : 'You can change email or resend now'}
                    </p>
                  </div>
                  {otpExpiresIn <= 0 ? (
                    <button
                      type="button"
                      onClick={() => {
                        setOtpStep('email');
                        setOtpCode('');
                      }}
                      className="text-[11px] font-bold hover:underline shrink-0 cursor-pointer"
                      style={{ color: 'var(--accent)' }}
                    >
                      {isAr ? 'تغيير البريد' : 'Change email'}
                    </button>
                  ) : (
                    <span
                      className="portal-auth-chip text-[10px] font-bold shrink-0 px-2 py-1 rounded-lg"
                      style={{ color: 'var(--accent)' }}
                    >
                      {isAr ? `انتظر${otpExpiresIn}ث` : `Wait ${otpExpiresIn}s`}
                    </span>
                  )}
                </div>

                <div>
                  <label className="text-xs font-bold block mb-1.5">
                    {isAr ? 'رمز التحقق من البريد (6 أرقام)' : 'Email verification code (6 digits)'}
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 absolute start-3.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--muted)' }} />
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={6}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="••••••"
                      required
                      autoComplete="one-time-code"
                      className="portal-auth-input w-full ps-10 pe-3 py-3 text-sm rounded-2xl border outline-none font-black tracking-[0.35em] text-center"
                      style={{ color: 'var(--input-fg, var(--text))' }}
                    />
                  </div>
                  <p className="mt-2 text-[11px]" style={{ color: 'var(--muted)' }}>
                    {isAr
                      ? 'الرمز وصلك على بريدك. لا تشارك الرمز مع أي شخص.'
                      : 'The code was sent to your email. Do not share it with anyone.'}
                  </p>
                </div>

                <div className="flex items-center justify-end pt-1">
                  <button
                    type="button"
                    disabled={busy || otpExpiresIn > 0}
                    onClick={(e) => handleSendOtp(e as unknown as React.FormEvent)}
                    className="text-[11px] font-bold hover:underline cursor-pointer disabled:opacity-40"
                    style={{ color: 'var(--accent)' }}
                  >
                    {isAr ? 'إعادة إرسال' : 'Resend'}
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={busy || rateLimit.isLocked || otpCode.length !== 6}
                  className="unity-btn-primary w-full py-3.5 rounded-2xl text-sm font-black flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {busy ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                      <span>{isAr ? 'جارٍ التحقق من الرمز...' : 'Verifying code...'}</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-4 h-4" />
                      <span>{isAr ? 'تسجيل الدخول للمتجر' : 'Verify & Sign In'}</span>
                      <ArrowRight className="w-4 h-4 rtl:rotate-180 ms-1" />
                    </>
                  )}
                </button>
              </form>
            )}

            <div className="mt-6 pt-5 border-t text-center space-y-2.5" style={{ borderColor: 'var(--border)' }}>
              <div
                className="flex flex-wrap items-center justify-center gap-3 text-[11px] font-bold"
                style={{ color: 'var(--muted)' }}
              >
                <span className="flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                  {isAr ? 'رمز تحقق بالبريد' : 'Email verification'}
                </span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <Lock className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                  {isAr ? 'بدون حد شهري لرسائل البريد' : 'No monthly email cap'}
                </span>
              </div>
              <p className="text-[11px] leading-relaxed" style={{ color: 'var(--muted)' }}>
                {portalInfo.scopeNote}
              </p>
            </div>
          </div>
      </main>
    </div>
  );
};
