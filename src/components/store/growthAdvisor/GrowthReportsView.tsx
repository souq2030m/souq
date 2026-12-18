import React, { useMemo } from 'react';
import { ArrowLeft, CheckCircle2, Download, FileBarChart, Sparkles, TrendingUp } from 'lucide-react';
import type { GrowthAction, GrowthRecommendation } from '../../../services/storeGrowthAdvisorApi';
import { cardClass, categoryLabel, titleOf } from './shared';

export interface GrowthReportsViewProps {
  isAr: boolean;
  recommendations: GrowthRecommendation[];
  actions: GrowthAction[];
  onBack: () => void;
  onDiscover: () => void;
  onSettings: () => void;
}

export const GrowthReportsView: React.FC<GrowthReportsViewProps> = ({
  isAr,
  recommendations,
  actions,
  onBack,
  onDiscover,
  onSettings,
}) => {
  const stats = useMemo(() => {
    const total = recommendations.length;
    const executed = recommendations.filter((r) => r.status === 'completed').length;
    const pending = recommendations.filter((r) => r.status === 'pending').length;
    const approved = recommendations.filter((r) => r.status === 'approved' || r.status === 'executing').length;
    const skipped = recommendations.filter((r) => r.status === 'skipped').length;
    const successActions = actions.filter((a) => a.execution_result === 'success').length;
    return { total, executed, pending, approved, skipped, successActions };
  }, [recommendations, actions]);

  const topExecuted = recommendations.filter((r) => r.status === 'completed').slice(0, 3);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[color:var(--accent)] px-3 py-1.5 text-xs font-bold text-[color:var(--accent)]"
        >
          <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
          {isAr ? 'العودة' : 'Back'}
        </button>
        <button type="button" onClick={onSettings} className="text-[11px] font-bold text-[color:var(--accent)]">
          {isAr ? 'الإعدادات' : 'Settings'}
        </button>
      </div>

      <div>
        <h1 className="flex items-center gap-2 text-xl font-black text-[color:var(--text)]">
          <FileBarChart className="h-5 w-5 text-[color:var(--accent)]" />
          {isAr ? 'ملخص الفرص والتقارير' : 'Opportunity Summary & Reports'}
        </h1>
        <p className="text-xs text-[color:var(--muted)]">
          {isAr
            ? 'ملخص حقيقي من إشارات وإجراءات هذا المتجر فقط.'
            : 'Real summary from this store’s signals and actions only.'}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: isAr ? 'إجمالي الفرص' : 'Total Opportunities', value: String(stats.total) },
          { label: isAr ? 'حلول منفّذة' : 'Executed Solutions', value: String(stats.executed) },
          {
            label: isAr ? 'إجراءات ناجحة' : 'Successful Actions',
            value: String(stats.successActions),
          },
          {
            label: isAr ? 'أداء المتجر' : 'Store Performance',
            value: stats.executed > 0 ? (isAr ? 'تحسّن' : 'Improved') : isAr ? 'بانتظار' : 'Waiting',
          },
        ].map((k) => (
          <div key={k.label} className={`${cardClass} p-4`}>
            <div className="text-[11px] font-bold text-[color:var(--muted)]">{k.label}</div>
            <div className="mt-1 text-xl font-black text-[color:var(--text)]">{k.value}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className={`${cardClass} p-4`}>
          <h2 className="mb-3 text-sm font-black">{isAr ? 'الفرص حسب الحالة' : 'Opportunities by Status'}</h2>
          <ul className="space-y-2 text-xs">
            {[
              { label: isAr ? 'منفّذ' : 'Executed', n: stats.executed },
              { label: isAr ? 'بانتظار الموافقة' : 'Pending Approval', n: stats.pending },
              { label: isAr ? 'قيد التنفيذ' : 'In Progress', n: stats.approved },
              { label: isAr ? 'غير منفّذ / مؤجّل' : 'Not Executed', n: stats.skipped },
            ].map((row) => (
              <li key={row.label} className="flex items-center justify-between gap-2">
                <span className="text-[color:var(--muted)]">{row.label}</span>
                <span className="font-black text-[color:var(--text)]">
                  {row.n}
                  {stats.total > 0 ? ` (${Math.round((row.n / stats.total) * 100)}%)` : ''}
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className={`${cardClass} p-4`}>
          <h2 className="mb-3 text-sm font-black">{isAr ? 'أهم الحلول المنفّذة' : 'Top Executed Solutions'}</h2>
          {topExecuted.length === 0 ? (
            <p className="text-xs text-[color:var(--muted)]">{isAr ? 'لا سجلات' : 'No records found'}</p>
          ) : (
            <ul className="space-y-2">
              {topExecuted.map((r) => (
                <li key={r.id} className="flex items-start gap-2 rounded-xl border border-[color:var(--border)] px-3 py-2">
                  <TrendingUp className="mt-0.5 h-4 w-4 shrink-0 text-[color:var(--accent)]" />
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold">{titleOf(r, isAr)}</div>
                    <div className="text-[10px] text-[color:var(--muted)]">{categoryLabel(r.category, isAr)}</div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className={`${cardClass} p-4`}>
          <h2 className="mb-3 text-sm font-black">{isAr ? 'رؤى أساسية' : 'Key Insights'}</h2>
          <ul className="space-y-2 text-xs">
            <li className="flex gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
              {isAr ? `إجمالي الفرص: ${stats.total}` : `Total opportunities: ${stats.total}`}
            </li>
            <li className="flex gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
              {isAr ? `حلول منفّذة: ${stats.executed}` : `Executed solutions: ${stats.executed}`}
            </li>
            <li className="flex gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
              {isAr ? `إجراءات ناجحة: ${stats.successActions}` : `Successful actions: ${stats.successActions}`}
            </li>
          </ul>
        </div>
        <div className={`${cardClass} p-4`}>
          <h2 className="mb-3 text-sm font-black">{isAr ? 'توصيات' : 'Recommendations'}</h2>
          <button
            type="button"
            onClick={onDiscover}
            className="flex w-full items-center justify-between rounded-xl border border-[color:var(--border)] px-3 py-2 text-xs font-bold hover:border-[color:var(--accent)]"
          >
            {isAr ? 'اكتشاف فرص جديدة' : 'Discover new opportunities'}
            <span>→</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap justify-end gap-2">
        <button
          type="button"
          className="inline-flex items-center gap-1.5 rounded-xl border border-[color:var(--accent)] px-4 py-2.5 text-xs font-bold text-[color:var(--accent)]"
          onClick={() => window.print()}
        >
          <FileBarChart className="h-3.5 w-3.5" />
          {isAr ? 'عرض تقرير مفصل' : 'View Detailed Report'}
        </button>
        <button
          type="button"
          className="inline-flex items-center gap-1.5 rounded-xl border border-[color:var(--border)] px-4 py-2.5 text-xs font-bold"
          onClick={() => {
            const blob = new Blob(
              [JSON.stringify({ recommendations: recommendations.length, actions: actions.length }, null, 2)],
              { type: 'application/json' }
            );
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = isAr ? 'تقرير-مستشار-النمو.json' : 'growth-advisor-report.json';
            a.click();
            URL.revokeObjectURL(url);
          }}
        >
          <Download className="h-3.5 w-3.5" />
          {isAr ? 'تصدير التقرير' : 'Export Report'}
        </button>
        <button
          type="button"
          onClick={onDiscover}
          className="unity-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold"
        >
          <Sparkles className="h-3.5 w-3.5" />
          {isAr ? 'اكتشاف فرص جديدة' : 'Discover New Opportunities'}
        </button>
      </div>
    </div>
  );
};
