import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Crosshair,
  Loader2,
  Search,
  Sparkles,
  Target,
  TrendingUp,
  Wand2,
  Wrench,
} from 'lucide-react';
import type { GrowthHealth, GrowthKpis, GrowthRecommendation } from '../../../services/storeGrowthAdvisorApi';
import {
  bodyOf,
  cardClass,
  formatSar,
  hasMerchantServices,
  healthGradeLabel,
  severityOf,
  benefitOf,
  titleOf,
  type GrowthAdvisorView,
} from './shared';

export interface GrowthHomeViewProps {
  isAr: boolean;
  loading: boolean;
  analyzing: boolean;
  loadError: boolean;
  health: GrowthHealth | null;
  kpis: GrowthKpis | null;
  openSignals: GrowthRecommendation[];
  completedCount: number;
  onAnalyze: () => void;
  onNavigate: (view: GrowthAdvisorView, rec?: GrowthRecommendation) => void;
  onRetry: () => void;
}

export const GrowthHomeView: React.FC<GrowthHomeViewProps> = ({
  isAr,
  loading,
  analyzing,
  loadError,
  health,
  kpis,
  openSignals,
  completedCount,
  onAnalyze,
  onNavigate,
  onRetry,
}) => {
  const score = health?.score ?? 0;
  const critical = openSignals.filter((r) => severityOf(r) === 'critical');
  const improvements = openSignals.filter((r) => severityOf(r) === 'attention');
  const growth = openSignals.filter((r) => severityOf(r) === 'opportunity');
  const merchant = openSignals.filter((r) => hasMerchantServices(r));
  const topRec = openSignals[0] || null;
  const priorities = openSignals.slice(0, 3);

  const steps = isAr
    ? [
        { icon: Search, t: 'حلّل متجرك' },
        { icon: Target, t: 'اكتشف الفرص' },
        { icon: Sparkles, t: 'اقترح الحلول' },
        { icon: CheckCircle2, t: 'نفّذ بعد الموافقة' },
      ]
    : [
        { icon: Search, t: 'Analyze Your Store' },
        { icon: Target, t: 'Discover Opportunities' },
        { icon: Sparkles, t: 'Recommend Solutions' },
        { icon: CheckCircle2, t: 'Execute with Approval' },
      ];

  if (loadError && !loading && !analyzing) {
    return (
      <div className={`${cardClass} px-5 py-10 text-center`}>
        <p className="text-sm font-bold text-[color:var(--text)]">
          {isAr ? 'تعذر قراءة بيانات هذا المتجر الآن' : 'Could not read this store data right now'}
        </p>
        <button type="button" onClick={onRetry} className="unity-btn-primary mt-4 rounded-xl px-4 py-2.5 text-xs font-bold">
          {isAr ? 'إعادة المحاولة' : 'Try again'}
        </button>
      </div>
    );
  }

  if (loading || analyzing) {
    return (
      <div className={`${cardClass} flex flex-col items-center justify-center gap-3 py-24`}>
        <Loader2 className="h-9 w-9 animate-spin text-[color:var(--accent)]" />
        <p className="text-sm font-bold text-[color:var(--text)]">
          {isAr ? 'الذكاء يقرأ بيانات متجرك…' : 'AI is reading your store data…'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Hero */}
      <section className={`${cardClass} overflow-hidden p-5 sm:p-6`}>
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 flex-1 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-black tracking-tight text-[color:var(--text)] sm:text-3xl">
                {isAr ? 'مستشار نمو المتجر' : 'AI Store Consultant'}
              </h1>
              <span
                className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-black text-white"
                style={{ background: 'var(--portal-cta)' }}
              >
                {isAr ? 'ذكي' : 'AI'}
              </span>
            </div>
            <p className="max-w-xl text-sm text-[color:var(--muted)]">
              {isAr
                ? 'مستشارك الذكي لتحليل المتجر وحل المشكلات وتنمية المبيعات — بيانات حقيقية فقط.'
                : 'Your intelligent store advisor to analyze, solve issues, and grow your sales.'}
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              {steps.map((s) => (
                <button
                  key={s.t}
                  type="button"
                  onClick={() => {
                    if (s.icon === Search) onAnalyze();
                    else onNavigate('opportunities');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[color:var(--border)] bg-[color:var(--surface)] px-3 py-1.5 text-[11px] font-bold text-[color:var(--text)] transition hover:border-[color:var(--accent)]"
                >
                  <s.icon className="h-3.5 w-3.5 text-[color:var(--accent)]" />
                  {s.t}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onAnalyze}
              disabled={analyzing}
              className="unity-btn-primary mt-1 inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold disabled:opacity-50"
            >
              {analyzing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5" />}
              {isAr ? 'تحليل المتجر الآن' : 'Analyze store now'}
            </button>
          </div>

          {/* Health score */}
          <div className={`${cardClass} w-full shrink-0 p-4 sm:w-[200px]`}>
            <div className="mb-2 text-[11px] font-bold text-[color:var(--muted)]">
              {isAr ? 'صحة المتجر' : 'Store Health Score'}
            </div>
            <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-full border-[6px] border-[color:var(--accent)]">
              <div className="text-center">
                <div className="text-2xl font-black text-[color:var(--text)]">{health ? score : '—'}</div>
                <div className="text-[10px] font-bold text-[color:var(--muted)]">/100</div>
              </div>
            </div>
            <div className="mt-2 flex items-center justify-center gap-1 text-xs font-bold text-emerald-600">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {health ? healthGradeLabel(score, isAr) : isAr ? 'بانتظار البيانات' : 'Waiting for Data'}
            </div>
            <button
              type="button"
              onClick={() => onNavigate('opportunities')}
              className="mt-2 flex w-full items-center justify-center gap-1 text-[11px] font-bold text-[color:var(--accent)]"
            >
              {isAr ? 'عرض التفاصيل' : 'View Details'}
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>
        </div>
      </section>

      {/* KPI row — real store commerce only */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          {
            label: isAr ? 'المبيعات (30 يوماً)' : 'Sales (30d)',
            value: kpis ? formatSar(kpis.sales_sar, isAr) : '—',
            icon: TrendingUp,
          },
          {
            label: isAr ? 'الطلبات (30 يوماً)' : 'Orders (30d)',
            value: kpis ? String(kpis.orders) : '—',
            icon: Target,
          },
          {
            label: isAr ? 'معدل الترك' : 'Abandonment',
            value: kpis ? `${kpis.abandonment_rate_pct.toFixed(1)}%` : '—',
            icon: Crosshair,
          },
          {
            label: isAr ? 'متوسط الطلب' : 'Avg. Order Value',
            value: kpis ? formatSar(kpis.avg_order_value_sar, isAr) : '—',
            icon: Sparkles,
          },
        ].map((k) => (
          <div key={k.label} className={`${cardClass} p-4`}>
            <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-xl" style={{ background: 'color-mix(in srgb, var(--accent) 14%, transparent)' }}>
              <k.icon className="h-4 w-4 text-[color:var(--accent)]" />
            </div>
            <div className="text-[11px] font-bold text-[color:var(--muted)]">{k.label}</div>
            <div className="mt-1 text-lg font-black text-[color:var(--text)]">{k.value}</div>
          </div>
        ))}
      </div>

      {/* Middle 3-col */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className={`${cardClass} p-4`}>
          <h2 className="mb-3 text-sm font-black text-[color:var(--text)]">
            {isAr ? 'ما يحتاج انتباهك؟' : 'What Needs Your Attention?'}
          </h2>
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => onNavigate('opportunities')}
              className="flex w-full items-center gap-3 rounded-xl bg-rose-50 px-3 py-3 text-start dark:bg-rose-950/30"
            >
              <AlertTriangle className="h-5 w-5 shrink-0 text-rose-600" />
              <div>
                <div className="text-sm font-black text-rose-800 dark:text-rose-200">
                  {critical.length} {isAr ? 'مشكلات حرجة' : 'Critical Issues'}
                </div>
                <div className="text-[10px] text-rose-600/80">{isAr ? 'تحتاج إجراء فوري' : 'Needs immediate action'}</div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('opportunities')}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-start"
              style={{ background: 'color-mix(in srgb, var(--accent) 12%, transparent)' }}
            >
              <Wrench className="h-5 w-5 shrink-0 text-[color:var(--accent)]" />
              <div>
                <div className="text-sm font-black text-[color:var(--text)]">
                  {improvements.length} {isAr ? 'تحسينات' : 'Improvements'}
                </div>
                <div className="text-[10px] text-[color:var(--muted)]">{isAr ? 'حسّن الأداء' : 'Optimize performance'}</div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('opportunities')}
              className="flex w-full items-center gap-3 rounded-xl bg-emerald-50 px-3 py-3 text-start dark:bg-emerald-950/30"
            >
              <TrendingUp className="h-5 w-5 shrink-0 text-emerald-600" />
              <div>
                <div className="text-sm font-black text-emerald-800 dark:text-emerald-200">
                  {growth.length} {isAr ? 'فرص نمو' : 'Growth Opportunities'}
                </div>
                <div className="text-[10px] text-emerald-700/80">{isAr ? 'زد المبيعات' : 'Increase sales'}</div>
              </div>
            </button>
            {merchant.length > 0 && (
              <div className="rounded-xl border border-[color:var(--border)] px-3 py-2 text-[11px] font-bold text-[color:var(--muted)]">
                {merchant.length} {isAr ? 'تحتاج خدمات التاجر' : 'Needs Merchant Services'}
              </div>
            )}
          </div>
        </div>

        <div className={`${cardClass} relative overflow-hidden p-4`}>
          <span className="absolute end-3 top-3 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-black text-rose-700">
            {isAr ? 'أولوية عالية' : 'High Priority'}
          </span>
          <h2 className="mb-1 text-sm font-black text-[color:var(--text)]">
            {isAr ? 'أهم توصية' : 'Top Recommendation'}
          </h2>
          {topRec ? (
            <>
              <h3 className="mt-3 text-base font-black text-[color:var(--text)]">{titleOf(topRec, isAr)}</h3>
              <p className="mt-1 line-clamp-3 text-xs text-[color:var(--muted)]">{bodyOf(topRec, isAr)}</p>
              <div className="mt-3 flex flex-wrap gap-3 text-[10px] font-bold text-[color:var(--muted)]">
                <span>{isAr ? 'الأثر المتوقع' : 'Expected Impact'}: {benefitOf(topRec, isAr)}</span>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('opportunity_detail', topRec)}
                className="unity-btn-primary mt-4 w-full rounded-xl px-3 py-2.5 text-xs font-bold"
              >
                {isAr ? 'عرض التفاصيل والحلول' : 'View Details & Solutions'}
              </button>
            </>
          ) : (
            <p className="mt-6 text-center text-xs text-[color:var(--muted)]">
              {isAr ? 'لا توصيات مفتوحة الآن' : 'No open recommendations right now'}
            </p>
          )}
        </div>

        <div className={`${cardClass} p-4`}>
          <h2 className="mb-3 text-sm font-black text-[color:var(--text)]">
            {isAr ? 'أولويات اليوم' : "Today's Priorities"}
          </h2>
          {priorities.length === 0 ? (
            <p className="text-xs text-[color:var(--muted)]">{isAr ? 'لا مهام مفتوحة' : 'No open tasks'}</p>
          ) : (
            <ul className="space-y-2">
              {priorities.map((r) => (
                <li key={r.id}>
                  <button
                    type="button"
                    onClick={() => onNavigate('opportunity_detail', r)}
                    className="flex w-full items-start gap-2 rounded-xl border border-[color:var(--border)] px-3 py-2 text-start text-xs font-semibold text-[color:var(--text)] hover:border-[color:var(--accent)]"
                  >
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[color:var(--accent)]" />
                    <span className="line-clamp-2">{titleOf(r, isAr)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            onClick={() => onNavigate('action_center')}
            className="mt-3 text-[11px] font-bold text-[color:var(--accent)]"
          >
            {isAr ? 'عرض كل المهام ←' : 'View All Tasks →'}
          </button>
        </div>
      </div>

      {/* Bottom: insights (no fake chart series) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className={`${cardClass} p-4 lg:col-span-2`}>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-black text-[color:var(--text)]">
              {isAr ? 'ملخص الأداء' : 'Performance Snapshot'}
            </h2>
            <span className="text-[10px] font-bold text-[color:var(--muted)]">
              {isAr ? 'آخر 30 يوماً' : 'Last 30 Days'}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-[color:var(--border)] p-3">
              <div className="text-[10px] font-bold text-[color:var(--muted)]">{isAr ? 'مبيعات' : 'Sales'}</div>
              <div className="text-sm font-black">{kpis ? formatSar(kpis.sales_sar, isAr) : '0'}</div>
            </div>
            <div className="rounded-xl border border-[color:var(--border)] p-3">
              <div className="text-[10px] font-bold text-[color:var(--muted)]">{isAr ? 'طلبات' : 'Orders'}</div>
              <div className="text-sm font-black">{kpis?.orders ?? 0}</div>
            </div>
            <div className="rounded-xl border border-[color:var(--border)] p-3">
              <div className="text-[10px] font-bold text-[color:var(--muted)]">{isAr ? 'مدفوعة' : 'Paid'}</div>
              <div className="text-sm font-black">{kpis?.paid_orders ?? 0}</div>
            </div>
            <div className="rounded-xl border border-[color:var(--border)] p-3">
              <div className="text-[10px] font-bold text-[color:var(--muted)]">{isAr ? 'مكتمل' : 'Completed'}</div>
              <div className="text-sm font-black">{completedCount}</div>
            </div>
          </div>
          <p className="mt-3 text-[11px] text-[color:var(--muted)]">
            {isAr
              ? 'لا رسم بياني وهمي — الأرقام من طلبات هذا المتجر فقط.'
              : 'No fake chart — numbers from this store’s orders only.'}
          </p>
        </div>
        <div className={`${cardClass} p-4`}>
          <h2 className="mb-3 text-sm font-black text-[color:var(--text)]">
            {isAr ? 'رؤى أساسية' : 'Key Insights'}
          </h2>
          <ul className="space-y-2 text-xs text-[color:var(--text)]">
            <li className="flex gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
              {isAr
                ? `إشارات مفتوحة: ${openSignals.length}`
                : `Open signals: ${openSignals.length}`}
            </li>
            <li className="flex gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
              {isAr
                ? `درجة الصحة: ${health ? score : '—'} / 100`
                : `Health score: ${health ? score : '—'} / 100`}
            </li>
            <li className="flex gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
              {isAr
                ? `الاحتفاظ: ${kpis ? `${kpis.retention_rate_pct.toFixed(1)}%` : '0%'}`
                : `Retention: ${kpis ? `${kpis.retention_rate_pct.toFixed(1)}%` : '0%'}`}
            </li>
          </ul>
          <button
            type="button"
            onClick={() => onNavigate('reports')}
            className="mt-4 text-[11px] font-bold text-[color:var(--accent)]"
          >
            {isAr ? 'فتح التقارير ←' : 'Open reports →'}
          </button>
        </div>
      </div>
    </div>
  );
};
