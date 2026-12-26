import React from 'react';
import { BarChart3, Download, AlertCircle } from 'lucide-react';
import type { SmsReportsResponse } from '../../../services/smsCenterService';
import { SmsTypePill } from './SmsStatusBadge';

interface Props {
  reports: SmsReportsResponse | null;
  days: 7 | 14 | 30 | 90;
  onChangeDays: (d: 7 | 14 | 30 | 90) => void;
  isAr: boolean;
}

export const SmsReportsTab: React.FC<Props> = ({ reports, days, onChangeDays, isAr }) => {
  const byType = reports?.by_type ?? [];
  const daily = reports?.daily ?? [];
  const failures = reports?.failure_reasons ?? [];
  const campaigns = reports?.campaigns ?? [];

  const totals = byType.reduce(
    (acc, r) => ({
      sent: acc.sent + Number(r.sent || 0),
      delivered: acc.delivered + Number(r.delivered || 0),
      failed: acc.failed + Number(r.failed || 0),
      blocked: acc.blocked + Number(r.blocked || 0),
      segments: acc.segments + Number(r.segments || 0),
      cost: acc.cost + Number(r.cost_sar || 0),
    }),
    { sent: 0, delivered: 0, failed: 0, blocked: 0, segments: 0, cost: 0 },
  );
  const deliveryRate = totals.sent > 0 ? ((totals.delivered / totals.sent) * 100).toFixed(1) : '0.0';

  const exportCsv = () => {
    const headers = ['Date', 'Sent', 'Delivered', 'Failed', 'Cost_SAR'];
    const rows = daily.map((d) => [d.date, d.sent, d.delivered, d.failed, (d.cost_sar ?? 0).toFixed(4)]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `souqpoint-sms-report-${days}d.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-black">
            {isAr ? 'تقارير وتحليلات الرسائل النصية' : 'SMS Reports & Analytics'}
          </h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--smsc-muted)' }}>
            {isAr
              ? 'معدلات التسليم الفعلية والاستهلاك والتكاليف وأسباب الفشل لكل متجر.'
              : 'Real delivery rates, usage breakdown, costs in SAR, and failure diagnostics.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={days}
            onChange={(e) => onChangeDays(Number(e.target.value) as 7 | 14 | 30 | 90)}
            className="smsc-input !w-auto !py-2 text-xs font-bold"
          >
            <option value={7}>{isAr ? 'آخر 7 أيام' : 'Last 7 Days'}</option>
            <option value={14}>{isAr ? 'آخر 14 يوماً' : 'Last 14 Days'}</option>
            <option value={30}>{isAr ? 'آخر 30 يوماً' : 'Last 30 Days'}</option>
            <option value={90}>{isAr ? 'آخر 90 يوماً' : 'Last 90 Days'}</option>
          </select>
          <button
            type="button"
            onClick={exportCsv}
            className="smsc-btn-primary px-3.5 py-2 rounded-xl text-xs inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isAr ? 'تصدير CSV' : 'Export CSV'}</span>
          </button>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="smsc-card p-4">
          <p className="text-[11px] font-bold" style={{ color: 'var(--smsc-muted)' }}>
            {isAr ? 'الرسائل المرسلة' : 'Sent'}
          </p>
          <p className="text-2xl font-black mt-1">{totals.sent}</p>
        </div>
        <div className="smsc-card p-4">
          <p className="text-[11px] font-bold" style={{ color: 'var(--smsc-muted)' }}>
            {isAr ? 'معدل التسليم' : 'Delivery Rate'}
          </p>
          <p className="text-2xl font-black mt-1 text-emerald-500">{deliveryRate}%</p>
        </div>
        <div className="smsc-card p-4">
          <p className="text-[11px] font-bold" style={{ color: 'var(--smsc-muted)' }}>
            {isAr ? 'فشل / محجوبة' : 'Failed / Blocked'}
          </p>
          <p className="text-2xl font-black mt-1 text-rose-500">
            {totals.failed} / {totals.blocked}
          </p>
        </div>
        <div className="smsc-card p-4">
          <p className="text-[11px] font-bold" style={{ color: 'var(--smsc-muted)' }}>
            {isAr ? 'إجمالي الأجزاء' : 'Total SMS Parts'}
          </p>
          <p className="text-2xl font-black mt-1">{totals.segments}</p>
        </div>
        <div className="smsc-card p-4">
          <p className="text-[11px] font-bold" style={{ color: 'var(--smsc-muted)' }}>
            {isAr ? 'إجمالي التكلفة' : 'Total Cost'}
          </p>
          <p className="text-2xl font-black mt-1 text-amber-500">
            {isAr ? `${totals.cost.toFixed(2)} ر.س` : `SAR ${totals.cost.toFixed(2)}`}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Breakdown by Message Type */}
        <div className="smsc-card p-5 lg:col-span-7 space-y-3">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-teal-500" />
            <h3 className="text-sm font-black">
              {isAr ? 'الأداء حسب نوع الرسالة' : 'Performance by Message Type'}
            </h3>
          </div>
          {byType.length === 0 ? (
            <p className="text-xs py-6 text-center" style={{ color: 'var(--smsc-muted)' }}>
              {isAr ? 'لا توجد بيانات كافية في هذه الفترة.' : 'No recorded SMS activity in this period.'}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b" style={{ borderColor: 'var(--smsc-border)', color: 'var(--smsc-muted)' }}>
                    <th className="py-2 text-start font-bold">{isAr ? 'النوع' : 'Type'}</th>
                    <th className="py-2 text-start font-bold">{isAr ? 'مرسلة' : 'Sent'}</th>
                    <th className="py-2 text-start font-bold">{isAr ? 'مُسلَّمة' : 'Delivered'}</th>
                    <th className="py-2 text-start font-bold">{isAr ? 'فشلت' : 'Failed'}</th>
                    <th className="py-2 text-start font-bold">{isAr ? 'الأجزاء' : 'Parts'}</th>
                    <th className="py-2 text-start font-bold">{isAr ? 'التكلفة (ر.س)' : 'Cost (SAR)'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--smsc-border)' }}>
                  {byType.map((row) => (
                    <tr key={row.message_type}>
                      <td className="py-2.5">
                        <SmsTypePill type={row.message_type} isAr={isAr} />
                      </td>
                      <td className="py-2.5 font-bold">{row.sent}</td>
                      <td className="py-2.5 font-bold text-emerald-500">{row.delivered}</td>
                      <td className="py-2.5 font-bold text-rose-500">{row.failed}</td>
                      <td className="py-2.5">{row.segments}</td>
                      <td className="py-2.5 font-bold">{Number(row.cost_sar || 0).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Failure & Blocked Diagnostics */}
        <div className="smsc-card p-5 lg:col-span-5 space-y-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-500" />
            <h3 className="text-sm font-black">
              {isAr ? 'أسباب عدم التسليم والحجب' : 'Failure & Blocked Reasons'}
            </h3>
          </div>
          {failures.length === 0 ? (
            <p className="text-xs py-6 text-center" style={{ color: 'var(--smsc-muted)' }}>
              {isAr ? 'لا توجد أخطاء مسجلة في هذه الفترة.' : 'No failure or blocked reasons recorded.'}
            </p>
          ) : (
            <div className="space-y-2">
              {failures.map((f, i) => (
                <div
                  key={`${f.reason}-${i}`}
                  className="p-2.5 rounded-xl flex items-center justify-between gap-2 text-xs"
                  style={{ background: 'var(--smsc-surface-2)' }}
                >
                  <span className="line-clamp-2">{f.reason}</span>
                  <span className="px-2 py-0.5 rounded-full font-black bg-rose-500/15 text-rose-500 shrink-0">
                    {f.count}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Campaign Performance */}
      {campaigns.length > 0 ? (
        <div className="smsc-card p-5 space-y-3">
          <h3 className="text-sm font-black">
            {isAr ? 'ملخص أداء الحملات' : 'Campaign Performance Summary'}
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b" style={{ borderColor: 'var(--smsc-border)', color: 'var(--smsc-muted)' }}>
                  <th className="py-2 text-start font-bold">{isAr ? 'الحملة' : 'Campaign'}</th>
                  <th className="py-2 text-start font-bold">{isAr ? 'مستهدف' : 'Targeted'}</th>
                  <th className="py-2 text-start font-bold">{isAr ? 'مرسلة' : 'Sent'}</th>
                  <th className="py-2 text-start font-bold">{isAr ? 'مُسلَّمة' : 'Delivered'}</th>
                  <th className="py-2 text-start font-bold">{isAr ? 'فشلت' : 'Failed'}</th>
                  <th className="py-2 text-start font-bold">{isAr ? 'التكلفة (ر.س)' : 'Cost (SAR)'}</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--smsc-border)' }}>
                {campaigns.map((c) => (
                  <tr key={c.id}>
                    <td className="py-2.5 font-bold">{c.name}</td>
                    <td className="py-2.5">{c.total_targeted}</td>
                    <td className="py-2.5 text-sky-500 font-bold">{c.total_sent}</td>
                    <td className="py-2.5 text-emerald-500 font-bold">{c.total_delivered}</td>
                    <td className="py-2.5 text-rose-500 font-bold">{c.total_failed}</td>
                    <td className="py-2.5 font-bold">{Number(c.actual_cost_sar || 0).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </div>
  );
};
