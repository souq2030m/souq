import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  MoreHorizontal,
  Pencil,
  Play,
  Search,
  X,
  Zap,
} from 'lucide-react';
import type { GrowthAction, GrowthRecommendation } from '../../../services/storeGrowthAdvisorApi';
import {
  actionTitleFromKey,
  benefitOf,
  bodyOf,
  cardClass,
  categoryLabel,
  executionResultLabel,
  pillActive,
  pillIdle,
  recommendationStatusLabel,
  titleOf,
} from './shared';

export interface GrowthActionCenterViewProps {
  isAr: boolean;
  recommendations: GrowthRecommendation[];
  actions: GrowthAction[];
  selectedRecId: string | null;
  verifyingId: string | null;
  onBack: () => void;
  onSelect: (rec: GrowthRecommendation) => void;
  onOpenDetail: (rec: GrowthRecommendation) => void;
  onVerify: (rec: GrowthRecommendation) => void;
  onSkip: (rec: GrowthRecommendation) => void;
  onOpenHistory: () => void;
}

type ActionTab = 'center' | 'tracking' | 'rules' | 'history';

export const GrowthActionCenterView: React.FC<GrowthActionCenterViewProps> = ({
  isAr,
  recommendations,
  actions,
  selectedRecId,
  verifyingId,
  onBack,
  onSelect,
  onOpenDetail,
  onVerify,
  onSkip,
  onOpenHistory,
}) => {
  const [tab, setTab] = useState<ActionTab>('center');
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const actionable = useMemo(
    () =>
      recommendations.filter((r) =>
        ['pending', 'approved', 'executing', 'completed', 'failed'].includes(r.status)
      ),
    [recommendations]
  );

  const kpis = useMemo(() => {
    const total = actionable.length;
    const pending = actionable.filter((r) => r.status === 'pending').length;
    const approved = actionable.filter((r) => r.status === 'approved').length;
    const executing = actionable.filter((r) => r.status === 'executing').length;
    const completed = actionable.filter((r) => r.status === 'completed').length;
    const failed = actionable.filter((r) => r.status === 'failed').length;
    return { total, pending, approved, executing, completed, failed };
  }, [actionable]);

  const rows = useMemo(() => {
    let list = actionable;
    if (statusFilter !== 'all') list = list.filter((r) => r.status === statusFilter);
    const needle = q.trim().toLowerCase();
    if (needle) {
      list = list.filter((r) => titleOf(r, isAr).toLowerCase().includes(needle));
    }
    return list;
  }, [actionable, statusFilter, q, isAr]);

  const selected = actionable.find((r) => r.id === selectedRecId) || rows[0] || null;

  const statusPill = (status: string) => {
    const map: Record<string, string> = {
      pending: 'bg-amber-100 text-amber-800',
      approved: 'bg-emerald-100 text-emerald-800',
      executing: 'bg-sky-100 text-sky-800',
      completed: 'bg-emerald-100 text-emerald-800',
      failed: 'bg-rose-100 text-rose-800',
      skipped: 'bg-slate-100 text-slate-600',
    };
    return map[status] || 'bg-slate-100 text-slate-600';
  };

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 rounded-xl border border-[color:var(--accent)] px-3 py-1.5 text-xs font-bold text-[color:var(--accent)]"
      >
        <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
        {isAr ? 'العودة للحلول' : 'Back to AI Solutions'}
      </button>

      <div>
        <h1 className="flex items-center gap-2 text-xl font-black text-[color:var(--text)]">
          <Zap className="h-5 w-5 text-[color:var(--accent)]" />
          {isAr ? 'مركز الإجراءات' : 'AI Action Center'}
        </h1>
        <p className="text-xs text-[color:var(--muted)]">
          {isAr
            ? 'راجع الإجراءات المقترحة ووافق عليها أو نفّذها.'
            : 'Review recommended actions, approve, and execute on your store.'}
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(
          [
            { id: 'center' as const, label: isAr ? 'مركز الإجراءات' : 'Action Center' },
            { id: 'tracking' as const, label: isAr ? 'تتبع التنفيذ' : 'Execution Tracking' },
            { id: 'rules' as const, label: isAr ? 'قواعد الأتمتة' : 'Automation Rules' },
            { id: 'history' as const, label: isAr ? 'سجل الإجراءات' : 'Action History' },
          ]
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              if (t.id === 'history') onOpenHistory();
              else setTab(t.id);
            }}
            className={`rounded-full border px-3 py-1.5 text-[11px] font-bold ${tab === t.id ? pillActive : pillIdle}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {[
          { n: kpis.total, label: isAr ? 'الإجمالي' : 'Total Actions', icon: Zap },
          { n: kpis.pending, label: isAr ? 'بانتظار الموافقة' : 'Pending Approval', icon: Clock },
          { n: kpis.approved + kpis.executing, label: isAr ? 'قيد التنفيذ' : 'In Progress', icon: Play },
          { n: kpis.completed, label: isAr ? 'مكتمل' : 'Completed', icon: CheckCircle2 },
          { n: kpis.failed, label: isAr ? 'فشل' : 'Failed', icon: X },
        ].map((k) => (
          <div key={k.label} className={`${cardClass} p-3`}>
            <k.icon className="mb-1 h-4 w-4 text-[color:var(--accent)]" />
            <div className="text-lg font-black text-[color:var(--text)]">{k.n}</div>
            <div className="text-[10px] font-bold text-[color:var(--muted)]">{k.label}</div>
          </div>
        ))}
      </div>

      {tab === 'rules' ? (
        <div className={`${cardClass} px-4 py-10 text-center text-xs text-[color:var(--muted)]`}>
          {isAr
            ? 'قواعد الأتمتة تُدار من إعدادات المستشار.'
            : 'Automation rules are managed in Advisor Settings.'}
        </div>
      ) : tab === 'tracking' ? (
        <div className={`${cardClass} overflow-hidden`}>
          {actions.length === 0 ? (
            <div className="px-4 py-10 text-center text-xs text-[color:var(--muted)]">
              {isAr ? 'لا سجلات تنفيذ' : 'No execution records'}
            </div>
          ) : (
            <ul className="divide-y divide-[color:var(--border)]">
              {actions.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 px-4 py-3 text-xs">
                  <div className="min-w-0">
                    <div className="truncate font-bold text-[color:var(--text)]">
                      {actionTitleFromKey(a.action_type, isAr, a.recommendation)}
                    </div>
                    <div className="text-[color:var(--muted)]">{a.created_at}</div>
                  </div>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${statusPill(a.execution_result)}`}>
                    {executionResultLabel(a.execution_result, isAr)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute start-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[color:var(--muted)]" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={isAr ? 'بحث في الإجراءات…' : 'Search actions…'}
                className="w-full rounded-xl border border-[color:var(--border)] bg-[color:var(--surface)] py-2 pe-3 ps-8 text-xs outline-none focus:border-[color:var(--accent)]"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-[color:var(--border)] bg-[color:var(--surface)] px-3 py-2 text-xs"
            >
              <option value="all">{isAr ? 'كل الحالات' : 'All Statuses'}</option>
              <option value="pending">{isAr ? 'بانتظار' : 'Pending'}</option>
              <option value="approved">{isAr ? 'معتمد' : 'Approved'}</option>
              <option value="completed">{isAr ? 'مكتمل' : 'Completed'}</option>
              <option value="failed">{isAr ? 'فشل' : 'Failed'}</option>
            </select>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
            <div className={`${cardClass} overflow-hidden lg:col-span-3`}>
              {rows.length === 0 ? (
                <div className="px-4 py-10 text-center text-xs text-[color:var(--muted)]">
                  {isAr ? 'لا سجلات' : 'No records found'}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[560px] text-start text-xs">
                    <thead
                      className={`border-b border-[color:var(--border)] bg-[color-mix(in_srgb,var(--accent)_5%,transparent)] text-[10px] font-black text-[color:var(--muted)] ${isAr ? '' : 'uppercase'}`}
                    >
                      <tr>
                        <th className="px-3 py-2">{isAr ? 'الإجراء المقترح' : 'Recommended Action'}</th>
                        <th className="px-3 py-2">{isAr ? 'الوحدة' : 'Module'}</th>
                        <th className="px-3 py-2">{isAr ? 'الحالة' : 'Status'}</th>
                        <th className="px-3 py-2" />
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r) => {
                        const active = selected?.id === r.id;
                        return (
                          <tr
                            key={r.id}
                            onClick={() => onSelect(r)}
                            className={`cursor-pointer border-b border-[color:var(--border)] ${
                              active ? 'bg-[color-mix(in_srgb,var(--accent)_10%,transparent)]' : ''
                            }`}
                          >
                            <td className="px-3 py-3">
                              <div className="font-bold text-[color:var(--text)]">{titleOf(r, isAr)}</div>
                              <div className="text-[10px] text-[color:var(--muted)] line-clamp-1">
                                {benefitOf(r, isAr) !== '—' ? benefitOf(r, isAr) : bodyOf(r, isAr)}
                              </div>
                            </td>
                            <td className="px-3 py-3 text-[color:var(--muted)]">{categoryLabel(r.category, isAr)}</td>
                            <td className="px-3 py-3">
                              <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${statusPill(r.status)}`}>
                                {recommendationStatusLabel(r.status, isAr)}
                              </span>
                            </td>
                            <td className="px-3 py-3">
                              <MoreHorizontal className="h-4 w-4 text-[color:var(--muted)]" />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className={`${cardClass} p-4 lg:col-span-2`}>
              {!selected ? (
                <p className="py-8 text-center text-xs text-[color:var(--muted)]">
                  {isAr ? 'اختر إجراءً' : 'Select an action'}
                </p>
              ) : (
                <>
                  <h3 className="text-sm font-black text-[color:var(--text)]">{titleOf(selected, isAr)}</h3>
                  <p className="mt-1 text-xs text-[color:var(--muted)]">
                    {benefitOf(selected, isAr) !== '—' ? benefitOf(selected, isAr) : bodyOf(selected, isAr)}
                  </p>
                  <ul className="mt-3 space-y-2 text-xs">
                    <li className="flex justify-between">
                      <span className="text-[color:var(--muted)]">{isAr ? 'الهدف' : 'Goal'}</span>
                      <span className="font-bold">{categoryLabel(selected.category, isAr)}</span>
                    </li>
                    <li className="flex justify-between">
                      <span className="text-[color:var(--muted)]">{isAr ? 'الأثر' : 'Impact'}</span>
                      <span className="font-bold text-emerald-600">{benefitOf(selected, isAr)}</span>
                    </li>
                  </ul>
                  <div className="mt-4 flex flex-col gap-2">
                    <button
                      type="button"
                      disabled={verifyingId === selected.id}
                      onClick={() => onVerify(selected)}
                      className="unity-btn-primary inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-bold disabled:opacity-50"
                    >
                      <Check className="h-3.5 w-3.5" />
                      {isAr ? 'موافقة وتنفيذ / فحص' : 'Approve & Execute / Verify'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenDetail(selected)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[color:var(--accent)] px-3 py-2.5 text-xs font-bold text-[color:var(--accent)]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      {isAr ? 'تفاصيل الإجراء' : 'Action Details'}
                    </button>
                    {selected.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() => onSkip(selected)}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 px-3 py-2.5 text-xs font-bold text-rose-600"
                      >
                        <X className="h-3.5 w-3.5" />
                        {isAr ? 'رفض / لاحقاً' : 'Reject / Later'}
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
