import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Coins,
  FileText,
  Link2,
  Mail,
  Megaphone,
  Send,
  ShoppingBag,
  ShoppingCart,
  Users,
  Wallet,
  XCircle,
  Zap,
} from 'lucide-react';
import type { SmsCenterTab, SmsOverviewResponse } from '../../../services/smsCenterService';
import { SmsStatusBadge, SmsTypePill } from './SmsStatusBadge';

interface Props {
  overview: SmsOverviewResponse | null;
  days: 7 | 14 | 30 | 90;
  onChangeDays: (d: 7 | 14 | 30 | 90) => void;
  onNavigateTab: (tab: SmsCenterTab) => void;
  isAr: boolean;
}

export const SmsOverviewTab: React.FC<Props> = ({
  overview,
  days,
  onChangeDays,
  onNavigateTab,
  isAr,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const kpis = overview?.kpis ?? {
    balance_sms: 0,
    messages_sent: 0,
    delivered: 0,
    failed: 0,
    scheduled: 0,
    blocked: 0,
    delivery_rate: 0,
    failure_rate: 0,
    total_cost_sar: 0,
    total_segments: 0,
  };
  const series = overview?.usage_series ?? [];
  const recent = overview?.recent_messages ?? [];
  const integrations = overview?.integrations;
  const settings = overview?.settings;

  const chart = useMemo(() => {
    const W = 720;
    const H = 210;
    const padL = 36;
    const padR = 14;
    const padT = 22;
    const padB = 28;
    const innerW = W - padL - padR;
    const innerH = H - padT - padB;
    const maxVal = Math.max(10, ...series.map((p) => p.sent));
    const n = series.length;
    const points = series.map((p, i) => {
      const x = n <= 1 ? padL + innerW / 2 : padL + (i / (n - 1)) * innerW;
      const y = padT + innerH - (p.sent / maxVal) * innerH;
      return { x, y, ...p };
    });

    let linePath = '';
    if (points.length === 1) {
      linePath = `M ${points[0].x} ${points[0].y}`;
    } else if (points.length > 1) {
      linePath = points
        .map((pt, i) => {
          if (i === 0) return `M ${pt.x} ${pt.y}`;
          const prev = points[i - 1];
          const cx = (prev.x + pt.x) / 2;
          return `C ${cx} ${prev.y}, ${cx} ${pt.y}, ${pt.x} ${pt.y}`;
        })
        .join(' ');
    }
    const areaPath =
      points.length > 0
        ? `${linePath} L ${points[points.length - 1].x} ${padT + innerH} L ${points[0].x} ${padT + innerH} Z`
        : '';

    const peakIdx =
      points.length > 0
        ? points.reduce((best, p, i) => (p.sent > points[best].sent ? i : best), 0)
        : -1;

    return { W, H, padL, padT, innerH, maxVal, points, linePath, areaPath, peakIdx };
  }, [series]);

  const activePoint =
    hoveredIdx !== null && chart.points[hoveredIdx]
      ? chart.points[hoveredIdx]
      : chart.peakIdx >= 0 && chart.points[chart.peakIdx]?.sent > 0
        ? chart.points[chart.peakIdx]
        : null;

  const formatShortDate = (iso: string) => {
    try {
      const d = new Date(`${iso}T00:00:00`);
      return d.toLocaleDateString(isAr ? 'ar-SA' : 'en-US', { month: 'short', day: 'numeric' });
    } catch {
      return iso;
    }
  };

  return (
    <div className="space-y-5">
      {/* Honest Provider Status Banner when not connected */}
      {settings && !settings.provider_ready ? (
        <div className="smsc-card p-4 border-amber-500/40 bg-amber-500/8 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold">
                {isAr ? 'مزود الرسائل النصية غير متصل بعد' : 'SMS Provider Not Connected Yet'}
              </p>
              <p className="text-xs mt-0.5" style={{ color: 'var(--smsc-muted)' }}>
                {isAr
                  ? settings.provider_status_reason_ar ||
                    'اربط حساب تقنيات أو يونيفونيك أو مسجات أو تويليو من إعدادات الرسائل لتفعيل الإرسال الحقيقي.'
                  : settings.provider_status_reason ||
                    'Connect Taqnyat, Unifonic, Msegat, or Twilio in SMS Settings to enable real SMS delivery.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('settings')}
            className="smsc-btn-primary px-4 py-2 rounded-xl text-xs shrink-0"
          >
            {isAr ? 'إعداد المزود الآن' : 'Configure Provider'}
          </button>
        </div>
      ) : null}

      {/* Top Row: Balance Hero Card + 4 KPI Cards (matches SMS Dashboard design) */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-6 gap-4">
        {/* Hero Balance Card (spans 2 cols on xl) */}
        <div className="smsc-balance-hero p-5 xl:col-span-2 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-white/85">
                {isAr ? 'رصيد الرسائل النصية' : 'SMS Balance'}
              </p>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span className="text-3xl font-black tracking-tight">
                  {kpis.balance_sms.toLocaleString(isAr ? 'ar-SA' : 'en-US')}
                </span>
                <span className="text-sm font-bold text-white/90">
                  {isAr ? 'رسالة' : 'SMS'}
                </span>
              </div>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-white/15 backdrop-blur-xs flex items-center justify-center">
              <Mail className="w-6 h-6 text-white" />
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('wallet')}
            className="smsc-btn-gold w-fit px-4 py-2 rounded-xl text-xs inline-flex items-center gap-2"
          >
            <ShoppingCart className="w-4 h-4" />
            <span>{isAr ? 'شراء باقة رسائل' : 'Buy SMS Package'}</span>
            <ArrowRight className={`w-3.5 h-3.5 ${isAr ? 'rotate-180' : ''}`} />
          </button>
        </div>

        {/* Messages Sent */}
        <div className="smsc-card p-4 flex flex-col justify-between">
          <div className="w-9 h-9 rounded-xl bg-sky-500/15 text-sky-500 flex items-center justify-center">
            <Send className="w-4 h-4" />
          </div>
          <div className="mt-3">
            <p className="text-xs font-semibold" style={{ color: 'var(--smsc-muted)' }}>
              {isAr ? 'الرسائل المرسلة' : 'Messages Sent'}
            </p>
            <p className="text-2xl font-black mt-1">
              {kpis.messages_sent.toLocaleString(isAr ? 'ar-SA' : 'en-US')}
            </p>
          </div>
        </div>

        {/* Delivered */}
        <div className="smsc-card p-4 flex flex-col justify-between">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center">
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div className="mt-3">
            <p className="text-xs font-semibold" style={{ color: 'var(--smsc-muted)' }}>
              {isAr ? 'تم تسليمها' : 'Delivered'}
            </p>
            <div className="mt-1 flex items-center gap-2">
              <p className="text-2xl font-black">
                {kpis.delivered.toLocaleString(isAr ? 'ar-SA' : 'en-US')}
              </p>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                {kpis.delivery_rate}%
              </span>
            </div>
          </div>
        </div>

        {/* Failed */}
        <div className="smsc-card p-4 flex flex-col justify-between">
          <div className="w-9 h-9 rounded-xl bg-rose-500/15 text-rose-500 flex items-center justify-center">
            <XCircle className="w-4 h-4" />
          </div>
          <div className="mt-3">
            <p className="text-xs font-semibold" style={{ color: 'var(--smsc-muted)' }}>
              {isAr ? 'فشل الإرسال' : 'Failed'}
            </p>
            <div className="mt-1 flex items-center gap-2">
              <p className="text-2xl font-black">
                {kpis.failed.toLocaleString(isAr ? 'ar-SA' : 'en-US')}
              </p>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-500/15 text-rose-600 dark:text-rose-400">
                {kpis.failure_rate}%
              </span>
            </div>
          </div>
        </div>

        {/* Total Cost */}
        <div className="smsc-card p-4 flex flex-col justify-between">
          <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center">
            <Coins className="w-4 h-4" />
          </div>
          <div className="mt-3">
            <p className="text-xs font-semibold" style={{ color: 'var(--smsc-muted)' }}>
              {isAr ? 'إجمالي التكلفة' : 'Total Cost'}
            </p>
            <p className="text-2xl font-black mt-1">
              {isAr
                ? `${kpis.total_cost_sar.toFixed(2)} ر.س`
                : `SAR ${kpis.total_cost_sar.toFixed(2)}`}
            </p>
          </div>
        </div>
      </div>

      {/* Middle Row: SMS Usage Area Chart + Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* SMS Usage Chart */}
        <div className="smsc-card p-5 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-sm font-black">
                {isAr ? 'استخدام الرسائل النصية' : 'SMS Usage'}
              </h3>
              <p className="text-xs mt-0.5" style={{ color: 'var(--smsc-muted)' }}>
                {isAr
                  ? 'إحصائيات الإرسال الفعلية المسجلة خلال الفترة المختارة'
                  : 'Real recorded SMS dispatches across the selected period'}
              </p>
            </div>
            <select
              value={days}
              onChange={(e) => onChangeDays(Number(e.target.value) as 7 | 14 | 30 | 90)}
              className="smsc-input !w-auto !py-1.5 !px-3 text-xs font-bold"
              aria-label={isAr ? 'الفترة الزمنية' : 'Date range'}
            >
              <option value={7}>{isAr ? 'آخر 7 أيام' : 'Last 7 Days'}</option>
              <option value={14}>{isAr ? 'آخر 14 يوماً' : 'Last 14 Days'}</option>
              <option value={30}>{isAr ? 'آخر 30 يوماً' : 'Last 30 Days'}</option>
              <option value={90}>{isAr ? 'آخر 90 يوماً' : 'Last 90 Days'}</option>
            </select>
          </div>

          <div className="relative w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${chart.W} ${chart.H}`}
              className="w-full h-[210px] min-w-[420px]"
              role="img"
              aria-label={isAr ? 'مخطط استخدام الرسائل النصية' : 'SMS usage chart'}
            >
              <defs>
                <linearGradient id="smscAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--portal-500, #14b8a6)" stopOpacity="0.48" />
                  <stop offset="100%" stopColor="var(--portal-500, #14b8a6)" stopOpacity="0.03" />
                </linearGradient>
              </defs>

              {/* Horizontal grid lines */}
              {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                const y = chart.padT + chart.innerH * (1 - ratio);
                const val = Math.round(chart.maxVal * ratio);
                return (
                  <g key={ratio}>
                    <line
                      x1={chart.padL}
                      x2={chart.W - 14}
                      y1={y}
                      y2={y}
                      stroke="currentColor"
                      strokeOpacity="0.09"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={chart.padL - 8}
                      y={y + 4}
                      textAnchor="end"
                      fontSize="10"
                      fill="currentColor"
                      opacity="0.55"
                    >
                      {val}
                    </text>
                  </g>
                );
              })}

              {chart.areaPath ? <path d={chart.areaPath} fill="url(#smscAreaGrad)" /> : null}
              {chart.linePath ? (
                <path
                  d={chart.linePath}
                  fill="none"
                  stroke="var(--portal-500, #14b8a6)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              ) : null}

              {/* Interactive points */}
              {chart.points.map((pt, idx) => {
                const showTick =
                  chart.points.length <= 10 ||
                  idx === 0 ||
                  idx === chart.points.length - 1 ||
                  idx % Math.ceil(chart.points.length / 7) === 0;
                const isActive = activePoint?.date === pt.date;
                return (
                  <g
                    key={pt.date}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    style={{ cursor: 'pointer' }}
                  >
                    <circle cx={pt.x} cy={pt.y} r="10" fill="transparent" />
                    {isActive ? (
                      <>
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r="6.5"
                          fill="var(--portal-400, #2dd4bf)"
                          fillOpacity="0.28"
                        />
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r="3.8"
                          fill="#ffffff"
                          stroke="var(--portal-500, #14b8a6)"
                          strokeWidth="2.2"
                        />
                      </>
                    ) : null}
                    {showTick ? (
                      <text
                        x={pt.x}
                        y={chart.H - 6}
                        textAnchor="middle"
                        fontSize="10"
                        fill="currentColor"
                        opacity="0.55"
                      >
                        {formatShortDate(pt.date)}
                      </text>
                    ) : null}
                  </g>
                );
              })}
            </svg>

            {activePoint ? (
              <div
                className="inline-flex items-center gap-2 px-3 py-1 rounded-lg text-xs font-bold mt-1"
                style={{ background: 'var(--smsc-surface-2)', border: '1px solid var(--smsc-border)' }}
              >
                <span>{formatShortDate(activePoint.date)}:</span>
                <span style={{ color: 'var(--smsc-brand)' }}>
                  {activePoint.sent} {isAr ? 'مرسلة' : 'Sent'}
                </span>
                <span className="text-emerald-500">
                  {activePoint.delivered} {isAr ? 'مُسلَّمة' : 'Delivered'}
                </span>
              </div>
            ) : null}
          </div>
        </div>

        {/* Quick Actions 2x2 Grid */}
        <div className="smsc-card p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-4">
              <Zap className="w-4 h-4 text-amber-500" />
              <h3 className="text-sm font-black">
                {isAr ? 'إجراءات سريعة' : 'Quick Actions'}
              </h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onNavigateTab('customer-messages')}
                className="smsc-quick-tile"
              >
                <div className="w-9 h-9 rounded-xl bg-teal-500/15 text-teal-500 flex items-center justify-center shrink-0">
                  <Send className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold truncate">
                    {isAr ? 'إرسال رسالة' : 'Send SMS'}
                  </p>
                  <p className="text-[11px] truncate" style={{ color: 'var(--smsc-muted)' }}>
                    {isAr ? 'لعميل أو مجموعة' : 'To a customer or group'}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigateTab('campaigns')}
                className="smsc-quick-tile"
              >
                <div className="w-9 h-9 rounded-xl bg-sky-500/15 text-sky-500 flex items-center justify-center shrink-0">
                  <Megaphone className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold truncate">
                    {isAr ? 'حملة جديدة' : 'New Campaign'}
                  </p>
                  <p className="text-[11px] truncate" style={{ color: 'var(--smsc-muted)' }}>
                    {isAr ? 'رسائل ترويجية' : 'Promotional SMS'}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigateTab('templates')}
                className="smsc-quick-tile"
              >
                <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center shrink-0">
                  <FileText className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold truncate">
                    {isAr ? 'استخدام قالب' : 'Use Template'}
                  </p>
                  <p className="text-[11px] truncate" style={{ color: 'var(--smsc-muted)' }}>
                    {isAr ? 'رسائل جاهزة للتعديل' : 'Ready-to-edit messages'}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigateTab('wallet')}
                className="smsc-quick-tile"
              >
                <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center shrink-0">
                  <Wallet className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold truncate">
                    {isAr ? 'شحن الرصيد' : 'Top Up Balance'}
                  </p>
                  <p className="text-[11px] truncate" style={{ color: 'var(--smsc-muted)' }}>
                    {isAr ? 'شراء باقة رسائل' : 'Buy an SMS package'}
                  </p>
                </div>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Row: Recent SMS Table + Integrated With Your Store */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Recent SMS */}
        <div className="smsc-card p-5 lg:col-span-2">
          <div className="flex items-center justify-between gap-3 mb-4">
            <h3 className="text-sm font-black">{isAr ? 'أحدث الرسائل النصية' : 'Recent SMS'}</h3>
            <button
              type="button"
              onClick={() => onNavigateTab('customer-messages')}
              className="text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              style={{ color: 'var(--smsc-brand)' }}
            >
              <span>{isAr ? 'عرض الكل' : 'View All'}</span>
              <ArrowRight className={`w-3.5 h-3.5 ${isAr ? 'rotate-180' : ''}`} />
            </button>
          </div>

          {recent.length === 0 ? (
            <div
              className="rounded-xl p-8 text-center border border-dashed"
              style={{ borderColor: 'var(--smsc-border)' }}
            >
              <Mail className="w-8 h-8 mx-auto opacity-40 mb-2" />
              <p className="text-sm font-bold">
                {isAr ? 'لا توجد رسائل نصية مسجلة حتى الآن' : 'No SMS messages recorded yet'}
              </p>
              <p className="text-xs mt-1" style={{ color: 'var(--smsc-muted)' }}>
                {isAr
                  ? 'ستظهر هنا كل الرسائل الحقيقية للطلبات والعملاء والحملات فور إرسالها.'
                  : 'Real order notifications, customer messages, and campaigns will appear here once sent.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr
                    className="border-b text-start"
                    style={{ borderColor: 'var(--smsc-border)', color: 'var(--smsc-muted)' }}
                  >
                    <th className="py-2.5 px-2 text-start font-bold">
                      {isAr ? 'الرسالة' : 'Message'}
                    </th>
                    <th className="py-2.5 px-2 text-start font-bold">
                      {isAr ? 'المستلم' : 'Recipient'}
                    </th>
                    <th className="py-2.5 px-2 text-start font-bold">{isAr ? 'النوع' : 'Type'}</th>
                    <th className="py-2.5 px-2 text-start font-bold">
                      {isAr ? 'الحالة' : 'Status'}
                    </th>
                    <th className="py-2.5 px-2 text-start font-bold">
                      {isAr ? 'التاريخ' : 'Date'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--smsc-border)' }}>
                  {recent.map((m) => (
                    <tr key={m.id} className="hover:bg-black/2 dark:hover:bg-white/3">
                      <td className="py-2.5 px-2 max-w-[260px] truncate font-medium" title={m.body}>
                        {m.body}
                      </td>
                      <td className="py-2.5 px-2 font-mono whitespace-nowrap" dir="ltr">
                        {m.recipient_phone}
                      </td>
                      <td className="py-2.5 px-2">
                        <SmsTypePill type={m.message_type} isAr={isAr} />
                      </td>
                      <td className="py-2.5 px-2">
                        <SmsStatusBadge status={m.status} isAr={isAr} />
                      </td>
                      <td
                        className="py-2.5 px-2 whitespace-nowrap"
                        style={{ color: 'var(--smsc-muted)' }}
                      >
                        {m.created_at?.slice(0, 16).replace('T', ' ')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Integrated With Your Store */}
        <div className="smsc-card p-5 space-y-3">
          <div className="flex items-center gap-2 mb-1">
            <Link2 className="w-4 h-4 text-amber-500" />
            <h3 className="text-sm font-black">
              {isAr ? 'متكامل مع متجرك' : 'Integrated With Your Store'}
            </h3>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('order-notifications')}
            className="smsc-quick-tile w-full justify-between"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center shrink-0">
                <ShoppingBag className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold truncate">
                  {isAr ? 'إشعارات الطلبات' : 'Order Notifications'}
                </p>
                <p className="text-[11px] truncate" style={{ color: 'var(--smsc-muted)' }}>
                  {isAr
                    ? `${integrations?.active_order_rules_count ?? 0} قواعد مفعّلة لتحديثات الطلبات`
                    : `${integrations?.active_order_rules_count ?? 0} active rules for order updates`}
                </p>
              </div>
            </div>
            <CheckCircle2
              className={`w-4 h-4 shrink-0 ${
                integrations?.order_notifications_active ? 'text-emerald-500' : 'text-slate-400'
              }`}
            />
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('customer-messages')}
            className="smsc-quick-tile w-full justify-between"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-teal-500/15 text-teal-500 flex items-center justify-center shrink-0">
                <Users className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold truncate">
                  {isAr ? 'التواصل مع العملاء' : 'Customer Engagement'}
                </p>
                <p className="text-[11px] truncate" style={{ color: 'var(--smsc-muted)' }}>
                  {isAr ? 'رسائل فردية وجماعية لعملائك' : 'Send individual & bulk SMS to customers'}
                </p>
              </div>
            </div>
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-500" />
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('campaigns')}
            className="smsc-quick-tile w-full justify-between"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-purple-500/15 text-purple-500 flex items-center justify-center shrink-0">
                <Megaphone className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold truncate">
                  {isAr ? 'المبيعات والتسويق' : 'Sales & Marketing'}
                </p>
                <p className="text-[11px] truncate" style={{ color: 'var(--smsc-muted)' }}>
                  {isAr
                    ? 'العروض الترويجية وكوبونات الخصم'
                    : 'Promotions, offers, and coupon campaigns'}
                </p>
              </div>
            </div>
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-500" />
          </button>
        </div>
      </div>
    </div>
  );
};
