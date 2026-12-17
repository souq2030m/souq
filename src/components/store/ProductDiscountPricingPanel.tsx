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
  percentFromAmount,
  roundMoney,
  type ProductDiscountType,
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
  discountStartAt: string;
  discountEndAt: string;
};

type Props = {
  isAr: boolean;
  value: ProductDiscountDraft;
  onChange: (next: ProductDiscountDraft) => void;
};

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
    if (type === 'fixed_price' && value.fixedPrice <= 0) {
      next.fixedPrice = value.discountedPrice > 0 ? value.discountedPrice : from;
    }
    patch(next, true);
    setTypeOpen(false);
  };

  const onRateChange = (raw: number) => {
    const pct = Math.min(100, Math.max(0, raw));
    const from = discountFromPrice(value.basePrice, value.salePrice);
    if (!value.discountType || value.discountType === 'percentage') {
      patch({ discountType: 'percentage', discountPercent: pct }, true);
      return;
    }
    if (value.discountType === 'fixed_amount') {
      patch({ discountPercent: pct, discountAmount: amountFromPercent(from, pct) }, true);
      return;
    }
    if (value.discountType === 'fixed_price') {
      patch({ discountPercent: pct, fixedPrice: roundMoney(from * (1 - pct / 100)) }, true);
    }
  };

  const typeLabel = useMemo(() => {
    if (value.discountType === 'percentage') return isAr ? 'نسبة مئوية (٪)' : 'Percentage (%)';
    if (value.discountType === 'fixed_amount') return isAr ? 'مبلغ ثابت' : 'Fixed Amount (SAR)';
    if (value.discountType === 'fixed_price') return isAr ? 'سعر ثابت' : 'Fixed Price';
    if (value.discountType === 'quantity_offer') return isAr ? 'عرض الكمية' : 'Quantity Offer';
    return isAr ? 'اختر نوع الخصم' : 'Select Discount Type';
  }, [isAr, value.discountType]);

  const previewPay = (type: ProductDiscountType) =>
    computeDiscountedPrice({
      type,
      basePrice: value.basePrice,
      salePrice: value.salePrice,
      percent: value.discountPercent,
      amount: value.discountAmount,
      fixedPrice: value.fixedPrice,
    });

  const money = (n: number) => roundMoney(n).toFixed(n % 1 === 0 ? 0 : 2);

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
              if (value.discountType === 'fixed_price') next.fixedPrice = pay;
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
              {isAr ? 'نسبة الخصم' : 'Discount Rate'}
            </span>
            <span className="w-6 h-6 rounded-full bg-emerald-500 text-white text-[11px] font-black flex items-center justify-center shrink-0">%</span>
          </div>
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
            onChange={(e) => onRateChange(Number(e.target.value) || 0)}
            disabled={value.discountType === 'quantity_offer'}
            className="u-pe-discount-rate-input bg-transparent border-0 p-0 font-black text-emerald-600 focus:outline-none w-full disabled:opacity-60"
          />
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
                  ['percentage', isAr ? 'نسبة مئوية (٪)' : 'Percentage (%)', Percent],
                  ['fixed_amount', isAr ? 'مبلغ ثابت' : 'Fixed Amount (SAR)', Tag],
                  ['fixed_price', isAr ? 'سعر ثابت' : 'Fixed Price', Tag],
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

      <div className="u-pe-discount-preview-head flex items-center gap-2 sm:gap-3 min-w-0">
        <span className="h-px flex-1 min-w-[0.75rem] bg-emerald-200 dark:bg-emerald-900" />
        <span className="px-3 sm:px-4 py-1 rounded-full bg-emerald-700 text-white text-[11px] sm:text-xs font-bold leading-snug text-center">
          {isAr ? 'معاينة أنواع الخصم' : 'Discount Types Preview'}
        </span>
        <span className="h-px flex-1 min-w-[0.75rem] bg-emerald-200 dark:bg-emerald-900" />
      </div>

      <div className="u-pe-discount-preview-grid">
        <PreviewCard
          active={value.discountType === 'fixed_amount'}
          title={isAr ? 'مبلغ ثابت' : 'Fixed Amount (SAR)'}
          desc={isAr ? 'خصم مبلغ محدد من سعر البيع.' : 'Reduce by a specific amount from the sale price.'}
          icon={<Tag className="w-5 h-5 text-emerald-600" />}
          from={fromPrice}
          pay={previewPay('fixed_amount')}
          badge={
            isAr
              ? `خصم ${money(value.discountAmount || 0)}`
              : `${money(value.discountAmount || 0)} Off`
          }
          isAr={isAr}
          onSelect={() => applyType('fixed_amount')}
        >
          <label className="text-[11px] font-bold block mb-1">{isAr ? 'مبلغ الخصم' : 'Discount Amount'}</label>
          <div className="relative">
            <input
              type="number"
              min="0"
              step="0.01"
              value={value.discountAmount || ''}
              onChange={(e) => {
                const amount = Number(e.target.value) || 0;
                patch(
                  {
                    discountType: 'fixed_amount',
                    discountAmount: amount,
                    discountPercent: percentFromAmount(fromPrice, amount),
                  },
                  true,
                );
              }}
              className="u-pe-price-control u-pe-suffix-input w-full rounded-xl border text-xs font-bold font-mono"
            />
            <span className="absolute end-2.5 top-1/2 -translate-y-1/2 pointer-events-none">
              <MoneyPrefix isAr={isAr} />
            </span>
          </div>
        </PreviewCard>

        <PreviewCard
          active={value.discountType === 'percentage'}
          title={isAr ? 'نسبة مئوية (٪)' : 'Percentage (%)'}
          desc={isAr ? 'خصم بنسبة من سعر البيع.' : 'Reduce by a percentage from the sale price.'}
          icon={<Percent className="w-5 h-5 text-emerald-600" />}
          from={fromPrice}
          pay={previewPay('percentage')}
          badge={
            isAr
              ? `خصم ${money(roundMoney(value.discountPercent || 0))}٪`
              : `${money(roundMoney(value.discountPercent || 0))}% Off`
          }
          isAr={isAr}
          onSelect={() => applyType('percentage')}
        >
          <label className="text-[11px] font-bold block mb-1">{isAr ? 'نسبة الخصم' : 'Discount Percentage'}</label>
          <div className="relative">
            <input
              type="number"
              min="0"
              max="100"
              step="0.01"
              value={displayDiscountPercent(value.discountPercent)}
              onChange={(e) =>
                patch({ discountType: 'percentage', discountPercent: Number(e.target.value) || 0 }, true)
              }
              className="u-pe-price-control u-pe-suffix-input w-full rounded-xl border text-xs font-bold font-mono"
            />
            <span className="absolute end-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">%</span>
          </div>
        </PreviewCard>

        <PreviewCard
          active={value.discountType === 'fixed_price'}
          title={isAr ? 'سعر ثابت' : 'Fixed Price'}
          desc={isAr ? 'تعيين سعر ثابت جديد للمنتج.' : 'Set a new fixed price for the product.'}
          icon={<Tag className="w-5 h-5 text-emerald-600" />}
          from={fromPrice}
          pay={previewPay('fixed_price')}
          badge={isAr ? 'سعر ثابت' : 'Fixed Price'}
          isAr={isAr}
          onSelect={() => applyType('fixed_price')}
        >
          <label className="text-[11px] font-bold block mb-1">{isAr ? 'السعر الجديد' : 'New Price'}</label>
          <div className="relative">
            <input
              type="number"
              min="0"
              step="0.01"
              value={value.fixedPrice || ''}
              onChange={(e) =>
                patch({ discountType: 'fixed_price', fixedPrice: Number(e.target.value) || 0 }, true)
              }
              className="u-pe-price-control u-pe-suffix-input w-full rounded-xl border text-xs font-bold font-mono"
            />
            <span className="absolute end-2.5 top-1/2 -translate-y-1/2 pointer-events-none">
              <MoneyPrefix isAr={isAr} />
            </span>
          </div>
        </PreviewCard>

        <PreviewCard
          active={value.discountType === 'quantity_offer'}
          title={isAr ? 'عرض الكمية' : 'Quantity Offer'}
          desc={isAr ? 'عرض خاص عند شراء كمية محددة.' : 'A special offer when buying a specific quantity.'}
          icon={<Gift className="w-5 h-5 text-emerald-600" />}
          from={fromPrice}
          pay={previewPay('quantity_offer')}
          badge={
            isAr
              ? `اشتر ${value.buyQty || 2} واحصل على ${value.getQty || 1} مجاناً`
              : `Buy ${value.buyQty || 2} Get ${value.getQty || 1} Free`
          }
          isAr={isAr}
          quantity
          onSelect={() => applyType('quantity_offer')}
        >
          <label className="text-[11px] font-bold block mb-1">{isAr ? 'تفاصيل العرض' : 'Offer Details'}</label>
          <div className="u-pe-qty-offer flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold leading-snug">{isAr ? 'اشتر' : 'Buy'}</span>
            <select
              value={value.buyQty || 2}
              onChange={(e) => patch({ discountType: 'quantity_offer', buyQty: Number(e.target.value) || 2 }, true)}
              className="u-pe-price-control u-pe-qty-select rounded-xl border text-xs font-bold"
            >
              {[1, 2, 3, 4, 5, 6, 8, 10].map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
            <span className="text-xs font-bold leading-snug">{isAr ? 'واحصل' : 'Get'}</span>
            <select
              value={value.getQty || 1}
              onChange={(e) => patch({ discountType: 'quantity_offer', getQty: Number(e.target.value) || 1 }, true)}
              className="u-pe-price-control u-pe-qty-select rounded-xl border text-xs font-bold"
            >
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
            <span className="text-xs font-bold leading-snug">{isAr ? 'مجاناً' : 'Free'}</span>
          </div>
        </PreviewCard>
      </div>
    </div>
  );
};

