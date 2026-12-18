import React from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  MessageSquare,
  Plus,
  Sparkles,
  Target,
} from 'lucide-react';
import type { GrowthRecommendation } from '../../../services/storeGrowthAdvisorApi';
import {
  allowedActionLabel,
  benefitOf,
  bodyOf,
  cardClass,
  reasonOf,
  recommendationStatusLabel,
  severityOf,
  stepsOf,
  titleOf,
  verificationTypeLabel,
} from './shared';

export interface GrowthOpportunityDetailViewProps {
  isAr: boolean;
  rec: GrowthRecommendation;
  onBack: () => void;
  onChat: () => void;
  onCreateAction: () => void;
  onApply: () => void;
}

export const GrowthOpportunityDetailView: React.FC<GrowthOpportunityDetailViewProps> = ({
  isAr,
  rec,
  onBack,
  onChat,
  onCreateAction,
  onApply,
}) => {
  const sev = severityOf(rec);
  const steps = stepsOf(rec, isAr);
  const causes = [reasonOf(rec, isAr)].filter((x) => (x || '').trim());

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 rounded-xl border border-[color:var(--accent)] px-3 py-1.5 text-xs font-bold text-[color:var(--accent)]"
      >
        <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
        {isAr ? 'العودة إلى الفرص' : 'Back to Opportunities'}
      </button>

      <div>
        <h1 className="flex items-center gap-2 text-xl font-black text-[color:var(--text)]">
          <Target className="h-5 w-5 text-[color:var(--accent)]" />
          {isAr ? 'تفاصيل الفرصة' : 'Opportunity Details'}
        </h1>
        <p className="text-xs text-[color:var(--muted)]">
          {isAr
            ? 'تحليل معمق للفرصة وأسبابها والحلول المقترحة.'
            : 'In-depth analysis of the opportunity, its causes, and recommended solutions.'}
        </p>
      </div>

      <div className={`${cardClass} flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between`}>
        <div className="min-w-0">
          <div className="mb-1 flex flex-wrap gap-2">
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-black ${
                sev === 'critical'
                  ? 'bg-rose-100 text-rose-700'
                  : sev === 'attention'
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              {sev === 'critical'
                ? isAr
                  ? 'مشكلة حرجة'
                  : 'Critical Issue'
                : sev === 'attention'
                  ? isAr
                    ? 'تحسين'
                    : 'Improvement'
                  : isAr
                    ? 'فرصة نمو'
                    : 'Growth Opportunity'}
            </span>
            <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[10px] font-black text-rose-700">
              {isAr ? 'أولوية عالية' : 'High Priority'}
            </span>
          </div>
          <h2 className="text-lg font-black text-[color:var(--text)]">{titleOf(rec, isAr)}</h2>
          <p className="mt-1 text-xs text-[color:var(--muted)]">{bodyOf(rec, isAr)}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className={`${cardClass} p-4`}>
          <h3 className="mb-3 text-sm font-black text-[color:var(--text)]">
            {isAr ? 'مؤشرات رئيسية' : 'Key Metrics'}
          </h3>
          <ul className="space-y-2 text-xs">
            <li className="flex justify-between gap-2 border-b border-[color:var(--border)] py-2">
              <span className="text-[color:var(--muted)]">{isAr ? 'الحالة' : 'Status'}</span>
              <span className="font-bold">{recommendationStatusLabel(rec.status, isAr)}</span>
            </li>
            <li className="flex justify-between gap-2 border-b border-[color:var(--border)] py-2">
              <span className="text-[color:var(--muted)]">{isAr ? 'الأثر المتوقع' : 'Expected Impact'}</span>
              <span className="font-bold text-emerald-600">{benefitOf(rec, isAr)}</span>
            </li>
            <li className="flex justify-between gap-2 py-2">
              <span className="text-[color:var(--muted)]">{isAr ? 'رصيد المساعدة' : 'Credits'}</span>
              <span className="font-bold">{rec.required_credits ?? 0}</span>
            </li>
          </ul>
        </div>

        <div className={`${cardClass} p-4`}>
          <h3 className="mb-3 text-sm font-black text-[color:var(--text)]">
            {isAr ? 'أثر الفرصة' : 'Opportunity Impact'}
          </h3>
          <ul className="space-y-2 text-xs">
            <li className="flex justify-between">
              <span className="text-[color:var(--muted)]">{isAr ? 'الأثر' : 'Expected Impact'}</span>
              <span className="font-bold text-emerald-600">{benefitOf(rec, isAr)}</span>
            </li>
            <li className="flex justify-between">
              <span className="text-[color:var(--muted)]">{isAr ? 'الجهد' : 'Estimated Effort'}</span>
              <span className="font-bold">{isAr ? 'منخفض–متوسط' : 'Low–Medium'}</span>
            </li>
            <li className="flex justify-between">
              <span className="text-[color:var(--muted)]">{isAr ? 'التحقق' : 'Verification'}</span>
              <span className="font-bold">{verificationTypeLabel(rec.verification_type, isAr)}</span>
            </li>
          </ul>
        </div>

        <div className={`${cardClass} p-4`}>
          <h3 className="mb-3 text-sm font-black text-[color:var(--text)]">
            {isAr ? 'تحليل السبب' : 'Root Cause Analysis'}
          </h3>
          {causes.length === 0 ? (
            <p className="text-xs text-[color:var(--muted)]">{isAr ? 'لا بيانات' : 'No records found'}</p>
          ) : (
            <ul className="space-y-2">
              {causes.map((c, i) => (
                <li key={i} className="flex gap-2 text-xs text-[color:var(--text)]">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[color:var(--accent)]" />
                  {c}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className={`${cardClass} p-4`}>
          <h3 className="mb-3 text-sm font-black text-[color:var(--text)]">
            {isAr ? 'الحلول المقترحة' : 'Recommended Solutions'}
          </h3>
          {(rec.allowed_actions || []).length === 0 && steps.length === 0 ? (
            <p className="text-xs text-[color:var(--muted)]">{isAr ? 'لا حلول بعد' : 'No solutions yet'}</p>
          ) : (
            <ul className="space-y-2">
              {(rec.allowed_actions || []).map((a) => (
                <li key={a.id} className="flex gap-2 text-xs font-semibold text-[color:var(--text)]">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                  {allowedActionLabel(a, isAr)}
                </li>
              ))}
              {steps.map((s, i) => (
                <li key={`step-${i}`} className="flex gap-2 text-xs text-[color:var(--text)]">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                  {s}
                </li>
              ))}
            </ul>
          )}
        </div>
        <div
          className="rounded-2xl border px-4 py-3 text-xs"
          style={{
            borderColor: 'color-mix(in srgb, var(--accent) 35%, var(--border))',
            background: 'color-mix(in srgb, var(--accent) 8%, transparent)',
          }}
        >
          <strong className="text-[color:var(--text)]">
            {isAr ? 'توفر الحل على المنصة:' : 'Platform Solution Availability:'}
          </strong>{' '}
          <span className="text-[color:var(--muted)]">
            {isAr
              ? 'يمكن تنفيذ الإجراءات المقترحة داخل لوحة تحكم المتجر عند التوفر.'
              : 'Recommended actions can be implemented within your store admin when available.'}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap justify-end gap-2">
        <button
          type="button"
          onClick={onChat}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[color:var(--accent)] px-4 py-2.5 text-xs font-bold text-[color:var(--accent)]"
        >
          <MessageSquare className="h-3.5 w-3.5" />
          {isAr ? 'ناقش مع الذكاء' : 'Discuss with AI'}
        </button>
        <button
          type="button"
          onClick={onCreateAction}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[color:var(--border)] px-4 py-2.5 text-xs font-bold text-[color:var(--text)]"
        >
          <Plus className="h-3.5 w-3.5" />
          {isAr ? 'إنشاء إجراء' : 'Create Action'}
        </button>
        <button
          type="button"
          onClick={onApply}
          className="unity-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold"
        >
          <Sparkles className="h-3.5 w-3.5" />
          {isAr ? 'عرض وتطبيق الحل' : 'View & Apply Solution'}
        </button>
      </div>
    </div>
  );
};
