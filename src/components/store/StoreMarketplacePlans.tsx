import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Crown, Server, ShoppingBag } from 'lucide-react';
import { useTenant } from '../../context/TenantContext';
import { usePrefs } from '../../i18n/PrefsContext';
import { useToast } from '../common/ToastProvider';
import { apiFetch } from '../../api/client';

type Period = {
  months: number;
  discount_pct: number;
  total_sar: number;
  monthly_effective_sar: number;
};

type PlanRow = {
  code: string;
  name: string;
  name_ar?: string;
  price_sar: number | null;
  billing_periods?: Period[];
  includes_free_hosting_domain?: boolean;
  free_hosting_note_en?: string | null;
  free_hosting_note_ar?: string | null;
};

type StoreMarketplacePlansProps = {
  onOpenAppStore?: () => void;
};

/**
 * Store dashboard — subscription plans only. Add-on SAR prices live in App Store.
 */
export const StoreMarketplacePlans: React.FC<StoreMarketplacePlansProps> = ({ onOpenAppStore }) => {
  const { activeStore } = useTenant();
  const { locale } = usePrefs();
  const { toast } = useToast();
  const isAr = locale === 'ar';
  const [busy, setBusy] = useState(true);
  const [plans, setPlans] = useState<PlanRow[]>([]);
  const [inactivity, setInactivity] = useState<{
    status: string;
    days_inactive: number;
    next_action_en: string;
    next_action_ar: string;
  } | null>(null);
  const [slots, setSlots] = useState<number | null>(null);

  const load = useCallback(async () => {
    if (!activeStore?.id) return;
    setBusy(true);
    try {
      const res = await apiFetch<{
        plans?: PlanRow[];
        inactivity?: typeof inactivity;
        free_hosting_slots_remaining?: number;
        plan_code?: string;
      }>('/marketplace/addons', { storeId: activeStore.id });
      setPlans(
        Array.isArray(res.plans)
          ? res.plans.map((p) => {
              if (p.code !== 'premium' || Number(p.price_sar) !== 500) return p;
              const periods = (p.billing_periods || []).map((bp) => {
                const monthly = 600;
                const pct = Number(bp.discount_pct) || 0;
                const months = Number(bp.months) || 1;
                const total = Math.round(monthly * months * (1 - pct / 100));
                return { ...bp, total_sar: total, monthly_effective_sar: months > 0 ? Math.round((total / months) * 100) / 100 : monthly };
              });
              return { ...p, price_sar: 600, billing_periods: periods };
            })
          : [],
      );
      setInactivity(res.inactivity || null);
      setSlots(
        typeof res.free_hosting_slots_remaining === 'number'
          ? res.free_hosting_slots_remaining
          : null,
      );
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e), 'error');
    } finally {
      setBusy(false);
    }
  }, [activeStore?.id, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!activeStore) {
    return (
      <div className="p-6 text-sm" style={{ color: 'var(--muted)' }}>
        {isAr ? 'لا يوجد متجر نشط.' : 'No active store.'}
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-6xl mx-auto">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-lg font-black" style={{ color: 'var(--text)' }}>
            {isAr ? 'باقات الاشتراك' : 'Subscription plans'}
          </h1>
          <p className="text-xs mt-1" style={{ color: 'var(--muted)' }}>
            {isAr
              ? 'باقات المتجر فقط. أسعار الإضافات في متجر التطبيقات. ١ / ٦ / ١٢ شهراً مع خصم.'
              : 'Store subscription only. Add-on prices are in the App Store. 1 / 6 / 12 months with discounts.'}
          </p>
        </div>
        <button
          type="button"
          className="unity-btn-primary text-xs px-3 py-2 rounded-xl inline-flex items-center gap-1.5"
          onClick={() => void load()}
          disabled={busy}
        >
          <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
          {isAr ? 'تحديث' : 'Refresh'}
        </button>
      </div>

      {inactivity && inactivity.status !== 'ok' ? (
        <div
          className="rounded-2xl border px-4 py-3 text-sm"
          style={{
            borderColor: inactivity.status === 'terminate' ? '#f43f5e' : '#f59e0b',
            background: 'color-mix(in srgb, #f59e0b 10%, var(--surface))',
            color: 'var(--text)',
          }}
        >
          <strong>{isAr ? 'تنبيه عدم النشاط' : 'Inactivity alert'}</strong>
          <p className="text-xs mt-1" style={{ color: 'var(--muted)' }}>
            {isAr ? inactivity.next_action_ar : inactivity.next_action_en} (
            {inactivity.days_inactive} {isAr ? 'يوماً' : 'days'})
          </p>
        </div>
      ) : null}

      <section>
        <h2 className="text-sm font-black mb-3 flex items-center gap-2" style={{ color: 'var(--text)' }}>
          <Crown className="w-4 h-4" style={{ color: 'var(--accent)' }} />
          {isAr ? 'اشتراك المتجر' : 'Store subscription'}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
          {plans
            .filter((p) => ['starter', 'pro', 'premium', 'free'].includes(String(p.code)))
            .map((p) => {
              const title = isAr && p.name_ar ? p.name_ar : p.name;
              const active = String(activeStore.plan || '').toLowerCase() === p.code;
              return (
                <article
                  key={p.code}
                  className="rounded-2xl border p-4"
                  style={{
                    borderColor: active ? 'var(--accent)' : 'var(--border)',
                    background: 'var(--surface)',
                  }}
                >
                  <div className="text-sm font-black" style={{ color: 'var(--text)' }}>
                    {title}
                    {active ? (
                      <span className="ms-2 text-[10px] font-bold" style={{ color: 'var(--accent)' }}>
                        {isAr ? 'الحالي' : 'Current'}
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-2 text-2xl font-black" style={{ color: 'var(--text)' }}>
                    {p.price_sar == null ? '—' : p.price_sar}
                    <span className="text-xs font-bold ms-1" style={{ color: 'var(--muted)' }}>
                      {isAr ? 'ر.س / شهر' : 'SAR / mo'}
                    </span>
                  </div>
                  {(p.billing_periods || []).length > 0 ? (
                    <ul className="mt-2 space-y-1 text-[11px]" style={{ color: 'var(--muted)' }}>
                      {p.billing_periods!.map((bp) => (
                        <li key={bp.months}>
                          {bp.months === 1
                            ? isAr
                              ? '١ شهر'
                              : '1 mo'
                            : bp.months === 6
                              ? isAr
                                ? '٦ أشهر'
                                : '6 mo'
                              : isAr
                                ? '١٢ شهراً'
                                : '12 mo'}
                          : <strong style={{ color: 'var(--text)' }}>{bp.total_sar}</strong>{' '}
                          {isAr ? 'ر.س' : 'SAR'}
                          {bp.discount_pct > 0 ? ` (−${bp.discount_pct}%)` : ''}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  {p.includes_free_hosting_domain ? (
                    <p className="mt-2 text-[10px] font-semibold" style={{ color: 'var(--accent)' }}>
                      {isAr
                        ? p.free_hosting_note_ar || 'استضافة ونطاق مجاني لأول ٢٠ متجراً'
                        : p.free_hosting_note_en || 'Free hosting + domain for first 20 stores'}
                      {slots != null ? ` · ${slots}` : ''}
                    </p>
                  ) : null}
                </article>
              );
            })}
        </div>
      </section>

      <section
        className="rounded-2xl border p-4 flex gap-3 items-start"
        style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
      >
        <ShoppingBag className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-black" style={{ color: 'var(--text)' }}>
            {isAr ? 'أسعار الإضافات في متجر التطبيقات' : 'Add-on prices are in the App Store'}
          </h2>
          <p className="text-xs mt-1" style={{ color: 'var(--muted)' }}>
            {isAr
              ? 'وكلاء الذكاء والأتمتة والرصيد تظهر بأسعار الريال في متجر التطبيقات. الدفع ثم موافقة الماستر لفتح القفل.'
              : 'AI, automation, and credit add-ons show SAR prices in the App Store. Pay then Master unlocks.'}
          </p>
          {onOpenAppStore ? (
            <button
              type="button"
              className="unity-btn-primary text-xs px-3 py-2 rounded-xl mt-3"
              onClick={onOpenAppStore}
            >
              {isAr ? 'فتح متجر التطبيقات' : 'Open App Store'}
            </button>
          ) : null}
        </div>
      </section>

      <section
        className="rounded-2xl border p-4 flex gap-3 items-start"
        style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
      >
        <Server className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
        <div>
          <h2 className="text-sm font-black" style={{ color: 'var(--text)' }}>
            {isAr ? 'الاستضافة والنطاق من سوق' : 'Hosting & domain from Souq'}
          </h2>
          <p className="text-xs mt-1" style={{ color: 'var(--muted)' }}>
            {isAr
              ? 'اشترِ هوستنجر والنطاق من لوحة الإعدادات ← الاستضافة. الباقة المميزة (٦٠٠ ر.س): مجاناً لأول ٢٠ متجراً بعد موافقة الماستر.'
              : 'Buy Hostinger + domain under Settings → Hosting. Premium (600 SAR): free for first 20 stores after Master approval.'}
          </p>
        </div>
      </section>
    </div>
  );
};

export default StoreMarketplacePlans;
