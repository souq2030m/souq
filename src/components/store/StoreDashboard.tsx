import React, { Suspense, useCallback, useEffect, useMemo, useState, startTransition } from 'react';
import { useTenant } from '../../context/TenantContext';
import { usePrefs } from '../../i18n/PrefsContext';
import { AdminPageShell } from '../common/AdminPageHeader';
import { useToast } from '../common/ToastProvider';
import { StoreOverviewHeader } from './dashboard/StoreOverviewHeader';
import { SalesVsProfitChart, DailySalesProfitPoint } from './dashboard/SalesVsProfitChart';
import { MonthlySummaryCard } from './dashboard/MonthlySummaryCard';
import { RecentActivityCard } from './dashboard/RecentActivityCard';
import {
  filterOrdersByRange,
  getOrderDate,
  orderStatusGrowth,
  type DateRangeKey,
} from '../../utils/liveSeries';
import { isApiEnabled } from '../../api/client';
import {
  fetchDashboardHomeAnalytics,
  fetchStoreRecentActivitiesApi,
  type CustomerActivityRow,
  type DashboardHomeAnalytics,
} from '../../api/tenantApi';
import type { DayVisitPoint } from './dashboard/VisitsByDayChart';
import { trafficSourceChartColor } from './dashboard/chartPalette';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
import { SkeletonChart, SkeletonCard, SkeletonTable } from '../common/skeleton';
const CreateStoreOrderModal = lazyWithRetry(() =>
  import('./CreateStoreOrderModal').then((m) => ({ default: m.CreateStoreOrderModal })),
);
const VisitsByDayChart = lazyWithRetry(() =>
  import('./dashboard/VisitsByDayChart').then((m) => ({ default: m.VisitsByDayChart })),
);
const TopProductsCard = lazyWithRetry(() =>
  import('./dashboard/TopProductsCard').then((m) => ({ default: m.TopProductsCard })),
);
const TrafficSourcesCard = lazyWithRetry(() =>
  import('./dashboard/TrafficSourcesCard').then((m) => ({ default: m.TrafficSourcesCard })),
);
const DashboardOrdersTable = lazyWithRetry(() =>
  import('./DashboardOrdersTable').then((m) => ({ default: m.DashboardOrdersTable })),
);

interface StoreDashboardProps {
  onNavigateTab: (tab: string) => void;
  onCustomizeTheme?: () => void;
  onOpenThemeCustomizer?: (sectionId?: string) => void;
}

