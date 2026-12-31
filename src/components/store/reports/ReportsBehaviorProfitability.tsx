import React, { useState, useEffect, useMemo } from 'react';
import { useTenant } from '../../../context/TenantContext';
import { usePrefs } from '../../../i18n/PrefsContext';
import { fetchBehaviorAnalyticsReportsApi } from '../../../api/tenantApi';
import { ReportsEmptyState } from './ReportsEmptyState';
import type { ReportTabKey } from './ReportsNavHeader';
import {
  MousePointerClick,
  DollarSign,
  TrendingUp,
  TrendingDown,
  Eye,
  Smartphone,
  Monitor,
  Tablet,
  Clock,
  Layers,
  Sparkles,
  PieChart,
  ShieldCheck,
  Percent,
  ArrowRight,
} from 'lucide-react';

interface ReportsBehaviorProfitabilityProps {
  dateRange: string;
  comparisonPeriod: string;
  onNavigateToTab: (tab: ReportTabKey) => void;
}

export const ReportsBehaviorProfitability: React.FC<ReportsBehaviorProfitabilityProps> = ({
  dateRange,
  comparisonPeriod,
  onNavigateToTab,
}) => {
  const { activeStore, allOrders } = useTenant();
  const { money, locale, dir } = usePrefs();
  const isAr = locale === 'ar';

  const [activeSection, setActiveSection] = useState<'behavior' | 'profitability'>('behavior');
  const [isLoading, setIsLoading] = useState(false);
  const [apiData, setApiData] = useState<any>(null);
  const loadData = async () => {
    if (!activeStore?.id) return;
    setIsLoading(true);
    try {
      const res = await fetchBehaviorAnalyticsReportsApi(activeStore.id, { range: dateRange });
      if (res && res.behavior_kpis) {
        setApiData(res);
      }
    } catch (e) {
      console.error('Failed to load behavior analytics:', e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [activeStore?.id, dateRange]);

  const storeOrders = useMemo(() => {
    if (!activeStore?.id) return [];
    if (Array.isArray(allOrders)) return allOrders.filter((o: any) => o.storeId === activeStore.id);
    return (allOrders && allOrders[activeStore.id]) || [];
  }, [allOrders, activeStore?.id]);

  const rawTotalRevenue = storeOrders.reduce((sum, o) => sum + (o.total || 0), 0);
  const rawTotalOrders = storeOrders.length;

  const bKpis = apiData?.behavior_kpis;
  const devices = apiData?.device_breakdown || [];
  const profit = apiData?.profitability;

  if (rawTotalOrders === 0 && rawTotalRevenue === 0 && !isLoading) {
    return (
      <div className="space-y-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center">
              <MousePointerClick className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 dark:text-white">
                {isAr ? 'تحليلات السلوك والربحية' : 'Behavior Analytics & Profitability'}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isAr ? 'سلوك الزوار والأرباح تظهر عندما تتوفر بيانات حقيقية' : 'Visitor behavior and profit appear when real data exists'}
              </p>
            </div>
          </div>
        </div>
        <ReportsEmptyState
          title={isAr ? 'لا توجد بيانات سلوك أو تكاليف مسجلة' : 'No Behavior or Profitability Data'}
          description={
            isAr
              ? 'لم يتم تسجيل زيارات أو طلبات لحساب التكاليف وهوامش الربح في هذه الفترة.'
              : 'No completed orders or active sessions recorded for this period yet.'
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-6 text-slate-800 dark:text-slate-100" dir={dir}>
      {/* ── Sub-navigation Header Bar ── */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center">
              <MousePointerClick className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                  {isAr ? 'تحليلات السلوك والربحية' : 'Behavior Analytics & Profitability'}
                </h1>
                <span className="px-2 py-0.5 text-[10px] font-semibold bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-300 rounded-full border border-blue-200 dark:border-blue-800">
                  {isAr ? 'بانتظار الربط' : 'Waiting to connect'}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isAr
                  ? 'سلوك الزوار والأرباح والتكاليف المحفوظة'
                  : 'Visitor behavior and saved profit and cost breakdown'}
              </p>
            </div>
          </div>

          {/* Section Toggle */}
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-xs font-semibold">
            <button
              onClick={() => setActiveSection('behavior')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                activeSection === 'behavior'
                  ? 'bg-purple-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {isAr ? 'تحليلات السلوك' : 'Behavior'}
            </button>
            <button
              onClick={() => setActiveSection('profitability')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                activeSection === 'profitability'
                  ? 'bg-purple-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {isAr ? 'الربحية والتكاليف' : 'Profitability & Costs'}
            </button>
          </div>
        </div>
      </div>

      {activeSection === 'behavior' ? (
        <>
          {/* ── Behavior KPIs ── */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">{isAr ? 'إجمالي الجلسات' : 'Total Sessions'}</span>
              <div className="text-2xl font-black text-slate-900 dark:text-white mt-2">
                {(bKpis?.total_sessions ?? 0).toLocaleString()}
              </div>
              <span className="text-[11px] text-slate-400 font-bold mt-1 inline-block">
                {bKpis?.sessions_growth || (isAr ? 'بانتظار البيانات' : 'Waiting for data')}
              </span>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">{isAr ? 'الجلسات المتفاعلة' : 'Engaged Sessions'}</span>
              <div className="text-2xl font-black text-slate-900 dark:text-white mt-2">
                {(bKpis?.engaged_sessions ?? 0).toLocaleString()}
              </div>
              <span className="text-[11px] text-slate-400 font-bold mt-1 inline-block">
                {isAr ? 'بانتظار البيانات' : 'Waiting for data'}
              </span>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">{isAr ? 'متوسط مدة الجلسة' : 'Avg Session Duration'}</span>
              <div className="text-2xl font-black text-slate-900 dark:text-white mt-2">
                {bKpis?.avg_duration || '—'}
              </div>
              <span className="text-[11px] text-slate-400 font-bold mt-1 inline-block">
                {isAr ? 'بانتظار البيانات' : 'Waiting for data'}
              </span>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">{isAr ? 'معدل الارتداد' : 'Bounce Rate'}</span>
              <div className="text-2xl font-black text-slate-900 dark:text-white mt-2">
                {bKpis?.bounce_rate || '—'}
              </div>
              <span className="text-[11px] text-slate-400 font-bold mt-1 inline-block">
                {isAr ? 'بانتظار البيانات' : 'Waiting for data'}
              </span>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">{isAr ? 'صفحات في الجلسة' : 'Pages / Session'}</span>
              <div className="text-2xl font-black text-slate-900 dark:text-white mt-2">
                {bKpis?.pages_per_session || '—'}
              </div>
              <span className="text-[11px] text-slate-400 font-bold mt-1 inline-block">
                {isAr ? 'بانتظار البيانات' : 'Waiting for data'}
              </span>
            </div>
          </div>

          {/* Device Breakdown */}
          <div className="grid grid-cols-1 gap-6">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {isAr ? 'توزيع الأجهزة' : 'Device Breakdown'}
                  </h3>
                  <Smartphone className="w-4 h-4 text-slate-400" />
                </div>

                <div className="mt-4 space-y-4">
                  {devices.map((dev: any, idx: number) => (
                    <div key={idx} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2">
                          {dev.device === 'Mobile' ? (
                            <Smartphone className="w-4 h-4 text-purple-600" />
                          ) : dev.device === 'Desktop' ? (
                            <Monitor className="w-4 h-4 text-blue-500" />
                          ) : (
                            <Tablet className="w-4 h-4 text-emerald-500" />
                          )}
                          <span className="font-medium text-slate-700 dark:text-slate-300">
                            {isAr ? dev.device_ar || dev.device : dev.device}
                          </span>
                        </div>
                        <span className="font-bold text-slate-900 dark:text-white">
                          {dev.sessions?.toLocaleString()} ({dev.percentage}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          style={{ width: `${dev.percentage}%`, backgroundColor: dev.color }}
                          className="h-full rounded-full"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-3 bg-purple-50/60 dark:bg-purple-950/20 border border-purple-100 dark:border-purple-900/40 rounded-xl mt-4">
                <p className="text-[11px] text-purple-900 dark:text-purple-200 leading-relaxed">
                  {isAr
                    ? 'بانتظار بيانات الأجهزة الحقيقية من التحليلات — لا نسب وهمية.'
                    : 'Waiting for real device analytics — no invented mobile percentages.'}
                </p>
              </div>
            </div>
          </div>
        </>
      ) : (
        <>
          {/* ── Profitability & Costs View ── */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">{isAr ? 'إجمالي المبيعات' : 'Gross Revenue'}</span>
              <div className="text-2xl font-black text-slate-900 dark:text-white mt-2">
                {money(profit?.total_revenue || 0)}
              </div>
              <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-bold mt-1 inline-block">Actual Sales</span>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">{isAr ? 'إجمالي التكاليف' : 'Total Costs'}</span>
              <div className="text-2xl font-black text-rose-600 dark:text-rose-400 mt-2">
                {money(profit?.total_costs || 0)}
              </div>
              <span className="text-[11px] text-slate-400 mt-1 inline-block">COGS + Ads + Ship</span>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">{isAr ? 'صافي الربح التقديري' : 'Net Profit (Est.)'}</span>
              <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-2">
                {money(profit?.net_profit || 0)}
              </div>
              <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-bold mt-1 inline-block">Profitable</span>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">{isAr ? 'هامش الربح الصافي' : 'Net Margin'}</span>
              <div className="text-2xl font-black text-purple-600 dark:text-purple-400 mt-2">
                {profit?.profit_margin || '0%'}
              </div>
              <span className="text-[11px] text-purple-600 dark:text-purple-400 font-bold mt-1 inline-block">
                {profit?.profit_margin ? 'Healthy' : '—'}
              </span>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">{isAr ? 'متوسط تكلفة الطلب' : 'Cost per Order'}</span>
              <div className="text-2xl font-black text-slate-900 dark:text-white mt-2">
                {money(profit?.cost_per_order || 0)}
              </div>
              <span className="text-[11px] text-slate-400 mt-1 inline-block">
                {profit?.cost_per_order ? 'All allocated costs' : '—'}
              </span>
            </div>
          </div>

          {/* Cost Breakdown & Profit Bands */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white pb-3 border-b border-slate-100 dark:border-slate-800">
                {isAr ? 'تفصيل التكاليف التشغيلية' : 'Operating Cost Breakdown'}
              </h3>
              <div className="mt-4 space-y-3.5">
                {(profit?.cost_breakdown || []).map((c: any, idx: number) => (
                  <div key={idx} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-700 dark:text-slate-300 font-medium">
                        {isAr ? c.category_ar || c.category : c.category}
                      </span>
                      <span className="font-bold text-slate-900 dark:text-white">
                        {money(c.amount)} ({c.pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        style={{ width: `${c.pct}%`, backgroundColor: c.color }}
                        className="h-full rounded-full"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white pb-3 border-b border-slate-100 dark:border-slate-800">
                {isAr ? 'توزيع ربحية الطلبات' : 'Order Profitability Distribution'}
              </h3>
              <div className="mt-4 space-y-3">
                {(profit?.profit_bands || []).map((b: any, idx: number) => (
                  <div key={idx} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {isAr ? b.band_ar || b.band : b.band}
                    </span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {b.count} orders ({b.pct}%)
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
