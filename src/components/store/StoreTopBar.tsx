import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTenant } from '../../context/TenantContext';
import {
  Search,
  ChevronDown,
  LogOut,
  ArrowLeft,
  Globe,
  ShieldCheck,
  Settings,
  Menu,
  Package,
  ShoppingBag,
} from 'lucide-react';
import { usePrefs } from '../../i18n/PrefsContext';
import { PrefsSwitcher } from '../common/PrefsSwitcher';
import { readAuthSession } from '../../auth/session';
import { BellDropdown } from '../../notification-system/components/BellDropdown';
import {
  getProductDisplayName,
  getStoreDisplayOwner,
  shortStoreOwnerName,
} from '../../utils/storeLocalization';
import { buildStorefrontHomeUrl } from '../../utils/storefrontLinks';
import { isApiEnabled } from '../../api/client';
import { fetchOrdersPage, fetchProductsPage } from '../../api/tenantApi';
import type { Order, Product } from '../../types';
import { StoreTopBarQuota } from './StoreTopBarQuota';

interface StoreTopBarProps {
  searchPlaceholder?: string;
  searchValue: string;
  onSearchChange: (value: string) => void;
  canAccessMaster?: boolean;
  onSignOut: () => void;
  onOpenStorefront?: () => void;
  onOpenProducts?: () => void;
  onNavigateTab?: (tab: string) => void;
  onMobileMenuOpen?: () => void;
}

/**
 * Fully Responsive, Unified Store Header (TopBar):
 * - Fluid-width interactive search bar with Enter submit and clear button.
 * - Interactive Locked Store Identity Badge with quick info & actions popover.
 * - Notification Bell with tabbed dropdown.
 * - Messaging button (direct link to customer inquiries/WhatsApp hub).
 * - Language switcher & Dark/Light mode toggle.
 * - User Profile avatar with info menu.
 * - Dedicated high-contrast Sign Out (Logout) button (NEVER cut off, NEVER overflows).
 */
