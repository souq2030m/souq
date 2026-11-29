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
  trial?: AiTrialStatus | null;
  onPaymentSuccess?: () => void;
};

type PayMethod = 'bank' | 'wallet';

/** Fallback only if API packages empty — IDs match live Hostinger catalog. */
const FALLBACK_PACKAGES: AiPaymentPackage[] = [
  {
    id: 'ai_starter',
    level: 'low',
    label_en: 'AI Growth Pro',
    label_ar: 'ذكاء النمو المتقدم',
    price_sar: 199,
    includes_en: '300 AI chat msgs/mo · 30 studio images · 0 videos · 100 Q&A',
    includes_ar: '٣٠٠ رسالة شهرياً · ٣٠ صورة استوديو · ٠ فيديو · ١٠٠ سؤال',
    image_quota: 30,
    text_tokens: 300000,
    auto_questions: 100,
    calling_minutes: 30,
  },
  {
    id: 'ai_pro',
    level: 'medium',
    label_en: 'AI Growth Plus',
    label_ar: 'ذكاء النمو بلس',
    price_sar: 249,
    includes_en: '600 AI chat msgs/mo · 60 studio images · 0 videos · 200 Q&A',
    includes_ar: '٦٠٠ رسالة شهرياً · ٦٠ صورة استوديو · ٠ فيديو · ٢٠٠ سؤال',
    image_quota: 60,
    text_tokens: 600000,
    auto_questions: 200,
    calling_minutes: 60,
  },
  {
    id: 'ai_enterprise',
    level: 'high',
    label_en: 'AI Premium Suite',
    label_ar: 'باقة الذكاء المميزة',
    price_sar: 499,
    includes_en: '1,500 AI chat msgs/mo · 120 studio images · 3 promo videos · 500 Q&A',
    includes_ar: '١٬٥٠٠ رسالة شهرياً · ١٢٠ صورة استوديو · ٣ فيديوهات · ٥٠٠ سؤال',
    image_quota: 120,
    text_tokens: 1500000,
    auto_questions: 500,
    calling_minutes: 120,
  },
];

function shellStyle(): React.CSSProperties {
  return {
    background: 'var(--surface)',
    color: 'var(--text)',
    borderColor: 'var(--border)',
  };
}

function inputStyle(): React.CSSProperties {
  return {
    background: 'var(--surface)',
    color: 'var(--text)',
    borderColor: 'var(--border)',
  };
}

