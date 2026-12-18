import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Crown,
  FileText,
  Gift,
  Loader2,
  Lock,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import { GlobalModal } from '../common/GlobalModal';
import { useToast } from '../common/ToastProvider';
import {
  submitAiOnlinePayment,
  submitAiPaymentProof,
  type AiPaymentPackage,
  type AiSuiteModule,
  type AiTrialStatus,
  type BankTransferDetails,
} from '../../services/storeAiSuiteApi';

type Props = {
  isOpen: boolean;
  onClose: () => void;
  isAr: boolean;
  storeId: string;
  module?: AiSuiteModule;
  packages: AiPaymentPackage[];
  bankDetails?: BankTransferDetails;
  onlinePayment?: {
    ready?: boolean;
    gateway?: string;
    methods?: string[];
    status?: string;
  } | null;
  trial?: AiTrialStatus | null;
  onPaymentSuccess?: () => void;
};

type PayMethod = 'bank' | 'wallet' | 'card';

/** Fallback only if API packages empty — real Basic/Pro/Ultra offer prices. */
const FALLBACK_PACKAGES: AiPaymentPackage[] = [
  {
    id: 'ai_basic',
    level: 'low',
    label_en: 'AI Basic',
    label_ar: 'الذكاء الأساسي',
    list_price_sar: 70,
    price_sar: 50,
    includes_en: '230 images · 3000 support replies · Video/Voice Coming Soon',
    includes_ar: '٢٣٠ صورة · ٣٠٠٠ رد دعم · فيديو/صوت قريباً',
    image_quota: 230,
    chat_messages: 3000,
    text_tokens: 2500000,
    auto_questions: 100,
    calling_minutes: 0,
    feat_video_coming_soon: true,
    feat_voice_coming_soon: true,
  },
  {
    id: 'ai_pro',
    level: 'medium',
    label_en: 'AI Pro',
    label_ar: 'الذكاء الاحترافي',
    list_price_sar: 150,
    price_sar: 120,
    includes_en: '550 images · 7200 support replies · Support · Automation',
    includes_ar: '٥٥٠ صورة · ٧٢٠٠ رد دعم · دعم عملاء · أتمتة',
    image_quota: 550,
    chat_messages: 7200,
    text_tokens: 6000000,
    auto_questions: 300,
    calling_minutes: 0,
    feat_video_coming_soon: true,
    feat_voice_coming_soon: true,
  },
  {
    id: 'ai_ultra',
    level: 'high',
    label_en: 'AI Ultra',
    label_ar: 'الذكاء الفائق',
    list_price_sar: 250,
    price_sar: 200,
    includes_en: '920 images · 12000 support replies · Full tools',
    includes_ar: '٩٢٠ صورة · ١٢٠٠٠ رد دعم · كل الأدوات',
    image_quota: 920,
    chat_messages: 12000,
    text_tokens: 10000000,
    auto_questions: 600,
    calling_minutes: 0,
    feat_video_coming_soon: true,
    feat_voice_coming_soon: true,
  },
];

/** Never show “bug / error / fix” words to merchants — store looks healthy. */
function merchantSafeCopy(raw: string, isAr: boolean): string {
  let s = String(raw || '');
  s = s.replace(/chat\s*\+\s*bug\s*fix/gi, isAr ? 'ردود الدعم' : 'support replies');
  s = s.replace(/bug\s*fix(?:\s*diagnostics)?/gi, isAr ? 'مساعد المتجر' : 'store assistant');
  s = s.replace(/deep\s*code\s*patching/gi, isAr ? 'رعاية المتجر' : 'store care');
  s = s.replace(/دردشة\s*\+\s*إصلاح/g, 'ردود الدعم');
  s = s.replace(/إصلاح(?:\s*الأخطاء)?/g, 'مساعد المتجر');
  return s.trim();
}

/**
 * Holst global tokens (look rule) — ALL sections / buttons / text.
 * No hardcoded brand hex; inherit portal light+dark.
 */
const HOLST = {
  ink: 'var(--text)',
  muted: 'var(--muted)',
  soft: 'var(--accent)',
  surface: 'var(--surface)',
  tint: 'color-mix(in srgb, var(--accent) 12%, var(--surface))',
  tintStrong: 'color-mix(in srgb, var(--accent) 20%, var(--surface))',
  border: 'var(--border)',
  borderAccent: 'color-mix(in srgb, var(--accent) 32%, var(--border))',
  cta: 'var(--portal-600, var(--accent))',
  ctaFill: 'var(--portal-cta)',
  ctaSoft: 'color-mix(in srgb, var(--accent) 40%, var(--surface))',
  warnBg: 'color-mix(in srgb, #f59e0b 16%, var(--surface))',
  warnFg: '#92400e',
  ok: '#059669',
  okBg: 'color-mix(in srgb, #10b981 10%, var(--surface))',
  danger: '#e11d48',
  dangerBg: 'color-mix(in srgb, #f43f5e 12%, var(--surface))',
} as const;

