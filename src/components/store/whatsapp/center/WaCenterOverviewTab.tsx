import React from 'react';
import {
  ShoppingCart,
  Users,
  Layers,
  MessageCircle,
  CheckCircle2,
  Clock,
  ArrowRight,
  PlusCircle,
  Share2,
  CalendarPlus,
  Send,
  BarChart3,
  PieChart,
  ShieldCheck,
} from 'lucide-react';
import type {
  WaCenterCustomer,
  WaCenterFollowUp,
  WaCenterOrder,
  WaCenterOverviewResponse,
  WaCenterTab,
} from '../../../../services/whatsappCenterService';

interface Props {
  isAr: boolean;
  loading: boolean;
  days: 7 | 14 | 30;
  onChangeDays: (days: 7 | 14 | 30) => void;
  overview: WaCenterOverviewResponse | null;
  onNavigateTab: (tab: WaCenterTab) => void;
  onQuickMessageOrder: (order: WaCenterOrder) => void;
  onQuickMessageCustomer: (customer: WaCenterCustomer) => void;
  onOpenReminder: (reminder: WaCenterFollowUp) => void;
}

const DONUT_SLICES = [
  { key: 'orders', color: '#10b981', labelEn: 'Orders', labelAr: 'الطلبات' },
  { key: 'follow_ups', color: '#3b82f6', labelEn: 'Follow-ups', labelAr: 'المتابعات' },
  { key: 'products', color: '#8b5cf6', labelEn: 'Products', labelAr: 'المنتجات' },
  { key: 'payment', color: '#f59e0b', labelEn: 'Payment', labelAr: 'الدفع' },
  { key: 'marketing', color: '#ec4899', labelEn: 'Marketing', labelAr: 'التسويق' },
  { key: 'others', color: '#94a3b8', labelEn: 'Others', labelAr: 'أخرى' },
];

function initialsOf(name: string): string {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'C';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase();
}

function statusPillStyle(status: string): string {
  const s = status.toLowerCase();
  if (s === 'shipped' || s === 'delivered' || s === 'completed') {
    return 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400';
  }
  if (s === 'awaiting_payment' || s === 'pending' || s === 'unpaid') {
    return 'bg-amber-500/15 text-amber-600 dark:text-amber-400';
  }
  if (s === 'processing' || s === 'in_preparation') {
    return 'bg-violet-500/15 text-violet-600 dark:text-violet-400';
  }
  return 'bg-sky-500/15 text-sky-600 dark:text-sky-400';
}

function localizeOrderStatus(status: string, isAr: boolean): string {
  const s = status.toLowerCase();
  const map: Record<string, [string, string]> = {
    new: ['New Order', 'طلب جديد'],
    pending: ['Pending', 'قيد الانتظار'],
    awaiting_payment: ['Awaiting Payment', 'بانتظار الدفع'],
    processing: ['In Preparation', 'قيد التجهيز'],
    in_preparation: ['In Preparation', 'قيد التجهيز'],
    confirmed: ['Confirmed', 'مؤكد'],
    shipped: ['Shipped', 'تم الشحن'],
    delivered: ['Delivered', 'تم التوصيل'],
    completed: ['Completed', 'مكتمل'],
    cancelled: ['Cancelled', 'ملغي'],
  };
  const pair = map[s];
  return pair ? (isAr ? pair[1] : pair[0]) : status;
}

