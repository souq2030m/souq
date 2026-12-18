import React from 'react';
import { CheckCircle2, Clock, Truck } from 'lucide-react';
import { shippingMethodLogoSrc } from '../../../utils/shippingMethodLogos';
import { Skeleton } from '../../common/skeleton';

export type CheckoutShippingMethodOption = {
  id: string;
  name: string;
  name_ar?: string | null;
  type?: string | null;
  fee: number;
  is_free?: boolean;
  estimated_delivery?: string | null;
  courier_code?: string | null;
  fulfillment_mode?: string | null;
  logo_url?: string | null;
};

type Props = {
  isAr: boolean;
  methods: CheckoutShippingMethodOption[];
  selectedId: string | null;
  onSelect: (method: CheckoutShippingMethodOption) => void;
  loading?: boolean;
  money: (n: number) => string;
  /** Optional section title — e.g. Local Delivery vs Shipping couriers */
  sectionTitle?: string;
};

/**
 * Dynamic shipping method cards for checkout (RedBox / SMSA / Aramex / Local Delivery style).
 * Data comes from store-scoped API — never invents fees.
 */
export const CheckoutShippingMethods: React.FC<Props> = ({
  isAr,
  methods,
  selectedId,
  onSelect,
  loading,
  money,
  sectionTitle,
}) => {
  if (loading) {
    return (
      <div className="space-y-2.5" aria-busy="true" role="status">
        <div className="flex items-center gap-2 mb-2">
          <Skeleton variant="rounded" width="16px" height="16px" />
          <Skeleton variant="rounded" height="14px" width="100px" />
        </div>
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="w-full rounded-2xl border border-neutral-200 bg-white p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 flex-1">
              <Skeleton variant="rounded" width="36px" height="36px" className="rounded-xl shrink-0" />
              <div className="space-y-1.5 flex-1">
                <Skeleton variant="rounded" height="14px" width="45%" />
                <Skeleton variant="rounded" height="10px" width="30%" />
              </div>
            </div>
            <Skeleton variant="rounded" height="18px" width="55px" className="rounded-lg" />
          </div>
        ))}
      </div>
    );
  }

  const etaLabel = (raw?: string | null) => {
    const text = String(raw || '').trim();
    if (!text || !isAr) return text;
    return text
      .replace(/Same\s*day/gi, 'نفس اليوم')
      .replace(/(\d+)\s*[–-]\s*(\d+)\s*days?/gi, '$1–$2 أيام')
      .replace(/\bdays?\b/gi, 'أيام')
      .replace(/\(Makkah\)/gi, '(مكة المكرمة)')
      .replace(/\(Jeddah\)/gi, '(جدة)')
      .replace(/\(Riyadh\)/gi, '(الرياض)')
      .replace(/machines\s*\/\s*heavy/gi, 'مكائن / ثقيل')
      .replace(/locker\s*\/\s*PUDO/gi, 'خزانة / نقطة استلام')
      .replace(/\bpremium\b/gi, 'مميز');
  };

  if (!methods.length) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-3 space-y-1.5">
        <p className="text-xs text-amber-900 font-semibold">
          {isAr
            ? 'لا تتوفر طرق توصيل لهذا العنوان حالياً'
            : 'No delivery options are available for this address right now'}
        </p>
        <p className="text-[11px] text-amber-800 leading-relaxed">
          {isAr
            ? 'تأكد من المدينة والحي أو ثبّت الموقع على الخريطة. إن استمرت المشكلة تواصل مع المتجر عبر واتساب أو البريد.'
            : 'Check city and district or set your pin on the map. If this persists, contact the store via WhatsApp or email.'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Truck className="w-4 h-4 text-neutral-700" />
        <h4 className="text-sm font-extrabold text-neutral-900">
          {sectionTitle || (isAr ? 'طرق الشحن' : 'Shipping Methods')}
        </h4>
      </div>

      <div className="space-y-2">
        {methods.map((m) => {
          const selected = selectedId === m.id;
          const title = isAr ? m.name_ar || m.name : m.name;
          const logo =
            m.logo_url ||
            shippingMethodLogoSrc(m.courier_code) ||
            shippingMethodLogoSrc(m.name) ||
            shippingMethodLogoSrc(m.name_ar);
          const feeLabel = m.is_free || m.fee <= 0
            ? isAr
              ? 'مجاني'
              : 'FREE'
            : money(m.fee);
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => onSelect(m)}
              className={`w-full text-start rounded-2xl border p-3.5 transition-all cursor-pointer ${
                selected
                  ? 'border-emerald-500 bg-emerald-50/80 ring-1 ring-emerald-500/30'
                  : 'border-neutral-200 bg-white hover:border-neutral-300'
              }`}
            >
              <div className="flex items-start justify-between gap-2 sm:gap-3 min-w-0">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                    {selected ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    ) : (
                      <span className="w-4 h-4 rounded-full border border-neutral-300 shrink-0" />
                    )}
                    {logo ? (
                      <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-white border border-neutral-200 flex items-center justify-center p-1 shrink-0">
                        <img
                          src={logo}
                          alt=""
                          className="max-w-full max-h-full object-contain"
                          loading="lazy"
                          onError={(e) => {
                            const el = e.currentTarget;
                            el.style.display = 'none';
                            const wrap = el.parentElement;
                            if (wrap) wrap.style.display = 'none';
                          }}
                        />
                      </span>
                    ) : null}
                    <span className="text-xs sm:text-sm font-bold text-neutral-900 break-words min-w-0">{title}</span>
                    {m.courier_code ? (
                      <span className="text-[10px] font-black uppercase px-1.5 py-0.5 rounded-md bg-neutral-100 text-neutral-600 shrink-0">
                        {m.courier_code}
                      </span>
                    ) : null}
                  </div>
                  {m.estimated_delivery ? (
                    <p className="text-[10px] sm:text-[11px] text-neutral-500 flex items-start gap-1 ps-0 sm:ps-6 leading-snug">
                      <Clock className="w-3 h-3 shrink-0 mt-0.5" />
                      <span className="min-w-0 break-words">
                        {isAr ? 'الوقت المتوقع للتوصيل:' : 'Estimated delivery: '}
                        {etaLabel(m.estimated_delivery)}
                      </span>
                    </p>
                  ) : null}
                </div>
                <span className="text-xs sm:text-sm font-black text-neutral-900 tabular-nums shrink-0 pt-0.5">
                  {feeLabel}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      <p className="text-[11px] text-neutral-500 leading-relaxed">
        {isAr
          ? 'وقت التوصيل والرسوم يُؤكدان عند إتمام الشراء حسب عنوانك وطريقة الشحن المختارة.'
          : 'Delivery time and charges are confirmed at checkout based on your address and selected method.'}
      </p>
    </div>
  );
};
