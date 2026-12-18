import React, { useState, useEffect } from 'react';
import {
  CreditCard,
  ShieldCheck,
  Smartphone,
  Lock,
  CheckCircle2,
  Calendar,
  Sparkles,
  Info,
  Clock,
  Layers,
  ChevronRight,
  RefreshCw,
  AlertCircle
} from 'lucide-react';
import {
  MadaIcon,
  ApplePayIcon,
  TabbyIcon,
  TamaraIcon,
  VisaIcon,
  MastercardIcon,
  CodIcon
} from '../../../themes/coffeeRoasters/components/PaymentIcons';
import {
  fetchStorefrontPaymentMethodsApi,
  initiateStorefrontPaymentApi,
  verifyStorefrontPaymentApi,
  uploadStorefrontBankTransferProof,
  type StorefrontBankAccount,
} from '../../../api/tenantApi';
import type { StorefrontPaymentMethod, PaymentVerifyResponse } from '../../../types';
import { guardUploadFile, uploadAcceptAttr, uploadGuardMessage } from '../../../utils/uploadFileGuard';

export type PaymentMethodId = 'mada' | 'apple_pay' | 'card' | 'tabby' | 'tamara' | 'cod' | 'bank_transfer';

export interface PaymentGatewaySelectorProps {
  storeId: string;
  totalAmount: number;
  selectedMethod: PaymentMethodId;
  onMethodChange: (method: PaymentMethodId) => void;
  language?: 'ar' | 'en';
  customerName?: string;
  customerPhone?: string;
  orderId?: string;
  onPaymentVerified?: (response: PaymentVerifyResponse) => void;
  className?: string;
  /** When false, COD tile stays visible but disabled (heavy / merchant-blocked products). */
  allowCod?: boolean;
  /** Bank transfer: pending proof file chosen before place-order (required for checkout). */
  onBankProofFileChange?: (file: File | null) => void;
  bankProofFileName?: string | null;
  /** When true, show that screenshot/proof is mandatory before checkout can continue. */
  requireBankProof?: boolean;
}

