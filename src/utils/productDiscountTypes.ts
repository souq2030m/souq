/**
 * Product discount types for the Edit Product pricing card.
 * Price types apply against Sale Price (fallback Base Price).
 */

export type ProductDiscountType =
  | 'percentage'
  | 'fixed_amount'
  | 'fixed_price'
  | 'quantity_offer';

export type ProductQuantityReward = 'free' | 'amount' | 'percent';

export const PRODUCT_DISCOUNT_TYPES: ProductDiscountType[] = [
  'percentage',
  'fixed_amount',
  'fixed_price',
  'quantity_offer',
];

export function isProductQuantityReward(v: unknown): v is ProductQuantityReward {
  return v === 'free' || v === 'amount' || v === 'percent';
}

export function isProductDiscountType(v: unknown): v is ProductDiscountType {
  return (
    v === 'percentage' ||
    v === 'fixed_amount' ||
    v === 'fixed_price' ||
    v === 'quantity_offer'
  );
}

export function roundMoney(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100) / 100;
}

/** Price the discount is taken from: sale if set, otherwise base. */
export function discountFromPrice(basePrice: number, salePrice: number): number {
  const sale = Math.max(0, Number(salePrice) || 0);
  const base = Math.max(0, Number(basePrice) || 0);
  return sale > 0 ? sale : base;
}

export function computeDiscountedPrice(opts: {
  type: ProductDiscountType | '';
  basePrice: number;
  salePrice: number;
  percent: number;
  amount: number;
  fixedPrice: number;
}): number {
  const from = discountFromPrice(opts.basePrice, opts.salePrice);
  if (from <= 0) return 0;

  if (opts.type === 'percentage') {
    const pct = Math.min(100, Math.max(0, Number(opts.percent) || 0));
    return roundMoney(from * (1 - pct / 100));
  }
  if (opts.type === 'fixed_amount') {
    const amt = Math.max(0, Number(opts.amount) || 0);
    return roundMoney(Math.max(0, from - amt));
  }
  if (opts.type === 'fixed_price') {
    const next = Math.max(0, Number(opts.fixedPrice) || 0);
    return roundMoney(next);
  }
  if (opts.type === 'quantity_offer') {
    return roundMoney(from);
  }

  const sale = Math.max(0, Number(opts.salePrice) || 0);
  const base = Math.max(0, Number(opts.basePrice) || 0);
  if (sale > 0 && sale < base) return roundMoney(sale);
  return 0;
}

export function discountRatePercent(fromPrice: number, discounted: number): number {
  const from = Math.max(0, Number(fromPrice) || 0);
  const pay = Math.max(0, Number(discounted) || 0);
  if (from <= 0 || pay <= 0 || pay >= from) return 0;
  // 4 decimals so reverse % math lands on the same halala as the typed pay price.
  return Math.round((((from - pay) / from) * 100) * 10000) / 10000;
}

export function displayDiscountPercent(percent: number): string {
  const n = Number(percent) || 0;
  if (!Number.isFinite(n) || n <= 0) return '';
  return String(roundMoney(n));
}

export function amountFromPercent(fromPrice: number, percent: number): number {
  const from = Math.max(0, Number(fromPrice) || 0);
  const pct = Math.min(100, Math.max(0, Number(percent) || 0));
  return roundMoney(from * (pct / 100));
}

export function percentFromAmount(fromPrice: number, amount: number): number {
  return discountRatePercent(fromPrice, Math.max(0, fromPrice - Math.max(0, amount)));
}

/** Paid units in a Buy X Get Y Free cycle. */
export function quantityOfferPaidUnits(qty: number, buy: number, getFree: number): number {
  const q = Math.max(0, Math.floor(Number(qty) || 0));
  const b = Math.max(1, Math.floor(Number(buy) || 1));
  const g = Math.max(0, Math.floor(Number(getFree) || 0));
  if (q <= 0 || g <= 0) return q;
  const cycle = b + g;
  const full = Math.floor(q / cycle);
  const rem = q % cycle;
  return full * b + Math.min(rem, b);
}
