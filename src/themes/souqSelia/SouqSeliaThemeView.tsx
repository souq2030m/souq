import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useTenant } from '../../context/TenantContext';
import { readAuthSession } from '../../auth/session';
import './souqSelia.css';
import { SeliaApp } from './SeliaApp';

export interface SouqSeliaThemeViewProps {
  storeId?: string;
  initialPage?: string;
  isAdmin?: boolean;
}

/**
 * Unified Souq mount for Selia default theme — ALL stores (Flowers, Coffee, Car/Bleco,
 * Ahad, Souq Default, and every new merchant) with strict store_id isolation.
 * - Customer / guest: zero Studio / Customize chrome
 * - Merchant admin preview (`isAdmin`): runtime Customize + Save/Publish bar
 * - Catalog/categories/orders/payments/shipping: Hostinger Laravel MySQL API for active `store_id` only
 */
export const SouqSeliaThemeView: React.FC<SouqSeliaThemeViewProps> = ({
  storeId: explicitStoreId,
  initialPage = 'home',
  isAdmin = false,
}) => {
  const { activeStore, stores } = useTenant();

  const storeId = useMemo(() => {
    // 1) Explicit URL ?store= / path ALWAYS takes priority over cached activeStore (prevents cross-tenant bleed)
    if (typeof window !== 'undefined') {
      const q = new URLSearchParams(window.location.search);
      const raw = (q.get('store') || q.get('demo') || q.get('tenant') || q.get('storeId') || '')
        .trim()
        .toLowerCase();
      const path = (window.location.pathname || '').toLowerCase();

      if (raw === 'souq-default' || raw === 'store-souq-default' || path.startsWith('/store/souq-default')) {
        return 'store-souq-default';
      }
      if (raw === 'ahadstore' || raw === 'store-ahadstore' || raw === 'ahad') {
        return 'store-ahadstore';
      }
      if (raw === 'coffee' || raw === 'store-coffee' || raw === 'hibrew' || path.startsWith('/coffee')) {
        return 'store-coffee';
      }
      if (
        raw === 'car' ||
        raw === 'cars' ||
        raw === 'bleco' ||
        raw === 'store-bleco' ||
        raw === 'saeedi' ||
        path.startsWith('/car') ||
        path.startsWith('/bleco')
      ) {
        return 'store-bleco';
      }
      if (
        raw === 'flowers' ||
        raw === 'store-1' ||
        raw === 'hadaya' ||
        raw === 'giftshop' ||
        path.startsWith('/flowers') ||
        path.startsWith('/hadaya')
      ) {
        return 'store-1';
      }
      if (raw) {
        return raw.startsWith('store-') ? raw : `store-${raw}`;
      }
      const pathMatch = path.match(/^\/store\/([^/?#]+)/);
      if (pathMatch?.[1] && pathMatch[1] !== 'login' && pathMatch[1] !== 'register') {
        const slug = decodeURIComponent(pathMatch[1]).toLowerCase().trim();
        if (slug) return slug.startsWith('store-') ? slug : `store-${slug}`;
      }
    }

    // 2) Explicit prop from DynamicThemeRenderer
    if (explicitStoreId && explicitStoreId.trim()) {
      return explicitStoreId.trim();
    }

    // 3) Hostname mapping
    if (typeof window !== 'undefined') {
      const host = (window.location.hostname || '').toLowerCase();
      if (host.includes('giftshop') || host.includes('makkahfresh')) return 'store-1';
      if (host.includes('tanjeedmakkah') || host.includes('bleco')) return 'store-bleco';
      if (host.includes('ahadstore')) return 'store-ahadstore';
      if (host.includes('souq-default')) return 'store-souq-default';
      if (host === 'mieraf-ksa.com' || host === 'www.mieraf-ksa.com') return 'store-coffee';
      const subMatch = host.match(/^([a-z0-9-]+)\.mieraf-ksa\.com$/);
      if (subMatch?.[1] && subMatch[1] !== 'www') {
        return `store-${subMatch[1]}`;
      }
    }

    // 4) Context activeStore fallback
    if (activeStore?.id) return activeStore.id;
    return 'store-souq-default';
  }, [explicitStoreId, activeStore?.id]);

  // Strict store_id match ONLY — never borrow another store's identity (e.g. Flowers → new merchant)
  const matchedStore = useMemo(() => {
    if (activeStore?.id === storeId) return activeStore;
    return (stores || []).find((s) => s.id === storeId) || null;
  }, [activeStore, stores, storeId]);

  const storeRecord = matchedStore as unknown as Record<string, unknown> | null;
  const merchantNameEn = String(
    storeRecord?.nameEn || storeRecord?.name_en || storeRecord?.name || '',
  ).trim();
  const merchantNameAr = String(
    storeRecord?.nameAr || storeRecord?.name_ar || storeRecord?.name || '',
  ).trim();
  const merchantLogoUrl = (() => {
    const raw = String(storeRecord?.logo || storeRecord?.logoUrl || storeRecord?.logo_url || '').trim();
    if (!raw || raw === 'store' || raw.length < 4) return '';
    if (raw.startsWith('http://') || raw.startsWith('https://') || raw.startsWith('/')) return raw;
    return '';
  })();
  const merchantPhone = String(storeRecord?.phone || storeRecord?.whatsapp || '').trim();
  const merchantEmail = String(storeRecord?.email || '').trim();
  const merchantAccentColor = String(
    storeRecord?.accentColor || storeRecord?.accent_color || '',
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

  /** Strict dashboard-login gate: Customize / StudioBar only when logged into Dashboard. */
  const hasDashboardAccess = useCallback(() => {
    const sess = readAuthSession();
    if (!sess || !sess.token) return false;
    if (sess.portal === 'master') return true;
    if (sess.portal === 'store' && sess.storeId && String(sess.storeId) === String(storeId)) {
      return true;
    }
    return false;
  }, [storeId]);

  const [dashboardLoggedIn, setDashboardLoggedIn] = useState<boolean>(() => hasDashboardAccess());

  useEffect(() => {
    const sync = () => setDashboardLoggedIn(hasDashboardAccess());
    sync();
    window.addEventListener('storage', sync);
    window.addEventListener('focus', sync);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener('focus', sync);
    };
  }, [hasDashboardAccess]);

  const effectiveIsAdmin = Boolean(dashboardLoggedIn && (isAdmin || dashboardLoggedIn));

  return (
    <SeliaApp
      key={storeId}
      storeId={storeId}
      isAdmin={effectiveIsAdmin}
      initialPage={page}
      merchantNameEn={merchantNameEn}
      merchantNameAr={merchantNameAr}
      merchantLogoUrl={merchantLogoUrl}
      merchantPhone={merchantPhone}
      merchantEmail={merchantEmail}
      merchantAccentColor={merchantAccentColor}
    />
  );
};
