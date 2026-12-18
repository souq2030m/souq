import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Gift, Percent, Tag } from 'lucide-react';
import { DateCalendarField } from '../common/DateCalendarField';
import { SaudiRiyalSymbol } from '../common/SaudiRiyalSymbol';
import {
  amountFromPercent,
  computeDiscountedPrice,
  discountFromPrice,
  discountRatePercent,
  displayDiscountPercent,
  isProductDiscountType,
  isProductQuantityReward,
  percentFromAmount,
  roundMoney,
  type ProductDiscountType,
  type ProductQuantityReward,
} from '../../utils/productDiscountTypes';

export type ProductDiscountDraft = {
  taxRate: number;
  costPrice: number;
  basePrice: number;
  salePrice: number;
  discountedPrice: number;
  discountType: ProductDiscountType | '';
  discountPercent: number;
  discountAmount: number;
  fixedPrice: number;
  buyQty: number;
  getQty: number;
  getReward: ProductQuantityReward;
  discountStartAt: string;
  discountEndAt: string;
};

type Props = {
  isAr: boolean;
  value: ProductDiscountDraft;
  onChange: (next: ProductDiscountDraft) => void;
};

const QTY_CHOICES = [1, 2, 3, 4, 5, 6, 8, 10];

function dateInput(v: string): string {
  return v ? String(v).slice(0, 10) : '';
}

function MoneyPrefix({ isAr }: { isAr: boolean }) {
  return <SaudiRiyalSymbol decorative isAr={isAr} className="inline-block w-3.5 h-4 shrink-0" />;
}

