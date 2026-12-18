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

/** Fallback only if API packages empty — limited offers 70→50 / 150→120 / 250→200. */
const FALLBACK_PACKAGES: AiPaymentPackage[] = [
  {
    id: 'ai_basic',
    level: 'low',
    label_en: 'AI Basic',
    label_ar: 'الذكاء الأساسي',
    list_price_sar: 70,
    price_sar: 50,
    effective_price_sar: 50,
    offer_active: true,
    includes_en: 'Offer 70→50 · 230 images · 3000 chat+bug fix · Video/Voice Coming Soon',
    includes_ar: 'عرض ٧٠←٥٠ · ٢٣٠ صورة · ٣٠٠٠ دردشة+إصلاح · فيديو/صوت قريباً',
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
    effective_price_sar: 120,
    offer_active: true,
    includes_en: 'Offer 150→120 · 550 images · 7200 chat+bug fix · Support · Automation · Soon',
    includes_ar: 'عرض ١٥٠←١٢٠ · ٥٥٠ صورة · ٧٢٠٠ دردشة+إصلاح · دعم · أتمتة · قريباً',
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
    effective_price_sar: 200,
    offer_active: true,
    includes_en: 'Offer 250→200 · 920 images · 12000 chat+bug fix · Full tools · Coming Soon',
    includes_ar: 'عرض ٢٥٠←٢٠٠ · ٩٢٠ صورة · ١٢٠٠٠ دردشة+إصلاح · كل الأدوات · قريباً',
    image_quota: 920,
    chat_messages: 12000,
    text_tokens: 10000000,
    auto_questions: 600,
    calling_minutes: 0,
    feat_video_coming_soon: true,
    feat_voice_coming_soon: true,
  },
];

function sellPrice(pkg: AiPaymentPackage): number {
  return Number(pkg.effective_price_sar ?? pkg.price_sar ?? 0);
}

function listPrice(pkg: AiPaymentPackage): number {
  return Number(pkg.list_price_sar ?? pkg.price_sar ?? 0);
}

