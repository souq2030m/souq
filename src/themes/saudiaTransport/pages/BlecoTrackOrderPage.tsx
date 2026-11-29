import React, { useState } from 'react';
import { Search, Package, ArrowLeft, ArrowRight, AlertCircle } from 'lucide-react';
import { isApiEnabled } from '../../../api/client';
import { trackStorefrontOrder, type StorefrontTrackOrderResult } from '../../../api/tenantApi';
import { trackingStatusLabel } from '../../../utils/orderTrackingDisplay';

type Props = {
  isAr: boolean;
  storeId: string;
  initialOrderRef?: string;
  onBack: () => void;
};

export const BlecoTrackOrderPage: React.FC<Props> = ({
  isAr,
  storeId,
  initialOrderRef = '',
  onBack,
}) => {
  const [orderNumber, setOrderNumber] = useState(initialOrderRef);
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<StorefrontTrackOrderResult | null>(null);

  const handleTrack = (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderNumber.trim() || !storeId || !isApiEnabled()) {
      setError(isAr ? 'يرجى إدخال رقم الطلب أولاً' : 'Please enter your order number');
      return;
    }
    setBusy(true);
    setError(null);
    setResult(null);
    void trackStorefrontOrder(storeId, {
      order_number: orderNumber.trim(),
      phone: phone.trim() || orderNumber.trim(),
    })
      .then((data) => setResult(data))
      .catch(() => {
        setResult(null);
        setError(isAr ? 'لم يتم العثور على الطلب، تحقق من الرقم المدخل' : 'Order not found — please check the number');
      })
      .finally(() => setBusy(false));
  };

  return (
    <section
      className="w-full bg-[var(--alsaeedi-surface)] border-b border-[var(--alsaeedi-border)] py-8 sm:py-12"
      dir={isAr ? 'rtl' : 'ltr'}
    >
      <div className="alsaeedi-page-shell">
        <button
          type="button"
          onClick={onBack}
          className="mb-4 inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-[var(--alsaeedi-muted)] hover:text-[var(--alsaeedi-accent)]"
        >
          {isAr ? <ArrowRight className="h-3.5 w-3.5" /> : <ArrowLeft className="h-3.5 w-3.5" />}
          <span>{isAr ? 'العودة للرئيسية' : 'Back to Home'}</span>
        </button>

        <div className="overflow-hidden rounded-3xl border border-[var(--alsaeedi-border)] bg-white">
          <div className="border-b border-[var(--alsaeedi-border)] bg-[var(--alsaeedi-accent-soft)] px-6 py-4">
            <h1 className="flex items-center gap-2 text-base sm:text-lg font-black text-[var(--alsaeedi-text)]">
              <Package className="h-5 w-5 text-[var(--alsaeedi-accent)]" />
              <span>{isAr ? 'تتبع حالة الطلب' : 'Track Your Order'}</span>
            </h1>
          </div>

          <form onSubmit={handleTrack} className="space-y-4 p-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="mb-1.5 block text-xs font-extrabold text-[var(--alsaeedi-text)]">
                  {isAr ? 'رقم الطلب' : 'Order Number'}{' '}
                  <span className="text-red-600 font-black">*</span>
                </label>
                <input
                  type="text"
                  value={orderNumber}
                  onChange={(e) => setOrderNumber(e.target.value)}
                  className="alsaeedi-input"
                  placeholder={isAr ? 'أدخل رقم الطلب' : 'Enter order reference'}
                  required
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-bold text-[var(--alsaeedi-text)]">
                  {isAr ? 'رقم الجوال (اختياري)' : 'Mobile Number (Optional)'}
                </label>
                <input
                  type="tel"
                  dir="ltr"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="alsaeedi-input"
                  placeholder="05xxxxxxxx"
                />
              </div>
            </div>

            {error ? (
              <p className="flex items-center gap-1.5 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2 text-xs font-bold text-red-700">
                <AlertCircle className="h-4 w-4 text-red-600 shrink-0" />
                <span>{error}</span>
              </p>
            ) : null}

            <button
              type="submit"
              disabled={busy}
              aria-busy={busy}
              className="alsaeedi-btn-primary flex w-full cursor-pointer items-center justify-center gap-2 py-3.5 text-xs sm:text-sm font-black disabled:opacity-60"
            >
              <Search className="h-4 w-4 text-white" />
              <span>{busy ? (isAr ? 'جاري البحث…' : 'Searching…') : isAr ? 'استعلام عن الطلب' : 'Track Order'}</span>
            </button>
          </form>

          {result ? (
            <div className="border-t border-[var(--alsaeedi-border)] px-6 pb-6 pt-4">
              <div className="rounded-2xl border border-[var(--alsaeedi-border)] bg-[var(--alsaeedi-surface)] p-4 text-sm">
                <p className="font-mono text-xs font-bold text-[var(--alsaeedi-muted)]">
                  {result.order_number}
                </p>
                <p className="mt-1 text-base font-black text-[var(--alsaeedi-text)]">
                  {trackingStatusLabel(result.status, isAr)}
                </p>
                {result.delivery_location ? (
                  <p className="mt-1 text-xs text-[var(--alsaeedi-muted)]">{result.delivery_location}</p>
                ) : null}
                {result.tracking_number ? (
                  <p className="mt-1 text-xs font-bold text-[var(--alsaeedi-accent)]">
                    {isAr ? 'رقم الشحنة:' : 'Tracking:'} {result.tracking_number}
                  </p>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
};
