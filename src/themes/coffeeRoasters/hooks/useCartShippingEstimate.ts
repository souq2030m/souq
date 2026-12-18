import { useEffect, useMemo, useState } from 'react';
import { calculateShippingRates } from '../../../api/tenantApi';
import type { CartFulfillmentChoice } from '../cartFulfillment';
import { fulfillmentLabel } from '../cartFulfillment';

export type CartShippingEstimate = {
  fee: number;
  isFree: boolean;
  /** True when API failed / no store config / user has not chosen yet */
  pending: boolean;
  loading: boolean;
  freeAbove: number | null;
  remainingToFree: number | null;
  methodLabel: string | null;
};

/** Pickup is a fulfillment choice (often 0 SAR) — never treat as “unlocked free shipping”. */
function isPickupMethod(row: any): boolean {
  const type = String(row?.type || '').toLowerCase();
  const mode = String(row?.fulfillment_mode || '').toLowerCase();
  const name = `${row?.name || ''} ${row?.name_ar || ''}`;
  return (
    type === 'local_pickup' ||
    mode === 'local_pickup' ||
    /pickup|استلام/i.test(name)
  );
}

/**
 * Store-scoped shipping estimate for mini-cart / cart.
 * Never auto-labels RedBox as selected — uses cart fulfillmentChoice only.
 */
export function useCartShippingEstimate(opts: {
  storeId?: string | null;
  cartTotal: number;
  productIds: string[];
  language?: 'AR' | 'EN';
  enabled?: boolean;
  fulfillmentChoice?: CartFulfillmentChoice | null;
}): CartShippingEstimate {
  const {
    storeId,
    cartTotal,
    productIds,
    language = 'EN',
    enabled = true,
    fulfillmentChoice = null,
  } = opts;
  const [fee, setFee] = useState(0);
  const [isFree, setIsFree] = useState(false);
  const [pending, setPending] = useState(true);
  const [loading, setLoading] = useState(false);
  const [freeAbove, setFreeAbove] = useState<number | null>(null);
  const [methodLabel, setMethodLabel] = useState<string | null>(null);

  const idsKey = useMemo(
    () =>
      productIds
        .map((id) => String(id || '').trim())
        .filter(Boolean)
        .sort()
        .join(','),
    [productIds],
  );

  useEffect(() => {
    if (!enabled || !storeId || cartTotal <= 0) {
      setFee(0);
      setIsFree(false);
      setPending(true);
      setFreeAbove(null);
      setMethodLabel(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    const ids = idsKey ? idsKey.split(',').filter(Boolean) : [];

    void calculateShippingRates(storeId, {
      city: 'مكة',
      order_total: cartTotal,
      product_ids: ids.length ? ids : undefined,
      distance_km: 0,
    })
      .then((res) => {
        if (cancelled) return;
        const methods = Array.isArray(res?.available_methods) ? res.available_methods : [];
        const zoneFee = Number(res?.calculated_shipping_fee);
        const zoneThresholdRaw =
          res?.matched_zone?.free_above ?? res?.matched_zone?.freeAbove ?? null;
        const zoneThreshold =
          zoneThresholdRaw != null && Number.isFinite(Number(zoneThresholdRaw))
            ? Number(zoneThresholdRaw)
            : null;

        const deliveryMethods = methods.filter((m) => !isPickupMethod(m));
        let cheapestDelivery = Number.isFinite(zoneFee) ? zoneFee : 0;
        if (deliveryMethods.length > 0) {
          const ranked = [...deliveryMethods].sort(
            (a, b) => (Number(a?.fee) || 0) - (Number(b?.fee) || 0),
          );
          const methodFee = Number(ranked[0]?.fee);
          if (Number.isFinite(methodFee)) cheapestDelivery = methodFee;
        }

        const unlockedFree = Boolean(res?.is_free_shipping) === true;
        const hasZone = Boolean(res?.matched_zone) || methods.length > 0;
        setFreeAbove(zoneThreshold != null && zoneThreshold > 0 ? zoneThreshold : null);
        setIsFree(unlockedFree);
        setPending((!hasZone && !Number.isFinite(zoneFee)) || !fulfillmentChoice);

        // Only apply fee/label after customer choice — never auto “Shipping · RedBox”.
        if (!fulfillmentChoice) {
          setFee(0);
          setMethodLabel(null);
        } else if (fulfillmentChoice === 'pickup') {
          setFee(0);
          setMethodLabel(fulfillmentLabel('pickup', language === 'AR'));
          setPending(false);
        } else if (
          fulfillmentChoice === 'shipping' ||
          fulfillmentChoice === 'local_delivery' ||
          fulfillmentChoice === 'cod'
        ) {
          setFee(unlockedFree ? 0 : Math.max(0, Math.round(cheapestDelivery * 100) / 100));
          setMethodLabel(fulfillmentLabel(fulfillmentChoice, language === 'AR'));
          setPending(false);
        } else {
          setFee(0);
          setMethodLabel(null);
        }
      })
      .catch(() => {
        if (cancelled) return;
        setFee(0);
        setIsFree(false);
        setPending(true);
        setFreeAbove(null);
        setMethodLabel(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [storeId, cartTotal, idsKey, language, enabled, fulfillmentChoice]);

  const remainingToFree =
    !isFree && freeAbove != null && freeAbove > 0 && cartTotal < freeAbove
      ? Math.max(0, Math.round((freeAbove - cartTotal) * 100) / 100)
      : null;

  return {
    fee: fulfillmentChoice && !isFree ? fee : 0,
    isFree: Boolean(fulfillmentChoice) && !pending && isFree,
    pending: pending || !fulfillmentChoice,
    loading,
    freeAbove,
    remainingToFree,
    methodLabel: fulfillmentChoice ? methodLabel : null,
  };
}

/** Hint banner: delivery-from price before customer picks an option. */
export function useCartDeliveryFromHint(opts: {
  storeId?: string | null;
  cartTotal: number;
  productIds: string[];
  enabled?: boolean;
}): { loading: boolean; fromFee: number } {
  const { storeId, cartTotal, productIds, enabled = true } = opts;
  const [loading, setLoading] = useState(false);
  const [fromFee, setFromFee] = useState(0);
  const idsKey = useMemo(
    () =>
      productIds
        .map((id) => String(id || '').trim())
        .filter(Boolean)
        .sort()
        .join(','),
    [productIds],
  );

  useEffect(() => {
    if (!enabled || !storeId || cartTotal <= 0) {
      setFromFee(0);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    const ids = idsKey ? idsKey.split(',').filter(Boolean) : [];
    void calculateShippingRates(storeId, {
      city: 'مكة',
      order_total: cartTotal,
      product_ids: ids.length ? ids : undefined,
      distance_km: 0,
    })
      .then((res) => {
        if (cancelled) return;
        const methods = Array.isArray(res?.available_methods) ? res.available_methods : [];
        const delivery = methods.filter((m) => !isPickupMethod(m));
        let fee = Number(res?.calculated_shipping_fee);
        if (delivery.length) {
          const ranked = [...delivery].sort((a, b) => (Number(a?.fee) || 0) - (Number(b?.fee) || 0));
          fee = Number(ranked[0]?.fee);
        }
        setFromFee(Number.isFinite(fee) ? Math.max(0, Math.round(fee * 100) / 100) : 0);
      })
      .catch(() => {
        if (!cancelled) setFromFee(0);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [storeId, cartTotal, idsKey, enabled]);

  return { loading, fromFee };
}
