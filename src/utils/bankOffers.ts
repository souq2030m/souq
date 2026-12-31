/** Persistent bank / card checkout discounts (per store). */

export interface BankOfferItem {
  id: string;
  storeId: string;
  name: string;
  description: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  triggerType: 'cart_value' | 'item_count';
  triggerValue: number;
  bankName: string;
  paymentMethod: string;
  status: 'active' | 'draft' | 'expired';
  startDate: string;
  endDate: string;
}

const STORAGE_KEY = 'unityteck_bank_offers_map';

function readMap(): Record<string, BankOfferItem[]> {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeMap(map: Record<string, BankOfferItem[]>) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
    }
  } catch {
    /* ignore */
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('unityteck-bank-offers-updated', { detail: { at: Date.now() } }),
    );
  }
}

export function loadBankOffers(storeId: string): BankOfferItem[] {
  return readMap()[storeId] || [];
}

export function saveBankOffer(offer: BankOfferItem): BankOfferItem[] {
  const map = readMap();
  const list = [offer, ...(map[offer.storeId] || []).filter((o) => o.id !== offer.id)];
  map[offer.storeId] = list;
  writeMap(map);
  return list;
}

export function deleteBankOffer(storeId: string, offerId: string): BankOfferItem[] {
  const map = readMap();
  const list = (map[storeId] || []).filter((o) => o.id !== offerId);
  map[storeId] = list;
  writeMap(map);
  return list;
}