function offerCountdown(endsAt?: string | null): string | null {
  if (!endsAt) return null;
  const end = new Date(endsAt).getTime();
  if (!Number.isFinite(end) || end <= Date.now()) return null;
  const ms = end - Date.now();
  const d = Math.floor(ms / 86400000);
  const h = Math.floor((ms % 86400000) / 3600000);
  if (d > 0) return `${d}d ${h}h`;
  const m = Math.floor((ms % 3600000) / 60000);
  return `${h}h ${m}m`;
}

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
    return [...src].sort((a, b) => sellPrice(a) - sellPrice(b));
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
  // Missing trial payload (API fail) ≠ exhausted — treat as active free trial until status loads.
  const isTrialActive = trial
    ? Boolean(trial.is_active && !trial.is_paid)
    : !isPaid;
  const isTrialExhausted = Boolean(
    trial && !isPaid && !isTrialActive && trialRemaining <= 0,
  );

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
              ? res.message_ar || 'تم الدفع — بانتظار تأكيد البوابة/الماستر'
              : res.message || 'Payment recorded — waiting gateway/Master confirmation',
            'success',
          );
          onPaymentSuccess?.();
        } else {
          toast(
            (isAr ? res.message_ar : res.message) ||
              (isAr ? 'الدفع بالبطاقة غير متاح — أرسل إيصال التحويل' : 'Card pay unavailable — submit bank proof'),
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
        amount_sar: sellPrice(activePkg),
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
                            ? 'تاجر جديد: 5 استخدامات مجانية مرة واحدة. ثم أساسي / ترقية بدفع حقيقي. المتاجر القديمة تحصل على فتح مجاني مرة واحدة.'
                            : 'New merchant: 5 free AI uses once. Then Basic / Upgrade with real pay. Old merchants get one-time free AI unlock.'}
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
                    const popular = pkg.level === 'medium';
                    const sell = sellPrice(pkg);
                    const list = listPrice(pkg);
                    const onOffer = Boolean(pkg.offer_active) || (list > sell && sell > 0);
                    const timer = offerCountdown(pkg.offer_ends_at);
                    const videoSoon = Boolean(pkg.feat_video_coming_soon ?? pkg.coming_soon?.video ?? true);
                    const voiceSoon = Boolean(pkg.feat_voice_coming_soon ?? pkg.coming_soon?.voice ?? true);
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
                        {onOffer && (
                          <span
                            className="absolute -top-2 start-3 px-2 py-0.5 rounded-full text-[9px] font-black text-white"
                            style={{ background: '#d97706' }}
                          >
                            {isAr ? 'عرض محدود' : 'Limited offer'}
                            {timer ? ` · ${timer}` : ''}
                          </span>
                        )}
                        <div className="flex items-start justify-between gap-2 mb-2 mt-1">
                          <div>
                            <div className="text-xs font-black" style={{ color: 'var(--text)' }}>
                              {isAr ? pkg.label_ar : pkg.label_en}
                            </div>
                            <div className="text-[10px] mt-0.5" style={{ color: 'var(--muted)' }}>
                              {pkg.level === 'low'
                                ? isAr
                                  ? 'أساسي — بعد التجربة المجانية'
                                  : 'Basic — after free trial'
                                : pkg.level === 'medium'
                                  ? isAr
                                    ? 'ترقية — للمتاجر النامية'
                                    : 'Upgrade — growing stores'
                                  : isAr
                                    ? 'ترقية عليا — حجم كبير'
                                    : 'Top upgrade — high volume'}
                            </div>
                          </div>
                          <div className="text-end shrink-0">
                            {onOffer && list > sell ? (
                              <div className="text-[11px] line-through" style={{ color: 'var(--muted)' }}>
                                {list} {isAr ? 'ر.س' : 'SAR'}
                              </div>
                            ) : null}
                            <span className="text-lg font-black" style={{ color: 'var(--accent)' }}>
                              {sell}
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
                                {(pkg.chat_messages ?? 0).toLocaleString()}
                              </strong>{' '}
                              {isAr ? 'دردشة + إصلاح' : 'chat + bug fix'}
                            </span>
                          </li>
                          {(videoSoon || voiceSoon) && (
                            <li className="flex items-center gap-1.5">
                              <Check className="w-3.5 h-3.5 shrink-0" style={{ color: '#d97706' }} />
                              <span style={{ color: '#d97706' }}>
                                {isAr ? 'فيديو وصوت — قريباً' : 'Video & Voice — Coming Soon'}
                              </span>
                            </li>
                          )}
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

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-3">
                  <button
                    type="button"
                    onClick={() => cardReady && setPayMethod('card')}
                    disabled={!cardReady}
                    className="px-3 py-3 rounded-xl border text-xs font-black flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    style={{
                      background: payMethod === 'card' ? 'var(--portal-cta)' : 'var(--surface)',
                      color: payMethod === 'card' ? '#fff' : 'var(--text)',
                      borderColor: 'var(--border)',
                    }}
                  >
                    <CreditCard className="w-4 h-4" />
                    {isAr ? 'بطاقة (مدى/فيزا)' : 'Card (Mada/Visa)'}
                    {!cardReady && (
                      <span className="text-[10px] font-semibold opacity-90">
                        ({isAr ? 'غير متصل' : 'Not Connected'})
                      </span>
                    )}
                  </button>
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

                {!cardReady && !bankReady && !walletReady && (
                  <div
                    className="rounded-xl border p-3 mb-3 flex flex-wrap items-center gap-3 text-xs"
                    style={{ borderColor: 'var(--border)', background: 'color-mix(in srgb, var(--muted) 6%, var(--surface))', color: 'var(--muted)' }}
                  >
                    <CreditCard className="w-4 h-4 shrink-0" />
                    <span className="font-semibold">
                      {isAr
                        ? 'لا توجد طريقة دفع مفعّلة بعد. الماستر يضبط ميسر أو بيانات التحويل البنكي الحقيقية.'
                        : 'No payment method connected yet. Master must set Moyasar or real bank transfer details.'}
                    </span>
                  </div>
                )}

                {payMethod === 'card' && cardReady && (
                  <div className="rounded-xl border p-4 space-y-3 mb-3" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>
                    <div className="text-xs font-black" style={{ color: 'var(--text)' }}>
                      {isAr ? 'دفع فوري عبر ميسر (مباشر)' : 'Instant Moyasar card payment'}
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
                    {activePkg ? sellPrice(activePkg) : '—'} {isAr ? 'ر.س' : 'SAR'}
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
