import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Server,
  Store,
  Sparkles,
  CreditCard,
  CheckCircle2,
  ExternalLink,
  Copy,
  Zap,
  AlertTriangle,
  X,
  ShieldCheck,
  Lock,
} from 'lucide-react';
import { registerStoreClient } from '../../auth/api';
import {
  checkInviteToken,
  readInviteFromLocation,
  redeemInviteToken,
  requestInviteEmailOtp,
  verifyInviteEmailOtp,
  requestPublicRegisterOtp,
  verifyPublicRegisterOtp,
  publicRegisterStore,
} from '../../auth/invites';
import { ApiRequestError } from '../../api/client';
import { emailGuardMessage, guardStorefrontEmail } from '../../utils/emailGuard';
import type { PlanType } from '../../types';
import { useToast } from '../common/ToastProvider';
import { PrefsSwitcher } from '../common/PrefsSwitcher';
import { usePrefs } from '../../i18n/PrefsContext';
import { useTenant } from '../../context/TenantContext';
import { GlobalModal } from '../common/GlobalModal';
import { MERCHANT_PUBLIC_HOST } from '../../services/domainRoutingService';
import { fetchPublicAiPriceList, fetchPublicPlanPrices, planPriceMap } from '../../services/souqPriceCatalogApi';

type PortalRegisterProps = {
  onSuccess: (storeId: string) => void;
  onGoLogin: () => void;
};

type WizardPlan = 'free' | 'starter' | 'pro' | 'premium';
type FieldErrors = Record<string, string>;
type AlertState = {
  kind: 'success' | 'error' | 'info' | 'warning';
  title: string;
  message: string;
} | null;

const WIZARD_STEPS = [
  { id: 'business', label: 'Business Details', labelAr: 'تفاصيل النشاط' },
  { id: 'plan', label: 'Select Plan', labelAr: 'اختيار الباقة' },
  { id: 'domain', label: 'Domain & Hosting', labelAr: 'النطاق والاستضافة' },
  { id: 'installing', label: 'Installation Progress', labelAr: 'جاري التثبيت' },
  { id: 'ready', label: 'Store Ready', labelAr: 'المتجر جاهز' },
] as const;

/** Souq SAR tiers — docs/36 · no fake Instant unlock */
const SOUQ_PLANS: Array<{
  id: WizardPlan;
  priceSar: number;
  nameEn: string;
  nameAr: string;
  badgeEn: string;
  badgeAr: string;
  featuresEn: string[];
  featuresAr: string[];
}> = [
  {
    id: 'free',
    priceSar: 0,
    nameEn: 'Free',
    nameAr: 'مجاني',
    badgeEn: 'Starter',
    badgeAr: 'بداية',
    featuresEn: ['Up to 50 products', 'Basic theme', 'Platform subdomain', 'Free security certificate'],
    featuresAr: ['حتى ٥٠ منتجاً', 'ثيم أساسي', 'نطاق فرعي للمنصة', 'شهادة أمان مجانية'],
  },
  {
    id: 'starter',
    priceSar: 100,
    nameEn: 'Starter',
    nameAr: 'أساسي',
    badgeEn: '100 SAR',
    badgeAr: '١٠٠ ر.س',
    featuresEn: ['Catalog & orders', 'Basic SEO', 'Selia default theme', 'WhatsApp chrome'],
    featuresAr: ['كتالوج وطلبات', 'تحسين محركات بحث أساسي', 'ثيم سيليا الافتراضي', 'واجهة واتساب'],
  },
  {
    id: 'pro',
    priceSar: 300,
    nameEn: 'Pro',
    nameAr: 'احترافي',
    badgeEn: 'Recommended',
    badgeAr: 'موصى به',
    featuresEn: ['Theme studio', 'Full customize', 'Custom domain', 'Social (real connect)'],
    featuresAr: ['استوديو الثيم', 'تخصيص كامل', 'نطاق مخصص', 'وسائل تواصل (ربط حقيقي)'],
  },
  {
    id: 'premium',
    priceSar: 600,
    nameEn: 'Premium',
    nameAr: 'مميز',
    badgeEn: 'Full pack',
    badgeAr: 'الحزمة الكاملة',
    featuresEn: ['All Pro features', 'Backups & ZATCA', 'Advanced analytics', 'Hosting slot (first 20)'],
    featuresAr: ['كل ميزات الاحترافي', 'نسخ احتياطي وهيئة الزكاة', 'تحليلات متقدمة', 'استضافة لأول ٢٠ متجراً'],
  },
];

const PHONE_RE = /^\+?966[\s-]?\d{8,10}$|^\+?\d{9,15}$/;
const DOMAIN_RE = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/i;
const URL_RE = /^https?:\/\/.+/i;

function periodTotal(monthly: number, months: 1 | 6 | 12): number {
  if (monthly <= 0) return 0;
  const pct = months === 12 ? 25 : months === 6 ? 15 : 0;
  return Math.round(monthly * months * (100 - pct) / 100);
}

function registerAlertMessage(err: unknown, isAr: boolean, fallback: string): string {
  if (err instanceof ApiRequestError && err.code === 'bot_blocked') {
    return isAr
      ? 'لأسباب أمنية تعذر إكمال الطلب. حدّث الصفحة ثم أعد المحاولة.'
      : 'This request was blocked for security. Refresh the page and try again.';
  }
  if (err instanceof Error && err.message.trim()) return err.message;
  return fallback;
}

