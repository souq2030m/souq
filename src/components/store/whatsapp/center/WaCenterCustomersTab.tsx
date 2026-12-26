import React, { useEffect, useMemo, useState } from 'react';
import {
  Ban,
  CalendarPlus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Mail,
  MessageCircle,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  StickyNote,
  Tag,
  Users,
  X,
} from 'lucide-react';
import { WaCenterDialog } from './WaCenterDialog';
import { normalizeAndValidateWhatsAppPhone } from '../../../../utils/whatsappLink';
import type { WaCenterCustomer } from '../../../../services/whatsappCenterService';

interface Props {
  isAr: boolean;
  defaultCountryCode: string;
  customers: WaCenterCustomer[];
  metrics: {
    total_customers: number;
    active_customers: number;
    new_customers: number;
    customers_to_follow_up: number;
    suppressed_customers: number;
  };
  onAddCustomer: (payload: {
    name: string;
    phone: string;
    email?: string;
    marketing_consent: boolean;
    notes?: string;
  }) => Promise<void>;
  onUpdateCustomerMeta: (payload: {
    phone: string;
    customer_id?: string;
    marketing_consent?: boolean;
    tags?: string[];
    notes?: string;
  }) => Promise<void>;
  onAddSuppression: (payload: {
    phone: string;
    customer_name?: string;
    customer_id?: string;
    reason: string;
  }) => Promise<void>;
  onRemoveSuppression: (suppressionId: string) => Promise<void>;
  onMessageCustomer: (customer: WaCenterCustomer) => void;
  onAddToFollowUp: (customer: WaCenterCustomer) => void;
}

function initials(name: string): string {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'C';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase();
}

