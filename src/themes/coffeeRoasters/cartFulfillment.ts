/** Re-export shared fulfillment helpers (coffee look unchanged). */
export {
  type CartFulfillmentChoice,
  type CartFulfillmentAvailability,
  type FulfillmentCartLine,
  cartFulfillmentAvailability,
  fulfillmentLabel,
} from '../../utils/cartFulfillment';

export function moneySar(n: number, isAr: boolean): string {
  const v = Number.isFinite(n) ? n : 0;
  const formatted = v.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return isAr ? `${formatted} ⃁` : `⃁ ${formatted}`;
}