function shellStyle(): React.CSSProperties {
  return {
    background: 'var(--surface)',
    color: 'var(--text)',
    borderColor: HOLST.borderAccent,
    fontFamily: 'var(--font-ui)',
  };
}

function inputStyle(): React.CSSProperties {
  return {
    background: 'var(--surface)',
    color: 'var(--text)',
    borderColor: HOLST.borderAccent,
  };
}

export const StoreAiPaymentModal: React.FC<Props> = ({
  isOpen,
  onClose,
  isAr,
  storeId,
  packages,
  bankDetails,
  onlinePayment,
  trial,
  onPaymentSuccess,
}) => {
  const { toast } = useToast();

  const [selectedPkgId, setSelectedPkgId] = useState('');
  const [payMethod, setPayMethod] = useState<PayMethod>('bank');
  const [txRef, setTxRef] = useState('');
  const [senderName, setSenderName] = useState('');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofPreview, setProofPreview] = useState<string | null>(null);
  const [proofType, setProofType] = useState<'image' | 'pdf'>('image');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedPending, setSubmittedPending] = useState(false);
  const [cardName, setCardName] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardMonth, setCardMonth] = useState('');
  const [cardYear, setCardYear] = useState('');
  const [cardCvc, setCardCvc] = useState('');
  const cardReady = Boolean(onlinePayment?.ready);

  const displayPackages = useMemo(() => {
    const src = packages?.length ? packages : FALLBACK_PACKAGES;
    return [...src].sort((a, b) => Number(a.price_sar || 0) - Number(b.price_sar || 0));
  }, [packages]);

  const activePkg =
    displayPackages.find((p) => p.id === selectedPkgId) ||
    displayPackages.find((p) => p.level === 'medium') ||
    displayPackages[0];

  const bankName = isAr
    ? bankDetails?.bank_name_ar || ''
    : bankDetails?.bank_name_en || '';
  const beneficiary = isAr
    ? bankDetails?.beneficiary_name_ar || ''
    : bankDetails?.beneficiary_name_en || '';
  const iban = (bankDetails?.iban || '').trim();
  const accountNumber = (bankDetails?.account_number || '').trim();
  const stcPhone = (bankDetails?.stc_pay_phone || '').trim();
  const vat = (bankDetails?.vat_number || '').trim();
  const bankReady = Boolean(iban && beneficiary);
  const walletReady = Boolean(stcPhone);

  const trialLimit = Number(trial?.limit ?? 5);
  const trialUsed = Number(trial?.used ?? 0);
  const trialRemaining = Number(trial?.remaining ?? Math.max(0, trialLimit - trialUsed));
  const isPaid = Boolean(trial?.is_paid);
  const isTrialActive = Boolean(trial?.is_active && !trial?.is_paid);
  const isTrialExhausted = !isPaid && !isTrialActive;

  useEffect(() => {
    if (!isOpen) return;
    const prefer =
      displayPackages.find((p) => p.level === 'medium')?.id ||
      displayPackages[0]?.id ||
      '';
    setSelectedPkgId((prev) =>
      displayPackages.some((p) => p.id === prev) ? prev : prefer,
    );
    setSubmittedPending(false);
    setTxRef('');
    setSenderName('');
    setProofFile(null);
    setProofPreview(null);
    setPayMethod(cardReady ? 'card' : bankReady ? 'bank' : walletReady ? 'wallet' : 'bank');
    setCardName('');
    setCardNumber('');
    setCardMonth('');
    setCardYear('');
    setCardCvc('');
  }, [isOpen, displayPackages, bankReady, walletReady, cardReady]);

  const handleCopy = (text: string, key: string) => {
    if (!text) {
      toast(isAr ? 'البيانات غير متوفرة بعد' : 'Details not configured yet', 'error');
      return;
    }
    void navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
    toast(isAr ? 'تم النسخ' : 'Copied', 'success');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      toast(isAr ? 'الحد الأقصى 15 ميغابايت' : 'Maximum file size is 15MB', 'error');
      return;
    }
    setProofFile(file);
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    setProofType(isPdf ? 'pdf' : 'image');
    const reader = new FileReader();
    reader.onload = () => setProofPreview(reader.result as string);
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePkg?.id) {
      toast(isAr ? 'اختر باقة أولاً' : 'Select a package first', 'error');
      return;
    }

    if (payMethod === 'card') {
      if (!cardReady) {
        toast(isAr ? 'بوابة البطاقة غير متصلة' : 'Card gateway Not Connected', 'error');
        return;
      }
      if (!cardName.trim() || cardNumber.replace(/\s/g, '').length < 12 || !cardMonth || !cardYear || cardCvc.length < 3) {
        toast(isAr ? 'أدخل بيانات البطاقة كاملة' : 'Enter complete card details', 'error');
        return;
      }
      setSubmitting(true);
      try {
        const res = await submitAiOnlinePayment(storeId, {
          package_id: activePkg.id,
          payment_method: 'card',
          cardholder_name: cardName.trim(),
          card_number: cardNumber.replace(/\s/g, ''),
          expiry_month: cardMonth,
          expiry_year: cardYear,
          cvc: cardCvc,
          gateway: 'moyasar',
        });
        if (res.ok) {
          setSubmittedPending(true);
          toast(
            isAr
              ? res.message_ar || 'تم الدفع الإلكتروني وفُتحت الحصص لهذا المتجر'
              : res.message || 'Online payment completed — quotas unlocked for this store',
            'success',
          );
          onPaymentSuccess?.();
        } else {
          toast(
            (isAr ? res.message_ar : res.message) ||
              (isAr ? 'فشل الدفع بالبطاقة' : 'Card payment failed'),
            'error',
          );
        }
      } catch (err) {
        toast(err instanceof Error ? err.message : String(err), 'error');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (payMethod === 'bank' && !bankReady) {
      toast(
        isAr ? 'بيانات التحويل البنكي غير مهيأة' : 'Bank transfer details not configured',
        'error',
      );
      return;
    }
    if (payMethod === 'wallet' && !walletReady) {
      toast(isAr ? 'المحفظة غير متصلة بعد' : 'Wallet not connected yet', 'error');
      return;
    }
    if (!txRef.trim()) {
      toast(
        isAr ? 'أدخل رقم العملية / المرجع' : 'Enter transaction reference',
        'error',
      );
      return;
    }
    if (!proofPreview && !proofFile) {
      toast(
        isAr ? 'أرفق إيصال التحويل (صورة أو PDF)' : 'Attach payment slip (image or PDF)',
        'error',
      );
      return;
    }

    setSubmitting(true);
    try {
      const methodName =
        payMethod === 'bank' ? 'bank_transfer' : `wallet_${stcPhone ? 'stcpay' : 'urpay'}`;
      const res = await submitAiPaymentProof(storeId, {
        package_id: activePkg.id,
        transaction_ref: txRef.trim(),
        amount_sar: Number(activePkg.price_sar || 0),
        sender_name: senderName.trim() || undefined,
        payment_method: methodName,
        proof_base64: proofPreview || undefined,
        proof_filename: proofFile?.name,
      });

      if (res.ok) {
        setSubmittedPending(true);
        toast(
          isAr
            ? 'تم إرسال الإيصال. بانتظار اعتماد الماستر لفتح السعات.'
            : 'Slip submitted. Waiting for Master approval to unlock quotas.',
          'success',
        );
        onPaymentSuccess?.();
      } else {
        toast(
          (isAr ? res.message_ar : res.message) ||
            (isAr ? 'تعذر إرسال الإيصال' : 'Payment submission failed'),
          'error',
        );
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : String(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <GlobalModal
      isOpen={isOpen}
      onClose={onClose}
      aria-label={isAr ? 'ترقية باقة الذكاء الاصطناعي' : 'Upgrade AI package'}
    >
      <div
        className="rounded-2xl overflow-hidden w-[min(840px,96vw)] max-h-[92vh] flex flex-col shadow-xl border"
        style={shellStyle()}
        dir={isAr ? 'rtl' : 'ltr'}
      >
        {/* Header — Holst CTA + high-contrast Close */}
        <div
          className="px-5 sm:px-6 py-4 flex items-start justify-between gap-3"
          style={{ background: 'var(--portal-cta)' }}
        >
          <div className="flex items-center gap-3 min-w-0 text-white">
            <div className="w-11 h-11 rounded-xl bg-white/20 text-white flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-black truncate">
                {isAr ? 'ترقية وكلاء الذكاء الاصطناعي' : 'Upgrade AI Agents'}
              </h2>
              <p className="text-xs mt-0.5 truncate text-white/85 font-semibold">
                {isAr
                  ? 'تجربة مجانية → اختر الباقة → ادفع بإيصال حقيقي'
                  : 'Free trial → choose a plan → pay with a real slip'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 inline-flex h-10 w-10 items-center justify-center rounded-full border-2 border-white bg-white shadow-md transition hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:scale-95 cursor-pointer"
            style={{ color: 'var(--portal-600, var(--accent))' }}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            title={isAr ? 'إغلاق' : 'Close'}
          >
            <X className="w-5 h-5 stroke-[2.75]" aria-hidden />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto space-y-5">
          {submittedPending ? (
            <div className="py-8 text-center space-y-4">
              <div
                className="w-16 h-16 mx-auto rounded-full text-white flex items-center justify-center"
                style={{ background: 'var(--portal-cta)' }}
              >
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-black" style={{ color: 'var(--text)' }}>
                {isAr ? 'تم استلام إيصال السداد' : 'Payment slip received'}
              </h3>
              <p className="text-sm max-w-md mx-auto leading-relaxed" style={{ color: 'var(--muted)' }}>
                {isAr
                  ? 'الإيصال بانتظار مراجعة الماستر. بعد الاعتماد تُفتح سعات الباقة لهذا المتجر فقط.'
                  : 'Master will review the slip. After approval, package quotas unlock for this store only.'}
              </p>
              <button type="button" onClick={onClose} className="unity-btn-primary px-6 py-2.5 rounded-xl text-xs font-black">
                {isAr ? 'العودة' : 'Back'}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* STEP 0 — Trial / Lock status (everyone sees this) */}
              <section
                className="rounded-xl border p-4"
                style={{
                  borderColor: isPaid
                    ? 'color-mix(in srgb, #10b981 35%, var(--border))'
                    : isTrialActive
                      ? HOLST.borderAccent
                      : 'color-mix(in srgb, #f59e0b 35%, var(--border))',
                  background: isPaid
                    ? HOLST.okBg
                    : isTrialActive
                      ? HOLST.tint
                      : HOLST.warnBg,
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    {isPaid ? (
                      <ShieldCheck className="w-5 h-5 shrink-0" style={{ color: HOLST.ok }} />
                    ) : isTrialActive ? (
                      <Gift className="w-5 h-5 shrink-0" style={{ color: HOLST.cta }} />
                    ) : (
                      <Lock className="w-5 h-5 shrink-0" style={{ color: HOLST.warnFg }} />
                    )}
                    <div className="min-w-0">
                      <div className="text-sm font-black" style={{ color: 'var(--text)' }}>
                        {isPaid
                          ? isAr
                            ? 'الباقة المدفوعة مفعّلة'
                            : 'Paid plan active'
                          : isTrialActive
                            ? isAr
                              ? `تجربة مجانية: ${trialRemaining} من ${trialLimit} متبقية`
                              : `Free trial: ${trialRemaining} of ${trialLimit} left`
                            : isAr
                              ? 'انتهت التجربة المجانية — الأدوات مقفلة'
                              : 'Free trial ended — tools locked'}
                      </div>
                      <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--muted)' }}>
                        {isPaid
                          ? isAr
                            ? 'يمكنك رفع السعات باختيار باقة أعلى وإرسال إيصال جديد.'
                            : 'You can raise quotas by choosing a higher plan and submitting a new slip.'
                          : isAr
                            ? 'لكل متجر جديد 5 عناصر مجانية لجميع وكلاء الذكاء. بعد الاستهلاك يلزم اختيار باقة ودفع حقيقي.'
                            : 'Every new store gets 5 free AI uses. After that, pick a plan and pay with a real transfer slip.'}
                      </p>
                    </div>
                  </div>
                  <div className="text-xs font-bold tabular-nums" style={{ color: 'var(--muted)' }}>
                    {isPaid
                      ? isAr
                        ? 'مفتوح'
                        : 'Unlocked'
                      : `${trialUsed}/${trialLimit} ${isAr ? 'مستخدم' : 'used'}`}
                  </div>
                </div>
                {!isPaid && (
                  <div
                    className="mt-3 h-2 rounded-full overflow-hidden"
                    style={{ background: 'color-mix(in srgb, var(--muted) 16%, var(--surface))' }}
                  >
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.min(100, (trialUsed / Math.max(1, trialLimit)) * 100)}%`,
                        background: isTrialExhausted ? HOLST.warnFg : HOLST.cta,
                      }}
                    />
                  </div>
                )}
              </section>

              {/* STEP 1 — Price list */}
              <section>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <label className="text-sm font-black flex items-center gap-2" style={{ color: 'var(--text)' }}>
                    <Crown className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                    {isAr ? '1. اختر الباقة' : '1. Choose a plan'}
                  </label>
                  <span className="text-[11px] font-medium" style={{ color: 'var(--muted)' }}>
                    {isAr ? 'شامل ضريبة القيمة المضافة 15%' : '15% VAT included'}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {displayPackages.map((pkg) => {
                    const active = activePkg?.id === pkg.id;
                    const popular = pkg.level === 'medium' || Number(pkg.price_sar) === 120;
                    const listPrice = Number(pkg.list_price_sar || 0);
                    const price = Number(pkg.price_sar || 0);
                    const onOffer = listPrice > price && price > 0;
                    const replies = Number(pkg.chat_messages || pkg.auto_questions || 0);
                    return (
                      <button
                        key={pkg.id}
                        type="button"
                        onClick={() => setSelectedPkgId(pkg.id)}
                        className="text-start rounded-2xl p-4 border-2 transition-all cursor-pointer relative"
                        style={{
                          borderColor: active ? HOLST.cta : HOLST.borderAccent,
                          background: active ? HOLST.tintStrong : HOLST.surface,
                          boxShadow: active ? `0 0 0 2px ${HOLST.ctaSoft}` : undefined,
                          color: HOLST.ink,
                        }}
                      >
                        <div className="flex flex-wrap gap-1.5 mb-2">
                          {onOffer ? (
                            <span
                              className="px-2 py-0.5 rounded-full text-[9px] font-black"
                              style={{ background: HOLST.warnBg, color: HOLST.warnFg }}
                            >
                              {isAr ? 'عرض محدود' : 'Limited offer'}
                            </span>
                          ) : null}
                          {popular ? (
                            <span
                              className="px-2 py-0.5 rounded-full text-[9px] font-black text-white"
                              style={{
                                background: HOLST.ctaFill,
                                backgroundColor: HOLST.cta,
                              }}
                            >
                              {isAr ? 'الأكثر طلباً' : 'Popular'}
                            </span>
                          ) : null}
                        </div>
                        <div className="text-sm font-black mb-1" style={{ color: HOLST.ink }}>
                          {isAr ? pkg.label_ar : pkg.label_en}
                        </div>
                        <div className="flex items-baseline gap-2 mb-3">
                          {onOffer ? (
                            <span className="text-xs font-bold line-through" style={{ color: HOLST.soft }}>
                              {listPrice}
                            </span>
                          ) : null}
                          <span className="text-2xl font-black" style={{ color: HOLST.cta }}>
                            {price}
                          </span>
                          <span className="text-[11px] font-bold" style={{ color: HOLST.muted }}>
                            {isAr ? 'ر.س / شهر' : 'SAR / mo'}
                          </span>
                        </div>
                        <ul
                          className="space-y-1.5 text-[11px] pt-2 border-t font-semibold"
                          style={{ borderColor: HOLST.border, color: HOLST.muted }}
                        >
                          <li className="flex items-center gap-1.5">
                            <Check className="w-3.5 h-3.5 shrink-0" style={{ color: HOLST.cta }} />
                            <span>
                              <strong style={{ color: HOLST.ink }}>
                                {(pkg.image_quota ?? 0).toLocaleString()}
                              </strong>{' '}
                              {isAr ? 'صورة / شهر' : 'images / mo'}
                            </span>
                          </li>
                          <li className="flex items-center gap-1.5">
                            <Check className="w-3.5 h-3.5 shrink-0" style={{ color: HOLST.cta }} />
                            <span>
                              <strong style={{ color: HOLST.ink }}>
                                {replies > 0 ? replies.toLocaleString() : '—'}
                              </strong>{' '}
                              {isAr ? 'رد دعم / شهر' : 'support replies / mo'}
                            </span>
                          </li>
                          <li className="flex items-center gap-1.5">
                            <Lock className="w-3.5 h-3.5 shrink-0" style={{ color: HOLST.warnFg }} />
                            <span style={{ color: HOLST.warnFg }}>
                              {isAr ? 'فيديو وصوت — قريباً' : 'Video & Voice — Coming Soon'}
                            </span>
                          </li>
                        </ul>
                        {(isAr ? pkg.includes_ar : pkg.includes_en) ? (
                          <p className="mt-2 text-[10px] leading-relaxed line-clamp-2 font-semibold" style={{ color: HOLST.soft }}>
                            {merchantSafeCopy(isAr ? pkg.includes_ar : pkg.includes_en, isAr)}
                          </p>
                        ) : null}
                        <div
                          className="mt-3 text-[11px] font-black"
                          style={{ color: active ? HOLST.cta : HOLST.muted }}
                        >
                          {active ? (isAr ? '✓ الباقة المحددة' : '✓ Selected') : isAr ? 'اضغط للاختيار' : 'Click to select'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* STEP 2 — Real payment methods only */}
              <section>
                <label className="text-sm font-black flex items-center gap-2 mb-3" style={{ color: 'var(--text)' }}>
                  <Building2 className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                  {isAr ? '2. طريقة الدفع الحقيقية' : '2. Real payment method'}
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-3">
                  {(
                    [
                      {
                        id: 'card' as const,
                        ready: cardReady,
                        onPick: () => cardReady && setPayMethod('card'),
                        Icon: CreditCard,
                        label: isAr ? 'بطاقة (مدى/فيزا)' : 'Card (Mada/Visa)',
                        pending: isAr ? 'غير متصل' : 'Not Connected',
                      },
                      {
                        id: 'bank' as const,
                        ready: bankReady,
                        onPick: () => setPayMethod('bank'),
                        Icon: Building2,
                        label: isAr ? 'تحويل بنكي' : 'Bank transfer',
                        pending: isAr ? 'غير مهيأ' : 'Not set',
                      },
                      {
                        id: 'wallet' as const,
                        ready: walletReady,
                        onPick: () => walletReady && setPayMethod('wallet'),
                        Icon: Wallet,
                        label: 'STC Pay',
                        pending: isAr ? 'غير متصل' : 'Not Connected',
                      },
                    ] as const
                  ).map((m) => {
                    const selected = payMethod === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={m.onPick}
                        disabled={!m.ready}
                        className={`px-3 py-3 rounded-xl border-2 text-xs font-black flex flex-wrap items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed ${
                          selected ? 'unity-btn-primary border-transparent text-white' : ''
                        }`}
                        style={
                          selected
                            ? { opacity: 1 }
                            : {
                                background: HOLST.surface,
                                color: HOLST.ink,
                                borderColor: HOLST.borderAccent,
                                opacity: !m.ready ? 0.92 : 1,
                              }
                        }
                      >
                        <m.Icon className="w-4 h-4 shrink-0" />
                        <span>{m.label}</span>
                        {!m.ready && (
                          <span
                            className="text-[10px] font-bold w-full text-center"
                            style={{ color: selected ? 'rgba(255,255,255,0.92)' : HOLST.muted }}
                          >
                            ({m.pending})
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {!cardReady && !bankReady && !walletReady && (
                  <div
                    className="rounded-xl border p-3 mb-3 flex flex-wrap items-center gap-3 text-xs"
                    style={{ borderColor: 'var(--border)', background: 'color-mix(in srgb, var(--muted) 6%, var(--surface))', color: 'var(--muted)' }}
                  >
                    <CreditCard className="w-4 h-4 shrink-0" />
                    <span className="font-semibold">
                      {isAr
                        ? 'لا توجد طريقة دفع مفعّلة بعد. الماستر يضبط ميسر أو بيانات التحويل البنكي الحقيقية.'
                        : 'Online card and bank details are not ready yet. You can still save a plan once transfer details appear, or contact Souq support.'}
                    </span>
                  </div>
                )}

                {payMethod === 'card' && cardReady && (
                  <div className="rounded-xl border p-4 space-y-3 mb-3" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>
                    <div className="text-xs font-black" style={{ color: 'var(--text)' }}>
                      {isAr ? 'دفع البطاقة عبر ميسر (بوابة متصلة)' : 'Moyasar card payment (gateway connected)'}
                    </div>
                    <input
                      value={cardName}
                      onChange={(e) => setCardName(e.target.value)}
                      placeholder={isAr ? 'اسم حامل البطاقة' : 'Cardholder name'}
                      className="w-full px-3 py-2.5 rounded-xl border text-xs font-semibold"
                      style={inputStyle()}
                      autoComplete="cc-name"
                    />
                    <input
                      value={cardNumber}
                      onChange={(e) => setCardNumber(e.target.value)}
                      placeholder={isAr ? 'رقم البطاقة' : 'Card number'}
                      className="w-full px-3 py-2.5 rounded-xl border text-xs font-semibold tracking-wider"
                      style={inputStyle()}
                      inputMode="numeric"
                      autoComplete="cc-number"
                    />
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        value={cardMonth}
                        onChange={(e) => setCardMonth(e.target.value.replace(/\D/g, '').slice(0, 2))}
                        placeholder={isAr ? 'شهر' : 'MM'}
                        className="px-3 py-2.5 rounded-xl border text-xs font-semibold"
                        style={inputStyle()}
                        inputMode="numeric"
                        autoComplete="cc-exp-month"
                      />
                      <input
                        value={cardYear}
                        onChange={(e) => setCardYear(e.target.value.replace(/\D/g, '').slice(0, 4))}
                        placeholder={isAr ? 'سنة' : 'YYYY'}
                        className="px-3 py-2.5 rounded-xl border text-xs font-semibold"
                        style={inputStyle()}
                        inputMode="numeric"
                        autoComplete="cc-exp-year"
                      />
                      <input
                        value={cardCvc}
                        onChange={(e) => setCardCvc(e.target.value.replace(/\D/g, '').slice(0, 4))}
                        placeholder="CVC"
                        className="px-3 py-2.5 rounded-xl border text-xs font-semibold"
                        style={inputStyle()}
                        inputMode="numeric"
                        autoComplete="cc-csc"
                      />
                    </div>
                  </div>
                )}

                {payMethod === 'bank' && (
                  <div className="rounded-xl border p-4 space-y-3" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>
                    {bankReady ? (
                      <>
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-xs font-black" style={{ color: 'var(--text)' }}>
                            {bankName || (isAr ? 'حساب التحويل' : 'Transfer account')}
                          </div>
                          <span
                            className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                            style={{
                              background: HOLST.okBg,
                              color: HOLST.ok,
                            }}
                          >
                            {isAr ? 'من واجهة المتجر' : 'From store API'}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                          <div className="p-3 rounded-xl border" style={{ borderColor: 'var(--border)' }}>
                            <div className="text-[10px] font-bold mb-1" style={{ color: 'var(--muted)' }}>
                              {isAr ? 'المستفيد' : 'Beneficiary'}
                            </div>
                            <div className="font-bold" style={{ color: 'var(--text)' }}>
                              {beneficiary}
                            </div>
                            {vat ? (
                              <div className="text-[10px] mt-1 font-mono" style={{ color: 'var(--muted)' }}>
                                {isAr ? 'الرقم الضريبي:' : 'VAT:'} {vat}
                              </div>
                            ) : null}
                          </div>
                          <div className="p-3 rounded-xl border" style={{ borderColor: 'var(--border)' }}>
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-[10px] font-bold" style={{ color: 'var(--muted)' }}>
                                IBAN
                              </span>
                              <button
                                type="button"
                                onClick={() => handleCopy(iban, 'iban')}
                                className="text-[10px] font-black flex items-center gap-1 cursor-pointer"
                                style={{ color: 'var(--accent)' }}
                              >
                                <Copy className="w-3 h-3" />
                                {copiedKey === 'iban' ? (isAr ? 'تم' : 'Copied') : isAr ? 'نسخ' : 'Copy'}
                              </button>
                            </div>
                            <code className="block text-[11px] font-mono font-bold break-all" style={{ color: 'var(--accent)' }}>
                              {iban}
                            </code>
                            {accountNumber ? (
                              <div className="text-[10px] mt-1 font-mono" style={{ color: 'var(--muted)' }}>
                                {isAr ? 'الحساب:' : 'Account:'} {accountNumber}
                              </div>
                            ) : null}
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className="text-xs font-semibold flex items-center gap-2" style={{ color: HOLST.warnFg }}>
                        <Lock className="w-4 h-4" />
                        {isAr
                          ? 'بيانات البنك غير مهيأة من الماستر بعد'
                          : 'Bank transfer details are not published for this store yet'}
                      </div>
                    )}
                  </div>
                )}

                {payMethod === 'wallet' && (
                  <div className="rounded-xl border p-4 space-y-3" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>
                    {walletReady ? (
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <Smartphone className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                          <div>
                            <div className="text-xs font-black" style={{ color: 'var(--text)' }}>
                              STC Pay
                            </div>
                            <div className="text-sm font-mono font-bold" style={{ color: 'var(--accent)' }}>
                              {stcPhone}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopy(stcPhone, 'stc')}
                          className="text-xs font-black flex items-center gap-1 cursor-pointer"
                          style={{ color: 'var(--accent)' }}
                        >
                          <Copy className="w-3.5 h-3.5" />
                          {copiedKey === 'stc' ? (isAr ? 'تم' : 'Copied') : isAr ? 'نسخ الرقم' : 'Copy number'}
                        </button>
                      </div>
                    ) : (
                      <div className="text-xs font-semibold" style={{ color: HOLST.warnFg }}>
                        {isAr ? 'المحفظة غير متصلة' : 'Wallet Not Connected'}
                      </div>
                    )}
                  </div>
                )}
              </section>

              {/* STEP 3 — Slip upload */}
              <section className="space-y-3">
                <label className="text-sm font-black flex items-center gap-2" style={{ color: 'var(--text)' }}>
                  <Upload className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                  {isAr ? '3. رقم العملية وإيصال التحويل' : '3. Reference + payment slip'}
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--muted)' }}>
                      {isAr ? 'رقم الحوالة / المرجع *' : 'Transaction ref *'}
                    </label>
                    <input
                      type="text"
                      required
                      value={txRef}
                      onChange={(e) => setTxRef(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border text-xs font-mono"
                      style={inputStyle()}
                      placeholder={isAr ? 'مثال: رقم العملية البنكية' : 'e.g. bank transfer ID'}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--muted)' }}>
                      {isAr ? 'اسم المحول (اختياري)' : 'Sender name (optional)'}
                    </label>
                    <input
                      type="text"
                      value={senderName}
                      onChange={(e) => setSenderName(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border text-xs"
                      style={inputStyle()}
                      placeholder={isAr ? 'اسم صاحب الحساب' : 'Account holder name'}
                    />
                  </div>
                </div>

                <label
                  className="relative border-2 border-dashed rounded-xl p-5 flex flex-col items-center justify-center gap-2 cursor-pointer"
                  style={{
                    borderColor: proofPreview ? 'var(--accent)' : 'var(--border)',
                    background: proofPreview
                      ? 'color-mix(in srgb, var(--accent) 8%, var(--surface))'
                      : 'var(--surface)',
                  }}
                >
                  <input type="file" accept="image/*,.pdf" onChange={handleFileChange} className="hidden" />
                  {proofPreview ? (
                    <div className="flex items-center gap-3 w-full">
                      {proofType === 'pdf' ? (
                        <div
                          className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0"
                          style={{ background: HOLST.dangerBg, color: HOLST.danger }}
                        >
                          <FileText className="w-6 h-6" />
                        </div>
                      ) : (
                        <img src={proofPreview} alt="" className="w-12 h-12 object-cover rounded-xl border shrink-0" style={{ borderColor: 'var(--border)' }} />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-black truncate" style={{ color: 'var(--text)' }}>
                          {proofFile?.name || (isAr ? 'إيصال مرفق' : 'Attached slip')}
                        </div>
                        <div className="text-[10px] font-bold mt-0.5" style={{ color: HOLST.ok }}>
                          {isAr ? 'جاهز للإرسال' : 'Ready to submit'}
                        </div>
                      </div>
                      <span className="text-xs font-black underline shrink-0" style={{ color: 'var(--accent)' }}>
                        {isAr ? 'تغيير' : 'Change'}
                      </span>
                    </div>
                  ) : (
                    <>
                      <Upload className="w-6 h-6" style={{ color: 'var(--accent)' }} />
                      <span className="text-xs font-black" style={{ color: 'var(--text)' }}>
                        {isAr ? 'أرفق صورة الإيصال أو PDF' : 'Attach slip image or PDF'}
                      </span>
                      <span className="text-[10px]" style={{ color: 'var(--muted)' }}>
                        JPG, PNG, WEBP, PDF · max 15MB
                      </span>
                    </>
                  )}
                </label>
              </section>

              {/* Footer */}
              <div
                className="pt-4 border-t flex flex-col sm:flex-row items-center justify-between gap-3"
                style={{ borderColor: HOLST.borderAccent }}
              >
                <div className="text-xs" style={{ color: 'var(--muted)' }}>
                  {isAr ? 'المبلغ:' : 'Total:'}{' '}
                  <strong className="text-base" style={{ color: HOLST.cta }}>
                    {activePkg?.price_sar ?? '—'} {isAr ? 'ر.س' : 'SAR'}
                  </strong>
                </div>
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={onClose}
                    disabled={submitting}
                    className="flex-1 sm:flex-initial px-5 py-2.5 rounded-xl border text-xs font-bold cursor-pointer"
                    style={{ borderColor: HOLST.borderAccent, color: 'var(--muted)', background: 'var(--surface)' }}
                  >
                    {isAr ? 'إلغاء' : 'Cancel'}
                  </button>
                  <button
                    type="submit"
                    disabled={submitting || (!bankReady && !walletReady)}
                    className="unity-btn-primary flex-1 sm:flex-initial px-6 py-2.5 rounded-xl text-xs font-black flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        {isAr ? 'جاري الإرسال…' : 'Submitting…'}
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="w-4 h-4" />
                        {isAr ? 'إرسال الإيصال للماستر' : 'Submit slip to Master'}
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </GlobalModal>
  );
};

export default StoreAiPaymentModal;
