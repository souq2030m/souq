import React, { useState } from 'react';
import { ArrowLeft, Check, CheckCircle2, Clock, Pencil, X } from 'lucide-react';
import type { GrowthRecommendation } from '../../../services/storeGrowthAdvisorApi';
import {
  benefitOf,
  bodyOf,
  cardClass,
  categoryLabel,
  localizeGrowthPlanLines,
  reasonOf,
  recommendationStatusLabel,
  stepsOf,
  titleOf,
} from './shared';

export interface GrowthActionDetailViewProps {
  isAr: boolean;
  rec: GrowthRecommendation;
  verifying: boolean;
  onBack: () => void;
  onVerify: () => void;
  onSkip: () => void;
  onChat: () => void;
  onOpenExecution: () => void;
}

export const GrowthActionDetailView: React.FC<GrowthActionDetailViewProps> = ({
  isAr,
  rec,
  verifying,
  onBack,
  onVerify,
  onSkip,
  onChat,
  onOpenExecution,
}) => {
  const [tab, setTab] = useState<'changes' | 'items' | 'impact'>('changes');
  const steps = stepsOf(rec, isAr);
  const acceptedPlanText = (rec.accepted_plan?.plan_text || rec.accepted_plan?.custom_plan || '').trim();
  const planLines = acceptedPlanText ? localizeGrowthPlanLines(acceptedPlanText, isAr) : steps;

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 rounded-xl border border-[color:var(--accent)] px-3 py-1.5 text-xs font-bold text-[color:var(--accent)]"
      >
        <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
        {isAr ? 'العودة لمركز الإجراءات' : 'Back to Action Center'}
      </button>

      <div>
        <h1 className="flex items-center gap-2 text-xl font-black text-[color:var(--text)]">
          <CheckCircle2 className="h-5 w-5 text-[color:var(--accent)]" />
          {isAr ? 'تفاصيل الإجراء والموافقة' : 'Action Details & Approval'}
        </h1>
        <p className="text-xs text-[color:var(--muted)]">
          {isAr
            ? 'راجع التغييرات المقترحة والأثر ثم وافق للتنفيذ.'
            : 'Review the recommended changes, check the impact, and approve to execute on your store.'}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <aside className={`${cardClass} space-y-3 p-4 lg:col-span-4`}>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-black text-[color:var(--text)]">{titleOf(rec, isAr)}</h2>
            <span className="rounded-full px-2 py-0.5 text-[10px] font-black text-white" style={{ background: 'var(--portal-cta)' }}>
              {isAr ? 'موصى' : 'Recommended'}
            </span>
          </div>
          <ul className="space-y-2 text-xs">
            <li>
              <div className="text-[color:var(--muted)]">{isAr ? 'الهدف' : 'Goal'}</div>
              <div className="font-bold">{categoryLabel(rec.category, isAr)}</div>
            </li>
            <li>
              <div className="text-[color:var(--muted)]">{isAr ? 'الأثر المتوقع' : 'Expected Impact'}</div>
              <span className="inline-flex rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-black text-emerald-800">
                {benefitOf(rec, isAr)}
              </span>
            </li>
            <li>
              <div className="text-[color:var(--muted)]">{isAr ? 'الحالة' : 'Status'}</div>
              <div className="font-bold">{recommendationStatusLabel(rec.status, isAr)}</div>
            </li>
          </ul>
          <div
            className="rounded-xl p-3 text-xs"
            style={{ background: 'color-mix(in srgb, var(--accent) 10%, transparent)' }}
          >
            <div className="mb-1 font-black text-[color:var(--text)]">
              {isAr ? 'لماذا هذا موصى؟' : 'Why is this recommended?'}
            </div>
            <p className="text-[color:var(--muted)]">{reasonOf(rec, isAr)}</p>
          </div>
        </aside>

        <section className="space-y-4 lg:col-span-8">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'changes' as const, label: isAr ? 'التغييرات المقترحة' : 'Proposed Changes' },
                { id: 'items' as const, label: isAr ? 'العناصر المتأثرة' : 'Affected Items' },
                { id: 'impact' as const, label: isAr ? 'تقدير الأثر' : 'Impact Estimate' },
              ]
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`rounded-full border px-3 py-1.5 text-[11px] font-bold ${
                  tab === t.id
                    ? 'border-[color:var(--portal-cta)] bg-[color:var(--portal-cta)] text-white'
                    : 'border-[color:var(--border)] text-[color:var(--muted)]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === 'changes' && (
            <>
              <div className={`${cardClass} p-4`}>
                <h3 className="mb-3 text-sm font-black text-[color:var(--text)]">
                  {isAr ? 'مثال التغييرات' : 'Example of Changes'}
                </h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
                  <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-3 dark:bg-rose-950/20">
                    <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-black text-rose-700">
                      {isAr ? 'الحالي' : 'Current'}
                    </span>
                    <p className="mt-2 text-xs text-[color:var(--muted)]">{bodyOf(rec, isAr)}</p>
                  </div>
                  <div className="mx-auto flex h-8 w-8 items-center justify-center rounded-full text-white" style={{ background: 'var(--portal-cta)' }}>
                    →
                  </div>
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 dark:bg-emerald-950/20">
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-black text-emerald-800">
                      {isAr ? 'المقترح' : 'Proposed'}
                    </span>
                    <p className="mt-2 text-xs font-semibold text-emerald-800">
                      {benefitOf(rec, isAr) !== '—'
                        ? benefitOf(rec, isAr)
                        : isAr
                          ? 'تحسين وفق الخطة المعتمدة'
                          : 'Improve per accepted plan'}
                    </p>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className={`${cardClass} p-4`}>
                  <h4 className="mb-2 text-sm font-black">{isAr ? 'ملخص التغييرات' : 'Changes Summary'}</h4>
                  <ul className="space-y-1.5 text-xs">
                    {(planLines.length
                      ? planLines
                      : [benefitOf(rec, isAr) !== '—' ? benefitOf(rec, isAr) : titleOf(rec, isAr)]
                    ).map((s, i) => (
                      <li key={i} className="flex gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                        {s}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className={`${cardClass} p-4`}>
                  <h4 className="mb-2 text-sm font-black">{isAr ? 'ماذا بعد الموافقة؟' : 'What Happens After Approval?'}</h4>
                  <div className="grid grid-cols-3 gap-2 text-center text-[10px]">
                    <div>
                      <Check className="mx-auto mb-1 h-4 w-4 text-[color:var(--accent)]" />
                      {isAr ? 'تطبيق' : 'Apply'}
                    </div>
                    <div>
                      <Clock className="mx-auto mb-1 h-4 w-4 text-[color:var(--accent)]" />
                      {isAr ? 'متابعة' : 'Track'}
                    </div>
                    <div>
                      <CheckCircle2 className="mx-auto mb-1 h-4 w-4 text-[color:var(--accent)]" />
                      {isAr ? 'قياس الأثر' : 'Measure'}
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}

          {tab === 'items' && (
            <div className={`${cardClass} px-4 py-8 text-center text-xs text-[color:var(--muted)]`}>
              {isAr
                ? 'العناصر المتأثرة تظهر من بيانات المتجر عند التنفيذ — لا قوائم وهمية.'
                : 'Affected items come from store data at execution — no fake lists.'}
            </div>
          )}

          {tab === 'impact' && (
            <div className={`${cardClass} p-4 text-xs`}>
              <div className="font-bold text-[color:var(--text)]">{isAr ? 'الأثر المتوقع' : 'Expected Impact'}</div>
              <p className="mt-1 text-[color:var(--muted)]">{benefitOf(rec, isAr)}</p>
            </div>
          )}
        </section>
      </div>

      <div className="flex flex-wrap justify-end gap-2">
        <button
          type="button"
          onClick={onChat}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[color:var(--border)] px-4 py-2.5 text-xs font-bold"
        >
          <Pencil className="h-3.5 w-3.5" />
          {isAr ? 'تعديل عبر المحادثة' : 'Modify via Chat'}
        </button>
        <button
          type="button"
          disabled={verifying}
          onClick={onVerify}
          className="unity-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold disabled:opacity-50"
        >
          <Check className="h-3.5 w-3.5" />
          {isAr ? 'موافقة وتنفيذ' : 'Approve & Execute'}
        </button>
        {rec.status === 'pending' && (
          <button
            type="button"
            onClick={onSkip}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 px-4 py-2.5 text-xs font-bold text-rose-600"
          >
            <X className="h-3.5 w-3.5" />
            {isAr ? 'رفض' : 'Reject'}
          </button>
        )}
        {rec.status === 'completed' && (
          <button
            type="button"
            onClick={onOpenExecution}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[color:var(--accent)] px-4 py-2.5 text-xs font-bold text-[color:var(--accent)]"
          >
            {isAr ? 'تتبع التنفيذ' : 'Track Execution'}
          </button>
        )}
      </div>
    </div>
  );
};
