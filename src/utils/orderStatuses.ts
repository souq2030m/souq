import type { OrderStatus } from '../types';
import { ORDER_STATUS_CATALOG } from './orderCatalogOptions';

/** Canonical order statuses — same list everywhere (table, bulk, edit, details, master). */
export const ORDER_STATUS_CHANGE_OPTIONS: {
  value: OrderStatus;
  labelEn: string;
  labelAr: string;
}[] = ORDER_STATUS_CATALOG.map((o) => ({
  value: o.value as OrderStatus,
  labelEn: o.labelEn,
  labelAr: o.labelAr,
}));

export interface StoreOrderStatusOption {
  value: string;
  labelEn: string;
  labelAr: string;
  active: boolean;
  colorHex?: string;
  systemKey?: string;
}

function statusesStorageKey(storeId: string) {
  return `store_order_statuses_${storeId}`;
}

/** Active custom/system statuses for a store (Customize Statuses tool). Falls back to canonical list. */
export function getStoreOrderStatusOptions(storeId?: string | null): StoreOrderStatusOption[] {
  const canonical = ORDER_STATUS_CHANGE_OPTIONS.map((o) => ({
    value: o.value,
    labelEn: o.labelEn,
    labelAr: o.labelAr,
    active: true,
  }));
  if (!storeId) return canonical;
  try {
    const raw = localStorage.getItem(statusesStorageKey(storeId));
    if (raw) {
      const parsed = JSON.parse(raw) as Array<{
        active?: boolean;
        nameAr?: string;
        nameEn?: string;
        systemKey?: string;
        colorHex?: string;
        sortOrder?: number;
      }>;
      if (Array.isArray(parsed) && parsed.length > 0) {
        const fromStore: StoreOrderStatusOption[] = parsed
          .slice()
          .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0))
          .filter((s) => s.active !== false)
          .map((s) => ({
            value: String(s.systemKey || s.nameEn || '').toLowerCase().replace(/[\s-]+/g, '_') || 'custom',
            labelEn: s.nameEn || s.systemKey || 'Status',
            labelAr: s.nameAr || s.nameEn || 'حالة',
            active: true,
            colorHex: s.colorHex,
            systemKey: s.systemKey,
          }));
        const seen = new Set(fromStore.map((s) => s.value));
        // Merge newly added canonical statuses (draft / deleted / …) if store cache is older
        for (const opt of canonical) {
          if (!seen.has(opt.value)) {
            fromStore.push({
              value: opt.value,
              labelEn: opt.labelEn,
              labelAr: opt.labelAr,
              active: true,
            });
          }
        }
        return fromStore;
      }
    }
  } catch {
    /* ignore corrupt storage */
  }
  return canonical;
}

export function orderStatusOptionLabel(value: string, isAr: boolean, storeId?: string | null): string {
  const fromStore = getStoreOrderStatusOptions(storeId).find((o) => o.value === value);
  if (fromStore) return isAr ? fromStore.labelAr : fromStore.labelEn;
  const hit = ORDER_STATUS_CHANGE_OPTIONS.find((o) => o.value === value);
  if (hit) return isAr ? hit.labelAr : hit.labelEn;
  return value;
}

/** Soft-deleted status (still in DB until permanent delete). */
export function isSoftDeletedOrderStatus(status: string | null | undefined): boolean {
  const s = String(status || '')
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
  return s === 'deleted';
}

/** KPI Delivered bucket — completed + delivered (same card count). */
export function isOrderDoneStatus(status: string | null | undefined): boolean {
  const s = String(status || '')
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
  return s === 'completed' || s === 'delivered';
}

/**
 * Order Status filter / tab match.
 * `completed` and `delivered` share the KPI Delivered bucket so filter ≠ empty
 * when KPI shows 5 done orders.
 */
