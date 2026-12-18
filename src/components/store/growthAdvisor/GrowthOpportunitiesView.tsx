import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Search,
  Sparkles,
  Star,
  Target,
  TrendingUp,
  Wrench,
} from 'lucide-react';
import type { GrowthRecommendation } from '../../../services/storeGrowthAdvisorApi';
import {
  bodyOf,
  reasonOf,
  stepsOf,
  cardClass,
  categoryLabel,
  hasMerchantServices,
  pillActive,
  pillIdle,
  severityLabel,
  severityOf,
  allowedActionLabel,
  titleOf,
  type OppFilter,
} from './shared';

const PAGE_SIZE = 6;

export interface GrowthOpportunitiesViewProps {
  isAr: boolean;
  openSignals: GrowthRecommendation[];
  selectedId: string | null;
  onSelect: (rec: GrowthRecommendation) => void;
  onOpenDetail: (rec: GrowthRecommendation) => void;
  onOpenChat: (rec: GrowthRecommendation) => void;
  initialFilter?: OppFilter;
}

export const GrowthOpportunitiesView: React.FC<GrowthOpportunitiesViewProps> = ({
  isAr,
  openSignals,
  selectedId,
  onSelect,
  onOpenDetail,
  onOpenChat,
  initialFilter = 'all',
}) => {
  const [filter, setFilter] = useState<OppFilter>(initialFilter);
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);

  const counts = useMemo(() => {
    const critical = openSignals.filter((r) => severityOf(r) === 'critical').length;
    const attention = openSignals.filter((r) => severityOf(r) === 'attention').length;
    const opportunity = openSignals.filter((r) => severityOf(r) === 'opportunity').length;
    const merchant = openSignals.filter((r) => hasMerchantServices(r)).length;
    return { critical, attention, opportunity, merchant, all: openSignals.length };
  }, [openSignals]);

  const filtered = useMemo(() => {
    let list = openSignals;
    if (filter === 'critical') list = list.filter((r) => severityOf(r) === 'critical');
    else if (filter === 'attention') list = list.filter((r) => severityOf(r) === 'attention');
    else if (filter === 'opportunity') list = list.filter((r) => severityOf(r) === 'opportunity');
    else if (filter === 'merchant_services') list = list.filter((r) => hasMerchantServices(r));
    const needle = q.trim().toLowerCase();
    if (needle) {
      list = list.filter((r) => {
        const t = `${titleOf(r, isAr)} ${bodyOf(r, isAr)}`.toLowerCase();
        return t.includes(needle);
      });
    }
    return list;
  }, [openSignals, filter, q, isAr]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const slice = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const selected = openSignals.find((r) => r.id === selectedId) || slice[0] || null;

  React.useEffect(() => {
    if (selected && selected.id !== selectedId) onSelect(selected);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected?.id]);

  const summaryCards: Array<{ id: OppFilter; n: number; label: string; icon: React.ElementType; tone: string }> = [
    { id: 'critical', n: counts.critical, label: isAr ? 'مشكلات حرجة' : 'Critical Issues', icon: AlertTriangle, tone: 'text-rose-600 bg-rose-50' },
    { id: 'attention', n: counts.attention, label: isAr ? 'تحسينات' : 'Improvements', icon: Wrench, tone: 'text-[color:var(--accent)]' },
    { id: 'opportunity', n: counts.opportunity, label: isAr ? 'فرص نمو' : 'Growth Opportunities', icon: TrendingUp, tone: 'text-emerald-600 bg-emerald-50' },
    { id: 'merchant_services', n: counts.merchant, label: isAr ? 'خدمات التاجر' : 'Needs Merchant Services', icon: Star, tone: 'text-[color:var(--accent)]' },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-black text-[color:var(--text)]">
            <Target className="h-5 w-5 text-[color:var(--accent)]" />
            {isAr ? 'الفرص' : 'Opportunities'}
          </h1>
          <p className="text-xs text-[color:var(--muted)]">
            {isAr
              ? 'اكتشف المشكلات والتحسينات وفرص النمو لمتجرك.'
              : 'Discover issues, improvements, and growth opportunities for your store.'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {summaryCards.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => {
              setFilter(c.id);
              setPage(1);
            }}
            className={`${cardClass} flex items-center gap-3 p-4 text-start transition ${
              filter === c.id ? 'ring-2 ring-[color:var(--accent)]' : ''
            }`}
          >
            <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${c.tone.includes('bg-') ? c.tone : ''}`} style={!c.tone.includes('bg-') ? { background: 'color-mix(in srgb, var(--accent) 12%, transparent)' } : undefined}>
              <c.icon className={`h-5 w-5 ${c.tone.split(' ')[0]}`} />
            </div>
            <div>
              <div className="text-xl font-black text-[color:var(--text)]">{c.n}</div>
              <div className="text-[10px] font-bold text-[color:var(--muted)]">{c.label}</div>
            </div>
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'all' as const, label: isAr ? `الكل (${counts.all})` : `All (${counts.all})` },
              { id: 'critical' as const, label: isAr ? 'مشكلات حرجة' : 'Critical Issues' },
              { id: 'attention' as const, label: isAr ? 'تحسينات' : 'Improvements' },
              { id: 'opportunity' as const, label: isAr ? 'فرص نمو' : 'Growth Opportunities' },
              { id: 'merchant_services' as const, label: isAr ? 'خدمات التاجر' : 'Needs Merchant Services' },
            ]
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                setFilter(f.id);
                setPage(1);
              }}
              className={`rounded-full border px-3 py-1.5 text-[11px] font-bold transition ${
                filter === f.id ? pillActive : pillIdle
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="relative min-w-[200px]">
          <Search className="pointer-events-none absolute start-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[color:var(--muted)]" />
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder={isAr ? 'بحث في الفرص…' : 'Search opportunities…'}
            className="w-full rounded-xl border border-[color:var(--border)] bg-[color:var(--surface)] py-2 pe-3 ps-8 text-xs outline-none focus:border-[color:var(--accent)]"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <div className={`${cardClass} overflow-hidden lg:col-span-3`}>
          {slice.length === 0 ? (
            <div className="px-4 py-14 text-center text-xs text-[color:var(--muted)]">
              {isAr ? 'لا سجلات' : 'No records found'}
            </div>
          ) : (
            <ul className="divide-y divide-[color:var(--border)]">
              {slice.map((r) => {
                const sev = severityOf(r);
                const active = selected?.id === r.id;
                return (
                  <li key={r.id}>
                    <button
                      type="button"
                      onClick={() => onSelect(r)}
                      className={`flex w-full items-center gap-3 px-4 py-3.5 text-start transition ${
                        active ? 'bg-[color-mix(in_srgb,var(--accent)_8%,transparent)] ring-1 ring-inset ring-[color:var(--accent)]' : 'hover:bg-[color-mix(in_srgb,var(--accent)_4%,transparent)]'
                      }`}
                    >
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                          sev === 'critical' ? 'bg-rose-100 text-rose-600' : sev === 'attention' ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        {sev === 'critical' ? <AlertTriangle className="h-4 w-4" /> : sev === 'attention' ? <Wrench className="h-4 w-4" /> : <TrendingUp className="h-4 w-4" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-bold text-[color:var(--text)]">{titleOf(r, isAr)}</div>
                        <div className="truncate text-[11px] text-[color:var(--muted)]">{bodyOf(r, isAr)}</div>
                      </div>
                      <div className="hidden shrink-0 text-end sm:block">
                        <div className="text-[10px] font-bold text-[color:var(--muted)]">{categoryLabel(r.category, isAr)}</div>
                        <div className="text-[10px] text-[color:var(--muted)]">
                          {r.updated_at || r.created_at
                            ? new Date(r.updated_at || r.created_at || '').toLocaleDateString(isAr ? 'ar-SA' : 'en-GB')
                            : '—'}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-black ${
                          sev === 'critical'
                            ? 'bg-rose-100 text-rose-700'
                            : sev === 'attention'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {severityLabel(sev, isAr)}
                      </span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-[color:var(--muted)] rtl:rotate-180" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="flex items-center justify-between border-t border-[color:var(--border)] px-4 py-2.5 text-[11px] text-[color:var(--muted)]">
            <span>
              {isAr
                ? `عرض ${(safePage - 1) * PAGE_SIZE + (slice.length ? 1 : 0)}–${(safePage - 1) * PAGE_SIZE + slice.length} من ${filtered.length}`
                : `Showing ${(safePage - 1) * PAGE_SIZE + (slice.length ? 1 : 0)}–${(safePage - 1) * PAGE_SIZE + slice.length} of ${filtered.length}`}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-[color:var(--border)] p-1 disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5 rtl:rotate-180" />
              </button>
              <span className="px-2 font-bold">{safePage}</span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="rounded-lg border border-[color:var(--border)] p-1 disabled:opacity-40"
              >
                <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180" />
              </button>
            </div>
          </div>
        </div>

        <div className={`${cardClass} sticky top-2 self-start p-4 lg:col-span-2`}>
          {!selected ? (
            <p className="py-10 text-center text-xs text-[color:var(--muted)]">
              {isAr ? 'اختر فرصة لعرض التفاصيل' : 'Select an opportunity'}
            </p>
          ) : (
            <>
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                    severityOf(selected) === 'critical'
                      ? 'bg-rose-100 text-rose-700'
                      : severityOf(selected) === 'attention'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  {severityLabel(severityOf(selected), isAr)}
                </span>
                <span className="text-[10px] font-bold text-[color:var(--muted)]">
                  {categoryLabel(selected.category, isAr)}
                </span>
              </div>
              <h2 className="text-lg font-black text-[color:var(--text)]">{titleOf(selected, isAr)}</h2>
              <p className="mt-2 text-xs leading-relaxed text-[color:var(--muted)]">{bodyOf(selected, isAr)}</p>

              <div className="mt-4 space-y-3">
                <div>
                  <div className="mb-1 flex items-center gap-1 text-[11px] font-black text-[color:var(--text)]">
                    <Search className="h-3.5 w-3.5 text-[color:var(--accent)]" />
                    {isAr ? 'تحليل السبب' : 'Root Cause Analysis'}
                  </div>
                  <p className="text-xs text-[color:var(--muted)]">{reasonOf(selected, isAr)}</p>
                </div>
                <div>
                  <div className="mb-1 flex items-center gap-1 text-[11px] font-black text-[color:var(--text)]">
                    <Sparkles className="h-3.5 w-3.5 text-[color:var(--accent)]" />
                    {isAr ? 'الحلول المقترحة' : 'Recommended Solutions'}
                  </div>
                  <ul className="space-y-1">
                    {(selected.allowed_actions || []).slice(0, 3).map((a) => (
                      <li key={a.id} className="rounded-lg border border-[color:var(--border)] px-2.5 py-1.5 text-[11px] font-semibold">
                        {allowedActionLabel(a, isAr)}
                      </li>
                    ))}
                    {(selected.allowed_actions || []).length === 0 && (
                      <li className="text-[11px] text-[color:var(--muted)]">
                        {stepsOf(selected, isAr)[0] || (isAr ? 'لا حلول بعد' : 'No solutions yet')}
                      </li>
                    )}
                  </ul>
                </div>
              </div>

              <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={() => onOpenChat(selected)}
                  className="unity-btn-primary flex-1 rounded-xl px-3 py-2.5 text-xs font-bold"
                >
                  {isAr ? 'ناقش الحل' : 'Discuss Solution'}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenDetail(selected)}
                  className="flex-1 rounded-xl border border-[color:var(--accent)] px-3 py-2.5 text-xs font-bold text-[color:var(--accent)]"
                >
                  {isAr ? 'عرض التفاصيل' : 'View Details'}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