export const WaCenterOverviewTab: React.FC<Props> = ({
  isAr,
  loading,
  days,
  onChangeDays,
  overview,
  onNavigateTab,
  onQuickMessageOrder,
  onQuickMessageCustomer,
  onOpenReminder,
}) => {
  const kpis = overview?.kpis || {
    orders_to_contact: 0,
    customers_to_follow_up: 0,
    saved_templates: 0,
    whatsapp_opens: 0,
    suppressed_contacts: 0,
  };
  const series = overview?.activity_series || [];
  const usageMap = overview?.usage_by_type || {};
  const totalUsage = Object.values(usageMap).reduce((acc, n) => acc + (Number(n) || 0), 0);

  // Build smooth SVG polyline coordinates from real daily series
  const chartW = 460;
  const chartH = 148;
  const padX = 24;
  const padY = 18;
  const maxVal = Math.max(4, ...series.map((p) => p.opens));
  const points = series.map((pt, idx) => {
    const x =
      series.length <= 1
        ? padX
        : padX + (idx / (series.length - 1)) * (chartW - padX * 2);
    const y = chartH - padY - (pt.opens / maxVal) * (chartH - padY * 2);
    return { ...pt, x, y };
  });
  const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(chartH - padY).toFixed(1)} L ${points[0].x.toFixed(1)} ${(chartH - padY).toFixed(1)} Z`
      : '';

  // Donut segments
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  let runningOffset = 0;
  const donutSegments = DONUT_SLICES.map((s) => {
    const val = Number(usageMap[s.key] || 0);
    const pct = totalUsage > 0 ? Math.round((val / totalUsage) * 100) : 0;
    const length = totalUsage > 0 ? (val / totalUsage) * circumference : 0;
    const seg = { ...s, value: val, pct, length, offset: runningOffset };
    runningOffset += length;
    return seg;
  });

  const kpiCards = [
    {
      label: isAr ? 'طلبات للتواصل' : 'Orders to Contact',
      value: kpis.orders_to_contact,
      icon: ShoppingCart,
      tone: 'bg-teal-500/12 text-teal-600 dark:text-teal-400',
      onClick: () => onNavigateTab('orders'),
    },
    {
      label: isAr ? 'عملاء للمتابعة' : 'Customers to Follow Up',
      value: kpis.customers_to_follow_up,
      icon: Users,
      tone: 'bg-sky-500/12 text-sky-600 dark:text-sky-400',
      onClick: () => onNavigateTab('followups'),
    },
    {
      label: isAr ? 'القوالب المحفوظة' : 'Saved Templates',
      value: kpis.saved_templates,
      icon: Layers,
      tone: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400',
      onClick: () => onNavigateTab('templates'),
    },
    {
      label: isAr ? 'فتحات واتساب' : 'WhatsApp Opens',
      value: kpis.whatsapp_opens,
      icon: MessageCircle,
      tone: 'bg-green-500/12 text-green-600 dark:text-green-400',
      onClick: () => onNavigateTab('reports'),
    },
  ];

  const quickActions: Array<{
    tab: WaCenterTab;
    icon: React.ComponentType<{ className?: string }>;
    title: string;
    desc: string;
  }> = [
    {
      tab: 'create',
      icon: PlusCircle,
      title: isAr ? 'رسالة جديدة' : 'New Message',
      desc: isAr ? 'جهّز رسالة وافتح واتساب' : 'Prepare and open in WhatsApp',
    },
    {
      tab: 'templates',
      icon: Layers,
      title: isAr ? 'قوالب الرسائل' : 'Message Templates',
      desc: isAr ? 'إدارة قوالب المتجر' : 'Manage your templates',
    },
    {
      tab: 'orders',
      icon: ShoppingCart,
      title: isAr ? 'رسائل الطلبات' : 'Order Messaging',
      desc: isAr ? 'مراسلة العملاء حول طلباتهم' : 'Message customers about orders',
    },
    {
      tab: 'customers',
      icon: Users,
      title: isAr ? 'العملاء' : 'Customers',
      desc: isAr ? 'عرض العملاء والموافقات' : 'View and contact your customers',
    },
    {
      tab: 'products',
      icon: Share2,
      title: isAr ? 'مشاركة منتج' : 'Share Product',
      desc: isAr ? 'مشاركة المنتجات ورمز QR' : 'Share products, offers, or store link',
    },
    {
      tab: 'followups',
      icon: CalendarPlus,
      title: isAr ? 'إضافة تذكير' : 'Set Reminder',
      desc: isAr ? 'إنشاء تذكيرات متابعة التاجر' : 'Create follow-up reminders',
    },
  ];

  return (
    <div className="space-y-5">
      {/* Row 1: 4 Real KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={card.onClick}
              className="wac-card p-4 flex items-center gap-3.5 text-start hover:border-teal-500/40 transition cursor-pointer"
            >
              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${card.tone}`}>
                <Icon className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold opacity-70 truncate">{card.label}</p>
                <p className="text-2xl font-extrabold tracking-tight mt-0.5">
                  {loading ? '—' : card.value.toLocaleString()}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Row 2: Activity Chart + Usage Donut + Guidance Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* WhatsApp Activity Chart */}
        <div className="wac-card p-5 lg:col-span-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-teal-600" />
              <h3 className="text-sm font-extrabold">
                {isAr ? 'نشاط فتح روابط واتساب' : 'WhatsApp Activity'}
              </h3>
            </div>
            <select
              value={days}
              onChange={(e) => onChangeDays(Number(e.target.value) as 7 | 14 | 30)}
              className="wac-input !w-auto !py-1.5 !px-2.5 text-xs font-bold"
              aria-label={isAr ? 'الفترة الزمنية' : 'Time range'}
            >
              <option value={7}>{isAr ? 'آخر 7 أيام' : 'Last 7 Days'}</option>
              <option value={14}>{isAr ? 'آخر 14 يومًا' : 'Last 14 Days'}</option>
              <option value={30}>{isAr ? 'آخر 30 يومًا' : 'Last 30 Days'}</option>
            </select>
          </div>

          <div className="w-full overflow-x-auto">
            <svg viewBox={`0 0 ${chartW} ${chartH + 22}`} className="w-full h-44 min-w-[280px]">
              <defs>
                <linearGradient id="wacAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#14b8a6" stopOpacity="0.34" />
                  <stop offset="100%" stopColor="#14b8a6" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                const y = chartH - padY - t * (chartH - padY * 2);
                const label = Math.round(t * maxVal);
                return (
                  <g key={t}>
                    <line
                      x1={padX}
                      x2={chartW - padX}
                      y1={y}
                      y2={y}
                      stroke="currentColor"
                      strokeOpacity="0.08"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={4}
                      y={y + 3}
                      fontSize="9"
                      fill="currentColor"
                      opacity="0.55"
                    >
                      {label}
                    </text>
                  </g>
                );
              })}
              {areaPath ? <path d={areaPath} fill="url(#wacAreaGrad)" /> : null}
              {linePath ? (
                <path
                  d={linePath}
                  fill="none"
                  stroke="#0d9488"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ) : null}
              {points.map((p, idx) => (
                <g key={p.date}>
                  <circle cx={p.x} cy={p.y} r="3.6" fill="#ffffff" stroke="#0d9488" strokeWidth="2.2">
                    <title>{`${p.date}: ${p.opens}`}</title>
                  </circle>
                  {(series.length <= 7 || idx % Math.ceil(series.length / 7) === 0 || idx === series.length - 1) ? (
                    <text
                      x={p.x}
                      y={chartH + 10}
                      textAnchor="middle"
                      fontSize="9.5"
                      fill="currentColor"
                      opacity="0.6"
                    >
                      {p.label}
                    </text>
                  ) : null}
                </g>
              ))}
            </svg>
          </div>
          <p className="text-[11px] opacity-65 mt-1">
            {isAr
              ? 'يعرض هذا الرسم عدد مرات فتح رابط واتساب الرسمي فقط ولا يؤكد الإرسال أو القراءة.'
              : 'Records official WhatsApp link openings only — never claims delivery or read status.'}
          </p>
        </div>

        {/* Message Usage by Type */}
        <div className="wac-card p-5 lg:col-span-4 flex flex-col justify-between">
          <div className="flex items-center gap-2 mb-3">
            <PieChart className="w-4 h-4 text-teal-600" />
            <h3 className="text-sm font-extrabold">
              {isAr ? 'استخدام الرسائل حسب النوع' : 'Message Usage by Type'}
            </h3>
          </div>

          <div className="flex items-center justify-between gap-4 my-auto flex-wrap sm:flex-nowrap">
            <div className="relative w-32 h-32 shrink-0 mx-auto sm:mx-0">
              <svg viewBox="0 0 112 112" className="w-full h-full -rotate-90">
                <circle
                  cx="56"
                  cy="56"
                  r={radius}
                  fill="none"
                  stroke="currentColor"
                  strokeOpacity="0.1"
                  strokeWidth="14"
                />
                {totalUsage > 0
                  ? donutSegments.map((seg) =>
                      seg.length > 0 ? (
                        <circle
                          key={seg.key}
                          cx="56"
                          cy="56"
                          r={radius}
                          fill="none"
                          stroke={seg.color}
                          strokeWidth="14"
                          strokeDasharray={`${seg.length} ${circumference}`}
                          strokeDashoffset={-seg.offset}
                        />
                      ) : null,
                    )
                  : null}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-lg font-extrabold leading-none">{totalUsage}</span>
                <span className="text-[11px] opacity-65 mt-0.5">{isAr ? 'فتحة' : 'Opens'}</span>
              </div>
            </div>

            <div className="flex-1 space-y-2 min-w-[140px]">
              {donutSegments.map((seg) => (
                <div key={seg.key} className="flex items-center justify-between text-xs gap-2">
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: seg.color }}
                    />
                    <span className="truncate font-semibold">{isAr ? seg.labelAr : seg.labelEn}</span>
                  </span>
                  <span className="font-bold opacity-80 shrink-0">{seg.pct}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Communicate Faster / Safe Usage Card */}
        <div className="wac-promo-card p-5 lg:col-span-3 flex flex-col justify-between">
          <div>
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-3">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <h3 className="text-base font-extrabold leading-snug">
              {isAr ? 'تواصل أسرع وبأمان مع عملائك' : 'Communicate Faster with Your Customers'}
            </h3>
            <ul className="mt-3 space-y-2 text-xs font-medium opacity-85">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  {isAr ? 'قوالب رسائل جاهزة بمتغيرات الطلب' : 'Ready-to-use message templates'}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  {isAr ? 'فتح رابط واتساب الرسمي مع إرسال يدوي آمن' : 'Official wa.me links with manual Send'}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  {isAr ? 'حماية بقائمة عدم التواصل وتنبيهات التكرار' : 'Do Not Contact list & repeat warnings'}
                </span>
              </li>
            </ul>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('create')}
            className="wac-cta-wa w-full mt-4 py-2.5 px-4 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{isAr ? 'تجهيز رسالة الآن' : 'Prepare a Message'}</span>
          </button>
        </div>
      </div>

      {/* Row 3: Orders Needing Follow-up + Customers to Follow Up + Upcoming Reminders */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Orders Needing Follow-up */}
        <div className="wac-card p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-3.5">
            <div className="flex items-center gap-2">
              <ShoppingCart className="w-4 h-4 text-teal-600" />
              <h3 className="text-sm font-extrabold">
                {isAr ? 'طلبات تحتاج متابعة' : 'Orders Needing Follow-up'}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('orders')}
              className="text-xs font-bold text-teal-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <span>{isAr ? 'عرض الكل' : 'View All'}</span>
              <ArrowRight className={`w-3.5 h-3.5 ${isAr ? 'rotate-180' : ''}`} />
            </button>
          </div>

          {!overview || overview.orders_needing_followup.length === 0 ? (
            <div className="py-8 text-center text-xs opacity-65 my-auto">
              {isAr ? 'لا توجد طلبات تحتاج متابعة حاليًا.' : 'No orders currently need follow-up.'}
            </div>
          ) : (
            <div className="space-y-2.5">
              {overview.orders_needing_followup.slice(0, 4).map((ord) => (
                <div
                  key={ord.id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl border"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-extrabold truncate">#{ord.order_number}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${statusPillStyle(ord.status)}`}>
                        {localizeOrderStatus(ord.status, isAr)}
                      </span>
                    </div>
                    <p className="text-[11px] opacity-70 truncate mt-0.5">
                      {ord.customer_name || (isAr ? 'عميل' : 'Customer')} · {ord.currency} {ord.total_amount.toFixed(2)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onQuickMessageOrder(ord)}
                    className="px-2.5 py-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer hover:bg-emerald-500/20"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>{isAr ? 'واتساب' : 'WhatsApp'}</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Customers to Follow Up */}
        <div className="wac-card p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-3.5">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-teal-600" />
              <h3 className="text-sm font-extrabold">
                {isAr ? 'عملاء للمتابعة' : 'Customers to Follow Up'}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('customers')}
              className="text-xs font-bold text-teal-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <span>{isAr ? 'عرض الكل' : 'View All'}</span>
              <ArrowRight className={`w-3.5 h-3.5 ${isAr ? 'rotate-180' : ''}`} />
            </button>
          </div>

          {!overview || overview.customers_to_followup.length === 0 ? (
            <div className="py-8 text-center text-xs opacity-65 my-auto">
              {isAr ? 'لا يوجد عملاء مسجلون بعد في هذا المتجر.' : 'No customers found in this store yet.'}
            </div>
          ) : (
            <div className="space-y-2.5">
              {overview.customers_to_followup.slice(0, 4).map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl border"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-full bg-teal-500/15 text-teal-700 dark:text-teal-300 text-xs font-extrabold flex items-center justify-center shrink-0">
                      {initialsOf(c.name)}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold truncate">{c.name || c.phone_formatted}</p>
                      <p className="text-[11px] opacity-70 truncate" dir="ltr">
                        {c.phone_formatted || c.phone || (isAr ? 'بدون رقم' : 'No phone')}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!c.phone_valid}
                    onClick={() => onQuickMessageCustomer(c)}
                    className="px-2.5 py-1.5 rounded-lg border border-teal-500/35 bg-teal-500/10 text-teal-700 dark:text-teal-300 text-[11px] font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-40"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>{isAr ? 'متابعة' : 'Follow Up'}</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Upcoming Reminders */}
        <div className="wac-card p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-3.5">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-teal-600" />
              <h3 className="text-sm font-extrabold">
                {isAr ? 'التذكيرات القادمة' : 'Upcoming Reminders'}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('followups')}
              className="text-xs font-bold text-teal-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <span>{isAr ? 'عرض الكل' : 'View All'}</span>
              <ArrowRight className={`w-3.5 h-3.5 ${isAr ? 'rotate-180' : ''}`} />
            </button>
          </div>

          {!overview || overview.upcoming_reminders.length === 0 ? (
            <div className="py-8 text-center text-xs opacity-65 my-auto">
              {isAr ? 'لا توجد تذكيرات مجدولة بعد.' : 'No upcoming follow-up reminders yet.'}
            </div>
          ) : (
            <div className="space-y-2.5">
              {overview.upcoming_reminders.slice(0, 4).map((rem) => (
                <button
                  key={rem.id}
                  type="button"
                  onClick={() => onOpenReminder(rem)}
                  className="w-full text-start flex items-center justify-between gap-2 p-2.5 rounded-xl border hover:border-teal-500/40 transition cursor-pointer"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold truncate">
                      {rem.details || rem.customer_name}
                    </p>
                    <p className="text-[11px] opacity-70 truncate mt-0.5">
                      {rem.customer_name} · {rem.due_at ? rem.due_at.slice(0, 16) : isAr ? 'بدون موعد' : 'No due date'}
                    </p>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${statusPillStyle(rem.status)}`}>
                    {rem.status === 'in_progress'
                      ? isAr ? 'قيد المتابعة' : 'In Progress'
                      : isAr ? 'معلق' : 'Pending'}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Row 4: Quick Actions (6 tiles matching Design 01) */}
      <div className="space-y-2.5">
        <h3 className="text-sm font-extrabold">
          {isAr ? 'إجراءات سريعة' : 'Quick Actions'}
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {quickActions.map((qa) => {
            const Icon = qa.icon;
            return (
              <button
                key={qa.tab}
                type="button"
                onClick={() => onNavigateTab(qa.tab)}
                className="wac-card p-3.5 text-center flex flex-col items-center justify-center gap-1.5 hover:border-teal-500/45 transition cursor-pointer"
              >
                <div className="w-9 h-9 rounded-xl bg-teal-500/12 text-teal-600 dark:text-teal-400 flex items-center justify-center">
                  <Icon className="w-4 h-4" />
                </div>
                <span className="text-xs font-extrabold">{qa.title}</span>
                <span className="text-[11px] opacity-65 leading-snug">{qa.desc}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