export function orderMatchesStatusFilter(
  orderStatus: string | null | undefined,
  filterStatus: string | null | undefined,
): boolean {
  const tab = String(filterStatus || 'all')
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
  if (!tab || tab === 'all' || tab === 'archived') return true;
  const status = String(orderStatus || '')
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
  if (tab === 'completed' || tab === 'delivered') {
    return isOrderDoneStatus(status);
  }
  if (tab === 'in_progress' || tab === 'inprogress') {
    return (
      status === 'approved' ||
      status === 'processing' ||
      status === 'preparing' ||
      status === 'ready' ||
      status === 'shipped' ||
      status === 'out_for_delivery'
    );
  }
  if (tab === 'approved' || tab === 'approve') {
    return status === 'approved';
  }
  if (tab === 'pending') {
    return status === 'pending' || status === 'awaiting_payment' || status === 'pending_payment';
  }
  return status === tab;
}

/** Real paid aliases from API / COD / gateway — never invent. */
export function isOrderPaymentPaid(order: {
  paymentStatus?: string | null;
  amountPaid?: number | null;
  remainingBalance?: number | null;
  total?: number | null;
}): boolean {
  const ps = String(order.paymentStatus || '')
    .toLowerCase()
    .replace(/_/g, ' ')
    .trim();
  if (ps) {
    if (ps === 'مدفوع') return true;
    if (
      ps === 'paid' ||
      ps === 'success' ||
      ps === 'captured' ||
      ps === 'completed' ||
      ps === 'complete'
    ) {
      return true;
    }
    // "Paid" / "Payment Successful" — exclude unpaid / partial / pending payment labels
    if (
      ps.includes('paid') &&
      !ps.includes('unpaid') &&
      !ps.includes('partial') &&
      !ps.includes('pending')
    ) {
      return true;
    }
  }
  const total = Number(order.total);
  const paid = Number(order.amountPaid);
  if (Number.isFinite(total) && total > 0 && Number.isFinite(paid) && paid + 0.009 >= total) {
    return true;
  }
  const rem = order.remainingBalance;
  if (rem != null && Number.isFinite(Number(rem)) && Number(rem) <= 0.009 && Number.isFinite(total) && total > 0) {
    return true;
  }
  return false;
}

export function orderMatchesPaymentStatusFilter(
  order: {
    paymentStatus?: string | null;
    status?: string | null;
    amountPaid?: number | null;
    remainingBalance?: number | null;
    total?: number | null;
  },
  filterPaymentStatus: string | null | undefined,
): boolean {
  const target = String(filterPaymentStatus || 'all')
    .toLowerCase()
    .replace(/_/g, ' ')
    .trim();
  if (!target || target === 'all') return true;

  const ps = String(order.paymentStatus || '')
    .toLowerCase()
    .replace(/_/g, ' ')
    .trim();

  if (target === 'paid') return isOrderPaymentPaid(order);

  if (target === 'pending payment' || target === 'pending') {
    if (isOrderPaymentPaid(order)) return false;
    return (
      ps.includes('pending') ||
      ps === 'awaiting' ||
      ps === 'awaiting payment' ||
      ps === '' ||
      order.status === 'pending' ||
      order.status === 'awaiting_payment'
    );
  }
  if (target === 'payment failed' || target === 'failed') return ps.includes('fail');
  if (target === 'refunded') return ps.includes('refund') && !ps.includes('partial');
  if (target === 'partially refunded') return ps.includes('partial') && ps.includes('refund');
  if (target === 'partially paid') {
    return (ps.includes('partial') && !ps.includes('refund')) || order.status === 'partially_paid';
  }
  if (target === 'unpaid') {
    if (isOrderPaymentPaid(order)) return false;
    return (
      ps === 'unpaid' ||
      ps === '' ||
      (!ps.includes('paid') &&
        !ps.includes('refund') &&
        !ps.includes('fail') &&
        (ps.includes('pending') || !order.paymentStatus))
    );
  }
  return ps === target || ps.includes(target) || target.includes(ps);
}
