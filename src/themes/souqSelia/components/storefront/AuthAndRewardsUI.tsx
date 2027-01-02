import React, { memo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Award,
  Check,
  Copy,
  Gift,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  Sparkles,
  User,
  Wallet,
  X,
} from 'lucide-react';
import {
  AuthUser,
  CurrencyCode,
  Locale,
  LoyaltyWalletData,
  RealGiftCard,
  ThemeConfig,
} from '../../types/theme';
import { formatCurrency, formatNumerals } from '../../utils/formatters';
import { getLaravelApiBase } from '../../services/apiClient';
import type { PopupAlertVariant } from './LuxuryAlertPopups';
import {
  emailGuardMessage,
  guardStorefrontEmail,
} from '../../../../utils/emailGuard';
import { GoogleSignIn } from '../../../../components/storefront/auth/GoogleSignIn';
import {
  completeStorefrontSignIn,
  requestStorefrontCustomerOtp,
  storefrontOtpProof,
  verifyStorefrontCustomerOtp,
} from '../../../../auth/storefrontOtp';

/* ============================================================================
 * 1. STOREFRONT CUSTOMER SIGN IN / CREATE ACCOUNT MODAL (Live Hostinger MySQL)
 *    Creates / syncs real customer row in MySQL `customers` isolated per store_id.
 * ========================================================================== */