export const StoreTopBar: React.FC<StoreTopBarProps> = ({
  searchPlaceholder,
  searchValue,
  onSearchChange,
  canAccessMaster = false,
  onSignOut,
  onOpenStorefront,
  onOpenProducts,
  onNavigateTab,
  onMobileMenuOpen,
}) => {
  const { activeStore, switchToMaster } = useTenant();
  const { t, locale } = usePrefs();
  const isAr = locale === 'ar';
  const session = readAuthSession();
  // Locale-locked placeholder — never leave English search text in Arabic chrome.
  const placeholder =
    searchPlaceholder ||
    (isAr ? 'ابحث في منتجات وطلبات المتجر...' : 'Search store products, orders, metrics...');

  // Popover state
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  // Live global search dropdown (products + orders) — AR/EN, no native/custom clear overlap
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchBusy, setSearchBusy] = useState(false);
  const [liveProducts, setLiveProducts] = useState<Product[]>([]);
  const [liveOrders, setLiveOrders] = useState<Order[]>([]);
  const searchWrapRef = useRef<HTMLFormElement>(null);
  const searchReqRef = useRef(0);

  // Locale-aware short owner name for ALL stores (EN UI → English only; AR UI → Arabic only)
  const displayName = useMemo(() => {
    const hasArabic = (s: string) => /[\u0600-\u06FF]/.test(s);
    const localizedOwner = shortStoreOwnerName(
      getStoreDisplayOwner(activeStore, locale) ||
        (isAr
          ? activeStore.ownerAr || activeStore.owner || ''
          : activeStore.ownerEn || activeStore.owner || ''),
    );
    const sessionName = shortStoreOwnerName((session?.user?.name || '').trim());

    if (!sessionName) {
      return (
        localizedOwner ||
        shortStoreOwnerName(
          isAr ? activeStore.nameAr || activeStore.name : activeStore.nameEn || activeStore.name,
        ) ||
        activeStore.name
      );
    }

    // Session name in the wrong script for current UI language → localized short owner
    if (!isAr && hasArabic(sessionName)) return localizedOwner || sessionName;
    if (isAr && !hasArabic(sessionName)) {
      return shortStoreOwnerName(activeStore.ownerAr || '') || localizedOwner || sessionName;
    }
    // Prefer localized short owner when session is a long store brand title
    if (localizedOwner && sessionName.length > localizedOwner.length + 8) {
      return localizedOwner;
    }
    return localizedOwner || sessionName;
  }, [session, activeStore, isAr, locale]);

  const roleLabel = useMemo(() => {
    const raw = (session?.user?.role_label || session?.user?.role || '').toLowerCase();
    if (raw.includes('super')) return t('roleSuperAdmin');
    // Store portal primary account is the store owner (auth still uses role slug "manager")
    if (raw.includes('owner') || raw.includes('manager') || raw.includes('admin')) {
      return t('roleStoreOwner');
    }
    if (raw.includes('cashier') || raw.includes('support')) return t('roleCashier');
    return session?.user?.role_label || t('roleStoreOwner');
  }, [session, t]);

  const initials = useMemo(() => {
    // Prefer Latin ownerEn so chip stays Latin letters; isolate LTR so RTL chrome
    // never visually flips AR ↔ RA. Family-name first (Al-Sulaiman + Rayan → AR).
    const latinOwner = shortStoreOwnerName((activeStore.ownerEn || '').trim());
    const source =
      (latinOwner && !/[\u0600-\u06FF]/.test(latinOwner) ? latinOwner : '') ||
      (!/[\u0600-\u06FF]/.test(displayName) ? displayName : '') ||
      displayName ||
      activeStore.nameEn ||
      activeStore.name ||
      'ST';
    const parts = source.trim().split(/\s+/).filter(Boolean);
    let letters = '';
    if (parts.length >= 2) {
      const family = parts[parts.length - 1] || '';
      const given = parts[0] || '';
      letters = `${family[0] || ''}${given[0] || ''}`;
    } else {
      letters = source.replace(/[^a-zA-Z0-9]/g, '').slice(0, 2);
    }
    return (letters || 'ST').toUpperCase();
  }, [displayName, activeStore.ownerEn, activeStore.name, activeStore.nameEn]);

  // Click outside listener for all dropdowns
  useEffect(() => {
    if (!showProfileMenu && !searchOpen) return;
    const onDoc = (e: MouseEvent) => {
      const target = e.target as Node;
      if (showProfileMenu && !profileRef.current?.contains(target)) {
        setShowProfileMenu(false);
      }
      if (searchOpen && !searchWrapRef.current?.contains(target)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [showProfileMenu, searchOpen]);

  // Debounced live search against THIS store only (zero cross-tenant)
  useEffect(() => {
    const q = searchValue.trim();
    if (q.length < 2 || !activeStore?.id || !isApiEnabled()) {
      setLiveProducts([]);
      setLiveOrders([]);
      setSearchBusy(false);
      return;
    }
    const reqId = ++searchReqRef.current;
    setSearchBusy(true);
    const timer = window.setTimeout(() => {
      void Promise.all([
        fetchProductsPage(activeStore.id, { q, page: 1, per_page: 6, sort: 'updated_at', dir: 'desc' }),
        fetchOrdersPage(activeStore.id, { q, page: 1, per_page: 4, lean: true }),
      ])
        .then(([productsRes, ordersRes]) => {
          if (reqId !== searchReqRef.current) return;
          setLiveProducts(productsRes.data || []);
          setLiveOrders(ordersRes.data || []);
          setSearchOpen(true);
        })
        .catch(() => {
          if (reqId !== searchReqRef.current) return;
          setLiveProducts([]);
          setLiveOrders([]);
        })
        .finally(() => {
          if (reqId === searchReqRef.current) setSearchBusy(false);
        });
    }, 220);
    return () => window.clearTimeout(timer);
  }, [searchValue, activeStore?.id]);

  const storeDisplayName = (isAr ? activeStore?.nameAr : activeStore?.nameEn) || activeStore?.name;

  const goProductsSearch = () => {
    setSearchOpen(false);
    onNavigateTab?.('products');
    onOpenProducts?.();
  };

  const goOrdersSearch = () => {
    setSearchOpen(false);
    onNavigateTab?.('orders');
  };

  const handleSearchSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const query = searchValue.trim();
    if (!query) return;
    if (
      /^#?\d+/.test(query) ||
      /ord[-_]?\d+/i.test(query) ||
      (liveOrders.length > 0 && liveProducts.length === 0)
    ) {
      goOrdersSearch();
    } else {
      goProductsSearch();
    }
  };

  const showLivePanel = searchOpen && searchValue.trim().length >= 2;

  const handleOpenStorefrontUrl = () => {
    if (onOpenStorefront) {
      onOpenStorefront();
      return;
    }
    const storeId = String(activeStore?.id || '');
    const storeSlug =
      String(activeStore?.slug || '').trim() ||
      (storeId === 'store-coffee'
        ? 'coffee'
        : storeId === 'store-bleco'
          ? 'bleco'
          : storeId === 'store-1'
            ? 'flowers'
            : storeId.replace(/^store-/, '') || 'store');
    window.open(buildStorefrontHomeUrl({ storeSlug }), '_blank', 'noopener,noreferrer');
  };

  return (
    <header
      className="min-h-14 sm:h-16 px-2 sm:px-3.5 md:px-4 flex items-center justify-between gap-1 sm:gap-2.5 w-full max-w-full min-w-0 text-[var(--text)] shrink-0 z-50 select-none overflow-x-clip overflow-y-visible"
      style={{
        background: 'var(--glass-fill, var(--bg))',
        border: 'none',
        color: 'var(--text)',
        fontFamily: 'var(--font-ui)',
        /* Outside main scroll — keep visible on iPhone Safari (no sticky under URL bar) */
        position: 'relative',
        paddingTop: 'max(0.35rem, env(safe-area-inset-top, 0px))',
      }}
      data-chrome="store-topbar"
      data-mobile-compact="1"
    >
      {onMobileMenuOpen ? (
        <button
          type="button"
          className="lg:hidden shrink-0 inline-flex items-center justify-center w-9 h-9 rounded-xl border transition-colors"
          style={{ borderColor: 'var(--border)', color: 'var(--text)', background: 'var(--input-bg)' }}
          aria-label={isAr ? 'فتح القائمة' : 'Open menu'}
          onClick={onMobileMenuOpen}
        >
          <Menu className="w-5 h-5" aria-hidden />
        </button>
      ) : null}
      {/* 1. SEARCH BAR — live AR/EN results; type=text avoids native clear overlap */}
      <form
        ref={searchWrapRef}
        onSubmit={handleSearchSubmit}
        className="flex-1 min-w-0 max-w-none sm:min-w-[130px] sm:max-w-[200px] md:max-w-[240px] xl:max-w-sm relative z-[60]"
        autoComplete="off"
      >
        <button
          type="submit"
          aria-label={t('searchStore')}
          className="w-4 h-4 absolute start-2.5 sm:start-3 top-1/2 -translate-y-1/2 z-[1] cursor-pointer transition-opacity hover:opacity-100 opacity-60"
          style={{ color: 'var(--muted)' }}
        >
          <Search className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden />
        </button>
        <input
          type="text"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          placeholder={placeholder}
          value={searchValue}
          onChange={(e) => {
            onSearchChange(e.target.value);
            if (e.target.value.trim().length >= 2) setSearchOpen(true);
          }}
          onFocus={(e) => {
            e.currentTarget.style.borderColor = 'var(--accent)';
            e.currentTarget.style.boxShadow =
              '0 0 0 3px color-mix(in srgb, var(--accent) 22%, transparent)';
            if (searchValue.trim().length >= 2) setSearchOpen(true);
          }}
          onBlur={(e) => {
            e.currentTarget.style.borderColor = 'var(--border)';
            e.currentTarget.style.boxShadow = 'none';
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setSearchOpen(false);
              (e.target as HTMLInputElement).blur();
            }
          }}
          className={`w-full ps-7 sm:ps-9 py-1.5 sm:py-2 rounded-full text-xs focus:outline-none transition-all border ${
            searchValue ? 'pe-8 sm:pe-9' : 'pe-3 sm:pe-4'
          }`}
          style={{
            background: 'var(--glass-fill-strong, var(--input-bg))',
            borderColor: 'var(--glass-border, var(--border))',
            color: 'var(--input-fg)',
            fontFamily: 'var(--font-ui)',
          }}
          aria-label={placeholder}
          aria-expanded={showLivePanel}
          aria-controls="store-topbar-live-search"
        />
        {searchValue ? (
          <button
            type="button"
            onClick={() => {
              onSearchChange('');
              setLiveProducts([]);
              setLiveOrders([]);
              setSearchOpen(false);
            }}
            className="w-5 h-5 absolute end-2 top-1/2 -translate-y-1/2 z-[1] inline-flex items-center justify-center rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            aria-label={isAr ? 'مسح البحث' : 'Clear search'}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        ) : null}

        {showLivePanel ? (
          <div
            id="store-topbar-live-search"
            role="listbox"
            aria-label={isAr ? 'نتائج البحث السريع' : 'Quick search results'}
            className="absolute start-0 end-0 sm:end-auto sm:min-w-[18rem] md:min-w-[20rem] mt-1.5 max-h-[min(70dvh,22rem)] overflow-y-auto overscroll-contain rounded-2xl border p-1.5 z-[90] shadow-2xl animate-in fade-in zoom-in-95 duration-150"
            style={{
              background: 'var(--surface)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
              boxShadow: 'var(--card-shadow)',
            }}
          >
            {searchBusy && liveProducts.length === 0 && liveOrders.length === 0 ? (
              <div className="px-3 py-3 text-[11px] font-medium" style={{ color: 'var(--muted)' }}>
                {isAr ? 'جاري البحث…' : 'Searching…'}
              </div>
            ) : null}

            {!searchBusy && liveProducts.length === 0 && liveOrders.length === 0 ? (
              <div className="px-3 py-3 text-[11px] font-medium" style={{ color: 'var(--muted)' }}>
                {isAr
                  ? `لا توجد نتائج لـ "${searchValue.trim()}"`
                  : `No results for "${searchValue.trim()}"`}
              </div>
            ) : null}

            {liveProducts.length > 0 ? (
              <div className="space-y-0.5">
                <div className="px-2.5 pt-1.5 pb-1 text-[10px] font-black uppercase tracking-wide" style={{ color: 'var(--muted)' }}>
                  {isAr ? 'المنتجات' : 'Products'}
                </div>
                {liveProducts.map((p) => {
                  const label = getProductDisplayName(p, locale) || p.name || p.sku || p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      role="option"
                      className="w-full px-2.5 py-2 rounded-xl text-start hover:bg-slate-500/10 flex items-center gap-2 cursor-pointer transition-colors min-w-0"
                      onClick={() => {
                        onSearchChange(label);
                        goProductsSearch();
                      }}
                    >
                      <span
                        className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                        style={{ background: 'color-mix(in srgb, var(--accent) 14%, transparent)', color: 'var(--accent)' }}
                      >
                        <Package className="w-3.5 h-3.5" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[11px] font-bold truncate">{label}</span>
                        <span className="block text-[10px] truncate" style={{ color: 'var(--muted)' }}>
                          {p.sku || p.id}
                          {searchValue.trim() &&
                          String(p.sku || '')
                            .toLowerCase()
                            .includes(searchValue.trim().toLowerCase())
                            ? isAr
                              ? ` · مستخدم في ${label}`
                              : ` · used by ${label}`
                            : ''}
                        </span>
                      </span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  className="w-full px-2.5 py-2 rounded-xl text-start text-[11px] font-bold cursor-pointer hover:bg-slate-500/10"
                  style={{ color: 'var(--accent)' }}
                  onClick={goProductsSearch}
                >
                  {isAr ? 'عرض كل نتائج المنتجات' : 'View all product results'}
                </button>
              </div>
            ) : null}

            {liveOrders.length > 0 ? (
              <div className="space-y-0.5 mt-0.5 border-t pt-1" style={{ borderColor: 'var(--border)' }}>
                <div className="px-2.5 pt-1.5 pb-1 text-[10px] font-black uppercase tracking-wide" style={{ color: 'var(--muted)' }}>
                  {isAr ? 'الطلبات' : 'Orders'}
                </div>
                {liveOrders.map((o) => {
                  const orderLabel = o.orderNumber || o.id;
                  const customer = o.customerName || '';
                  return (
                    <button
                      key={o.id}
                      type="button"
                      role="option"
                      className="w-full px-2.5 py-2 rounded-xl text-start hover:bg-slate-500/10 flex items-center gap-2 cursor-pointer transition-colors min-w-0"
                      onClick={goOrdersSearch}
                    >
                      <span
                        className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                        style={{ background: 'color-mix(in srgb, var(--accent) 14%, transparent)', color: 'var(--accent)' }}
                      >
                        <ShoppingBag className="w-3.5 h-3.5" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[11px] font-bold truncate" dir="ltr">
                          {orderLabel}
                        </span>
                        {customer ? (
                          <span className="block text-[10px] truncate" style={{ color: 'var(--muted)' }}>
                            {customer}
                          </span>
                        ) : null}
                      </span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  className="w-full px-2.5 py-2 rounded-xl text-start text-[11px] font-bold cursor-pointer hover:bg-slate-500/10"
                  style={{ color: 'var(--accent)' }}
                  onClick={goOrdersSearch}
                >
                  {isAr ? 'عرض كل نتائج الطلبات' : 'View all order results'}
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
      </form>

      {activeStore?.id ? <StoreTopBarQuota storeId={activeStore.id} isAr={isAr} /> : null}

      {/* 2. ACTIONS — mobile default = essentials only (bell + avatar). No theme/logout clutter. */}
      <div className="flex items-center gap-0.5 sm:gap-1.5 shrink-0 flex-nowrap">
        
        {/* Back to Master Admin (Only for Super Admin viewing store) */}
        {canAccessMaster ? (
          <button
            type="button"
            onClick={switchToMaster}
            className="hidden xl:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer border hover:opacity-90 transition-all shrink-0 shadow-2xs"
            style={{
              background: 'color-mix(in srgb, var(--accent) 12%, var(--surface))',
              borderColor: 'color-mix(in srgb, var(--accent) 30%, var(--border))',
              color: 'var(--text)',
            }}
            title={isAr ? 'العودة للوحة الإدارة الرئيسية' : 'Return to Master Admin'}
          >
            <ArrowLeft className="w-3.5 h-3.5 rtl:rotate-180" style={{ color: 'var(--accent)' }} />
            <span>{t('backToMaster')}</span>
          </button>
        ) : null}

        <button
          type="button"
          onClick={handleOpenStorefrontUrl}
          className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border text-[11px] font-bold shrink-0 cursor-pointer hover:opacity-90 transition-all shadow-2xs"
          style={{
            background: 'var(--portal-cta)',
            borderColor: 'var(--portal-cta)',
            color: '#fff',
          }}
          title={isAr ? "زيارة المتجر" : "Visit store"}
        >
          <Globe className="w-3.5 h-3.5 shrink-0" />
          <span>{isAr ? "زيارة المتجر" : "Visit store"}</span>
        </button>

        {/* NOTIFICATIONS BELL — essential on mobile */}
        <BellDropdown onNavigateTab={onNavigateTab} />

        {/* PREFERENCES — md+ ; mobile uses profile sheet */}
        <div className="h-4 w-px hidden xl:block opacity-40 mx-0.5" style={{ background: 'var(--border)' }} aria-hidden />
        <div className="hidden md:block shrink-0">
          <PrefsSwitcher compact variant="default" />
        </div>
        <div className="h-4 w-px hidden xl:block opacity-40 mx-0.5" style={{ background: 'var(--border)' }} aria-hidden />

        {/* 3. USER PROFILE — essential on mobile (sheet holds store + prefs + logout) */}
        <div className="relative" ref={profileRef}>
          <button
            type="button"
            onClick={() => {
              setShowStoreInfo(false);
              setShowProfileMenu((v) => !v);
            }}
            aria-expanded={showProfileMenu}
            className="flex items-center gap-1.5 sm:gap-2 p-1 rounded-xl hover:bg-slate-500/10 transition-colors cursor-pointer text-start min-w-0 shrink-0"
            title={displayName}
          >
            <div
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-full font-bold flex items-center justify-center text-xs border shrink-0 text-white shadow-2xs"
              style={{
                background: 'var(--portal-cta)',
                borderColor: 'color-mix(in srgb, var(--portal-400) 40%, transparent)',
              }}
              aria-hidden
            >
              <span dir="ltr" style={{ unicodeBidi: 'isolate' }}>
                {initials}
              </span>
            </div>
            <div className="hidden 2xl:block text-start leading-tight min-w-0 max-w-[6rem] 2xl:max-w-[7.5rem]">
              <span
                className="text-xs font-bold block truncate"
                style={{ color: 'var(--text)' }}
              >
                {displayName}
              </span>
              <span className="text-[10px] font-semibold block truncate" style={{ color: 'var(--accent)' }}>
                {roleLabel}
              </span>
            </div>
            <ChevronDown className="w-3 h-3 text-slate-400 hidden 2xl:block shrink-0" />
          </button>

          {showProfileMenu ? (
            <>
              {/* Mobile: full-width sheet + backdrop — never overlap page chrome */}
              <button
                type="button"
                className="md:hidden fixed inset-0 z-[70] bg-black/35 backdrop-blur-[1px]"
                aria-label={isAr ? 'إغلاق القائمة' : 'Close menu'}
                onClick={() => setShowProfileMenu(false)}
              />
              <div
                role="menu"
                className="fixed inset-x-3 top-[max(3.75rem,calc(env(safe-area-inset-top,0px)+3.25rem))] z-[80] max-h-[min(70dvh,28rem)] overflow-y-auto overscroll-contain rounded-2xl border p-2.5 text-xs space-y-2 shadow-2xl animate-in fade-in zoom-in-95 duration-150 md:absolute md:inset-x-auto md:end-0 md:top-auto md:mt-2 md:w-64 md:max-h-none md:overflow-visible"
                style={{
                  background: 'var(--surface)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                  boxShadow: 'var(--card-shadow)',
                }}
              >
                <div className="px-3 py-2 rounded-xl bg-slate-500/5 border border-slate-500/10 space-y-1">
                  <div className="font-extrabold text-sm truncate">{displayName}</div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {session?.user?.email || activeStore.ownerEmail || '—'}
                  </div>
                  <div className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 pt-0.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    <span className="truncate">{roleLabel} · {storeDisplayName}</span>
                  </div>
                </div>

                <div className="md:hidden px-1 pb-1">
                  <PrefsSwitcher compact variant="default" expandInline />
                </div>

                {/* Mobile-only: store + live storefront (header stays lean) */}
                <button
                  type="button"
                  className="md:hidden w-full px-3 py-2 rounded-xl text-start font-medium hover:bg-slate-500/10 flex items-center gap-2 cursor-pointer transition-colors"
                  onClick={() => {
                    setShowProfileMenu(false);
                    handleOpenStorefrontUrl();
                  }}
                >
                  <Globe className="w-3.5 h-3.5 text-slate-400" />
                  <span>{isAr ? 'زيارة المتجر المباشر' : 'Visit Live Storefront'}</span>
                </button>

                {onNavigateTab ? (
                  <button
                    type="button"
                    onClick={() => {
                      setShowProfileMenu(false);
                      onNavigateTab('settings');
                    }}
                    className="w-full px-3 py-2 rounded-xl text-start font-medium hover:bg-slate-500/10 flex items-center gap-2 cursor-pointer transition-colors"
                  >
                    <Settings className="w-3.5 h-3.5 text-slate-400" />
                    <span>{isAr ? 'إعدادات الحساب والمتجر' : 'Settings'}</span>
                  </button>
                ) : null}

                <button
                  type="button"
                  onClick={() => {
                    setShowProfileMenu(false);
                    handleOpenStorefrontUrl();
                  }}
                  className="hidden md:flex w-full px-3 py-2 rounded-xl text-start font-medium hover:bg-slate-500/10 items-center gap-2 cursor-pointer transition-colors"
                >
                  <Globe className="w-3.5 h-3.5 text-slate-400" />
                  <span>{isAr ? 'عرض المتجر المباشر' : t('navLiveStorefront')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowProfileMenu(false);
                    onSignOut();
                  }}
                  className="w-full px-3 py-2 rounded-xl text-start font-black text-rose-600 hover:bg-rose-500/10 flex items-center gap-2 cursor-pointer transition-colors border-t"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <LogOut className="w-4 h-4 rtl:rotate-180 text-rose-600 shrink-0" />
                  <span>{isAr ? 'تسجيل الخروج من الحساب' : t('signOut')}</span>
                </button>
              </div>
            </>
          ) : null}
        </div>

        {/* Logout — tablet/desktop only (mobile uses profile sheet) */}
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onSignOut();
          }}
          className="hidden md:flex items-center justify-center gap-1.5 px-2.5 xl:px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer transition-all hover:bg-rose-600 hover:text-white hover:border-rose-600 active:scale-95 border shrink-0 shadow-2xs"
          style={{
            background: 'color-mix(in srgb, var(--tone-danger, #ef4444) 14%, var(--surface))',
            borderColor: 'color-mix(in srgb, var(--tone-danger, #ef4444) 40%, var(--border))',
            color: 'var(--tone-danger, #ef4444)',
          }}
          title={isAr ? 'تسجيل الخروج من الحساب' : t('signOut')}
          aria-label={t('signOut')}
        >
          <LogOut className="w-3.5 h-3.5 rtl:rotate-180 shrink-0 stroke-[2.5]" aria-hidden />
          <span className="hidden xl:inline font-black">{isAr ? 'خروج' : t('signOut')}</span>
        </button>

      </div>
    </header>
  );
};
