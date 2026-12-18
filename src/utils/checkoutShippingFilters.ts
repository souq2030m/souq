import type { CheckoutShippingMethodOption } from '../components/storefront/checkout/CheckoutShippingMethods';
import type { CartFulfillmentChoice } from './cartFulfillment';

export function normalizeCheckoutCityKey(city: string): string {
  const v = city.trim().toLowerCase();
  const map: Record<string, string> = {
    الرياض: 'riyadh',
    riyadh: 'riyadh',
    جدة: 'jeddah',
    jeddah: 'jeddah',
    مكة: 'makkah',
    'مكة المكرمة': 'makkah',
    makkah: 'makkah',
    mecca: 'makkah',
    الدمام: 'dammam',
    dammam: 'dammam',
  };
  return map[v] ?? v;
}

export function checkoutCityIsMakkah(city: string): boolean {
  return normalizeCheckoutCityKey(city) === 'makkah';
}

function isPickupMethod(m: CheckoutShippingMethodOption): boolean {
  const type = String(m.type || '');
  const mode = String(m.fulfillment_mode || '');
  const name = `${m.name || ''} ${m.name_ar || ''}`;
  return type === 'local_pickup' || mode === 'local_pickup' || /pickup|استلام/i.test(name);
}

function isOwnDeliveryMethod(m: CheckoutShippingMethodOption): boolean {
  if (isPickupMethod(m)) return false;
  const mode = String(m.fulfillment_mode || '').toLowerCase();
  if (mode === 'own_delivery') return true;
  const name = `${m.name || ''} ${m.name_ar || ''}`;
  return /local\s*delivery|توصيل\s*محلي|own\s*delivery/i.test(name);
}

function isCourierMethod(m: CheckoutShippingMethodOption): boolean {
  if (isPickupMethod(m) || isOwnDeliveryMethod(m)) return false;
  return true;
}

function isMakkahOnlyDelivery(m: CheckoutShippingMethodOption): boolean {
  const name = `${m.name || ''} ${m.name_ar || ''}`;
  if (/makkah|mecca|مكة/i.test(name)) return true;
  const type = String(m.type || '');
  return type === 'same_day' && /makkah|مكة/i.test(name);
}

/**
 * Storefront checkout: Shipping → courier methods only; Local → own_delivery only.
 */
export function filterCheckoutShippingMethods(
  methods: CheckoutShippingMethodOption[],
  city: string,
  fulfillmentChoice: CartFulfillmentChoice | null,
): CheckoutShippingMethodOption[] {
  const makkah = checkoutCityIsMakkah(city);
  return methods.filter((m) => {
    if (isPickupMethod(m)) return false;
    if (!makkah && isMakkahOnlyDelivery(m)) return false;

    if (fulfillmentChoice === 'local_delivery') {
      return isOwnDeliveryMethod(m);
    }
    if (fulfillmentChoice === 'shipping') {
      return isCourierMethod(m);
    }
    if (fulfillmentChoice === 'cod') {
      const codOk = (m as { is_cod_allowed?: boolean }).is_cod_allowed;
      if (codOk === false) return false;
      return isCourierMethod(m) || isOwnDeliveryMethod(m);
    }
    return false;
  });
}
