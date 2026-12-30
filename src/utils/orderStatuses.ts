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
