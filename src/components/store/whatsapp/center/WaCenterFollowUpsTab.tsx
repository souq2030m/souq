import React, { useEffect, useMemo, useState } from 'react';
import {
  Ban,
  BellRing,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  MessageCircle,
  Plus,
  Search,
  StickyNote,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { WaCenterDialog } from './WaCenterDialog';
import { normalizeAndValidateWhatsAppPhone } from '../../../../utils/whatsappLink';
import type {
  WaCenterCustomer,
  WaCenterFollowUp,
} from '../../../../services/whatsappCenterService';

interface Props {
  isAr: boolean;
  defaultCountryCode: string;
  followUps: WaCenterFollowUp[];
  metrics: {
    todays_reminders: number;
    needs_followup: number;
    in_progress: number;
    completed: number;
  };
  customers: WaCenterCustomer[];
  onCreateFollowUp: (payload: {
    customer_id?: string | null;
    customer_name: string;
    phone: string;
    followup_type: string;
    details: string;
    due_at?: string | null;
    notes?: string;
  }) => Promise<void>;
  onUpdateFollowUp: (
    id: string,
    payload: { status?: 'pending' | 'in_progress' | 'completed'; due_at?: string | null; notes?: string },
  ) => Promise<void>;
  onDeleteFollowUp: (id: string) => Promise<void>;
  onOpenMessageForFollowUp: (fu: WaCenterFollowUp) => void;
}

const FOLLOWUP_TYPES = [
  { id: 'all', en: 'All Follow-ups', ar: 'كل المتابعات' },
  { id: 'cart_abandonment', en: 'Cart Abandonment', ar: 'السلال المتروكة' },
  { id: 'pending_payment', en: 'Pending Payment', ar: 'بانتظار الدفع' },
  { id: 'after_delivery', en: 'After Delivery', ar: 'بعد التوصيل' },
  { id: 'inquiry', en: 'Inquiry Follow-up', ar: 'متابعة استفسار' },
  { id: 'custom', en: 'Custom', ar: 'مخصص' },
];

export const WaCenterFollowUpsTab: React.FC<Props> = ({
  isAr,
  defaultCountryCode,
  followUps,
  metrics,
  customers,
  onCreateFollowUp,
  onUpdateFollowUp,
  onDeleteFollowUp,
  onOpenMessageForFollowUp,
}) => {
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [page, setPage] = useState(1);
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());
  const PAGE_SIZE = 8;

  const [addOpen, setAddOpen] = useState(false);
  const [customerId, setCustomerId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [fuType, setFuType] = useState('pending_payment');
  const [details, setDetails] = useState('');
  const [dueAt, setDueAt] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [noteEdit, setNoteEdit] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return followUps.filter((f) => {
      if (typeFilter !== 'all' && f.followup_type !== typeFilter) return false;
      if (statusFilter === 'today') {
        if (!f.due_at) return false;
        const d = new Date(f.due_at);
        const now = new Date();
        if (
          Number.isNaN(d.getTime()) ||
          d.getFullYear() !== now.getFullYear() ||
          d.getMonth() !== now.getMonth() ||
          d.getDate() !== now.getDate()
        ) {
          return false;
        }
      } else if (statusFilter !== 'all' && f.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        f.customer_name.toLowerCase().includes(q) ||
        f.details.toLowerCase().includes(q) ||
        (f.order_number || '').toLowerCase().includes(q) ||
        (f.notes || '').toLowerCase().includes(q)
      );
    });
  }, [followUps, typeFilter, statusFilter, search]);

  useEffect(() => {
    setPage(1);
  }, [typeFilter, statusFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageStart = (safePage - 1) * PAGE_SIZE;
  const paginatedFollowUps = useMemo(
    () => filtered.slice(pageStart, pageStart + PAGE_SIZE),
    [filtered, pageStart],
  );
  const allOnPageChecked =
    paginatedFollowUps.length > 0 && paginatedFollowUps.every((f) => checkedIds.has(f.id));

  const toggleAllFollowUpsOnPage = () => {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (allOnPageChecked) paginatedFollowUps.forEach((f) => next.delete(f.id));
      else paginatedFollowUps.forEach((f) => next.add(f.id));
      return next;
    });
  };

  const toggleFollowUpCheck = (id: string) => {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selected = useMemo(
    () => filtered.find((f) => f.id === selectedId) || filtered[0] || null,
    [filtered, selectedId],
  );

  const phoneCheck = useMemo(
    () => normalizeAndValidateWhatsAppPhone(phone, defaultCountryCode),
    [phone, defaultCountryCode],
  );

  const handleSelectCustomer = (id: string) => {
    setCustomerId(id);
    const c = customers.find((x) => x.id === id);
    if (c) {
      setCustomerName(c.name);
      setPhone(c.phone_formatted || c.phone);
    }
  };

  const handleCreate = async () => {
    if (!phoneCheck.valid || saving) return;
    setSaving(true);
    try {
      await onCreateFollowUp({
        customer_id: customerId || null,
        customer_name: customerName.trim() || phoneCheck.formatted,
        phone: phoneCheck.digits,
        followup_type: fuType,
        details: details.trim() || (isAr ? 'متابعة عميل' : 'Customer follow-up'),
        due_at: dueAt || null,
        notes: notes.trim(),
      });
      setCustomerId('');
      setCustomerName('');
      setPhone('');
      setDetails('');
      setDueAt('');
      setNotes('');
      setAddOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Page Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-emerald-500/14 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <CalendarClock className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <h3 className="text-lg sm:text-xl font-extrabold tracking-tight leading-tight">
              {isAr ? 'المتابعات والتذكيرات' : 'Customer Follow-ups'}
            </h3>
            <p className="text-xs opacity-70 mt-0.5">
              {isAr
                ? 'تابع تذكيرات العملاء والسلال المتروكة والمدفوعات المعلقة.'
                : 'Track customer reminders, abandoned carts, and pending payments.'}
            </p>
          </div>
        </div>
      </div>

      {/* 4 Interactive KPI Filter Cards */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        {(
          [
            {
              id: 'all',
              label: isAr ? 'تذكيرات اليوم' : "Today's Reminders",
              value: metrics.todays_reminders,
              icon: BellRing,
              iconTone: 'bg-teal-500/12 text-teal-600',
            },
            {
              id: 'pending',
              label: isAr ? 'تحتاج متابعة' : 'Needs Follow-up',
              value: metrics.needs_followup,
              icon: Users,
              iconTone: 'bg-amber-500/12 text-amber-600',
            },
            {
              id: 'in_progress',
              label: isAr ? 'قيد التنفيذ' : 'In Progress',
              value: metrics.in_progress,
              icon: Clock,
              iconTone: 'bg-sky-500/12 text-sky-600',
            },
            {
              id: 'completed',
              label: isAr ? 'مكتملة' : 'Completed',
              value: metrics.completed,
              icon: CheckCircle2,
              iconTone: 'bg-emerald-500/12 text-emerald-600',
            },
          ] as const
        ).map((card) => {
          const Icon = card.icon;
          const active = statusFilter === card.id;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => setStatusFilter(card.id)}
              className={`wac-order-kpi text-start rounded-2xl p-4 flex items-center gap-3.5 cursor-pointer ${
                active ? 'wac-kpi-primary shadow-sm' : 'wac-card hover:border-teal-500/40'
              }`}
            >
              <div
                className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                  active ? 'bg-white/15 text-white' : card.iconTone
                }`}
              >
                <Icon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className={`text-xs font-semibold truncate ${active ? 'opacity-90' : 'opacity-70'}`}>
                  {card.label}
                </p>
                <p className="text-2xl font-extrabold tabular-nums">{card.value}</p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Category Pills + Add Follow-up */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap gap-2">
          {FOLLOWUP_TYPES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTypeFilter(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer transition ${
                typeFilter === t.id
                  ? 'bg-teal-600 text-white border-teal-600'
                  : 'opacity-80 hover:opacity-100'
              }`}
              style={typeFilter !== t.id ? { borderColor: 'var(--border)', background: 'var(--surface)' } : undefined}
            >
              {isAr ? t.ar : t.en}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="wac-cta-wa px-4 py-2.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{isAr ? 'إضافة متابعة' : 'Add Follow-up'}</span>
        </button>
      </div>

      {/* Search & Status Filter */}
      <div className="wac-card p-3.5 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px] max-w-md">
          <Search className="w-4 h-4 opacity-50 absolute top-1/2 -translate-y-1/2 start-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isAr ? 'بحث بالعميل أو الطلب أو الملاحظة...' : 'Search by customer, order, or note...'}
            className="wac-input !ps-9"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="wac-input !w-auto text-xs font-bold"
        >
          <option value="all">{isAr ? 'كل الحالات' : 'All Statuses'}</option>
          <option value="pending">{isAr ? 'معلق' : 'Pending'}</option>
          <option value="in_progress">{isAr ? 'قيد التنفيذ' : 'In Progress'}</option>
          <option value="completed">{isAr ? 'مكتمل' : 'Completed'}</option>
        </select>
      </div>

      {/* Split Layout: Follow-ups Table + Follow-up Details Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="wac-card lg:col-span-8 overflow-hidden">
          {checkedIds.size > 0 ? (
            <div className="px-4 py-2 bg-teal-500/10 text-teal-800 dark:text-teal-200 text-xs font-bold flex items-center justify-between">
              <span>
                {isAr
                  ? `تم تحديد ${checkedIds.size} متابعات`
                  : `${checkedIds.size} follow-up${checkedIds.size > 1 ? 's' : ''} selected`}
              </span>
              <button
                type="button"
                onClick={() => setCheckedIds(new Set())}
                className="inline-flex items-center gap-1 opacity-80 hover:opacity-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>{isAr ? 'مسح' : 'Clear'}</span>
              </button>
            </div>
          ) : null}
          {filtered.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <CalendarClock className="w-9 h-9 mx-auto text-teal-600 opacity-55" />
              <p className="text-sm font-extrabold">
                {isAr ? 'لا توجد متابعات مجدولة بعد' : 'No follow-up reminders yet'}
              </p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr
                      className="border-b opacity-75 bg-slate-50/70 dark:bg-white/[0.02]"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      <th className="py-3 ps-4 pe-2 w-9">
                        <input
                          type="checkbox"
                          checked={allOnPageChecked}
                          onChange={toggleAllFollowUpsOnPage}
                          aria-label={isAr ? 'تحديد الكل' : 'Select all follow-ups on page'}
                          className="w-3.5 h-3.5 rounded accent-teal-600 cursor-pointer"
                        />
                      </th>
                      <th className="py-3 px-3 text-start font-bold">{isAr ? 'العميل' : 'Customer'}</th>
                      <th className="py-3 px-3 text-start font-bold">{isAr ? 'النوع' : 'Type'}</th>
                      <th className="py-3 px-3 text-start font-bold">{isAr ? 'التفاصيل' : 'Details'}</th>
                      <th className="py-3 px-3 text-start font-bold">{isAr ? 'الموعد' : 'Due Date'}</th>
                      <th className="py-3 px-3 text-start font-bold">{isAr ? 'الحالة' : 'Status'}</th>
                      <th className="py-3 px-4 text-end font-bold">{isAr ? 'إجراء' : 'Action'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedFollowUps.map((fu) => {
                      const isSel = selected?.id === fu.id;
                      const typeLabel =
                        FOLLOWUP_TYPES.find((t) => t.id === fu.followup_type)?.[isAr ? 'ar' : 'en'] ||
                        fu.followup_type;
                      return (
                        <tr
                          key={fu.id}
                          onClick={() => setSelectedId(fu.id)}
                          className={`border-b last:border-b-0 cursor-pointer transition ${
                            isSel ? 'bg-teal-500/8' : 'hover:bg-slate-500/5'
                          }`}
                          style={{ borderColor: 'var(--border)' }}
                        >
                          <td className="py-3 ps-4 pe-2" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={checkedIds.has(fu.id)}
                              onChange={() => toggleFollowUpCheck(fu.id)}
                              aria-label={`Select follow-up for ${fu.customer_name}`}
                              className="w-3.5 h-3.5 rounded accent-teal-600 cursor-pointer"
                            />
                          </td>
                          <td className="py-3 px-3">
                            <p className="font-extrabold">{fu.customer_name}</p>
                            <p className="text-[11px] opacity-70" dir="ltr">
                              {fu.phone_formatted || `+${fu.phone_normalized}`}
                            </p>
                          </td>
                          <td className="py-3 px-3">
                            <span className="px-2 py-0.5 rounded-full bg-teal-500/12 text-teal-700 dark:text-teal-300 font-bold text-[10px]">
                              {typeLabel}
                            </span>
                          </td>
                          <td className="py-3 px-3 max-w-[180px] truncate">{fu.details}</td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            {fu.due_at ? fu.due_at.slice(0, 16) : isAr ? 'غير محدد' : 'Not set'}
                          </td>
                          <td className="py-3 px-3">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-bold text-[10px] ${
                                fu.status === 'completed'
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                  : fu.status === 'in_progress'
                                    ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                                    : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                              }`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  fu.status === 'completed'
                                    ? 'bg-emerald-500'
                                    : fu.status === 'in_progress'
                                      ? 'bg-sky-500'
                                      : 'bg-amber-500'
                                }`}
                              />
                              <span>
                                {fu.status === 'completed'
                                  ? isAr ? 'مكتمل' : 'Completed'
                                  : fu.status === 'in_progress'
                                    ? isAr ? 'قيد التنفيذ' : 'In Progress'
                                    : isAr ? 'معلق' : 'Pending'}
                              </span>
                            </span>
                          </td>
                          <td className="py-3 px-4 text-end">
                            <button
                              type="button"
                              disabled={Boolean(fu.is_suppressed)}
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenMessageForFollowUp(fu);
                              }}
                              className="px-2.5 py-1.5 rounded-lg border border-teal-500/40 bg-teal-500/[0.06] hover:bg-teal-500/14 text-teal-700 dark:text-teal-300 font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                            >
                              <MessageCircle className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                              <span>{isAr ? 'واتساب' : 'WhatsApp'}</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Pagination Footer */}
              <div
                className="px-4 py-3 border-t flex flex-wrap items-center justify-between gap-2 text-xs"
                style={{ borderColor: 'var(--border)' }}
              >
                <p className="opacity-70 font-medium">
                  {isAr
                    ? `عرض ${pageStart + 1}–${Math.min(pageStart + PAGE_SIZE, filtered.length)} من ${filtered.length.toLocaleString()} متابعة`
                    : `Showing ${pageStart + 1}–${Math.min(pageStart + PAGE_SIZE, filtered.length)} of ${filtered.length.toLocaleString()} follow-ups`}
                </p>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="w-7 h-7 rounded-lg border flex items-center justify-center cursor-pointer disabled:opacity-35 hover:border-teal-500/45"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    <ChevronLeft className={`w-3.5 h-3.5 ${isAr ? 'rotate-180' : ''}`} />
                  </button>
                  <span className="px-2.5 text-xs font-bold tabular-nums">
                    {safePage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="w-7 h-7 rounded-lg border flex items-center justify-center cursor-pointer disabled:opacity-35 hover:border-teal-500/45"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    <ChevronRight className={`w-3.5 h-3.5 ${isAr ? 'rotate-180' : ''}`} />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Right Follow-up Details Panel */}
        <div className="wac-card p-5 lg:col-span-4 space-y-4">
          <h3 className="text-sm font-extrabold">
            {isAr ? 'تفاصيل المتابعة' : 'Follow-up Details'}
          </h3>
          {!selected ? (
            <p className="text-xs opacity-65 py-8 text-center">
              {isAr ? 'اختر متابعة لعرض التفاصيل.' : 'Select a follow-up to inspect details.'}
            </p>
          ) : (
            <>
              <div>
                <p className="text-sm font-extrabold">{selected.customer_name}</p>
                <p className="text-xs opacity-70" dir="ltr">
                  {selected.phone_formatted || `+${selected.phone_normalized}`}
                </p>
              </div>

              {selected.is_suppressed ? (
                <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-2.5 text-xs font-bold text-rose-600 flex items-center gap-2">
                  <Ban className="w-4 h-4 shrink-0" />
                  <span>
                    {isAr
                      ? 'العميل مدرج في قائمة عدم التواصل.'
                      : 'Customer is on the Do Not Contact list.'}
                  </span>
                </div>
              ) : null}

              <div className="space-y-1.5 text-xs">
                <p>
                  <span className="font-bold opacity-70">{isAr ? 'التفاصيل: ' : 'Details: '}</span>
                  {selected.details}
                </p>
                <p>
                  <span className="font-bold opacity-70">{isAr ? 'الموعد: ' : 'Due: '}</span>
                  {selected.due_at ? selected.due_at.slice(0, 16) : isAr ? 'غير محدد' : 'Not set'}
                </p>
                {selected.notes ? (
                  <p className="p-2.5 rounded-xl bg-slate-500/8 whitespace-pre-wrap">
                    <span className="font-bold opacity-70">{isAr ? 'ملاحظة: ' : 'Note: '}</span>
                    {selected.notes}
                  </p>
                ) : null}
              </div>

              <button
                type="button"
                disabled={Boolean(selected.is_suppressed)}
                onClick={() => onOpenMessageForFollowUp(selected)}
                className="wac-cta-wa w-full py-2.5 px-4 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <ExternalLink className="w-4 h-4" />
                <span>{isAr ? 'فتح في واتساب' : 'Open in WhatsApp'}</span>
              </button>

              <div className="space-y-2 pt-1">
                <p className="text-xs font-extrabold opacity-75">
                  {isAr ? 'إجراءات سريعة' : 'Quick Actions'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setRescheduleDate(selected.due_at ? selected.due_at.slice(0, 16).replace(' ', 'T') : '');
                    setRescheduleOpen(true);
                  }}
                  className="w-full p-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer hover:border-teal-500/45"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <CalendarClock className="w-4 h-4 text-teal-600" />
                  <span>{isAr ? 'إعادة جدولة التذكير' : 'Reschedule Reminder'}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateFollowUp(selected.id, {
                      status: selected.status === 'completed' ? 'pending' : 'completed',
                    })
                  }
                  className="w-full p-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer hover:border-teal-500/45"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>
                    {selected.status === 'completed'
                      ? isAr ? 'إعادة فتح المتابعة' : 'Reopen Follow-up'
                      : isAr ? 'تحديد كمكتمل' : 'Mark as Completed'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNoteEdit(selected.notes || '');
                    setNoteModalOpen(true);
                  }}
                  className="w-full p-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer hover:border-teal-500/45"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <StickyNote className="w-4 h-4 text-teal-600" />
                  <span>{isAr ? 'إضافة / تعديل ملاحظة' : 'Add Note'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteFollowUp(selected.id)}
                  className="w-full p-2.5 rounded-xl border text-xs font-bold text-rose-500 flex items-center gap-2 cursor-pointer hover:bg-rose-500/10"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{isAr ? 'حذف المتابعة' : 'Delete Follow-up'}</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Add Follow-up Modal */}
      <WaCenterDialog
        isOpen={addOpen}
        onClose={() => setAddOpen(false)}
        title={isAr ? 'إضافة تذكير متابعة' : 'Add Follow-up Reminder'}
        size="md"
      >
        <div className="space-y-3" dir={isAr ? 'rtl' : 'ltr'}>
          <select
            value={customerId}
            onChange={(e) => handleSelectCustomer(e.target.value)}
            className="wac-input"
          >
            <option value="">{isAr ? '-- اختيار عميل (أو إدخال يدوي) --' : '-- Pick a customer (or enter below) --'}</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} — {c.phone_formatted || c.phone}
              </option>
            ))}
          </select>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder={isAr ? 'اسم العميل' : 'Customer name'}
              className="wac-input"
            />
            <input
              type="tel"
              dir="ltr"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+966 5X XXX XXXX"
              className="wac-input"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select value={fuType} onChange={(e) => setFuType(e.target.value)} className="wac-input">
              {FOLLOWUP_TYPES.filter((t) => t.id !== 'all').map((t) => (
                <option key={t.id} value={t.id}>
                  {isAr ? t.ar : t.en}
                </option>
              ))}
            </select>
            <input
              type="datetime-local"
              value={dueAt}
              onChange={(e) => setDueAt(e.target.value)}
              className="wac-input"
            />
          </div>
          <input
            type="text"
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder={isAr ? 'تفاصيل المتابعة (مثال: متابعة سداد الطلب #1045)' : 'Details (e.g. Follow up pending payment #1045)'}
            className="wac-input"
          />
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={isAr ? 'ملاحظات إضافية...' : 'Additional notes...'}
            className="wac-input"
          />
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer"
              style={{ borderColor: 'var(--border)' }}
            >
              {isAr ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="button"
              disabled={!phoneCheck.valid || saving}
              onClick={handleCreate}
              className="wac-cta-wa px-5 py-2 rounded-xl text-xs font-extrabold cursor-pointer"
            >
              {saving ? (isAr ? 'جاري الحفظ...' : 'Saving...') : isAr ? 'حفظ المتابعة' : 'Save Follow-up'}
            </button>
          </div>
        </div>
      </WaCenterDialog>

      {/* Reschedule Modal */}
      <WaCenterDialog
        isOpen={rescheduleOpen}
        onClose={() => setRescheduleOpen(false)}
        title={isAr ? 'إعادة جدولة التذكير' : 'Reschedule Reminder'}
        size="sm"
      >
        <div className="space-y-3" dir={isAr ? 'rtl' : 'ltr'}>
          <input
            type="datetime-local"
            value={rescheduleDate}
            onChange={(e) => setRescheduleDate(e.target.value)}
            className="wac-input"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRescheduleOpen(false)}
              className="px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer"
              style={{ borderColor: 'var(--border)' }}
            >
              {isAr ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="button"
              onClick={async () => {
                if (!selected) return;
                await onUpdateFollowUp(selected.id, { due_at: rescheduleDate || null });
                setRescheduleOpen(false);
              }}
              className="wac-cta-wa px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer"
            >
              {isAr ? 'تحديث الموعد' : 'Update Due Date'}
            </button>
          </div>
        </div>
      </WaCenterDialog>

      {/* Note Edit Modal */}
      <WaCenterDialog
        isOpen={noteModalOpen}
        onClose={() => setNoteModalOpen(false)}
        title={isAr ? 'ملاحظة المتابعة' : 'Follow-up Note'}
        size="sm"
      >
        <div className="space-y-3" dir={isAr ? 'rtl' : 'ltr'}>
          <textarea
            rows={4}
            value={noteEdit}
            onChange={(e) => setNoteEdit(e.target.value)}
            className="wac-input"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setNoteModalOpen(false)}
              className="px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer"
              style={{ borderColor: 'var(--border)' }}
            >
              {isAr ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="button"
              onClick={async () => {
                if (!selected) return;
                await onUpdateFollowUp(selected.id, { notes: noteEdit.trim() });
                setNoteModalOpen(false);
              }}
              className="wac-cta-wa px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer"
            >
              {isAr ? 'حفظ' : 'Save'}
            </button>
          </div>
        </div>
      </WaCenterDialog>
    </div>
  );
};
