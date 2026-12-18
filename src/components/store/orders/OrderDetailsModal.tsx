import React, { useEffect, useState } from 'react';
import type { Order, OrderStatus, CodStatus } from '../../../types';
import { usePrefs } from '../../../i18n/PrefsContext';
import { commerceTerm } from '../../../i18n/commerceTerms';
import { useTenant } from '../../../context/TenantContext';
import { usePaymentPrivacyVisible } from '../../../hooks/usePaymentPrivacyVisible';
import { useToast } from '../../common/ToastProvider';
import { GlobalModal } from '../../common/GlobalModal';
import { ReturnsManager } from './ReturnsManager';
import { CourierShippingLabelModal } from './CourierShippingLabelModal';
import type { CourierCarrierCode } from '../../../utils/courierBarcode';
import {
  fetchOrderInstallmentsApi,
  createOrderInstallmentsApi,
  recordInstallmentPaymentApi,
  fetchStoreBankAccountsApi,
  type OrderInstallmentRow,
  type StoreBankAccountRow,
} from '../../../api/tenantApi';
import { sendWhatsAppMessageApi } from '../../../services/whatsappManagerService';
import {
  X,
  Printer,
  Edit,
  Truck,
  RotateCcw,
  CheckCircle,
  Package,
  CreditCard,
  Banknote,
  Phone,
  MapPin,
  ExternalLink,
  AlertTriangle,
  Check,
  MessageCircle,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Calendar,
  Send,
  FileText,
  ShoppingBag,
  ChevronRight,
  Wallet,
  Settings2,
  FilePlus,
  Trash2,
  Clock3,
  CircleDollarSign,
  ClipboardCheck,
  PackageCheck,
  Ban,
  Undo2,
  FileQuestion,
} from 'lucide-react';
import {
  getCustomerDisplayName,
  getLocalizedAddress,
} from '../../../utils/storeLocalization';
import { localizeOrderPlaceText, resolveOrderProductImage, resolveOrderProductName } from '../../../utils/orderProductDisplay';
import {
  localizePaymentMethod,
  localizePaymentStatus,
  localizeSalesChannel,
  localizeOrderStatus,
} from '../../../utils/domainLabels';
import { isOrderPaymentPaid } from '../../../utils/orderStatuses';
import { ORDER_STATUS_CATALOG, catalogLabel } from '../../../utils/orderCatalogOptions';

function digitsOnlyPhone(phone?: string | null): string {
  return String(phone || '').replace(/[^0-9]/g, '');
}

