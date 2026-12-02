import React, { useEffect, useMemo, useState } from 'react';
import type { Order, CodStatus } from '../../../types';
import { usePrefs } from '../../../i18n/PrefsContext';
import { commerceTerm } from '../../../i18n/commerceTerms';
import { useTenant } from '../../../context/TenantContext';
import { useToast } from '../../common/ToastProvider';
import { GlobalModal } from '../../common/GlobalModal';
import { getCustomerDisplayName } from '../../../utils/storeLocalization';
import {
  Banknote,
  Truck,
  Building2,
  CheckCircle2,
  Clock,
  Search,
  Receipt,
  Check,
  X,
  ChevronRight,
  MoreVertical,
  Eye,
  User,
  BookOpen,
  SlidersHorizontal,
  ShoppingCart,
} from 'lucide-react';

type CodFilter = 'all' | 'pending_collection' | 'collected_by_courier' | 'remitted_to_bank';

interface CodLedgerModalProps {
  isOpen: boolean;
  onClose: () => void;
  orders: Order[];
  onViewOrder?: (order: Order) => void;
}

const COURIER_OPTIONS = [
  'Free Shipping',
  'J&T Express',
  'DHL Express',
  'Aymakan',
  'SMSA',
  'Aramex',
  'Redbox',
] as const;

