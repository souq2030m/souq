/**
 * Per-merchant payment page privacy serial (store_id isolated).
 * Soft shoulder-surf lock — Settings sets serial; Payments page unlocks once per session.
 * Local cache is source of truth for unlock UX; API is best-effort sync.
 */
import { fetchStoreSettingsApi, updateStoreSettingsApi } from '../../../api/tenantApi';

export const PAYMENT_VIEW_SERIAL_KEY = 'payment_view_serial';
export const PAYMENT_SERIAL_UPDATED_EVENT = 'unityteck-payment-serial-updated';
/** Fired when session unlock/lock changes — Payments + Estimated Profit listen. */
export const PAYMENT_UNLOCK_CHANGED_EVENT = 'unityteck-payment-unlock-changed';

function unlockSessionKey(storeId: string): string {
  return `unityteck_pay_view_unlock:${storeId}`;
}

function emitUnlockChanged(storeId?: string): void {
  try {
    window.dispatchEvent(
      new CustomEvent(PAYMENT_UNLOCK_CHANGED_EVENT, {
        detail: { storeId: storeId || '' },
      }),
    );
  } catch {
    /* ignore */
  }
}

function localSerialCacheKey(storeId: string): string {
  return `unityteck_pay_view_serial:${storeId}`;
}

export function readCachedPaymentViewSerial(storeId: string): string {
  if (!storeId) return '';
  try {
    return String(localStorage.getItem(localSerialCacheKey(storeId)) || '').trim();
  } catch {
    return '';
  }
}

export function cachePaymentViewSerial(storeId: string, serial: string): void {
  if (!storeId) return;
  try {
    const v = String(serial || '').trim();
    if (!v) localStorage.removeItem(localSerialCacheKey(storeId));
    else localStorage.setItem(localSerialCacheKey(storeId), v);
  } catch {
    /* ignore */
  }
}

function emitSerialUpdated(storeId: string, serial: string): void {
  try {
    window.dispatchEvent(
      new CustomEvent(PAYMENT_SERIAL_UPDATED_EVENT, {
        detail: { storeId, serial: String(serial || '').trim() },
      }),
    );
  } catch {
    /* ignore */
  }
}

export async function loadPaymentViewSerial(storeId: string): Promise<string> {
  if (!storeId) return '';
  const cached = readCachedPaymentViewSerial(storeId);
  try {
    const data = await fetchStoreSettingsApi(storeId);
    const remote = String(data?.[PAYMENT_VIEW_SERIAL_KEY] || '').trim();
    if (remote) {
      cachePaymentViewSerial(storeId, remote);
      return remote;
    }
  } catch {
    /* keep cache */
  }
  return cached;
}

/**
 * Persist serial for this store. Writes localStorage first so Payments unlock
 * works even when Hostinger store-settings round-trip is slow/unavailable.
 */
export async function savePaymentViewSerial(storeId: string, serial: string): Promise<string> {
  if (!storeId) throw new Error('store_id required');
  const next = String(serial || '').trim();
  if (next.length < 4) {
    throw new Error('serial_too_short');
  }
  if (next.length > 64) {
    throw new Error('serial_too_long');
  }

  // Local first — unlock UI must work immediately after Save
  cachePaymentViewSerial(storeId, next);
  lockPaymentViewSession(storeId);
  emitSerialUpdated(storeId, next);

  try {
    await updateStoreSettingsApi(storeId, { [PAYMENT_VIEW_SERIAL_KEY]: next });
  } catch {
    // Soft lock still works from local cache; API sync can retry next save
  }
  return next;
}

export function isPaymentViewUnlocked(storeId: string): boolean {
  if (!storeId) return false;
  try {
    return sessionStorage.getItem(unlockSessionKey(storeId)) === '1';
  } catch {
    return false;
  }
}

export function unlockPaymentViewSession(storeId: string): void {
  if (!storeId) return;
  try {
    sessionStorage.setItem(unlockSessionKey(storeId), '1');
  } catch {
    /* ignore */
  }
  emitUnlockChanged(storeId);
}

export function lockPaymentViewSession(storeId: string): void {
  if (!storeId) return;
  try {
    sessionStorage.removeItem(unlockSessionKey(storeId));
  } catch {
    /* ignore */
  }
  emitUnlockChanged(storeId);
}

/** Call on merchant Sign out — payments / profit must show locked look after re-login. */
export function clearAllPaymentViewUnlocks(): void {
  try {
    const keys: string[] = [];
    for (let i = 0; i < sessionStorage.length; i += 1) {
      const k = sessionStorage.key(i);
      if (k && k.startsWith('unityteck_pay_view_unlock:')) keys.push(k);
    }
    keys.forEach((k) => sessionStorage.removeItem(k));
  } catch {
    /* ignore */
  }
  emitUnlockChanged('');
}

export function verifyPaymentViewSerial(stored: string, attempt: string): boolean {
  const a = String(stored || '').trim();
  const b = String(attempt || '').trim();
  return a.length > 0 && a === b;
}

/** Resolve serial for unlock — cache first, then API. */
export async function resolvePaymentViewSerial(storeId: string): Promise<string> {
  const cached = readCachedPaymentViewSerial(storeId);
  if (cached) return cached;
  return loadPaymentViewSerial(storeId);
}
