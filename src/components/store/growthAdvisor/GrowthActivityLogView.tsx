import React, { useMemo, useState } from 'react';
import { ArrowLeft, Clock, FileText, Search, Zap } from 'lucide-react';
import type { GrowthAction, GrowthRecommendation } from '../../../services/storeGrowthAdvisorApi';
import {
  actionTitleFromKey,
  activityLogStatusLabel,
  benefitOf,
  cardClass,
  categoryLabel,
  executionDetailText,
  pillActive,
  pillIdle,
  titleOf,
} from './shared';

export interface GrowthActivityLogViewProps {
  isAr: boolean;
  recommendations: GrowthRecommendation[];
  actions: GrowthAction[];
  onBack: () => void;
  onOpenAction: (rec: GrowthRecommendation) => void;
}

type ActFilter = 'all' | 'opportunities' | 'approvals' | 'executions' | 'results';

export const GrowthActivityLogView: React.FC<GrowthActivityLogViewProps> = ({
  isAr,
  recommendations,
  actions,
  onBack,
  onOpenAction,
}) => {
  const [filter, setFilter] = useState<ActFilter>('all');
  const [q, setQ] = useState('');
  const [selectedActionId, setSelectedActionId] = useState<string | null>(null);

  const rows = useMemo(() => {
    type Row = {
      id: string;
      at: string;
      title: string;
      module: string;
      details: string;
      status: string;
      kind: ActFilter;
      rec?: GrowthRecommendation;
      action?: GrowthAction;
    };
    const out: Row[] = [];
    for (const r of recommendations) {
      out.push({
        id: `rec-${r.id}`,
        at: r.updated_at || r.created_at || '',
        title: titleOf(r, isAr),
        module: categoryLabel(r.category, isAr),
        details: benefitOf(r, isAr) !== '—' ? benefitOf(r, isAr) : titleOf(r, isAr),
        status: r.status,
        kind:
          r.status === 'completed'
            ? 'results'
            : r.status === 'approved' || r.status === 'pending'
              ? 'approvals'
              : 'opportunities',
        rec: r,
      });
    }
    for (const a of actions) {
      out.push({
        id: `act-${a.id}`,
        at: a.created_at,
        title: actionTitleFromKey(a.action_type, isAr, a.recommendation || undefined),
        module: a.recommendation?.category
          ? categoryLabel(a.recommendation.category, isAr)
          : isAr
            ? 'إجراء'
            : 'Action',
        details: executionDetailText(isAr, a.error_message, a.execution_result),
        status: a.execution_result,
        kind: a.execution_result === 'success' || a.execution_result === 'failed' ? 'results' : 'executions',
        action: a,
        rec: a.recommendation || undefined,
      });
    }
    out.sort((a, b) => String(b.at).localeCompare(String(a.at)));
    let list = out;
    if (filter !== 'all') list = list.filter((r) => r.kind === filter || (filter === 'opportunities' && r.rec));
    const needle = q.trim().toLowerCase();
    if (needle) list = list.filter((r) => `${r.title} ${r.details}`.toLowerCase().includes(needle));
    return list;
  }, [recommendations, actions, filter, q, isAr]);

  const selected = rows.find((r) => r.id === selectedActionId) || rows[0] || null;

  const kpis = {
    total: rows.length,
    opportunities: recommendations.length,
    executed: actions.filter((a) => a.execution_result === 'success').length,
    success: actions.filter((a) => a.execution_result === 'success').length,
    failed: actions.filter((a) => a.execution_result === 'failed').length,
  };

  const statusClass = (s: string) => {
    if (s === 'completed' || s === 'success' || s === 'approved') return 'bg-emerald-100 text-emerald-800';
    if (s === 'pending') return 'bg-amber-100 text-amber-800';
    if (s === 'executing' || s === 'pending') return 'bg-sky-100 text-sky-800';
    if (s === 'failed') return 'bg-rose-100 text-rose-800';
    return 'bg-slate-100 text-slate-600';
  };

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 rounded-xl border border-[color:var(--accent)] px-3 py-1.5 text-xs font-bold text-[color:var(--accent)]"
      >
        <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
        {isAr ? 'العودة للإعدادات' : 'Back to Settings'}
      </button>

      <div>
        <h1 className="flex items-center gap-2 text-xl font-black text-[color:var(--text)]">
          <Clock className="h-5 w-5 text-[color:var(--accent)]" />
          {isAr ? 'سجل نشاط مستشار النمو' : 'AI Store Consultant – Activity Log'}
        </h1>
        <p className="text-xs text-[color:var(--muted)]">
          {isAr
            ? 'سجل كامل من اكتشاف الفرصة إلى التنفيذ والنتائج — لهذا المتجر فقط.'
            : 'A complete history from opportunity discovery to execution and results.'}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {[
          { n: kpis.total, label: isAr ? 'إجمالي النشاط' : 'Total Activities', icon: Clock },
          { n: kpis.opportunities, label: isAr ? 'الفرص' : 'Opportunities', icon: FileText },
          { n: kpis.executed, label: isAr ? 'حلول منفّذة' : 'Solutions Executed', icon: Zap },
          { n: kpis.success, label: isAr ? 'ناجح' : 'Successful', icon: Zap },
          { n: kpis.failed, label: isAr ? 'فشل' : 'Failed', icon: Zap },
        ].map((k) => (
          <div key={k.label} className={`${cardClass} p-3`}>
            <k.icon className="mb-1 h-4 w-4 text-[color:var(--accent)]" />
            <div className="text-lg font-black">{k.n}</div>
            <div className="text-[10px] font-bold text-[color:var(--muted)]">{k.label}</div>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'all' as const, label: isAr ? 'كل النشاط' : 'All Activities' },
              { id: 'opportunities' as const, label: isAr ? 'الفرص' : 'Opportunities' },
              { id: 'approvals' as const, label: isAr ? 'الموافقات' : 'Approvals' },
              { id: 'executions' as const, label: isAr ? 'التنفيذ' : 'Executions' },
              { id: 'results' as const, label: isAr ? 'النتائج' : 'Results' },
            ]
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`rounded-full border px-3 py-1.5 text-[11px] font-bold ${filter === f.id ? pillActive : pillIdle}`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="relative min-w-[200px]">
          <Search className="pointer-events-none absolute start-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[color:var(--muted)]" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={isAr ? 'بحث في السجل…' : 'Search in activity log…'}
            className="w-full rounded-xl border border-[color:var(--border)] bg-[color:var(--surface)] py-2 pe-3 ps-8 text-xs outline-none focus:border-[color:var(--accent)]"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <div className={`${cardClass} overflow-hidden lg:col-span-3`}>
          {rows.length === 0 ? (
            <div className="px-4 py-10 text-center text-xs text-[color:var(--muted)]">
              {isAr ? 'لا سجلات' : 'No records found'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-xs">
                <thead
                  className={`border-b border-[color:var(--border)] text-[10px] font-black text-[color:var(--muted)] ${isAr ? '' : 'uppercase'}`}
                >
                  <tr>
                    <th className="px-3 py-2 text-start">{isAr ? 'التاريخ' : 'Date & Time'}</th>
                    <th className="px-3 py-2 text-start">{isAr ? 'النشاط' : 'Activity'}</th>
                    <th className="px-3 py-2 text-start">{isAr ? 'الوحدة' : 'Module'}</th>
                    <th className="px-3 py-2 text-start">{isAr ? 'الحالة' : 'Status'}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, 50).map((r) => (
                    <tr
                      key={r.id}
                      onClick={() => setSelectedActionId(r.id)}
                      className={`cursor-pointer border-b border-[color:var(--border)] ${
                        selected?.id === r.id ? 'bg-[color-mix(in_srgb,var(--accent)_8%,transparent)]' : ''
                      }`}
                    >
                      <td className="px-3 py-2.5 text-[color:var(--muted)]">
                        {r.at ? new Date(r.at).toLocaleString(isAr ? 'ar-SA' : 'en-GB') : '—'}
                      </td>
                      <td className="px-3 py-2.5 font-bold text-[color:var(--text)]">{r.title}</td>
                      <td className="px-3 py-2.5 text-[color:var(--muted)]">{r.module}</td>
                      <td className="px-3 py-2.5">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${statusClass(r.status)}`}>
                          {activityLogStatusLabel(r.status, isAr, Boolean(r.action))}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className={`${cardClass} p-4 lg:col-span-2`}>
          <h3 className="mb-2 flex items-center gap-1.5 text-sm font-black">
            <FileText className="h-4 w-4 text-[color:var(--accent)]" />
            {isAr ? 'تفاصيل النشاط' : 'Activity Details'}
          </h3>
          {!selected ? (
            <p className="text-xs text-[color:var(--muted)]">{isAr ? 'اختر صفاً' : 'Select a row'}</p>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <div className="text-sm font-black text-[color:var(--text)]">{selected.title}</div>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${statusClass(selected.status)}`}>
                  {activityLogStatusLabel(selected.status, isAr, Boolean(selected.action))}
                </span>
              </div>
              <p className="mt-1 text-xs text-[color:var(--muted)]">{selected.details || '—'}</p>
              <ul className="mt-3 space-y-2 text-xs">
                <li className="flex justify-between gap-2">
                  <span className="text-[color:var(--muted)]">{isAr ? 'الوحدة' : 'Module'}</span>
                  <span className="font-bold">{selected.module}</span>
                </li>
                <li className="flex justify-between gap-2">
                  <span className="text-[color:var(--muted)]">{isAr ? 'التاريخ' : 'Date & Time'}</span>
                  <span className="font-bold">
                    {selected.at ? new Date(selected.at).toLocaleString(isAr ? 'ar-SA' : 'en-GB') : '—'}
                  </span>
                </li>
              </ul>
              {selected.rec && (
                <button
                  type="button"
                  onClick={() => onOpenAction(selected.rec!)}
                  className="mt-4 w-full rounded-xl border border-[color:var(--accent)] px-3 py-2.5 text-xs font-bold text-[color:var(--accent)]"
                >
                  {isAr ? 'عرض التفاصيل الكاملة' : 'View Full Details'}
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