export const WaCenterCustomersTab: React.FC<Props> = ({
  isAr,
  defaultCountryCode,
  customers,
  metrics,
  onAddCustomer,
  onUpdateCustomerMeta,
  onAddSuppression,
  onRemoveSuppression,
  onMessageCustomer,
  onAddToFollowUp,
}) => {
  const [search, setSearch] = useState('');
  const [kpiFilter, setKpiFilter] = useState<'all' | 'active' | 'new' | 'followup'>('all');
  const [segmentFilter, setSegmentFilter] = useState<'all' | 'consent' | 'suppressed'>('all');
  const [tagFilter, setTagFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'latest' | 'orders' | 'spent'>('latest');
  const [selectedId, setSelectedId] = useState<string>('');
  const [page, setPage] = useState(1);
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());
  const PAGE_SIZE = 8;

  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newConsent, setNewConsent] = useState(false);
  const [savingAdd, setSavingAdd] = useState(false);

  const [noteOpen, setNoteOpen] = useState(false);
  const [noteDraft, setNoteDraft] = useState('');
  const [tagsOpen, setTagsOpen] = useState(false);
  const [tagsDraft, setTagsDraft] = useState('');

  const allTags = useMemo(() => {
    const set = new Set<string>();
    customers.forEach((c) => c.tags.forEach((t) => set.add(t)));
    return Array.from(set);
  }, [customers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const thirtyDaysAgo = Date.now() - 30 * 86400 * 1000;
    const list = customers.filter((c) => {
      if (kpiFilter === 'active' && c.total_orders <= 0) return false;
      if (kpiFilter === 'new') {
        const ts = new Date(c.created_at).getTime();
        if (Number.isNaN(ts) || ts < thirtyDaysAgo) return false;
      }
      if (kpiFilter === 'followup' && (c.is_suppressed || !c.phone_valid || c.whatsapp_opens_count > 0)) {
        return false;
      }
      if (segmentFilter === 'consent' && !c.marketing_consent) return false;
      if (segmentFilter === 'suppressed' && !c.is_suppressed) return false;
      if (tagFilter !== 'all' && !c.tags.includes(tagFilter)) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.phone_formatted.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q)
      );
    });
    if (sortBy === 'orders') return [...list].sort((a, b) => b.total_orders - a.total_orders);
    if (sortBy === 'spent') return [...list].sort((a, b) => b.total_spent - a.total_spent);
    return list;
  }, [customers, search, kpiFilter, segmentFilter, tagFilter, sortBy]);

  useEffect(() => {
    setPage(1);
  }, [search, kpiFilter, segmentFilter, tagFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageStart = (safePage - 1) * PAGE_SIZE;
  const paginatedCustomers = useMemo(
    () => filtered.slice(pageStart, pageStart + PAGE_SIZE),
    [filtered, pageStart],
  );
  const allOnPageChecked =
    paginatedCustomers.length > 0 && paginatedCustomers.every((c) => checkedIds.has(c.id));

  const toggleAllCustomersOnPage = () => {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (allOnPageChecked) paginatedCustomers.forEach((c) => next.delete(c.id));
      else paginatedCustomers.forEach((c) => next.add(c.id));
      return next;
    });
  };

  const toggleCustomerCheck = (id: string) => {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectedCustomer = useMemo(
    () => filtered.find((c) => c.id === selectedId) || filtered[0] || null,
    [filtered, selectedId],
  );

  const newPhoneCheck = useMemo(
    () => normalizeAndValidateWhatsAppPhone(newPhone, defaultCountryCode),
    [newPhone, defaultCountryCode],
  );

  const handleSaveCustomer = async () => {
    if (!newName.trim() || !newPhoneCheck.valid || savingAdd) return;
    setSavingAdd(true);
    try {
      await onAddCustomer({
        name: newName.trim(),
        phone: newPhoneCheck.digits,
        email: newEmail.trim(),
        marketing_consent: newConsent,
      });
      setNewName('');
      setNewPhone('');
      setNewEmail('');
      setNewConsent(false);
      setAddOpen(false);
    } finally {
      setSavingAdd(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Page Section Header matching Reference Design */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-emerald-500/14 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Users className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <h3 className="text-lg sm:text-xl font-extrabold tracking-tight leading-tight">
              {isAr ? 'عملاء واتساب' : 'Customers'}
            </h3>
            <p className="text-xs opacity-70 mt-0.5">
              {isAr
                ? 'أدر عملاء متجرك وتواصل معهم مباشرة عبر واتساب.'
                : 'Manage store customers, preferences, and send quick WhatsApp messages.'}
            </p>
          </div>
        </div>
      </div>

      {/* Row 1: 4 Interactive Stat Filter Cards */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        {(
          [
            {
              id: 'all' as const,
              label: isAr ? 'إجمالي العملاء' : 'Total Customers',
              value: metrics.total_customers,
              icon: Users,
              iconTone: 'bg-teal-500/12 text-teal-600',
            },
            {
              id: 'active' as const,
              label: isAr ? 'العملاء النشطون' : 'Active Customers',
              value: metrics.active_customers,
              icon: CheckCircle2,
              iconTone: 'bg-emerald-500/12 text-emerald-600',
            },
            {
              id: 'new' as const,
              label: isAr ? 'عملاء جدد (30 يومًا)' : 'New Customers',
              value: metrics.new_customers,
              icon: Sparkles,
              iconTone: 'bg-teal-500/12 text-teal-600',
            },
            {
              id: 'followup' as const,
              label: isAr ? 'عملاء للمتابعة' : 'Customers to Follow Up',
              value: metrics.customers_to_follow_up,
              icon: Clock,
              iconTone: 'bg-sky-500/12 text-sky-600',
            },
          ] as const
        ).map((card) => {
          const Icon = card.icon;
          const active = kpiFilter === card.id;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => setKpiFilter(card.id)}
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
                <p className="text-2xl font-extrabold tabular-nums">{card.value.toLocaleString()}</p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Filter & Add Bar */}
      <div className="wac-card p-3.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[220px]">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 opacity-50 absolute top-1/2 -translate-y-1/2 start-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isAr ? 'بحث بالاسم أو الجوال أو البريد...' : 'Search by name, phone, or email...'}
              className="wac-input !ps-9"
            />
          </div>

          <select
            value={segmentFilter}
            onChange={(e) => setSegmentFilter(e.target.value as any)}
            className="wac-input !w-auto text-xs font-bold"
          >
            <option value="all">{isAr ? 'كل العملاء' : 'All Customers'}</option>
            <option value="consent">{isAr ? 'موافقون على التسويق' : 'Marketing Opt-in'}</option>
            <option value="suppressed">{isAr ? 'قائمة عدم التواصل' : 'Do Not Contact'}</option>
          </select>

          <select
            value={tagFilter}
            onChange={(e) => setTagFilter(e.target.value)}
            className="wac-input !w-auto text-xs font-bold"
          >
            <option value="all">{isAr ? 'كل الوسوم' : 'All Tags'}</option>
            {allTags.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="wac-input !w-auto text-xs font-bold"
          >
            <option value="latest">{isAr ? 'الأحدث' : 'Sort: Latest'}</option>
            <option value="orders">{isAr ? 'الأكثر طلبات' : 'Sort: Orders'}</option>
            <option value="spent">{isAr ? 'الأعلى إنفاقًا' : 'Sort: Total Spent'}</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="wac-cta-wa px-4 py-2.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{isAr ? 'إضافة عميل' : 'Add Customer'}</span>
        </button>
      </div>

      {/* Main Split Grid: Customers Table + Customer Details Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="wac-card lg:col-span-8 overflow-hidden">
          {checkedIds.size > 0 ? (
            <div className="px-4 py-2 bg-teal-500/10 text-teal-800 dark:text-teal-200 text-xs font-bold flex items-center justify-between">
              <span>
                {isAr
                  ? `تم تحديد ${checkedIds.size} عملاء`
                  : `${checkedIds.size} customer${checkedIds.size > 1 ? 's' : ''} selected`}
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
              <Users className="w-9 h-9 mx-auto text-teal-600 opacity-55" />
              <p className="text-sm font-extrabold">
                {isAr ? 'لا يوجد عملاء مطابقون' : 'No matching customers found'}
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
                          onChange={toggleAllCustomersOnPage}
                          aria-label={isAr ? 'تحديد الكل' : 'Select all customers on page'}
                          className="w-3.5 h-3.5 rounded accent-teal-600 cursor-pointer"
                        />
                      </th>
                      <th className="py-3 px-3 text-start font-bold">{isAr ? 'العميل' : 'Customer'}</th>
                      <th className="py-3 px-3 text-start font-bold">{isAr ? 'الطلبات' : 'Orders'}</th>
                      <th className="py-3 px-3 text-start font-bold">{isAr ? 'الإنفاق' : 'Total Spent'}</th>
                      <th className="py-3 px-3 text-start font-bold">{isAr ? 'الوسوم والحالة' : 'Tags & Consent'}</th>
                      <th className="py-3 px-4 text-end font-bold">{isAr ? 'إجراء' : 'Action'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedCustomers.map((c) => {
                      const isSel = selectedCustomer?.id === c.id;
                      return (
                        <tr
                          key={c.id}
                          onClick={() => setSelectedId(c.id)}
                          className={`border-b last:border-b-0 cursor-pointer transition ${
                            isSel ? 'bg-teal-500/8' : 'hover:bg-slate-500/5'
                          }`}
                          style={{ borderColor: 'var(--border)' }}
                        >
                          <td className="py-3 ps-4 pe-2" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={checkedIds.has(c.id)}
                              onChange={() => toggleCustomerCheck(c.id)}
                              aria-label={`Select ${c.name}`}
                              className="w-3.5 h-3.5 rounded accent-teal-600 cursor-pointer"
                            />
                          </td>
                          <td className="py-3 px-3">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-full bg-teal-500/15 text-teal-700 dark:text-teal-300 font-extrabold flex items-center justify-center shrink-0">
                                {initials(c.name)}
                              </div>
                              <div className="min-w-0">
                                <p className="font-extrabold truncate">{c.name}</p>
                                <p className="text-[11px] opacity-70 truncate" dir="ltr">
                                  {c.phone_formatted || c.phone || (isAr ? 'بدون رقم' : 'No phone')}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-3 font-bold tabular-nums">{c.total_orders}</td>
                          <td className="py-3 px-3 font-bold tabular-nums">
                            {isAr ? `${c.total_spent.toFixed(2)} ر.س` : `SAR ${c.total_spent.toFixed(2)}`}
                          </td>
                          <td className="py-3 px-3">
                            <div className="flex flex-wrap gap-1">
                              {c.is_suppressed ? (
                                <span className="px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-600 font-bold text-[10px]">
                                  {isAr ? 'عدم تواصل' : 'Do Not Contact'}
                                </span>
                              ) : null}
                              {c.marketing_consent ? (
                                <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold text-[10px]">
                                  {isAr ? 'موافقة تسويقية' : 'Opted In'}
                                </span>
                              ) : null}
                              {c.tags.slice(0, 2).map((t) => (
                                <span
                                  key={t}
                                  className="px-2 py-0.5 rounded-full bg-sky-500/12 text-sky-700 dark:text-sky-300 font-bold text-[10px]"
                                >
                                  {t}
                                </span>
                              ))}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-end">
                            <button
                              type="button"
                              disabled={c.is_suppressed || !c.phone_valid}
                              onClick={(e) => {
                                e.stopPropagation();
                                onMessageCustomer(c);
                              }}
                              className="px-3 py-1.5 rounded-lg border border-teal-500/40 bg-teal-500/[0.06] hover:bg-teal-500/14 text-teal-700 dark:text-teal-300 font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                            >
                              <MessageCircle className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                              <span>{isAr ? 'إرسال واتساب' : 'Send WhatsApp'}</span>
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
                    ? `عرض ${pageStart + 1}–${Math.min(pageStart + PAGE_SIZE, filtered.length)} من ${filtered.length.toLocaleString()} عميل`
                    : `Showing ${pageStart + 1}–${Math.min(pageStart + PAGE_SIZE, filtered.length)} of ${filtered.length.toLocaleString()} customers`}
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

        {/* Right Customer Details Panel */}
        <div className="wac-card p-5 lg:col-span-4 space-y-4">
          <h3 className="text-sm font-extrabold">
            {isAr ? 'تفاصيل العميل' : 'Customer Details'}
          </h3>
          {!selectedCustomer ? (
            <p className="text-xs opacity-65 py-8 text-center">
              {isAr ? 'اختر عميلاً لعرض التفاصيل.' : 'Select a customer to inspect details.'}
            </p>
          ) : (
            <>
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-teal-500/15 text-teal-700 dark:text-teal-300 font-extrabold text-sm flex items-center justify-center shrink-0">
                  {initials(selectedCustomer.name)}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-extrabold truncate">{selectedCustomer.name}</p>
                  <p className="text-xs opacity-75 truncate" dir="ltr">
                    {selectedCustomer.phone_formatted || selectedCustomer.phone}
                  </p>
                  {selectedCustomer.email ? (
                    <p className="text-[11px] opacity-65 inline-flex items-center gap-1 truncate">
                      <Mail className="w-3 h-3" />
                      <span>{selectedCustomer.email}</span>
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2.5 rounded-xl border" style={{ borderColor: 'var(--border)' }}>
                  <p className="text-sm font-extrabold">{selectedCustomer.total_orders}</p>
                  <p className="text-[10px] opacity-65">{isAr ? 'الطلبات' : 'Orders'}</p>
                </div>
                <div className="p-2.5 rounded-xl border" style={{ borderColor: 'var(--border)' }}>
                  <p className="text-sm font-extrabold">{selectedCustomer.total_spent.toFixed(0)}</p>
                  <p className="text-[10px] opacity-65">{isAr ? 'ر.س' : 'SAR Spent'}</p>
                </div>
                <div className="p-2.5 rounded-xl border" style={{ borderColor: 'var(--border)' }}>
                  <p className="text-sm font-extrabold">{selectedCustomer.whatsapp_opens_count}</p>
                  <p className="text-[10px] opacity-65">{isAr ? 'فتحات' : 'WA Opens'}</p>
                </div>
              </div>

              {/* Consent & Suppression Controls (Rule 3) */}
              {selectedCustomer.phone_valid ? (
                <div className="space-y-2 pt-1">
                  <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl border text-xs font-bold cursor-pointer" style={{ borderColor: 'var(--border)' }}>
                    <span className="inline-flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-emerald-600" />
                      <span>{isAr ? 'موافقة الرسائل التسويقية' : 'Marketing Consent'}</span>
                    </span>
                    <input
                      type="checkbox"
                      checked={selectedCustomer.marketing_consent}
                      disabled={selectedCustomer.is_suppressed}
                      onChange={(e) =>
                        onUpdateCustomerMeta({
                          phone: selectedCustomer.phone_normalized,
                          customer_id: selectedCustomer.id,
                          marketing_consent: e.target.checked,
                        })
                      }
                    />
                  </label>

                  {selectedCustomer.is_suppressed ? (
                    <button
                      type="button"
                      onClick={() =>
                        selectedCustomer.suppression_id &&
                        onRemoveSuppression(selectedCustomer.suppression_id)
                      }
                      className="w-full p-2.5 rounded-xl border border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Ban className="w-4 h-4" />
                      <span>{isAr ? 'إزالة من قائمة عدم التواصل' : 'Remove from Do Not Contact'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        onAddSuppression({
                          phone: selectedCustomer.phone_normalized,
                          customer_name: selectedCustomer.name,
                          customer_id: selectedCustomer.id,
                          reason: isAr ? 'طلب عدم تواصل من العميل' : 'Customer Do Not Contact request',
                        })
                      }
                      className="w-full p-2.5 rounded-xl border text-xs font-bold text-rose-600 flex items-center justify-center gap-1.5 cursor-pointer hover:bg-rose-500/10"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      <Ban className="w-4 h-4" />
                      <span>{isAr ? 'إضافة إلى قائمة عدم التواصل' : 'Add to Do Not Contact List'}</span>
                    </button>
                  )}
                </div>
              ) : null}

              {selectedCustomer.notes ? (
                <div className="p-3 rounded-xl bg-slate-500/8 text-xs">
                  <p className="font-bold opacity-70 mb-1">{isAr ? 'ملاحظات:' : 'Notes:'}</p>
                  <p className="whitespace-pre-wrap">{selectedCustomer.notes}</p>
                </div>
              ) : null}

              {/* Quick Actions */}
              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  disabled={selectedCustomer.is_suppressed || !selectedCustomer.phone_valid}
                  onClick={() => onMessageCustomer(selectedCustomer)}
                  className="wac-cta-wa w-full py-2.5 px-3.5 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>{isAr ? 'تجهيز رسالة واتساب' : 'Prepare WhatsApp Message'}</span>
                </button>
                <button
                  type="button"
                  disabled={!selectedCustomer.phone_valid}
                  onClick={() => onAddToFollowUp(selectedCustomer)}
                  className="w-full p-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer hover:border-teal-500/45 disabled:opacity-45"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <CalendarPlus className="w-4 h-4 text-teal-600" />
                  <span>{isAr ? 'إضافة إلى المتابعة' : 'Add to Follow-up'}</span>
                </button>
                <button
                  type="button"
                  disabled={!selectedCustomer.phone_valid}
                  onClick={() => {
                    setNoteDraft(selectedCustomer.notes || '');
                    setNoteOpen(true);
                  }}
                  className="w-full p-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer hover:border-teal-500/45 disabled:opacity-45"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <StickyNote className="w-4 h-4 text-teal-600" />
                  <span>{isAr ? 'إضافة / تعديل ملاحظة' : 'Add Note'}</span>
                </button>
                <button
                  type="button"
                  disabled={!selectedCustomer.phone_valid}
                  onClick={() => {
                    setTagsDraft(selectedCustomer.tags.join(', '));
                    setTagsOpen(true);
                  }}
                  className="w-full p-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer hover:border-teal-500/45 disabled:opacity-45"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <Tag className="w-4 h-4 text-teal-600" />
                  <span>{isAr ? 'إدارة الوسوم' : 'Manage Tags'}</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Add Single Customer Modal */}
      <WaCenterDialog
        isOpen={addOpen}
        onClose={() => setAddOpen(false)}
        title={isAr ? 'إضافة عميل جديد للمتجر' : 'Add Store Customer'}
        size="sm"
      >
        <div className="space-y-3" dir={isAr ? 'rtl' : 'ltr'}>
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder={isAr ? 'اسم العميل' : 'Customer name'}
            className="wac-input"
          />
          <input
            type="tel"
            dir="ltr"
            value={newPhone}
            onChange={(e) => setNewPhone(e.target.value)}
            placeholder="+966 5X XXX XXXX"
            className="wac-input"
          />
          <input
            type="email"
            dir="ltr"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            placeholder={isAr ? 'البريد الإلكتروني (اختياري)' : 'Email (optional)'}
            className="wac-input"
          />
          <label className="flex items-start gap-2 text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={newConsent}
              onChange={(e) => setNewConsent(e.target.checked)}
              className="mt-0.5"
            />
            <span>
              {isAr
                ? 'وافق العميل مسبقًا على استلام رسائل تسويقية من هذا المتجر (يُحظر استيراد قوائم مشتراة أو غير مصرح بها).'
                : 'Customer gave prior consent to receive marketing messages (purchased or unauthorized lists are prohibited).'}
            </span>
          </label>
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
              disabled={!newName.trim() || !newPhoneCheck.valid || savingAdd}
              onClick={handleSaveCustomer}
              className="wac-cta-wa px-5 py-2 rounded-xl text-xs font-extrabold cursor-pointer"
            >
              {savingAdd ? (isAr ? 'جاري الحفظ...' : 'Saving...') : isAr ? 'حفظ العميل' : 'Save Customer'}
            </button>
          </div>
        </div>
      </WaCenterDialog>

      {/* Edit Note Modal */}
      <WaCenterDialog
        isOpen={noteOpen}
        onClose={() => setNoteOpen(false)}
        title={isAr ? 'ملاحظة العميل' : 'Customer Note'}
        size="sm"
      >
        <div className="space-y-3" dir={isAr ? 'rtl' : 'ltr'}>
          <textarea
            rows={4}
            value={noteDraft}
            onChange={(e) => setNoteDraft(e.target.value)}
            className="wac-input"
            placeholder={isAr ? 'اكتب ملاحظة داخلية...' : 'Write an internal note...'}
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setNoteOpen(false)}
              className="px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer"
              style={{ borderColor: 'var(--border)' }}
            >
              {isAr ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="button"
              onClick={async () => {
                if (!selectedCustomer) return;
                await onUpdateCustomerMeta({
                  phone: selectedCustomer.phone_normalized,
                  customer_id: selectedCustomer.id,
                  notes: noteDraft.trim(),
                });
                setNoteOpen(false);
              }}
              className="wac-cta-wa px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer"
            >
              {isAr ? 'حفظ' : 'Save'}
            </button>
          </div>
        </div>
      </WaCenterDialog>

      {/* Manage Tags Modal */}
      <WaCenterDialog
        isOpen={tagsOpen}
        onClose={() => setTagsOpen(false)}
        title={isAr ? 'إدارة وسوم العميل' : 'Manage Customer Tags'}
        size="sm"
      >
        <div className="space-y-3" dir={isAr ? 'rtl' : 'ltr'}>
          <input
            type="text"
            value={tagsDraft}
            onChange={(e) => setTagsDraft(e.target.value)}
            className="wac-input"
            placeholder={isAr ? 'مثال: VIP, عميل متكرر, متابعة' : 'e.g. VIP, Repeat, Follow-up'}
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setTagsOpen(false)}
              className="px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer"
              style={{ borderColor: 'var(--border)' }}
            >
              {isAr ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="button"
              onClick={async () => {
                if (!selectedCustomer) return;
                const tags = tagsDraft
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean);
                await onUpdateCustomerMeta({
                  phone: selectedCustomer.phone_normalized,
                  customer_id: selectedCustomer.id,
                  tags,
                });
                setTagsOpen(false);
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