export const StoreAiPaymentModal: React.FC<Props> = ({
  isOpen,
  onClose,
  isAr,
  storeId,
  packages,
  bankDetails,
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
    setPayMethod(bankReady ? 'bank' : walletReady ? 'wallet' : 'bank');
  }, [isOpen, displayPackages, bankReady, walletReady]);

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
        {/* Header */}
        <div
          className="px-5 sm:px-6 py-4 border-b flex items-center justify-between gap-3"
          style={{
            borderColor: 'var(--border)',
            background: 'color-mix(in srgb, var(--accent) 8%, var(--surface))',
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-10 h-10 rounded-xl text-white flex items-center justify-center shrink-0"
              style={{ background: 'var(--portal-cta)' }}
            >
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-black truncate" style={{ color: 'var(--text)' }}>
                {isAr ? 'ترقية وكلاء الذكاء الاصطناعي' : 'Upgrade AI Agents'}
              </h2>
              <p className="text-xs mt-0.5 truncate" style={{ color: 'var(--muted)' }}>
                {isAr
                  ? '1) التجربة المجانية · 2) القفل بعد الاستهلاك · 3) اختر الباقة وادفع بإيصال حقيقي'
                  : '1) Free trial · 2) Lock when used up · 3) Pick a plan & pay with a real slip'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer"
            style={{ borderColor: 'var(--border)', color: 'var(--muted)', background: 'var(--surface)' }}
            aria-label={isAr ? 'إغلاق' : 'Close'}
          >
            <X className="w-4 h-4" />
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
                  borderColor: 'var(--border)',
                  background: isPaid
                    ? 'color-mix(in srgb, #10b981 8%, var(--surface))'
                    : isTrialActive
                      ? 'color-mix(in srgb, var(--accent) 8%, var(--surface))'
                      : 'color-mix(in srgb, #f59e0b 10%, var(--surface))',
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    {isPaid ? (
                      <ShieldCheck className="w-5 h-5 shrink-0" style={{ color: '#059669' }} />
                    ) : isTrialActive ? (
                      <Gift className="w-5 h-5 shrink-0" style={{ color: 'var(--accent)' }} />
                    ) : (
                      <Lock className="w-5 h-5 shrink-0" style={{ color: '#d97706' }} />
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
                        background: isTrialExhausted ? '#f59e0b' : 'var(--accent)',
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
                    const popular = pkg.level === 'medium' || Number(pkg.price_sar) === 249;
                    return (
                      <button
                        key={pkg.id}
                        type="button"
                        onClick={() => setSelectedPkgId(pkg.id)}
                        className="text-start rounded-xl p-4 border transition-all cursor-pointer relative"
                        style={{
                          borderColor: active ? 'var(--accent)' : 'var(--border)',
                          background: active
                            ? 'color-mix(in srgb, var(--accent) 10%, var(--surface))'
                            : 'var(--surface)',
                          boxShadow: active ? '0 0 0 1px var(--accent)' : undefined,
                        }}
                      >
                        {popular && (
                          <span
                            className="absolute -top-2 end-3 px-2 py-0.5 rounded-full text-[9px] font-black text-white"
                            style={{ background: 'var(--portal-cta)' }}
                          >
                            {isAr ? 'الأكثر طلباً' : 'Popular'}
                          </span>
                        )}
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <div>
                            <div className="text-xs font-black" style={{ color: 'var(--text)' }}>
                              {isAr ? pkg.label_ar : pkg.label_en}
                            </div>
                            <div className="text-[10px] mt-0.5" style={{ color: 'var(--muted)' }}>
                              {pkg.level === 'low'
                                ? isAr
                                  ? 'للمتاجر الجديدة'
                                  : 'For new stores'
                                : pkg.level === 'medium'
                                  ? isAr
                                    ? 'للمتاجر النامية'
                                    : 'For growing stores'
                                  : isAr
                                    ? 'لحجم أعلى'
                                    : 'For high volume'}
                            </div>
                          </div>
                          <div className="text-end shrink-0">
                            <span className="text-lg font-black" style={{ color: 'var(--accent)' }}>
                              {pkg.price_sar}
                            </span>
                            <span className="text-[10px] font-bold ms-1" style={{ color: 'var(--muted)' }}>
                              {isAr ? 'ر.س/شهر' : 'SAR/mo'}
                            </span>
                          </div>
                        </div>
                        <ul className="space-y-1.5 text-[11px] pt-2 border-t" style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}>
                          <li className="flex items-center gap-1.5">
                            <Check className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                            <span>
                              <strong style={{ color: 'var(--text)' }}>{pkg.image_quota ?? '—'}</strong>{' '}
                              {isAr ? 'صورة / شهر' : 'images / mo'}
                            </span>
                          </li>
                          <li className="flex items-center gap-1.5">
                            <Check className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                            <span>
                              <strong style={{ color: 'var(--text)' }}>
                                {(pkg.text_tokens ?? 0).toLocaleString()}
                              </strong>{' '}
                              {isAr ? 'رمز نص' : 'text tokens'}
                            </span>
                          </li>
                          <li className="flex items-center gap-1.5">
                            <Check className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                            <span>
                              <strong style={{ color: 'var(--text)' }}>{pkg.calling_minutes ?? '—'}</strong>{' '}
                              {isAr ? 'دقيقة صوت' : 'voice minutes'}
                            </span>
                          </li>
                        </ul>
                        <div className="mt-3 text-[11px] font-bold" style={{ color: active ? 'var(--accent)' : 'var(--muted)' }}>
                          {active ? (isAr ? '✓ محددةقة المحددة' : '✓ Selected') : isAr ? 'اضغط للاختيار' : 'Click to select'}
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

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-3">
                  <button
                    type="button"
                    onClick={() => setPayMethod('bank')}
                    disabled={!bankReady}
                    className="px-3 py-3 rounded-xl border text-xs font-black flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    style={{
                      background: payMethod === 'bank' ? 'var(--portal-cta)' : 'var(--surface)',
                      color: payMethod === 'bank' ? '#fff' : 'var(--text)',
                      borderColor: 'var(--border)',
                    }}
                  >
                    <Building2 className="w-4 h-4" />
                    {isAr ? 'تحويل بنكي' : 'Bank transfer'}
                    {!bankReady && (
                      <span className="text-[10px] font-semibold opacity-90">
                        ({isAr ? 'غير مهيأ' : 'Not set'})
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => walletReady && setPayMethod('wallet')}
                    disabled={!walletReady}
                    className="px-3 py-3 rounded-xl border text-xs font-black flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    style={{
                      background: payMethod === 'wallet' ? 'var(--portal-cta)' : 'var(--surface)',
                      color: payMethod === 'wallet' ? '#fff' : 'var(--text)',
                      borderColor: 'var(--border)',
                    }}
                  >
                    <Wallet className="w-4 h-4" />
                    STC Pay
                    {!walletReady && (
                      <span className="text-[10px] font-semibold opacity-90">
                        ({isAr ? 'غير متصل' : 'Not Connected'})
                      </span>
                    )}
                  </button>
                </div>

                {/* Card / BNPL — honest Not Connected (no fake Instant pay) */}
                <div
                  className="rounded-xl border p-3 mb-3 flex flex-wrap items-center gap-3 text-xs"
                  style={{ borderColor: 'var(--border)', background: 'color-mix(in srgb, var(--muted) 6%, var(--surface))', color: 'var(--muted)' }}
                >
                  <CreditCard className="w-4 h-4 shrink-0" />
                  <span className="font-semibold">
                    {isAr
                      ? 'البطاقة البنكية الفورية وتابي/تمارا: غير متصلة بعد — الدفع المعتمد حالياً تحويل بنكي أو محفظة مع إيصال.'
                      : 'Instant card & Tabby/Tamara: Not Connected yet — use bank transfer or wallet + slip for now.'}
                  </span>
                </div>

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
                              background: 'color-mix(in srgb, #10b981 12%, var(--surface))',
                              color: '#059669',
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
                      <div className="text-xs font-semibold flex items-center gap-2" style={{ color: '#d97706' }}>
                        <Lock className="w-4 h-4" />
                        {isAr
                          ? 'بيانات البنك غير مهيأة من الماستر بعد'
                          : 'Bank details not configured by Master yet'}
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
                      <div className="text-xs font-semibold" style={{ color: '#d97706' }}>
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
                          style={{ background: 'color-mix(in srgb, #f43f5e 12%, var(--surface))', color: '#e11d48' }}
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
                        <div className="text-[10px] font-bold mt-0.5" style={{ color: '#059669' }}>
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
                style={{ borderColor: 'var(--border)' }}
              >
                <div className="text-xs" style={{ color: 'var(--muted)' }}>
                  {isAr ? 'المبلغ:' : 'Total:'}{' '}
                  <strong className="text-base" style={{ color: 'var(--accent)' }}>
                    {activePkg?.price_sar ?? '—'} {isAr ? 'ر.س' : 'SAR'}
                  </strong>
                </div>
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={onClose}
                    disabled={submitting}
                    className="flex-1 sm:flex-initial px-5 py-2.5 rounded-xl border text-xs font-bold cursor-pointer"
                    style={{ borderColor: 'var(--border)', color: 'var(--muted)', background: 'var(--surface)' }}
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
