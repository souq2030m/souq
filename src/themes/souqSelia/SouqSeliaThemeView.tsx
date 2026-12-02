import React, { useMemo } from 'react';
import { useTenant } from '../../context/TenantContext';
import './souqSelia.css';
import { SeliaApp } from './SeliaApp';

export interface SouqSeliaThemeViewProps {
  initialPage?: string;
  isAdmin?: boolean;
}

/**
 * Souq mount for Selia default theme.
 * - Customer / guest: no Studio / Customize chrome
 * - Merchant admin preview (`isAdmin`): runtime Customize + Save/Publish bar
 * - Catalog/orders: Hostinger API for active `store_id` only
 */
export const SouqSeliaThemeView: React.FC<SouqSeliaThemeViewProps> = ({
  initialPage = 'home',
  isAdmin = false,
}) => {
  const { activeStore } = useTenant();
  const storeId = useMemo(() => {
    const fromStore = activeStore?.id || '';
    if (fromStore) return fromStore;
    if (typeof window === 'undefined') return 'store-souq-default';
    const q = new URLSearchParams(window.location.search);
    const raw = (q.get('store') || '').trim().toLowerCase();
    const host = (window.location.hostname || '').toLowerCase();
    if (raw === 'souq-default' || raw === 'store-souq-default') return 'store-souq-default';
    if (raw === 'ahadstore' || raw === 'store-ahadstore' || raw === 'ahad') {
      return 'store-ahadstore';
    }
    if (
      raw === 'flowers' ||
      raw === 'store-1' ||
      raw === 'hadaya' ||
      raw === 'giftshop'
    ) {
      return 'store-1';
    }
    if (raw) return raw.startsWith('store-') ? raw : `store-${raw}`;
    if (host.includes('giftshop') || host.includes('makkahfresh')) return 'store-1';
    if (host.includes('ahadstore')) return 'store-ahadstore';
    if (host.includes('souq-default')) return 'store-souq-default';
    // Unknown host without tenant hint — living template (not flowers/coffee hardcode)
    return 'store-souq-default';
  }, [activeStore?.id]);

  const merchantNameEn = String(
    (activeStore as { nameEn?: string; name_en?: string; name?: string } | null)?.nameEn ||
      (activeStore as { name_en?: string } | null)?.name_en ||
      (activeStore as { name?: string } | null)?.name ||
      '',
  ).trim();
  const merchantNameAr = String(
    (activeStore as { nameAr?: string; name_ar?: string; name?: string } | null)?.nameAr ||
      (activeStore as { name_ar?: string } | null)?.name_ar ||
      (activeStore as { name?: string } | null)?.name ||
      '',
  ).trim();

  const page = useMemo(() => {
    const p = (initialPage || 'home').toLowerCase();
    if (p === 'catalog' || p === 'products') return 'shop';
    if (p === 'product-detail' || p === 'product-buy') return 'product';
    if (p === 'thankyou' || p === 'thank-you') return 'thank_you';
    if (p === 'track-order' || p === 'track') return 'tracking';
    if (p === 'account' || p === 'profile') return 'profile';
    return p === 'home' ||
      p === 'shop' ||
      p === 'product' ||
      p === 'cart' ||
      p === 'checkout' ||
      p === 'thank_you' ||
      p === 'profile' ||
      p === 'tracking'
      ? p
      : 'home';
  }, [initialPage]);

  return (
    <SeliaApp
      storeId={storeId}
      isAdmin={Boolean(isAdmin)}
      initialPage={page}
      merchantNameEn={merchantNameEn}
      merchantNameAr={merchantNameAr}
    />
  );
};