export const CodLedgerModal: React.FC<CodLedgerModalProps> = ({
  isOpen,
  onClose,
  orders,
  onViewOrder,
}) => {
  const { locale } = usePrefs();
  const isAr = locale === 'ar';
  const { updateOrderCodStatus, updateOrder, activeStore } = useTenant();
  const { toast } = useToast();
  const currencyLabel = commerceTerm('currencySar', isAr);

  const [activeFilter, setActiveFilter] = useState<CodFilter>('all');
  const [search, setSearch] = useState('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [codOverrides, setCodOverrides] = useState<Record<string, Partial<Order>>>({});
  const [confirmOrder, setConfirmOrder] = useState<Order | null>(null);
  const [confirmKind, setConfirmKind] = useState<'collect' | 'remit' | null>(null);
  const [bankRef, setBankRef] = useState('');
  const [menuOrderId, setMenuOrderId] = useState<string | null>(null);
  const [courierEditOrder, setCourierEditOrder] = useState<Order | null>(null);
  const [courierDraft, setCourierDraft] = useState('');

  useEffect(() => {
    if (!isOpen) {
      setCodOverrides({});
      setConfirmOrder(null);
      setConfirmKind(null);
      setBankRef('');
      setMenuOrderId(null);
      setCourierEditOrder(null);
    }
  }, [isOpen]);

  const codOrders = useMemo(() => {
    return orders
      .map((o) => (codOverrides[o.id] ? { ...o, ...codOverrides[o.id] } : o))
      .filter((o) => {
        const pm = (o.paymentMethod || '').toLowerCase();
        const isCod =
          pm.includes('cod') ||
          pm.includes('cash on delivery') ||
          pm.includes('cash') ||
          Boolean(o.codStatus && o.codStatus !== 'not_cod');
        return isCod;
      });
  }, [orders, codOverrides]);

  const summary = useMemo(() => {
    const totalAmount = codOrders.reduce((sum, o) => sum + (Number(o.total) || 0), 0);
    const pendingOrders = codOrders.filter(
      (o) => !o.codStatus || o.codStatus === 'not_cod' || o.codStatus === 'pending_collection',
    );
    const collectedOrders = codOrders.filter((o) => o.codStatus === 'collected_by_courier');
    const remittedOrders = codOrders.filter((o) => o.codStatus === 'remitted_to_bank');
    return {
      totalAmount,
      totalCount: codOrders.length,
      pendingCount: pendingOrders.length,
      pendingAmount: pendingOrders.reduce((s, o) => s + (Number(o.total) || 0), 0),
      collectedCount: collectedOrders.length,
      collectedAmount: collectedOrders.reduce((s, o) => s + (Number(o.total) || 0), 0),
      remittedCount: remittedOrders.length,
      remittedAmount: remittedOrders.reduce((s, o) => s + (Number(o.total) || 0), 0),
    };
  }, [codOrders]);

  const filteredOrders = useMemo(() => {
    return codOrders.filter((o) => {
      if (activeFilter === 'pending_collection') {
        const isPending = !o.codStatus || o.codStatus === 'not_cod' || o.codStatus === 'pending_collection';
        if (!isPending) return false;
      } else if (activeFilter === 'collected_by_courier') {
        if (o.codStatus !== 'collected_by_courier') return false;
      } else if (activeFilter === 'remitted_to_bank') {
        if (o.codStatus !== 'remitted_to_bank') return false;
      }

      if (search.trim()) {
        const q = search.toLowerCase();
        const matchNum = String(o.orderNumber || '').toLowerCase().includes(q);
        const matchId = String(o.id || '').toLowerCase().includes(q);
        const matchCust = String(o.customerName || '').toLowerCase().includes(q);
        const matchPhone = String(o.customerPhone || '').toLowerCase().includes(q);
        const matchCourier = String(o.shippingCompany || '').toLowerCase().includes(q);
        if (!matchNum && !matchId && !matchCust && !matchPhone && !matchCourier) return false;
      }
      return true;
    });
  }, [codOrders, activeFilter, search]);

  if (!isOpen) return null;

  const openCollectConfirm = (ord: Order) => {
    setConfirmOrder(ord);
    setConfirmKind('collect');
    setBankRef('');
    setMenuOrderId(null);
  };

  const openRemitConfirm = (ord: Order) => {
    setConfirmOrder(ord);
    setConfirmKind('remit');
    setBankRef('');
    setMenuOrderId(null);
  };

  const handleStatusChange = async (orderId: string, newStatus: CodStatus, notesExtra?: string) => {
    if (!activeStore?.id) {
      toast(isAr ? 'المتجر غير جاهز' : 'Store not ready', 'error');
      return;
    }
    // Prevent duplicate transitions
    const current = codOrders.find((o) => o.id === orderId);
    const raw = current?.codStatus || 'pending_collection';
    const status = raw === 'not_cod' ? 'pending_collection' : raw;
    if (newStatus === 'collected_by_courier' && status !== 'pending_collection') {
      toast(isAr ? 'تم تسجيل التحصيل مسبقاً' : 'Already collected', 'info');
      return;
    }
    if (newStatus === 'remitted_to_bank' && status === 'remitted_to_bank') {
      toast(isAr ? 'تم الإيداع مسبقاً' : 'Already remitted', 'info');
      return;
    }
    if (newStatus === 'remitted_to_bank' && status !== 'collected_by_courier') {
      toast(
        isAr ? 'يجب تأكيد الاستلام قبل الإيداع البنكي' : 'Collect cash before bank remittance',
        'error',
      );
      return;
    }

    setUpdatingId(orderId);
    const prev = codOverrides[orderId];
    const nowIso = new Date().toISOString();
    setCodOverrides((m) => ({
      ...m,
      [orderId]: {
        ...m[orderId],
        codStatus: newStatus,
        paymentStatus:
          newStatus === 'collected_by_courier' || newStatus === 'remitted_to_bank'
            ? 'Paid'
            : m[orderId]?.paymentStatus,
        codCollectedAt:
          newStatus === 'collected_by_courier' ? nowIso : m[orderId]?.codCollectedAt,
        codRemittedAt: newStatus === 'remitted_to_bank' ? nowIso : m[orderId]?.codRemittedAt,
      },
    }));

    const baseNote =
      newStatus === 'collected_by_courier'
        ? isAr
          ? 'تم استلام الكاش من شركة الشحن'
          : 'Cash collected by courier'
        : isAr
          ? 'تم إيداع الكاش في الحساب البنكي'
          : 'Remitted into store bank account';
    const notes = [baseNote, notesExtra?.trim()].filter(Boolean).join(' · ');

    try {
      await updateOrderCodStatus(orderId, newStatus, notes, activeStore.id);
      toast(
        isAr
          ? newStatus === 'remitted_to_bank'
            ? 'تم اعتماد التحويل للحساب البنكي بنجاح'
            : 'تم تسجيل تحصيل المبلغ من شركة الشحن بنجاح'
          : 'COD status updated successfully',
        'success',
      );
      setConfirmOrder(null);
      setConfirmKind(null);
      setBankRef('');
    } catch (err: any) {
      setCodOverrides((m) => {
        const next = { ...m };
        if (prev) next[orderId] = prev;
        else delete next[orderId];
        return next;
      });
      toast(err?.message || (isAr ? 'فشل تحديث الحالة' : 'Failed to update COD status'), 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleSaveCourier = async () => {
    if (!courierEditOrder || !activeStore?.id) return;
    const name = courierDraft.trim();
    setUpdatingId(courierEditOrder.id);
    try {
      await updateOrder(
        courierEditOrder.id,
        { shippingCompany: name || undefined } as Partial<Order>,
        activeStore.id,
      );
      setCodOverrides((m) => ({
        ...m,
        [courierEditOrder.id]: { ...m[courierEditOrder.id], shippingCompany: name },
      }));
      toast(isAr ? 'تم تحديث شركة الشحن' : 'Courier updated', 'success');
      setCourierEditOrder(null);
    } catch (err: any) {
      toast(err?.message || (isAr ? 'فشل التحديث' : 'Update failed'), 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const kpiCards = [
    {
      key: 'total',
      label: isAr ? 'إجمالي طلبات الدفع عند الاستلام' : 'Total COD Orders',
      amount: summary.totalAmount,
      sub: `${summary.totalCount} ${isAr ? 'طلب' : 'orders'}`,
      Icon: ShoppingCart,
      accent: '#2563eb',
      filter: 'all' as CodFilter,
    },
    {
      key: 'pending',
      label: isAr ? 'بانتظار التحصيل' : 'Pending Collection',
      amount: summary.pendingAmount,
      sub: `${summary.pendingCount} ${isAr ? 'قيد التوصيل' : 'in delivery'}`,
      Icon: Clock,
      accent: '#d97706',
      filter: 'pending_collection' as CodFilter,
    },
    {
      key: 'courier',
      label: isAr ? 'مع شركات الشحن' : 'With Couriers',
      amount: summary.collectedAmount,
      sub: `${summary.collectedCount} ${isAr ? 'بانتظار الإيداع' : 'awaiting remittance'}`,
      Icon: Truck,
      accent: 'var(--portal-cta, #0f172a)',
      filter: 'collected_by_courier' as CodFilter,
    },
    {
      key: 'bank',
      label: isAr ? 'مودع في الحساب' : 'Remitted in Bank',
      amount: summary.remittedAmount,
      sub: `${summary.remittedCount} ${isAr ? 'مكتمل' : 'completed'}`,
      Icon: Building2,
      accent: '#059669',
      filter: 'remitted_to_bank' as CodFilter,
    },
  ];

  return (
    <GlobalModal
      isOpen={isOpen}
      onClose={onClose}
      dir={isAr ? 'rtl' : 'ltr'}
      aria-label={isAr ? 'سجل تحصيل الدفع عند الاستلام' : 'COD Cash Collection & Bank Ledger'}
    >
      <div
        className="u-cod-ledger-modal w-full max-w-5xl rounded-[1.35rem] border shadow-2xl flex flex-col max-h-[min(92vh,92dvh)]"
        style={{
          background: 'var(--surface, #fff)',
          color: 'var(--text, #0f172a)',
          borderColor: 'var(--border, #e2e8f0)',
          fontFamily: 'var(--font-ui, inherit)',
        }}
        data-cod-ledger-modal="true"
      >
        {/* Fixed header */}
        <header
          className="u-cod-header px-4 sm:px-6 py-4 border-b shrink-0 relative z-30 flex items-start justify-between gap-3"
          style={{ borderColor: 'var(--border)', background: 'var(--surface, #fff)' }}
        >
          <div className="flex items-start gap-3 min-w-0">
            <div
              className="w-11 h-11 rounded-2xl inline-flex items-center justify-center shrink-0 border"
              style={{
                background: 'color-mix(in srgb, #d97706 14%, #fff)',
                color: '#d97706',
                borderColor: 'color-mix(in srgb, #d97706 28%, transparent)',
              }}
            >
              <Banknote className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-black tracking-tight" style={{ color: 'var(--text)' }}>
                {isAr ? 'سجل تحصيل الدفع عند الاستلام' : 'COD Cash Collection & Bank Ledger'}
              </h3>
              <p className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
                {isAr
                  ? 'متابعة الكاش المحصل مع شركات الشحن والتسويات البنكية'
                  : 'Track courier cash collections and bank remittances'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            className="u-cod-btn w-10 h-10 rounded-full border inline-flex items-center justify-center shrink-0 relative z-40"
            style={{ borderColor: 'var(--border)', background: 'var(--surface)', color: 'var(--muted)' }}
            aria-label={isAr ? 'إغلاق' : 'Close'}
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {/* Scroll body */}
        <div className="u-cod-body flex-1 min-h-0 overflow-y-auto overscroll-contain relative z-10">
          {/* KPI cards */}
          <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {kpiCards.map((card) => (
              <button
                key={card.key}
                type="button"
                onClick={() => setActiveFilter(card.filter)}
                className="u-cod-btn text-start rounded-2xl border px-3.5 py-3.5 shadow-sm transition-colors relative z-10"
                style={{
                  background: 'var(--surface, #fff)',
                  borderColor: 'var(--border)',
                  borderInlineStartWidth: 4,
                  borderInlineStartColor: card.accent,
                }}
              >
                <div className="flex items-start justify-between gap-2 mb-2">
                  <span className="text-[10px] font-bold uppercase tracking-wide" style={{ color: 'var(--muted)' }}>
                    {card.label}
                  </span>
                  <span
                    className="w-8 h-8 rounded-xl inline-flex items-center justify-center shrink-0"
                    style={{
                      background: `color-mix(in srgb, ${card.accent} 12%, transparent)`,
                      color: card.accent,
                    }}
                  >
                    <card.Icon className="w-4 h-4" />
                  </span>
                </div>
                <div className="text-lg font-black tabular-nums" style={{ color: 'var(--text)' }}>
                  {card.amount.toLocaleString()} {currencyLabel}
                </div>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                    {card.sub}
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 opacity-40 rtl:rotate-180" style={{ color: 'var(--muted)' }} />
                </div>
              </button>
            ))}
          </div>

          {/* Filters + search */}
          <div className="px-4 sm:px-5 pb-3 flex flex-wrap items-center gap-2.5 justify-between">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { key: 'all' as const, labelAr: 'الكل', labelEn: 'All' },
                  { key: 'pending_collection' as const, labelAr: 'قيد التحصيل', labelEn: 'Pending' },
                  { key: 'collected_by_courier' as const, labelAr: 'مع الشاحن', labelEn: 'With Courier' },
                  { key: 'remitted_to_bank' as const, labelAr: 'تم الإيداع', labelEn: 'Remitted' },
                ] as const
              ).map((tab) => {
                const active = activeFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveFilter(tab.key)}
                    className="u-cod-btn min-h-9 px-3.5 py-1.5 rounded-xl text-xs font-black border transition-colors relative z-10"
                    style={
                      active
                        ? {
                            background: 'var(--portal-cta, #0f172a)',
                            borderColor: 'var(--portal-cta, #0f172a)',
                            color: '#fff',
                          }
                        : {
                            background: 'var(--surface, #fff)',
                            borderColor: 'var(--border)',
                            color: 'var(--text)',
                          }
                    }
                  >
                    {isAr ? tab.labelAr : tab.labelEn}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 flex-1 min-w-[200px] max-w-md">
              <div className="relative flex-1">
                <Search
                  className="w-4 h-4 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  style={{ color: 'var(--muted)' }}
                />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={
                    isAr ? 'بحث برقم الطلب أو العميل...' : 'Search by order or customer...'
                  }
                  className="w-full min-h-10 ps-9 pe-3 rounded-xl border text-xs font-semibold outline-hidden"
                  style={{
                    borderColor: 'var(--border)',
                    background: 'var(--surface, #fff)',
                    color: 'var(--text)',
                  }}
                />
              </div>
              <span
                className="w-10 h-10 rounded-xl border inline-flex items-center justify-center shrink-0"
                style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
                title={isAr ? 'تصفية' : 'Filters'}
              >
                <SlidersHorizontal className="w-4 h-4" />
              </span>
            </div>
          </div>

          {/* Table */}
          <div className="px-4 sm:px-5 pb-5">
            <div
              className="rounded-2xl border overflow-hidden"
              style={{ borderColor: 'var(--border)', background: 'var(--surface, #fff)' }}
            >
              {filteredOrders.length === 0 ? (
                <div className="py-14 text-center text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                  {isAr ? 'لا توجد سجلات' : 'No records found'}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-start min-w-[720px]">
                    <thead style={{ background: 'color-mix(in srgb, var(--muted) 6%, var(--surface, #fff))' }}>
                      <tr style={{ borderBottom: '1px solid var(--border)', color: 'var(--muted)' }}>
                        <th className="py-3 px-3 font-bold text-start">{isAr ? 'رقم الطلب' : 'Order #'}</th>
                        <th className="py-3 px-3 font-bold text-start">{isAr ? 'العميل' : 'Customer'}</th>
                        <th className="py-3 px-3 font-bold text-start">{isAr ? 'شركة الشحن' : 'Courier'}</th>
                        <th className="py-3 px-3 font-bold text-start">{isAr ? 'المبلغ' : 'Amount'}</th>
                        <th className="py-3 px-3 font-bold text-start">{isAr ? 'حالة التحصيل' : 'COD Status'}</th>
                        <th className="py-3 px-3 font-bold text-center">{isAr ? 'إجراء' : 'Action'}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredOrders.map((ord) => {
                        const raw = ord.codStatus || 'pending_collection';
                        const status = raw === 'not_cod' ? 'pending_collection' : raw;
                        const isPending = status === 'pending_collection';
                        const isCollected = status === 'collected_by_courier';
                        const isRemitted = status === 'remitted_to_bank';
                        const busy = updatingId === ord.id;

                        return (
                          <tr
                            key={ord.id}
                            style={{ borderTop: '1px solid var(--border)' }}
                            className="hover:bg-slate-50/80"
                          >
                            <td className="py-3 px-3 font-mono font-black" style={{ color: 'var(--text)' }}>
                              #{ord.orderNumber}
                            </td>
                            <td className="py-3 px-3">
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  className="w-8 h-8 rounded-full inline-flex items-center justify-center shrink-0"
                                  style={{
                                    background: 'color-mix(in srgb, var(--accent) 12%, transparent)',
                                    color: 'var(--accent)',
                                  }}
                                >
                                  <User className="w-3.5 h-3.5" />
                                </span>
                                <div className="min-w-0">
                                  <div className="font-bold truncate max-w-[160px]" style={{ color: 'var(--text)' }}>
                                    {getCustomerDisplayName(ord.customerName, locale)}
                                  </div>
                                  <div className="text-[10px] font-mono" style={{ color: 'var(--muted)' }} dir="ltr">
                                    {ord.customerPhone || '—'}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-3">
                              <span
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-full border text-[10px] font-bold"
                                style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
                              >
                                <Truck className="w-3 h-3" style={{ color: 'var(--muted)' }} />
                                {ord.shippingCompany || (isAr ? 'غير محدد' : 'Unspecified')}
                              </span>
                            </td>
                            <td className="py-3 px-3 font-black tabular-nums whitespace-nowrap" style={{ color: 'var(--text)' }}>
                              {ord.total} {currencyLabel}
                            </td>
                            <td className="py-3 px-3">
                              {isRemitted ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black bg-emerald-50 text-emerald-800 border border-emerald-200">
                                  <CheckCircle2 className="w-3 h-3" />
                                  {isAr ? 'تم الإيداع بالبنك' : 'Remitted to Bank'}
                                </span>
                              ) : null}
                              {isCollected ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black bg-slate-100 text-slate-800 border border-slate-200">
                                  <Truck className="w-3 h-3" />
                                  {isAr ? 'محصل مع الشاحن' : 'With Courier'}
                                </span>
                              ) : null}
                              {isPending ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black bg-amber-50 text-amber-800 border border-amber-200">
                                  <Clock className="w-3 h-3" />
                                  {isAr ? 'قيد التحصيل' : 'Pending Collection'}
                                </span>
                              ) : null}
                            </td>
                            <td className="py-3 px-3">
                              <div className="flex items-center justify-center gap-1.5 relative">
                                {isPending ? (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => openCollectConfirm(ord)}
                                    className="u-cod-btn min-h-9 px-3 py-1.5 rounded-xl text-[11px] font-bold text-white disabled:opacity-50 relative z-10 inline-flex items-center gap-1"
                                    style={{ background: 'var(--portal-cta, #0f172a)' }}
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                    {isAr ? 'تأكيد الاستلام' : 'Mark Collected'}
                                  </button>
                                ) : null}
                                {isCollected ? (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => openRemitConfirm(ord)}
                                    className="u-cod-btn min-h-9 px-3 py-1.5 rounded-xl text-[11px] font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 relative z-10 inline-flex items-center gap-1"
                                  >
                                    <Building2 className="w-3.5 h-3.5" />
                                    {isAr ? 'تأكيد الإيداع' : 'Mark Remitted'}
                                  </button>
                                ) : null}
                                {isRemitted ? (
                                  <span className="text-[11px] font-bold text-emerald-700 inline-flex items-center gap-1">
                                    <Check className="w-3.5 h-3.5" />
                                    {isAr ? 'مسوى' : 'Reconciled'}
                                  </span>
                                ) : null}

                                <div className="relative">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setMenuOrderId((id) => (id === ord.id ? null : ord.id))
                                    }
                                    className="u-cod-btn w-8 h-8 rounded-lg border inline-flex items-center justify-center relative z-10"
                                    style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
                                    aria-label={isAr ? 'المزيد' : 'More'}
                                  >
                                    <MoreVertical className="w-3.5 h-3.5" />
                                  </button>
                                  {menuOrderId === ord.id ? (
                                    <div
                                      className="absolute end-0 top-9 z-50 min-w-[160px] rounded-xl border shadow-lg p-1"
                                      style={{
                                        background: 'var(--surface, #fff)',
                                        borderColor: 'var(--border)',
                                      }}
                                    >
                                      {onViewOrder ? (
                                        <button
                                          type="button"
                                          className="u-cod-btn w-full text-start px-3 py-2 rounded-lg text-xs font-bold hover:bg-slate-50 inline-flex items-center gap-2"
                                          style={{ color: 'var(--text)' }}
                                          onClick={() => {
                                            setMenuOrderId(null);
                                            onViewOrder(ord);
                                          }}
                                        >
                                          <Eye className="w-3.5 h-3.5" />
                                          {isAr ? 'عرض الطلب' : 'View Order'}
                                        </button>
                                      ) : null}
                                      <button
                                        type="button"
                                        className="u-cod-btn w-full text-start px-3 py-2 rounded-lg text-xs font-bold hover:bg-slate-50 inline-flex items-center gap-2"
                                        style={{ color: 'var(--text)' }}
                                        onClick={() => {
                                          setMenuOrderId(null);
                                          setCourierEditOrder(ord);
                                          setCourierDraft(ord.shippingCompany || '');
                                        }}
                                      >
                                        <Truck className="w-3.5 h-3.5" />
                                        {isAr ? 'تحديث الشاحن' : 'Update Courier'}
                                      </button>
                                      {(ord.codCollectedAt || ord.codRemittedAt) && (
                                        <div
                                          className="px-3 py-2 text-[10px] font-semibold border-t mt-1"
                                          style={{ color: 'var(--muted)', borderColor: 'var(--border)' }}
                                        >
                                          {ord.codCollectedAt ? (
                                            <div>
                                              {isAr ? 'تحصيل:' : 'Collected:'}{' '}
                                              {new Date(ord.codCollectedAt).toLocaleString(locale)}
                                            </div>
                                          ) : null}
                                          {ord.codRemittedAt ? (
                                            <div>
                                              {isAr ? 'إيداع:' : 'Remitted:'}{' '}
                                              {new Date(ord.codRemittedAt).toLocaleString(locale)}
                                            </div>
                                          ) : null}
                                        </div>
                                      )}
                                    </div>
                                  ) : null}
                                </div>
                              </div>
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

        {/* Fixed footer */}
        <footer
          className="u-cod-footer px-4 sm:px-6 py-3.5 border-t shrink-0 relative z-30 flex items-center justify-between gap-3"
          style={{ borderColor: 'var(--border)', background: 'var(--surface, #fff)' }}
        >
          <div className="text-xs font-semibold inline-flex items-center gap-1.5" style={{ color: 'var(--muted)' }}>
            <Receipt className="w-3.5 h-3.5" />
            {isAr ? 'إجمالي الطلبات المعروضة:' : 'Showing orders:'}{' '}
            <strong style={{ color: 'var(--text)' }}>{filteredOrders.length}</strong>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="u-cod-btn unity-btn-primary min-h-10 px-5 py-2 rounded-xl text-white text-xs font-bold inline-flex items-center gap-1.5 relative z-30"
            style={{ background: 'var(--portal-cta, #0f172a)' }}
          >
            <BookOpen className="w-3.5 h-3.5" />
            {isAr ? 'إغلاق السجل' : 'Close Ledger'}
          </button>
        </footer>
      </div>

      {/* Collect / Remit confirm dialog */}
      {confirmOrder && confirmKind ? (
        <GlobalModal
          isOpen
          onClose={() => {
            setConfirmOrder(null);
            setConfirmKind(null);
          }}
          dir={isAr ? 'rtl' : 'ltr'}
          zIndexClassName="z-[10020]"
          aria-label={confirmKind === 'collect' ? 'Confirm collection' : 'Confirm remittance'}
        >
          <div
            className="w-full max-w-md rounded-2xl border shadow-2xl p-5 space-y-4"
            style={{
              background: 'var(--surface, #fff)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
              fontFamily: 'var(--font-ui, inherit)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h4 className="text-sm font-black">
                  {confirmKind === 'collect'
                    ? isAr
                      ? 'تأكيد تحصيل الكاش'
                      : 'Confirm Cash Collection'
                    : isAr
                      ? 'تأكيد الإيداع البنكي'
                      : 'Confirm Bank Remittance'}
                </h4>
                <p className="text-xs mt-1" style={{ color: 'var(--muted)' }}>
                  #{confirmOrder.orderNumber} · {confirmOrder.total} {currencyLabel}
                </p>
              </div>
              <button
                type="button"
                className="w-8 h-8 rounded-lg border inline-flex items-center justify-center"
                style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
                onClick={() => {
                  setConfirmOrder(null);
                  setConfirmKind(null);
                }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {confirmKind === 'remit' ? (
              <div>
                <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--muted)' }}>
                  {isAr ? 'مرجع التحويل / رقم العملية (اختياري)' : 'Bank reference / Txn ID (optional)'}
                </label>
                <input
                  type="text"
                  value={bankRef}
                  onChange={(e) => setBankRef(e.target.value)}
                  className="w-full min-h-10 px-3 rounded-xl border text-xs font-semibold outline-hidden"
                  style={{
                    borderColor: 'var(--border)',
                    background: 'var(--surface)',
                    color: 'var(--text)',
                  }}
                  placeholder={isAr ? 'مثال: TRX-9921' : 'e.g. TRX-9921'}
                />
              </div>
            ) : (
              <p className="text-xs" style={{ color: 'var(--muted)' }}>
                {isAr
                  ? 'سيتم تسجيل تاريخ ووقت التحصيل وتحديث الإحصائيات فوراً.'
                  : 'Collection date/time will be recorded and summary cards update instantly.'}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                className="min-h-10 px-4 rounded-xl border text-xs font-bold"
                style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
                onClick={() => {
                  setConfirmOrder(null);
                  setConfirmKind(null);
                }}
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={updatingId === confirmOrder.id}
                className="min-h-10 px-4 rounded-xl text-xs font-bold text-white disabled:opacity-50"
                style={{
                  background:
                    confirmKind === 'collect' ? 'var(--portal-cta, #0f172a)' : '#059669',
                }}
                onClick={() =>
                  void handleStatusChange(
                    confirmOrder.id,
                    confirmKind === 'collect' ? 'collected_by_courier' : 'remitted_to_bank',
                    confirmKind === 'remit' && bankRef.trim()
                      ? `ref:${bankRef.trim()}`
                      : undefined,
                  )
                }
              >
                {updatingId === confirmOrder.id
                  ? isAr
                    ? 'جاري الحفظ...'
                    : 'Saving...'
                  : confirmKind === 'collect'
                    ? isAr
                      ? 'تأكيد الاستلام'
                      : 'Confirm Collected'
                    : isAr
                      ? 'تأكيد الإيداع'
                      : 'Confirm Remitted'}
              </button>
            </div>
          </div>
        </GlobalModal>
      ) : null}

      {/* Courier edit dialog */}
      {courierEditOrder ? (
        <GlobalModal
          isOpen
          onClose={() => setCourierEditOrder(null)}
          dir={isAr ? 'rtl' : 'ltr'}
          zIndexClassName="z-[10020]"
          aria-label={isAr ? 'تحديث الشاحن' : 'Update courier'}
        >
          <div
            className="w-full max-w-md rounded-2xl border shadow-2xl p-5 space-y-4"
            style={{
              background: 'var(--surface, #fff)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
              fontFamily: 'var(--font-ui, inherit)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h4 className="text-sm font-black">
              {isAr ? 'تحديث شركة الشحن' : 'Update Courier'} · #{courierEditOrder.orderNumber}
            </h4>
            <select
              value={courierDraft}
              onChange={(e) => setCourierDraft(e.target.value)}
              className="w-full min-h-10 px-3 rounded-xl border text-xs font-bold outline-hidden"
              style={{
                borderColor: 'var(--border)',
                background: 'var(--surface)',
                color: 'var(--text)',
              }}
            >
              <option value="">{isAr ? 'غير محدد' : 'Unspecified'}</option>
              {COURIER_OPTIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                className="min-h-10 px-4 rounded-xl border text-xs font-bold"
                style={{ borderColor: 'var(--border)' }}
                onClick={() => setCourierEditOrder(null)}
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={updatingId === courierEditOrder.id}
                className="min-h-10 px-4 rounded-xl text-xs font-bold text-white disabled:opacity-50"
                style={{ background: 'var(--portal-cta, #0f172a)' }}
                onClick={() => void handleSaveCourier()}
              >
                {isAr ? 'حفظ' : 'Save'}
              </button>
            </div>
          </div>
        </GlobalModal>
      ) : null}
    </GlobalModal>
  );
};