function openWhatsAppChat(phone: string, message: string) {
  const digits = digitsOnlyPhone(phone);
  if (!digits) return false;
  const url = `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
  window.open(url, '_blank', 'noopener,noreferrer');
  return true;
}

function localizeInstallmentStatus(status: string, isAr: boolean): string {
  const key = String(status || '').toLowerCase();
  if (key === 'pending') return isAr ? 'بانتظار الدفع' : 'Pending Payment';
  if (key === 'paid' || key === 'completed') {
    return isAr ? 'مدفوع' : 'Paid';
  }
  if (key === 'overdue' || key === 'late') {
    return isAr ? 'متأخر' : 'Overdue';
  }
  if (key === 'partial') return commerceTerm('partialPayment', isAr);
  return status || '—';
}

/** Semantic paint for payment status labels (amber / green / red). */
function paymentStatusClass(order: Order): string {
  if (isOrderPaymentPaid(order)) return 'text-emerald-600';
  const raw = String(order.paymentStatus || '').toLowerCase();
  if (/fail|failed|declined|error/.test(raw)) return 'text-rose-600';
  return 'text-amber-600';
}

function statusCatalogIcon(value: string) {
  switch (value) {
    case 'draft':
      return FilePlus;
    case 'deleted':
      return Trash2;
    case 'pending':
      return Clock3;
    case 'partially_paid':
      return CircleDollarSign;
    case 'pending_review':
      return ClipboardCheck;
    case 'approved':
      return CheckCircle;
    case 'processing':
      return Settings2;
    case 'completed':
      return CheckCircle;
    case 'out_for_delivery':
      return Truck;
    case 'delivered':
      return PackageCheck;
    case 'shipped':
      return Package;
    case 'cancelled':
      return Ban;
    case 'returned':
      return Undo2;
    case 'return_in_progress':
      return RotateCcw;
    case 'rfq':
      return FileQuestion;
    default:
      return Package;
  }
}

function splitEqualAmounts(total: number, count: number): number[] {
  const n = Math.max(1, count);
  const cents = Math.round(Number(total) * 100);
  const base = Math.floor(cents / n);
  const amounts: number[] = [];
  let allocated = 0;
  for (let i = 0; i < n - 1; i++) {
    amounts.push(base / 100);
    allocated += base;
  }
  amounts.push((cents - allocated) / 100);
  return amounts;
}

interface OrderDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: Order | null;
  onPrintInvoice?: (order: Order) => void;
  onEditOrder?: (order: Order) => void;
}

export const OrderDetailsModal: React.FC<OrderDetailsModalProps> = ({
  isOpen,
  onClose,
  order,
  onPrintInvoice,
  onEditOrder,
}) => {
  const { locale } = usePrefs();
  const isAr = locale === 'ar';
  const { updateOrderStatus, updateOrder, updateOrderCodStatus, activeStore, currentProducts } = useTenant();
  const { toast } = useToast();
  const paymentPrivacyVisible = usePaymentPrivacyVisible(activeStore?.id);

  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [showReturnsModal, setShowReturnsModal] = useState(false);
  const [showShippingLabel, setShowShippingLabel] = useState(false);
  const [isEditingTracking, setIsEditingTracking] = useState(false);
  const [courierName, setCourierName] = useState(order?.shippingCompany || '');
  const [trackingNumber, setTrackingNumber] = useState(order?.trackingNumber || '');
  const [installments, setInstallments] = useState<OrderInstallmentRow[]>([]);
  const [installmentsLoading, setInstallmentsLoading] = useState(false);
  const [installmentsError, setInstallmentsError] = useState<string | null>(null);
  const [generatingInstallments, setGeneratingInstallments] = useState(false);
  const [installmentCount, setInstallmentCount] = useState(3);
  const [recordingInstallmentId, setRecordingInstallmentId] = useState<string | null>(null);
  const [waSending, setWaSending] = useState(false);
  const [bankAccount, setBankAccount] = useState<StoreBankAccountRow | null>(null);
  /** Collapsed by default — opens on card hover (touch: header tap still toggles). */
  const [showFullStatusPicker, setShowFullStatusPicker] = useState(false);

  const lifecycleSteps: { key: OrderStatus; labelAr: string; labelEn: string }[] = [
    { key: 'pending', labelAr: 'بانتظار الدفع', labelEn: 'Pending Payment' },
    { key: 'processing', labelAr: 'قيد التنفيذ', labelEn: 'Processing' },
    { key: 'shipped', labelAr: 'تم الشحن', labelEn: 'Shipped' },
    { key: 'out_for_delivery', labelAr: 'جاري التوصيل', labelEn: 'Out for Delivery' },
    { key: 'delivered', labelAr: 'تم التوصيل', labelEn: 'Delivered' },
  ];

  const reloadInstallments = async (
    storeId: string,
    orderId: string,
    opts?: { requirePlan?: boolean },
  ) => {
    setInstallmentsLoading(true);
    setInstallmentsError(null);
    try {
      const rows = await fetchOrderInstallmentsApi(storeId, orderId);
      setInstallments(Array.isArray(rows) ? rows : []);
    } catch (err: any) {
      setInstallments([]);
      const msg = String(err?.message || '');
      const status = typeof err?.status === 'number' ? err.status : 0;
      // Dual-path Hostinger may 404 installments — full-pay orders: silent empty (no red API dump).
      const missing = status === 404 || /not found|endpoint/i.test(msg);
      if (opts?.requirePlan && !missing) {
        setInstallmentsError(msg || (isAr ? 'تعذر تحميل الأقساط' : 'Failed to load installments'));
      } else if (opts?.requirePlan && missing) {
        setInstallmentsError(
          isAr ? 'سجل الأقساط غير متصل حالياً' : 'Installments API not available yet',
        );
      } else {
        setInstallmentsError(null);
      }
    } finally {
      setInstallmentsLoading(false);
    }
  };

  useEffect(() => {
    if (!isOpen || !order?.id || !activeStore?.id) {
      return;
    }
    setCourierName(order.shippingCompany || '');
    setTrackingNumber(order.trackingNumber || '');
    // Only hit installments API when plan is installment — avoids red 404 on Visa/full-pay orders
    if (order.paymentPlan === 'installment') {
      void reloadInstallments(activeStore.id, order.id, { requirePlan: true });
    } else {
      setInstallments([]);
      setInstallmentsError(null);
      setInstallmentsLoading(false);
    }

    const bankId = order.bankAccountId;
    if (!bankId) {
      setBankAccount(null);
      return;
    }
    let cancelled = false;
    void fetchStoreBankAccountsApi(activeStore.id)
      .then((rows) => {
        if (cancelled) return;
        setBankAccount(rows.find((b) => b.id === bankId) || null);
      })
      .catch(() => {
        if (!cancelled) setBankAccount(null);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload when modal/order/store opens
  }, [isOpen, order?.id, order?.bankAccountId, activeStore?.id]);

  // ALL hooks must stay above this early return
  if (!isOpen || !order) return null;

  const isCod = (order.paymentMethod || '').toLowerCase().includes('cod') ||
    (order.paymentMethod || '').toLowerCase().includes('cash') ||
    Boolean(order.codStatus && order.codStatus !== 'not_cod');

  const currentStepIndex = (() => {
    if (order.status === 'completed') return 4;
    return lifecycleSteps.findIndex((s) => s.key === order.status);
  })();

  const handleStepTransition = async (newStatus: OrderStatus) => {
    if (!activeStore?.id || isUpdatingStatus) return;
    setIsUpdatingStatus(true);
    try {
      updateOrderStatus(order.id, newStatus, activeStore.id);
      const label =
        catalogLabel(
          ORDER_STATUS_CATALOG.find((o) => o.value === newStatus) || {
            value: newStatus,
            labelEn: newStatus,
            labelAr: newStatus,
          },
          isAr,
        ) || newStatus;
      toast(
        isAr ? `تم تحديث حالة الطلب إلى «${label}»` : `Order status updated to “${label}”`,
        'success',
      );
    } catch (err: any) {
      toast(err?.message || (isAr ? 'فشل تحديث الحالة' : 'Failed to update status'), 'error');
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleMarkPaymentPaid = async () => {
    if (!activeStore?.id) return;
    try {
      await updateOrder(
        order.id,
        {
          paymentStatus: 'Paid',
          amountPaid: typeof order.total === 'number' ? order.total : order.amountPaid,
          remainingBalance: 0,
        } as Partial<Order>,
        activeStore.id,
      );
      toast(isAr ? 'تم تسجيل الدفع كمدفوع' : 'Payment marked as Paid', 'success');
    } catch (err: any) {
      toast(err?.message || (isAr ? 'فشل تحديث الدفع' : 'Failed to update payment'), 'error');
    }
  };

  const handleSaveTracking = () => {
    updateOrder(
      order.id,
      {
        shippingCompany: courierName,
        trackingNumber,
        shippingStatus: 'In Transit',
        status: order.status === 'pending' || order.status === 'processing' ? 'shipped' : order.status,
      },
      activeStore.id
    );
    setIsEditingTracking(false);
    toast(
      isAr ? 'تم حفظ رقم التتبع وتحديث شركة الشحن بنجاح ✓' : 'Tracking info saved successfully ✓',
      'success'
    );
  };

  const handleCodStatusUpdate = async (newCodStatus: CodStatus) => {
    try {
      await updateOrderCodStatus(order.id, newCodStatus, undefined, activeStore.id);
      toast(
        isAr ? 'تم تحديث حالة تحصيل الدفع عند الاستلام بنجاح ✓' : 'COD status updated successfully ✓',
        'success'
      );
    } catch (err: any) {
      toast(err?.message || (isAr ? 'فشل التحديث' : 'Failed to update'), 'error');
    }
  };

  const currencyLabel = commerceTerm('currencySar', isAr);
  const customerPhoneDigits = digitsOnlyPhone(order.customerPhone);
  const orderTotalNum = Number(order.total);
  const hasRealOrderTotal = Number.isFinite(orderTotalNum) && orderTotalNum > 0;
  const isInstallmentPlan = order.paymentPlan === 'installment';
  const canGenerateInstallments =
    isInstallmentPlan && installments.length === 0 && hasRealOrderTotal && Boolean(activeStore?.id);
  // Paid in DB but amount_paid still 0 on lean/stale row → show total (never invent unpaid as paid)
  const displayAmountPaid = (() => {
    if (typeof order.amountPaid === 'number' && Number.isFinite(order.amountPaid) && order.amountPaid > 0) {
      return order.amountPaid;
    }
    if (isOrderPaymentPaid(order) && typeof order.total === 'number' && order.total > 0) {
      return order.total;
    }
    return order.amountPaid;
  })();

  const handleGenerateInstallments = async () => {
    if (!activeStore?.id || !canGenerateInstallments || generatingInstallments) return;
    const count = installmentCount === 4 ? 4 : 3;
    const amounts = splitEqualAmounts(orderTotalNum, count);
    setGeneratingInstallments(true);
    try {
      const base = new Date();
      for (let i = 0; i < count; i++) {
        const due = new Date(base);
        due.setDate(due.getDate() + 30 * (i + 1));
        await createOrderInstallmentsApi(activeStore.id, order.id, {
          installment_number: i + 1,
          amount: amounts[i],
          due_date: due.toISOString().slice(0, 10),
        });
      }
      await reloadInstallments(activeStore.id, order.id);
      toast(
        isAr ? 'تم إنشاء جدول الأقساط بنجاح' : 'Installment schedule created successfully',
        'success',
      );
    } catch (err: any) {
      toast(
        err?.message || (isAr ? 'تعذر إنشاء الأقساط' : 'Failed to create installments'),
        'error',
      );
    } finally {
      setGeneratingInstallments(false);
    }
  };

  const handleRecordInstallmentPayment = async (row: OrderInstallmentRow) => {
    if (!activeStore?.id || recordingInstallmentId) return;
    const amount = Number(row.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      toast(isAr ? 'مبلغ القسط غير صالح' : 'Invalid installment amount', 'error');
      return;
    }
    setRecordingInstallmentId(row.id);
    try {
      await recordInstallmentPaymentApi(activeStore.id, order.id, {
        installment_id: row.id,
        recorded_amount: amount,
      });
      await reloadInstallments(activeStore.id, order.id);
      toast(isAr ? 'تم تسجيل الدفعة بنجاح' : 'Payment recorded successfully', 'success');
    } catch (err: any) {
      toast(
        err?.message || (isAr ? 'تعذر تسجيل الدفعة' : 'Failed to record payment'),
        'error',
      );
    } finally {
      setRecordingInstallmentId(null);
    }
  };

  const openWaAction = async (kind: 'order' | 'invoice' | 'payment' | 'status') => {
    if (!customerPhoneDigits) {
      toast(isAr ? 'لا يوجد رقم جوال للعميل' : 'Customer phone is missing', 'error');
      return;
    }
    if (waSending || !activeStore?.id) return;

    const storeLabel = activeStore?.name || '';
    const orderRef = order.orderNumber || order.id;
    const totalLine =
      order.total != null ? `${order.total} ${currencyLabel}` : '';
    const paidLine =
      order.amountPaid != null
        ? `${commerceTerm('amountPaid', isAr)}: ${order.amountPaid} ${currencyLabel}`
        : '';
    const remainingLine =
      order.remainingBalance != null
        ? `${commerceTerm('remainingBalance', isAr)}: ${order.remainingBalance} ${currencyLabel}`
        : '';
    const bankLine = bankAccount
      ? [
          `${commerceTerm('bankAccount', isAr)}: ${(isAr && bankAccount.bank_name_ar) || bankAccount.bank_name}`,
          `${isAr ? 'اسم الحساب' : 'Account'}: ${(isAr && bankAccount.account_title_ar) || bankAccount.account_title}`,
          `IBAN: ${bankAccount.iban}`,
        ].join('\n')
      : order.bankAccountId
        ? `${commerceTerm('bankAccount', isAr)}: ${order.bankAccountId}`
        : '';
    const statusLabel = isAr
      ? lifecycleSteps.find((s) => s.key === order.status)?.labelAr || order.status
      : lifecycleSteps.find((s) => s.key === order.status)?.labelEn || order.status;

    let message = '';
    if (kind === 'order') {
      message = isAr
        ? `طلبك${orderRef}من${storeLabel}. الإجمالي:${totalLine}`
        : `Your order ${orderRef} from ${storeLabel}. Total: ${totalLine}`;
    } else if (kind === 'invoice') {
      message = isAr
        ? `فاتورة الطلب${orderRef}\nالإجمالي:${totalLine}\nطريقة الدفع:${order.paymentMethod || '—'}`
        : `Invoice for order ${orderRef}\nTotal: ${totalLine}\nPayment method: ${order.paymentMethod || '—'}`;
    } else if (kind === 'payment') {
      message = [
        isAr ? `تفاصيل الدفع للطلب${orderRef}` : `Payment details for order ${orderRef}`,
        totalLine ? (isAr ? `الإجمالي:${totalLine}` : `Total: ${totalLine}`) : '',
        paidLine,
        remainingLine,
        bankLine,
      ]
        .filter(Boolean)
        .join('\n');
    } else {
      message = isAr
        ? `حالة طلبك${orderRef}:${statusLabel}`
        : `Your order ${orderRef} status: ${statusLabel}`;
    }

    const openedChatToast = () =>
      toast(isAr ? 'تم فتح المحادثة' : 'Opened chat', 'info');

    setWaSending(true);
    try {
      const res = await sendWhatsAppMessageApi(activeStore.id, {
        phone_number: order.customerPhone || customerPhoneDigits,
        customer_name: order.customerName,
        order_id: order.id,
        order_number: order.orderNumber,
        message_content: message,
        message_type:
          kind === 'invoice'
            ? 'Order Invoice'
            : kind === 'payment'
              ? 'Payment Details'
              : kind === 'status'
                ? 'Order Status'
                : 'Order Details',
        category: 'order',
        send_mode: 'api',
      });

      if (res?.direct_url || res?.is_direct_free) {
        const url =
          res.direct_url ||
          `https://wa.me/${customerPhoneDigits}?text=${encodeURIComponent(message)}`;
        window.open(url, '_blank', 'noopener,noreferrer');
        openedChatToast();
        return;
      }

      if (res?.success) {
        toast(isAr ? 'تم إرسال رسالة واتساب بنجاح' : 'WhatsApp message sent successfully', 'success');
        return;
      }

      // API returned without confirmed cloud send — open chat only
      openWhatsAppChat(order.customerPhone, message);
      openedChatToast();
    } catch (err: any) {
      const opened = openWhatsAppChat(order.customerPhone, message);
      if (opened) {
        openedChatToast();
      } else {
        toast(
          err?.message || (isAr ? 'تعذر إرسال الرسالة' : 'Failed to send message'),
          'error',
        );
      }
    } finally {
      setWaSending(false);
    }
  };

  const hasPaymentSummary =
    order.subtotal != null ||
    order.discountAmount != null ||
    order.shippingFee != null ||
    order.tax != null ||
    order.total != null ||
    order.amountPaid != null ||
    order.remainingBalance != null ||
    Boolean(order.bankAccountId);

  const orderItems = Array.isArray(order.items) ? order.items : [];

  // Cost / Estimated Profit — real product.cost_price only (never invent margin %).
  const productCostById = (() => {
    const map = new Map<string, number>();
    (currentProducts || []).forEach((p) => {
      if (!p?.id) return;
      if (typeof p.costPrice === 'number' && Number.isFinite(p.costPrice)) {
        map.set(String(p.id), Number(p.costPrice));
      }
    });
    return map;
  })();
  const lineCostFor = (item: (typeof orderItems)[number]): number | null => {
    const pid = item.productId || item.id;
    if (!pid) return null;
    const unit = productCostById.get(String(pid));
    if (typeof unit !== 'number') return null;
    return unit * (Number(item.quantity) || 0);
  };
  const itemsCostSum = (() => {
    let sum = 0;
    let matched = 0;
    for (let i = 0; i < orderItems.length; i++) {
      const c = lineCostFor(orderItems[i]);
      if (c === null) continue;
      sum += c;
      matched += 1;
    }
    return matched > 0 ? sum : null;
  })();
  const orderCost = (() => {
    const raw = order.cost as unknown;
    if (raw !== null && raw !== undefined && raw !== '') {
      const n = typeof raw === 'number' ? raw : Number(raw);
      if (Number.isFinite(n)) return n;
    }
    return itemsCostSum;
  })();
  const estimatedProfit =
    orderCost !== null && typeof order.total === 'number' && Number.isFinite(order.total)
      ? Math.round((Number(order.total) - orderCost) * 100) / 100
      : null;
  const canMarkShipped =
    order.status !== 'cancelled' &&
    order.status !== 'returned' &&
    order.status !== 'delivered' &&
    order.status !== 'completed';
  const showMarkPaid = !isOrderPaymentPaid(order) && !isCod;
  const showCodCollect =
    isCod &&
    (order.codStatus === 'not_cod' || !order.codStatus || order.codStatus === 'pending_collection');
  const showCodRemit = isCod && order.codStatus === 'collected_by_courier';
  const paymentTone = paymentStatusClass(order);

  return (
    <GlobalModal
      isOpen={isOpen}
      onClose={onClose}
      dir={isAr ? 'rtl' : 'ltr'}
      closeOnBackdrop
      aria-label={isAr ? `تفاصيل الطلب #${order.orderNumber}` : `Order Details #${order.orderNumber}`}
    >
      <div
        className="u-order-details-modal w-full max-w-5xl rounded-[1.35rem] border shadow-2xl flex flex-col max-h-[min(92vh,92dvh)]"
        style={{
          background: 'var(--surface, #fff)',
          color: 'var(--text, #0f172a)',
          borderColor: 'var(--border, #e2e8f0)',
          fontFamily: 'var(--font-ui, inherit)',
        }}
        data-order-details-modal="true"
      >
        {/* Fixed Header — design layout, Holst tokens */}
        <header
          className="u-odm-header px-4 sm:px-6 py-4 border-b shrink-0 relative z-30"
          style={{ borderColor: 'var(--border)', background: 'var(--surface, #fff)' }}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <div
                className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 border"
                style={{
                  background: 'color-mix(in srgb, var(--accent, #0d9488) 12%, transparent)',
                  color: 'var(--accent, #0d9488)',
                  borderColor: 'color-mix(in srgb, var(--accent, #0d9488) 22%, transparent)',
                }}
              >
                <ShoppingBag className="w-5 h-5" />
              </div>
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <h3 className="text-base sm:text-lg font-black tracking-tight" style={{ color: 'var(--text)' }}>
                    {isAr ? 'تفاصيل الطلب' : 'Order Details'} #{order.orderNumber}
                  </h3>
                  <span
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black border"
                    style={{
                      color: 'var(--accent, #0d9488)',
                      background: 'color-mix(in srgb, var(--accent, #0d9488) 12%, transparent)',
                      borderColor: 'color-mix(in srgb, var(--accent, #0d9488) 28%, transparent)',
                    }}
                  >
                    {isAr ? 'نشط' : 'Active'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs" style={{ color: 'var(--muted)' }}>
                  <span className="inline-flex items-center gap-1 font-semibold">
                    <Calendar className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                    <span className="font-mono">{order.date || '—'}</span>
                  </span>
                  <span className="font-bold" style={{ color: 'var(--text)' }}>
                    {getCustomerDisplayName(order.customerName, locale)}
                  </span>
                  {order.customerPhone ? (
                    <span className="font-mono" dir="ltr">
                      {order.customerPhone}
                    </span>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="u-odm-header-actions flex items-center gap-2 shrink-0 flex-wrap relative z-40">
              {onPrintInvoice ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onPrintInvoice(order);
                  }}
                  className="u-odm-btn relative z-40 min-h-10 px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-sm"
                  style={{
                    borderColor: 'var(--border)',
                    background: 'var(--surface, #fff)',
                    color: 'var(--text)',
                  }}
                >
                  <Printer className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                  <span className="hidden sm:inline">{isAr ? 'طباعة الفاتورة' : 'Print Invoice'}</span>
                </button>
              ) : null}

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  const number = (trackingNumber || order.trackingNumber || '').trim();
                  if (!number) {
                    toast(
                      isAr
                        ? 'أضف رقم التتبع قبل طباعة البوليصة'
                        : 'Add a tracking number before printing the label',
                      'error',
                    );
                    return;
                  }
                  setShowShippingLabel(true);
                }}
                className="u-odm-btn relative z-40 min-h-10 px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-sm"
                style={{
                  borderColor: 'var(--border)',
                  background: 'var(--surface, #fff)',
                  color: 'var(--text)',
                }}
                title={isAr ? 'طباعة بوليصة الشحن' : 'Print shipping label'}
              >
                <Truck className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                <span className="hidden sm:inline">{isAr ? 'بوليصة الشحن' : 'Shipping Label'}</span>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onClose();
                }}
                className="u-odm-btn relative z-40 w-10 h-10 rounded-xl border inline-flex items-center justify-center transition-colors cursor-pointer shadow-sm"
                style={{
                  borderColor: 'var(--border)',
                  background: 'var(--surface, #fff)',
                  color: 'var(--muted)',
                }}
                aria-label={isAr ? 'إغلاق' : 'Close'}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Scrollable body only */}
        <div className="u-odm-body p-4 sm:p-5 overflow-y-auto overflow-x-hidden overscroll-contain space-y-4 sm:space-y-5 text-sm flex-1 min-h-0 relative z-10">
          {/* 1. Connected fulfillment pipeline (design layout) */}
          {order.status !== 'cancelled' && order.status !== 'returned' ? (
            <section
              className="u-odm-card p-4 sm:p-5 rounded-2xl border"
              style={{ borderColor: 'var(--border)', background: 'var(--surface, #fff)' }}
            >
              <div className="mb-4 flex items-center justify-between gap-2">
                <span className="text-xs font-bold" style={{ color: 'var(--muted)' }}>
                  {isAr ? 'مراحل الطلب ومسار التجهيز' : 'Order Fulfillment Progression Pipeline'}
                </span>
                <span
                  className="text-[11px] font-black shrink-0 inline-flex items-center gap-1.5"
                  style={{ color: 'var(--portal-cta, var(--accent))' }}
                >
                  <Settings2 className={`w-3.5 h-3.5 ${isUpdatingStatus ? 'animate-spin' : ''}`} />
                  {localizeOrderStatus(order.status, locale)}
                  {currentStepIndex >= 0 && currentStepIndex < lifecycleSteps.length - 1 ? '…' : ''}
                </span>
              </div>

              <div className="flex items-start justify-between gap-1 sm:gap-2 overflow-x-auto pb-1">
                {lifecycleSteps.map((step, idx) => {
                  const isDone = currentStepIndex > idx;
                  const isCurrent = currentStepIndex === idx;
                  const StepIcon =
                    step.key === 'processing'
                      ? Settings2
                      : step.key === 'shipped' || step.key === 'out_for_delivery'
                        ? Truck
                        : step.key === 'delivered'
                          ? PackageCheck
                          : CheckCircle;
                  return (
                    <React.Fragment key={step.key}>
                      <button
                        type="button"
                        disabled={isUpdatingStatus}
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleStepTransition(step.key);
                        }}
                        className="u-odm-btn flex flex-col items-center gap-2 min-w-[4.5rem] sm:min-w-[5.5rem] relative z-10 disabled:opacity-60"
                      >
                        <span
                          className="w-10 h-10 rounded-full inline-flex items-center justify-center border-2 shadow-sm transition-all"
                          style={
                            isCurrent
                              ? {
                                  background: 'var(--portal-cta, #0f172a)',
                                  borderColor: 'var(--portal-cta, #0f172a)',
                                  color: '#fff',
                                  boxShadow: '0 0 0 4px color-mix(in srgb, var(--portal-cta, #0f172a) 22%, transparent)',
                                }
                              : isDone
                                ? {
                                    background: 'color-mix(in srgb, var(--accent, #0d9488) 14%, #fff)',
                                    borderColor: 'var(--accent, #0d9488)',
                                    color: 'var(--accent, #0d9488)',
                                  }
                                : {
                                    background: 'var(--surface, #fff)',
                                    borderColor: 'var(--border)',
                                    color: 'var(--muted)',
                                  }
                          }
                        >
                          {isDone && !isCurrent ? (
                            <CheckCircle className="w-4 h-4" />
                          ) : (
                            <StepIcon className="w-4 h-4" />
                          )}
                        </span>
                        <span
                          className="text-[10px] sm:text-[11px] font-bold text-center leading-tight max-w-[5.5rem]"
                          style={{ color: isCurrent ? 'var(--text)' : 'var(--muted)' }}
                        >
                          {isAr ? step.labelAr : step.labelEn}
                        </span>
                      </button>
                      {idx < lifecycleSteps.length - 1 ? (
                        <div
                          className="flex-1 h-0.5 mt-5 min-w-[0.75rem] rounded-full"
                          style={{
                            background:
                              currentStepIndex > idx
                                ? 'var(--accent, #0d9488)'
                                : 'var(--border, #e2e8f0)',
                          }}
                          aria-hidden
                        />
                      ) : null}
                    </React.Fragment>
                  );
                })}
              </div>
            </section>
          ) : (
            <section
              className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${
                order.status === 'returned'
                  ? 'bg-purple-50 border-purple-200 text-purple-900'
                  : 'bg-rose-50 border-rose-200 text-rose-900'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <AlertTriangle className="w-5 h-5 shrink-0" />
                <div className="min-w-0">
                  <h4 className="text-xs font-black">
                    {order.status === 'returned'
                      ? isAr
                        ? 'تم إرجاع هذا الطلب واسترداد قيمته'
                        : 'Order Returned & Refunded'
                      : isAr
                        ? 'هذا الطلب ملغي'
                        : 'This Order is Cancelled'}
                  </h4>
                  <p className="text-[11px] opacity-80 mt-0.5">
                    {order.returnReason || order.cancelReason
                      ? `"${order.returnReason || order.cancelReason}"`
                      : isAr
                        ? 'تمت التسوية وإعادة كميات المنتجات إلى المخزون تلقائياً.'
                        : 'Settled and inventory quantities restored to store catalog.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  void handleStepTransition('processing');
                }}
                className="u-odm-btn px-3 py-2 rounded-xl border text-xs font-bold relative z-10"
                style={{ background: 'var(--surface)', color: 'var(--text)', borderColor: 'var(--border)' }}
              >
                {isAr ? 'إعادة تنشيط الطلب' : 'Reactivate Order'}
              </button>
            </section>
          )}

          {/* 3 info cards — design layout */}
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              {
                key: 'pay',
                label: isAr ? 'حالة الدفع' : 'Payment Status',
                value: localizePaymentStatus(
                  order.paymentStatus || (isOrderPaymentPaid(order) ? 'Paid' : 'Pending'),
                  locale,
                ),
                valueClass: paymentTone,
                Icon: Wallet,
                accent: 'var(--accent, #0d9488)',
              },
              {
                key: 'method',
                label: isAr ? 'طريقة الدفع' : 'Payment Method',
                value: order.paymentMethod
                  ? localizePaymentMethod(order.paymentMethod, locale)
                  : isAr
                    ? 'غير محدد'
                    : 'Not set',
                valueClass: '',
                Icon: CreditCard,
                accent: 'var(--portal-cta, #0f172a)',
              },
              {
                key: 'source',
                label: isAr ? 'مصدر الطلب' : 'Order Source',
                value: order.source
                  ? localizeSalesChannel(order.source, locale)
                  : isAr
                    ? 'غير محدد'
                    : 'Not set',
                valueClass: '',
                Icon: ShoppingBag,
                accent: 'var(--accent, #0d9488)',
              },
            ].map((card) => (
              <div
                key={card.key}
                className="u-odm-card rounded-2xl border bg-white px-3.5 py-3 flex items-center gap-3 shadow-sm"
                style={{
                  borderColor: 'var(--border)',
                  borderInlineStartWidth: 4,
                  borderInlineStartColor: card.accent,
                }}
              >
                <span
                  className="w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0"
                  style={{
                    background: `color-mix(in srgb, ${card.accent} 12%, transparent)`,
                    color: card.accent,
                  }}
                >
                  <card.Icon className="w-4 h-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] font-bold uppercase tracking-wide" style={{ color: 'var(--muted)' }}>
                    {card.label}
                  </div>
                  <div className={`text-sm font-black truncate ${card.valueClass}`} style={!card.valueClass ? { color: 'var(--text)' } : undefined}>
                    {card.value}
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 shrink-0 opacity-40 rtl:rotate-180" style={{ color: 'var(--muted)' }} />
              </div>
            ))}
          </section>

          {/* Order actions — design row, Holst CTA */}
          <section className="u-odm-actions flex flex-wrap items-center gap-2 relative z-20">
            {canMarkShipped ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsEditingTracking(true);
                }}
                className="u-odm-btn unity-btn-primary min-h-11 px-4 py-2.5 rounded-xl text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors shadow-sm relative z-20"
                style={{ background: 'var(--portal-cta, #0f172a)' }}
              >
                <Truck className="w-3.5 h-3.5 shrink-0" />
                <span>{isAr ? 'شحن الطلب' : 'Mark Shipped'}</span>
              </button>
            ) : null}

            {(order.status === 'shipped' || order.status === 'out_for_delivery') && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  void handleStepTransition('delivered');
                }}
                className="u-odm-btn min-h-11 px-4 py-2.5 rounded-xl text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors shadow-sm relative z-20"
                style={{ background: 'var(--accent, #0d9488)' }}
              >
                <CheckCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{isAr ? 'تأكيد التوصيل' : 'Mark Delivered'}</span>
              </button>
            )}

            {showMarkPaid ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  void handleMarkPaymentPaid();
                }}
                className="u-odm-btn min-h-11 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors shadow-sm relative z-20"
              >
                <CreditCard className="w-3.5 h-3.5 shrink-0" />
                <span>{isAr ? 'تأكيد الدفع' : 'Mark Paid'}</span>
              </button>
            ) : null}

            {showCodCollect ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  void handleCodStatusUpdate('collected_by_courier');
                }}
                className="u-odm-btn min-h-11 px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors shadow-sm relative z-20"
              >
                <Banknote className="w-3.5 h-3.5 shrink-0" />
                <span>{isAr ? 'تأكيد الاستلام' : 'Mark Collected'}</span>
              </button>
            ) : null}

            {showCodRemit ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  void handleCodStatusUpdate('remitted_to_bank');
                }}
                className="u-odm-btn min-h-11 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors shadow-sm relative z-20"
              >
                <Banknote className="w-3.5 h-3.5 shrink-0" />
                <span>{isAr ? 'تأكيد الإيداع' : 'Mark Remitted'}</span>
              </button>
            ) : null}

            {order.status !== 'returned' && order.status !== 'cancelled' ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowReturnsModal(true);
                }}
                className="u-odm-btn min-h-11 px-4 py-2.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-colors relative z-20"
                style={{
                  borderColor: 'var(--border)',
                  background: 'var(--surface, #fff)',
                  color: 'var(--text)',
                }}
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span>{isAr ? 'إرجاع / استرداد' : 'Return / Refund'}</span>
              </button>
            ) : null}

            {onEditOrder ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onEditOrder(order);
                }}
                className="u-odm-btn min-h-11 px-4 py-2.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-colors relative z-20"
                style={{
                  borderColor: 'var(--border)',
                  background: 'var(--surface, #fff)',
                  color: 'var(--text)',
                }}
              >
                <Edit className="w-3.5 h-3.5 shrink-0" />
                <span>{isAr ? 'تعديل الطلب' : 'Edit Order'}</span>
              </button>
            ) : null}
          </section>

          {/* Update Order Status — open on hover (desktop); tap header on touch */}
          <section
            className="u-odm-card rounded-2xl border overflow-hidden relative z-10"
            style={{ borderColor: 'var(--border)', background: 'var(--surface, #fff)' }}
            onMouseEnter={() => setShowFullStatusPicker(true)}
            onMouseLeave={() => setShowFullStatusPicker(false)}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                // Touch / keyboard: toggle. Desktop mainly uses hover.
                setShowFullStatusPicker((v) => !v);
              }}
              className="u-odm-btn w-full flex items-center justify-between gap-2 px-4 py-3.5 text-start transition-colors relative z-10"
              style={{ borderBottom: showFullStatusPicker ? '1px solid var(--border)' : undefined }}
              aria-expanded={showFullStatusPicker}
            >
              <div className="flex items-center gap-2 min-w-0">
                <RefreshCw className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
                    {isAr ? 'تحديث حالة الطلب' : 'Update Order Status'}
                  </div>
                  <div className="text-xs font-black truncate" style={{ color: '#0f172a' }}>
                    {localizeOrderStatus(order.status, locale)}
                  </div>
                </div>
              </div>
              {showFullStatusPicker ? (
                <ChevronUp className="w-4 h-4 shrink-0" style={{ color: 'var(--muted)' }} />
              ) : (
                <ChevronDown className="w-4 h-4 shrink-0" style={{ color: 'var(--muted)' }} />
              )}
            </button>
            {showFullStatusPicker ? (
              <div className="p-3 sm:p-4 grid grid-cols-1 lg:grid-cols-[1fr_220px] gap-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {ORDER_STATUS_CATALOG.map((opt) => {
                    const selected = String(order.status || '') === opt.value;
                    const Icon = statusCatalogIcon(opt.value);
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        disabled={isUpdatingStatus || selected}
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleStepTransition(opt.value as OrderStatus);
                        }}
                        className="u-odm-btn w-full text-start px-3 py-2.5 rounded-xl flex items-center gap-2.5 text-xs font-semibold transition-colors disabled:opacity-100 relative z-10 border"
                        style={
                          selected
                            ? {
                                borderColor: '#0f172a',
                                background: '#f1f5f9',
                                color: '#0f172a',
                                boxShadow: '0 0 0 1px rgba(15, 23, 42, 0.2)',
                              }
                            : {
                                borderColor: 'transparent',
                                color: '#0f172a',
                              }
                        }
                      >
                        <span
                          className="w-8 h-8 rounded-lg inline-flex items-center justify-center shrink-0"
                          style={{
                            background: selected
                              ? 'color-mix(in srgb, var(--portal-cta, var(--accent)) 16%, transparent)'
                              : 'color-mix(in srgb, var(--muted) 12%, transparent)',
                            color: selected ? 'var(--portal-cta, var(--accent))' : 'var(--muted)',
                          }}
                        >
                          <Icon className="w-3.5 h-3.5" />
                        </span>
                        <span
                          className={`w-2.5 h-2.5 rounded-full shrink-0 border ${
                            selected ? '' : 'bg-transparent'
                          }`}
                          style={
                            selected
                              ? {
                                  background: 'var(--portal-cta, var(--accent))',
                                  borderColor: 'var(--portal-cta, var(--accent))',
                                }
                              : { borderColor: 'var(--border)' }
                          }
                        />
                        <span className="truncate flex-1">{catalogLabel(opt, isAr)}</span>
                      </button>
                    );
                  })}
                </div>

                <div
                  className="rounded-2xl border p-4 flex flex-col items-center justify-center text-center gap-2 min-h-[180px]"
                  style={{
                    borderColor: 'var(--border)',
                    background: 'color-mix(in srgb, var(--accent, #0d9488) 6%, var(--surface, #fff))',
                  }}
                >
                  <div
                    className="w-16 h-16 rounded-2xl inline-flex items-center justify-center"
                    style={{
                      background: 'color-mix(in srgb, var(--portal-cta, var(--accent)) 14%, transparent)',
                      color: 'var(--portal-cta, var(--accent))',
                    }}
                  >
                    <Package className="w-8 h-8" />
                  </div>
                  <div className="text-sm font-black" style={{ color: 'var(--text)' }}>
                    {isAr
                      ? `الطلب حالياً: ${localizeOrderStatus(order.status, locale)}`
                      : `Order is Currently ${localizeOrderStatus(order.status, locale)}`}
                  </div>
                  <p className="text-[11px] leading-relaxed" style={{ color: 'var(--muted)' }}>
                    {isAr
                      ? 'يرجى الانتظار أثناء تجهيز هذا الطلب.'
                      : 'Please wait while we fulfill this order.'}
                  </p>
                  <div className="flex items-center gap-1.5 pt-1">
                    {lifecycleSteps.map((s, i) => (
                      <span
                        key={s.key}
                        className="w-1.5 h-1.5 rounded-full"
                        style={{
                          background:
                            i === Math.max(0, currentStepIndex)
                              ? 'var(--portal-cta, var(--accent))'
                              : 'var(--border)',
                        }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            ) : null}
          </section>

          {/* 3. Courier & Tracking Inline Editor */}
          {isEditingTracking && (
            <div className="p-4 rounded-2xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-black text-blue-950 dark:text-blue-200 flex items-center gap-1.5">
                  <Truck className="w-4 h-4 text-blue-600" />
                  <span>{isAr ? 'بيانات شركة الشحن ورقم التتبع' : 'Shipping Carrier & Tracking Number'}</span>
                </h4>
                <button
                  type="button"
                  onClick={() => setIsEditingTracking(false)}
                  className="text-xs text-slate-400 hover:text-slate-600"
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {isAr ? 'شركة الشحن' : 'Carrier'}
                  </label>
                  <select
                    value={courierName}
                    onChange={(e) => setCourierName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white font-bold outline-hidden"
                  >
                    <option value="">{isAr ? 'غير محدد' : 'Not set'}</option>
                    <option value="Free Shipping">{isAr ? 'شحن مجاني' : 'Free Shipping'}</option>
                    <option value="J&T Express">{isAr ? 'جي اند تي اكسبريس' : 'J&T Express'}</option>
                    <option value="DHL Express">{isAr ? 'DHL Express' : 'DHL Express'}</option>
                    <option value="Aymakan">{isAr ? 'أي مكان' : 'Aymakan'}</option>
                    <option value="SMSA">{isAr ? 'سمسا' : 'SMSA'}</option>
                    <option value="Aramex">{isAr ? 'أرامكس' : 'Aramex'}</option>
                    <option value="Redbox">{isAr ? 'ريدبوكس' : 'Redbox'}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {commerceTerm('trackingNumber', isAr)}
                  </label>
                  <input
                    type="text"
                    value={trackingNumber}
                    onChange={(e) => setTrackingNumber(e.target.value)}
                    placeholder="e.g. 29384756201"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white font-mono font-bold outline-hidden"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={handleSaveTracking}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-all shadow-xs"
                >
                  {isAr ? 'حفظ وتحديث التتبع' : 'Save & Update Tracking'}
                </button>
              </div>
            </div>
          )}

          {/* 4. COD Ledger Tracking Box (if COD) */}
          {isCod && (
            <div className="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/50 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <Banknote className="w-4 h-4 text-amber-600" />
                  <span className="text-xs font-black text-amber-950 dark:text-amber-200">
                    {isAr ? 'حالة تحصيل الدفع عند الاستلام' : 'Cash on Delivery Status'}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-200 text-amber-900">
                    {order.codStatus || 'pending_collection'}
                  </span>
                </div>

                <div className="text-xs font-black tabular-nums text-slate-900 dark:text-white">
                  {order.total} {currencyLabel}
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap pt-1 relative z-10">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void handleCodStatusUpdate('collected_by_courier');
                  }}
                  className="u-odm-btn px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold transition-all relative z-10"
                >
                  {isAr ? 'تم استلام الكاش من شركة الشحن' : 'Mark Collected by Courier'}
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void handleCodStatusUpdate('remitted_to_bank');
                  }}
                  className="u-odm-btn px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition-all relative z-10"
                >
                  {isAr ? 'تم الإيداع بالحساب البنكي' : 'Mark Remitted to Bank'}
                </button>

                {order.codRemittedAt && (
                  <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" />
                    <span>{isAr ? 'تمت التسوية البنكية بنجاح' : 'Bank reconciled'}</span>
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Ordered Items */}
          <section className="u-odm-card rounded-2xl border border-slate-200 bg-white overflow-hidden">
            <div className="px-3 sm:px-4 py-3 border-b border-slate-100 flex items-center gap-1.5">
              <Package className="w-3.5 h-3.5 text-teal-600 shrink-0" />
              <h4 className="text-xs font-black text-slate-900">
                {isAr ? 'المنتجات المطلوبة' : 'Ordered Items'}
              </h4>
              <span className="text-slate-400 text-[11px] font-bold">({orderItems.length})</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-start min-w-[620px]">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2.5 px-3 font-bold text-start">{isAr ? 'المنتج' : 'Product'}</th>
                    <th className="py-2.5 px-3 font-bold text-start">{isAr ? 'رمز المنتج' : 'SKU'}</th>
                    <th className="py-2.5 px-3 font-bold text-center">{isAr ? 'الكمية' : 'Qty'}</th>
                    <th className="py-2.5 px-3 font-bold text-end">{isAr ? 'سعر الوحدة' : 'Unit Price'}</th>
                    <th className="py-2.5 px-3 font-bold text-end">{commerceTerm('costPrice', isAr)}</th>
                    <th className="py-2.5 px-3 font-bold text-end">{isAr ? 'الإجمالي' : 'Total'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {orderItems.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 px-3 text-center text-slate-500 font-semibold">
                        {isAr ? 'لا توجد سجلات' : 'No records found'}
                      </td>
                    </tr>
                  ) : (
                    orderItems.map((item, idx) => {
                      const pid = item.productId || item.id;
                      const unitCost =
                        pid && productCostById.has(String(pid))
                          ? productCostById.get(String(pid))
                          : null;
                      const lineCost = lineCostFor(item);
                      return (
                      <tr key={item.id || idx} className="hover:bg-slate-50/80">
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            {(() => {
                              const src = resolveOrderProductImage(currentProducts, item, undefined, activeStore?.id);
                              const label = resolveOrderProductName(currentProducts, item, locale) || item.name || '—';
                              return (
                                <>
                                  {src ? (
                                    <img
                                      src={src}
                                      alt={label}
                                      className="w-12 h-12 rounded-xl object-contain border border-slate-200 shrink-0 bg-white p-0.5"
                                      onError={(e) => {
                                        e.currentTarget.style.display = 'none';
                                      }}
                                    />
                                  ) : (
                                    <div className="w-12 h-12 rounded-xl border border-slate-200 bg-slate-50 text-slate-400 flex items-center justify-center shrink-0">
                                      <Package className="w-4 h-4" />
                                    </div>
                                  )}
                                  <div className="min-w-0">
                                    <div className="font-bold text-slate-900 leading-snug break-words">
                                      {label}
                                    </div>
                                  </div>
                                </>
                              );
                            })()}
                          </div>
                        </td>
                        <td className="py-3 px-3 font-mono text-[11px] text-slate-500">
                          {item.sku || '—'}
                        </td>
                        <td className="py-3 px-3 text-center font-bold tabular-nums">
                          {item.quantity || 1}
                        </td>
                        <td className="py-3 px-3 text-end font-bold tabular-nums whitespace-nowrap">
                          {item.price} {currencyLabel}
                        </td>
                        <td className="py-3 px-3 text-end font-bold tabular-nums whitespace-nowrap text-slate-600">
                          {unitCost != null
                            ? `${unitCost} ${currencyLabel}`
                            : '—'}
                          {lineCost != null && (item.quantity || 1) > 1 ? (
                            <div className="text-[10px] font-semibold text-slate-400">
                              = {lineCost} {currencyLabel}
                            </div>
                          ) : null}
                        </td>
                        <td className="py-3 px-3 text-end font-black tabular-nums text-slate-900 whitespace-nowrap">
                          {item.total ?? (Number(item.price) || 0) * (item.quantity || 1)} {currencyLabel}
                        </td>
                      </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="p-3 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-end gap-2 sm:gap-6">
              <div className="text-xs text-slate-600 font-semibold flex items-center justify-between sm:justify-end gap-2">
                <span>{commerceTerm('costPrice', isAr)}:</span>
                <strong className="text-slate-800 tabular-nums">
                  {orderCost != null ? `${orderCost} ${currencyLabel}` : '—'}
                </strong>
              </div>
              <div className="text-xs text-slate-600 font-semibold flex items-center justify-between sm:justify-end gap-2">
                <span>{commerceTerm('estimatedProfit', isAr)}:</span>
                <strong
                  className={`tabular-nums ${
                    !paymentPrivacyVisible
                      ? 'text-slate-500'
                      : estimatedProfit != null && estimatedProfit >= 0
                        ? 'text-emerald-700'
                        : 'text-slate-800'
                  }`}
                >
                  {!paymentPrivacyVisible
                    ? '••••'
                    : estimatedProfit != null
                      ? `${estimatedProfit} ${currencyLabel}`
                      : '—'}
                </strong>
              </div>
              <div className="text-xs text-slate-600 font-semibold flex items-center justify-between sm:justify-end gap-2">
                <span>{isAr ? 'الإجمالي النهائي:' : 'Grand Total:'}</span>
                <strong className="text-slate-900 text-sm font-black tabular-nums">
                  {order.total != null ? `${order.total} ${currencyLabel}` : '—'}
                </strong>
              </div>
            </div>
          </section>

          {/* Payment Summary */}
          {(hasPaymentSummary || order.paymentMethod || order.paymentStatus || order.source) && (
            <section className="u-odm-card rounded-2xl border border-amber-100 bg-amber-50/40 overflow-hidden">
              <div className="px-3 sm:px-4 py-3 border-b border-amber-100/80 flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                  <CreditCard className="w-3.5 h-3.5 text-teal-600" />
                  <span>{commerceTerm('paymentSummary', isAr)}</span>
                </h4>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black border border-slate-200 bg-white ${paymentTone}`}
                >
                  {isOrderPaymentPaid(order) ? <CheckCircle className="w-3 h-3" /> : null}
                  {localizePaymentStatus(
                    order.paymentStatus || (isOrderPaymentPaid(order) ? 'Paid' : 'Pending'),
                    locale,
                  )}
                </span>
              </div>

              <div className="p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-3 gap-x-6 gap-y-3 text-xs">
                <div className="space-y-2">
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-500 font-semibold">{isAr ? 'حالة الدفع' : 'Payment Status'}</span>
                    <span className={`font-black ${paymentTone}`}>
                      {localizePaymentStatus(
                        order.paymentStatus || (isOrderPaymentPaid(order) ? 'Paid' : 'Pending'),
                        locale,
                      )}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-500 font-semibold">{isAr ? 'طريقة الدفع' : 'Payment Method'}</span>
                    <span className="font-bold text-end text-slate-900">
                      {order.paymentMethod
                        ? localizePaymentMethod(order.paymentMethod, locale)
                        : isAr
                          ? 'غير محدد'
                          : 'Not set'}
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-500 font-semibold">
                      {isAr ? 'رسوم الشحن' : 'Shipping Charges'}
                    </span>
                    <span className="font-bold tabular-nums text-slate-900">
                      {order.shippingFee != null ? `${order.shippingFee} ${currencyLabel}` : `0 ${currencyLabel}`}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-500 font-semibold">{commerceTerm('amountPaid', isAr)}</span>
                    <span className="font-bold tabular-nums text-emerald-600">
                      {displayAmountPaid != null ? `${displayAmountPaid} ${currencyLabel}` : `0 ${currencyLabel}`}
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-500 font-semibold">{isAr ? 'مصدر الطلب' : 'Order Source'}</span>
                    <span className="font-bold text-end text-slate-900">
                      {order.source
                        ? localizeSalesChannel(order.source, locale)
                        : isAr
                          ? 'غير محدد'
                          : 'Not set'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-500 font-semibold">{isAr ? 'الإجمالي النهائي' : 'Grand Total'}</span>
                    <span className="font-black tabular-nums text-slate-900 text-sm">
                      {order.total != null ? `${order.total} ${currencyLabel}` : '—'}
                    </span>
                  </div>
                </div>

                {order.subtotal != null && (
                  <div className="flex justify-between gap-3 sm:col-span-3 border-t border-amber-100/80 pt-2">
                    <span className="text-slate-500">{commerceTerm('subtotal', isAr)}</span>
                    <span className="font-bold tabular-nums">{order.subtotal} {currencyLabel}</span>
                  </div>
                )}
                {order.discountAmount != null && (
                  <div className="flex justify-between gap-3 sm:col-span-3">
                    <span className="text-slate-500">{commerceTerm('discount', isAr)}</span>
                    <span className="font-bold tabular-nums">{order.discountAmount} {currencyLabel}</span>
                  </div>
                )}
                {order.tax != null && (
                  <div className="flex justify-between gap-3 sm:col-span-3">
                    <span className="text-slate-500">{commerceTerm('taxVat', isAr)}</span>
                    <span className="font-bold tabular-nums">{order.tax} {currencyLabel}</span>
                  </div>
                )}
                <div className="flex justify-between gap-3 sm:col-span-3">
                  <span className="text-slate-500">{commerceTerm('costPrice', isAr)}</span>
                  <span className="font-bold tabular-nums text-slate-800">
                    {orderCost != null ? `${orderCost} ${currencyLabel}` : '—'}
                  </span>
                </div>
                <div className="flex justify-between gap-3 sm:col-span-3">
                  <span className="text-slate-500">{commerceTerm('estimatedProfit', isAr)}</span>
                  <span
                    className={`font-bold tabular-nums ${
                      !paymentPrivacyVisible
                        ? 'text-slate-500'
                        : estimatedProfit != null && estimatedProfit >= 0
                          ? 'text-emerald-600'
                          : 'text-slate-800'
                    }`}
                  >
                    {!paymentPrivacyVisible
                      ? '••••'
                      : estimatedProfit != null
                        ? `${estimatedProfit} ${currencyLabel}`
                        : '—'}
                  </span>
                </div>
                {order.remainingBalance != null && (
                  <div className="flex justify-between gap-3 sm:col-span-3">
                    <span className="text-slate-500">{commerceTerm('remainingBalance', isAr)}</span>
                    <span className="font-bold tabular-nums text-amber-600">
                      {order.remainingBalance} {currencyLabel}
                    </span>
                  </div>
                )}
                {(order.bankAccountId || bankAccount) && (
                  <div className="sm:col-span-3 rounded-xl border border-teal-200/70 bg-white/80 p-3 space-y-1.5">
                    <p className="text-[11px] font-black text-teal-800">
                      {isAr ? 'تفاصيل التحويل البنكي' : 'Bank transfer details'}
                    </p>
                    {bankAccount ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-xs text-slate-700">
                        <span className="font-semibold">{isAr ? 'البنك' : 'Bank'}</span>
                        <span className="font-bold sm:text-end break-words">
                          {(isAr && bankAccount.bank_name_ar) || bankAccount.bank_name}
                        </span>
                        <span className="font-semibold">{isAr ? 'اسم الحساب' : 'Account title'}</span>
                        <span className="font-bold sm:text-end break-words">
                          {(isAr && bankAccount.account_title_ar) || bankAccount.account_title}
                        </span>
                        <span className="font-semibold">IBAN</span>
                        <span className="font-mono font-bold sm:text-end break-all" dir="ltr">
                          {bankAccount.iban}
                        </span>
                        {bankAccount.account_number ? (
                          <>
                            <span className="font-semibold">
                              {isAr ? 'رقم الحساب' : 'Account number'}
                            </span>
                            <span className="font-mono font-bold sm:text-end" dir="ltr">
                              {bankAccount.account_number}
                            </span>
                          </>
                        ) : null}
                      </div>
                    ) : (
                      <p className="font-mono text-[11px] font-bold break-all">{order.bankAccountId}</p>
                    )}
                  </div>
                )}
                {order.paymentPlan && (
                  <div className="flex justify-between gap-3 sm:col-span-3">
                    <span className="text-slate-500">{isAr ? 'خطة الدفع' : 'Payment Plan'}</span>
                    <span className="font-bold">
                      {order.paymentPlan === 'full'
                        ? commerceTerm('fullPayment', isAr)
                        : order.paymentPlan === 'partial'
                          ? commerceTerm('partialPayment', isAr)
                          : order.paymentPlan === 'installment'
                            ? commerceTerm('installmentPayment', isAr)
                            : order.paymentPlan}
                    </span>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Installment Schedule — real API only */}
          {(isInstallmentPlan || installments.length > 0 || (isInstallmentPlan && installmentsLoading) || (isInstallmentPlan && installmentsError)) && (
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h4 className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                  <CreditCard className="w-3.5 h-3.5 text-teal-600" />
                  <span>{commerceTerm('installmentSchedule', isAr)}</span>
                </h4>
                {canGenerateInstallments && (
                  <div className="flex items-center gap-2">
                    <label className="text-[11px] font-bold text-slate-500">
                      {isAr ? 'عدد الأقساط' : 'Installments'}
                    </label>
                    <select
                      value={installmentCount}
                      onChange={(e) => setInstallmentCount(Number(e.target.value) === 4 ? 4 : 3)}
                      className="px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-bold"
                    >
                      <option value={3}>3</option>
                      <option value={4}>4</option>
                    </select>
                    <button
                      type="button"
                      disabled={generatingInstallments}
                      onClick={() => void handleGenerateInstallments()}
                      className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-[11px] font-bold transition-all"
                    >
                      {generatingInstallments
                        ? isAr
                          ? 'جاري الإنشاء...'
                          : 'Generating...'
                        : isAr
                          ? 'إنشاء الأقساط'
                          : 'Generate installments'}
                    </button>
                  </div>
                )}
              </div>

              <div className="text-[11px] text-slate-500 flex flex-wrap gap-3">
                <span>{commerceTerm('dueDates', isAr)}</span>
                <span>·</span>
                <span>{commerceTerm('paymentHistory', isAr)}</span>
              </div>

              {installmentsLoading ? (
                <p className="text-xs text-slate-500 py-3 text-center">
                  {isAr ? 'جاري التحميل...' : 'Loading...'}
                </p>
              ) : installmentsError ? (
                <p className="text-xs text-rose-600 dark:text-rose-400 py-2">{installmentsError}</p>
              ) : installments.length === 0 ? (
                <p className="text-xs text-slate-500 py-3 text-center">
                  {isAr ? 'لا توجد سجلات' : 'No records found'}
                </p>
              ) : (
                <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                  <table className="w-full text-xs text-start">
                    <thead className="bg-slate-100/80 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-slate-500">
                      <tr>
                        <th className="py-2 px-3 font-bold text-start">#</th>
                        <th className="py-2 px-3 font-bold text-end">{commerceTerm('total', isAr)}</th>
                        <th className="py-2 px-3 font-bold text-start">{commerceTerm('dueDates', isAr)}</th>
                        <th className="py-2 px-3 font-bold text-start">
                          {isAr ? 'الحالة' : 'Status'}
                        </th>
                        <th className="py-2 px-3 font-bold text-end">
                          {isAr ? 'إجراء' : 'Action'}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                      {installments.map((row) => {
                        const statusKey = String(row.status || '').toLowerCase();
                        const isPaid = statusKey === 'paid' || statusKey === 'completed' || Boolean(row.paid_at);
                        return (
                          <tr key={row.id}>
                            <td className="py-2.5 px-3 font-bold tabular-nums">
                              {row.installment_number}
                            </td>
                            <td className="py-2.5 px-3 text-end font-bold tabular-nums">
                              {row.amount} {currencyLabel}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-[11px]">
                              {row.due_date || '—'}
                            </td>
                            <td className="py-2.5 px-3">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                                  isPaid
                                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                                    : 'bg-amber-100 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200'
                                }`}
                              >
                                {localizeInstallmentStatus(row.status, isAr)}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-end">
                              {!isPaid ? (
                                <button
                                  type="button"
                                  disabled={recordingInstallmentId === row.id}
                                  onClick={() => void handleRecordInstallmentPayment(row)}
                                  className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-[10px] font-bold"
                                >
                                  {recordingInstallmentId === row.id
                                    ? isAr
                                      ? 'جاري التسجيل...'
                                      : 'Recording...'
                                    : isAr
                                      ? 'تسجيل دفعة'
                                      : 'Record payment'}
                                </button>
                              ) : (
                                <span className="text-[10px] text-slate-400">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* WhatsApp actions — real API / chat open only (never fake sent) */}
          {customerPhoneDigits ? (
            <section className="u-odm-card rounded-2xl border border-emerald-100 bg-emerald-50/50 overflow-hidden">
              <div className="px-3 sm:px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <h4 className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                    <MessageCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>{isAr ? 'إجراءات واتساب' : 'WhatsApp Actions'}</span>
                  </h4>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {isAr
                      ? 'إرسال رسائل للعميل عبر واتساب'
                      : 'Send messages to customer via WhatsApp'}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 relative z-10">
                  {(
                    [
                      { kind: 'order' as const, Icon: Send, label: isAr ? 'إرسال الطلب' : 'Send Order' },
                      {
                        kind: 'invoice' as const,
                        Icon: FileText,
                        label: commerceTerm('sendInvoice', isAr),
                      },
                      {
                        kind: 'payment' as const,
                        Icon: CreditCard,
                        label: isAr ? 'إرسال تفاصيل الدفع' : 'Send Payment Details',
                      },
                      {
                        kind: 'status' as const,
                        Icon: CheckCircle,
                        label: isAr ? 'إرسال الحالة' : 'Send Status',
                      },
                    ] as const
                  ).map((btn) => (
                    <button
                      key={btn.kind}
                      type="button"
                      disabled={waSending}
                      onClick={(e) => {
                        e.stopPropagation();
                        void openWaAction(btn.kind);
                      }}
                      className="u-odm-btn min-h-9 px-3 py-2 rounded-xl disabled:opacity-60 text-white text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors shadow-sm relative z-10"
                      style={{ background: 'var(--portal-cta, #0f172a)' }}
                    >
                      <btn.Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{btn.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </section>
          ) : null}

          {/* 6. Customer & Delivery Address Card */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60 space-y-2">
              <h5 className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-teal-600" />
                <span>{isAr ? 'بيانات العميل' : 'Customer Info'}</span>
              </h5>
              <div className="text-xs space-y-1">
                <div className="font-bold text-slate-900 dark:text-white">{getCustomerDisplayName(order.customerName, locale)}</div>
                <div className="text-slate-500 font-mono">{order.customerPhone}</div>
                {order.customerEmail && <div className="text-slate-400">{order.customerEmail}</div>}
                {customerPhoneDigits ? (
                  <div className="pt-2">
                    <button
                      type="button"
                      disabled={waSending}
                      onClick={() => void openWaAction('order')}
                      className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-600 hover:underline cursor-pointer disabled:opacity-60"
                    >
                      <span>{isAr ? 'مراسلة عبر واتساب' : 'Chat via WhatsApp'}</span>
                      <ExternalLink className="w-3 h-3" />
                    </button>
                  </div>
                ) : null}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60 space-y-2">
              <h5 className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-teal-600" />
                <span>{isAr ? 'عنوان التوصيل' : 'Delivery Address'}</span>
              </h5>
              <div className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                {localizeOrderPlaceText(order.deliveryLocation || order.shippingAddress, locale) ||
                  getLocalizedAddress(order.deliveryLocation || order.shippingAddress, locale) ||
                  (isAr ? 'العنوان غير محفوظ' : 'Address not saved')}
              </div>
              <div className="text-[11px] text-slate-400 pt-1">
                {order.deliveryMode === 'own_delivery'
                  ? commerceTerm('ownDelivery', isAr)
                  : order.deliveryMode === 'shipping_company'
                    ? commerceTerm('shippingCompany', isAr)
                    : isAr
                      ? 'شركة الشحن:'
                      : 'Carrier:'}{' '}
                <strong className="text-slate-700 dark:text-slate-200">
                  {order.shippingCompany || (order.driverId ? order.driverId : '—')}
                </strong>
                {order.trackingNumber && (
                  <span className="ms-2 font-mono text-teal-600">({order.trackingNumber})</span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Fixed Footer */}
        <footer
          className="u-odm-footer px-4 sm:px-6 py-3.5 border-t flex items-center justify-between gap-3 shrink-0 relative z-30"
          style={{ borderColor: 'var(--border)', background: 'var(--surface, #fff)' }}
        >
          <div className="text-xs min-w-0 truncate" style={{ color: 'var(--muted)' }}>
            <span
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border"
              style={{
                background: 'color-mix(in srgb, var(--muted) 8%, var(--surface, #fff))',
                borderColor: 'var(--border)',
              }}
            >
              <FileText className="w-3 h-3" style={{ color: 'var(--accent)' }} />
              {isAr ? 'معرف الطلب:' : 'Order ID:'}{' '}
              <span className="font-mono font-bold" style={{ color: 'var(--text)' }}>
                {order.id}
              </span>
            </span>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            className="u-odm-btn unity-btn-primary min-h-10 px-5 py-2 rounded-xl text-white text-xs font-bold transition-colors inline-flex items-center gap-1.5 shadow-sm relative z-30"
            style={{ background: 'var(--portal-cta, #0f172a)' }}
          >
            <X className="w-3.5 h-3.5" />
            <span>{isAr ? 'إغلاق' : 'Close'}</span>
          </button>
        </footer>
      </div>

      {/* Returns / Refund Manager Modal */}
      {showReturnsModal && (
        <ReturnsManager
          isOpen={showReturnsModal}
          onClose={() => setShowReturnsModal(false)}
          order={order}
        />
      )}

      {/* Courier Shipping Label Printable Barcode Modal */}
      {showShippingLabel && (
        <CourierShippingLabelModal
          isOpen={showShippingLabel}
          onClose={() => setShowShippingLabel(false)}
          labelData={{
            carrier: (courierName.toLowerCase().includes('spl') || courierName.toLowerCase().includes('post')
              ? 'spl'
              : courierName.toLowerCase().includes('aramex')
              ? 'aramex'
              : courierName.toLowerCase().includes('dhl')
              ? 'dhl'
              : courierName.toLowerCase().includes('smsa')
              ? 'smsa'
              : 'generic') as CourierCarrierCode,
            carrierName: courierName || (isAr ? 'غير محدد' : 'Not set'),
            carrierNameAr: courierName.toLowerCase().includes('spl')
              ? 'البريد السعودي'
              : courierName.toLowerCase().includes('aramex')
              ? 'أرامكس'
              : courierName.toLowerCase().includes('dhl')
              ? 'دي إتش إل'
              : courierName.toLowerCase().includes('smsa')
              ? 'سمسا'
              : (courierName || 'غير محدد'),
            trackingNumber: trackingNumber || order.trackingNumber || '',
            awbNumber: trackingNumber || order.trackingNumber || '',
            orderNumber: order.orderNumber,
            orderDate: order.date || '',
            sender: {
              name: activeStore.name || '',
              nameAr: activeStore.nameAr || activeStore.name || '',
              phone: activeStore.contactPhone || activeStore.phone || '',
              address: '',
              city: '',
              country: isAr ? 'السعودية' : 'Saudi Arabia',
            },
            recipient: {
              name: order.customerName,
              phone: order.customerPhone,
              address: order.shippingAddress || order.deliveryLocation || '',
              city: '',
              country: isAr ? 'السعودية' : 'Saudi Arabia',
            },
            packageDetails: {
              weightKg: 0,
              pieces: order.items?.length || 1,
              contentDescription: isAr ? 'منتجات الطلب' : 'Order items',
              contentDescriptionAr: 'منتجات الطلب',
              declaredValueSar: Number(order.total) || 0,
            },
            payment: {
              method: isCod ? 'cod' : 'prepaid',
              codAmountSar: isCod ? Number(order.total) || 0 : undefined,
              currency: 'SAR',
            },
            routing: {
              hubCode: '',
              serviceType: '',
              serviceTypeAr: '',
              routeCode: '',
            },
          }}
        />
      )}
    </GlobalModal>
  );
};