export const ProductDiscountPricingPanel: React.FC<Props> = ({ isAr, value, onChange }) => {
  const [typeOpen, setTypeOpen] = useState(false);
  const typeRef = useRef<HTMLDivElement>(null);
  const fromPrice = discountFromPrice(value.basePrice, value.salePrice);
  const rate = discountRatePercent(fromPrice, value.discountedPrice || fromPrice);
  const isFixedAmount = value.discountType === 'fixed_amount';
  const isQuantity = value.discountType === 'quantity_offer';

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (!typeRef.current?.contains(e.target as Node)) setTypeOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const patch = (partial: Partial<ProductDiscountDraft>, recompute = false) => {
    const next = { ...value, ...partial };
    if (recompute) {
      next.discountedPrice = computeDiscountedPrice({
        type: next.discountType,
        basePrice: next.basePrice,
        salePrice: next.salePrice,
        percent: next.discountPercent,
        amount: next.discountAmount,
        fixedPrice: next.fixedPrice,
      });
    }
    onChange(next);
  };

  const applyType = (type: ProductDiscountType) => {
    const from = discountFromPrice(value.basePrice, value.salePrice);
    const next: Partial<ProductDiscountDraft> = { discountType: type };
    if (type === 'percentage' && value.discountPercent <= 0 && rate > 0) {
      next.discountPercent = rate;
    }
    if (type === 'fixed_amount' && value.discountAmount <= 0 && value.discountPercent > 0) {
      next.discountAmount = amountFromPercent(from, value.discountPercent);
    }
    if (type === 'quantity_offer') {
      next.getReward = value.getReward || 'free';
      next.buyQty = value.buyQty || 2;
      next.getQty = value.getQty || 1;
    }
    patch(next, true);
    setTypeOpen(false);
  };

  const onPercentChange = (raw: number) => {
    const pct = Math.min(100, Math.max(0, raw));
    patch({ discountType: 'percentage', discountPercent: pct }, true);
  };

  const onAmountChange = (raw: number) => {
    const from = discountFromPrice(value.basePrice, value.salePrice);
    const amount = Math.max(0, raw);
    patch(
      {
        discountType: 'fixed_amount',
        discountAmount: amount,
        discountPercent: percentFromAmount(from, amount),
      },
      true,
    );
  };

  const typeLabel = useMemo(() => {
    if (value.discountType === 'percentage') return isAr ? 'نسبة مئوية' : 'Percentage';
    if (value.discountType === 'fixed_amount') return isAr ? 'مبلغ ثابت' : 'Fixed Amount';
    if (value.discountType === 'quantity_offer') return isAr ? 'عرض الكمية' : 'Quantity Offer';
    return isAr ? 'اختر نوع الخصم' : 'Select Discount Type';
  }, [isAr, value.discountType]);

  const rateTitle = isQuantity
    ? isAr
      ? 'عرض الكمية'
      : 'Quantity Offer'
    : isFixedAmount
      ? isAr
        ? 'مبلغ الخصم'
        : 'Discount Amount'
      : isAr
        ? 'نسبة الخصم'
        : 'Discount Rate';

  return (
    <div className="u-pe-discount-panel space-y-4 min-w-0">
      <div className="u-pe-price-grid u-pe-discount-price-grid">
        <div className="u-pe-price-cell min-w-0">
          <label className="u-pe-field-label text-xs font-bold" style={{ color: 'var(--text)' }}>
            {isAr ? 'نسبة الضريبة' : 'Tax Rate'}
          </label>
          <div className="u-pe-tax-shell u-pe-price-control relative w-full rounded-xl">
            <select
              value={value.taxRate}
              onChange={(e) => patch({ taxRate: Number(e.target.value) })}
              className="u-pe-tax-select w-full h-full rounded-xl text-xs font-medium cursor-pointer focus:outline-none"
              style={{ background: 'transparent', border: 'none', color: 'var(--input-fg)' }}
            >
              <option value={15}>{isAr ? '15٪ (ضريبة)' : '15% (Tax)'}</option>
              <option value={5}>{isAr ? '5٪ (مخفّضة)' : '5% (Reduced Tax)'}</option>
              <option value={0}>{isAr ? '0٪ (معفاة)' : '0% (Tax Exempt)'}</option>
            </select>
            <ChevronDown className="pointer-events-none absolute top-1/2 -translate-y-1/2 end-2.5 w-3.5 h-3.5 text-slate-400" />
          </div>
        </div>

        <div className="u-pe-price-cell min-w-0">
          <label className="u-pe-field-label text-xs font-bold" style={{ color: 'var(--text)' }}>
            <span className="u-pe-price-label-text inline-flex items-center gap-1">
              {isAr ? 'سعر التكلفة' : 'Cost Price'}
              <MoneyPrefix isAr={isAr} />
            </span>
          </label>
          <input
            type="number"
            min="0"
            step="0.01"
            value={value.costPrice}
            onChange={(e) => patch({ costPrice: Number(e.target.value) })}
            className="u-pe-price-control w-full rounded-xl border text-xs font-bold font-mono focus:outline-none"
            style={{ background: 'var(--input-bg)', border: '1px solid var(--border)', color: 'var(--input-fg)' }}
          />
        </div>

        <div className="u-pe-price-cell min-w-0">
          <label className="u-pe-field-label text-xs font-bold" style={{ color: 'var(--text)' }}>
            <span className="u-pe-price-label-text inline-flex items-center gap-1">
              {isAr ? 'السعر بعد الخصم' : 'Discounted Price'}
              <MoneyPrefix isAr={isAr} />
            </span>
          </label>
          <input
            type="number"
            min="0"
            step="0.01"
            value={value.discountedPrice || ''}
            onChange={(e) => {
              const pay = Number(e.target.value) || 0;
              const from = discountFromPrice(value.basePrice, value.salePrice);
              const next: Partial<ProductDiscountDraft> = { discountedPrice: pay };
              if (value.discountType === 'percentage') next.discountPercent = discountRatePercent(from, pay);
              if (value.discountType === 'fixed_amount') next.discountAmount = roundMoney(Math.max(0, from - pay));
              if (!value.discountType && pay > 0) {
                next.discountType = 'percentage';
                next.discountPercent = discountRatePercent(from, pay);
              }
              patch(next);
            }}
            className="u-pe-price-control u-pe-discounted-price w-full rounded-xl border text-xs font-bold font-mono focus:outline-none"
          />
        </div>

        <div className="u-pe-price-cell min-w-0">
          <label className="u-pe-field-label text-xs font-bold" style={{ color: 'var(--text)' }}>
            <span className="u-pe-price-label-text inline-flex items-center gap-1">
              {isAr ? 'سعر البيع' : 'Sale Price'}
              <MoneyPrefix isAr={isAr} />
            </span>
          </label>
          <input
            type="number"
            min="0"
            step="0.01"
            value={value.salePrice || ''}
            onChange={(e) => patch({ salePrice: Number(e.target.value) || 0 }, Boolean(value.discountType))}
            className="u-pe-price-control w-full rounded-xl border text-xs font-bold font-mono focus:outline-none"
            style={{ background: 'var(--input-bg)', border: '1px solid var(--border)', color: 'var(--input-fg)' }}
          />
        </div>

        <div className="u-pe-price-cell min-w-0">
          <label className="u-pe-field-label text-xs font-bold" style={{ color: 'var(--text)' }}>
            <span className="u-pe-price-label-text inline-flex items-center gap-1">
              {isAr ? 'السعر الأساسي' : 'Base Price'}
              <MoneyPrefix isAr={isAr} />
              <span className="text-rose-500" aria-hidden>*</span>
            </span>
          </label>
          <input
            type="number"
            min="0"
            step="0.01"
            required
            value={value.basePrice}
            onChange={(e) => patch({ basePrice: Number(e.target.value) || 0 }, Boolean(value.discountType))}
            className="u-pe-price-control w-full rounded-xl border text-xs font-bold font-mono focus:outline-none"
            style={{ background: 'var(--input-bg)', border: '1px solid var(--border)', color: 'var(--input-fg)' }}
          />
        </div>
      </div>

      <div className="u-pe-discount-controls">
        <div className="u-pe-discount-rate rounded-2xl px-3 py-2.5 flex flex-col justify-center min-w-0">
          <div className="flex items-center justify-between gap-2 min-h-[1.25rem]">
            <span className="text-xs font-bold leading-snug" style={{ color: 'var(--text)' }}>
              {rateTitle}
            </span>
            <span className="w-6 h-6 rounded-full bg-emerald-500 text-white text-[11px] font-black flex items-center justify-center shrink-0">
              {isQuantity ? <Gift className="w-3.5 h-3.5" /> : isFixedAmount ? <MoneyPrefix isAr={isAr} /> : '%'}
            </span>
          </div>
          {isQuantity ? (
            <div className="font-black text-emerald-600 text-sm leading-snug mt-1">
              {isAr
                ? `اشتر ${value.buyQty || 2} واحصل ${value.getQty || 1}`
                : `Buy ${value.buyQty || 2} Get ${value.getQty || 1}`}
            </div>
          ) : isFixedAmount ? (
            <input
              type="number"
              min="0"
              step="0.01"
              value={value.discountAmount || ''}
              onChange={(e) => onAmountChange(Number(e.target.value) || 0)}
              className="u-pe-discount-rate-input bg-transparent border-0 p-0 font-black text-emerald-600 focus:outline-none w-full"
            />
          ) : (
            <input
              type="number"
              min="0"
              max="100"
              step="0.01"
              value={
                value.discountType === 'percentage'
                  ? displayDiscountPercent(value.discountPercent)
                  : displayDiscountPercent(rate)
              }
              onChange={(e) => onPercentChange(Number(e.target.value) || 0)}
              className="u-pe-discount-rate-input bg-transparent border-0 p-0 font-black text-emerald-600 focus:outline-none w-full"
            />
          )}
        </div>

        <div className="u-pe-price-cell u-pe-discount-type-cell min-w-0 relative" ref={typeRef}>
          <label className="u-pe-field-label text-xs font-bold" style={{ color: 'var(--text)' }}>
            {isAr ? 'نوع الخصم' : 'Discount Type'}
          </label>
          <button
            type="button"
            onClick={() => setTypeOpen((o) => !o)}
            className="u-pe-price-control u-pe-discount-type-btn w-full rounded-xl border text-xs font-bold flex items-center justify-between gap-2 px-3"
          >
            <span className="truncate leading-snug">{typeLabel}</span>
            <span className="inline-flex items-center gap-1 shrink-0">
              <Tag className="w-3.5 h-3.5 text-emerald-600" />
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </span>
          </button>
          {typeOpen && (
            <div className="u-pe-discount-type-menu absolute z-40 mt-1 w-full rounded-xl border bg-white dark:bg-slate-900 shadow-lg py-1">
              {(
                [
                  ['percentage', isAr ? 'نسبة مئوية' : 'Percentage', Percent],
                  ['fixed_amount', isAr ? 'مبلغ ثابت' : 'Fixed Amount', Tag],
                  ['quantity_offer', isAr ? 'عرض الكمية' : 'Quantity Offer', Gift],
                ] as const
              ).map(([id, label, Icon]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => applyType(id)}
                  className="w-full px-3 py-2 text-xs font-semibold flex items-center justify-between gap-2 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                >
                  <span className="inline-flex items-center gap-2">
                    {value.discountType === id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <span className="w-3.5" />}
                    {label}
                  </span>
                  <Icon className="w-3.5 h-3.5 text-emerald-600" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="u-pe-price-cell min-w-0">
          <label className="u-pe-field-label text-xs font-bold" style={{ color: 'var(--text)' }}>
            {isAr ? 'تاريخ البداية' : 'Start Date'}
          </label>
          <DateCalendarField
            value={dateInput(value.discountStartAt)}
            onChange={(next) => patch({ discountStartAt: next })}
            isAr={isAr}
            allowFuture
            className="u-pe-price-control u-pe-date-input w-full rounded-xl border text-xs font-medium focus:outline-none"
          />
        </div>

        <div className="u-pe-price-cell min-w-0">
          <label className="u-pe-field-label text-xs font-bold" style={{ color: 'var(--text)' }}>
            {isAr ? 'تاريخ النهاية' : 'End Date'}
          </label>
          <DateCalendarField
            value={dateInput(value.discountEndAt)}
            onChange={(next) => patch({ discountEndAt: next })}
            isAr={isAr}
            allowFuture
            className="u-pe-price-control u-pe-date-input w-full rounded-xl border text-xs font-medium focus:outline-none"
          />
        </div>
      </div>

      {isQuantity ? (
        <div className="u-pe-qty-offer-row rounded-2xl border px-3 py-3" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>
          <div className="text-xs font-black mb-2" style={{ color: 'var(--text)' }}>
            {isAr ? 'عرض الكمية · خصم على قطعة هذا المنتج' : 'Quantity offer · discount on this product unit'}
          </div>
          <div className="u-pe-qty-offer-fields">
            <label className="u-pe-qty-offer-item">
              <span>{isAr ? 'اشتري' : 'Buy'}</span>
              <select
                value={value.buyQty || 2}
                onChange={(e) => patch({ discountType: 'quantity_offer', buyQty: Number(e.target.value) || 2 }, true)}
                className="u-pe-price-control u-pe-qty-select rounded-xl border text-xs font-bold"
              >
                {QTY_CHOICES.map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </label>
            <label className="u-pe-qty-offer-item">
              <span>{isAr ? 'واحصل' : 'Get'}</span>
              <select
                value={value.getQty || 1}
                onChange={(e) => patch({ discountType: 'quantity_offer', getQty: Number(e.target.value) || 1 }, true)}
                className="u-pe-price-control u-pe-qty-select rounded-xl border text-xs font-bold"
              >
                {QTY_CHOICES.map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </label>
            <label className="u-pe-qty-offer-item u-pe-qty-offer-reward">
              <span>{isAr ? 'المكافأة' : 'Reward'}</span>
              <select
                value={value.getReward || 'free'}
                onChange={(e) =>
                  patch({
                    discountType: 'quantity_offer',
                    getReward: isProductQuantityReward(e.target.value) ? e.target.value : 'free',
                  })
                }
                className="u-pe-price-control rounded-xl border text-xs font-bold"
              >
                <option value="free">{isAr ? 'مجاناً' : 'Free'}</option>
                <option value="amount">{isAr ? 'خصم مبلغ' : 'Amount off'}</option>
                <option value="percent">{isAr ? 'خصم نسبة' : 'Percent off'}</option>
              </select>
            </label>
            {value.getReward === 'amount' ? (
              <label className="u-pe-qty-offer-item u-pe-qty-offer-value">
                <span>{isAr ? 'مبلغ الخصم' : 'Discount amount'}</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={value.discountAmount || ''}
                  onChange={(e) =>
                    patch({
                      discountType: 'quantity_offer',
                      discountAmount: Number(e.target.value) || 0,
                    })
                  }
                  className="u-pe-price-control rounded-xl border text-xs font-bold font-mono"
                />
              </label>
            ) : null}
            {value.getReward === 'percent' ? (
              <label className="u-pe-qty-offer-item u-pe-qty-offer-value">
                <span>{isAr ? 'نسبة الخصم' : 'Discount percent'}</span>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={displayDiscountPercent(value.discountPercent)}
                  onChange={(e) =>
                    patch({
                      discountType: 'quantity_offer',
                      discountPercent: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                    })
                  }
                  className="u-pe-price-control rounded-xl border text-xs font-bold font-mono"
                />
              </label>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
};

export function draftFromProduct(product: {
  taxRate?: number;
  costPrice?: number | null;
  price?: number;
  originalPrice?: number | null;
  discountedPrice?: number | null;
  salePrice?: number | null;
  discountType?: string | null;
  discountPercent?: number | null;
  discountAmount?: number | null;
  discountFixedPrice?: number | null;
  discountBuyQty?: number | null;
  discountGetQty?: number | null;
  discountGetReward?: string | null;
  discountStartAt?: string | null;
  discountEndAt?: string | null;
}): ProductDiscountDraft {
  const base =
    product.originalPrice && product.originalPrice > (product.price ?? 0)
      ? Number(product.originalPrice)
      : Number(product.price ?? 0);
  const pay =
    product.discountedPrice && product.discountedPrice > 0
      ? Number(product.discountedPrice)
      : product.originalPrice && product.originalPrice > (product.price ?? 0)
        ? Number(product.price ?? 0)
        : 0;
  const sale =
    product.salePrice && product.salePrice > 0
      ? Number(product.salePrice)
      : base;
  const rawType = isProductDiscountType(product.discountType) ? product.discountType : '';
  const from = discountFromPrice(base, sale);
  const inferredPct = discountRatePercent(from, pay);
  const storedPct = Number(product.discountPercent ?? 0) || 0;
  const useInferredPct =
    pay > 0 &&
    inferredPct > 0 &&
    (storedPct <= 0 || Math.abs(roundMoney(storedPct) - roundMoney(inferredPct)) < 0.001);
  const storedAmount = Number(product.discountAmount ?? (pay > 0 ? roundMoney(Math.max(0, from - pay)) : 0)) || 0;
  const type: ProductDiscountType | '' =
    rawType === 'fixed_price'
      ? 'fixed_amount'
      : rawType || (pay > 0 && pay < base ? 'percentage' : '');
  const amount =
    rawType === 'fixed_price'
      ? roundMoney(Math.max(0, from - (Number(product.discountFixedPrice ?? pay) || 0)))
      : storedAmount;
  return {
    taxRate: product.taxRate ?? 15,
    costPrice: Number(product.costPrice ?? 0) || 0,
    basePrice: base,
    salePrice: sale,
    discountedPrice: pay,
    discountType: type,
    discountPercent: useInferredPct ? inferredPct : storedPct || inferredPct,
    discountAmount: amount,
    fixedPrice: Number(product.discountFixedPrice ?? (pay || 0)) || 0,
    buyQty: Number(product.discountBuyQty ?? 2) || 2,
    getQty: Number(product.discountGetQty ?? 1) || 1,
    getReward: isProductQuantityReward(product.discountGetReward) ? product.discountGetReward : 'free',
    discountStartAt: product.discountStartAt ? String(product.discountStartAt).slice(0, 10) : '',
    discountEndAt: product.discountEndAt ? String(product.discountEndAt).slice(0, 10) : '',
  };
}
