/**
 * Persist checkout form so Google / OTP signup → profile → back keeps filled fields.
 * Scoped per store_id — never invent commerce rows. Theme-agnostic.
 */

export type StorefrontCheckoutDraft = {
  name?: string;
  guestEmail?: string;
  phone?: string;
  city?: string;
  district?: string;
  street?: string;
  address?: string;
  orderNote?: string;
  paymentMethod?: string;
  selectedMethodId?: string | null;
  fulfillmentChoice?: string | null;
  couponCode?: string;
  giftCode?: string;
  geo?: { lat: number; lng: number } | null;
  returnToCheckout?: boolean;
};

const draftKey = (storeId: string) => `unityteck_sf_checkout_draft_${storeId}`;
const returnKey = (storeId: string) => `unityteck_sf_checkout_return_${storeId}`;
/** Legacy coffee keys — still read so existing sessions restore. */
const coffeeDraftKey = (storeId: string) => `unityteck_coffee_checkout_draft_${storeId}`;
const coffeeReturnKey = (storeId: string) => `unityteck_coffee_checkout_return_${storeId}`;

export function saveStorefrontCheckoutDraft(storeId: string, draft: StorefrontCheckoutDraft): void {
  if (!storeId || typeof window === 'undefined') return;
  try {
    const payload = JSON.stringify({ ...draft, savedAt: Date.now() });
    sessionStorage.setItem(draftKey(storeId), payload);
    sessionStorage.setItem(coffeeDraftKey(storeId), payload);
  } catch {
    /* ignore quota */
  }
}

export function readStorefrontCheckoutDraft(storeId: string): StorefrontCheckoutDraft | null {
  if (!storeId || typeof window === 'undefined') return null;
  try {
    const raw =
      sessionStorage.getItem(draftKey(storeId)) || sessionStorage.getItem(coffeeDraftKey(storeId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StorefrontCheckoutDraft;
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export function clearStorefrontCheckoutDraft(storeId: string): void {
  if (!storeId || typeof window === 'undefined') return;
  try {
    sessionStorage.removeItem(draftKey(storeId));
    sessionStorage.removeItem(coffeeDraftKey(storeId));
  } catch {
    /* ignore */
  }
}

export function markStorefrontCheckoutReturn(storeId: string): void {
  if (!storeId || typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(returnKey(storeId), '1');
    sessionStorage.setItem(coffeeReturnKey(storeId), '1');
  } catch {
    /* ignore */
  }
}

export function consumeStorefrontCheckoutReturn(storeId: string): boolean {
  if (!storeId || typeof window === 'undefined') return false;
  try {
    const v =
      sessionStorage.getItem(returnKey(storeId)) || sessionStorage.getItem(coffeeReturnKey(storeId));
    sessionStorage.removeItem(returnKey(storeId));
    sessionStorage.removeItem(coffeeReturnKey(storeId));
    return v === '1';
  } catch {
    return false;
  }
}

export function peekStorefrontCheckoutReturn(storeId: string): boolean {
  if (!storeId || typeof window === 'undefined') return false;
  try {
    return (
      sessionStorage.getItem(returnKey(storeId)) === '1' ||
      sessionStorage.getItem(coffeeReturnKey(storeId)) === '1'
    );
  } catch {
    return false;
  }
}
