import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useTenant } from '../../context/TenantContext';
import { AppStoreBrand, ThemeStoreGrid } from '../common/ThemeStoreGrid';
import { useToast } from '../common/ToastProvider';
import { Lock, Sparkles } from 'lucide-react';
import { usePrefs } from '../../i18n/PrefsContext';
import { getDefaultStoreTheme } from '../../auth/defaultTheme';
import {
  COFFEE_OFFICIAL_THEME_ID,
  THEME_MARKET_PRICE_SAR,
  coffeeOfficialThemeCard,
  dedupeThemesById,
  filterWorkingMarketplaceThemes,
  isCoffeeStoreId,
  isCoffeeThemeId,
  platformFreeDefaultThemeCards,
  sortThemesForStoreMarket,
} from '../../auth/themeMarketplace';
import { applyInstantThemeInstall } from '../../themes/applyInstantThemeInstall';
import { purchaseThemeApi } from '../../api/tenantApi';
import { apiFetch } from '../../api/client';
import { GlobalModal } from '../common/GlobalModal';
import type { ThemeItem } from '../../types';
import type { ThemeStoreMeta } from '../common/ThemeStoreGrid';

type StoreTab = 'themes' | 'apps';

type AddonPeriod = {
  months: number;
  discount_pct: number;
  total_sar: number;
  monthly_effective_sar: number;
};

type AddonRow = {
  id: string;
  category?: string;
  name_en: string;
  name_ar: string;
  price_sar: number;
  billing?: string;
  unlocked?: boolean;
  lock_reason?: string | null;
  billing_periods?: AddonPeriod[];
  description_en?: string;
  description_ar?: string;
};

const ADDON_FIELD_BY_ID: Record<string, string> = {
  'addon-ai-images': 'design',
  'addon-ai-video': 'design',
  'addon-social-automation': 'marketing',
  'addon-ai-agent': 'marketing',
  'addon-ai-fix': 'store',
  'addon-whatsapp-automation': 'messaging',
  'addon-ai-credits-pack': 'credits',
  'addon-ai-calling': 'calling',
};

const FIELD_ORDER = ['design', 'marketing', 'store', 'messaging', 'credits', 'calling'] as const;

const FIELD_EN: Record<string, string> = {
  design: 'Design',
  marketing: 'Marketing',
  store: 'Store improvement',
  messaging: 'Messaging',
  credits: 'Credits',
  calling: 'Calling',
};

const FIELD_AR: Record<string, string> = {
  design: 'التصميم',
  marketing: 'التسويق',
  store: 'تحسين المتجر',
  messaging: 'المراسلة',
  credits: 'الرصيد',
  calling: 'المكالمات',
};

type PlanRow = {
  code: string;
  name: string;
  name_ar?: string;
  price_sar: number | null;
  billing_periods?: AddonPeriod[];
};

type BuyTarget =
  | { kind: 'addon'; row: AddonRow }
  | { kind: 'plan'; row: PlanRow }
  | { kind: 'plans' };

function addonField(addon: AddonRow): string {
  return ADDON_FIELD_BY_ID[addon.id] || String(addon.category || '');
}

function fieldLabel(field: string, isAr: boolean): string {
  return (isAr ? FIELD_AR[field] : FIELD_EN[field]) || field;
}

function priceText(price: number, monthly: boolean, isAr: boolean): string {
  const amount = `${price} ${isAr ? 'ر.س' : 'SAR'}`;
  if (!monthly) return amount;
  return `${amount}${isAr ? ' / شهر' : ' / mo'}`;
}

type StoreAppStoreProps = {
  onOpenStorefront?: () => void;
  /** apps = التطبيقات والإضافات فقط · themes = سوق الثيمات فقط */
  section?: StoreTab;
};

