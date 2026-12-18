/** High-level cart choice — shipping ≠ local delivery. Theme-agnostic. */

export type CartFulfillmentChoice = 'pickup' | 'shipping' | 'local_delivery' | 'cod';

export type FulfillmentCartLine = {
  productId?: string;
  productName?: string;
  name?: string;
  allowPickup?: boolean;
  allowShippingCompany?: boolean;
  allowOwnDelivery?: boolean;
  shippingMode?: string | null;
  shippingPaymentOptions?: string[] | null;
};

export type CartFulfillmentAvailability = {
  pickup: boolean;
  shipping: boolean;
  local_delivery: boolean;
  cod: boolean;
  blockedBy: {
    pickup: string[];
    shipping: string[];
    local_delivery: string[];
    cod: string[];
  };
};

function lineName(item: FulfillmentCartLine): string {
  return String(item.productName || item.name || '').trim() || String(item.productId || 'item');
}

function productAllowsPickup(item: FulfillmentCartLine): boolean {
  if (item.allowPickup === false) return false;
  const mode = String(item.shippingMode || '').toLowerCase();
  if (mode === 'shipping_company') return false;
  return true;
}

function productAllowsShipping(item: FulfillmentCartLine): boolean {
  if (item.allowShippingCompany === false) return false;
  const mode = String(item.shippingMode || '').toLowerCase();
  if (mode === 'own_delivery') return false;
  return true;
}

function productAllowsLocalDelivery(item: FulfillmentCartLine): boolean {
  if (item.allowOwnDelivery === false) return false;
  const mode = String(item.shippingMode || '').toLowerCase();
  if (mode === 'shipping_company') return false;
  return true;
}

function productAllowsCod(item: FulfillmentCartLine): boolean {
  const opts = item.shippingPaymentOptions;
  if (opts == null) return true;
  if (!Array.isArray(opts) || opts.length === 0) return true;
  return opts.map((o) => String(o).toLowerCase()).includes('cod');
}

/** Cart-level availability from every line (dashboard product flags). */
export function cartFulfillmentAvailability(cart: FulfillmentCartLine[]): CartFulfillmentAvailability {
  const blockedBy = {
    pickup: [] as string[],
    shipping: [] as string[],
    local_delivery: [] as string[],
    cod: [] as string[],
  };
  for (const item of cart) {
    const name = lineName(item);
    if (!productAllowsPickup(item)) blockedBy.pickup.push(name);
    if (!productAllowsShipping(item)) blockedBy.shipping.push(name);
    if (!productAllowsLocalDelivery(item)) blockedBy.local_delivery.push(name);
    if (!productAllowsCod(item)) blockedBy.cod.push(name);
  }
  const shippingOk = blockedBy.shipping.length === 0;
  const localOk = blockedBy.local_delivery.length === 0;
  return {
    pickup: blockedBy.pickup.length === 0,
    shipping: shippingOk,
    local_delivery: localOk,
    cod: blockedBy.cod.length === 0 && (shippingOk || localOk),
    blockedBy,
  };
}

export function fulfillmentLabel(choice: CartFulfillmentChoice, isAr: boolean): string {
  if (choice === 'pickup') return isAr ? 'استلام من المتجر' : 'Store Pickup';
  if (choice === 'local_delivery') return isAr ? 'توصيل محلي' : 'Local Delivery';
  if (choice === 'cod') return isAr ? 'الدفع عند الاستلام' : 'Cash on Delivery';
  return isAr ? 'الشحن (شركات الشحن)' : 'Shipping (Couriers)';
}
