import React from 'react';
import type { CartFulfillmentAvailability, CartFulfillmentChoice } from '../../../utils/cartFulfillment';
import { fulfillmentLabel } from '../../../utils/cartFulfillment';

type Props = {
  isAr: boolean;
  value: CartFulfillmentChoice | null;
  onChange: (next: CartFulfillmentChoice) => void;
  availability: CartFulfillmentAvailability;
  compact?: boolean;
};

const OPTIONS: CartFulfillmentChoice[] = ['pickup', 'local_delivery', 'shipping', 'cod'];

export const CartFulfillmentPicker: React.FC<Props> = ({
  isAr,
  value,
  onChange,
  availability,
  compact = false,
}) => {
  const noteFor = (key: CartFulfillmentChoice): string | null => {
    const blocked = availability.blockedBy[key];
    if (!blocked.length) return null;
    const names = blocked.slice(0, 2).join(isAr ? '، ' : ', ');
    const more = blocked.length > 2 ? (isAr ? ' وغيرها' : ' + more') : '';
    if (key === 'pickup') {
      return isAr
        ? `الاستلام غير متاح حالياً لهذا المنتج: ${names}${more}`
        : `Pickup is not available for: ${names}${more}`;
    }
    if (key === 'local_delivery') {
      return isAr
        ? `التوصيل المحلي غير متاح حالياً لهذا المنتج: ${names}${more}`
        : `Local delivery is not available for: ${names}${more}`;
    }
    if (key === 'cod') {
      return isAr
        ? `الدفع عند الاستلام غير متاح حالياً لهذا المنتج: ${names}${more}`
        : `Cash on Delivery is not available for: ${names}${more}`;
    }
    return isAr
      ? `الشحن غير متاح حالياً لهذا المنتج: ${names}${more}`
      : `Shipping is not available for: ${names}${more}`;
  };

  const enabled = OPTIONS.filter((k) => availability[k]);
  const disabledNotes = OPTIONS.map((k) => noteFor(k)).filter(Boolean) as string[];

  return (
    <div className="space-y-2" data-cart-fulfillment="on">
      <p className="text-[11px] font-semibold text-neutral-700">
        {isAr
          ? 'اختر الاستلام أو التوصيل المحلي أو الشحن أو الدفع عند الاستلام'
          : 'Choose Pickup, Local Delivery, Shipping, or COD'}
      </p>

      <div className={compact ? 'block sm:hidden' : 'hidden'}>
        <select
          value={value || ''}
          onChange={(e) => {
            const v = e.target.value as CartFulfillmentChoice;
            if (v && availability[v]) onChange(v);
          }}
          className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-xs text-neutral-900"
          aria-label={isAr ? 'خيار التوصيل أو الشحن' : 'Delivery or shipping option'}
        >
          <option value="" disabled>
            {isAr ? '— اختر خياراً —' : '— Select an option —'}
          </option>
          {OPTIONS.map((k) => (
            <option key={k} value={k} disabled={!availability[k]}>
              {fulfillmentLabel(k, isAr)}
              {!availability[k] ? (isAr ? ' (غير متاح)' : ' (unavailable)') : ''}
            </option>
          ))}
        </select>
      </div>

      <div
        className={`grid grid-cols-1 gap-2 ${
          compact ? 'hidden sm:grid sm:grid-cols-2' : 'grid sm:grid-cols-2'
        }`}
        role="radiogroup"
        aria-label={isAr ? 'خيارات الاستلام والشحن' : 'Fulfillment options'}
      >
        {OPTIONS.map((k) => {
          const on = availability[k];
          const selected = value === k;
          return (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={!on}
              onClick={() => on && onChange(k)}
              className={`w-full text-start rounded-xl border px-3 py-2.5 transition-colors min-w-0 ${
                selected
                  ? 'border-neutral-900 bg-neutral-900 text-white'
                  : on
                    ? 'border-neutral-200 bg-white text-neutral-900 hover:border-neutral-400'
                    : 'border-neutral-100 bg-neutral-50 text-neutral-400 cursor-not-allowed'
              }`}
            >
              <span className="flex items-center gap-2 min-w-0">
                <span
                  className={`w-3.5 h-3.5 rounded-full border shrink-0 ${
                    selected ? 'border-white bg-white' : on ? 'border-neutral-400' : 'border-neutral-300'
                  }`}
                  aria-hidden
                />
                <span className="text-[11px] sm:text-xs font-bold truncate">{fulfillmentLabel(k, isAr)}</span>
              </span>
            </button>
          );
        })}
      </div>

      {!value ? (
        <p className="text-[10px] text-amber-800 bg-amber-50 border border-amber-100 rounded-lg px-2.5 py-1.5">
          {isAr
            ? 'لم يتم اختيار أي خيار بعد — اختر الاستلام أو التوصيل المحلي أو الشحن للمتابعة.'
            : 'Nothing selected yet — choose Pickup, Local Delivery, or Shipping to continue.'}
        </p>
      ) : null}

      {disabledNotes.length > 0 ? (
        <ul className="space-y-1">
          {disabledNotes.map((n) => (
            <li
              key={n}
              className="text-[10px] text-neutral-600 bg-neutral-50 border border-neutral-100 rounded-lg px-2.5 py-1.5 leading-snug"
            >
              {n}
            </li>
          ))}
        </ul>
      ) : null}

      {enabled.length === 0 ? (
        <p className="text-[10px] text-rose-700 bg-rose-50 border border-rose-100 rounded-lg px-2.5 py-1.5">
          {isAr
            ? 'لا تتوفر خيارات استلام أو شحن لهذه المنتجات حالياً. تواصل مع المتجر.'
            : 'No pickup or shipping options are available for these products right now. Please contact the store.'}
        </p>
      ) : null}
    </div>
  );
};
