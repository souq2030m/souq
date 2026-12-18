import { useEffect, useState } from 'react';
import {
  isPaymentViewUnlocked,
  PAYMENT_UNLOCK_CHANGED_EVENT,
} from '../components/store/payments/paymentViewSerial';

/** True only after Payments serial unlock for this store session. Cleared on Sign out. */
export function usePaymentPrivacyVisible(storeId: string | undefined | null): boolean {
  const id = String(storeId || '').trim();
  const [visible, setVisible] = useState(() => isPaymentViewUnlocked(id));

  useEffect(() => {
    setVisible(isPaymentViewUnlocked(id));
    const sync = (e?: Event) => {
      const detailStore = (e as CustomEvent<{ storeId?: string }> | undefined)?.detail?.storeId;
      if (detailStore && id && detailStore !== id) return;
      setVisible(isPaymentViewUnlocked(id));
    };
    window.addEventListener(PAYMENT_UNLOCK_CHANGED_EVENT, sync);
    return () => window.removeEventListener(PAYMENT_UNLOCK_CHANGED_EVENT, sync);
  }, [id]);

  return visible;
}
