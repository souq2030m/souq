import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Coins,
  Download,
  History,
  MailCheck,
  MailOpen,
  MousePointerClick,
  Search,
  Send,
  ShoppingBag,
  UserMinus,
} from 'lucide-react';
import type { EmailMessageRecord, EmailReportsResponse } from '../../../services/emailCenterService';
import { EmailStatusBadge, EmailTypePill } from './EmailStatusBadge';

interface Props {
  reports: EmailReportsResponse | null;
  messages: EmailMessageRecord[];
  days: 7 | 14 | 30 | 90;
  onChangeDays: (d: 7 | 14 | 30 | 90) => void;
  isAr: boolean;
}

export const EmailReportsTab: React.FC<Props> = ({
  reports,
  messages,
  days,
  onChangeDays,
  isAr,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const numFmt = isAr ? 'ar-SA' : 'en-US';

  const totals = reports?.totals ?? {
    sent: 0,
    delivered: 0,
    delivery_rate: 0,
    opened: 0,
    open_rate: 0,
    clicked: 0,
    click_rate: 0,
    bounced: 0,
    bounce_rate: 0,
    failed: 0,
    blocked: 0,
    unsubscribed: 0,
    conversions: 0,
    attributed_revenue_sar: 0,
    total_cost_sar: 0,
  };
  const byType = reports?.by_type ?? [];
  const activityLogs = reports?.activity_logs ?? [];

  const filteredMessages = useMemo(() => {
    const q = search.trim().toLowerCase();
    return messages.filter((m) => {
      if (statusFilter !== 'all' && m.status !== statusFilter) return false;
      if (typeFilter !== 'all' && m.email_type !== typeFilter) return false;
      if (
        q &&
        !m.recipient_email.toLowerCase().includes(q) &&
        !m.subject.toLowerCase().includes(q) &&
        !(m.customer_name || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [messages, search, statusFilter, typeFilter]);

  const exportCsv = () => {
    const header = ['Date', 'Type', 'Recipient', 'Subject', 'Status', 'Provider', 'Opens', 'Clicks', 'Error'];
    const rows = filteredMessages.map((m) => [
      m.created_at,
      m.email_type,
      m.recipient_email,
      `"${(m.subject || '').replace(/"/g, '""')}"`,
      m.status,
      m.provider,
      String(m.opened_count ?? 0),
      String(m.clicked_count ?? 0),
      `"${(m.error_message || '').replace(/"/g, '""')}"`,
    ]);
    const csv = '\uFEFF' + [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `souq-email-center-report-${days}d.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {([7, 14, 30, 90] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => onChangeDays(d)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                days === d ? 'emc-btn-primary' : 'emc-btn-secondary'
              }`}
            >
              {isAr ? `${d} يوم` : `${d}d`}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={exportCsv}
          className="emc-btn-primary px-4 py-2 rounded-xl text-xs inline-flex items-center gap-1.5"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{isAr ? 'تصدير التقرير (CSV)' : 'Export CSV Report'}</span>
        </button>
      </div>

      {/* Comprehensive Analytics KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            icon: Send,
            bg: 'bg-cyan-500/15 text-cyan-500',
            labelEn: 'Total Emails Sent',
            labelAr: 'إجمالي المرسل',
            val: totals.sent.toLocaleString(numFmt),
            sub: `${totals.blocked} ${isAr ? 'محظور' : 'blocked'}`,
          },
          {
            icon: MailCheck,
            bg: 'bg-teal-500/15 text-teal-500',
            labelEn: 'Delivery Rate',
            labelAr: 'نسبة التسليم',
            val: `${totals.delivery_rate}%`,
            sub: `${totals.delivered.toLocaleString(numFmt)} ${isAr ? 'مُسلّم' : 'delivered'}`,
          },
          {
            icon: MailOpen,
            bg: 'bg-amber-500/15 text-amber-500',
            labelEn: 'Open Rate',
            labelAr: 'نسبة الفتح',
            val: `${totals.open_rate}%`,
            sub: `${totals.opened.toLocaleString(numFmt)} ${isAr ? 'مفتوحة' : 'opened'}`,
          },
          {
            icon: MousePointerClick,
            bg: 'bg-yellow-500/15 text-yellow-500',
            labelEn: 'Click-Through Rate',
            labelAr: 'نسبة النقر',
            val: `${totals.click_rate}%`,
            sub: `${totals.clicked.toLocaleString(numFmt)} ${isAr ? 'نقرة' : 'clicked'}`,
          },
          {
            icon: AlertTriangle,
            bg: 'bg-purple-500/15 text-purple-500',
            labelEn: 'Bounce & Failure',
            labelAr: 'الارتداد والفشل',
            val: `${totals.bounce_rate}%`,
            sub: `${totals.bounced} ${isAr ? 'مرتد' : 'bounced'} · ${totals.failed} ${isAr ? 'فشل' : 'failed'}`,
          },
          {
            icon: UserMinus,
            bg: 'bg-rose-500/15 text-rose-500',
            labelEn: 'Unsubscribes',
            labelAr: 'إلغاء الاشتراك',
            val: totals.unsubscribed.toLocaleString(numFmt),
            sub: isAr ? 'خلال الفترة المحددة' : 'In selected period',
          },
          {
            icon: ShoppingBag,
            bg: 'bg-emerald-500/15 text-emerald-500',
            labelEn: 'Tracked Conversions',
            labelAr: 'التحويلات المتتبعة',
            val: totals.conversions.toLocaleString(numFmt),
            sub: `${totals.attributed_revenue_sar.toFixed(2)} ${isAr ? 'ر.س' : 'SAR'}`,
          },
          {
            icon: Coins,
            bg: 'bg-sky-500/15 text-sky-500',
            labelEn: 'Estimated Email Cost',
            labelAr: 'التكلفة التقديرية',
            val: `${totals.total_cost_sar.toFixed(2)} ${isAr ? 'ر.س' : 'SAR'}`,
            sub: isAr ? 'حسب تسعيرة المزود' : 'Based on configured rate',
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.labelEn} className="emc-kpi-card">
              <div className={`emc-kpi-icon ${card.bg}`}>
                <Icon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate" style={{ color: 'var(--emc-muted)' }}>
                  {isAr ? card.labelAr : card.labelEn}
                </div>
                <div className="text-xl font-black mt-0.5">{card.val}</div>
                <div className="text-[11px] font-semibold" style={{ color: 'var(--emc-muted)' }}>
                  {card.sub}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Breakdown by Type */}
      <div className="emc-card p-5 space-y-3">
        <div className="flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-amber-400" />
          <h2 className="text-sm font-black">{isAr ? 'التوزيع حسب نوع البريد' : 'Performance by Email Type'}</h2>
        </div>

        {byType.length === 0 ? (
          <div className="py-6 text-center text-xs rounded-xl border border-dashed" style={{ borderColor: 'var(--emc-border)', color: 'var(--emc-muted)' }}>
            {isAr ? 'لا توجد بيانات بريد مسجلة في هذه الفترة.' : 'No email telemetry recorded in this timeframe.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b" style={{ borderColor: 'var(--emc-border)', color: 'var(--emc-muted)' }}>
                  <th className="text-start py-2 font-bold">{isAr ? 'النوع' : 'Type'}</th>
                  <th className="text-start py-2 font-bold">{isAr ? 'المرسلة' : 'Sent'}</th>
                  <th className="text-start py-2 font-bold">{isAr ? 'تم التسليم' : 'Delivered'}</th>
                  <th className="text-start py-2 font-bold">{isAr ? 'مفتوحة' : 'Opened'}</th>
                  <th className="text-start py-2 font-bold">{isAr ? 'نقرات' : 'Clicked'}</th>
                  <th className="text-start py-2 font-bold">{isAr ? 'ارتداد/فشل' : 'Bounced/Failed'}</th>
                  <th className="text-start py-2 font-bold">{isAr ? 'التكلفة (ر.س)' : 'Cost (SAR)'}</th>
                </tr>
              </thead>
              <tbody>
                {byType.map((r) => (
                  <tr key={r.email_type} className="border-b last:border-b-0" style={{ borderColor: 'var(--emc-border)' }}>
                    <td className="py-2.5">
                      <EmailTypePill type={r.email_type} isAr={isAr} />
                    </td>
                    <td className="py-2.5 font-bold">{Number(r.sent_cnt).toLocaleString(numFmt)}</td>
                    <td className="py-2.5 font-bold text-teal-500">{Number(r.del_cnt).toLocaleString(numFmt)}</td>
                    <td className="py-2.5">{Number(r.open_cnt).toLocaleString(numFmt)}</td>
                    <td className="py-2.5">{Number(r.click_cnt).toLocaleString(numFmt)}</td>
                    <td className="py-2.5 text-rose-500">{Number(r.fail_cnt).toLocaleString(numFmt)}</td>
                    <td className="py-2.5">{Number(r.cost_sum).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Full Filterable Email History Log */}
      <div className="emc-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-amber-400" />
            <h2 className="text-sm font-black">{isAr ? 'سجل إرسال البريد الإلكتروني' : 'Email Delivery History'}</h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute top-1/2 -translate-y-1/2 start-3 opacity-55" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={isAr ? 'بحث بالبريد أو العنوان...' : 'Search email or subject...'}
                className="emc-input !ps-8 !py-1.5 text-xs !w-52"
              />
            </div>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="emc-input !w-auto !py-1.5 text-xs font-bold"
            >
              <option value="all">{isAr ? 'كل الأنواع' : 'All Types'}</option>
              <option value="order">{isAr ? 'الطلبات' : 'Order'}</option>
              <option value="customer">{isAr ? 'العملاء' : 'Customer'}</option>
              <option value="campaign">{isAr ? 'الحملات' : 'Campaign'}</option>
              <option value="automation">{isAr ? 'الأتمتة' : 'Automation'}</option>
              <option value="test">{isAr ? 'اختبار' : 'Test'}</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="emc-input !w-auto !py-1.5 text-xs font-bold"
            >
              <option value="all">{isAr ? 'كل الحالات' : 'All Statuses'}</option>
              <option value="sent">{isAr ? 'مرسلة' : 'Sent'}</option>
              <option value="delivered">{isAr ? 'تم التسليم' : 'Delivered'}</option>
              <option value="opened">{isAr ? 'مفتوحة' : 'Opened'}</option>
              <option value="clicked">{isAr ? 'تم النقر' : 'Clicked'}</option>
              <option value="bounced">{isAr ? 'مرتدة' : 'Bounced'}</option>
              <option value="failed">{isAr ? 'فشلت' : 'Failed'}</option>
              <option value="blocked">{isAr ? 'محظورة' : 'Blocked'}</option>
              <option value="scheduled">{isAr ? 'مجدولة' : 'Scheduled'}</option>
            </select>
          </div>
        </div>

        {filteredMessages.length === 0 ? (
          <div className="py-8 text-center rounded-xl border border-dashed text-xs" style={{ borderColor: 'var(--emc-border)', color: 'var(--emc-muted)' }}>
            {isAr ? 'لا توجد سجلات مطابقة.' : 'No email delivery records match your filters.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b" style={{ borderColor: 'var(--emc-border)', color: 'var(--emc-muted)' }}>
                  <th className="text-start py-2 font-bold">{isAr ? 'المستلم' : 'Recipient'}</th>
                  <th className="text-start py-2 font-bold">{isAr ? 'العنوان' : 'Subject'}</th>
                  <th className="text-start py-2 font-bold">{isAr ? 'النوع' : 'Type'}</th>
                  <th className="text-start py-2 font-bold">{isAr ? 'المزود' : 'Provider'}</th>
                  <th className="text-start py-2 font-bold">{isAr ? 'الحالة' : 'Status'}</th>
                  <th className="text-start py-2 font-bold">{isAr ? 'التاريخ' : 'Date'}</th>
                </tr>
              </thead>
              <tbody>
                {filteredMessages.slice(0, 60).map((m) => (
                  <tr key={m.id} className="border-b last:border-b-0" style={{ borderColor: 'var(--emc-border)' }}>
                    <td className="py-2.5">
                      <div className="font-bold">{m.recipient_email}</div>
                      {m.customer_name ? (
                        <div className="text-[11px]" style={{ color: 'var(--emc-muted)' }}>
                          {m.customer_name}
                        </div>
                      ) : null}
                    </td>
                    <td className="py-2.5">
                      <div className="font-semibold max-w-[240px] truncate">{m.subject}</div>
                      {m.error_message ? (
                        <div className="text-[11px] text-rose-500 max-w-[240px] truncate">{m.error_message}</div>
                      ) : null}
                    </td>
                    <td className="py-2.5">
                      <EmailTypePill type={m.email_type} isAr={isAr} />
                    </td>
                    <td className="py-2.5 uppercase font-bold" style={{ color: 'var(--emc-muted)' }}>
                      {m.provider}
                    </td>
                    <td className="py-2.5">
                      <EmailStatusBadge status={m.status} isAr={isAr} />
                    </td>
                    <td className="py-2.5 whitespace-nowrap" style={{ color: 'var(--emc-muted)' }}>
                      {m.created_at}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Audit Activity Log */}
      {activityLogs.length > 0 ? (
        <div className="emc-card p-5 space-y-3">
          <h2 className="text-sm font-black">{isAr ? 'سجل نشاط الفريق' : 'Team Activity & Audit Log'}</h2>
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {activityLogs.map((log) => (
              <div
                key={log.id}
                className="flex items-center justify-between gap-3 p-2.5 rounded-xl border text-xs"
                style={{ borderColor: 'var(--emc-border)' }}
              >
                <div className="min-w-0">
                  <span className="font-extrabold">{log.actor_name}</span>{' '}
                  <span className="text-teal-500 font-bold">({log.action})</span>{' '}
                  <span style={{ color: 'var(--emc-muted)' }}>{log.details}</span>
                </div>
                <span className="text-[11px] shrink-0" style={{ color: 'var(--emc-muted)' }}>
                  {log.created_at}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
};
