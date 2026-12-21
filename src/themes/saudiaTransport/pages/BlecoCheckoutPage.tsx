import React, { useState, useRef, useEffect } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Tag,
  AlertCircle,
  ShieldCheck,
  Lock,
  CheckCircle2,
  ShoppingBag,
  MapPin,
  User,
  Phone,
  FileText,
  Truck,
  X,
  ChevronDown,
} from 'lucide-react';
import { SaudiMobileInput } from '../../../components/common/SaudiMobileInput';
import {
  PaymentGatewaySelector,
  type PaymentMethodId,
} from '../../../components/storefront/checkout/PaymentGatewaySelector';
import { useSaudiCityOptions } from '../../../hooks/useSaudiCityOptions';
import { isValidSaudiMobile } from '../../../utils/phone';
import type { BlecoCartItem } from './types';
import { blecoProductImageSrc, onBlecoProductImageError } from '../blecoProductImage';

export type BlecoCheckoutForm = {
  name: string;
  phone: string;
  city: string;
  address: string;
  paymentMethod: PaymentMethodId;
  notes: string;
};

type Props = {
  isAr: boolean;
  storeId: string;
  cart?: BlecoCartItem[];
  form: BlecoCheckoutForm;
  onChange: (next: BlecoCheckoutForm) => void;
  cartTotal: number;
  couponCode: string;
  couponBusy: boolean;
  couponDiscount: number;
  couponMessage: string | null;
  onCouponCodeChange: (v: string) => void;
  onApplyCoupon: () => void;
  shippingFee: number;
  shippingBusy: boolean;
  shippingLabel: string | null;
  payable: number;
  busy: boolean;
  error: string | null;
  cartEmpty: boolean;
  onBackToCart: () => void;
  onSubmit: (e: React.FormEvent) => void;
  bankProofFileName?: string | null;
  onBankProofFileChange?: (file: File | null) => void;
};

type RequiredFieldKey = 'name' | 'phone' | 'city' | 'address' | 'paymentMethod';