export const PaymentGatewaySelector: React.FC<PaymentGatewaySelectorProps> = ({
  storeId,
  totalAmount,
  selectedMethod,
  onMethodChange,
  language = 'ar',
  customerName = '',
  customerPhone = '',
  orderId = '',
  onPaymentVerified,
  className = '',
  allowCod = true,
  onBankProofFileChange,
  bankProofFileName = null,
  requireBankProof = true,
}) => {
  const isAr = language === 'ar';
  const installment4 = Math.round((totalAmount / 4) * 100) / 100;

  // Card details state
  const [cardNumber, setCardNumber] = useState('');
  const [cardHolder, setCardHolder] = useState(customerName || '');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [saveCard, setSaveCard] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [verificationFeedback, setVerificationFeedback] = useState<{
    tone: 'paid' | 'pending' | 'failed';
    message: string;
    reference?: string;
  } | null>(null);
  const [availableMethods, setAvailableMethods] = useState<StorefrontPaymentMethod[]>([]);
  const [bankAccount, setBankAccount] = useState<StorefrontBankAccount | null>(null);
  const [methodsLoading, setMethodsLoading] = useState(true);
  const [methodsError, setMethodsError] = useState<string | null>(null);
  const [proofBusy, setProofBusy] = useState(false);
  const [proofMsg, setProofMsg] = useState<string | null>(null);

  // Apple Pay modal state
  const [showApplePayModal, setShowApplePayModal] = useState(false);
  const [applePayStage, setApplePayStage] = useState<'idle' | 'scanning' | 'authorized'>('idle');

  const methodEnabled = (id: PaymentMethodId) => {
    if (id === 'cod' && !allowCod) return false;
    return availableMethods.some((m) => m.id === id && m.is_enabled !== false);
  };

  useEffect(() => {
    if (!allowCod && selectedMethod === 'cod') {
      onMethodChange('mada');
    }
  }, [allowCod, selectedMethod, onMethodChange]);

  const comingSoonLabel = isAr ? 'قريباً' : 'Coming Soon';

  /** Enabled = selectable; disabled = Coming Soon tile (still visible, not fake-connected). */
  const PaymentTileShell: React.FC<{
    id: PaymentMethodId;
    selectedClass: string;
    idleClass: string;
    children: React.ReactNode;
    radioClass: string;
  }> = ({ id, selectedClass, idleClass, children, radioClass }) => {
    const enabled = methodEnabled(id);
    if (!enabled) {
      return (
        <div
          className={`p-4 rounded-2xl border border-dashed border-neutral-200 bg-neutral-50/80 opacity-80 flex items-start justify-between gap-3 cursor-not-allowed`}
          aria-disabled="true"
        >
          <div className="space-y-1.5 min-w-0">{children}</div>
          <span className="text-[10px] font-extrabold shrink-0 px-2 py-0.5 rounded-md bg-neutral-200 text-neutral-700">
            {comingSoonLabel}
          </span>
        </div>
      );
    }
    return (
      <div
        onClick={() => onMethodChange(id)}
        className={`p-4 rounded-2xl cursor-pointer transition-all border flex items-start justify-between gap-3 ${
          selectedMethod === id ? selectedClass : idleClass
        }`}
      >
        <div className="space-y-1.5 min-w-0">{children}</div>
        <div
          className={`w-4 h-4 rounded-full mt-1 flex items-center justify-center shrink-0 ${
            selectedMethod === id ? radioClass : 'bg-neutral-300'
          }`}
        >
          {selectedMethod === id && <div className="w-2 h-2 rounded-full bg-white" />}
        </div>
      </div>
    );
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!storeId) {
        setAvailableMethods([]);
        setMethodsLoading(false);
        return;
      }
      setMethodsLoading(true);
      setMethodsError(null);
      try {
        const { methods: list, bankAccount: bank } = await fetchStorefrontPaymentMethodsApi(storeId);
        if (cancelled) return;
        setAvailableMethods(list);
        setBankAccount(bank);
        if (list.length > 0 && !list.some((m) => m.id === selectedMethod)) {
          onMethodChange(list[0].id as PaymentMethodId);
        }
      } catch {
        if (!cancelled) {
          setAvailableMethods([]);
          setMethodsError(isAr ? 'تعذر تحميل وسائل الدفع' : 'Could not load payment methods');
        }
      } finally {
        if (!cancelled) setMethodsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [storeId, isAr]);

  // Format card number with spaces (4 4 4 4)
  const handleCardNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/\D/g, '').slice(0, 16);
    const parts = raw.match(/[\s\S]{1,4}/g) || [];
    setCardNumber(parts.join(' '));
  };

  // Auto-detect Mada card prefixes
  const isMadaCard = (num: string) => {
    const clean = num.replace(/\s+/g, '');
    const madaBins = ['588845', '440647', '968208', '455708', '588846', '410621', '409201', '400861'];
    return madaBins.some(bin => clean.startsWith(bin)) || clean.startsWith('5888') || clean.startsWith('4406');
  };

  // Server-side payment session + verify (never invent paid — gateway must confirm)
  const handleGatewayPayment = async () => {
    setIsVerifying(true);
    setVerificationFeedback(null);

    if (!orderId && selectedMethod !== 'cod' && selectedMethod !== 'bank_transfer') {
      setVerificationFeedback({
        tone: 'failed',
        message: isAr ? 'رقم الطلب مطلوب لإتمام الدفع' : 'Order id is required to complete payment',
      });
      setIsVerifying(false);
      return;
    }

    try {
      const session = await initiateStorefrontPaymentApi({
        store_id: storeId,
        order_id: orderId || undefined,
        payment_method: selectedMethod,
        amount: totalAmount,
        customer_name: customerName,
        customer_phone: customerPhone,
      });

      if (session && (session as { checkout_ready?: boolean }).checkout_ready === false) {
        throw new Error(
          (session as { message?: string }).message ||
            (isAr ? 'بوابة الدفع غير متصلة' : 'Payment gateway not connected'),
        );
      }

      const gatewayProvider =
        selectedMethod === 'tabby'
          ? 'tabby'
          : selectedMethod === 'tamara'
            ? 'tamara'
            : selectedMethod === 'cod'
              ? 'cod'
              : selectedMethod === 'bank_transfer'
                ? 'bank_transfer'
                : 'moyasar';

      const effectiveOrderId = orderId || (session as { order_id?: string }).order_id || '';
      if (!effectiveOrderId) {
        setVerificationFeedback({
          tone: 'pending',
          message:
            selectedMethod === 'cod'
              ? isAr
                ? 'تم اختيار الدفع عند الاستلام — أكمل الطلب (لم يُسجّل الدفع بعد)'
                : 'Cash on delivery selected — complete the order (not paid yet)'
              : isAr
                ? 'تم اختيار التحويل البنكي — أكمل الطلب ثم حوّل المبلغ (بانتظار التأكيد)'
                : 'Bank transfer selected — complete the order, then transfer (awaiting confirmation)',
          reference: session.transaction_reference,
        });
        setIsVerifying(false);
        return;
      }

      const verifyRes = await verifyStorefrontPaymentApi({
        store_id: storeId,
        order_id: effectiveOrderId,
        gateway_provider: gatewayProvider,
        payment_method: selectedMethod,
        transaction_reference: session.transaction_reference || '',
        amount: totalAmount,
        payload: {
          card_last_four: cardNumber.replace(/\s/g, '').slice(-4) || undefined,
          brand:
            selectedMethod === 'mada'
              ? 'Mada'
              : selectedMethod === 'apple_pay'
                ? 'Apple Pay'
                : selectedMethod,
        },
      });

      const paid = Boolean(verifyRes.verified);
      const pending = !paid && verifyRes.status === 'pending';
      setVerificationFeedback({
        tone: paid ? 'paid' : pending ? 'pending' : 'failed',
        message:
          verifyRes.message ||
          (paid
            ? isAr
              ? 'تم تأكيد الدفع بنجاح'
              : 'Payment confirmed successfully'
            : pending
              ? isAr
                ? 'تم تسجيل العملية — بانتظار تأكيد المتجر (لم يُدفع بعد)'
                : 'Recorded — awaiting store confirmation (not paid yet)'
              : isAr
                ? 'فشل التحقق من الدفع — لم يُقبل الدفع'
                : 'Payment verification failed — not accepted'),
        reference: verifyRes.reference || session.transaction_reference,
      });

      if (onPaymentVerified) {
        onPaymentVerified(verifyRes);
      }
    } catch (err: any) {
      setVerificationFeedback({
        tone: 'failed',
        message:
          err?.message ||
          (isAr ? 'فشل الدفع — تحقق من إعدادات البوابة' : 'Payment failed — check gateway settings'),
      });
    } finally {
      setIsVerifying(false);
    }
  };

  // Apple Pay sheet → real initiate/verify only (no fake authorize success)
  const handleLaunchApplePay = () => {
    setShowApplePayModal(true);
    setApplePayStage('idle');
  };

  const handleAuthorizeApplePay = () => {
    setApplePayStage('scanning');
    setTimeout(() => {
      setShowApplePayModal(false);
      setApplePayStage('idle');
      void handleGatewayPayment();
    }, 800);
  };

  return (
    <div className={`space-y-5 ${className}`}>
      {/* Header with Security Trust Badge */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-neutral-200 min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          <CreditCard className="w-5 h-5 text-emerald-700 shrink-0" />
          <h3 className="font-extrabold text-sm sm:text-base text-neutral-900 leading-snug">
            {isAr ? 'وسيلة الدفع الإلكتروني المعتمدة' : 'Authorized Payment Gateways'}
          </h3>
        </div>
        <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 sm:px-2.5 py-1 rounded-full max-w-full">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span className="truncate">{isAr ? 'الدفع عبر مزودين مرخّصين عند التفعيل' : 'Licensed providers when connected'}</span>
        </div>
      </div>

      {methodsLoading && (
        <p className="text-xs text-neutral-500 font-medium">
          {isAr ? 'جاري تحميل وسائل الدفع…' : 'Loading payment methods…'}
        </p>
      )}
      {methodsError && (
        <p className="text-xs text-rose-600 font-medium flex items-center gap-1.5">
          <AlertCircle className="w-3.5 h-3.5" />
          {methodsError}
        </p>
      )}
      {!methodsLoading && !methodsError && availableMethods.length === 0 && (
        <p className="text-xs text-amber-700 font-medium">
          {isAr
            ? 'لا توجد وسائل دفع متصلة حالياً — الوسائل أدناه تظهر كـ قريباً حتى يفعّلها المتجر.'
            : 'No payment methods connected yet — options below show Coming Soon until the store enables them.'}
        </p>
      )}

      {/* Connected = selectable · Not connected = Coming Soon (never fake-enabled) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <PaymentTileShell
          id="mada"
          selectedClass="border-emerald-600 bg-emerald-50/70 shadow-sm ring-1 ring-emerald-600 font-bold"
          idleClass="border-neutral-200 bg-white hover:border-emerald-500/50 hover:bg-neutral-50/80"
          radioClass="bg-emerald-600"
        >
          <div className="flex items-center gap-2">
            <MadaIcon className="h-5" />
            <span className="text-[10px] font-extrabold bg-emerald-100 text-emerald-900 px-2 py-0.5 rounded-md">
              {isAr ? 'الأكثر استخداماً بالمملكة' : 'Most Popular'}
            </span>
          </div>
          <p className="font-bold text-neutral-900 text-xs pt-0.5">
            {isAr ? 'بطاقة مدى البنكية' : 'Mada Debit Card'}
          </p>
          <p className="text-[11px] text-neutral-500">
            {isAr ? 'خصم فوري مباشر من جميع البنوك السعودية' : 'Instant direct debit from all Saudi banks'}
          </p>
        </PaymentTileShell>

        <PaymentTileShell
          id="apple_pay"
          selectedClass="border-black bg-neutral-100 shadow-sm ring-1 ring-black font-bold"
          idleClass="border-neutral-200 bg-white hover:border-neutral-900 hover:bg-neutral-50/80"
          radioClass="bg-black"
        >
          <div className="flex items-center gap-2">
            <ApplePayIcon className="h-5" />
            <span className="text-[10px] font-extrabold bg-neutral-900 text-white px-2 py-0.5 rounded-md">
              {isAr ? 'نقرة واحدة' : '1-Tap'}
            </span>
          </div>
          <p className="font-bold text-neutral-900 text-xs pt-0.5">
            {isAr ? 'آبل باي' : 'Apple Pay'}
          </p>
          <p className="text-[11px] text-neutral-500">
            {isAr ? 'دفع فوري آمن ومحمي ببصمة الوجه واللمس' : 'FaceID / TouchID biometric checkout'}
          </p>
        </PaymentTileShell>

        <PaymentTileShell
          id="tabby"
          selectedClass="border-[#29E3A5] bg-[#3EFEBA]/15 shadow-sm ring-1 ring-[#29E3A5] font-bold"
          idleClass="border-neutral-200 bg-white hover:border-[#29E3A5] hover:bg-neutral-50/80"
          radioClass="bg-black"
        >
          <div className="flex items-center gap-2">
            <TabbyIcon className="h-5" />
            <span className="text-[10px] font-extrabold bg-[#3EFEBA] text-neutral-950 px-2 py-0.5 rounded-md">
              {isAr ? 'بدون فوائد' : '0% Interest'}
            </span>
          </div>
          <p className="font-bold text-neutral-900 text-xs pt-0.5">
            {isAr ? 'تابي: قسّمها على 4 دفعات شهرية' : 'Tabby: Split in 4 Monthly Payments'}
          </p>
          <p className="text-[11px] text-emerald-800 font-mono font-semibold">
            {isAr ? `${installment4}⃁ / شهرياً` : `SAR ${installment4} / month`}
          </p>
        </PaymentTileShell>

        <PaymentTileShell
          id="tamara"
          selectedClass="border-[#F1728A] bg-[#FFF0F3] shadow-sm ring-1 ring-[#F1728A] font-bold"
          idleClass="border-neutral-200 bg-white hover:border-[#F1728A] hover:bg-neutral-50/80"
          radioClass="bg-[#F1728A]"
        >
          <div className="flex items-center gap-2">
            <TamaraIcon className="h-5" />
            <span className="text-[10px] font-extrabold bg-[#F9A55B]/20 text-[#A04516] px-2 py-0.5 rounded-md">
              {isAr ? 'متوافقة مع الشريعة' : 'Sharia Certified'}
            </span>
          </div>
          <p className="font-bold text-neutral-900 text-xs pt-0.5">
            {isAr ? 'تمارا: قسّم فاتورتك على 4 دفعات' : 'Tamara: 4 Easy Installments'}
          </p>
          <p className="text-[11px] text-[#A04516] font-mono font-semibold">
            {isAr ? `${installment4}⃁ / شهرياً` : `SAR ${installment4} / month`}
          </p>
        </PaymentTileShell>

        <PaymentTileShell
          id="card"
          selectedClass="border-neutral-800 bg-neutral-50 shadow-sm ring-1 ring-neutral-800 font-bold"
          idleClass="border-neutral-200 bg-white hover:border-neutral-500 hover:bg-neutral-50/80"
          radioClass="bg-neutral-800"
        >
          <div className="flex items-center gap-2">
            <VisaIcon className="h-4" />
            <MastercardIcon className="h-4" />
          </div>
          <p className="font-bold text-neutral-900 text-xs pt-0.5">
            {isAr ? 'بطاقات الائتمان (فيزا / ماستركارد)' : 'Credit Card (Visa / Mastercard)'}
          </p>
          <p className="text-[11px] text-neutral-500">
            {isAr ? 'البطاقات الدولية والمحلية مع الحماية ثلاثية الأبعاد' : 'Local and international cards with 3D Secure'}
          </p>
        </PaymentTileShell>

        <PaymentTileShell
          id="cod"
          selectedClass="border-amber-600 bg-amber-50/70 shadow-sm ring-1 ring-amber-600 font-bold"
          idleClass="border-neutral-200 bg-white hover:border-amber-500 hover:bg-neutral-50/80"
          radioClass="bg-amber-600"
        >
          <div className="flex items-center gap-2">
            <CodIcon className="h-5" titleText={isAr ? 'نقدي' : 'COD'} />
            <span className="text-[10px] font-extrabold bg-amber-100 text-amber-900 px-2 py-0.5 rounded-md">
              {isAr ? 'نقدي عند الباب' : 'Cash at Door'}
            </span>
          </div>
          <p className="font-bold text-neutral-900 text-xs pt-0.5">
            {isAr ? 'الدفع نقداً عند الاستلام' : 'Cash on Delivery'}
          </p>
          <p className="text-[11px] text-neutral-500">
            {isAr ? 'سدد المندوب نقداً فور استلام شحنتك' : 'Pay courier directly upon parcel delivery'}
          </p>
        </PaymentTileShell>

        <PaymentTileShell
          id="bank_transfer"
          selectedClass="border-sky-600 bg-sky-50/70 shadow-sm ring-1 ring-sky-600 font-bold"
          idleClass="border-neutral-200 bg-white hover:border-sky-500 hover:bg-neutral-50/80"
          radioClass="bg-sky-600"
        >
          <p className="font-bold text-neutral-900 text-xs pt-0.5">
            {isAr ? 'تحويل بنكي' : 'Bank Transfer'}
          </p>
          <p className="text-[11px] text-neutral-500">
            {isAr ? 'حوّل إلى حساب المتجر ثم أرسل إيصال التحويل' : 'Transfer to the store bank account, then send the receipt'}
          </p>
        </PaymentTileShell>
      </div>

      {/* Dynamic Detail Panel based on selected payment method */}

      {/* Tabby / Tamara 4-Month Installment Timeline */}
      {methodEnabled(selectedMethod) && (selectedMethod === 'tabby' || selectedMethod === 'tamara') && (
        <div className="bg-neutral-50 border border-neutral-200 rounded-2xl p-4 sm:p-5 space-y-3 animate-in fade-in duration-200">
          <div className="flex items-center justify-between text-xs">
            <span className="font-extrabold text-neutral-900 flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-emerald-700" />
              <span>{isAr ? 'جدول الدفعات الميسرة (4 دفعات متساوية)' : 'Installment Schedule (4 Equal Payments)'}</span>
            </span>
            <span className="font-mono font-bold text-neutral-900">
              {totalAmount} {'⃁'}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-center">
            <div className="bg-white border-2 border-emerald-500 rounded-xl p-2.5 shadow-xs">
              <span className="text-[10px] font-extrabold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-md block mb-1">
                {isAr ? 'الدفعة 1: اليوم' : 'Payment 1: Today'}
              </span>
              <p className="font-mono font-black text-sm text-neutral-900">{installment4} {'⃁'}</p>
              <p className="text-[10px] text-neutral-500 mt-0.5">{isAr ? 'عند الطلب' : 'Due Now'}</p>
            </div>

            <div className="bg-white border border-neutral-200 rounded-xl p-2.5">
              <span className="text-[10px] font-bold text-neutral-600 bg-neutral-100 px-2 py-0.5 rounded-md block mb-1">
                {isAr ? 'الدفعة 2: بعد شهر' : 'Payment 2: 1 Month'}
              </span>
              <p className="font-mono font-black text-sm text-neutral-900">{installment4} {'⃁'}</p>
              <p className="text-[10px] text-neutral-500 mt-0.5">{isAr ? 'تلقائي' : 'Auto'}</p>
            </div>

            <div className="bg-white border border-neutral-200 rounded-xl p-2.5">
              <span className="text-[10px] font-bold text-neutral-600 bg-neutral-100 px-2 py-0.5 rounded-md block mb-1">
                {isAr ? 'الدفعة 3: بعد شهرين' : 'Payment 3: 2 Months'}
              </span>
              <p className="font-mono font-black text-sm text-neutral-900">{installment4} {'⃁'}</p>
              <p className="text-[10px] text-neutral-500 mt-0.5">{isAr ? 'تلقائي' : 'Auto'}</p>
            </div>

            <div className="bg-white border border-neutral-200 rounded-xl p-2.5">
              <span className="text-[10px] font-bold text-neutral-600 bg-neutral-100 px-2 py-0.5 rounded-md block mb-1">
                {isAr ? 'الدفعة 4: بعد 3 أشهر' : 'Payment 4: 3 Months'}
              </span>
              <p className="font-mono font-black text-sm text-neutral-900">{installment4} {'⃁'}</p>
              <p className="text-[10px] text-neutral-500 mt-0.5">{isAr ? 'تلقائي' : 'Auto'}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-neutral-600 pt-1">
            <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <span>
              {selectedMethod === 'tabby'
                ? (isAr ? 'تقسيط تابي يظهر فقط عند تفعيل بوابة تابي للمتجر.' : 'Tabby installments appear only when Tabby is connected for this store.')
                : (isAr ? 'تقسيط تمارا يظهر فقط عند تفعيل بوابة تمارا للمتجر.' : 'Tamara installments appear only when Tamara is connected for this store.')
              }
            </span>
          </div>
        </div>
      )}

      {/* Mada or Credit Card Form Simulator */}
      {methodEnabled(selectedMethod) && (selectedMethod === 'mada' || selectedMethod === 'card') && (
        <div className="bg-neutral-50 border border-neutral-200 rounded-2xl p-4 sm:p-5 space-y-3.5 animate-in fade-in duration-200 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-neutral-900 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-emerald-700" />
              <span>{isAr ? 'بيانات البطاقة البنكية المشفرة' : 'Encrypted Card Details'}</span>
            </span>
            <div className="flex items-center gap-1.5">
              {isMadaCard(cardNumber) ? (
                <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 font-extrabold text-[10px]">
                  {isAr ? 'تم التعرف على مدى' : 'Mada detected'}
                </span>
              ) : (
                <VisaIcon className="h-4" />
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold text-neutral-700 mb-1">
                {isAr ? 'رقم البطاقة (16 رقماً)' : 'Card Number'}
              </label>
              <div className="relative">
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="cc-number"
                  maxLength={19}
                  placeholder={selectedMethod === 'mada' ? '5888 4500 1234 5678' : '4000 1234 5678 9010'}
                  value={cardNumber}
                  onChange={handleCardNumberChange}
                  className={`w-full bg-white border border-neutral-300 rounded-xl py-2.5 font-mono text-neutral-900 focus:outline-none focus:border-emerald-600 ${
                    isAr ? 'pr-10 pl-3 text-right' : 'pl-10 pr-3 text-left'
                  }`}
                />
                <CreditCard
                  className={`w-4 h-4 text-neutral-400 absolute top-1/2 -translate-y-1/2 pointer-events-none ${
                    isAr ? 'right-3' : 'left-3'
                  }`}
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-neutral-700 mb-1">
                {isAr ? 'اسم حامل البطاقة كما هو مدون' : 'Cardholder Name'}
              </label>
              <input
                type="text"
                value={cardHolder}
                onChange={e => setCardHolder(e.target.value)}
                className="w-full bg-white border border-neutral-300 rounded-xl p-2.5 text-neutral-900 focus:outline-none focus:border-emerald-600"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-bold text-neutral-700 mb-1">
                  {isAr ? 'الانتهاء شهر/سنة' : 'Expiry'}
                </label>
                <input
                  type="text"
                  maxLength={5}
                  value={cardExpiry}
                  onChange={e => setCardExpiry(e.target.value)}
                  placeholder="08/28"
                  className="w-full bg-white border border-neutral-300 rounded-xl p-2.5 font-mono text-neutral-900 text-center focus:outline-none focus:border-emerald-600"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-neutral-700 mb-1">
                  {isAr ? 'رمز الأمان' : 'CVV'}
                </label>
                <input
                  type="password"
                  maxLength={4}
                  value={cardCvv}
                  onChange={e => setCardCvv(e.target.value)}
                  placeholder="123"
                  className="w-full bg-white border border-neutral-300 rounded-xl p-2.5 font-mono text-neutral-900 text-center focus:outline-none focus:border-emerald-600"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Apple Pay 1-Tap Trigger */}
      {methodEnabled(selectedMethod) && selectedMethod === 'apple_pay' && (
        <div className="bg-neutral-50 border border-neutral-200 rounded-2xl p-4 sm:p-5 text-center space-y-3 animate-in fade-in duration-200">
          <p className="text-xs text-neutral-600">
            {isAr ? 'انقر على زر آبل باي للدفع الفوري ببصمة الوجه مع التحقق من الرصيد وعنوان الشحن' : 'Click the Apple Pay button to authenticate via FaceID with automatic address check'}
          </p>
          <button
            type="button"
            onClick={handleLaunchApplePay}
            className="w-full max-w-sm mx-auto h-12 bg-black hover:bg-neutral-900 text-white rounded-2xl flex items-center justify-center gap-2 font-bold shadow-md hover:shadow-lg transition-all cursor-pointer"
          >
            <ApplePayIcon className="h-5" />
            <span className="text-sm">{isAr ? 'الدفع بواسطة آبل باي' : 'Pay with Apple Pay'}</span>
          </button>
        </div>
      )}

      {/* Bank transfer — live IBAN from store (never invented) */}
      {methodEnabled(selectedMethod) && selectedMethod === 'bank_transfer' && (
        <div className="bg-sky-50/90 border-2 border-sky-300 rounded-2xl p-4 text-xs text-sky-950 space-y-2 animate-in fade-in duration-200">
          <p className="font-extrabold flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4 text-sky-800 shrink-0" />
            <span>{isAr ? 'تعليمات التحويل البنكي' : 'Bank transfer instructions'}</span>
          </p>
          {bankAccount ? (
            <dl className="space-y-1.5 font-mono text-[11px] leading-relaxed">
              <div className="flex flex-wrap gap-x-2">
                <dt className="font-bold text-sky-900">{isAr ? 'البنك:' : 'Bank:'}</dt>
                <dd>{isAr ? bankAccount.bank_name_ar || bankAccount.bank_name : bankAccount.bank_name}</dd>
              </div>
              <div className="flex flex-wrap gap-x-2">
                <dt className="font-bold text-sky-900">{isAr ? 'المستفيد:' : 'Beneficiary:'}</dt>
                <dd>
                  {isAr
                    ? bankAccount.account_title_ar || bankAccount.account_title
                    : bankAccount.account_title}
                </dd>
              </div>
              <div className="flex flex-wrap gap-x-2">
                <dt className="font-bold text-sky-900">IBAN:</dt>
                <dd className="break-all select-all">{bankAccount.iban}</dd>
              </div>
              {bankAccount.account_number ? (
                <div className="flex flex-wrap gap-x-2">
                  <dt className="font-bold text-sky-900">{isAr ? 'رقم الحساب:' : 'Account:'}</dt>
                  <dd className="break-all select-all">{bankAccount.account_number}</dd>
                </div>
              ) : null}
              <div className="flex flex-wrap gap-x-2">
                <dt className="font-bold text-sky-900">{isAr ? 'المبلغ:' : 'Amount:'}</dt>
                <dd>
                  {totalAmount} {isAr ? 'ر.س' : 'SAR'}
                </dd>
              </div>
              {orderId ? (
                <div className="flex flex-wrap gap-x-2">
                  <dt className="font-bold text-sky-900">{isAr ? 'مرجع الطلب:' : 'Order ref:'}</dt>
                  <dd className="break-all select-all">
                    {bankAccount.payment_reference_prefix
                      ? `${bankAccount.payment_reference_prefix}-${orderId}`
                      : orderId}
                  </dd>
                </div>
              ) : (
                <p className="text-[11px] text-amber-900 font-bold pt-1">
                  {isAr
                    ? 'أكمل الطلب أولاً ليظهر رقم المرجع في الإيصال.'
                    : 'Complete the order first to get the payment reference on your receipt.'}
                </p>
              )}
            </dl>
          ) : (
            <p className="text-amber-900 font-bold">
              {isAr ? 'لا يوجد حساب بنكي مفعّل لهذا المتجر بعد.' : 'No active bank account for this store yet.'}
            </p>
          )}
          <p className="text-[11px] text-sky-900 font-semibold border-t border-sky-200 pt-2">
            {isAr
              ? 'تنبيه: لن يُعتبر الطلب مدفوعاً حتى يؤكد المتجر استلام التحويل — لقطة شاشة / إثبات التحويل إلزامي قبل إتمام الشراء.'
              : 'Alert: Order stays unpaid until the store approves your transfer — screenshot / proof is mandatory before checkout.'}
          </p>
          <div className="space-y-2 border-t border-sky-200 pt-3">
            <label className="block text-[11px] font-bold text-sky-950">
              {isAr
                ? 'رفع إثبات التحويل (صورة أو PDF) — إلزامي'
                : 'Upload transfer proof (image or PDF) — required'}
              {requireBankProof ? (
                <span className="text-rose-600 ms-0.5" aria-hidden="true">
                  *
                </span>
              ) : null}
            </label>
            <input
              type="file"
              accept={uploadAcceptAttr('bank_proof')}
              disabled={proofBusy}
              className="block w-full text-[11px] text-sky-950 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-sky-700 file:text-white file:font-bold"
              onChange={async (e) => {
                const raw = e.target.files?.[0] || null;
                if (!raw) {
                  onBankProofFileChange?.(null);
                  return;
                }
                const checked = guardUploadFile(raw, 'bank_proof');
                if (!checked.ok) {
                  onBankProofFileChange?.(null);
                  const msg = uploadGuardMessage(checked, isAr);
                  setProofMsg(msg);
                  setVerificationFeedback({ tone: 'failed', message: msg });
                  e.target.value = '';
                  return;
                }
                const file = checked.file;
                onBankProofFileChange?.(file);
                setProofMsg(
                  isAr
                    ? `تم اختيار الملف: ${file.name} — سيُرفع مع تأكيد الطلب.`
                    : `File selected: ${file.name} — will upload when you confirm the order.`,
                );
                if (!orderId) {
                  e.target.value = '';
                  return;
                }
                setProofBusy(true);
                try {
                  const res = await uploadStorefrontBankTransferProof({
                    store_id: storeId,
                    order_id: orderId,
                    proof: file,
                  });
                  setProofMsg(
                    res.message ||
                      (isAr
                        ? 'تم رفع الإثبات — بانتظار موافقة المتجر. الطلب ما زال قيد التحقق.'
                        : 'Proof uploaded — awaiting store approval. Order remains pending.'),
                  );
                } catch (err) {
                  setProofMsg(
                    err instanceof Error
                      ? err.message
                      : isAr
                        ? 'تعذر رفع إثبات التحويل'
                        : 'Failed to upload transfer proof',
                  );
                } finally {
                  setProofBusy(false);
                  e.target.value = '';
                }
              }}
            />
            {bankProofFileName ? (
              <p className="text-[11px] font-semibold text-emerald-800">
                {isAr ? `الملف الجاهز: ${bankProofFileName}` : `Ready file: ${bankProofFileName}`}
              </p>
            ) : requireBankProof ? (
              <p className="text-[11px] font-bold text-rose-700">
                {isAr
                  ? 'بدون لقطة شاشة / إثبات التحويل لا يمكن إتمام الشراء.'
                  : 'Without a screenshot / transfer proof, checkout cannot continue.'}
              </p>
            ) : null}
            {proofBusy ? (
              <p className="text-[11px] font-bold text-sky-800">
                {isAr ? 'جارٍ الرفع…' : 'Uploading…'}
              </p>
            ) : null}
            {proofMsg ? <p className="text-[11px] font-semibold text-sky-950">{proofMsg}</p> : null}
          </div>
        </div>
      )}

      {/* COD Notice */}
      {methodEnabled(selectedMethod) && selectedMethod === 'cod' && (
        <div className="bg-amber-50/80 border border-amber-200 rounded-2xl p-4 text-xs text-amber-900 space-y-1 animate-in fade-in duration-200">
          <p className="font-extrabold flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4 text-amber-700" />
            <span>{isAr ? 'ملاحظة الشحن والدفع عند الاستلام' : 'Cash on Delivery Notice'}</span>
          </p>
          <p className="text-[11px] leading-relaxed text-amber-800">
            {isAr
              ? 'يرجى تحضير المبلغ نقداً أو توفير بطاقة مدى للدفع عبر جهاز نقاط البيع المحمول لدى مندوب التوصيل عند استلام الطلب.'
              : 'Please have the exact cash ready or use your Mada card with the courier mobile POS terminal upon delivery.'}
          </p>
        </div>
      )}

      {/* Verification Feedback Banner */}
      {verificationFeedback && (
        <div
          className={`p-3.5 rounded-2xl border text-xs flex items-start justify-between gap-3 animate-in fade-in duration-200 ${
            verificationFeedback.tone === 'paid'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
              : verificationFeedback.tone === 'pending'
                ? 'bg-amber-50 border-amber-400 text-amber-950'
                : 'bg-red-50 border-red-400 text-red-950'
          }`}
          role="alert"
        >
          <div className="flex items-start gap-2 min-w-0">
            {verificationFeedback.tone === 'paid' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            ) : verificationFeedback.tone === 'pending' ? (
              <Clock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            )}
            <div className="min-w-0">
              <p className="font-extrabold">{verificationFeedback.message}</p>
              {verificationFeedback.reference && (
                <p className="text-[10px] font-mono opacity-80 break-all">
                  {isAr ? 'المرجع:' : 'Ref:'} {verificationFeedback.reference}
                </p>
              )}
            </div>
          </div>
          {verificationFeedback.tone === 'paid' && (
            <span className="text-[10px] font-extrabold bg-emerald-200/60 text-emerald-900 px-2 py-0.5 rounded-full shrink-0">
              {isAr ? 'مدفوع' : 'Paid'}
            </span>
          )}
          {verificationFeedback.tone === 'pending' && (
            <span className="text-[10px] font-extrabold bg-amber-200 text-amber-950 px-2 py-0.5 rounded-full shrink-0">
              {isAr ? 'بانتظار الدفع' : 'Not paid yet'}
            </span>
          )}
          {verificationFeedback.tone === 'failed' && (
            <span className="text-[10px] font-extrabold bg-red-200 text-red-950 px-2 py-0.5 rounded-full shrink-0">
              {isAr ? 'مرفوض' : 'Declined'}
            </span>
          )}
        </div>
      )}

      {/* Apple Pay Sheet Simulator Modal */}
      {showApplePayModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 space-y-5 shadow-2xl animate-in slide-in-from-bottom duration-300 text-start">
            <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
              <div className="flex items-center gap-2">
                <ApplePayIcon className="h-5" />
                <span className="font-bold text-sm text-neutral-900">{isAr ? 'مصادقة آبل باي' : 'Apple Pay Sheet'}</span>
              </div>
              <button
                type="button"
                onClick={() => setShowApplePayModal(false)}
                className="text-neutral-400 hover:text-neutral-700 font-bold text-xs cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex justify-between items-center py-1">
                <span className="text-neutral-500">{isAr ? 'المتجر:' : 'Store:'}</span>
                <span className="font-bold text-neutral-900">{storeId}</span>
              </div>
              <div className="flex justify-between items-center py-1 border-t border-neutral-100">
                <span className="text-neutral-500">{isAr ? 'البطاقة المسجلة في المحفظة:' : 'Wallet Card:'}</span>
                <span className="font-mono font-bold text-neutral-900">
                  {isAr ? 'بطاقة المحفظة (بوابة حقيقية)' : 'Wallet card (live gateway)'}
                </span>
              </div>
              <div className="flex justify-between items-center py-1 border-t border-neutral-100">
                <span className="text-neutral-500">{isAr ? 'المبلغ الإجمالي:' : 'Total:'}</span>
                <span className="font-mono font-extrabold text-base text-emerald-800">{totalAmount} SAR</span>
              </div>
            </div>

            {applePayStage === 'scanning' ? (
              <div className="py-6 text-center space-y-2">
                <div className="w-12 h-12 rounded-full border-3 border-emerald-500 border-t-transparent animate-spin mx-auto" />
                <p className="text-xs font-bold text-neutral-700 animate-pulse">
                  {isAr ? 'جاري التحقق من بصمة الوجه بصمة الوجه...' : 'Authenticating with Face ID...'}
                </p>
              </div>
            ) : applePayStage === 'authorized' ? (
              <div className="py-6 text-center space-y-2 text-emerald-600">
                <CheckCircle2 className="w-12 h-12 mx-auto animate-bounce" />
                <p className="text-sm font-bold">{isAr ? 'تمت المصادقة بنجاح ✓' : 'Authorized Successfully ✓'}</p>
              </div>
            ) : (
              <div className="pt-2 space-y-2">
                <button
                  type="button"
                  onClick={handleAuthorizeApplePay}
                  className="w-full py-3.5 bg-black hover:bg-neutral-800 text-white rounded-2xl font-bold text-xs flex items-center justify-center gap-2 shadow-md cursor-pointer"
                >
                  <Smartphone className="w-4 h-4" />
                  <span>
                    {isAr
                      ? 'تأكيد ومتابعة التحقق من البوابة'
                      : 'Confirm and verify with payment gateway'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowApplePayModal(false)}
                  className="w-full py-2 text-neutral-500 text-xs font-medium cursor-pointer"
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
