import React, { useState } from 'react';
import { useCart } from '../context/CartContext';
import { CartChoiceList } from './CartChoiceList';
import { cartProductTitle } from '../cartLine';
import { useTenant } from '../../../context/TenantContext';
import { resolveCoffeeThemeSettings } from '../../settings/coffeeThemeDefaults';
import { moneySar } from '../cartFulfillment';
import { X, Trash2, ShoppingBag, ArrowRight, Coffee, Tag } from 'lucide-react';

/**
 * Mini-cart slide: items + totals only.
 * Shipping / Pickup / COD live on Checkout only (never RedBox auto-fee here).
 */
export const MiniCartDrawer: React.FC = () => {
  const {
    cart,
    isMiniCartOpen,
    setIsMiniCartOpen,
    removeFromCart,
    updateQuantity,
    cartTotal,
    cartCount,
    navigateTo,
    language,
    showToast,
    applyCoupon,
    removeCoupon,
    appliedCoupon,
    couponDiscount,
    products,
  } = useCart();
  const { activeStore } = useTenant();
  const isAr = language === 'AR';
  const showCoupon = activeStore?.id
    ? resolveCoffeeThemeSettings(activeStore.id, activeStore).checkoutFields?.showCoupon !== false
    : true;
  const [couponCode, setCouponCode] = useState('');
  const payable = Math.max(0, cartTotal - couponDiscount);

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await applyCoupon(couponCode);
    showToast(res.message);
    if (res.success) setCouponCode('');
  };

  const goCart = () => {
    setIsMiniCartOpen(false);
    navigateTo('cart');
  };

  const goCheckout = () => {
    setIsMiniCartOpen(false);
    navigateTo('checkout');
  };

  if (!isMiniCartOpen) return null;

  return (
    <div data-theme-modal="cart" className="fixed inset-0 z-[80] overflow-hidden selection:bg-neutral-900 selection:text-white">
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-xs transition-opacity"
        onClick={() => setIsMiniCartOpen(false)}
      />

      <div className={`fixed inset-y-0 ${isAr ? 'left-0 sm:pr-10' : 'right-0 sm:pl-10'} max-w-full flex w-full sm:w-auto`}>
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          className="w-full sm:w-[420px] max-w-full bg-white flex flex-col text-start text-neutral-900 shadow-2xl h-full overflow-hidden"
        >
          <div className="p-4 sm:p-5 flex items-center justify-between bg-neutral-50/80 border-b border-neutral-100">
            <div className="flex items-center gap-2 min-w-0">
              <ShoppingBag className="w-5 h-5 text-neutral-900 shrink-0" />
              <h2 className="text-base font-bold text-neutral-900 truncate">
                {isAr ? `سلة التسوق (${cartCount})` : `Shopping Bag (${cartCount})`}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setIsMiniCartOpen(false)}
              className="p-1.5 hover:bg-neutral-200 rounded-full text-neutral-500 hover:text-neutral-900 transition-colors cursor-pointer shrink-0"
              aria-label={isAr ? 'إغلاق السلة' : 'Close cart'}
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {cart.length > 0 ? (
            <div className="bg-neutral-100 px-5 py-2.5 text-xs text-neutral-700 font-medium">
              {isAr
                ? 'الشحن والاستلام والدفع عند الاستلام تُختار في صفحة إتمام الشراء.'
                : 'Shipping, Pickup & COD are chosen at checkout.'}
            </div>
          ) : null}

          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5">
            {cart.length === 0 ? (
              <div className="text-center py-16 space-y-4">
                <Coffee className="w-12 h-12 text-neutral-300 mx-auto" />
                <h3 className="font-bold text-neutral-800 text-sm">
                  {isAr ? 'سلة المشتريات فارغة' : 'Your shopping bag is empty'}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setIsMiniCartOpen(false);
                    navigateTo('products');
                  }}
                  className="px-6 py-2.5 bg-black hover:bg-neutral-800 text-white font-bold text-xs rounded-full cursor-pointer"
                >
                  {isAr ? 'تصفح دواليب القهوة' : 'Explore Cabinets'}
                </button>
              </div>
            ) : (
              cart.map((item) => {
                const title = cartProductTitle(
                  item,
                  isAr,
                  products.find((p) => String(p.id) === String(item.productId)),
                );
                return (
                <div
                  key={item.id}
                  className="p-3.5 sm:p-4 rounded-2xl bg-neutral-100/70 flex gap-3 sm:gap-4 items-start"
                >
                  <img
                    src={item.image}
                    alt={title}
                    className="w-14 h-14 sm:w-16 sm:h-16 object-contain rounded-xl bg-white p-1 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-1.5">
                      <h4 className="font-bold text-xs sm:text-sm text-neutral-900 break-words">
                        {title}
                      </h4>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.id)}
                        className="text-neutral-400 hover:text-red-500 transition-colors p-1 shrink-0"
                        aria-label={isAr ? 'حذف المنتج' : 'Remove item'}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <CartChoiceList item={item} isAr={isAr} />

                    {item.customCornerSpecs ? (
                      <div className="mt-1 text-[10px] text-amber-800 bg-amber-50 px-2 py-0.5 rounded font-mono font-semibold break-words">
                        ✦ {item.customCornerSpecs.dimensions.width}×{item.customCornerSpecs.dimensions.depth}×
                        {item.customCornerSpecs.dimensions.height} cm ·{' '}
                        {isAr
                          ? item.customCornerSpecs.woodTypeNameAr
                          : item.customCornerSpecs.woodTypeName}
                      </div>
                    ) : null}

                    <div className="flex items-center justify-between mt-2.5 pt-2 border-t border-neutral-200/50 gap-2">
                      <div className="flex items-center rounded-lg bg-neutral-200/80">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, item.quantity - 1)}
                          className="px-2.5 py-1 text-xs text-neutral-700 hover:bg-neutral-300 rounded-l-lg cursor-pointer"
                          aria-label={isAr ? 'تقليل الكمية' : 'Decrease quantity'}
                        >
                          -
                        </button>
                        <span className="px-2 text-xs font-semibold text-neutral-900 font-mono">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, item.quantity + 1)}
                          className="px-2.5 py-1 text-xs text-neutral-700 hover:bg-neutral-300 rounded-r-lg cursor-pointer"
                          aria-label={isAr ? 'زيادة الكمية' : 'Increase quantity'}
                        >
                          +
                        </button>
                      </div>
                      <div className="font-bold text-xs sm:text-sm text-neutral-900 font-mono text-end shrink-0">
                        {moneySar(item.unitPrice * item.quantity, isAr)}
                      </div>
                    </div>
                  </div>
                </div>
                );
              })
            )}
          </div>

          {cart.length > 0 ? (
            <div className="p-4 sm:p-5 bg-neutral-100/90 border-t border-neutral-200/60 space-y-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <div className="space-y-1.5 text-xs text-neutral-600">
                <div className="flex justify-between items-center gap-2">
                  <span>{isAr ? 'المجموع (شامل 15% ضريبة)' : 'Subtotal (Incl. 15% VAT)'}</span>
                  <span className="font-semibold text-neutral-900 font-mono">{moneySar(cartTotal, isAr)}</span>
                </div>
                <div className="flex justify-between items-center gap-2 font-medium text-neutral-700">
                  <span>{isAr ? 'الشحن / الاستلام' : 'Shipping / Pickup'}</span>
                  <span className="font-mono shrink-0">
                    {isAr ? 'عند إتمام الشراء' : 'At checkout'}
                  </span>
                </div>
                {couponDiscount > 0 && appliedCoupon?.code ? (
                  <div className="flex justify-between items-center text-emerald-700 font-medium">
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="truncate">
                        {isAr ? `خصم (${appliedCoupon.code})` : `Discount (${appliedCoupon.code})`}
                      </span>
                      <button type="button" onClick={removeCoupon} className="text-[10px] underline text-neutral-500 shrink-0">
                        {isAr ? 'إزالة' : 'Remove'}
                      </button>
                    </span>
                    <span className="font-sans shrink-0">-{moneySar(couponDiscount, isAr)}</span>
                  </div>
                ) : null}
                <div className="flex justify-between items-center text-sm font-bold text-neutral-900 pt-2 border-t border-neutral-200/60">
                  <span>{isAr ? 'المبلغ الإجمالي' : 'Total Amount'}</span>
                  <span className="font-mono text-base text-neutral-900">
                    {moneySar(payable, isAr)}+
                  </span>
                </div>
              </div>

              {showCoupon ? (
                <form onSubmit={handleApplyCoupon} data-checkout-coupon="on">
                  <div className="flex gap-2">
                    <div className="relative flex-1 min-w-0">
                      <Tag className={`w-4 h-4 text-neutral-400 absolute ${isAr ? 'right-3' : 'left-3'} top-2.5`} />
                      <input
                        type="text"
                        value={couponCode}
                        onChange={(e) => setCouponCode(e.target.value)}
                        placeholder={isAr ? 'كود الخصم' : 'Promo Code'}
                        className={`w-full ${isAr ? 'pr-9 pl-3 text-right' : 'pl-9 pr-3 text-left'} py-2 rounded-xl bg-white border border-neutral-200 text-xs uppercase font-mono`}
                      />
                    </div>
                    <button type="submit" className="px-3 py-2 rounded-xl bg-neutral-900 text-white text-xs font-bold shrink-0">
                      {isAr ? 'تطبيق' : 'Apply'}
                    </button>
                  </div>
                </form>
              ) : null}

              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={goCart}
                  className="w-full py-3 px-3 bg-neutral-200 text-neutral-800 hover:bg-neutral-300 font-semibold text-xs rounded-full text-center cursor-pointer"
                >
                  {isAr ? 'عرض السلة' : 'View Cart'}
                </button>
                <button
                  type="button"
                  onClick={goCheckout}
                  className="w-full py-3 px-3 bg-black hover:bg-neutral-800 text-white font-bold text-xs rounded-full text-center flex items-center justify-center gap-1.5 cursor-pointer shadow-md"
                >
                  <span>{isAr ? 'إتمام الشراء' : 'Check Out'}</span>
                  <ArrowRight className={`w-3.5 h-3.5 shrink-0 ${isAr ? 'rotate-180' : ''}`} />
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
