import React from 'react';
import { ArrowLeft, BarChart3, CheckCircle2, Plus } from 'lucide-react';
import type { GrowthAction, GrowthRecommendation } from '../../../services/storeGrowthAdvisorApi';
import {
  benefitOf,
  cardClass,
  categoryLabel,
  executionDetailText,
  executionResultLabel,
  recommendationStatusLabel,
  titleOf,
} from './shared';

export interface GrowthExecutionViewProps {
  isAr: boolean;
  rec: GrowthRecommendation | null;
  actions: GrowthAction[];
  onBack: () => void;
  onMoreOpportunities: () => void;
  onReports: () => void;
  onClose: () => void;
}

export const GrowthExecutionView: React.FC<GrowthExecutionViewProps> = ({
  isAr,
  rec,
  actions,
  onBack,
  onMoreOpportunities,
  onReports,
  onClose,
}) => {
  const related = rec
    ? actions.filter((a) => a.recommendation_id === rec.id)
    : actions.slice(0, 5);
  const latest = related[0] || null;

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 rounded-xl border border-[color:var(--accent)] px-3 py-1.5 text-xs font-bold text-[color:var(--accent)]"
      >
        <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
        {isAr ? 'العودة لتفاصيل الإجراء' : 'Back to Action Details'}
      </button>

      <div>
        <h1 className="text-xl font-black text-[color:var(--text)]">
          {isAr ? 'تنفيذ الحل والتتبع' : 'Solution Execution & Tracking'}
        </h1>
        <p className="text-xs text-[color:var(--muted)]">
          {isAr
            ? 'تتبع تقدم التنفيذ وقياس الأثر الحقيقي على أداء المتجر.'
            : 'Track the execution progress and measure the real impact on your store performance.'}
        </p>
      </div>

      <div className={`${cardClass} p-4`}>
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-sm font-black text-[color:var(--text)]">
            {rec ? titleOf(rec, isAr) : isAr ? 'لا حل محدد' : 'No solution selected'}
          </h2>
          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-black text-emerald-800">
            {latest?.execution_result === 'success' || rec?.status === 'completed'
              ? isAr
                ? 'تم التنفيذ'
                : 'Executed'
              : rec
                ? recommendationStatusLabel(rec.status, isAr)
                : isAr
                  ? 'بانتظار البيانات'
                  : 'Waiting for Data'}
          </span>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
          <div>
            <div className="text-[color:var(--muted)]">{isAr ? 'الهدف' : 'Goal'}</div>
            <div className="font-bold">{rec ? categoryLabel(rec.category, isAr) : '—'}</div>
          </div>
          <div>
            <div className="text-[color:var(--muted)]">{isAr ? 'تاريخ التنفيذ' : 'Execution Date'}</div>
            <div className="font-bold">
              {latest?.created_at
                ? new Date(latest.created_at).toLocaleDateString(isAr ? 'ar-SA' : 'en-GB')
                : '—'}
            </div>
          </div>
          <div>
            <div className="text-[color:var(--muted)]">{isAr ? 'النتيجة' : 'Result'}</div>
            <div className="font-bold">
              {latest?.execution_result
                ? executionResultLabel(latest.execution_result, isAr)
                : rec
                  ? recommendationStatusLabel(rec.status, isAr)
                  : '—'}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className={`${cardClass} p-4`}>
          <h3 className="mb-3 text-sm font-black">{isAr ? 'الجدول الزمني' : 'Execution Timeline'}</h3>
          <ol className="space-y-3 text-xs">
            {(isAr
              ? ['معتمد', 'تجهيز', 'تطبيق', 'مكتمل']
              : ['Approved', 'Preparing', 'Applying', 'Completed']
            ).map((label, i) => {
              const done =
                rec?.status === 'completed' ||
                (rec?.status === 'approved' && i < 1) ||
                (rec?.status === 'executing' && i < 3);
              return (
                <li key={label} className="flex items-center gap-2">
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-black ${
                      done ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-500'
                    }`}
                  >
                    {done ? '✓' : i + 1}
                  </span>
                  {label}
                </li>
              );
            })}
          </ol>
        </div>

        <div className={`${cardClass} p-4`}>
          <h3 className="mb-3 text-sm font-black">{isAr ? 'مؤشرات الأداء' : 'Performance Indicators'}</h3>
          <p className="text-xs text-[color:var(--muted)]">
            {rec
              ? benefitOf(rec, isAr)
              : isAr
                ? 'الأثر الفعلي يظهر بعد التنفيذ من بيانات المتجر — بلا أرقام وهمية.'
                : 'Actual impact appears after execution from store data — no invented numbers.'}
          </p>
        </div>

        <div className={`${cardClass} p-4`}>
          <h3 className="mb-3 text-sm font-black">{isAr ? 'نتيجة التنفيذ' : 'Execution Result'}</h3>
          <div className="mb-2 inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-black text-emerald-800">
            <CheckCircle2 className="h-3 w-3" />
            {latest?.execution_result === 'success' || rec?.status === 'completed'
              ? isAr
                ? 'ناجح'
                : 'Successful'
              : isAr
                ? 'بانتظار'
                : 'Pending'}
          </div>
          <p className="text-xs text-[color:var(--muted)]">
            {(() => {
              const detail = executionDetailText(isAr, latest?.error_message, latest?.execution_result);
              return detail !== '—'
                ? detail
                : isAr
                  ? 'النتائج من سجل الإجراءات الحقيقي لهذا المتجر.'
                  : 'Results come from this store’s real action history.';
            })()}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap justify-end gap-2">
        <button
          type="button"
          onClick={onMoreOpportunities}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[color:var(--accent)] px-4 py-2.5 text-xs font-bold text-[color:var(--accent)]"
        >
          <Plus className="h-3.5 w-3.5" />
          {isAr ? 'تحسين آخر' : 'Apply Another Improvement'}
        </button>
        <button
          type="button"
          onClick={onReports}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[color:var(--border)] px-4 py-2.5 text-xs font-bold"
        >
          <BarChart3 className="h-3.5 w-3.5" />
          {isAr ? 'تتبع الأداء' : 'Track Performance'}
        </button>
        <button type="button" onClick={onClose} className="unity-btn-primary rounded-xl px-4 py-2.5 text-xs font-bold">
          <CheckCircle2 className="me-1 inline h-3.5 w-3.5" />
          {isAr ? 'إغلاق الفرصة' : 'Close Opportunity'}
        </button>
      </div>
    </div>
  );
};