function PreviewCard({
  active,
  title,
  desc,
  icon,
  from,
  pay,
  badge,
  isAr,
  quantity,
  onSelect,
  children,
}: {
  active: boolean;
  title: string;
  desc: string;
  icon: React.ReactNode;
  from: number;
  pay: number;
  badge: string;
  isAr: boolean;
  quantity?: boolean;
  onSelect: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect();
        }
      }}
      className={`u-pe-discount-card text-start rounded-2xl border p-3 sm:p-3.5 flex flex-col sm:flex-row gap-3 cursor-pointer min-w-0 ${
        active ? 'u-pe-discount-card-active' : ''
      }`}
    >
      <div className="u-pe-discount-badge rounded-xl px-3 py-2 flex flex-col items-center justify-center gap-1 shrink-0">
        {quantity ? (
          <div className="rounded-xl bg-rose-600 text-white px-3 py-2 text-center">
            <Gift className="w-4 h-4 mx-auto mb-1" />
            <div className="text-[11px] font-black leading-tight">{badge}</div>
          </div>
        ) : (
          <>
            <div className="text-[11px] text-slate-400 line-through inline-flex items-center gap-1">
              <MoneyPrefix isAr={isAr} />
              {from || 0}
            </div>
            <div className="rounded-md bg-rose-600 text-white text-sm font-black px-2 py-0.5 inline-flex items-center gap-1">
              <MoneyPrefix isAr={isAr} />
              {pay || 0}
            </div>
            <div className="text-[10px] font-bold text-rose-600 bg-rose-50 rounded-full px-2 py-0.5">{badge}</div>
          </>
        )}
      </div>
      <div className="min-w-0 flex-1" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-sm font-black leading-snug" style={{ color: 'var(--text)' }}>{title}</div>
            <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">{desc}</p>
          </div>
          <span className="shrink-0 mt-0.5">{icon}</span>
        </div>
        <div className="mt-2">{children}</div>
      </div>
    </div>
  );
}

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
  const type = isProductDiscountType(product.discountType) ? product.discountType : '';
  const from = discountFromPrice(base, sale);
  const inferredPct = discountRatePercent(from, pay);
  const storedPct = Number(product.discountPercent ?? 0) || 0;
  const useInferredPct =
    pay > 0 &&
    inferredPct > 0 &&
    (storedPct <= 0 || Math.abs(roundMoney(storedPct) - roundMoney(inferredPct)) < 0.001);
  return {
    taxRate: product.taxRate ?? 15,
    costPrice: Number(product.costPrice ?? 0) || 0,
    basePrice: base,
    salePrice: sale,
    discountedPrice: pay,
    discountType: type || (pay > 0 && pay < base ? 'percentage' : ''),
    discountPercent: useInferredPct ? inferredPct : storedPct || inferredPct,
    discountAmount: Number(product.discountAmount ?? (pay > 0 ? roundMoney(Math.max(0, from - pay)) : 0)) || 0,
    fixedPrice: Number(product.discountFixedPrice ?? (pay || 0)) || 0,
    buyQty: Number(product.discountBuyQty ?? 2) || 2,
    getQty: Number(product.discountGetQty ?? 1) || 1,
    discountStartAt: product.discountStartAt ? String(product.discountStartAt).slice(0, 10) : '',
    discountEndAt: product.discountEndAt ? String(product.discountEndAt).slice(0, 10) : '',
  };
}