export const PortalRegister: React.FC<PortalRegisterProps> = ({
  onSuccess,
  onGoLogin,
}) => {
  const { toast } = useToast();
  const { t, theme, dir, locale, money } = usePrefs();
  const { registerNewClient, requestCustomDomainHosting } = useTenant();
  const isAr = locale === 'ar';

  const inviteToken = useMemo(() => readInviteFromLocation(), []);
  const [inviteCheck, setInviteCheck] = useState<Awaited<ReturnType<typeof checkInviteToken>>>({
    ok: false,
    reason: inviteToken ? 'invalid' : 'missing',
  });
  const [inviteLoading, setInviteLoading] = useState(Boolean(inviteToken));
  const [livePlans, setLivePlans] = useState(SOUQ_PLANS);
  const [aiPriceList, setAiPriceList] = useState<Awaited<ReturnType<typeof fetchPublicAiPriceList>> | null>(null);

  useEffect(() => {
    if (!inviteToken) {
      setInviteCheck({ ok: false, reason: 'missing' });
      setInviteLoading(false);
      return;
    }
    let cancelled = false;
    setInviteLoading(true);
    void (async () => {
      const check = await checkInviteToken(inviteToken);
      if (!cancelled) {
        setInviteCheck(check);
        setInviteLoading(false);
        if (check.ok) {
          const invitePlan = String(check.invite.plan || 'free').toLowerCase() as WizardPlan;
          if (['free', 'starter', 'pro', 'premium'].includes(invitePlan)) {
            setPlan(invitePlan);
          }
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [inviteToken]);

  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [alert, setAlert] = useState<AlertState>(null);
  const [stepAnimKey, setStepAnimKey] = useState(0);

  // STEP 1 — empty by default (zero mock / no fake prefill)
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [emailOtp, setEmailOtp] = useState('');
  const [emailOtpSent, setEmailOtpSent] = useState(false);
  const [emailOtpVerified, setEmailOtpVerified] = useState(false);
  const hpRef = useRef<HTMLInputElement>(null);
  const readHp = () => (hpRef.current?.value ?? '').trim();
  const emailGuard = guardStorefrontEmail(email);
  const [phone, setPhone] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [brandName, setBrandName] = useState('');
  const [storeName, setStoreName] = useState('');
  const [businessDetails, setBusinessDetails] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [password, setPassword] = useState('');
  const [city, setCity] = useState('');

  // STEP 2 — real Souq plans; paid only via Master invite (no fake Instant pay)
  const [plan, setPlan] = useState<WizardPlan>('free');
  const [billingMonths, setBillingMonths] = useState<1 | 6 | 12>(1);
  const [showPlanPaymentModal, setShowPlanPaymentModal] = useState(false);

  // STEP 3
  const [hostingOption, setHostingOption] = useState<'demo' | 'custom'>('demo');
  const [customDomainInput, setCustomDomainInput] = useState('');
  const [sharedHostingTier, setSharedHostingTier] = useState<
    'Hostinger Shared Starter' | 'Hostinger Shared Premium' | 'Hostinger Shared Business'
  >('Hostinger Shared Premium');
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [acceptPrivacy, setAcceptPrivacy] = useState(false);

  // STEP 4–5
  const [installProgress, setInstallProgress] = useState(0);
  const [completedAnimationSteps, setCompletedAnimationSteps] = useState<number[]>([]);
  const [installedStoreId, setInstalledStoreId] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState<'dashboard' | 'storefront' | null>(null);
  const [showSuccessPopup, setShowSuccessPopup] = useState(false);

  const INSTALL_CHECKLIST = [
    { id: 1, text: isAr ? 'تفاصيل النشاط التجاري' : 'Business Details' },
    { id: 2, text: isAr ? 'إنشاء حساب المدير' : 'Account Created' },
    { id: 3, text: isAr ? 'تأكيد الباقة المختارة' : 'Plan Selected' },
    { id: 4, text: isAr ? 'إنشاء المتجر في النظام' : 'Store Created' },
    { id: 5, text: isAr ? 'اتصال قاعدة البيانات المشتركة' : 'Database Connected' },
    { id: 6, text: isAr ? 'تثبيت الثيم التجاري الافتراضي' : 'Theme Installed' },
    { id: 7, text: isAr ? 'تكوين النطاق وتوجيه النطاق' : 'Domain Configured' },
    { id: 8, text: isAr ? 'تفعيل شهادة الأمان' : 'Security Certificate Configured' },
    { id: 9, text: isAr ? 'اكتمل إعداد المتجر بنجاح' : 'Store Setup Completed' },
  ];

  useEffect(() => {
    document.documentElement.setAttribute('data-portal', 'store');
  }, []);

  useEffect(() => {
    void fetchPublicPlanPrices()
      .then((rows) => {
        const prices = planPriceMap(rows);
        setLivePlans(
          SOUQ_PLANS.map((p) => ({
            ...p,
            priceSar: prices[p.id] == null ? p.priceSar : Number(prices[p.id]),
          })),
        );
      })
      .catch(() => setLivePlans(SOUQ_PLANS));
    void fetchPublicAiPriceList()
      .then(setAiPriceList)
      .catch(() => setAiPriceList(null));
  }, []);

  const goStep = (next: number) => {
    setStep(next);
    setStepAnimKey((k) => k + 1);
  };

  const showAlert = (
    kind: NonNullable<AlertState>['kind'],
    title: string,
    message: string,
  ) => {
    setAlert({ kind, title, message });
  };

  const handleBusinessNameChange = (val: string) => {
    setBusinessName(val);
    if (!brandName.trim()) setBrandName(val);
    if (!storeName.trim()) setStoreName(val);
  };

  const storeSlug = useMemo(() => {
    const raw = (storeName || businessName || 'my-store').toLowerCase();
    return raw.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'my-store';
  }, [storeName, businessName]);

  const demoSubdomain = `${storeSlug}.${MERCHANT_PUBLIC_HOST}`;
  const dashboardUrl = `https://${demoSubdomain}/admin`;
  const publicStorefrontUrl =
    hostingOption === 'custom' && customDomainInput.trim()
      ? `https://${customDomainInput.toLowerCase().trim()}`
      : `https://${demoSubdomain}`;

  const inviteAuthorizesPlan = inviteCheck.ok;
  const planLockedByInvite = inviteCheck.ok;
  const selectedPlanMeta = livePlans.find((p) => p.id === plan) || livePlans[0];
  const dueToday = periodTotal(selectedPlanMeta.priceSar, billingMonths);
  const planPaymentAuthorized = inviteAuthorizesPlan || plan === 'free';
  const inviteBlocksPublic = Boolean(inviteToken) && !inviteCheck.ok;

  const validateStep1 = (): boolean => {
    const errors: FieldErrors = {};
    if (!name.trim()) {
      errors.name = isAr ? 'الاسم الكامل مطلوب' : 'Full name is required';
    }
    if (!email.trim()) {
      errors.email = isAr ? 'البريد الإلكتروني مطلوب' : 'Email is required';
    } else if (!emailGuard.ok) {
      errors.email = emailGuardMessage(emailGuard.code, isAr);
    }
    if (!phone.trim()) {
      errors.phone = isAr ? 'رقم الجوال مطلوب' : 'Phone / WhatsApp is required';
    } else if (!PHONE_RE.test(phone.trim().replace(/\s+/g, ' '))) {
      errors.phone = isAr
        ? 'أدخل رقماً سعودياً صالحاً مثل 9665xxxxxxxx'
        : 'Enter a valid Saudi phone e.g. +966 5XXXXXXXX';
    }
    if (!city.trim()) {
      errors.city = isAr ? 'المدينة مطلوبة' : 'City is required';
    }
    if (!businessName.trim()) {
      errors.businessName = isAr ? 'اسم النشاط مطلوب' : 'Business name is required';
    }
    if (!brandName.trim()) {
      errors.brandName = isAr ? 'اسم العلامة التجارية مطلوب' : 'Brand name is required';
    }
    if (!storeName.trim()) {
      errors.storeName = isAr ? 'اسم المتجر مطلوب' : 'Store name is required';
    }
    if (logoUrl.trim() && !URL_RE.test(logoUrl.trim())) {
      errors.logoUrl = isAr ? 'رابط الشعار يجب أن يبدأ بـ https://' : 'Logo URL must start with https://';
    }
    if (!businessDetails.trim() || businessDetails.trim().length < 10) {
      errors.businessDetails = isAr
        ? 'اكتب وصفاً قصيراً للمتجر (١٠ أحرف على الأقل)'
        : 'Add a short store description (min 10 characters)';
    }
    if (password.length < 8) {
      errors.password = isAr
        ? 'كلمة المرور ٨ أحرف على الأقل'
        : 'Password must be at least 8 characters';
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      showAlert(
        'error',
        isAr ? 'تحقق من الحقول المطلوبة' : 'Required fields missing',
        isAr
          ? 'أكمل جميع الحقول المطلوبة بصيغة صحيحة قبل المتابعة.'
          : 'Complete all required fields with valid values before continuing.',
      );
      return false;
    }
    return true;
  };

  const handleNextFromStep1 = () => {
    if (inviteBlocksPublic) {
      showAlert(
        'error',
        isAr ? 'رابط الدعوة غير صالح' : 'Invite link is not valid',
        isAr
          ? 'هذا الرابط منتهٍ أو مستخدم. افتح صفحة التسجيل بدون الرابط، أو اطلب دعوة جديدة من المدير.'
          : 'This invite link is expired or used. Open registration without the link, or ask Master for a new invite.',
      );
      return;
    }
    if (!validateStep1()) return;
    if (!emailOtpVerified) {
      showAlert(
        'error',
        isAr ? 'تحقق البريد مطلوب' : 'Email verification required',
        isAr
          ? 'أرسل رمز التحقق إلى بريدك ثم أدخله قبل المتابعة.'
          : 'Send the OTP to your email and enter it before continuing.',
      );
      return;
    }
    goStep(1);
  };

  const handleSelectPlan = (selected: WizardPlan) => {
    if (planLockedByInvite) {
      showAlert(
        'info',
        isAr ? 'الباقة محددة من الدعوة' : 'Plan locked by invite',
        isAr
          ? 'باقتك محددة مسبقاً من دعوة المدير — لا يمكن تغييرها هنا.'
          : 'Your plan is set by the Master invite and cannot be changed here.',
      );
      return;
    }
    setPlan(selected);
    if (selected !== 'free') {
      setShowPlanPaymentModal(true);
    }
  };

  const handleNextFromStep2 = () => {
    if (!planPaymentAuthorized) {
      setShowPlanPaymentModal(true);
      showAlert(
        'warning',
        isAr ? 'الدفع غير مؤكد' : 'Payment not verified',
        isAr
          ? 'الباقات المدفوعة تُفعَّل فقط عبر دعوة المدير بعد الدفع الحقيقي. اختر المجاني أو أكمل الدعوة المدفوعة.'
          : 'Paid plans unlock only via a Master invite after real payment. Choose Free or use a paid invite link.',
      );
      return;
    }
    goStep(2);
  };

  const handleNextFromStep3 = () => {
    const errors: FieldErrors = {};
    if (hostingOption === 'custom') {
      const domain = customDomainInput.trim().toLowerCase();
      if (!domain) {
        errors.customDomain = isAr ? 'أدخل اسم النطاق المخصص' : 'Enter your custom domain';
      } else if (!DOMAIN_RE.test(domain)) {
        errors.customDomain = isAr
          ? 'نطاق غير صالح (مثال: mystore.sa)'
          : 'Invalid domain (e.g. mystore.sa)';
      }
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      showAlert(
        'error',
        isAr ? 'تحقق من النطاق' : 'Domain check failed',
        errors.customDomain,
      );
      return;
    }
    if (!planPaymentAuthorized) {
      showAlert(
        'error',
        isAr ? 'الدفع مطلوب' : 'Payment required',
        isAr
          ? 'لا يمكن تثبيت باقة مدفوعة دون إثبات دفع حقيقي عبر دعوة المدير.'
          : 'Cannot install a paid plan without real payment proof via Master invite.',
      );
      return;
    }
    if (!acceptTerms || !acceptPrivacy) {
      showAlert(
        'error',
        isAr ? 'الموافقة مطلوبة' : 'Acceptance required',
        isAr
          ? 'يجب الموافقة على الشروط والأحكام وسياسة الخصوصية قبل إنشاء المتجر.'
          : 'You must accept Terms & Conditions and Privacy Policy before creating the store.',
      );
      return;
    }
    void startInstallation();
  };

  const startInstallation = async () => {
    setBusy(true);
    goStep(3);
    setInstallProgress(10);
    setCompletedAnimationSteps([1]);

    try {
      if (!emailOtpVerified || inviteBlocksPublic) {
        throw new Error(
          isAr
            ? 'التسجيل يحتاج التحقق من البريد.'
            : 'Registration needs a verified email OTP.',
        );
      }
      let reservedStoreId = inviteCheck.ok ? inviteCheck.invite.storeId : undefined;
      const business = (storeName || businessName).trim();
      const invitePlan: PlanType = inviteCheck.ok
        ? (inviteCheck.invite.plan as PlanType)
        : 'free';
      const slugGuess = business
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');

      if (inviteToken && inviteCheck.ok && reservedStoreId) {
        const redeemed = await redeemInviteToken(inviteToken, reservedStoreId, {
          name: business,
          slug: slugGuess || undefined,
          owner_name: name.trim(),
          email: email.trim(),
          category: isAr ? 'عام' : 'General',
          phone: phone.trim() || undefined,
          city: city.trim() || undefined,
          seed_starter_catalog: true,
          accept_terms: true,
          accept_privacy: true,
        });
        if (!redeemed.ok) {
          throw new Error(
            redeemed.reason === 'invalid' && isAr
              ? 'تعذّر تفعيل الدعوة — تحقق من الرابط أو وافق على الشروط أو أنشئ دعوة جديدة من المدير'
              : isAr
                ? 'تعذّر تفعيل الدعوة — تحقق من الرابط أو أنشئ دعوة جديدة من المدير'
                : 'Invite redeem failed — check the link, accept policies, or ask Master for a new invite',
          );
        }
      } else {
        const created = await publicRegisterStore({
          name: business,
          slug: slugGuess || undefined,
          owner_name: name.trim(),
          email: email.trim(),
          category: isAr ? 'عام' : 'General',
          phone: phone.trim() || undefined,
          city: city.trim() || undefined,
          locale,
          accept_terms: true,
          accept_privacy: true,
          hp_url: readHp(),
        });
        reservedStoreId = created.storeId;
      }

      const storeId = registerNewClient({
        clientName: name.trim(),
        email: email.trim(),
        businessName: business,
        category: isAr ? 'عام' : 'General',
        plan: invitePlan,
        storeId: reservedStoreId,
        currency: inviteCheck.ok ? inviteCheck.invite.currency : 'SAR',
        locale: (inviteCheck.ok ? inviteCheck.invite.locale : locale) as 'en' | 'ar',
        textDirection: inviteCheck.ok ? inviteCheck.invite.textDir : dir,
        timezone: inviteCheck.ok ? inviteCheck.invite.timezone : 'Asia/Riyadh',
        city: city.trim(),
        phone: phone.trim(),
      });

      await registerStoreClient({
        name: name.trim(),
        email: email.trim(),
        password,
        businessName: (storeName || businessName).trim(),
        storeId,
      });

      if (hostingOption === 'custom' && customDomainInput.trim()) {
        requestCustomDomainHosting(storeId, customDomainInput.trim(), sharedHostingTier);
      }

      setInstalledStoreId(storeId);

      const animationTimeline = [
        { progress: 25, stepId: 2, delay: 400 },
        { progress: 40, stepId: 3, delay: 800 },
        { progress: 55, stepId: 4, delay: 1200 },
        { progress: 70, stepId: 5, delay: 1600 },
        { progress: 80, stepId: 6, delay: 2000 },
        { progress: 90, stepId: 7, delay: 2400 },
        { progress: 95, stepId: 8, delay: 2800 },
        { progress: 100, stepId: 9, delay: 3200 },
      ];

      animationTimeline.forEach((item) => {
        window.setTimeout(() => {
          setInstallProgress(item.progress);
          setCompletedAnimationSteps((prev) =>
            prev.includes(item.stepId) ? prev : [...prev, item.stepId],
          );
        }, item.delay);
      });

      window.setTimeout(() => {
        goStep(4);
        setShowSuccessPopup(true);
        setBusy(false);
        toast(
          isAr ? 'تم حفظ الطلب وهو بانتظار موافقة الإدارة' : 'Request saved and waiting for Master approval',
          'success',
        );
      }, 3600);
    } catch (err) {
      const msg = err instanceof Error ? err.message : t('regFailed');
      showAlert('error', isAr ? 'فشل التثبيت' : 'Installation failed', msg);
      setBusy(false);
      goStep(0);
    }
  };

  const handleCopy = async (text: string, type: 'dashboard' | 'storefront') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedLink(type);
      toast(isAr ? 'تم نسخ الرابط بنجاح' : 'Link copied to clipboard', 'success');
      setTimeout(() => setCopiedLink(null), 2000);
    } catch {
      toast(isAr ? 'تعذّر نسخ الرابط' : 'Copy failed', 'error');
    }
  };

  const clearError = (key: string) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  return (
    <Shell theme={theme} dir={dir} locale={locale}>
      <div
        className="wizard-glass relative w-full max-w-4xl rounded-2xl sm:rounded-3xl border overflow-hidden transition-all duration-300"
        style={{
          background: 'var(--glass-fill, rgba(255,255,255,0.72))',
          borderColor: 'var(--glass-border, rgba(255,255,255,0.55))',
          boxShadow: 'var(--glass-shadow, 0 20px 50px rgba(15,23,42,0.14))',
          backdropFilter: 'var(--glass-blur-shell, blur(20px) saturate(1.45))',
          WebkitBackdropFilter: 'var(--glass-blur-shell, blur(20px) saturate(1.45))',
        }}
      >
        {/* Header */}
        <div
          className="px-4 sm:px-6 py-4 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          style={{
            borderColor: 'var(--glass-border-soft, var(--border))',
            background: 'var(--glass-fill-strong, rgba(255,255,255,0.55))',
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-10 h-10 shrink-0 rounded-xl flex items-center justify-center text-white shadow-sm"
              style={{ background: 'var(--portal-cta)' }}
            >
              <Store className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span
                className="text-[10px] font-bold uppercase tracking-wider block"
                style={{ color: 'var(--accent)' }}
              >
                {isAr ? 'معالج التثبيت' : 'Installation Wizard'}
              </span>
              <h1 className="text-base sm:text-lg font-black truncate" style={{ color: 'var(--text)' }}>
                {isAr ? 'معالج تثبيت المتجر الإلكتروني' : 'Store Setup & Installation Wizard'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <PrefsSwitcher compact />
            <button
              type="button"
              onClick={onGoLogin}
              className="text-xs font-semibold hover:underline cursor-pointer"
              style={{ color: 'var(--accent)' }}
            >
              {isAr ? 'تسجيل الدخول' : 'Sign In'}
            </button>
          </div>
        </div>

        {/* Stepper */}
        <div
          className="px-3 sm:px-6 py-3 border-b overflow-x-auto"
          style={{
            borderColor: 'var(--glass-border-soft, var(--border))',
            background: 'var(--glass-fill, rgba(255,255,255,0.4))',
          }}
        >
          <div className="flex items-center justify-between gap-2 min-w-[280px] text-[11px] font-bold">
            {WIZARD_STEPS.map((s, idx) => (
              <div
                key={s.id}
                className="flex items-center gap-1.5 min-w-0 transition-colors duration-300"
                style={{
                  color:
                    idx === step
                      ? 'var(--accent)'
                      : idx < step
                        ? '#059669'
                        : 'var(--muted)',
                }}
              >
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] shrink-0 transition-all duration-300 ${
                    idx === step ? 'scale-110 shadow-sm' : ''
                  }`}
                  style={{
                    background:
                      idx === step
                        ? 'var(--portal-cta)'
                        : idx < step
                          ? '#059669'
                          : 'var(--hover-bg, #e2e8f0)',
                    color: idx <= step ? '#fff' : 'var(--muted)',
                  }}
                >
                  {idx < step ? '✓' : idx + 1}
                </span>
                <span className="hidden md:inline truncate">{isAr ? s.labelAr : s.label}</span>
              </div>
            ))}
          </div>
        </div>

        {inviteLoading && (
          <div className="px-6 py-2 text-xs" style={{ color: 'var(--muted)' }}>
            {isAr ? 'جاري التحقق من رابط الدعوة…' : 'Checking invite link…'}
          </div>
        )}
        {!inviteLoading && inviteBlocksPublic && (
          <div className="px-6 py-3 text-xs" style={{ color: 'var(--text)' }}>
            {isAr
              ? 'رابط الدعوة غير صالح أو منتهٍ. يمكنك التسجيل من صفحة التسجيل العادية بعد التحقق من بريد حقيقي. الطلب يبقى معلّقاً حتى موافقة المدير.'
              : 'This invite link is invalid or expired. You can register from the normal page after verifying a real email. The request stays pending until Master approval.'}
          </div>
        )}
        {!inviteLoading && !inviteToken && (
          <div className="px-6 py-3 text-xs" style={{ color: 'var(--text)' }}>
            {isAr
              ? 'سجّل ببريد حقيقي ثم أدخل رمز التحقق. البريد الوهمي أو المؤقت مرفوض. المتجر يبقى معلّقاً حتى موافقة المدير.'
              : 'Register with a real email, then enter the OTP. Fake or temporary addresses are rejected. The store stays pending until Master approval.'}
          </div>
        )}

        {/* Body */}
        <div className="p-4 sm:p-6 lg:p-8" key={stepAnimKey}>
          <div className="wizard-step-enter space-y-5">
            {/* ================= STEP 1 ================= */}
            {step === 0 && (
              <>
                <div>
                  <h2 className="text-lg font-black" style={{ color: 'var(--text)' }}>
                    {isAr ? 'الخطوة الأولى: تفاصيل النشاط والتاجر' : 'Step 1 — Business Details'}
                  </h2>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
                    {isAr
                      ? 'أدخل بياناتك ومعلومات المتجر وبيانات الدخول — كل الحقول المطلوبة إلزامية.'
                      : 'Enter your business identity, store branding, and admin login. All required fields are mandatory.'}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                  <input
                    ref={hpRef}
                    type="text"
                    name="sp_trap"
                    defaultValue=""
                    readOnly
                    tabIndex={-1}
                    autoComplete="off"
                    data-lpignore="true"
                    data-1p-ignore="true"
                    data-bwignore="true"
                    data-form-type="other"
                    aria-hidden="true"
                    className="absolute h-px w-px opacity-0 overflow-hidden pointer-events-none"
                    style={{ left: '-10000px' }}
                  />
                  <Field
                    label={isAr ? 'الاسم الكامل للعميل' : 'Client Full Name'}
                    required
                    error={fieldErrors.name}
                  >
                    <input
                      type="text"
                      autoComplete="name"
                      placeholder={isAr ? 'مثال: طارق المكي' : 'e.g. Tariq Al-Makki'}
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        clearError('name');
                      }}
                      className={inputClass(!!fieldErrors.name)}
                      style={inputStyle}
                    />
                  </Field>

                  <Field
                    label={isAr ? 'البريد الإلكتروني' : 'Email Address'}
                    required
                    error={fieldErrors.email}
                  >
                    <input
                      type="email"
                      autoComplete="email"
                      placeholder={isAr ? 'name@company.sa' : 'name@company.sa'}
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setEmailOtp('');
                        setEmailOtpSent(false);
                        setEmailOtpVerified(false);
                        clearError('email');
                      }}
                      className={inputClass(!!fieldErrors.email)}
                      style={inputStyle}
                      dir="ltr"
                    />
                  </Field>

                  <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2">
                    <Field
                      label={isAr ? 'رمز التحقق من البريد' : 'Email OTP'}
                      required
                    >
                      <input
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        placeholder="••••••"
                        value={emailOtp}
                        onChange={(e) => {
                          setEmailOtp(e.target.value.replace(/\D/g, '').slice(0, 6));
                          setEmailOtpVerified(false);
                        }}
                        className={inputClass(false)}
                        style={inputStyle}
                        dir="ltr"
                      />
                    </Field>
                    <div className="flex items-end gap-2">
                      <button
                        type="button"
                        disabled={busy || inviteLoading || inviteBlocksPublic || !emailGuard.ok}
                        onClick={() => {
                          if (inviteBlocksPublic || !emailGuard.ok) return;
                          setBusy(true);
                          const trap = readHp();
                          const send = inviteToken && inviteCheck.ok
                            ? requestInviteEmailOtp(inviteToken, emailGuard.email, trap)
                            : requestPublicRegisterOtp(emailGuard.email, trap);
                          void send
                            .then(() => {
                              setEmailOtpSent(true);
                              showAlert(
                                'success',
                                isAr ? 'تم إرسال الرمز' : 'OTP sent',
                                isAr
                                  ? 'رمز التحقق أُرسل إلى بريدك. تحقق من صندوق الوارد.'
                                  : 'A verification code was sent to your email. Check your inbox.',
                              );
                            })
                            .catch((err) => {
                              showAlert(
                                'error',
                                isAr ? 'تعذر إرسال الرمز' : 'Could not send OTP',
                                registerAlertMessage(err, isAr, isAr ? 'تعذر إرسال الرمز' : 'OTP failed'),
                              );
                            })
                            .finally(() => setBusy(false));
                        }}
                        className="px-3 py-2 rounded-xl text-xs font-bold text-white cursor-pointer disabled:opacity-50"
                        style={{ background: 'var(--portal-cta)' }}
                      >
                        {isAr ? 'إرسال الرمز' : 'Send OTP'}
                      </button>
                      <button
                        type="button"
                        disabled={busy || !emailOtpSent || emailOtp.length !== 6}
                        onClick={() => {
                          if (inviteBlocksPublic) return;
                          setBusy(true);
                          const verify = inviteToken && inviteCheck.ok
                            ? verifyInviteEmailOtp(inviteToken, email.trim(), emailOtp)
                            : verifyPublicRegisterOtp(email.trim(), emailOtp, readHp());
                          void verify
                            .then(() => {
                              setEmailOtpVerified(true);
                              showAlert(
                                'success',
                                isAr ? 'تم التحقق' : 'Email verified',
                                isAr ? 'تم التحقق من البريد الإلكتروني.' : 'Your email address is verified.',
                              );
                            })
                            .catch((err) => {
                              setEmailOtpVerified(false);
                              showAlert(
                                'error',
                                isAr ? 'رمز غير صحيح' : 'Invalid code',
                                registerAlertMessage(err, isAr, isAr ? 'رمز غير صحيح' : 'Invalid code'),
                              );
                            })
                            .finally(() => setBusy(false));
                        }}
                        className="px-3 py-2 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50 border"
                        style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
                      >
                        {emailOtpVerified
                          ? isAr
                            ? 'تم التحقق'
                            : 'Verified'
                          : isAr
                            ? 'تحقق'
                            : 'Verify'}
                      </button>
                    </div>
                  </div>

                  <Field
                    label={isAr ? 'الجوال / واتساب' : 'Phone / WhatsApp'}
                    required
                    error={fieldErrors.phone}
                  >
                    <input
                      type="tel"
                      autoComplete="tel"
                      placeholder="+966 5XXXXXXXX"
                      value={phone}
                      onChange={(e) => {
                        setPhone(e.target.value);
                        clearError('phone');
                      }}
                      className={inputClass(!!fieldErrors.phone)}
                      style={inputStyle}
                      dir="ltr"
                    />
                  </Field>

                  <Field label={isAr ? 'المدينة' : 'City'} required error={fieldErrors.city}>
                    <input
                      type="text"
                      placeholder={isAr ? 'مثال: الرياض' : 'e.g. Riyadh'}
                      value={city}
                      onChange={(e) => {
                        setCity(e.target.value);
                        clearError('city');
                      }}
                      className={inputClass(!!fieldErrors.city)}
                      style={inputStyle}
                    />
                  </Field>

                  <Field
                    label={isAr ? 'اسم النشاط التجاري' : 'Business Name'}
                    required
                    error={fieldErrors.businessName}
                  >
                    <input
                      type="text"
                      placeholder={isAr ? 'مثال: مؤسسة أزهار مكة' : 'e.g. Your Establishment'}
                      value={businessName}
                      onChange={(e) => {
                        handleBusinessNameChange(e.target.value);
                        clearError('businessName');
                      }}
                      className={inputClass(!!fieldErrors.businessName)}
                      style={inputStyle}
                    />
                  </Field>

                  <Field
                    label={isAr ? 'اسم العلامة التجارية' : 'Brand Name'}
                    required
                    error={fieldErrors.brandName}
                  >
                    <input
                      type="text"
                      placeholder={isAr ? 'مثال: اسم علامتك' : 'e.g. Your Brand'}
                      value={brandName}
                      onChange={(e) => {
                        setBrandName(e.target.value);
                        clearError('brandName');
                      }}
                      className={inputClass(!!fieldErrors.brandName)}
                      style={inputStyle}
                    />
                  </Field>

                  <Field
                    label={isAr ? 'اسم المتجر' : 'Store Name'}
                    required
                    error={fieldErrors.storeName}
                  >
                    <input
                      type="text"
                      placeholder={isAr ? 'مثال: متجر الزهور' : 'e.g. My Store'}
                      value={storeName}
                      onChange={(e) => {
                        setStoreName(e.target.value);
                        clearError('storeName');
                      }}
                      className={inputClass(!!fieldErrors.storeName)}
                      style={inputStyle}
                    />
                  </Field>

                  <Field
                    label={isAr ? 'رابط الشعار (اختياري)' : 'Logo Image URL (optional)'}
                    error={fieldErrors.logoUrl}
                  >
                    <input
                      type="url"
                      placeholder="https://…"
                      value={logoUrl}
                      onChange={(e) => {
                        setLogoUrl(e.target.value);
                        clearError('logoUrl');
                      }}
                      className={inputClass(!!fieldErrors.logoUrl)}
                      style={inputStyle}
                      dir="ltr"
                    />
                  </Field>

                  <div className="sm:col-span-2">
                    <Field
                      label={isAr ? 'معلومات المتجر' : 'Business / Store Information'}
                      required
                      error={fieldErrors.businessDetails}
                    >
                      <textarea
                        rows={3}
                        placeholder={
                          isAr
                            ? 'صف نشاط متجرك باختصار…'
                            : 'Briefly describe your store…'
                        }
                        value={businessDetails}
                        onChange={(e) => {
                          setBusinessDetails(e.target.value);
                          clearError('businessDetails');
                        }}
                        className={inputClass(!!fieldErrors.businessDetails)}
                        style={inputStyle}
                      />
                    </Field>
                  </div>

                  <div className="sm:col-span-2">
                    <Field
                      label={
                        isAr
                          ? 'كلمة مرور لوحة التحكم (٨ أحرف على الأقل)'
                          : 'Admin Password (min 8 characters)'
                      }
                      required
                      error={fieldErrors.password}
                    >
                      <div className="relative">
                        <input
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          placeholder="••••••••"
                          value={password}
                          onChange={(e) => {
                            setPassword(e.target.value);
                            clearError('password');
                          }}
                          className={inputClass(!!fieldErrors.password)}
                          style={inputStyle}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute end-3 top-1/2 -translate-y-1/2 cursor-pointer"
                          style={{ color: 'var(--muted)' }}
                          aria-label={isAr ? 'إظهار كلمة المرور' : 'Show password'}
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </Field>
                  </div>
                </div>

                <div
                  className="pt-4 border-t flex justify-end"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <button
                    type="button"
                    onClick={handleNextFromStep1}
                    className="unity-btn-primary px-6 py-2.5 rounded-xl font-bold text-white flex items-center gap-2 shadow-sm cursor-pointer transition-transform active:scale-[0.98]"
                    style={{ background: 'var(--portal-cta)' }}
                  >
                    <span>{isAr ? 'التالي: اختيار الباقة' : 'Next: Select Plan'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </>
            )}

            {/* ================= STEP 2 ================= */}
            {step === 1 && (
              <>
                <div>
                  <h2 className="text-lg font-black" style={{ color: 'var(--text)' }}>
                    {isAr ? 'الخطوة الثانية: اختيار الباقة' : 'Step 2 — Select Plan'}
                  </h2>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
                    {isAr
                      ? 'أسعار منصة سوق الحقيقية بالريال. الباقات المدفوعة تُفعَّل بعد إثبات الدفع عبر دعوة المدير فقط.'
                      : 'Real Souq SAR pricing. Paid plans unlock only after verified payment via Master invite — no Instant fake unlock.'}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {([1, 6, 12] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setBillingMonths(m)}
                      className="px-3 py-1.5 rounded-full text-[11px] font-bold border cursor-pointer transition-all"
                      style={{
                        borderColor: billingMonths === m ? 'var(--accent)' : 'var(--border)',
                        background: billingMonths === m ? 'var(--accent)' : 'transparent',
                        color: billingMonths === m ? '#fff' : 'var(--text)',
                      }}
                    >
                      {m === 1
                        ? isAr
                          ? 'شهر واحد'
                          : '1 month'
                        : m === 6
                          ? isAr
                            ? '٦ أشهر (−١٥٪)'
                            : '6 months (−15%)'
                          : isAr
                            ? '١٢ شهراً (−٢٥٪)'
                            : '12 months (−25%)'}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                  {livePlans.map((p) => {
                    const selected = plan === p.id;
                    const total = periodTotal(p.priceSar, billingMonths);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleSelectPlan(p.id)}
                        className="text-start p-4 sm:p-5 rounded-2xl border-2 transition-all cursor-pointer relative overflow-hidden"
                        style={{
                          borderColor: selected ? 'var(--accent)' : 'var(--border)',
                          background: selected
                            ? 'color-mix(in srgb, var(--accent) 8%, transparent)'
                            : 'var(--glass-fill, transparent)',
                          boxShadow: selected ? '0 8px 24px rgba(15,23,42,0.08)' : undefined,
                        }}
                      >
                        {p.id === 'pro' && (
                          <span
                            className="absolute top-0 end-0 text-[10px] font-black uppercase px-3 py-1 rounded-bl-xl text-white"
                            style={{ background: 'var(--portal-cta)' }}
                          >
                            {isAr ? p.badgeAr : p.badgeEn}
                          </span>
                        )}
                        <div className="flex items-center justify-between mb-2">
                          <span
                            className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full"
                            style={{ background: 'var(--hover-bg)', color: 'var(--text)' }}
                          >
                            {isAr ? p.badgeAr : p.badgeEn}
                          </span>
                          {selected && <CheckCircle2 className="w-5 h-5" style={{ color: 'var(--accent)' }} />}
                        </div>
                        <h3 className="text-lg font-black" style={{ color: 'var(--text)' }}>
                          {isAr ? p.nameAr : p.nameEn}
                        </h3>
                        <p className="text-xl font-black mt-1" style={{ color: 'var(--text)' }}>
                          {p.priceSar <= 0 ? money(0) : money(total)}
                          <span className="text-xs font-normal ms-1" style={{ color: 'var(--muted)' }}>
                            {p.priceSar <= 0
                              ? isAr
                                ? '/ دائماً'
                                : '/ forever'
                              : billingMonths === 1
                                ? isAr
                                  ? '/ شهر'
                                  : '/ month'
                                : isAr
                                  ? `/ ${billingMonths} أشهر`
                                  : `/ ${billingMonths} mo`}
                          </span>
                        </p>
                        <ul className="mt-3 space-y-1.5 text-xs" style={{ color: 'var(--muted)' }}>
                          {(isAr ? p.featuresAr : p.featuresEn).map((f) => (
                            <li key={f} className="flex items-center gap-2">
                              <Check className="w-3.5 h-3.5 shrink-0 text-emerald-600" />
                              {f}
                            </li>
                          ))}
                        </ul>
                        <div className="pt-3 mt-3 border-t text-xs font-bold" style={{ borderColor: 'var(--border)', color: 'var(--accent)' }}>
                          {selected
                            ? p.id === 'free' || inviteAuthorizesPlan
                              ? isAr
                                ? 'محدد وجاهز'
                                : 'Selected & ready'
                              : isAr
                                ? 'محدد — بانتظار إثبات الدفع'
                                : 'Selected — awaiting payment proof'
                            : isAr
                              ? 'اختيار'
                              : 'Select'}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {aiPriceList && (
                  <div className="p-4 rounded-2xl border space-y-2" style={{ borderColor: 'var(--border)' }}>
                    <p className="text-xs font-black" style={{ color: 'var(--text)' }}>
                      {isAr ? 'قائمة أسعار الذكاء الاصطناعي' : 'AI price list'}
                    </p>
                    <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
                      {isAr
                        ? 'كل تاجر يحصل على الباقة الأساسية مرة واحدة: صور ودردشة. المكالمات والفيديو وشات جي بي تي منفصلة.'
                        : 'Every merchant gets Basic once: images and chat. Calling, video, and ChatGPT are separate.'}
                    </p>
                    <ul className="text-xs space-y-1" style={{ color: 'var(--text)' }}>
                      {(aiPriceList.packages || []).map((pkg) => (
                        <li key={String(pkg.id)}>
                          {isAr ? String(pkg.label_ar || pkg.id) : String(pkg.label_en || pkg.id)}
                          {' · '}
                          {String(pkg.effective_price_sar ?? pkg.price_sar ?? '')} {isAr ? 'ر.س' : 'SAR'}
                        </li>
                      ))}
                      {(aiPriceList.addons || []).map((addon) => (
                        <li key={String(addon.id)}>
                          {isAr ? String(addon.name_ar || addon.id) : String(addon.name_en || addon.id)}
                          {' · '}
                          {String(addon.price_sar ?? '')} {isAr ? 'ر.س' : 'SAR'}
                        </li>
                      ))}
                      {(aiPriceList.openai_models || []).map((model) => (
                        <li key={String(model.id)}>
                          {isAr ? String(model.name_ar || model.id) : String(model.name_en || model.id)}
                          {' · '}
                          {model.provider_cost_usd == null
                            ? isAr
                              ? 'تكلفة المزود بانتظار الضبط'
                              : 'Provider cost pending'
                            : `$${Number(model.provider_cost_usd).toFixed(4)}`}
                          {model.margin_pct == null ? '' : ` + ${model.margin_pct}%`}
                          {model.sell_price_sar == null || Number(model.sell_price_sar) < 1
                            ? isAr
                              ? ' · سعر البيع بانتظار الماستر'
                              : ' · sell price pending Master'
                            : ` · ${model.sell_price_sar} ${isAr ? 'ر.س' : 'SAR'}`}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {!planPaymentAuthorized && (
                  <div
                    className="flex items-start gap-2 p-3 rounded-xl text-xs border"
                    style={{
                      borderColor: '#f59e0b55',
                      background: 'color-mix(in srgb, #f59e0b 12%, transparent)',
                      color: 'var(--text)',
                    }}
                  >
                    <Lock className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
                    <p>
                      {isAr
                        ? 'لا يوجد تأكيد دفع وهمي. الباقة المدفوعة تُفتح فقط بعد دعوة المدير المرتبطة بدفع حقيقي.'
                        : 'No fake Instant payment. Paid tiers open only after a Master invite tied to real payment.'}
                    </p>
                  </div>
                )}

                <div
                  className="pt-4 border-t flex items-center justify-between gap-3"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <button
                    type="button"
                    onClick={() => goStep(0)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold border flex items-center gap-1.5 cursor-pointer"
                    style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>{isAr ? 'السابق' : 'Back'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleNextFromStep2}
                    className="px-5 sm:px-6 py-2.5 rounded-xl font-bold text-white flex items-center gap-2 shadow-sm cursor-pointer"
                    style={{ background: 'var(--portal-cta)' }}
                  >
                    <span>{isAr ? 'التالي: النطاق والاستضافة' : 'Next: Domain & Hosting'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </>
            )}

            {/* ================= STEP 3 ================= */}
            {step === 2 && (
              <>
                <div>
                  <h2 className="text-lg font-black" style={{ color: 'var(--text)' }}>
                    {isAr ? 'الخطوة الثالثة: النطاق والاستضافة' : 'Step 3 — Domain & Hosting'}
                  </h2>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
                    {isAr
                      ? 'اختر نطاقاً فرعياً للمنصة أو اطلب نطاقاً مخصصاً مع استضافة مشتركة (بدون خادم خاص).'
                      : 'Choose a platform subdomain or request a custom domain with shared hosting (no VPS).'}
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <button
                    type="button"
                    onClick={() => setHostingOption('demo')}
                    className="text-start p-5 rounded-2xl border-2 cursor-pointer transition-all"
                    style={{
                      borderColor: hostingOption === 'demo' ? 'var(--accent)' : 'var(--border)',
                      background:
                        hostingOption === 'demo'
                          ? 'color-mix(in srgb, var(--accent) 8%, transparent)'
                          : 'var(--glass-fill, transparent)',
                    }}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span
                        className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full"
                        style={{ background: 'var(--hover-bg)', color: 'var(--text)' }}
                      >
                        {isAr ? 'الخيار أ' : 'Option A'}
                      </span>
                      {hostingOption === 'demo' && (
                        <CheckCircle2 className="w-5 h-5" style={{ color: 'var(--accent)' }} />
                      )}
                    </div>
                    <h3 className="text-base font-bold" style={{ color: 'var(--text)' }}>
                      {isAr ? 'استضافة المنصة المشتركة' : 'Platform Shared Hosting'}
                    </h3>
                    <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--muted)' }}>
                      {isAr
                        ? 'نطاق فرعي فوري على المنصة بدون إعداد يدوي لنظام أسماء النطاقات.'
                        : 'Instant platform subdomain with no manual DNS setup.'}
                    </p>
                    <div
                      className="mt-4 p-3 rounded-xl border font-mono text-xs break-all"
                      style={{
                        borderColor: 'var(--border)',
                        background: 'var(--bg)',
                        color: 'var(--accent)',
                      }}
                      dir="ltr"
                    >
                      https://{demoSubdomain}
                    </div>
                    <div className="pt-3 mt-3 border-t text-xs font-bold text-emerald-600" style={{ borderColor: 'var(--border)' }}>
                      {isAr ? 'مجاني · تفعيل فوري' : 'Free · Immediate activation'}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setHostingOption('custom')}
                    className="text-start p-5 rounded-2xl border-2 cursor-pointer transition-all"
                    style={{
                      borderColor: hostingOption === 'custom' ? 'var(--accent)' : 'var(--border)',
                      background:
                        hostingOption === 'custom'
                          ? 'color-mix(in srgb, var(--accent) 8%, transparent)'
                          : 'var(--glass-fill, transparent)',
                    }}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span
                        className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full"
                        style={{ background: 'var(--hover-bg)', color: 'var(--text)' }}
                      >
                        {isAr ? 'الخيار ب' : 'Option B'}
                      </span>
                      {hostingOption === 'custom' && (
                        <CheckCircle2 className="w-5 h-5" style={{ color: 'var(--accent)' }} />
                      )}
                    </div>
                    <h3 className="text-base font-bold" style={{ color: 'var(--text)' }}>
                      {isAr ? 'نطاق مخصص + استضافة مشتركة' : 'Custom Domain + Shared Hosting'}
                    </h3>
                    <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--muted)' }}>
                      {isAr
                        ? 'يُراجع الطلب من المدير ويُنفَّذ على استضافة هوستنجر المشتركة.'
                        : 'Master reviews the request and fulfills on Hostinger shared hosting.'}
                    </p>

                    {hostingOption === 'custom' && (
                      <div
                        className="mt-3 space-y-3"
                        onClick={(e) => e.stopPropagation()}
                        onKeyDown={(e) => e.stopPropagation()}
                      >
                        <Field
                          label={isAr ? 'النطاق المخصص' : 'Custom Domain'}
                          required
                          error={fieldErrors.customDomain}
                        >
                          <input
                            type="text"
                            placeholder="mystore.sa"
                            value={customDomainInput}
                            onChange={(e) => {
                              setCustomDomainInput(e.target.value);
                              clearError('customDomain');
                            }}
                            className={inputClass(!!fieldErrors.customDomain)}
                            style={inputStyle}
                            dir="ltr"
                          />
                        </Field>
                        <Field label={isAr ? 'باقة الاستضافة المشتركة' : 'Shared Hosting Plan'}>
                          <select
                            value={sharedHostingTier}
                            onChange={(e) =>
                              setSharedHostingTier(
                                e.target.value as typeof sharedHostingTier,
                              )
                            }
                            className={inputClass(false)}
                            style={inputStyle}
                          >
                            <option value="Hostinger Shared Starter">
                              {isAr ? 'أساسي — ٤٩ ر.س / شهر' : 'Starter — SAR 49/mo'}
                            </option>
                            <option value="Hostinger Shared Premium">
                              {isAr ? 'مميز — ٦٩ ر.س / شهر' : 'Premium — SAR 69/mo'}
                            </option>
                            <option value="Hostinger Shared Business">
                              {isAr ? 'أعمال — ٧٩ ر.س / شهر' : 'Business — SAR 79/mo'}
                            </option>
                          </select>
                        </Field>
                      </div>
                    )}

                    <div className="pt-3 mt-3 border-t text-xs font-bold text-amber-700" style={{ borderColor: 'var(--border)' }}>
                      {isAr ? 'نطاق العلامة · استضافة مشتركة' : 'Branded domain · Shared hosting'}
                    </div>
                  </button>
                </div>

                <div
                  className="rounded-2xl border p-4 space-y-3"
                  style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
                >
                  <p className="text-xs font-bold" style={{ color: 'var(--text)' }}>
                    {isAr ? 'الموافقة القانونية (إلزامية)' : 'Legal acceptance (required)'}
                  </p>
                  <label className="flex items-start gap-2.5 text-xs cursor-pointer" style={{ color: 'var(--text)' }}>
                    <input
                      type="checkbox"
                      checked={acceptTerms}
                      onChange={(e) => setAcceptTerms(e.target.checked)}
                      className="mt-0.5 accent-[var(--portal-600)]"
                    />
                    <span>
                      {isAr
                        ? 'أوافق على شروط وأحكام التاجر لمنصة سوق (TRM-MERCHANT-SOUQ-v1) وسياسة المدفوعات.'
                        : 'I accept Souq Merchant Terms & Conditions (TRM-MERCHANT-SOUQ-v1) and the Payment Policy.'}
                    </span>
                  </label>
                  <label className="flex items-start gap-2.5 text-xs cursor-pointer" style={{ color: 'var(--text)' }}>
                    <input
                      type="checkbox"
                      checked={acceptPrivacy}
                      onChange={(e) => setAcceptPrivacy(e.target.checked)}
                      className="mt-0.5 accent-[var(--portal-600)]"
                    />
                    <span>
                      {isAr
                        ? 'أوافق على سياسة الخصوصية وحماية بيانات العملاء (منفصلة عن صلاحيات المشرف الأعلى).'
                        : 'I accept the Privacy Policy and customer data protection rules (separate from SuperAdmin policies).'}
                    </span>
                  </label>
                </div>

                <div
                  className="pt-4 border-t flex items-center justify-between gap-3"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <button
                    type="button"
                    onClick={() => goStep(1)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold border flex items-center gap-1.5 cursor-pointer"
                    style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>{isAr ? 'السابق' : 'Back'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={busy || !acceptTerms || !acceptPrivacy}
                    onClick={handleNextFromStep3}
                    className="px-5 sm:px-7 py-2.5 rounded-xl font-bold text-white flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-60"
                    style={{ background: 'var(--portal-cta)' }}
                  >
                    <Zap className="w-4 h-4 text-emerald-300" />
                    <span>{isAr ? 'تثبيت وإنشاء المتجر' : 'Install Store Now'}</span>
                  </button>
                </div>
              </>
            )}

            {/* ================= STEP 4 ================= */}
            {step === 3 && (
              <div className="py-4 sm:py-6 space-y-6 max-w-xl mx-auto text-center">
                <div
                  className="w-16 h-16 rounded-2xl mx-auto flex items-center justify-center text-white shadow-md animate-pulse"
                  style={{ background: 'var(--portal-cta)' }}
                >
                  <Server className="w-8 h-8" />
                </div>
                <div>
                  <h2 className="text-xl font-black" style={{ color: 'var(--text)' }}>
                    {isAr ? 'جاري تثبيت وتكوين متجرك…' : 'Installing & Provisioning Your Store…'}
                  </h2>
                  <p className="text-xs mt-1" style={{ color: 'var(--muted)' }}>
                    {isAr
                      ? 'يرجى الانتظار بينما نعد قاعدة البيانات والنطاق والثيم.'
                      : 'Please wait while we set up database, domain, and theme.'}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <div
                    className="h-3 w-full rounded-full overflow-hidden p-0.5 border"
                    style={{ background: 'var(--hover-bg)', borderColor: 'var(--border)' }}
                  >
                    <div
                      className="h-full rounded-full transition-all duration-500 ease-out"
                      style={{
                        width: `${installProgress}%`,
                        background: 'linear-gradient(90deg, var(--portal-cta), #10b981)',
                      }}
                    />
                  </div>
                  <div className="flex justify-between text-[11px] font-mono font-bold" style={{ color: 'var(--muted)' }}>
                    <span>{isAr ? 'حالة التثبيت' : 'Installation Status'}</span>
                    <span>{installProgress}%</span>
                  </div>
                </div>

                <div
                  className="text-start p-4 rounded-2xl border space-y-2"
                  style={{
                    background: 'var(--glass-fill, var(--hover-bg))',
                    borderColor: 'var(--border)',
                  }}
                >
                  {INSTALL_CHECKLIST.map((item) => {
                    const isDone = completedAnimationSteps.includes(item.id);
                    return (
                      <div
                        key={item.id}
                        className={`flex items-center gap-2.5 text-xs transition-all duration-300 ${
                          isDone ? 'opacity-100 font-bold translate-x-0' : 'opacity-40'
                        }`}
                        style={{ color: isDone ? 'var(--text)' : 'var(--muted)' }}
                      >
                        <span
                          className={`w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-bold ${
                            isDone ? 'bg-emerald-600 text-white scale-110' : ''
                          }`}
                          style={!isDone ? { background: 'var(--hover-bg)', color: 'var(--muted)' } : undefined}
                        >
                          {isDone ? '✓' : '•'}
                        </span>
                        <span>{item.text}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ================= STEP 5 ================= */}
            {step === 4 && (
              <div className="py-4 sm:py-6 space-y-6 max-w-2xl mx-auto text-center">
                <div className="w-16 h-16 rounded-full mx-auto flex items-center justify-center shadow-sm bg-emerald-100 text-emerald-600 animate-in zoom-in duration-300">
                  <Sparkles className="w-8 h-8" />
                </div>
                <div>
                  <h2
                    className="text-2xl sm:text-3xl font-black flex items-center justify-center gap-2 flex-wrap"
                    style={{ color: 'var(--text)' }}
                  >
                    <span>{isAr ? 'طلبك قيد الانتظار' : 'YOUR REQUEST IS WAITING'}</span>
                    <CheckCircle2 className="w-6 h-6 text-emerald-500" />
                  </h2>
                  <p className="text-xs sm:text-sm mt-1 max-w-lg mx-auto" style={{ color: 'var(--muted)' }}>
                    {isAr
                      ? 'تم حفظ التسجيل. لوحة التحكم تُفتح بعد موافقة الإدارة، ثم يصلك رمز الدخول على بريدك.'
                      : 'Registration is saved. The dashboard opens after Master approval, then the login OTP arrives in your email.'}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-start">
                  <div
                    className="p-4 rounded-xl border space-y-2"
                    style={{ background: 'var(--glass-fill)', borderColor: 'var(--border)' }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>
                        {isAr ? 'لوحة تحكم المتجر' : 'Store Dashboard'}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(dashboardUrl, 'dashboard')}
                        className="text-xs flex items-center gap-1 cursor-pointer"
                        style={{ color: 'var(--muted)' }}
                      >
                        {copiedLink === 'dashboard' ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {copiedLink === 'dashboard'
                            ? isAr
                              ? 'تم النسخ'
                              : 'Copied'
                            : isAr
                              ? 'نسخ'
                              : 'Copy'}
                        </span>
                      </button>
                    </div>
                    <p className="text-xs font-mono font-bold truncate" style={{ color: 'var(--text)' }} dir="ltr">
                      {dashboardUrl}
                    </p>
                  </div>

                  <div
                    className="p-4 rounded-xl border space-y-2"
                    style={{ background: 'var(--glass-fill)', borderColor: 'var(--border)' }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600">
                        {hostingOption === 'custom'
                          ? isAr
                            ? 'المتجر العام (نطاق مخصص)'
                            : 'Public Store (Custom Domain)'
                          : isAr
                            ? 'المتجر العام'
                            : 'Public Storefront'}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(publicStorefrontUrl, 'storefront')}
                        className="text-xs flex items-center gap-1 cursor-pointer"
                        style={{ color: 'var(--muted)' }}
                      >
                        {copiedLink === 'storefront' ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {copiedLink === 'storefront'
                            ? isAr
                              ? 'تم النسخ'
                              : 'Copied'
                            : isAr
                              ? 'نسخ'
                              : 'Copy'}
                        </span>
                      </button>
                    </div>
                    <p className="text-xs font-mono font-bold truncate" style={{ color: 'var(--text)' }} dir="ltr">
                      {publicStorefrontUrl}
                    </p>
                  </div>
                </div>

                <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => onSuccess(installedStoreId || storeSlug)}
                    className="w-full sm:w-auto px-8 py-3 rounded-xl font-bold text-white text-xs shadow-md cursor-pointer flex items-center justify-center gap-2"
                    style={{ background: 'var(--portal-cta)' }}
                  >
                    <Store className="w-4 h-4" />
                    <span>{isAr ? 'الذهاب لتسجيل الدخول' : 'Go to login'}</span>
                  </button>
                  <a
                    href={publicStorefrontUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full sm:w-auto px-6 py-3 rounded-xl font-semibold text-xs border transition-colors flex items-center justify-center gap-2 cursor-pointer"
                    style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>{isAr ? 'زيارة المتجر العام' : 'Visit Public Storefront'}</span>
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Payment info modal — NO fake confirm unlock */}
      <GlobalModal
        isOpen={showPlanPaymentModal}
        onClose={() => setShowPlanPaymentModal(false)}
        aria-label={isAr ? 'معلومات الدفع' : 'Payment information'}
        contentClassName="max-w-md"
      >
        <div
          className="w-full rounded-2xl border overflow-hidden shadow-2xl"
          style={{
            background: 'var(--glass-fill-strong, var(--surface))',
            borderColor: 'var(--glass-border, var(--border))',
            backdropFilter: 'blur(18px)',
          }}
        >
          <div
            className="px-5 py-4 text-white flex items-center justify-between"
            style={{ background: 'var(--portal-cta)' }}
          >
            <div className="flex items-center gap-2">
              <CreditCard className="w-5 h-5 opacity-90" />
              <h3 className="font-bold text-sm">
                {isAr ? 'دفع اشتراك الباقة' : 'Plan Subscription Payment'}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setShowPlanPaymentModal(false)}
              className="opacity-80 hover:opacity-100 cursor-pointer"
              aria-label={isAr ? 'إغلاق' : 'Close'}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-5 space-y-4 text-xs" style={{ color: 'var(--text)' }}>
            <div
              className="p-3 rounded-xl border"
              style={{ background: 'var(--hover-bg)', borderColor: 'var(--border)' }}
            >
              <div className="flex justify-between gap-2">
                <span style={{ color: 'var(--muted)' }}>{isAr ? 'الباقة' : 'Plan'}</span>
                <span className="font-bold">{isAr ? selectedPlanMeta.nameAr : selectedPlanMeta.nameEn}</span>
              </div>
              <div className="flex justify-between mt-1 pt-1 border-t font-black text-sm" style={{ borderColor: 'var(--border)' }}>
                <span>{isAr ? 'المبلغ المستحق' : 'Amount due'}</span>
                <span style={{ color: 'var(--accent)' }}>{money(dueToday)}</span>
              </div>
            </div>

            <div
              className="flex items-start gap-2 p-3 rounded-xl border"
              style={{
                borderColor: '#10b98155',
                background: 'color-mix(in srgb, #10b981 10%, transparent)',
              }}
            >
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <p>
                {isAr
                  ? 'لا يوجد تأكيد دفع وهمي هنا. بعد إتمام التحويل أو بوابة الدفع الحقيقية يُصدر المدير دعوة مدفوعة لتفعيل الباقة.'
                  : 'There is no fake Instant confirm here. After real bank transfer or gateway payment, Master issues a paid invite to unlock the plan.'}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setPlan('free');
                  setShowPlanPaymentModal(false);
                  toast(
                    isAr ? 'تم اختيار الباقة المجانية' : 'Free plan selected',
                    'success',
                  );
                }}
                className="px-4 py-2 rounded-xl border font-semibold cursor-pointer"
                style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
              >
                {isAr ? 'المتابعة بالمجاني' : 'Continue with Free'}
              </button>
              <button
                type="button"
                onClick={() => setShowPlanPaymentModal(false)}
                className="px-5 py-2 rounded-xl font-bold text-white cursor-pointer"
                style={{ background: 'var(--portal-cta)' }}
              >
                {isAr ? 'حسناً' : 'Got it'}
              </button>
            </div>
          </div>
        </div>
      </GlobalModal>

      {/* Validation / status popup */}
      <GlobalModal
        isOpen={Boolean(alert)}
        onClose={() => setAlert(null)}
        aria-label={alert?.title || (isAr ? 'تنبيه' : 'Alert')}
        contentClassName="max-w-sm"
        role="alertdialog"
      >
        {alert && (
          <div
            className="w-full rounded-2xl border p-5 shadow-2xl"
            style={{
              background: 'var(--glass-fill-strong, var(--surface))',
              borderColor: 'var(--glass-border, var(--border))',
              backdropFilter: 'blur(16px)',
              animation: 'unity-modal-rise var(--motion-med, 220ms) var(--motion-ease, cubic-bezier(0.22, 1, 0.36, 1)) both',
            }}
          >
            <div className="flex items-start gap-3">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  alert.kind === 'success'
                    ? 'bg-emerald-100 text-emerald-700'
                    : alert.kind === 'error'
                      ? 'bg-rose-100 text-rose-700'
                      : alert.kind === 'warning'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-slate-100 text-slate-700'
                }`}
              >
                {alert.kind === 'success' ? (
                  <CheckCircle2 className="w-5 h-5" />
                ) : (
                  <AlertTriangle className="w-5 h-5" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="font-black text-sm" style={{ color: 'var(--text)' }}>
                  {alert.title}
                </h3>
                <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--muted)' }}>
                  {alert.message}
                </p>
              </div>
            </div>
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setAlert(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer"
                style={{ background: 'var(--portal-cta)' }}
              >
                {isAr ? 'حسناً' : 'OK'}
              </button>
            </div>
          </div>
        )}
      </GlobalModal>

      {/* Success celebration popup */}
      <GlobalModal
        isOpen={showSuccessPopup}
        onClose={() => setShowSuccessPopup(false)}
        aria-label={isAr ? 'نجاح التثبيت' : 'Installation success'}
        contentClassName="max-w-sm"
      >
        <div
          className="w-full rounded-2xl border p-6 text-center shadow-2xl animate-in zoom-in duration-300"
          style={{
            background: 'var(--glass-fill-strong, var(--surface))',
            borderColor: 'var(--glass-border, var(--border))',
            backdropFilter: 'blur(18px)',
          }}
        >
          <div className="w-14 h-14 mx-auto rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mb-3">
            <Sparkles className="w-7 h-7" />
          </div>
          <h3 className="text-lg font-black" style={{ color: 'var(--text)' }}>
            {isAr ? 'تم بنجاح!' : 'Success!'}
          </h3>
          <p className="text-xs mt-1" style={{ color: 'var(--muted)' }}>
            {isAr
          ? 'طلبك بانتظار موافقة الإدارة. بعد الموافقة سجّل الدخول برمز التحقق على بريدك.'
          : 'Your request is waiting for Master approval. After approval, sign in with the OTP sent to your email.'}
          </p>
          <button
            type="button"
            onClick={() => setShowSuccessPopup(false)}
            className="mt-4 px-6 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer"
            style={{ background: 'var(--portal-cta)' }}
          >
            {isAr ? 'متابعة' : 'Continue'}
          </button>
        </div>
      </GlobalModal>

      <style>{`
        .wizard-step-enter {
          animation: wizardFadeSlide 0.35s ease-out;
        }
        @keyframes wizardFadeSlide {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @media (max-width: 640px) {
          .wizard-glass {
            border-radius: 1rem;
          }
        }
      `}</style>
    </Shell>
  );
};

function Shell({
  theme,
  dir,
  locale,
  children,
}: {
  theme: string;
  dir: 'ltr' | 'rtl';
  locale: string;
  children: React.ReactNode;
}) {
  return (
    <div
      dir={dir}
      lang={locale}
      data-theme={theme}
      data-portal="store"
      className="portal-auth-shell min-h-screen flex items-center justify-center p-3 sm:p-6"
      style={{ background: 'var(--bg)', color: 'var(--text)' }}
    >
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            theme === 'dark'
              ? 'radial-gradient(ellipse 80% 50% at 50% -10%, rgba(16,96,111,0.55) 0%, transparent 60%), radial-gradient(ellipse 50% 40% at 100% 100%, rgba(16,185,129,0.12) 0%, transparent 50%)'
              : 'radial-gradient(ellipse 80% 50% at 50% -10%, rgba(152,216,208,0.85) 0%, transparent 60%), radial-gradient(ellipse 50% 40% at 100% 100%, rgba(16,185,129,0.18) 0%, transparent 50%)',
        }}
      />
      <div className="relative w-full flex justify-center">{children}</div>
    </div>
  );
}

function Field({
  label,
  children,
  required,
  error,
}: {
  label: string;
  children: React.ReactNode;
  required?: boolean;
  error?: string;
}) {
  return (
    <div className="min-w-0">
      <label className="text-[11px] font-bold block mb-1" style={{ color: 'var(--text)' }}>
        {label}
        {required ? <span className="text-rose-500 ms-0.5">*</span> : null}
      </label>
      <div className="relative">{children}</div>
      {error ? <p className="mt-1 text-[10px] font-semibold text-rose-600">{error}</p> : null}
    </div>
  );
}

function inputClass(hasError: boolean): string {
  return `w-full px-3 py-2.5 text-xs rounded-xl border outline-none transition-all duration-150 focus:ring-2 focus:ring-[var(--accent)] ${
    hasError ? 'border-rose-500 ring-1 ring-rose-400' : ''
  }`;
}

const inputStyle: React.CSSProperties = {
  background: 'var(--glass-fill, var(--bg))',
  borderColor: 'var(--glass-border-soft, var(--border))',
  color: 'var(--text)',
  backdropFilter: 'blur(8px)',
};