export const LuxuryAuthModal: React.FC<{
  open: boolean;
  storeId: string;
  onClose: () => void;
  locale: Locale;
  initialMode?: 'login' | 'register';
  reasonNotice?: string;
  onAuthSuccess: (token: string, user: AuthUser) => void;
  onNotify: (variant: PopupAlertVariant, title: string, message: string) => void;
}> = ({
  open,
  storeId,
  onClose,
  locale,
  initialMode = 'login',
  reasonNotice,
  onAuthSuccess,
  onNotify,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('+966 5');
  const [city, setCity] = useState('Riyadh');
  const [submitting, setSubmitting] = useState(false);
  const [otpStep, setOtpStep] = useState(false);
  const [otpCode, setOtpCode] = useState('');

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    const emailCheck = guardStorefrontEmail(email);
    if (!emailCheck.ok) {
      onNotify(
        'warning',
        locale === 'ar' ? 'البريد الإلكتروني' : 'Email',
        emailGuardMessage(emailCheck.code, locale === 'ar'),
      );
      return;
    }
    const cleanEmail = emailCheck.email;
    const cleanPhone = phone.trim();
    const cleanName = name.trim() || cleanEmail.split('@')[0] || 'Customer';
    const cleanCity = city.trim();
    if (cleanPhone.replace(/\D+/g, '').length < 8) {
      onNotify(
        'warning',
        locale === 'ar' ? 'أكمل البيانات' : 'Complete Details',
        locale === 'ar'
          ? 'يرجى إدخال رقم جوال صالح (8 أرقام على الأقل).'
          : 'Please enter a valid mobile number (at least 8 digits).',
      );
      return;
    }
    if (mode === 'register' && !cleanCity) {
      onNotify(
        'warning',
        locale === 'ar' ? 'المدينة مطلوبة' : 'City required',
        locale === 'ar' ? 'اختر مدينتك قبل إنشاء الحساب.' : 'Select your city before creating an account.',
      );
      return;
    }
    setSubmitting(true);
    try {
      if (!otpStep) {
        await requestStorefrontCustomerOtp(storeId, cleanEmail);
        setOtpStep(true);
        onNotify(
          'success',
          locale === 'ar' ? 'رمز التحقق' : 'Verification code',
          locale === 'ar'
            ? 'تم إرسال رمز التحقق إلى بريدك. راجع الوارد.'
            : 'Verification code sent to your email. Check the inbox.',
        );
        return;
      }
      await verifyStorefrontCustomerOtp(storeId, cleanEmail, otpCode);
      const apiBase = getLaravelApiBase(storeId);
      const resp = await fetch(`${apiBase}/storefront/customers`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'X-Store-Id': storeId,
        },
        body: JSON.stringify({
          store_id: storeId,
          name: cleanName,
          email: cleanEmail,
          phone: cleanPhone,
          city: cleanCity || undefined,
          country: 'Saudi Arabia',
          source: 'email',
          proof: storefrontOtpProof(storeId, cleanEmail),
          intent: mode === 'login' ? 'login' : 'register',
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        data?: {
          id?: string;
          name?: string;
          email?: string;
          phone?: string;
          city?: string;
          created_at?: string;
        };
        message?: string;
        code?: string;
        existing?: boolean;
        token?: string;
      };
      if (!resp.ok) {
        if (data.code === 'ALREADY_EXISTS' || resp.status === 409) {
          onNotify(
            'warning',
            locale === 'ar' ? 'الحساب مسجّل مسبقاً' : 'Already registered',
            locale === 'ar'
              ? 'هذا البريد مسجّل مسبقاً. استخدم تبويب تسجيل الدخول.'
              : 'This email is already registered. Please use the Sign In tab.',
          );
          setMode('login');
          return;
        }
        if (data.code === 'NOT_FOUND' || resp.status === 404) {
          onNotify(
            'warning',
            locale === 'ar' ? 'لا يوجد حساب' : 'No account found',
            locale === 'ar'
              ? 'لم نجد حساباً بهذا البريد. أنشئ حساباً جديداً أولاً.'
              : 'No account found for this email. Please create an account first.',
          );
          setMode('register');
          return;
        }
        const msg =
          data.code === 'EMAIL_DISPOSABLE'
            ? emailGuardMessage('DISPOSABLE', locale === 'ar')
            : data.code === 'EMAIL_FORMAT'
              ? emailGuardMessage('FORMAT', locale === 'ar')
              : data.message ||
                (locale === 'ar' ? 'تحقق من البيانات المدخلة.' : 'Please check your details.');
        onNotify(
          'error',
          locale === 'ar' ? 'تعذر المصادقة' : 'Authentication Failed',
          msg,
        );
        return;
      }
      if (!data.data?.id) {
        onNotify(
          'error',
          locale === 'ar' ? 'تعذر المصادقة' : 'Authentication Failed',
          locale === 'ar' ? 'تحقق من البيانات المدخلة.' : 'Please check your details.',
        );
        return;
      }
      const row = data.data;
      completeStorefrontSignIn(storeId, data.token);
      const user: AuthUser = {
        id: String(row.id),
        name: String(row.name || cleanName),
        email: String(row.email || cleanEmail),
        phone: String(row.phone || cleanPhone),
        city: String(row.city || cleanCity || ''),
        role: 'customer',
        loyaltyPoints: 0,
        createdAt: String(row.created_at || new Date().toISOString()),
      };

      const sessionToken = `sf_${storeId}_${user.id}`;

      onAuthSuccess(sessionToken, user);
      onNotify(
        'success',
        mode === 'register'
          ? locale === 'ar'
            ? 'تم إنشاء حسابك بنجاح'
            : 'Account Created & Signed In'
          : locale === 'ar'
            ? 'تم تسجيل الدخول بنجاح'
            : 'Signed In Successfully',
        locale === 'ar'
          ? `مرحباً ${user.name} — حسابك وطلباتك محفوظة الآن في قاعدة البيانات.`
          : `Welcome ${user.name} — your account, orders & tracking are now synced.`,
      );
      onClose();
    } catch (err) {
      onNotify(
        'error',
        locale === 'ar' ? 'تعذر التحقق' : 'Verification failed',
        err instanceof Error && err.message
          ? err.message
          : locale === 'ar'
            ? 'تعذر الوصول للخادم. يرجى المحاولة مجدداً.'
            : 'Unable to reach the store server. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[65] flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={locale === 'ar' ? 'تسجيل الدخول الآمن' : 'Secure Sign In'}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="w-full max-w-md max-h-[94dvh] overflow-y-auto rounded-[26px] border border-[var(--theme-border)] bg-[var(--theme-header-bg)] text-[var(--theme-text)] shadow-2xl"
      >
        {/* Top Security Header */}
        <div className="relative bg-gradient-to-br from-[#2B1722] via-[var(--theme-primary)] to-[#432334] px-6 py-5 text-white">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute top-4 end-4 inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>

          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[10.5px] font-semibold mb-2.5">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
            <span>
              {locale === 'ar' ? 'حماية مشفرة عالية الأمان' : 'High-Security Verified Account'}
            </span>
          </div>
          <h2 className="font-theme-display text-2xl font-semibold">
            {mode === 'login'
              ? locale === 'ar'
                ? 'تسجيل الدخول الآمن'
                : 'Sign In to Order'
              : locale === 'ar'
                ? 'إنشاء حساب عميل جديد'
                : 'Create Secure Account'}
          </h2>
          <p className="mt-1 text-xs text-white/80">
            {reasonNotice ||
              (locale === 'ar'
                ? 'لا يمكن إتمام أي طلب بدون تسجيل دخول موثّق لحماية مدفوعاتك ونقاط الولاء.'
                : 'Verified sign-in is required before placing orders to protect payments, gift cards & loyalty rewards.')}
          </p>
        </div>

        {/* Mode Tabs */}
        <div className="px-6 pt-5">
          <div className="grid grid-cols-2 rounded-xl bg-[var(--theme-bg-secondary)] p-1">
            {(
              [
                { id: 'login', en: 'Sign In', ar: 'تسجيل الدخول' },
                { id: 'register', en: 'Create Account', ar: 'حساب جديد' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setMode(t.id)}
                className={`rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  mode === t.id
                    ? 'bg-[var(--theme-primary)] text-white shadow-xs'
                    : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
                }`}
              >
                {locale === 'ar' ? t.ar : t.en}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-3.5">
          <GoogleSignIn storeId={storeId} ar={locale === 'ar'} onDone={(token, user) => { onAuthSuccess(token, user); onClose(); }} />
          {mode === 'register' && (
            <>
              <div>
                <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1">
                  {locale === 'ar' ? 'الاسم الكامل' : 'Full Name'}
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute top-1/2 start-3 -translate-y-1/2 h-4 w-4 text-[var(--theme-text-muted)]" />
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={locale === 'ar' ? 'مثال: فيصل العتيبي' : 'e.g. Faisal Al-Otaibi'}
                    className="w-full rounded-xl border border-[var(--theme-border)] bg-transparent ps-9 pe-3 py-2.5 text-xs focus:border-[var(--theme-primary)] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1">
                  {locale === 'ar' ? 'المدينة / الموقع' : 'City / Location'}
                </label>
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full rounded-xl border border-[var(--theme-border)] bg-[var(--theme-header-bg)] px-3 py-2.5 text-xs focus:border-[var(--theme-primary)] focus:outline-none"
                >
                  <option value="Riyadh">{locale === 'ar' ? 'الرياض' : 'Riyadh'}</option>
                  <option value="Jeddah">{locale === 'ar' ? 'جدة' : 'Jeddah'}</option>
                  <option value="Makkah">{locale === 'ar' ? 'مكة المكرمة' : 'Makkah'}</option>
                  <option value="Dammam">{locale === 'ar' ? 'الدمام' : 'Dammam'}</option>
                  <option value="Al-Khobar">{locale === 'ar' ? 'الخبر' : 'Al-Khobar'}</option>
                  <option value="Madinah">{locale === 'ar' ? 'المدينة المنورة' : 'Madinah'}</option>
                </select>
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1">
              {locale === 'ar' ? 'رقم الجوال السعودي / الخليجي' : 'Saudi / GCC Mobile'}
            </label>
            <div className="relative">
              <Phone className="pointer-events-none absolute top-1/2 start-3 -translate-y-1/2 h-4 w-4 text-[var(--theme-text-muted)]" />
              <input
                type="tel"
                required
                minLength={8}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+966 55 123 4567"
                className="w-full rounded-xl border border-[var(--theme-border)] bg-transparent ps-9 pe-3 py-2.5 text-xs font-theme-mono focus:border-[var(--theme-primary)] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1">
              {locale === 'ar' ? 'البريد الإلكتروني' : 'Email Address'}
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute top-1/2 start-3 -translate-y-1/2 h-4 w-4 text-[var(--theme-text-muted)]" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full rounded-xl border border-[var(--theme-border)] bg-transparent ps-9 pe-3 py-2.5 text-xs focus:border-[var(--theme-primary)] focus:outline-none"
              />
            </div>
          </div>

          {otpStep ? (
            <div>
              <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1">
                {locale === 'ar' ? 'رمز التحقق من البريد' : 'Email verification code'}
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D+/g, '').slice(0, 6))}
                placeholder="••••••"
                className="w-full rounded-xl border border-[var(--theme-border)] bg-transparent px-3 py-2.5 text-center text-base font-theme-mono tracking-widest focus:border-[var(--theme-primary)] focus:outline-none"
                dir="ltr"
                autoFocus
              />
              <button
                type="button"
                onClick={() => {
                  setOtpStep(false);
                  setOtpCode('');
                }}
                className="mt-2 text-[11px] text-[var(--theme-text-muted)] hover:underline cursor-pointer"
              >
                {locale === 'ar' ? 'تعديل البيانات' : 'Edit details'}
              </button>
            </div>
          ) : null}

          <p className="text-[11px] text-[var(--theme-text-muted)] leading-relaxed rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg-secondary)]/50 px-3 py-2">
            {locale === 'ar'
              ? 'رمز التحقق يصلك على بريدك. البريد المؤقت مرفوض.'
              : 'A verification code is sent to your email. Temporary emails are rejected.'}
          </p>

          <button
            type="submit"
            disabled={submitting}
            className="mt-2 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-[var(--theme-primary)] text-xs font-semibold text-white shadow-md hover:brightness-110 disabled:opacity-50 cursor-pointer"
          >
            <Lock className="h-4 w-4" aria-hidden="true" />
            <span>
              {submitting
                ? locale === 'ar'
                  ? 'جارٍ التحقق الآمن...'
                  : 'Verifying securely...'
                : otpStep
                  ? locale === 'ar'
                    ? 'تأكيد الرمز'
                    : 'Verify code'
                  : locale === 'ar'
                    ? 'إرسال رمز التحقق'
                    : 'Send verification code'}
            </span>
          </button>
        </form>
      </motion.div>
    </div>
  );
};

/* ============================================================================
 * 2. REAL GIFT CARDS & LOYALTY POINTS HUB (Database-Persisted, Zero Dummy Data)
 * ========================================================================== */
export const GiftCardsAndLoyaltySection: React.FC<{
  config: ThemeConfig;
  locale: Locale;
  currency: CurrencyCode;
  isMobilePreview: boolean;
  authUser: AuthUser | null;
  authToken: string | null;
  loyaltyWallet: LoyaltyWalletData | null;
  myGiftCards: RealGiftCard[];
  onRequireLogin: (reason?: string) => void;
  onGiftCardCreated: (card: RealGiftCard) => void;
  onApplyGiftCardToCheckout: (code: string) => void;
  onNotify: (variant: PopupAlertVariant, title: string, message: string) => void;
}> = memo(function GiftCardsAndLoyaltySection({
  config,
  locale,
  currency,
  isMobilePreview,
  authUser,
  authToken,
  loyaltyWallet,
  myGiftCards,
  onRequireLogin,
  onGiftCardCreated,
  onApplyGiftCardToCheckout,
  onNotify,
}) {
  const { general } = config;
  const [amountSar, setAmountSar] = useState(500);
  const [recipientName, setRecipientName] = useState('');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [message, setMessage] = useState('');
  const [issuing, setIssuing] = useState(false);

  const [lookupCode, setLookupCode] = useState('');
  const [lookupResult, setLookupResult] = useState<{
    code: string;
    remainingBalanceSar: number;
    recipientName: string;
  } | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const handleIssueGiftCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authUser || !authToken) {
      onNotify(
        'error',
        locale === 'ar' ? 'تسجيل الدخول مطلوب' : 'Sign In Required',
        locale === 'ar'
          ? 'يرجى تسجيل الدخول أولاً لإصدار بطاقة إهداء حقيقية موثّقة.'
          : 'Please sign in first to issue a verified digital gift card.'
      );
      onRequireLogin(
        locale === 'ar'
          ? 'سجّلي الدخول لإصدار بطاقات الإهداء الفاخرة'
          : 'Sign in to issue verified luxury digital gift cards.'
      );
      return;
    }

    setIssuing(true);
    try {
      const resp = await fetch('/api/gift-cards/purchase', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          amountSar,
          recipientName: recipientName.trim(),
          recipientEmail: recipientEmail.trim(),
          message: message.trim(),
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.giftCard) {
        onNotify(
          'error',
          locale === 'ar' ? 'تعذر إصدار البطاقة' : 'Gift Card Error',
          locale === 'ar' ? data.errorAr || data.error : data.error || 'Could not issue gift card.'
        );
        return;
      }

      onGiftCardCreated(data.giftCard);
      setRecipientName('');
      setRecipientEmail('');
      setMessage('');
      onNotify(
        'success',
        locale === 'ar' ? 'تم إصدار بطاقة الإهداء الحقيقية' : 'Real Gift Card Issued!',
        locale === 'ar'
          ? `الكود ${data.giftCard.code} برصيد ${formatCurrency(data.giftCard.remainingBalanceSar, currency, locale, general.useArabicNumerals)} جاهز للاستخدام في الدفع.`
          : `Code ${data.giftCard.code} with ${formatCurrency(data.giftCard.remainingBalanceSar, currency, locale, general.useArabicNumerals)} is live & ready at checkout.`
      );
    } catch {
      onNotify(
        'error',
        locale === 'ar' ? 'خطأ اتصال' : 'Network Error',
        locale === 'ar' ? 'تعذر الاتصال بالخادم.' : 'Could not reach the server.'
      );
    } finally {
      setIssuing(false);
    }
  };

  const handleCheckGiftCard = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = lookupCode.trim().toUpperCase();
    if (!code) return;
    try {
      const resp = await fetch('/api/gift-cards/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        setLookupResult(null);
        onNotify(
          resp.status === 422 ? 'warning' : 'error',
          locale === 'ar' ? 'فحص بطاقة الإهداء' : 'Gift Card Status',
          locale === 'ar' ? data.errorAr || data.error : data.error
        );
        return;
      }
      setLookupResult({
        code: data.code,
        remainingBalanceSar: data.remainingBalanceSar,
        recipientName: data.recipientName,
      });
      onNotify(
        'success',
        locale === 'ar' ? 'بطاقة إهداء صالحة' : 'Valid Gift Card',
        locale === 'ar'
          ? `الرصيد المتبقي: ${formatCurrency(data.remainingBalanceSar, currency, locale, general.useArabicNumerals)}`
          : `Available balance: ${formatCurrency(data.remainingBalanceSar, currency, locale, general.useArabicNumerals)}`
      );
    } catch {
      onNotify('error', 'Error', 'Failed to verify gift card.');
    }
  };

  const copyCode = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCode(code);
    window.setTimeout(() => setCopiedCode(null), 1800);
    onNotify(
      'success',
      locale === 'ar' ? 'تم النسخ' : 'Copied',
      locale === 'ar' ? `تم نسخ الكود ${code}` : `Copied gift card code ${code}`
    );
  };

  return (
    <section
      id="rewards-giftcards"
      aria-labelledby="rewards-heading"
      className="perf-section w-full bg-[var(--theme-bg-secondary)]/55 py-12 sm:py-16 border-b border-[var(--theme-border)]"
    >
      <div className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8">
        <div className="mb-7">
          <div className="flex items-center gap-2 text-xs font-semibold tracking-[0.14em] uppercase text-[var(--theme-primary)] mb-1.5">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>
              {locale === 'ar' ? 'بطاقات الإهداء ونقاط الولاء الحقيقية' : 'Real Digital Gift Cards & Loyalty Rewards'}
            </span>
          </div>
          <h2
            id="rewards-heading"
            className="font-theme-display text-2xl sm:text-4xl font-semibold text-[var(--theme-text)]"
          >
            {locale === 'ar'
              ? `بطاقات الإهداء ونقاط الولاء — ${config.identity.storeName.ar || config.identity.storeName.en}`
              : `Gift cards & loyalty — ${config.identity.storeName.en || config.identity.storeName.ar}`}
          </h2>
        </div>

        <div
          className={`grid grid-cols-1 ${
            isMobilePreview ? 'gap-5' : 'lg:grid-cols-12 gap-6'
          }`}
        >
          {/* Left: Real Digital Gift Card Studio */}
          <div
            className={`${
              isMobilePreview ? '' : 'lg:col-span-7'
            } rounded-[24px] border border-[var(--theme-border)] bg-[var(--theme-header-bg)] p-5 sm:p-7 shadow-[0_18px_46px_-28px_rgba(36,22,26,0.2)]`}
          >
            <div className="flex items-center gap-3 mb-4">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--theme-primary)]/12 text-[var(--theme-primary)]">
                <Gift className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h3 className="font-theme-display text-xl sm:text-2xl font-semibold text-[var(--theme-text)]">
                  {locale === 'ar' ? 'إصدار بطاقة إهداء إلكترونية حقيقية' : 'Issue a Real Digital Gift Card'}
                </h3>
                <p className="text-xs text-[var(--theme-text-muted)]">
                  {locale === 'ar'
                    ? 'تُحفظ فوراً في قاعدة البيانات برمز مشفّر وتُخصم تلقائياً عند الدفع.'
                    : 'Saved live in database with a cryptographic code and redeemed automatically at checkout.'}
                </p>
              </div>
            </div>

            <form onSubmit={handleIssueGiftCard} className="space-y-3.5">
              {/* Amount Pills */}
              <div className="flex flex-wrap gap-2">
                {[250, 500, 1000, 2000].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setAmountSar(val)}
                    className={`rounded-xl border px-3.5 py-2 font-theme-mono text-xs font-bold transition-colors cursor-pointer ${
                      amountSar === val
                        ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)] text-white shadow-xs'
                        : 'border-[var(--theme-border)] bg-[var(--theme-bg-secondary)]/50 text-[var(--theme-text)] hover:border-[var(--theme-primary)]'
                    }`}
                  >
                    {formatCurrency(val, currency, locale, general.useArabicNumerals)}
                  </button>
                ))}
              </div>

              <div className={`grid grid-cols-1 ${isMobilePreview ? 'gap-3' : 'sm:grid-cols-2 gap-3'}`}>
                <input
                  type="text"
                  required
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  placeholder={locale === 'ar' ? 'اسم المستلم' : 'Recipient Full Name'}
                  className="w-full rounded-xl border border-[var(--theme-border)] bg-transparent px-3.5 py-2.5 text-xs focus:border-[var(--theme-primary)] focus:outline-none"
                />
                <input
                  type="email"
                  required
                  value={recipientEmail}
                  onChange={(e) => setRecipientEmail(e.target.value)}
                  placeholder={locale === 'ar' ? 'بريد المستلم الإلكتروني' : 'Recipient Email'}
                  className="w-full rounded-xl border border-[var(--theme-border)] bg-transparent px-3.5 py-2.5 text-xs focus:border-[var(--theme-primary)] focus:outline-none"
                />
              </div>

              <input
                type="text"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={
                  locale === 'ar'
                    ? 'رسالة إهداء شخصية (اختياري)...'
                    : 'Personal luxury gift note (optional)...'
                }
                className="w-full rounded-xl border border-[var(--theme-border)] bg-transparent px-3.5 py-2.5 text-xs focus:border-[var(--theme-primary)] focus:outline-none"
              />

              <button
                type="submit"
                disabled={issuing}
                className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-[var(--theme-primary)] px-6 text-xs font-semibold text-white shadow-md hover:brightness-110 disabled:opacity-50 cursor-pointer"
              >
                <Gift className="h-4 w-4" aria-hidden="true" />
                <span>
                  {issuing
                    ? locale === 'ar'
                      ? 'جارٍ الإصدار...'
                      : 'Issuing...'
                    : locale === 'ar'
                      ? `إصدار بطاقة بقيمة ${formatCurrency(amountSar, currency, locale, general.useArabicNumerals)}`
                      : `Issue ${formatCurrency(amountSar, currency, locale, general.useArabicNumerals)} Gift Card`}
                </span>
              </button>
            </form>

            {/* Balance Checker */}
            <form
              onSubmit={handleCheckGiftCard}
              className="mt-5 pt-4 border-t border-[var(--theme-border)] flex flex-wrap gap-2"
            >
              <input
                type="text"
                value={lookupCode}
                onChange={(e) => setLookupCode(e.target.value)}
                placeholder={locale === 'ar' ? 'افحص رصيد بطاقة (SLIA-...)' : 'Check gift card balance (SLIA-...)'}
                className="flex-1 min-w-[170px] rounded-xl border border-[var(--theme-border)] bg-transparent px-3.5 py-2 font-theme-mono text-xs uppercase focus:border-[var(--theme-primary)] focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-xl border border-[var(--theme-primary)] px-4 py-2 text-xs font-semibold text-[var(--theme-primary)] hover:bg-[var(--theme-primary)] hover:text-white transition-colors cursor-pointer"
              >
                {locale === 'ar' ? 'تحقق من الرصيد' : 'Check Balance'}
              </button>
            </form>

            <AnimatePresence>
              {lookupResult && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/8 px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <span className="font-theme-mono font-bold text-emerald-700 dark:text-emerald-300">
                      {lookupResult.code}
                    </span>{' '}
                    ·{' '}
                    <span className="font-semibold">
                      {formatCurrency(lookupResult.remainingBalanceSar, currency, locale, general.useArabicNumerals)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onApplyGiftCardToCheckout(lookupResult.code)}
                    className="rounded-full bg-emerald-600 px-3 py-1 text-[11px] font-semibold text-white cursor-pointer"
                  >
                    {locale === 'ar' ? 'استخدمها في الدفع' : 'Use at Checkout'}
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            {/* User's Issued Gift Cards */}
            {myGiftCards.length > 0 && (
              <div className="mt-4 pt-3 border-t border-[var(--theme-border)] space-y-2">
                <p className="text-[11px] font-semibold text-[var(--theme-text-muted)]">
                  {locale === 'ar' ? 'بطاقاتك الصادرة:' : 'Your Issued Gift Cards:'}
                </p>
                {myGiftCards.slice(0, 3).map((card) => (
                  <div
                    key={card.code}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg-secondary)]/60 px-3 py-2 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-theme-mono font-bold text-[var(--theme-primary)]">
                        {card.code}
                      </span>
                      <span className="text-[11px] text-[var(--theme-text-muted)] truncate">
                        → {card.recipientName}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-theme-mono font-bold tabular-nums">
                        {formatCurrency(card.remainingBalanceSar, currency, locale, general.useArabicNumerals)}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyCode(card.code)}
                        aria-label="Copy code"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--theme-border)] hover:bg-[var(--theme-header-bg)] cursor-pointer"
                      >
                        {copiedCode === card.code ? (
                          <Check className="h-3.5 w-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right: Real Loyalty Points Wallet */}
          <div
            className={`${
              isMobilePreview ? '' : 'lg:col-span-5'
            } flex flex-col justify-between rounded-[24px] border border-[var(--theme-border)] bg-gradient-to-br from-[#2B1722] via-[var(--theme-primary)] to-[#3E2030] p-6 sm:p-7 text-white shadow-[0_22px_50px_-28px_rgba(36,22,26,0.45)]`}
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-5">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold">
                  <Award className="h-3.5 w-3.5 text-[#F7D794]" aria-hidden="true" />
                  <span>
                    {locale === 'ar'
                      ? `ولاء ${config.identity.storeName.ar || config.identity.storeName.en}`
                      : `${config.identity.storeName.en || config.identity.storeName.ar} loyalty`}
                  </span>
                </span>
                <Wallet className="h-5 w-5 text-[#F7D794]" aria-hidden="true" />
              </div>

              {authUser ? (
                <>
                  <p className="text-xs text-white/75">{authUser.name}</p>
                  <div className="mt-2 flex items-baseline gap-2.5">
                    <span className="font-theme-mono text-4xl sm:text-5xl font-bold tabular-nums text-[#F7D794]">
                      {formatNumerals(loyaltyWallet?.points ?? authUser.loyaltyPoints, general.useArabicNumerals)}
                    </span>
                    <span className="text-xs font-semibold uppercase tracking-wider text-white/80">
                      {locale === 'ar' ? 'نقطة حقيقية' : 'Real Points'}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-white/80">
                    {locale === 'ar'
                      ? `القيمة القابلة للاستبدال الآن: ${formatCurrency(loyaltyWallet?.sarValue ?? Math.floor(authUser.loyaltyPoints / 10), currency, locale, general.useArabicNumerals)}`
                      : `Redeemable checkout value: ${formatCurrency(loyaltyWallet?.sarValue ?? Math.floor(authUser.loyaltyPoints / 10), currency, locale, general.useArabicNumerals)}`}
                  </p>

                  {/* Real Ledger History */}
                  <div className="mt-5 space-y-2 border-t border-white/15 pt-4">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-white/70">
                      {locale === 'ar' ? 'سجل النقاط الحقيقي' : 'Verified Points Ledger'}
                    </p>
                    {loyaltyWallet && loyaltyWallet.ledger.length > 0 ? (
                      loyaltyWallet.ledger.slice(0, 3).map((entry) => (
                        <div
                          key={entry.id}
                          className="flex items-center justify-between gap-2 rounded-xl bg-white/10 px-3 py-2 text-xs"
                        >
                          <span className="truncate text-white/90">{entry.reason[locale]}</span>
                          <span
                            className={`font-theme-mono font-bold shrink-0 ${
                              entry.deltaPoints >= 0 ? 'text-emerald-300' : 'text-amber-300'
                            }`}
                          >
                            {entry.deltaPoints >= 0 ? '+' : ''}
                            {formatNumerals(entry.deltaPoints, general.useArabicNumerals)}
                          </span>
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-white/70">
                        {locale === 'ar'
                          ? 'اكسب نقطة واحدة مقابل كل 10 ر.س عند إتمام طلبك الأول.'
                          : 'Earn 1 real point for every 10 SAR spent on your first verified order.'}
                      </p>
                    )}
                  </div>
                </>
              ) : (
                <div className="py-4">
                  <h3 className="font-theme-display text-2xl font-semibold mb-2">
                    {locale === 'ar' ? 'اجمع نقاطاً حقيقية مع كل طلب' : 'Earn Real Points on Every Order'}
                  </h3>
                  <p className="text-xs leading-relaxed text-white/80 mb-5">
                    {locale === 'ar'
                      ? 'سجّل الدخول لتفعيل محفظة نقاط الولاء الخاصة بك (1 نقطة لكل 10 ر.س) واستبدالها بخصم فوري عند الدفع.'
                      : 'Sign in to unlock your real Loyalty Points wallet (1 point per 10 SAR spent) and redeem points directly at checkout.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => onRequireLogin()}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-white px-5 text-xs font-semibold text-[#2B1722] shadow-md hover:brightness-95 cursor-pointer"
                  >
                    <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{locale === 'ar' ? 'تسجيل الدخول / إنشاء حساب' : 'Sign In / Create Account'}</span>
                  </button>
                </div>
              )}
            </div>

            <div className="mt-5 pt-4 border-t border-white/15 flex items-center justify-between text-[11px] text-white/75">
              <span>{locale === 'ar' ? '10 ر.س = 1 نقطة' : '10 SAR = 1 Point'}</span>
              <span>{locale === 'ar' ? '10 نقاط = 1 ر.س خصم' : '10 Points = 1 SAR Off'}</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
});
