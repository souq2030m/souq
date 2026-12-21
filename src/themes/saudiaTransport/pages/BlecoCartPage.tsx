import React from 'react';
import { Minus, Plus, ShoppingBag, ArrowRight, ArrowLeft, Trash2, ShieldCheck } from 'lucide-react';
import type { BlecoCartItem } from './types';
import { blecoProductImageSrc, onBlecoProductImageError } from '../blecoProductImage';

type Props = {
  isAr: boolean;
  cart: BlecoCartItem[];
  cartTotal: number;
  onUpdateQuantity: (idx: number, qty: number) => void;
  onCheckout: () => void;
  onContinueShopping: () => void;
};

export const BlecoCartPage: React.FC<Props> = ({
  isAr,
  cart,
  cartTotal,
  onUpdateQuantity,
  onCheckout,
  onContinueShopping,
}) => {
  if (cart.length === 0) {
    return (
      <section className="alsaeedi-page-shell py-16 text-center" dir={isAr ? 'rtl' : 'ltr'}>
        <div className="mx-auto max-w-md rounded-3xl border border-[var(--alsaeedi-border)] bg-white p-8 space-y-4">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--alsaeedi-accent-soft)] text-[var(--alsaeedi-accent)]">
            <ShoppingBag className="h-8 w-8" />
          </div>
          <h1 className="text-2xl font-black text-[var(--alsaeedi-text)]">
            {isAr ? 'سلة التسوق فارغة' : 'Your cart is empty'}
          </h1>
          <p className="text-xs sm:text-sm text-[var(--alsaeedi-muted)]">
            {isAr
              ? 'أضف تلابيس مقاعد أو أرضيات ليزر ثم عد لإتمام الشراء.'
              : 'Add custom seat covers or floor mats, then return to checkout.'}
          </p>
          <button
            type="button"
            onClick={onContinueShopping}
            className="alsaeedi-btn-primary inline-flex cursor-pointer items-center gap-2 px-6 py-3 text-xs font-black"
          >
            <span>{isAr ? 'تصفح المنتجات' : 'Browse Products'}</span>
            {isAr ? <ArrowLeft className="h-4 w-4" /> : <ArrowRight className="h-4 w-4" />}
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
      <div className="alsaeedi-page-shell">
        <div className="mb-6 pb-4 border-b border-[var(--alsaeedi-border)]">
          <h1 className="text-2xl font-black text-[var(--alsaeedi-text)] sm:text-3xl">
            {isAr ? 'سلة التسوق' : 'Shopping Cart'}
          </h1>
          <p className="mt-1 text-xs text-[var(--alsaeedi-muted)]">
            {isAr ? 'راجع المنتجات والمواصفات قبل إتمام الشراء' : 'Review your tailored items before checkout'}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          <div className="space-y-3 lg:col-span-8">
            {cart.map((item, idx) => (
              <div
                key={`${item.product.id}-${idx}`}
                className="flex items-center gap-3.5 rounded-2xl border border-[var(--alsaeedi-border)] bg-white p-3.5 sm:p-4"
              >
                <img
                  src={blecoProductImageSrc(item.selectedColor?.image || item.product.image)}
                  alt=""
                  onError={onBlecoProductImageError}
                  className="h-16 w-16 shrink-0 rounded-xl border border-[var(--alsaeedi-border)] object-contain bg-[var(--alsaeedi-surface)] p-1 sm:h-20 sm:w-20"
                />
                <div className="min-w-0 flex-1">
                  <h2 className="line-clamp-1 text-sm font-black text-[var(--alsaeedi-text)]">
                    {isAr ? item.product.nameAr || item.product.name : item.product.nameEn || item.product.name}
                  </h2>
                  <p className="mt-0.5 text-xs font-bold text-[var(--alsaeedi-accent)]">
                    {(isAr ? item.selectedColor?.nameAr : item.selectedColor?.nameEn) ||
                      (isAr ? 'مواصفات الوكالة' : 'OEM Spec')}
                    {' · '}
                    {item.unitPrice * item.quantity} ⃁
                  </p>
                  {item.specs ? (
                    <p className="mt-0.5 truncate text-[11px] text-[var(--alsaeedi-muted)]">
                      {item.specs.brandNameAr || item.specs.brand} {item.specs.model} ({item.specs.year})
                    </p>
                  ) : null}
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onUpdateQuantity(idx, item.quantity - 1)}
                    className="cursor-pointer rounded-lg border border-[var(--alsaeedi-border)] bg-[var(--alsaeedi-surface)] p-2 text-slate-700 hover:border-[var(--alsaeedi-accent-border)]"
                    aria-label={isAr ? 'إنقاص الكمية' : 'Decrease quantity'}
                  >
                    {item.quantity <= 1 ? (
                      <Trash2 className="h-3.5 w-3.5 text-red-600" />
                    ) : (
                      <Minus className="h-3.5 w-3.5" />
                    )}
                  </button>
                  <span className="min-w-7 text-center text-sm font-black text-[var(--alsaeedi-text)]">
                    {item.quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => onUpdateQuantity(idx, item.quantity + 1)}
                    className="cursor-pointer rounded-lg border border-[var(--alsaeedi-border)] bg-[var(--alsaeedi-surface)] p-2 text-slate-700 hover:border-[var(--alsaeedi-accent-border)]"
                    aria-label={isAr ? 'زيادة الكمية' : 'Increase quantity'}
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <aside className="rounded-2xl sm:rounded-3xl border border-[var(--alsaeedi-border)] bg-white p-5 sm:p-6 lg:col-span-4 space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--alsaeedi-border)] pb-3.5 text-sm font-black text-[var(--alsaeedi-text)]">
              <span>{isAr ? 'الإجمالي الفرعي' : 'Subtotal'}</span>
              <span className="text-lg text-[var(--alsaeedi-accent)]">{cartTotal} ⃁</span>
            </div>
            <button
              type="button"
              onClick={onCheckout}
              className="alsaeedi-btn-primary w-full cursor-pointer py-3.5 text-xs sm:text-sm font-black"
            >
              {isAr ? 'المتابعة لإتمام الشراء' : 'Proceed to Checkout'}
            </button>
            <button
              type="button"
              onClick={onContinueShopping}
              className="alsaeedi-btn-secondary w-full cursor-pointer py-2.5 text-xs font-bold"
            >
              {isAr ? 'متابعة التسوق' : 'Continue Shopping'}
            </button>
            <div className="flex items-center justify-center gap-1.5 pt-1 text-[11px] font-semibold text-[var(--alsaeedi-muted)]">
              <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
              <span>{isAr ? 'ضمان ذهبي سنتين على جميع المنتجات' : '2-Year Golden Warranty Included'}</span>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
};