export const BlecoCheckoutPage: React.FC<Props> = ({
  isAr,
  storeId,
  cart = [],
  form,
  onChange,
  cartTotal,
  couponCode,
  couponBusy,
  couponDiscount,
  couponMessage,
  onCouponCodeChange,
  onApplyCoupon,
  shippingFee,
  shippingBusy,
  shippingLabel,
  payable,
  busy,
  error,
  cartEmpty,
  onBackToCart,
  onSubmit,
  bankProofFileName = null,
  onBankProofFileChange,
}) => {
  const { cities: saudiCities } = useSaudiCityOptions(storeId);
  const cityOptions = saudiCities.length
    ? saudiCities.map((c) => (isAr ? c.nameAr || c.nameEn : c.nameEn || c.nameAr))
    : isAr
      ? ['مكة المكرمة', 'جدة', 'الرياض', 'الدمام', 'المدينة المنورة', 'الطائف']
      : ['Makkah', 'Jeddah', 'Riyadh', 'Dammam', 'Madinah', 'Taif'];

  const [touched, setTouched] = useState<Partial<Record<RequiredFieldKey, boolean>>>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [alertPopupOpen, setAlertPopupOpen] = useState(false);
  const [alertPopupItems, setAlertPopupItems] = useState<string[]>([]);

  const nameRef = useRef<HTMLInputElement>(null);
  const phoneWrapRef = useRef<HTMLDivElement>(null);
  const cityRef = useRef<HTMLSelectElement>(null);
  const addressRef = useRef<HTMLInputElement>(null);
  const paymentWrapRef = useRef<HTMLDivElement>(null);

  // Surface API-level errors in the red popup alert as well
  useEffect(() => {
    if (error) {
      setAlertPopupItems([error]);
      setAlertPopupOpen(true);
    }
  }, [error]);

  const validateFields = () => {
    const errs: Partial<Record<RequiredFieldKey, string>> = {};
    if (!form.name.trim() || form.name.trim().length < 2) {
      errs.name = isAr
        ? 'يرجى إدخال الاسم الكامل (حقل إلزامي)'
        : 'Please enter your full name (required field)';
    }
    if (!form.phone.trim()) {
      errs.phone = isAr
        ? 'يرجى إدخال رقم الجوال السعودي (حقل إلزامي)'
        : 'Please enter your Saudi mobile number (required field)';
    } else if (!isValidSaudiMobile(form.phone)) {
      errs.phone = isAr
        ? 'رقم الجوال غير صحيح — يجب أن يبدأ بـ 5 ويتكون من 9 أرقام'
        : 'Invalid Saudi mobile — must start with 5 and contain 9 digits';
    }
    if (!form.city.trim()) {
      errs.city = isAr
        ? 'يرجى اختيار مدينة التوصيل (حقل إلزامي)'
        : 'Please select your delivery city (required field)';
    }
    if (!form.address.trim() || form.address.trim().length < 4) {
      errs.address = isAr
        ? 'يرجى كتابة العنوان التفصيلي: الحي والشارع (حقل إلزامي)'
        : 'Please enter your detailed address: district & street (required field)';
    }
    if (!form.paymentMethod) {
      errs.paymentMethod = isAr
        ? 'يرجى اختيار وسيلة الدفع (حقل إلزامي)'
        : 'Please select a payment method (required field)';
    }
    return errs;
  };

  const fieldErrors = validateFields();
  const showErr = (key: RequiredFieldKey) => Boolean((submitAttempted || touched[key]) && fieldErrors[key]);

  const focusFirstInvalid = (errs: Partial<Record<RequiredFieldKey, string>>) => {
    if (errs.name && nameRef.current) {
      nameRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      nameRef.current.focus();
    } else if (errs.phone && phoneWrapRef.current) {
      phoneWrapRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      phoneWrapRef.current.querySelector('input')?.focus();
    } else if (errs.city && cityRef.current) {
      cityRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      cityRef.current.focus();
    } else if (errs.address && addressRef.current) {
      addressRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      addressRef.current.focus();
    } else if (errs.paymentMethod && paymentWrapRef.current) {
      paymentWrapRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitAttempted(true);
    setTouched({ name: true, phone: true, city: true, address: true, paymentMethod: true });

    const errs = validateFields();
    const messages = Object.values(errs).filter(Boolean) as string[];
    if (messages.length > 0) {
      setAlertPopupItems(messages);
      setAlertPopupOpen(true);
      return;
    }
    onSubmit(e);
  };

  if (cartEmpty) {
    return (
      <section className="alsaeedi-page-shell py-16 text-center" dir={isAr ? 'rtl' : 'ltr'}>
        <div className="mx-auto max-w-md rounded-3xl border border-[var(--alsaeedi-border)] bg-white p-8 space-y-4">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--alsaeedi-accent-soft)] text-[var(--alsaeedi-accent)]">
            <ShoppingBag className="h-8 w-8" />
          </div>
          <h1 className="text-xl font-black text-[var(--alsaeedi-text)]">
            {isAr ? 'سلة التسوق فارغة حالياً' : 'Your cart is currently empty'}
          </h1>
          <p className="text-xs text-[var(--alsaeedi-muted)] leading-relaxed">
            {isAr
              ? 'أضف تلابيس مقاعد أو أرضيات ليزر إلى سلتك أولاً لإتمام الطلب.'
              : 'Add custom seat covers or laser floor mats to your cart before checking out.'}
          </p>
          <button
            type="button"
            onClick={onBackToCart}
            className="alsaeedi-btn-primary inline-flex cursor-pointer items-center gap-2 px-6 py-3 text-xs font-black"
          >
            {isAr ? <ArrowRight className="h-4 w-4" /> : <ArrowLeft className="h-4 w-4" />}
            <span>{isAr ? 'العودة للسلة' : 'Back to Cart'}</span>
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      className="w-full bg-[var(--alsaeedi-surface)] border-b border-[var(--alsaeedi-border)] py-6 sm:py-10"
      dir={isAr ? 'rtl' : 'ltr'}
    >
      {/* RED VALIDATION POPUP ALERT MODAL */}
      {alertPopupOpen && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fadeIn"
          onClick={() => {
            setAlertPopupOpen(false);
            focusFirstInvalid(fieldErrors);
          }}
          role="alertdialog"
          aria-modal="true"
        >
          <div
            className="alsaeedi-overlay-panel alsaeedi-shake relative w-full max-w-md rounded-3xl border-2 border-red-500 bg-white p-6 text-start"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => {
                setAlertPopupOpen(false);
                focusFirstInvalid(fieldErrors);
              }}
              className="absolute top-4 end-4 h-8 w-8 rounded-full bg-red-50 hover:bg-red-100 text-red-600 inline-flex items-center justify-center cursor-pointer transition-colors"
              aria-label={isAr ? 'إغلاق التنبيه' : 'Close alert'}
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="h-12 w-12 rounded-2xl bg-red-100 border border-red-200 text-red-600 flex items-center justify-center shrink-0">
                <AlertCircle className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-base font-black text-red-700">
                  {isAr ? 'تنبيه: حقول إلزامية مطلوبة *' : 'Alert: Required Fields Missing *'}
                </h2>
                <p className="text-xs text-red-600/90 font-semibold mt-0.5">
                  {isAr
                    ? 'يرجى مراجعة الحقول المحددة باللون الأحمر لإتمام الطلب'
                    : 'Please complete the highlighted required fields below'}
                </p>
              </div>
            </div>

            <ul className="space-y-2 rounded-2xl bg-red-50 border border-red-200 p-3.5 mb-5">
              {alertPopupItems.map((msg, idx) => (
                <li key={idx} className="flex items-start gap-2 text-xs font-bold text-red-700">
                  <span className="text-red-600 font-black leading-none mt-0.5">*</span>
                  <span>{msg}</span>
                </li>
              ))}
            </ul>

            <button
              type="button"
              onClick={() => {
                setAlertPopupOpen(false);
                focusFirstInvalid(fieldErrors);
              }}
              className="w-full h-11 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-black flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <span>{isAr ? 'استكمال الحقول المطلوبة الآن' : 'Complete Required Fields Now'}</span>
              {isAr ? <ArrowLeft className="h-4 w-4" /> : <ArrowRight className="h-4 w-4" />}
            </button>
          </div>
        </div>
      )}

      {/* FULL-WIDTH SINGLE-PAGE LUXURY CONTAINER */}
      <div className="alsaeedi-page-shell space-y-6">
        {/* Top Checkout Header Strip */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--alsaeedi-border)]">
          <div className="space-y-1">
            <button
              type="button"
              onClick={onBackToCart}
              className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-[var(--alsaeedi-muted)] hover:text-[var(--alsaeedi-accent)] transition-colors"
            >
              {isAr ? <ArrowRight className="h-3.5 w-3.5" /> : <ArrowLeft className="h-3.5 w-3.5" />}
              <span>{isAr ? 'العودة إلى السلة' : 'Back to Cart'}</span>
            </button>
            <h1 className="text-xl sm:text-2xl lg:text-3xl font-black text-[var(--alsaeedi-text)] tracking-tight">
              {isAr ? 'إتمام الطلب والدفع الآمن' : 'Secure Single-Page Checkout'}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 border border-red-200 px-3 py-1 text-[11px] font-bold text-red-700">
              <span className="font-black text-red-600">*</span>
              <span>{isAr ? 'تشير إلى حقل إلزامي' : 'Indicates required field'}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[var(--alsaeedi-border)] px-3 py-1 text-[11px] font-bold text-[var(--alsaeedi-text)]">
              <Lock className="h-3.5 w-3.5 text-[var(--alsaeedi-accent)]" />
              <span>{isAr ? 'تشفير وحماية شهادة الأمان' : '256-Bit Encrypted Checkout'}</span>
            </span>
          </div>
        </div>

        {/* FULL-WIDTH 12-COLUMN SINGLE-PAGE GRID */}
        <form
          noValidate
          onSubmit={handleFormSubmit}
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start"
        >
          {/* LEFT / MAIN COLUMN (7 COLS): CUSTOMER, ADDRESS & PAYMENT */}
          <div className="lg:col-span-7 xl:col-span-8 space-y-6">
            {/* STEP 1 CARD: CUSTOMER & SHIPPING DETAILS */}
            <div className="rounded-2xl sm:rounded-3xl border border-[var(--alsaeedi-border)] bg-white p-5 sm:p-7 space-y-5">
              <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-[var(--alsaeedi-border)]">
                <div className="flex items-center gap-2.5">
                  <span className="h-8 w-8 rounded-xl bg-[var(--alsaeedi-accent)] text-white text-xs font-black inline-flex items-center justify-center shrink-0">
                    1
                  </span>
                  <div>
                    <h2 className="text-sm sm:text-base font-black text-[var(--alsaeedi-text)]">
                      {isAr ? 'بيانات المستلم وعنوان التوصيل' : 'Recipient & Delivery Address'}
                    </h2>
                    <p className="text-[11px] text-[var(--alsaeedi-muted)]">
                      {isAr
                        ? 'أدخل بياناتك بالعربية أو الإنجليزية في نفس الحقل'
                        : 'Enter your details to calculate accurate city delivery'}
                    </p>
                  </div>
                </div>
                <MapPin className="h-5 w-5 text-[var(--alsaeedi-accent)] shrink-0 hidden sm:block" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
                {/* Full Name (Required *) */}
                <div>
                  <label
                    htmlFor="bleco-checkout-name"
                    className="mb-1.5 flex items-center gap-1 text-xs font-extrabold text-[var(--alsaeedi-text)]"
                  >
                    <User className="h-3.5 w-3.5 text-[var(--alsaeedi-accent)]" />
                    <span>{isAr ? 'الاسم الكامل' : 'Full Name'}</span>
                    <span className="text-red-600 font-black text-sm leading-none" aria-hidden="true">
                      *
                    </span>
                  </label>
                  <input
                    ref={nameRef}
                    id="bleco-checkout-name"
                    type="text"
                    required
                    autoComplete="name"
                    value={form.name}
                    onBlur={() => setTouched((prev) => ({ ...prev, name: true }))}
                    onChange={(e) => onChange({ ...form, name: e.target.value })}
                    placeholder={isAr ? 'اكتب الاسم الثلاثي للمستلم' : 'Enter recipient full name'}
                    aria-invalid={showErr('name')}
                    className={`alsaeedi-input ${showErr('name') ? 'alsaeedi-input-error' : ''}`}
                  />
                  {showErr('name') && (
                    <p className="mt-1.5 flex items-center gap-1.5 rounded-lg bg-red-50 border border-red-200 px-2.5 py-1.5 text-[11px] font-bold text-red-700 animate-fadeIn">
                      <AlertCircle className="h-3.5 w-3.5 text-red-600 shrink-0" />
                      <span>{fieldErrors.name}</span>
                    </p>
                  )}
                </div>

                {/* Mobile Phone (Required *) */}
                <div ref={phoneWrapRef}>
                  <label
                    htmlFor="bleco-checkout-phone"
                    className="mb-1.5 flex items-center gap-1 text-xs font-extrabold text-[var(--alsaeedi-text)]"
                  >
                    <Phone className="h-3.5 w-3.5 text-[var(--alsaeedi-accent)]" />
                    <span>{isAr ? 'رقم الجوال السعودي' : 'Saudi Mobile Number'}</span>
                    <span className="text-red-600 font-black text-sm leading-none" aria-hidden="true">
                      *
                    </span>
                  </label>
                  <div onBlur={() => setTouched((prev) => ({ ...prev, phone: true }))}>
                    <SaudiMobileInput
                      id="bleco-checkout-phone"
                      value={form.phone}
                      onChange={(v) => onChange({ ...form, phone: v })}
                      isAr={isAr}
                      required
                      shellClassName={`!rounded-[0.875rem] !border-[1.5px] transition-all ${
                        showErr('phone')
                          ? '!border-red-600 !bg-red-50/60 ring-2 ring-red-500/15'
                          : '!border-[var(--alsaeedi-border-strong)] focus-within:!border-[var(--alsaeedi-accent)]'
                      }`}
                      className="!py-2.5 !text-sm !font-semibold"
                    />
                  </div>
                  {showErr('phone') && (
                    <p className="mt-1.5 flex items-center gap-1.5 rounded-lg bg-red-50 border border-red-200 px-2.5 py-1.5 text-[11px] font-bold text-red-700 animate-fadeIn">
                      <AlertCircle className="h-3.5 w-3.5 text-red-600 shrink-0" />
                      <span>{fieldErrors.phone}</span>
                    </p>
                  )}
                </div>

                {/* City (Required *) */}
                <div>
                  <label
                    htmlFor="bleco-checkout-city"
                    className="mb-1.5 flex items-center gap-1 text-xs font-extrabold text-[var(--alsaeedi-text)]"
                  >
                    <Truck className="h-3.5 w-3.5 text-[var(--alsaeedi-accent)]" />
                    <span>{isAr ? 'المدينة' : 'City'}</span>
                    <span className="text-red-600 font-black text-sm leading-none" aria-hidden="true">
                      *
                    </span>
                  </label>
                  <div className="relative">
                    <select
                      ref={cityRef}
                      id="bleco-checkout-city"
                      required
                      value={form.city}
                      onBlur={() => setTouched((prev) => ({ ...prev, city: true }))}
                      onChange={(e) => onChange({ ...form, city: e.target.value })}
                      aria-invalid={showErr('city')}
                      className={`alsaeedi-input appearance-none cursor-pointer pe-9 ${
                        showErr('city') ? 'alsaeedi-input-error' : ''
                      }`}
                    >
                      {cityOptions.map((city) => (
                        <option key={city} value={city}>
                          {city}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute inset-y-0 end-3 my-auto h-4 w-4 text-slate-400" />
                  </div>
                  {showErr('city') && (
                    <p className="mt-1.5 flex items-center gap-1.5 rounded-lg bg-red-50 border border-red-200 px-2.5 py-1.5 text-[11px] font-bold text-red-700 animate-fadeIn">
                      <AlertCircle className="h-3.5 w-3.5 text-red-600 shrink-0" />
                      <span>{fieldErrors.city}</span>
                    </p>
                  )}
                </div>

                {/* Detailed Address (Required *) */}
                <div>
                  <label
                    htmlFor="bleco-checkout-address"
                    className="mb-1.5 flex items-center gap-1 text-xs font-extrabold text-[var(--alsaeedi-text)]"
                  >
                    <MapPin className="h-3.5 w-3.5 text-[var(--alsaeedi-accent)]" />
                    <span>{isAr ? 'العنوان التفصيلي (الحي والشارع)' : 'Detailed Address (District & Street)'}</span>
                    <span className="text-red-600 font-black text-sm leading-none" aria-hidden="true">
                      *
                    </span>
                  </label>
                  <input
                    ref={addressRef}
                    id="bleco-checkout-address"
                    type="text"
                    required
                    autoComplete="street-address"
                    value={form.address}
                    onBlur={() => setTouched((prev) => ({ ...prev, address: true }))}
                    onChange={(e) => onChange({ ...form, address: e.target.value })}
                    placeholder={
                      isAr
                        ? 'مثال: حي بطحاء قريش، شارع الملك فهد، بجوار...'
                        : 'e.g. Batha Quraish District, Street name, Building...'
                    }
                    aria-invalid={showErr('address')}
                    className={`alsaeedi-input ${showErr('address') ? 'alsaeedi-input-error' : ''}`}
                  />
                  {showErr('address') && (
                    <p className="mt-1.5 flex items-center gap-1.5 rounded-lg bg-red-50 border border-red-200 px-2.5 py-1.5 text-[11px] font-bold text-red-700 animate-fadeIn">
                      <AlertCircle className="h-3.5 w-3.5 text-red-600 shrink-0" />
                      <span>{fieldErrors.address}</span>
                    </p>
                  )}
                </div>

                {/* Optional Order Notes */}
                <div className="sm:col-span-2">
                  <label
                    htmlFor="bleco-checkout-notes"
                    className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[var(--alsaeedi-text)]"
                  >
                    <FileText className="h-3.5 w-3.5 text-[var(--alsaeedi-muted)]" />
                    <span>{isAr ? 'ملاحظات إضافية للطلب أو السيارة (اختياري)' : 'Order or Vehicle Notes (Optional)'}</span>
                  </label>
                  <input
                    id="bleco-checkout-notes"
                    type="text"
                    value={form.notes}
                    onChange={(e) => onChange({ ...form, notes: e.target.value })}
                    placeholder={
                      isAr
                        ? 'مثال: فئة السيارة أو وقت التوصيل المفضل...'
                        : 'e.g. Vehicle trim or preferred delivery window...'
                    }
                    className="alsaeedi-input"
                  />
                </div>
              </div>
            </div>

            {/* STEP 2 CARD: AUTHORIZED PAYMENT METHODS (Required *) */}
            <div
              ref={paymentWrapRef}
              className={`rounded-2xl sm:rounded-3xl border bg-white p-5 sm:p-7 space-y-4 ${
                showErr('paymentMethod') ? 'border-red-500 bg-red-50/20' : 'border-[var(--alsaeedi-border)]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="h-8 w-8 rounded-xl bg-[var(--alsaeedi-accent)] text-white text-xs font-black inline-flex items-center justify-center shrink-0">
                    2
                  </span>
                  <div className="flex items-center gap-1">
                    <h2 className="text-sm sm:text-base font-black text-[var(--alsaeedi-text)]">
                      {isAr ? 'اختيار وسيلة الدفع' : 'Select Payment Method'}
                    </h2>
                    <span className="text-red-600 font-black text-sm leading-none" aria-hidden="true">
                      *
                    </span>
                  </div>
                </div>
              </div>

              <PaymentGatewaySelector
                storeId={storeId}
                totalAmount={payable}
                selectedMethod={form.paymentMethod}
                onMethodChange={(m) => {
                  setTouched((prev) => ({ ...prev, paymentMethod: true }));
                  onChange({ ...form, paymentMethod: m });
                }}
                language={isAr ? 'ar' : 'en'}
                customerName={form.name}
                customerPhone={form.phone}
                requireBankProof
                bankProofFileName={bankProofFileName}
                onBankProofFileChange={onBankProofFileChange}
              />

              {showErr('paymentMethod') && (
                <p className="flex items-center gap-1.5 rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs font-bold text-red-700">
                  <AlertCircle className="h-4 w-4 text-red-600 shrink-0" />
                  <span>{fieldErrors.paymentMethod}</span>
                </p>
              )}
            </div>
          </div>

          {/* RIGHT / STICKY SUMMARY COLUMN (5 COLS): LIVE CART + TOTALS + SUBMIT */}
          <aside className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-20 space-y-4">
            <div className="rounded-2xl sm:rounded-3xl border border-[var(--alsaeedi-border)] bg-white p-5 sm:p-6 space-y-5">
              <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-[var(--alsaeedi-border)]">
                <h2 className="text-sm sm:text-base font-black text-[var(--alsaeedi-text)] flex items-center gap-2">
                  <ShoppingBag className="h-4 w-4 text-[var(--alsaeedi-accent)]" />
                  <span>{isAr ? 'ملخص الطلب' : 'Order Summary'}</span>
                </h2>
                <span className="rounded-full bg-[var(--alsaeedi-accent-soft)] border border-[var(--alsaeedi-accent-border)] px-2.5 py-0.5 text-[11px] font-black text-[var(--alsaeedi-accent)]">
                  {cart.reduce((s, it) => s + (it.quantity || 1), 0)} {isAr ? 'منتجات' : 'items'}
                </span>
              </div>

              {/* Cart Items Preview */}
              {cart.length > 0 && (
                <div className="space-y-2.5 max-h-64 overflow-y-auto pe-1 alsaeedi-custom-scroll">
                  {cart.map((item, idx) => (
                    <div
                      key={`${item.product.id}-${idx}`}
                      className="flex items-center gap-3 rounded-xl border border-[var(--alsaeedi-border)] bg-[var(--alsaeedi-surface)] p-2.5"
                    >
                      <img
                        src={blecoProductImageSrc(item.selectedColor?.image || item.product.image)}
                        alt=""
                        onError={onBlecoProductImageError}
                        className="h-12 w-12 shrink-0 rounded-lg bg-white border border-[var(--alsaeedi-border)] object-contain p-1"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-extrabold text-[var(--alsaeedi-text)]">
                          {isAr
                            ? item.product.nameAr || item.product.name
                            : item.product.nameEn || item.product.name}
                        </p>
                        <p className="truncate text-[10px] font-semibold text-[var(--alsaeedi-muted)]">
                          {isAr
                            ? item.selectedColor?.nameAr || 'مواصفات الوكالة'
                            : item.selectedColor?.nameEn || 'OEM Spec'}{' '}
                          × {item.quantity}
                        </p>
                      </div>
                      <span className="shrink-0 text-xs font-black text-[var(--alsaeedi-text)]">
                        {item.unitPrice * item.quantity} ⃁
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Coupon Box */}
              <div className="pt-1">
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[var(--alsaeedi-text)]">
                  <Tag className="h-3.5 w-3.5 text-[var(--alsaeedi-accent)]" />
                  <span>{isAr ? 'كود الخصم' : 'Discount Coupon'}</span>
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponCode}
                    onChange={(e) => onCouponCodeChange(e.target.value)}
                    placeholder={isAr ? 'أدخل رمز الكوبون' : 'Enter coupon code'}
                    className="alsaeedi-input flex-1 !py-2.5 !text-xs"
                  />
                  <button
                    type="button"
                    onClick={onApplyCoupon}
                    disabled={couponBusy}
                    aria-busy={couponBusy}
                    className="alsaeedi-btn-secondary shrink-0 cursor-pointer px-4 py-2.5 text-xs font-black disabled:opacity-60"
                  >
                    {couponBusy ? '…' : isAr ? 'تطبيق' : 'Apply'}
                  </button>
                </div>
                {couponMessage ? (
                  <p
                    className={`mt-1.5 text-[11px] font-bold ${
                      couponDiscount > 0 ? 'text-emerald-700' : 'text-red-600'
                    }`}
                  >
                    {couponMessage}
                  </p>
                ) : null}
              </div>

              {/* Price Breakdown */}
              <div className="space-y-2.5 border-t border-[var(--alsaeedi-border)] pt-4 text-xs">
                <div className="flex items-center justify-between font-semibold text-[var(--alsaeedi-muted)]">
                  <span>{isAr ? 'المجموع الفرعي' : 'Subtotal'}</span>
                  <span className="font-bold text-[var(--alsaeedi-text)]">{cartTotal} ⃁</span>
                </div>

                {couponDiscount > 0 ? (
                  <div className="flex items-center justify-between font-bold text-emerald-700">
                    <span>{isAr ? 'خصم الكوبون' : 'Coupon Discount'}</span>
                    <span>-{couponDiscount} ⃁</span>
                  </div>
                ) : null}

                <div className="flex items-center justify-between font-semibold text-[var(--alsaeedi-muted)]">
                  <span>{isAr ? 'رسوم الشحن والتوصيل' : 'Shipping & Delivery'}</span>
                  <span className="font-bold text-[var(--alsaeedi-text)]">
                    {shippingBusy
                      ? '…'
                      : shippingFee <= 0
                        ? shippingLabel || '—'
                        : `${shippingFee} ⃁`}
                  </span>
                </div>

                {shippingLabel && shippingFee > 0 ? (
                  <p className="text-[11px] font-medium text-[var(--alsaeedi-muted)]">{shippingLabel}</p>
                ) : null}

                <div className="flex items-center justify-between border-t border-[var(--alsaeedi-border)] pt-3 text-base font-black text-[var(--alsaeedi-text)]">
                  <div>
                    <span>{isAr ? 'الإجمالي المستحق' : 'Total Payable'}</span>
                    <span className="block text-[10px] font-semibold text-[var(--alsaeedi-muted)]">
                      {isAr ? 'شامل ضريبة القيمة المضافة' : 'VAT included'}
                    </span>
                  </div>
                  <span className="text-xl font-black text-[var(--alsaeedi-accent)]">{payable} ⃁</span>
                </div>
              </div>

              {error ? (
                <div className="flex items-start gap-2 rounded-xl bg-red-50 border border-red-300 px-3.5 py-2.5 text-xs font-bold text-red-700">
                  <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              ) : null}

              <button
                type="submit"
                disabled={busy}
                aria-busy={busy}
                className="alsaeedi-btn-primary w-full h-13 cursor-pointer py-3.5 text-sm font-black flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <CheckCircle2 className="h-4 w-4 text-white" />
                <span>
                  {busy
                    ? isAr
                      ? 'جاري تأكيد وإرسال الطلب...'
                      : 'Confirming & Submitting Order...'
                    : isAr
                      ? 'تأكيد وإتمام الطلب الآن'
                      : 'Confirm & Place Order'}
                </span>
              </button>

              <div className="flex items-center justify-center gap-2 pt-1 text-[11px] font-semibold text-[var(--alsaeedi-muted)]">
                <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>
                  {isAr
                    ? 'ضمان ذهبي سنتين واستبدال فوري لمطابقة المقاس'
                    : '2-Year Golden Fitment & Quality Guarantee'}
                </span>
              </div>
            </div>
          </aside>
        </form>
      </div>
    </section>
  );
};