export const StoreAppStore: React.FC<StoreAppStoreProps> = ({
  onOpenStorefront,
  section = 'apps',
}) => {
  const {
    activeStore,
    themes,
    allStoreThemes,
    storeActiveTheme,
    setStoreTheme,
    setStoreHomepageStyle,
  } = useTenant();
  const { toast } = useToast();
  const { locale } = usePrefs();
  const isAr = locale === 'ar';
  const tab: StoreTab = section;
  const [buyModal, setBuyModal] = useState<{ theme: ThemeItem; meta: ThemeStoreMeta } | null>(null);
  const [buyBusy, setBuyBusy] = useState(false);
  const [addons, setAddons] = useState<AddonRow[]>([]);
  const [plans, setPlans] = useState<PlanRow[]>([]);
  const [addonsBusy, setAddonsBusy] = useState(true);
  const [fieldFilter, setFieldFilter] = useState('all');
  const [buyTarget, setBuyTarget] = useState<BuyTarget | null>(null);

  const activeThemeId = storeActiveTheme[activeStore.id] || getDefaultStoreTheme(activeStore.id);

  const loadAddons = useCallback(async () => {
    if (!activeStore?.id) return;
    setAddonsBusy(true);
    try {
      const res = await apiFetch<{ data: AddonRow[]; plans?: PlanRow[] }>('/marketplace/addons', {
        storeId: activeStore.id,
      });
      setAddons(Array.isArray(res.data) ? res.data : []);
      setPlans(Array.isArray(res.plans) ? res.plans : []);
    } catch (e) {
      setAddons([]);
      setPlans([]);
      toast(e instanceof Error ? e.message : String(e), 'error');
    } finally {
      setAddonsBusy(false);
    }
  }, [activeStore?.id, toast]);

  useEffect(() => {
    if (section !== 'apps') return;
    void loadAddons();
  }, [loadAddons, section]);

  /**
   * Theme Store: free (2 on coffee) + paid marketplace cards. Buy = real pending payment (no Instant unlock).
   */
  const marketThemes = useMemo(() => {
    const pooled: ThemeItem[] = [
      ...platformFreeDefaultThemeCards(activeStore.id),
      ...themes,
    ];
    for (const list of Object.values(allStoreThemes || {})) {
      pooled.push(...list);
    }
    let unique = filterWorkingMarketplaceThemes(dedupeThemesById(pooled));

    if (isCoffeeStoreId(activeStore.id)) {
      unique = unique.filter((t) => {
        if (!isCoffeeThemeId(t.id)) return true;
        return t.id === COFFEE_OFFICIAL_THEME_ID || t.id === 'theme-coffee';
      });
      const hasCoffee = unique.some(
        (t) => t.id === COFFEE_OFFICIAL_THEME_ID || t.id === 'theme-coffee',
      );
      if (!hasCoffee) {
        unique = [...unique, coffeeOfficialThemeCard(activeStore.id)];
      }
      const coffeeCards = unique.filter((t) => isCoffeeThemeId(t.id));
      if (coffeeCards.length > 1) {
        unique = [
          ...unique.filter((t) => !isCoffeeThemeId(t.id)),
          coffeeCards.find((t) => t.id === COFFEE_OFFICIAL_THEME_ID) || coffeeCards[0],
        ];
      }
      // Paid Common Retail card for coffee Theme Store
      if (!unique.some((t) => t.id === 'theme-souq-common-retail')) {
        unique.push({
          id: 'theme-souq-common-retail',
          storeId: activeStore.id,
          name: 'سوق المشترك — تجزئة',
          nameAr: 'سوق المشترك — تجزئة',
          nameEn: 'Souq Common Retail',
          category: 'General',
          categoryAr: 'عام',
          categoryEn: 'General',
          tagline: 'قالب مدفوع — شراء ثم تفعيل.',
          taglineAr: 'قالب مدفوع — شراء ثم تفعيل.',
          taglineEn: 'Paid pack — purchase then activate.',
          previewColor: '#0f766e',
          thumbnail: '/theme-mockups/device_common_retail.jpg',
          badge: `${THEME_MARKET_PRICE_SAR} SAR`,
          badgeAr: `${THEME_MARKET_PRICE_SAR} ر.س`,
          badgeEn: `${THEME_MARKET_PRICE_SAR} SAR`,
          homepageStyles: ['Modern Bento', 'Grid Showcase', 'Soft Minimalist'],
          tier: 'full',
          activeStoresCount: 1,
          isDefault: false,
          rating: 5,
        });
      }
    }

    return sortThemesForStoreMarket(unique, activeStore.id, activeThemeId);
  }, [themes, allStoreThemes, activeStore.id, activeThemeId]);

  const otherStoreCount = useMemo(() => {
    const ids = new Set(
      marketThemes
        .filter((t) => t.id !== activeThemeId)
        .map((t) => t.storeId)
        .filter(Boolean),
    );
    return ids.size;
  }, [marketThemes, activeThemeId]);

  const paidAddons = useMemo(
    () => addons.filter((addon) => Number(addon.price_sar) > 0),
    [addons],
  );
  const paidPlans = useMemo(
    () =>
      plans.filter(
        (plan) =>
          ['starter', 'pro', 'premium'].includes(String(plan.code)) && Number(plan.price_sar) > 0,
      ),
    [plans],
  );
  const fieldChips = useMemo(() => {
    const present = new Set(paidAddons.map((addon) => addonField(addon)).filter(Boolean));
    return FIELD_ORDER.filter((field) => present.has(field));
  }, [paidAddons]);
  const visibleAddons = useMemo(() => {
    if (fieldFilter === 'all') return paidAddons;
    return paidAddons.filter((addon) => addonField(addon) === fieldFilter);
  }, [paidAddons, fieldFilter]);
  const creditsAddon = paidAddons.find((addon) => addon.id === 'addon-ai-credits-pack') || null;
  const whatsappAddon = paidAddons.find((addon) => addon.id === 'addon-whatsapp-automation') || null;
  const cheapestPlan = paidPlans.reduce<PlanRow | null>((best, plan) => {
    if (!best || Number(plan.price_sar) < Number(best.price_sar)) return plan;
    return best;
  }, null);

  const openAddonBuy = (addon: AddonRow) => {
    if (addon.unlocked) {
      toast(isAr ? 'هذه الإضافة مفتوحة لهذا المتجر.' : 'This add-on is unlocked for this store.', 'success');
      return;
    }
    setBuyTarget({ kind: 'addon', row: addon });
  };

  return (
    <div
      className="u-page p-4 sm:p-6 space-y-5 max-w-[1600px] mx-auto w-full min-w-0"
      style={{ color: 'var(--text)', fontFamily: 'var(--font-ui)' }}
    >
      {tab === 'themes' ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <AppStoreBrand
            title={isAr ? 'سوق الثيمات' : 'Themes Market'}
            subtitle={
              isAr
                ? `سوق الثيمات · ثيمات من ${otherStoreCount || 'باقي'} متاجر · شراء ومعاينة`
                : `Themes Market · Themes from ${otherStoreCount || 'other'} stores · Buy & View`
            }
          />
        </div>
      ) : null}

      {tab === 'themes' ? (
        <>
          <ThemeStoreGrid
            themes={marketThemes}
            store={activeStore}
            activeThemeId={activeThemeId}
            mode="market"
            onInstall={async (themeId, style) => {
              const res = await applyInstantThemeInstall({
                storeId: activeStore.id,
                themeId,
                homepageStyle: style,
                setStoreTheme,
                setStoreHomepageStyle,
                onOpenStorefront,
              });
              if (!res.ok) {
                throw new Error(res.error || 'switch_failed');
              }
            }}
            onBuy={async (theme, meta) => {
              setBuyModal({ theme, meta });
            }}
            onViewInStore={() => onOpenStorefront?.()}
          />
          <GlobalModal
            isOpen={Boolean(buyModal)}
            onClose={() => {
              if (!buyBusy) setBuyModal(null);
            }}
            aria-label={isAr ? 'شراء الثيم' : 'Buy Theme'}
            contentClassName="max-w-md w-[min(92vw,28rem)] rounded-2xl border p-4"
          >
            {buyModal ? (
              <div className="space-y-4 p-1" style={{ color: 'var(--text)', background: 'var(--surface)' }}>
                <p className="text-sm font-black">{isAr ? 'شراء الثيم' : 'Buy Theme'}</p>
                <p className="text-sm font-bold">
                  {isAr
                    ? buyModal.theme.nameAr || buyModal.theme.name
                    : buyModal.theme.nameEn || buyModal.theme.name}
                </p>
                <p className="text-xs" style={{ color: 'var(--muted)' }}>
                  {isAr
                    ? `السعر: ${buyModal.meta.priceSar || THEME_MARKET_PRICE_SAR} ر.س / شهر — الدفع الحقيقي مطلوب. لا يوجد فتح فوري بدون دفع.`
                    : `Price: ${buyModal.meta.priceSar || THEME_MARKET_PRICE_SAR} SAR/mo — real payment required. No Instant unlock.`}
                </p>
                <div className="flex flex-wrap gap-2 justify-end">
                  <button
                    type="button"
                    disabled={buyBusy}
                    className="px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer"
                    style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
                    onClick={() => setBuyModal(null)}
                  >
                    {isAr ? 'إلغاء' : 'Cancel'}
                  </button>
                  <button
                    type="button"
                    disabled={buyBusy}
                    className="unity-btn-primary px-3 py-2 rounded-xl text-xs font-bold cursor-pointer"
                    onClick={async () => {
                      setBuyBusy(true);
                      try {
                        const res = await purchaseThemeApi(activeStore.id, buyModal.theme.id);
                        if (res.already_unlocked || res.unlocked) {
                          await applyInstantThemeInstall({
                            storeId: activeStore.id,
                            themeId: buyModal.theme.id,
                            homepageStyle: buyModal.theme.homepageStyles?.[0] || 'Modern Bento',
                            setStoreTheme,
                            setStoreHomepageStyle,
                            onOpenStorefront,
                          });
                          toast(
                            isAr ? 'تم فتح الثيم وتفعيله' : 'Theme unlocked and activated',
                            'success',
                          );
                          setBuyModal(null);
                          return;
                        }
                        if (res.pending_payment) {
                          toast(
                            isAr
                              ? res.message_ar ||
                                  'تم تسجيل طلب الشراء — أكمل الدفع الحقيقي ثم الماستر يفتح الثيم بعد التأكيد.'
                              : res.message ||
                                  'Purchase recorded — complete real payment; Master unlocks after confirmation.',
                            'info',
                          );
                          setBuyModal(null);
                          return;
                        }
                        toast(
                          isAr ? res.message_ar || 'تعذر الشراء' : res.message || 'Purchase failed',
                          'error',
                        );
                      } catch (err: any) {
                        toast(
                          isAr
                            ? `فشل الشراء: ${String(err?.message || '')}`
                            : `Purchase failed: ${String(err?.message || '')}`,
                          'error',
                        );
                      } finally {
                        setBuyBusy(false);
                      }
                    }}
                  >
                    {buyBusy
                      ? isAr
                        ? 'جاري…'
                        : 'Working…'
                      : isAr
                        ? 'متابعة الدفع الحقيقي'
                        : 'Continue Real Payment'}
                  </button>
                </div>
              </div>
            ) : null}
          </GlobalModal>
        </>
      ) : (
        <div className="space-y-5">
          {addonsBusy && paidAddons.length === 0 && paidPlans.length === 0 ? (
            <p className="text-sm" style={{ color: 'var(--muted)' }}>
              {isAr ? 'جاري التحميل…' : 'Loading…'}
            </p>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {cheapestPlan ? (
                  <button
                    type="button"
                    className="relative overflow-hidden rounded-2xl min-h-[188px] text-start cursor-pointer border-0 p-0"
                    onClick={() => setBuyTarget({ kind: 'plans' })}
                  >
                    <img
                      src="/images/appstore-banner-subscribe.svg?v=20261218b"
                      alt=""
                      className={`absolute inset-0 h-full w-full object-cover ${isAr ? '' : 'scale-x-[-1]'}`}
                    />
                    <span
                      className={`absolute inset-0 ${isAr ? 'bg-gradient-to-l' : 'bg-gradient-to-r'} from-[#132E4B]/70 via-[#132E4B]/25 to-transparent`}
                    />
                    <span className="relative z-10 me-auto flex h-full min-h-[188px] w-[62%] flex-col justify-end gap-1 p-4 text-white">
                      <span className="text-[11px] font-bold" style={{ color: '#C6A872' }}>
                        {isAr ? 'اشتراك شهري' : 'Monthly subscription'}
                      </span>
                      <span className="text-lg font-black leading-snug">
                        {isAr ? 'طوّر متجرك بالاشتراك' : 'Grow your store with a plan'}
                      </span>
                      <span className="text-xs text-white/90">
                        {isAr
                          ? `من ${priceText(Number(cheapestPlan.price_sar), true, true)}`
                          : `From ${priceText(Number(cheapestPlan.price_sar), true, false)}`}
                      </span>
                      <span className="mt-2 inline-flex w-fit rounded-full bg-white px-3 py-1 text-[11px] font-black" style={{ color: '#132E4B' }}>
                        {isAr ? 'اشترك الآن' : 'Subscribe now'}
                      </span>
                    </span>
                  </button>
                ) : null}
                {creditsAddon ? (
                  <button
                    type="button"
                    className="relative overflow-hidden rounded-2xl min-h-[188px] text-start cursor-pointer border-0 p-0"
                    onClick={() => openAddonBuy(creditsAddon)}
                  >
                    <img
                      src="/images/appstore-banner-ai-credit.svg?v=20261218b"
                      alt=""
                      className={`absolute inset-0 h-full w-full object-cover ${isAr ? '' : 'scale-x-[-1]'}`}
                    />
                    <span
                      className={`absolute inset-0 ${isAr ? 'bg-gradient-to-l' : 'bg-gradient-to-r'} from-[#132E4B]/70 via-[#132E4B]/25 to-transparent`}
                    />
                    <span className="relative z-10 me-auto flex h-full min-h-[188px] w-[62%] flex-col justify-end gap-1 p-4 text-white">
                      <span className="text-[11px] font-bold" style={{ color: '#87C8CC' }}>
                        {isAr ? 'رصيد الذكاء الاصطناعي' : 'AI credit'}
                      </span>
                      <span className="text-lg font-black leading-snug">
                        {isAr ? 'اشحن رصيد الصور والرسائل' : 'Top up image and chat credit'}
                      </span>
                      <span className="text-xs text-white/90">
                        {priceText(Number(creditsAddon.price_sar), false, isAr)}
                      </span>
                      <span className="mt-2 inline-flex w-fit rounded-full bg-white px-3 py-1 text-[11px] font-black" style={{ color: '#132E4B' }}>
                        {creditsAddon.unlocked ? (isAr ? 'مفتوح' : 'Unlocked') : isAr ? 'اشترِ الآن' : 'Buy now'}
                      </span>
                    </span>
                  </button>
                ) : null}
                {whatsappAddon ? (
                  <button
                    type="button"
                    className="relative overflow-hidden rounded-2xl min-h-[188px] text-start cursor-pointer border-0 p-0"
                    onClick={() => openAddonBuy(whatsappAddon)}
                  >
                    <img
                      src="/images/appstore-banner-whatsapp.svg?v=20261218b"
                      alt=""
                      className={`absolute inset-0 h-full w-full object-cover ${isAr ? '' : 'scale-x-[-1]'}`}
                    />
                    <span
                      className={`absolute inset-0 ${isAr ? 'bg-gradient-to-l' : 'bg-gradient-to-r'} from-[#132E4B]/70 via-[#132E4B]/25 to-transparent`}
                    />
                    <span className="relative z-10 me-auto flex h-full min-h-[188px] w-[62%] flex-col justify-end gap-1 p-4 text-white">
                      <span className="text-[11px] font-bold" style={{ color: '#87C8CC' }}>
                        {isAr ? 'واتساب' : 'WhatsApp'}
                      </span>
                      <span className="text-lg font-black leading-snug">
                        {isAr ? 'تنبيهات الطلبات على واتساب' : 'WhatsApp order alerts'}
                      </span>
                      <span className="text-xs text-white/90">
                        {priceText(
                          Number(whatsappAddon.price_sar),
                          whatsappAddon.billing !== 'one_time',
                          isAr,
                        )}
                      </span>
                      <span className="mt-2 inline-flex w-fit rounded-full bg-white px-3 py-1 text-[11px] font-black" style={{ color: '#132E4B' }}>
                        {whatsappAddon.unlocked ? (isAr ? 'مفتوح' : 'Unlocked') : isAr ? 'اشترِ الآن' : 'Buy now'}
                      </span>
                    </span>
                  </button>
                ) : null}
              </div>

              <section className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="px-3 py-1.5 rounded-full text-[11px] font-bold cursor-pointer border"
                    style={{
                      borderColor: fieldFilter === 'all' ? 'var(--accent)' : 'var(--border)',
                      background: fieldFilter === 'all' ? 'var(--active-bg)' : 'var(--surface)',
                      color: fieldFilter === 'all' ? 'var(--active-fg)' : 'var(--text)',
                    }}
                    onClick={() => setFieldFilter('all')}
                  >
                    {isAr ? 'الكل' : 'All'}
                  </button>
                  {fieldChips.map((field) => (
                    <button
                      key={field}
                      type="button"
                      className="px-3 py-1.5 rounded-full text-[11px] font-bold cursor-pointer border"
                      style={{
                        borderColor: fieldFilter === field ? 'var(--accent)' : 'var(--border)',
                        background: fieldFilter === field ? 'var(--active-bg)' : 'var(--surface)',
                        color: fieldFilter === field ? 'var(--active-fg)' : 'var(--text)',
                      }}
                      onClick={() => setFieldFilter(field)}
                    >
                      {fieldLabel(field, isAr)}
                    </button>
                  ))}
                </div>

                {visibleAddons.length === 0 ? (
                  <p className="text-sm" style={{ color: 'var(--muted)' }}>
                    {isAr ? 'لا توجد سجلات' : 'No records found'}
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {visibleAddons.map((addon) => {
                      const unlocked = Boolean(addon.unlocked);
                      const monthly = addon.billing !== 'one_time';
                      const field = addonField(addon);
                      const categoryLabel = fieldLabel(field, isAr);
                      return (
                        <article
                          key={addon.id}
                          className="rounded-2xl border p-4 flex flex-col gap-3"
                          style={{
                            background: 'var(--surface)',
                            borderColor: 'var(--border)',
                            boxShadow: 'var(--card-shadow)',
                          }}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h3 className="font-bold text-sm" style={{ color: 'var(--text)' }}>
                                {isAr ? addon.name_ar : addon.name_en}
                              </h3>
                              {categoryLabel ? (
                                <span className="text-[10px] font-semibold" style={{ color: 'var(--accent)' }}>
                                  {categoryLabel}
                                </span>
                              ) : null}
                            </div>
                            <span className="text-sm font-black shrink-0" style={{ color: 'var(--text)' }}>
                              {priceText(Number(addon.price_sar), monthly, isAr)}
                            </span>
                          </div>
                          <p className="text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
                            {isAr ? addon.description_ar : addon.description_en}
                          </p>
                          {(addon.billing_periods || []).length > 0 ? (
                            <p className="text-[10px]" style={{ color: 'var(--muted)' }}>
                              {addon.billing_periods!
                                .map((bp) =>
                                  isAr
                                    ? `${bp.months === 1 ? '١ شهر' : bp.months === 6 ? '٦ أشهر' : '١٢ شهراً'}: ${bp.total_sar} ر.س`
                                    : `${bp.months} mo: ${bp.total_sar} SAR`,
                                )
                                .join(' · ')}
                            </p>
                          ) : null}
                          <div
                            className="flex items-center justify-between pt-2 border-t mt-auto"
                            style={{ borderColor: 'var(--border)' }}
                          >
                            <span
                              className="text-[11px] font-bold inline-flex items-center gap-1"
                              style={{ color: unlocked ? 'var(--accent)' : '#b45309' }}
                            >
                              {unlocked ? (
                                <Sparkles className="w-3.5 h-3.5" />
                              ) : (
                                <Lock className="w-3.5 h-3.5" />
                              )}
                              {unlocked ? (isAr ? 'مفتوح' : 'Unlocked') : isAr ? 'مقفل' : 'Locked'}
                            </span>
                            <button
                              type="button"
                              className="px-3 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer"
                              style={{ background: 'var(--active-bg)', color: 'var(--active-fg)' }}
                              onClick={() => openAddonBuy(addon)}
                            >
                              {unlocked ? (isAr ? 'مفتوح' : 'Unlocked') : isAr ? 'اشترِ الآن' : 'Buy now'}
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            </>
          )}

          <GlobalModal
            isOpen={Boolean(buyTarget)}
            onClose={() => setBuyTarget(null)}
            aria-label={isAr ? 'الشراء' : 'Purchase'}
            contentClassName="max-w-md w-[min(92vw,28rem)] rounded-2xl border p-4"
          >
            {buyTarget ? (
              <div className="space-y-4 p-1" style={{ color: 'var(--text)', background: 'var(--surface)' }}>
                <p className="text-sm font-black">{isAr ? 'الشراء' : 'Purchase'}</p>
                {buyTarget.kind === 'plans' ? (
                  <div className="space-y-2">
                    <p className="text-sm font-bold">{isAr ? 'اختر الاشتراك الشهري' : 'Choose a monthly plan'}</p>
                    {paidPlans.map((plan) => (
                      <button
                        key={plan.code}
                        type="button"
                        className="w-full rounded-xl border px-3 py-2 text-start cursor-pointer"
                        style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
                        onClick={() => setBuyTarget({ kind: 'plan', row: plan })}
                      >
                        <span className="block text-sm font-bold">
                          {isAr ? plan.name_ar || plan.name : plan.name}
                        </span>
                        <span className="block text-xs" style={{ color: 'var(--muted)' }}>
                          {priceText(Number(plan.price_sar), true, isAr)}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <>
                    <p className="text-sm font-bold">
                      {buyTarget.kind === 'addon'
                        ? isAr
                          ? buyTarget.row.name_ar
                          : buyTarget.row.name_en
                        : isAr
                          ? buyTarget.row.name_ar || buyTarget.row.name
                          : buyTarget.row.name}
                    </p>
                    <p className="text-xs" style={{ color: 'var(--muted)' }}>
                      {buyTarget.kind === 'addon'
                        ? isAr
                          ? `السعر: ${priceText(Number(buyTarget.row.price_sar), buyTarget.row.billing !== 'one_time', true)} — الدفع الحقيقي مطلوب. لا يوجد فتح فوري بدون دفع.`
                          : `Price: ${priceText(Number(buyTarget.row.price_sar), buyTarget.row.billing !== 'one_time', false)} — real payment required. No instant unlock.`
                        : isAr
                          ? `السعر: ${priceText(Number(buyTarget.row.price_sar), true, true)} — الدفع الحقيقي مطلوب. لا يوجد تفعيل فوري بدون دفع.`
                          : `Price: ${priceText(Number(buyTarget.row.price_sar), true, false)} — real payment required. No instant activation.`}
                    </p>
                  </>
                )}
                <div className="flex flex-wrap gap-2 justify-end">
                  <button
                    type="button"
                    className="px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer"
                    style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
                    onClick={() => setBuyTarget(null)}
                  >
                    {isAr ? 'إلغاء' : 'Cancel'}
                  </button>
                  {buyTarget.kind === 'plans' ? null : (
                    <button
                      type="button"
                      className="unity-btn-primary px-3 py-2 rounded-xl text-xs font-bold cursor-pointer"
                      onClick={() => {
                        toast(
                          isAr
                            ? 'الأسعار ظاهرة أولاً. ادفع الدفع الحقيقي ثم يفتح الماستر القفل.'
                            : 'Price is shown first. Complete real payment, then Master unlocks.',
                          'info',
                        );
                        setBuyTarget(null);
                      }}
                    >
                      {isAr ? 'متابعة الدفع الحقيقي' : 'Continue real payment'}
                    </button>
                  )}
                </div>
              </div>
            ) : null}
          </GlobalModal>
        </div>
      )}
    </div>
  );
};
