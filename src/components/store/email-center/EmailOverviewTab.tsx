import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Bot,
  Calendar,
  FileText,
  Mail,
  MailCheck,
  MailOpen,
  Megaphone,
  MousePointerClick,
  Send,
  Settings,
  Zap,
} from 'lucide-react';
import type { EmailCenterTab, EmailOverviewResponse } from '../../../services/emailCenterService';
import { EmailStatusBadge } from './EmailStatusBadge';

interface Props {
  overview: EmailOverviewResponse | null;
  days: 7 | 14 | 30 | 90;
  onChangeDays: (d: 7 | 14 | 30 | 90) => void;
  onNavigateTab: (tab: EmailCenterTab) => void;
  isAr: boolean;
}

type PerfMetric = 'sent' | 'delivered' | 'opened' | 'clicked' | 'bounced';

export const EmailOverviewTab: React.FC<Props> = ({
  overview,
  days,
  onChangeDays,
  onNavigateTab,
  isAr,
}) => {
  const [metric, setMetric] = useState<PerfMetric>('sent');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const kpis = overview?.kpis ?? {
    emails_sent: 0,
    sent_delta_pct: 0,
    delivered: 0,
    delivery_rate: 0,
    opened: 0,
    open_rate: 0,
    clicked: 0,
    click_rate: 0,
    bounced: 0,
    bounce_rate: 0,
    failed: 0,
    failure_rate: 0,
    scheduled: 0,
    blocked: 0,
    unopened: 0,
    total_cost_sar: 0,
  };
  const engagement = overview?.engagement ?? {
    total: 0,
    opened: 0,
    opened_pct: 0,
    clicked: 0,
    clicked_pct: 0,
    bounced: 0,
    bounced_pct: 0,
    unopened: 0,
    unopened_pct: 0,
  };
  const series = overview?.performance_series ?? [];
  const recentCampaigns = overview?.recent_campaigns ?? [];
  const settings = overview?.settings;
  const numFmt = isAr ? 'ar-SA' : 'en-US';

  const chart = useMemo(() => {
    const W = 720;
    const H = 220;
    const padL = 42;
    const padR = 16;
    const padT = 22;
    const padB = 30;
    const innerW = W - padL - padR;
    const innerH = H - padT - padB;
    const vals = series.map((p) => p[metric]);
    const maxVal = Math.max(5, ...vals);
    const n = series.length;
    const points = series.map((p, i) => {
      const x = n <= 1 ? padL + innerW / 2 : padL + (i / (n - 1)) * innerW;
      const y = padT + innerH - (p[metric] / maxVal) * innerH;
      return { x, y, val: p[metric], ...p };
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

    return { W, H, padL, padT, innerH, maxVal, points, linePath, areaPath };
  }, [series, metric]);

  // Donut Ring SVG math
  const donut = useMemo(() => {
    const r = 64;
    const circ = 2 * Math.PI * r;
    const segs = [
      { key: 'opened', pct: engagement.opened_pct, color: '#22d3ee' },
      { key: 'clicked', pct: engagement.clicked_pct, color: '#f5c35b' },
      { key: 'bounced', pct: engagement.bounced_pct, color: '#a78bfa' },
      { key: 'unopened', pct: engagement.unopened_pct, color: '#64748b' },
    ];
    const totalPct = segs.reduce((s, x) => s + x.pct, 0);
    let offset = 0;
    const arcs = segs.map((seg) => {
      const norm = totalPct > 0 ? (seg.pct / Math.max(100, totalPct)) * circ : 0;
      const arc = { ...seg, dash: `${norm} ${circ}`, offset: -offset };
      offset += norm;
      return arc;
    });
    return { r, circ, arcs };
  }, [engagement]);

  const formatShortDate = (iso: string) => {
    try {
      const d = new Date(`${iso}T00:00:00`);
      return d.toLocaleDateString(numFmt, { month: 'short', day: 'numeric' });
    } catch {
      return iso;
    }
  };

  const activePoint = hoveredIdx !== null && chart.points[hoveredIdx] ? chart.points[hoveredIdx] : null;

  return (
    <div className="space-y-5">
      {/* Honest Provider Status Banner when not configured */}
      {settings && !settings.provider_ready ? (
        <div className="emc-card p-4 border-amber-500/40 bg-amber-500/8 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-extrabold">
                {isAr
                  ? 'مزود خدمة البريد الإلكتروني غير مُعدّ بعد'
                  : 'Email Service Provider Not Connected Yet'}
              </div>
              <p className="text-xs mt-0.5" style={{ color: 'var(--emc-muted)' }}>
                {isAr
                  ? settings.provider_status_reason_ar ||
                    'اربط Resend أو SendGrid أو Postmark أو Mailgun أو Brevo أو SMTP للإرسال الحقيقي. لا يتم عرض أي إحصائيات وهمية.'
                  : settings.provider_status_reason ||
                    'Connect Resend, SendGrid, Postmark, Mailgun, Brevo, or SMTP for real email delivery. Zero simulated stats are shown.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('settings')}
            className="emc-btn-primary px-4 py-2 rounded-xl text-xs inline-flex items-center gap-1.5 shrink-0"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>{isAr ? 'إعداد مزود البريد' : 'Configure Provider'}</span>
          </button>
        </div>
      ) : null}

      {/* Top Timeframe Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-bold" style={{ color: 'var(--emc-muted)' }}>
          <span>
            {isAr ? 'معدل الارتداد:' : 'Bounce Rate:'}{' '}
            <strong className="text-purple-500">{kpis.bounce_rate}%</strong> ({kpis.bounced.toLocaleString(numFmt)})
          </span>
          <span>•</span>
          <span>
            {isAr ? 'فشل الإرسال:' : 'Failed:'}{' '}
            <strong className="text-rose-500">{kpis.failed.toLocaleString(numFmt)}</strong>
          </span>
          {kpis.scheduled > 0 ? (
            <>
              <span>•</span>
              <span>
                {isAr ? 'مجدولة:' : 'Scheduled:'}{' '}
                <strong className="text-blue-500">{kpis.scheduled.toLocaleString(numFmt)}</strong>
              </span>
            </>
          ) : null}
        </div>
        <div className="inline-flex items-center gap-2 emc-card px-3 py-1.5">
          <Calendar className="w-3.5 h-3.5 text-teal-500" />
          <select
            value={days}
            onChange={(e) => onChangeDays(Number(e.target.value) as 7 | 14 | 30 | 90)}
            className="bg-transparent text-xs font-bold outline-none cursor-pointer"
            style={{ color: 'var(--emc-text)' }}
          >
            <option value={7}>{isAr ? 'آخر 7 أيام' : 'Last 7 Days'}</option>
            <option value={14}>{isAr ? 'آخر 14 يوماً' : 'Last 14 Days'}</option>
            <option value={30}>{isAr ? 'آخر 30 يوماً' : 'Last 30 Days'}</option>
            <option value={90}>{isAr ? 'آخر 90 يوماً' : 'Last 90 Days'}</option>
          </select>
        </div>
      </div>

      {/* 4 Primary KPI Cards (matching Overview reference) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="emc-kpi-card">
          <div className="emc-kpi-icon bg-cyan-500/15 text-cyan-500">
            <Send className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold" style={{ color: 'var(--emc-muted)' }}>
              {isAr ? 'الرسائل المرسلة' : 'Emails Sent'}
            </div>
            <div className="flex items-baseline justify-between gap-2 mt-1">
              <div className="text-2xl font-black tracking-tight">
                {kpis.emails_sent.toLocaleString(numFmt)}
              </div>
              {kpis.emails_sent > 0 ? (
                <span className="text-xs font-extrabold text-emerald-500">
                  {kpis.sent_delta_pct >= 0 ? `+${kpis.sent_delta_pct}%` : `${kpis.sent_delta_pct}%`}
                </span>
              ) : null}
            </div>
          </div>
        </div>

        <div className="emc-kpi-card">
          <div className="emc-kpi-icon bg-teal-500/15 text-teal-500">
            <MailCheck className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold" style={{ color: 'var(--emc-muted)' }}>
              {isAr ? 'تم تسليمها' : 'Delivered'}
            </div>
            <div className="flex items-baseline justify-between gap-2 mt-1">
              <div className="text-2xl font-black tracking-tight">
                {kpis.delivered.toLocaleString(numFmt)}
              </div>
              <span className="text-xs font-extrabold text-teal-500">{kpis.delivery_rate}%</span>
            </div>
          </div>
        </div>

        <div className="emc-kpi-card">
          <div className="emc-kpi-icon bg-amber-500/15 text-amber-500">
            <MailOpen className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold" style={{ color: 'var(--emc-muted)' }}>
              {isAr ? 'تم فتحها' : 'Opened'}
            </div>
            <div className="flex items-baseline justify-between gap-2 mt-1">
              <div className="text-2xl font-black tracking-tight">
                {kpis.opened.toLocaleString(numFmt)}
              </div>
              <span className="text-xs font-extrabold text-emerald-500">{kpis.open_rate}%</span>
            </div>
          </div>
        </div>

        <div className="emc-kpi-card">
          <div className="emc-kpi-icon bg-yellow-500/15 text-yellow-500">
            <MousePointerClick className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold" style={{ color: 'var(--emc-muted)' }}>
              {isAr ? 'النقرات' : 'Clicked'}
            </div>
            <div className="flex items-baseline justify-between gap-2 mt-1">
              <div className="text-2xl font-black tracking-tight">
                {kpis.clicked.toLocaleString(numFmt)}
              </div>
              <span className="text-xs font-extrabold text-cyan-500">{kpis.click_rate}%</span>
            </div>
          </div>
        </div>
      </div>

      {/* Middle Row: Email Performance Area Chart + Email Engagement Donut */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="emc-card p-5 lg:col-span-7 flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-amber-400" />
              <h2 className="text-sm font-black">{isAr ? 'أداء البريد الإلكتروني' : 'Email Performance'}</h2>
            </div>
            <select
              value={metric}
              onChange={(e) => setMetric(e.target.value as PerfMetric)}
              className="emc-input !w-auto !py-1.5 !px-3 text-xs font-bold cursor-pointer"
            >
              <option value="sent">{isAr ? 'الرسائل المرسلة' : 'Emails Sent'}</option>
              <option value="delivered">{isAr ? 'تم التسليم' : 'Delivered'}</option>
              <option value="opened">{isAr ? 'مفتوحة' : 'Opened'}</option>
              <option value="clicked">{isAr ? 'نقرات' : 'Clicked'}</option>
              <option value="bounced">{isAr ? 'مرتدة' : 'Bounced'}</option>
            </select>
          </div>

          {activePoint ? (
            <div
              className="mb-2 px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-3 self-start"
              style={{ background: 'var(--emc-teal-soft)', color: 'var(--emc-brand)' }}
            >
              <span>{formatShortDate(activePoint.date)}</span>
              <span>
                {isAr ? 'العدد:' : 'Count:'} {activePoint.val.toLocaleString(numFmt)}
              </span>
            </div>
          ) : null}

          <div className="w-full overflow-x-auto">
            <svg viewBox={`0 0 ${chart.W} ${chart.H}`} className="w-full h-[220px] min-w-[460px]">
              <defs>
                <linearGradient id="emcPerfGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.38" />
                  <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                const y = chart.padT + chart.innerH * (1 - t);
                const lbl = Math.round(chart.maxVal * t);
                return (
                  <g key={t}>
                    <line
                      x1={chart.padL}
                      y1={y}
                      x2={chart.W - 16}
                      y2={y}
                      stroke="currentColor"
                      strokeOpacity="0.1"
                      strokeDasharray="3 4"
                    />
                    <text
                      x={chart.padL - 8}
                      y={y + 4}
                      textAnchor="end"
                      fontSize="10"
                      fill="currentColor"
                      opacity="0.55"
                    >
                      {lbl}
                    </text>
                  </g>
                );
              })}

              {chart.areaPath ? <path d={chart.areaPath} fill="url(#emcPerfGrad)" /> : null}
              {chart.linePath ? (
                <path
                  d={chart.linePath}
                  fill="none"
                  stroke="#22d3ee"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                />
              ) : null}

              {chart.points.map((pt, idx) => {
                const showLabel =
                  chart.points.length <= 8 ||
                  idx === 0 ||
                  idx === chart.points.length - 1 ||
                  idx % Math.ceil(chart.points.length / 7) === 0;
                return (
                  <g key={pt.date}>
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={hoveredIdx === idx ? 5.5 : 3.2}
                      fill={hoveredIdx === idx ? '#f5c35b' : '#22d3ee'}
                      stroke="#0b1929"
                      strokeWidth="1.5"
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredIdx(idx)}
                      onMouseLeave={() => setHoveredIdx(null)}
                    />
                    {showLabel ? (
                      <text
                        x={pt.x}
                        y={chart.H - 8}
                        textAnchor="middle"
                        fontSize="10"
                        fill="currentColor"
                        opacity="0.6"
                      >
                        {formatShortDate(pt.date)}
                      </text>
                    ) : null}
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Right: Email Engagement Donut */}
        <div className="emc-card p-5 lg:col-span-5 flex flex-col justify-between">
          <div className="flex items-center gap-2 mb-4">
            <MailOpen className="w-4 h-4 text-amber-400" />
            <h2 className="text-sm font-black">{isAr ? 'تفاعل البريد الإلكتروني' : 'Email Engagement'}</h2>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-around gap-5 my-auto">
            <div className="relative w-44 h-44 shrink-0 flex items-center justify-center">
              <svg viewBox="0 0 160 160" className="w-full h-full -rotate-90">
                <circle
                  cx="80"
                  cy="80"
                  r={donut.r}
                  fill="none"
                  stroke="currentColor"
                  strokeOpacity="0.12"
                  strokeWidth="18"
                />
                {donut.arcs.map((arc) =>
                  arc.pct > 0 ? (
                    <circle
                      key={arc.key}
                      cx="80"
                      cy="80"
                      r={donut.r}
                      fill="none"
                      stroke={arc.color}
                      strokeWidth="18"
                      strokeDasharray={arc.dash}
                      strokeDashoffset={arc.offset}
                      strokeLinecap="butt"
                    />
                  ) : null,
                )}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <div className="text-2xl font-black leading-none">
                  {engagement.total.toLocaleString(numFmt)}
                </div>
                <div className="text-[11px] font-semibold mt-1" style={{ color: 'var(--emc-muted)' }}>
                  {isAr ? 'الإجمالي' : 'Total'}
                </div>
              </div>
            </div>

            <div className="space-y-3 w-full sm:w-auto min-w-[160px]">
              {[
                { labelEn: 'Opened', labelAr: 'مفتوحة', pct: engagement.opened_pct, color: '#22d3ee' },
                { labelEn: 'Clicked', labelAr: 'نقرات', pct: engagement.clicked_pct, color: '#f5c35b' },
                { labelEn: 'Bounced', labelAr: 'مرتدة', pct: engagement.bounced_pct, color: '#a78bfa' },
                { labelEn: 'Unopened', labelAr: 'غير مفتوحة', pct: engagement.unopened_pct, color: '#64748b' },
              ].map((item) => (
                <div key={item.labelEn} className="flex items-center justify-between gap-4 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: item.color }} />
                    <span className="font-semibold">{isAr ? item.labelAr : item.labelEn}</span>
                  </div>
                  <span className="font-black">{item.pct}%</span>
                </div>
              ))}
            </div>
          </div>

          <p className="text-[11px] mt-4" style={{ color: 'var(--emc-muted)' }}>
            {isAr
              ? 'تتحدث نسب التسليم والفتح والنقر والارتداد مباشرة من تنبيهات (Webhooks) مزود البريد المربوط.'
              : 'Delivery, open, click, and bounce metrics update strictly from real email provider webhooks.'}
          </p>
        </div>
      </div>

      {/* Bottom Row: Quick Actions + Recent Campaigns */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="emc-card p-5 lg:col-span-5">
          <div className="flex items-center gap-2 mb-4">
            <Zap className="w-4 h-4 text-amber-400" />
            <h2 className="text-sm font-black">{isAr ? 'إجراءات سريعة' : 'Quick Actions'}</h2>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4 gap-3">
            <button
              type="button"
              data-primary="true"
              onClick={() => onNavigateTab('campaigns')}
              className="emc-quick-action"
            >
              <Send className="w-5 h-5 text-cyan-400" />
              <span className="text-xs font-extrabold">{isAr ? 'إنشاء حملة' : 'Create Campaign'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('templates')}
              className="emc-quick-action"
            >
              <FileText className="w-5 h-5 text-teal-400" />
              <span className="text-xs font-extrabold">{isAr ? 'قالب جديد' : 'New Template'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('automations')}
              className="emc-quick-action"
            >
              <Bot className="w-5 h-5 text-cyan-400" />
              <span className="text-xs font-extrabold">{isAr ? 'ضبط الأتمتة' : 'Set Automation'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('customer-emails')}
              className="emc-quick-action"
            >
              <Mail className="w-5 h-5 text-teal-400" />
              <span className="text-xs font-extrabold">{isAr ? 'إرسال للعملاء' : 'Send to Customers'}</span>
            </button>
          </div>
        </div>

        <div className="emc-card p-5 lg:col-span-7">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-amber-400" />
              <h2 className="text-sm font-black">{isAr ? 'أحدث الحملات' : 'Recent Campaigns'}</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('campaigns')}
              className="text-xs font-extrabold text-cyan-500 hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <span>{isAr ? 'عرض الكل' : 'View All'}</span>
              <ArrowRight className={`w-3.5 h-3.5 ${isAr ? 'rotate-180' : ''}`} />
            </button>
          </div>

          {recentCampaigns.length === 0 ? (
            <div
              className="py-10 text-center rounded-xl border border-dashed text-xs font-semibold"
              style={{ borderColor: 'var(--emc-border)', color: 'var(--emc-muted)' }}
            >
              {isAr
                ? 'لا توجد حملات بريدية بعد. أنشئ أول حملة تسويقية لمتجرك.'
                : 'No email campaigns yet. Create your first promotional campaign to track real results.'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b" style={{ borderColor: 'var(--emc-border)', color: 'var(--emc-muted)' }}>
                    <th className="text-start py-2 font-bold">{isAr ? 'اسم الحملة' : 'Campaign Name'}</th>
                    <th className="text-start py-2 font-bold">{isAr ? 'المرسلة' : 'Sent'}</th>
                    <th className="text-start py-2 font-bold">{isAr ? 'الفتح' : 'Opened'}</th>
                    <th className="text-start py-2 font-bold">{isAr ? 'النقر' : 'Clicked'}</th>
                    <th className="text-start py-2 font-bold">{isAr ? 'الحالة' : 'Status'}</th>
                  </tr>
                </thead>
                <tbody>
                  {recentCampaigns.map((c) => {
                    const denom = c.total_delivered > 0 ? c.total_delivered : c.total_sent;
                    const oRate = denom > 0 ? ((c.total_opened / denom) * 100).toFixed(1) : '0.0';
                    const cRate = denom > 0 ? ((c.total_clicked / denom) * 100).toFixed(1) : '0.0';
                    return (
                      <tr key={c.id} className="border-b last:border-b-0" style={{ borderColor: 'var(--emc-border)' }}>
                        <td className="py-2.5 font-bold">{c.name}</td>
                        <td className="py-2.5">{c.total_sent.toLocaleString(numFmt)}</td>
                        <td className="py-2.5 font-bold text-teal-500">{oRate}%</td>
                        <td className="py-2.5 font-bold">{cRate}%</td>
                        <td className="py-2.5">
                          <EmailStatusBadge status={c.status} isAr={isAr} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