export const StoreDashboard: React.FC<StoreDashboardProps> = ({
  onNavigateTab,
  onCustomizeTheme,
  onOpenThemeCustomizer,
}) => {
  const {
    activeStore,
    currentCustomers,
    currentProducts,
    currentOrders,
    addOrder,
  } = useTenant();
  const { money, locale } = usePrefs();
  const isAr = locale === 'ar';
  const { toast } = useToast();

  const [dateRange, setDateRange] = useState<DateRangeKey>('month');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [isCreateOrderModalOpen, setIsCreateOrderModalOpen] = useState(false);
  const [homeAnalytics, setHomeAnalytics] = useState<DashboardHomeAnalytics | null>(null);
  const [storefrontActivities, setStorefrontActivities] = useState<CustomerActivityRow[]>([]);
  // Below-fold widgets mount after first paint — keeps Sales chart interactive immediately.
  const [showBelowFold, setShowBelowFold] = useState(false);
  // Sales + Estimated Profit privacy eyes — default closed (masked)
  const [salesMoneyVisible, setSalesMoneyVisible] = useState(false);
  const [profitMoneyVisible, setProfitMoneyVisible] = useState(false);

  useEffect(() => {
    const ric = (window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback;
    let idleId = 0;
    let timeoutId = 0;
    const reveal = () => startTransition(() => setShowBelowFold(true));
    if (typeof ric === 'function') {
      idleId = ric(reveal, { timeout: 800 });
    } else {
      timeoutId = window.setTimeout(reveal, 80);
    }
    return () => {
      if (idleId && typeof (window as Window & { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback === 'function') {
        (window as Window & { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback?.(idleId);
      }
      if (timeoutId) window.clearTimeout(timeoutId);
    };
  }, []);

  useEffect(() => {
    const storeId = activeStore?.id;
    if (!storeId || !isApiEnabled()) {
      setHomeAnalytics(null);
      setStorefrontActivities([]);
      return;
    }
    let cancelled = false;
    // Let sidebar + KPI shell paint first; analytics are non-blocking widgets.
    // Re-fetch when top date filter changes so Visits / Visits-by-Day match Sales/Orders.
    const run = () => {
      if (cancelled) return;
      void fetchDashboardHomeAnalytics(storeId, {
        range: dateRange,
        ...(dateRange === 'custom' && customFrom && customTo
          ? { from: customFrom, to: customTo }
          : {}),
      })
        .then((data) => {
          if (!cancelled) startTransition(() => setHomeAnalytics(data));
        })
        .catch(() => {
          if (!cancelled) setHomeAnalytics(null);
        });
      void fetchStoreRecentActivitiesApi(storeId, 16)
        .then((rows) => {
          if (!cancelled) startTransition(() => setStorefrontActivities(Array.isArray(rows) ? rows : []));
        })
        .catch(() => {
          if (!cancelled) setStorefrontActivities([]);
        });
    };
    const ric = (window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback;
    const idleId = typeof ric === 'function' ? ric(run, { timeout: 1800 }) : 0;
    const timeoutId = typeof ric === 'function' ? 0 : window.setTimeout(run, 200);
    return () => {
      cancelled = true;
      if (idleId && typeof (window as Window & { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback === 'function') {
        (window as Window & { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback?.(idleId);
      }
      if (timeoutId) window.clearTimeout(timeoutId);
    };
  }, [activeStore?.id, dateRange, customFrom, customTo]);

  // Dynamic analytics orders filtered by dateRange (top bar date pills)
  const analyticsOrders = useMemo(() => {
    return filterOrdersByRange(currentOrders, dateRange, customFrom, customTo);
  }, [currentOrders, dateRange, customFrom, customTo]);

  const liveRevenue = useMemo(() => {
    return analyticsOrders.reduce((s, o) => s + (Number(o.total) || 0), 0);
  }, [analyticsOrders]);

  // Real storefront event sessions only — never invent orders×N or trust seeded/local visitorsCount.
  const visitorsCount = useMemo(() => {
    const fromApi = homeAnalytics?.visitors_count;
    if (typeof fromApi === 'number' && Number.isFinite(fromApi)) {
      return Math.max(0, fromApi);
    }
    // Waiting for API / disconnected → genuine zero (zero-mock)
    return 0;
  }, [homeAnalytics?.visitors_count]);

  // Product cost map — Estimated Profit = sales − Σ(qty × cost_price). Never invent margin %.
  const productCostById = useMemo(() => {
    const map = new Map<string, number>();
    (currentProducts || []).forEach((p) => {
      if (!p?.id) return;
      if (typeof p.costPrice === 'number' && Number.isFinite(p.costPrice)) {
        map.set(String(p.id), Number(p.costPrice));
      }
    });
    return map;
  }, [currentProducts]);

  const resolveOrderCost = useCallback(
    (o: (typeof analyticsOrders)[number]): number | null => {
      const raw = o.cost as unknown;
      if (raw !== null && raw !== undefined && raw !== '') {
        const n = typeof raw === 'number' ? raw : Number(raw);
        if (Number.isFinite(n)) return n;
      }
      const items = o.items;
      if (!Array.isArray(items) || items.length === 0) return null;
      let cost = 0;
      let matched = 0;
      for (let i = 0; i < items.length; i++) {
        const it = items[i] as {
          productId?: string;
          id?: string;
          quantity?: number;
          costPrice?: number | null;
          cost_price?: number | null;
        };
        const pid = it.productId || it.id;
        const qty = Number(it.quantity) || 0;
        const lineRaw = it.costPrice ?? it.cost_price;
        if (lineRaw !== null && lineRaw !== undefined && lineRaw !== '') {
          const unit = typeof lineRaw === 'number' ? lineRaw : Number(lineRaw);
          if (Number.isFinite(unit)) {
            cost += unit * qty;
            matched += 1;
            continue;
          }
        }
        if (!pid) continue;
        const cp = productCostById.get(String(pid));
        if (typeof cp !== 'number') continue;
        cost += cp * qty;
        matched += 1;
      }
      return matched > 0 ? cost : null;
    },
    [productCostById],
  );

  // Profit = sales − cost for non-cancelled orders that have real cost_price / API cost.
  // Paid / partially paid preferred when payment_status is present; never invent margin.
  const estimatedProfit = useMemo(() => {
    const isCancelled = (o: (typeof analyticsOrders)[number]) => {
      const st = String(o.status || '').toLowerCase();
      return st === 'cancelled' || st === 'canceled' || st === 'refunded' || st === 'returned';
    };
    const payRank = (o: (typeof analyticsOrders)[number]) => {
      const p = String(o.paymentStatus || '').toLowerCase();
      if (p === 'paid' || p === 'completed' || p === 'success' || p === 'captured') return 2;
      if (p.includes('partial')) return 1;
      return 0;
    };
    let sum = 0;
    let any = false;
    let paidSum = 0;
    let paidAny = false;
    for (let i = 0; i < analyticsOrders.length; i++) {
      const o = analyticsOrders[i];
      if (isCancelled(o)) continue;
      const cost = resolveOrderCost(o);
      if (cost === null) continue;
      const profit = (Number(o.total) || 0) - cost;
      sum += profit;
      any = true;
      if (payRank(o) > 0) {
        paidSum += profit;
        paidAny = true;
      }
    }
    // When at least one paid/partial order has cost, KPI follows those (Owner: payment done).
    if (paidAny) return Math.round(paidSum);
    return any ? Math.round(sum) : 0;
  }, [analyticsOrders, resolveOrderCost]);

  // Daily points for Sales vs Estimated Profit chart calculated from real orders
  const salesProfitPoints = useMemo<DailySalesProfitPoint[]>(() => {
    if (analyticsOrders.length > 0) {
      const map = new Map<string, { sales: number; profit: number; hasCost: boolean }>();
      analyticsOrders.forEach((o) => {
        const d = o.date ? o.date.slice(0, 10) : 'Recent';
        const prev = map.get(d) || { sales: 0, profit: 0, hasCost: false };
        const total = Number(o.total) || 0;
        const cost = resolveOrderCost(o);
        prev.sales += total;
        if (cost !== null) {
          prev.profit += total - cost;
          prev.hasCost = true;
        }
        map.set(d, prev);
      });
      const pts = Array.from(map.entries())
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        .map(([date, row]) => ({
          date: date.length > 5 ? date.slice(5) : date,
          sales: row.sales,
          profit: row.hasCost ? Math.round(row.profit) : 0,
          isLabelPoint: true,
        }));
      // Cap bars — long ranges were janking SVG hover on the dashboard.
      return pts.length > 14 ? pts.slice(pts.length - 14) : pts;
    }
    return [];
  }, [analyticsOrders, resolveOrderCost]);

  const currentMonthDateRangeStr = useMemo(() => {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    const endDay = end.getDate();
    const monthName = now.toLocaleDateString(isAr ? 'ar-SA' : 'en-US', { month: 'long' });
    const year = now.getFullYear();

    if (isAr) {
      return `1 ${monthName} ${year} – ${endDay} ${monthName} ${year}`;
    }
    return `${monthName} 1, ${year} – ${monthName} ${endDay}, ${year}`;
  }, [isAr]);

  const selectedRangeLabel = useMemo(() => {
    if (dateRange === 'today') return isAr ? 'اليوم' : 'Today';
    if (dateRange === 'yesterday') return isAr ? 'أمس' : 'Yesterday';
    if (dateRange === 'week') return isAr ? 'آخر 7 أيام' : 'Last 7 Days';
    if (dateRange === 'all') return isAr ? 'كل الأوقات' : 'All Time';
    if (dateRange === 'custom' && customFrom && customTo) {
      const fmt = (raw: string) => {
        const d = new Date(raw.length === 16 ? `${raw}:00` : raw);
        if (Number.isNaN(d.getTime())) return raw;
        return d.toLocaleString(isAr ? 'ar-SA' : 'en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        });
      };
      return `${fmt(customFrom)} – ${fmt(customTo)}`;
    }
    if (dateRange === 'custom') return isAr ? 'تاريخ ووقت مخصص' : 'Custom Date & Time';
    return currentMonthDateRangeStr;
  }, [dateRange, isAr, currentMonthDateRangeStr, customFrom, customTo]);

  const visitsByDayPoints = useMemo<DayVisitPoint[]>(() => {
    return homeAnalytics?.visits_by_weekday?.length ? homeAnalytics.visits_by_weekday : [];
  }, [homeAnalytics?.visits_by_weekday]);

  const visitsGrowth = useMemo(() => {
    if (!homeAnalytics || homeAnalytics.visits_growth === undefined) return null;
    return homeAnalytics.visits_growth;
  }, [homeAnalytics]);

  // Traffic channels: real page_view sessions only — never invent from order source mix / min-1%
  const trafficChannels = useMemo<import('./dashboard/TrafficSourcesCard').TrafficChannel[]>(() => {
    const rows = homeAnalytics?.traffic_sources;
    if (!Array.isArray(rows) || rows.length === 0) return [];
    const allowed = new Set([
      'tiktok', 'snapchat', 'whatsapp', 'instagram', 'facebook', 'google',
      'bing', 'youtube', 'x', 'email', 'other', 'direct',
    ]);
    const mapped = rows
      .filter((r) => (Number(r.visits) || 0) > 0)
      .map((r, i) => {
        const name = r.name || 'Direct';
        const nameKey = name.toLowerCase();
        let icon = String(r.icon_type || 'other').toLowerCase();
        // Live Hostinger may still send icon_type=other + grey — infer from name
        if (!allowed.has(icon) || icon === 'other') {
          if (nameKey.includes('google')) icon = 'google';
          else if (nameKey.includes('whatsapp')) icon = 'whatsapp';
          else if (nameKey.includes('instagram')) icon = 'instagram';
          else if (nameKey.includes('tiktok')) icon = 'tiktok';
          else if (nameKey.includes('snap')) icon = 'snapchat';
          else if (nameKey.includes('facebook')) icon = 'facebook';
          else if (nameKey.includes('direct') || nameKey === '') icon = 'direct';
          else if (nameKey.includes('youtube')) icon = 'youtube';
          else if (nameKey.includes('email') || nameKey.includes('mail')) icon = 'email';
        }
        return {
          id: r.id || `src_${r.name}`,
          name,
          nameAr: r.name_ar || r.name || 'مباشر',
          visits: Math.max(0, Number(r.visits) || 0),
          percentage: Math.max(0, Number(r.percentage) || 0),
          // Same Visits-by-Day rainbow (reject stale API grey/teal)
          color: trafficSourceChartColor(name, i, typeof r.color === 'string' ? r.color : null),
          iconType: (allowed.has(icon) ? icon : 'other') as import('./dashboard/TrafficSourcesCard').TrafficChannel['iconType'],
        };
      });
    if (mapped.length === 0) return [];

    // Guard against stale API (max(1%) / naive round) so UI never shows 100%+1%
    const visitSum = mapped.reduce((s, r) => s + r.visits, 0);
    const pctSum = mapped.reduce((s, r) => s + r.percentage, 0);
    if (visitSum > 0 && (pctSum !== 100 || mapped.some((r) => r.percentage <= 0 && r.visits > 0))) {
      const floors = mapped.map((r) => {
        const exact = (r.visits / visitSum) * 100;
        return { floor: Math.floor(exact), frac: exact - Math.floor(exact) };
      });
      let remaining = 100 - floors.reduce((s, f) => s + f.floor, 0);
      const order = floors
        .map((f, i) => ({ i, frac: f.frac }))
        .sort((a, b) => b.frac - a.frac);
      for (const { i } of order) {
        if (remaining <= 0) break;
        floors[i].floor += 1;
        remaining -= 1;
      }
      floors.forEach((f, i) => {
        mapped[i].percentage = f.floor;
      });
    }

    return mapped
      .filter((r) => r.percentage > 0)
      .map(({ visits: _visits, ...ch }) => ch);
  }, [homeAnalytics?.traffic_sources]);

  // Live product sales qty — prefer API sales_by_product (lean orders omit items)
  const salesByProductId = useMemo(() => {
    const fromApi = homeAnalytics?.sales_by_product;
    if (fromApi && typeof fromApi === 'object' && Object.keys(fromApi).length > 0) {
      const map: Record<string, number> = {};
      Object.entries(fromApi).forEach(([id, units]) => {
        const n = Number(units);
        if (id && Number.isFinite(n) && n > 0) map[String(id)] = n;
      });
      if (Object.keys(map).length > 0) return map;
    }
    const map: Record<string, number> = {};
    const source = analyticsOrders.length > 0 ? analyticsOrders : (currentOrders || []).slice(0, 80);
    for (let i = 0; i < source.length; i++) {
      const items = source[i].items || [];
      for (let j = 0; j < items.length; j++) {
        const id = items[j].productId || items[j].id;
        if (!id) continue;
        map[String(id)] = (map[String(id)] || 0) + (Number(items[j].quantity) || 0);
      }
    }
    return map;
  }, [homeAnalytics?.sales_by_product, analyticsOrders, currentOrders]);

  const activityOrders = useMemo(
    () => (currentOrders || []).slice(0, 40),
    [currentOrders],
  );
  const tableOrders = useMemo(
    () => (analyticsOrders.length > 0 ? analyticsOrders : currentOrders || []).slice(0, 120),
    [analyticsOrders, currentOrders],
  );
  const goTab = useCallback((tab: string) => onNavigateTab(tab), [onNavigateTab]);

  // Real period growth comparisons (Zero fake dummy percentages)
  const { salesGrowth, ordersGrowth } = useMemo(() => {
    if (!currentOrders || currentOrders.length === 0) {
      return { salesGrowth: 0, ordersGrowth: 0 };
    }

    const now = Date.now();
    const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
    const sixtyDaysMs = 60 * 24 * 60 * 60 * 1000;

    let currentSales = 0;
    let prevSales = 0;

    currentOrders.forEach((o) => {
      const d = getOrderDate(o);
      if (!d) return;
      const age = now - d.getTime();
      if (Number.isNaN(age) || age < 0) return;
      const val = Number(o.total) || 0;

      if (age < thirtyDaysMs) currentSales += val;
      else if (age < sixtyDaysMs) prevSales += val;
    });

    const sGrowth =
      prevSales > 0
        ? Math.round(((currentSales - prevSales) / prevSales) * 100)
        : currentSales > 0
          ? null
          : 0;
    const oGrowth = orderStatusGrowth(currentOrders);
    const ordersGrowthVal =
      oGrowth.previous > 0 ? oGrowth.pct : oGrowth.current > 0 ? null : 0;

    return { salesGrowth: sGrowth, ordersGrowth: ordersGrowthVal };
  }, [currentOrders]);

  return (
    /* BAQI A3: no Home notifications card · section borders off · equal-height rows */
    <AdminPageShell className="pb-12 space-y-5" data-home-dashboard="1">
      {/* ── Top Overview Header ── */}
      <StoreOverviewHeader
        storeName={(isAr ? activeStore.nameAr : activeStore.nameEn) || activeStore.name}
        selectedRangeLabel={selectedRangeLabel}
        activeRangeKey={dateRange}
        onSelectRange={(k) => setDateRange(k as DateRangeKey)}
        customFrom={customFrom}
        customTo={customTo}
        onCustomRangeChange={(from, to) => {
          setCustomFrom(from);
          setCustomTo(to);
          setDateRange('custom');
        }}
      />

      {/* ── Main grid — equal-height stretch (no Notifications card on Home) ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-4 lg:gap-5 items-stretch min-w-0">
        {/* ════ LEFT MAIN SECTION (8 COLS from laptop lg+) ════ */}
        <div className="lg:col-span-8 space-y-3 sm:space-y-4 lg:space-y-5 min-w-0 h-full flex flex-col">
          {/* Row 1: Sales vs Estimated Profit + Monthly Summary */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4 lg:gap-5 items-stretch min-w-0 flex-1">
            <div className="min-w-0 h-full flex">
              <SalesVsProfitChart
                data={salesProfitPoints}
                liveOrdersTotal={liveRevenue}
                salesVisible={salesMoneyVisible}
                onSalesVisibleChange={setSalesMoneyVisible}
                profitVisible={profitMoneyVisible}
                onProfitVisibleChange={setProfitMoneyVisible}
              />
            </div>
            <div className="min-w-0 h-full flex">
              <MonthlySummaryCard
                monthName={selectedRangeLabel}
                salesValue={liveRevenue}
                visitsValue={visitorsCount}
                profitValue={estimatedProfit}
                ordersValue={analyticsOrders.length}
                salesGrowth={salesGrowth}
                visitsGrowth={visitsGrowth}
                profitGrowth={estimatedProfit > 0 ? salesGrowth : null}
                ordersGrowth={ordersGrowth}
                onViewReports={() => goTab('reports')}
                salesVisible={salesMoneyVisible}
                onSalesVisibleChange={setSalesMoneyVisible}
                profitVisible={profitMoneyVisible}
                onProfitVisibleChange={setProfitMoneyVisible}
              />
            </div>
          </div>

          {/* Row 2: Visits by Day — full width (Visitors by Age removed per Owner) */}
          {showBelowFold && (
            <div className="min-w-0 flex-1 h-full flex">
              <Suspense fallback={<SkeletonChart type="area" height="260px" hasHeader={true} hasLegend={false} />}>
                <VisitsByDayChart data={visitsByDayPoints} />
              </Suspense>
            </div>
          )}

        </div>

        {/* ════ RIGHT RAIL — Recent Activity (live store activity only; not notifications) ════ */}
        <div className="lg:col-span-4 min-w-0 h-full flex flex-col">
          <RecentActivityCard
            orders={activityOrders}
            customers={currentCustomers}
            products={currentProducts}
            storefrontActivities={storefrontActivities}
            onViewAll={() => goTab('notifications')}
            onNavigateOrder={(_id, type) => {
              // Abandoned / cart signals → Abandoned Carts (follow-up messaging)
              if (type === 'abandoned' || type === 'cart' || type === 'checkout') {
                goTab('abandoned-carts');
                return;
              }
              if (type === 'register') {
                goTab('customers');
                return;
              }
              goTab('orders');
            }}
          />
        </div>
      </div>

      {/* Row: Top Products + Traffic — equal height pair */}
      {showBelowFold && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4 lg:gap-5 items-stretch min-w-0">
          <div className="min-w-0 h-full flex">
            <Suspense fallback={<SkeletonCard hasHeader={true} lines={4} />}>
              <TopProductsCard
                products={currentProducts}
                salesByProductId={salesByProductId}
                salesByProductRows={homeAnalytics?.sales_by_product_rows}
                onViewAll={() => goTab('products')}
                onSelectProduct={() => goTab('products')}
              />
            </Suspense>
          </div>
          <div className="min-w-0 h-full flex">
            <Suspense fallback={<SkeletonCard hasHeader={true} lines={4} />}>
              <TrafficSourcesCard
                totalVisits={visitorsCount}
                growthPercentage={typeof visitsGrowth === 'number' ? visitsGrowth : 0}
                channels={trafficChannels}
                onViewAll={() => goTab('analytics')}
              />
            </Suspense>
          </div>
        </div>
      )}

      {/* ── Embedded Orders Table (lazy + capped rows) — real store orders only ── */}
      {showBelowFold && (
        <div className="pt-2 store-home-orders min-w-0">
          <Suspense fallback={<SkeletonTable rows={4} columns={5} hasToolbar={false} hasPagination={false} />}>
            <DashboardOrdersTable
              orders={tableOrders}
              onNavigateTab={goTab}
              onOpenCreateOrder={() => setIsCreateOrderModalOpen(true)}
            />
          </Suspense>
        </div>
      )}

      {/* ── Create Order Modal (lazy — keep dashboard chunk light) ── */}
      {isCreateOrderModalOpen && (
        <Suspense fallback={null}>
          <CreateStoreOrderModal
            isOpen={isCreateOrderModalOpen}
            storeId={activeStore.id}
            storeName={activeStore.name}
            products={currentProducts}
            onClose={() => setIsCreateOrderModalOpen(false)}
            onCreate={async (orderData) => {
              try {
                await addOrder(orderData as any, activeStore.id);
                toast(
                  isAr
                    ? 'تم إنشاء الطلب الجديد وإضافته بنجاح إلى قاعدة البيانات!'
                    : 'New order created and saved to database successfully!',
                  'success',
                );
                setIsCreateOrderModalOpen(false);
              } catch (err) {
                toast(
                  isAr ? 'حدث خطأ أثناء حفظ الطلب' : 'Failed to save new order',
                  'error',
                );
              }
            }}
          />
        </Suspense>
      )}
    </AdminPageShell>
  );
};
