import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  CreditCard,
  ExternalLink,
  Filter,
  FlaskConical,
  Layers,
  MessageCircle,
  Package,
  Pencil,
  RotateCcw,
  Search,
  Send,
  Settings,
  ShoppingCart,
  SlidersHorizontal,
  Sparkles,
  Truck,
  User,
  X,
  XCircle,
} from 'lucide-react';
import type {
  WaCenterOrder,
  WaCenterPreparePayload,
  WaCenterTemplate,
} from '../../../../services/whatsappCenterService';

interface Props {
  isAr: boolean;
  storeName?: string;
  orders: WaCenterOrder[];
  templates?: WaCenterTemplate[];
  isSuspended?: boolean;
  onPrepareOrderMessage: (order: WaCenterOrder) => void;
  onSendOrderWhatsApp?: (payload: WaCenterPreparePayload) => Promise<void>;
  quickTestSlot?: React.ReactNode;
}

type StatusBucket =
  | 'all'
  | 'new'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'pending_payment'
  | 'cancelled';

type PeriodFilter = 'all' | 'today' | '7d' | '30d' | 'this_month';
type SafetyFilter = 'all' | 'ready' | 'valid_phone' | 'suppressed' | 'recent';
type PaymentFilter = 'all' | 'paid' | 'pending' | 'failed';
type SortOption = 'newest' | 'oldest' | 'amount_desc' | 'amount_asc';

interface BuiltInTemplate {
  id: string;
  labelEn: string;
  labelAr: string;
  messageType: 'orders' | 'payment' | 'follow_ups';
  buildEn: (o: WaCenterOrder, storeName: string) => string;
  buildAr: (o: WaCenterOrder, storeName: string) => string;
}

const PAGE_SIZE = 5;

function normalizeOrderBucket(order: WaCenterOrder): Exclude<StatusBucket, 'all'> {
  const st = (order.status || '').toLowerCase().trim();
  const pay = (order.payment_status || '').toLowerCase().trim();

  if (st === 'cancelled' || st === 'canceled' || st === 'refunded' || st === 'failed') {
    return 'cancelled';
  }
  if (st === 'delivered' || st === 'completed' || st === 'fulfilled') {
    return 'delivered';
  }
  if (st === 'shipped' || st === 'in_transit' || st === 'out_for_delivery') {
    return 'shipped';
  }
  if (st === 'pending_payment' || st === 'unpaid' || (pay === 'pending' && (st === 'pending' || st === 'new' || !st))) {
    return 'pending_payment';
  }
  if (st === 'processing' || st === 'preparing' || st === 'confirmed' || st === 'packed') {
    return 'processing';
  }
  return 'new';
}

function getDefaultTemplateIdForOrder(order: WaCenterOrder): string {
  const bucket = normalizeOrderBucket(order);
  switch (bucket) {
    case 'processing':
      return 'builtin:processing';
    case 'shipped':
      return 'builtin:shipped';
    case 'delivered':
      return 'builtin:delivered';
    case 'pending_payment':
      return 'builtin:payment_reminder';
    case 'cancelled':
      return 'builtin:cancelled';
    default:
      return 'builtin:confirmation';
  }
}

const BUILTIN_TEMPLATES: BuiltInTemplate[] = [
  {
    id: 'builtin:confirmation',
    labelEn: 'Order Confirmation',
    labelAr: 'تأكيد الطلب',
    messageType: 'orders',
    buildEn: (o, storeName) => {
      const first = (o.customer_name || 'Valued Customer').trim().split(/\s+/)[0];
      return (
        `Hello ${first} 👋\n\n` +
        `We have received your order (#${o.order_number}) successfully.\n\n` +
        `We will keep you updated on its status.\n\n` +
        `Thank you for shopping with ${storeName}! 💚`
      );
    },
    buildAr: (o, storeName) => {
      const first = (o.customer_name || 'عميلنا العزيز').trim().split(/\s+/)[0];
      return (
        `مرحباً ${first} 👋\n\n` +
        `تم استلام طلبك رقم (#${o.order_number}) بنجاح.\n\n` +
        `سنقوم بإبلاغك بأي تحديثات على حالة الطلب.\n\n` +
        `شكراً لتسوقك من ${storeName}! 💚`
      );
    },
  },
  {
    id: 'builtin:processing',
    labelEn: 'Order Processing',
    labelAr: 'جاري تجهيز الطلب',
    messageType: 'orders',
    buildEn: (o, storeName) => {
      const first = (o.customer_name || 'Valued Customer').trim().split(/\s+/)[0];
      return (
        `Hello ${first} 👋\n\n` +
        `Your order (#${o.order_number}) is currently being prepared and packed.\n\n` +
        `We will notify you as soon as it ships.\n\n` +
        `Thank you for shopping with ${storeName}! 💚`
      );
    },
    buildAr: (o, storeName) => {
      const first = (o.customer_name || 'عميلنا العزيز').trim().split(/\s+/)[0];
      return (
        `مرحباً ${first} 👋\n\n` +
        `طلبك رقم (#${o.order_number}) قيد التجهيز والتغليف حالياً.\n\n` +
        `سنقوم بإشعارك فور شحن الطلب.\n\n` +
        `شكراً لتسوقك من ${storeName}! 💚`
      );
    },
  },
  {
    id: 'builtin:shipped',
    labelEn: 'Order Shipped',
    labelAr: 'تم شحن الطلب',
    messageType: 'orders',
    buildEn: (o, storeName) => {
      const first = (o.customer_name || 'Valued Customer').trim().split(/\s+/)[0];
      const trackingLine = o.tracking_number ? `\nTracking Number: ${o.tracking_number}\n` : '\n';
      return (
        `Hello ${first} 👋\n\n` +
        `Great news! Your order (#${o.order_number}) has been shipped and is on its way to you.${trackingLine}\n` +
        `Thank you for shopping with ${storeName}! 💚`
      );
    },
    buildAr: (o, storeName) => {
      const first = (o.customer_name || 'عميلنا العزيز').trim().split(/\s+/)[0];
      const trackingLine = o.tracking_number ? `\nرقم التتبع: ${o.tracking_number}\n` : '\n';
      return (
        `مرحباً ${first} 👋\n\n` +
        `خبر سار! تم شحن طلبك رقم (#${o.order_number}) وهو الآن في طريقه إليك.${trackingLine}\n` +
        `شكراً لتسوقك من ${storeName}! 💚`
      );
    },
  },
  {
    id: 'builtin:delivered',
    labelEn: 'Order Delivered',
    labelAr: 'تم توصيل الطلب',
    messageType: 'orders',
    buildEn: (o, storeName) => {
      const first = (o.customer_name || 'Valued Customer').trim().split(/\s+/)[0];
      return (
        `Hello ${first} 👋\n\n` +
        `Your order (#${o.order_number}) has been delivered successfully.\n\n` +
        `We hope you love your purchase! Feel free to reply if you need any assistance.\n\n` +
        `Thank you for choosing ${storeName}! 💚`
      );
    },
    buildAr: (o, storeName) => {
      const first = (o.customer_name || 'عميلنا العزيز').trim().split(/\s+/)[0];
      return (
        `مرحباً ${first} 👋\n\n` +
        `تم توصيل طلبك رقم (#${o.order_number}) بنجاح.\n\n` +
        `نتمنى أن ينال إعجابك! يسعدنا تواصلك معنا لأي استفسار.\n\n` +
        `شكراً لاختيارك ${storeName}! 💚`
      );
    },
  },
  {
    id: 'builtin:payment_reminder',
    labelEn: 'Payment Reminder',
    labelAr: 'تذكير بالدفع',
    messageType: 'payment',
    buildEn: (o, storeName) => {
      const first = (o.customer_name || 'Valued Customer').trim().split(/\s+/)[0];
      return (
        `Hello ${first} 👋\n\n` +
        `This is a friendly reminder regarding your order (#${o.order_number}) totaling ${o.currency} ${o.total_amount.toFixed(2)}.\n\n` +
        `Please complete your payment so we can process and ship your order right away.\n\n` +
        `Thank you for shopping with ${storeName}! 💚`
      );
    },
    buildAr: (o, storeName) => {
      const first = (o.customer_name || 'عميلنا العزيز').trim().split(/\s+/)[0];
      return (
        `مرحباً ${first} 👋\n\n` +
        `تذكير لطيف بخصوص طلبك رقم (#${o.order_number}) بقيمة ${o.currency} ${o.total_amount.toFixed(2)}.\n\n` +
        `يرجى إتمام الدفع لنتمكن من تجهيز وشحن طلبك مباشرة.\n\n` +
        `شكراً لتسوقك من ${storeName}! 💚`
      );
    },
  },
  {
    id: 'builtin:cancelled',
    labelEn: 'Order Cancelled',
    labelAr: 'إلغاء الطلب',
    messageType: 'orders',
    buildEn: (o, storeName) => {
      const first = (o.customer_name || 'Valued Customer').trim().split(/\s+/)[0];
      return (
        `Hello ${first} 👋\n\n` +
        `Your order (#${o.order_number}) has been cancelled as requested.\n\n` +
        `If you have any questions or would like to place a new order, we are here to help.\n\n` +
        `Best regards, ${storeName}`
      );
    },
    buildAr: (o, storeName) => {
      const first = (o.customer_name || 'عميلنا العزيز').trim().split(/\s+/)[0];
      return (
        `مرحباً ${first} 👋\n\n` +
        `تم إلغاء طلبك رقم (#${o.order_number}).\n\n` +
        `في حال وجود أي استفسار أو رغبة في إعادة الطلب، يسعدنا خدمتك في أي وقت.\n\n` +
        `مع تحيات، ${storeName}`
      );
    },
  },
];

function interpolateTemplateContent(
  content: string,
  order: WaCenterOrder,
  storeName: string,
): string {
  const totalStr = `${order.currency || 'SAR'} ${order.total_amount.toFixed(2)}`;
  return content
    .replace(/\{\{\s*customer_name\s*\}\}/gi, order.customer_name || 'Customer')
    .replace(/\{\{\s*order_number\s*\}\}/gi, `#${order.order_number}`)
    .replace(/\{\{\s*order_total\s*\}\}/gi, totalStr)
    .replace(/\{\{\s*store_name\s*\}\}/gi, storeName)
    .replace(/\{\{\s*tracking_number\s*\}\}/gi, order.tracking_number || '—');
}

function formatOrderDate(raw: string, isAr: boolean): string {
  if (!raw) return '—';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  try {
    const datePart = d.toLocaleDateString(isAr ? 'ar-SA' : 'en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    const timePart = d.toLocaleTimeString(isAr ? 'ar-SA' : 'en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
    return `${datePart} · ${timePart}`;
  } catch {
    return raw;
  }
}

function getStatusBadgeStyle(bucket: Exclude<StatusBucket, 'all'>, isAr: boolean) {
  switch (bucket) {
    case 'new':
      return {
        label: isAr ? 'جديد' : 'New',
        pill: 'bg-sky-500/12 text-sky-700 dark:text-sky-300',
        dot: 'bg-sky-500',
      };
    case 'processing':
      return {
        label: isAr ? 'قيد التجهيز' : 'Processing',
        pill: 'bg-amber-500/12 text-amber-700 dark:text-amber-300',
        dot: 'bg-amber-500',
      };
    case 'shipped':
      return {
        label: isAr ? 'تم الشحن' : 'Shipped',
        pill: 'bg-violet-500/12 text-violet-700 dark:text-violet-300',
        dot: 'bg-violet-500',
      };
    case 'delivered':
      return {
        label: isAr ? 'تم التوصيل' : 'Delivered',
        pill: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300',
        dot: 'bg-emerald-500',
      };
    case 'pending_payment':
      return {
        label: isAr ? 'بانتظار الدفع' : 'Pending Payment',
        pill: 'bg-rose-500/12 text-rose-700 dark:text-rose-300',
        dot: 'bg-rose-500',
      };
    case 'cancelled':
      return {
        label: isAr ? 'ملغي' : 'Cancelled',
        pill: 'bg-slate-500/12 text-slate-600 dark:text-slate-300',
        dot: 'bg-slate-500',
      };
  }
}

function buildPaginationSlots(current: number, total: number): Array<number | 'ellipsis'> {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages: Array<number | 'ellipsis'> = [];
  if (current <= 4) {
    pages.push(1, 2, 3, 4, 5, 'ellipsis', total);
  } else if (current >= total - 3) {
    pages.push(1, 'ellipsis', total - 4, total - 3, total - 2, total - 1, total);
  } else {
    pages.push(1, 'ellipsis', current - 1, current, current + 1, 'ellipsis', total);
  }
  return pages;
}

export const WaCenterOrdersTab: React.FC<Props> = ({
  isAr,
  storeName = 'Souq Point',
  orders,
  templates = [],
  isSuspended = false,
  onPrepareOrderMessage,
  onSendOrderWhatsApp,
  quickTestSlot,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusBucket>('all');
  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>('all');
  const [showMoreFilters, setShowMoreFilters] = useState(false);
  const [safetyFilter, setSafetyFilter] = useState<SafetyFilter>('all');
  const [paymentFilter, setPaymentFilter] = useState<PaymentFilter>('all');
  const [minAmount, setMinAmount] = useState('');
  const [maxAmount, setMaxAmount] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('newest');

  const [page, setPage] = useState(1);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());
  const [openRowMenuId, setOpenRowMenuId] = useState<string | null>(null);

  // Quick Message state
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('builtin:confirmation');
  const [customMessage, setCustomMessage] = useState<string | null>(null);
  const [isEditingMessage, setIsEditingMessage] = useState(false);
  const [sendingOrderId, setSendingOrderId] = useState<string | null>(null);
  const [copiedPreview, setCopiedPreview] = useState(false);
  const [showQuickTest, setShowQuickTest] = useState(false);

  const rowMenuRef = useRef<HTMLDivElement | null>(null);

  // Close row action dropdown when clicking outside
  useEffect(() => {
    if (!openRowMenuId) return;
    const handler = (e: MouseEvent) => {
      if (rowMenuRef.current && !rowMenuRef.current.contains(e.target as Node)) {
        setOpenRowMenuId(null);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [openRowMenuId]);

  // Compute KPI counts across all orders
  const statusCounts = useMemo(() => {
    const counts: Record<StatusBucket, number> = {
      all: orders.length,
      new: 0,
      processing: 0,
      shipped: 0,
      delivered: 0,
      pending_payment: 0,
      cancelled: 0,
    };
    for (const o of orders) {
      const b = normalizeOrderBucket(o);
      counts[b] += 1;
    }
    return counts;
  }, [orders]);

  const activeExtraFiltersCount = useMemo(() => {
    let n = 0;
    if (safetyFilter !== 'all') n += 1;
    if (paymentFilter !== 'all') n += 1;
    if (minAmount.trim() !== '') n += 1;
    if (maxAmount.trim() !== '') n += 1;
    if (sortBy !== 'newest') n += 1;
    return n;
  }, [safetyFilter, paymentFilter, minAmount, maxAmount, sortBy]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const now = Date.now();
    const minVal = minAmount.trim() !== '' ? Number(minAmount) : null;
    const maxVal = maxAmount.trim() !== '' ? Number(maxAmount) : null;

    const list = orders.filter((o) => {
      const bucket = normalizeOrderBucket(o);
      if (statusFilter !== 'all' && bucket !== statusFilter) return false;

      if (periodFilter !== 'all') {
        const ts = new Date(o.created_at).getTime();
        if (!Number.isNaN(ts)) {
          const d = new Date(ts);
          const today = new Date();
          if (periodFilter === 'today') {
            if (
              d.getFullYear() !== today.getFullYear() ||
              d.getMonth() !== today.getMonth() ||
              d.getDate() !== today.getDate()
            ) {
              return false;
            }
          } else if (periodFilter === '7d') {
            if (now - ts > 7 * 86400 * 1000) return false;
          } else if (periodFilter === '30d') {
            if (now - ts > 30 * 86400 * 1000) return false;
          } else if (periodFilter === 'this_month') {
            if (d.getFullYear() !== today.getFullYear() || d.getMonth() !== today.getMonth()) {
              return false;
            }
          }
        }
      }

      if (safetyFilter === 'ready' && (o.is_suppressed || !o.phone_valid)) return false;
      if (safetyFilter === 'valid_phone' && !o.phone_valid) return false;
      if (safetyFilter === 'suppressed' && !o.is_suppressed) return false;
      if (safetyFilter === 'recent' && !(o.recent_opens_in_window && o.recent_opens_in_window > 0)) {
        return false;
      }

      if (paymentFilter !== 'all') {
        const p = (o.payment_status || '').toLowerCase();
        if (paymentFilter === 'paid' && p !== 'paid' && p !== 'completed' && p !== 'captured') {
          return false;
        }
        if (paymentFilter === 'pending' && p !== 'pending' && p !== 'unpaid') return false;
        if (paymentFilter === 'failed' && p !== 'failed' && p !== 'refunded') return false;
      }

      if (minVal !== null && !Number.isNaN(minVal) && o.total_amount < minVal) return false;
      if (maxVal !== null && !Number.isNaN(maxVal) && o.total_amount > maxVal) return false;

      if (!q) return true;
      return (
        o.order_number.toLowerCase().includes(q) ||
        o.customer_name.toLowerCase().includes(q) ||
        o.customer_phone.toLowerCase().includes(q) ||
        (o.phone_formatted || '').toLowerCase().includes(q)
      );
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sortBy === 'amount_desc') return b.total_amount - a.total_amount;
      if (sortBy === 'amount_asc') return a.total_amount - b.total_amount;
      const ta = new Date(a.created_at).getTime() || 0;
      const tb = new Date(b.created_at).getTime() || 0;
      return sortBy === 'oldest' ? ta - tb : tb - ta;
    });

    return sorted;
  }, [orders, search, statusFilter, periodFilter, safetyFilter, paymentFilter, minAmount, maxAmount, sortBy]);

  // Reset page when filters change
  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, periodFilter, safetyFilter, paymentFilter, minAmount, maxAmount, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageStart = (safePage - 1) * PAGE_SIZE;
  const paginatedOrders = useMemo(
    () => filtered.slice(pageStart, pageStart + PAGE_SIZE),
    [filtered, pageStart],
  );

  // Keep selected order in sync with visible/filtered orders
  const selectedOrder = useMemo(() => {
    if (selectedOrderId) {
      const found = filtered.find((o) => o.id === selectedOrderId) || orders.find((o) => o.id === selectedOrderId);
      if (found) return found;
    }
    return paginatedOrders[0] || filtered[0] || orders[0] || null;
  }, [selectedOrderId, filtered, paginatedOrders, orders]);

  // When selected order changes, auto-pick matching template and reset custom edits
  const selectedOrderKey = selectedOrder?.id || null;
  useEffect(() => {
    if (!selectedOrder) return;
    setSelectedTemplateId(getDefaultTemplateIdForOrder(selectedOrder));
    setCustomMessage(null);
    setIsEditingMessage(false);
  }, [selectedOrderKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const renderMessageForTemplate = (order: WaCenterOrder, templateId: string): {
    text: string;
    messageType: 'orders' | 'payment' | 'follow_ups';
    savedTemplateId: string | null;
  } => {
    const builtIn = BUILTIN_TEMPLATES.find((t) => t.id === templateId);
    if (builtIn) {
      return {
        text: isAr ? builtIn.buildAr(order, storeName) : builtIn.buildEn(order, storeName),
        messageType: builtIn.messageType,
        savedTemplateId: null,
      };
    }
    const storeTpl = templates.find((t) => `tpl:${t.id}` === templateId);
    if (storeTpl) {
      return {
        text: interpolateTemplateContent(storeTpl.content, order, storeName),
        messageType: storeTpl.category === 'payment' ? 'payment' : 'orders',
        savedTemplateId: storeTpl.id,
      };
    }
    const fallback = BUILTIN_TEMPLATES[0];
    return {
      text: isAr ? fallback.buildAr(order, storeName) : fallback.buildEn(order, storeName),
      messageType: fallback.messageType,
      savedTemplateId: null,
    };
  };

  const generatedQuickMessage = useMemo(() => {
    if (!selectedOrder) return { text: '', messageType: 'orders' as const, savedTemplateId: null as string | null };
    return renderMessageForTemplate(selectedOrder, selectedTemplateId);
  }, [selectedOrder, selectedTemplateId, isAr, storeName, templates]); // eslint-disable-line react-hooks/exhaustive-deps

  const activeQuickMessageText = customMessage !== null ? customMessage : generatedQuickMessage.text;

  const handleOpenWhatsAppForOrder = async (
    order: WaCenterOrder,
    templateIdOverride?: string,
    messageTextOverride?: string,
  ) => {
    if (isSuspended || order.is_suppressed || !order.phone_valid) return;

    const resolved = templateIdOverride
      ? renderMessageForTemplate(order, templateIdOverride)
      : renderMessageForTemplate(order, getDefaultTemplateIdForOrder(order));

    const finalText = messageTextOverride ?? resolved.text;

    if (!onSendOrderWhatsApp) {
      onPrepareOrderMessage(order);
      return;
    }

    setSendingOrderId(order.id);
    try {
      await onSendOrderWhatsApp({
        phone: order.phone_formatted || order.customer_phone,
        message: finalText,
        event_type: 'link_opened',
        message_type: resolved.messageType,
        is_marketing: false,
        customer_name: order.customer_name,
        customer_id: order.customer_id,
        order_id: order.id,
        order_number: order.order_number,
        template_id: resolved.savedTemplateId,
      });
    } finally {
      setSendingOrderId(null);
    }
  };

  const handleCopyPreview = async () => {
    if (!activeQuickMessageText) return;
    try {
      await navigator.clipboard.writeText(activeQuickMessageText);
      setCopiedPreview(true);
      setTimeout(() => setCopiedPreview(false), 1800);
    } catch {
      /* ignore clipboard error */
    }
  };

  const allOnPageChecked =
    paginatedOrders.length > 0 && paginatedOrders.every((o) => checkedIds.has(o.id));

  const toggleSelectAllOnPage = () => {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (allOnPageChecked) {
        paginatedOrders.forEach((o) => next.delete(o.id));
      } else {
        paginatedOrders.forEach((o) => next.add(o.id));
      }
      return next;
    });
  };

  const toggleRowCheck = (id: string) => {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const resetAllFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setPeriodFilter('all');
    setSafetyFilter('all');
    setPaymentFilter('all');
    setMinAmount('');
    setMaxAmount('');
    setSortBy('newest');
  };

  const kpiCards: Array<{
    id: StatusBucket;
    label: string;
    count: number;
    icon: React.ComponentType<{ className?: string }>;
    iconColor: string;
  }> = [
    {
      id: 'all',
      label: isAr ? 'كل الطلبات' : 'All Orders',
      count: statusCounts.all,
      icon: Package,
      iconColor: 'text-teal-600 dark:text-teal-400',
    },
    {
      id: 'new',
      label: isAr ? 'جديد' : 'New',
      count: statusCounts.new,
      icon: Sparkles,
      iconColor: 'text-teal-600 dark:text-teal-400',
    },
    {
      id: 'processing',
      label: isAr ? 'قيد التجهيز' : 'Processing',
      count: statusCounts.processing,
      icon: Settings,
      iconColor: 'text-cyan-600 dark:text-cyan-400',
    },
    {
      id: 'shipped',
      label: isAr ? 'تم الشحن' : 'Shipped',
      count: statusCounts.shipped,
      icon: Truck,
      iconColor: 'text-teal-600 dark:text-teal-400',
    },
    {
      id: 'delivered',
      label: isAr ? 'تم التوصيل' : 'Delivered',
      count: statusCounts.delivered,
      icon: CheckCircle2,
      iconColor: 'text-emerald-600 dark:text-emerald-400',
    },
    {
      id: 'pending_payment',
      label: isAr ? 'بانتظار الدفع' : 'Pending Payment',
      count: statusCounts.pending_payment,
      icon: CreditCard,
      iconColor: 'text-teal-700 dark:text-teal-300',
    },
    {
      id: 'cancelled',
      label: isAr ? 'ملغي' : 'Cancelled',
      count: statusCounts.cancelled,
      icon: XCircle,
      iconColor: 'text-rose-500 dark:text-rose-400',
    },
  ];

  const showingFrom = filtered.length === 0 ? 0 : pageStart + 1;
  const showingTo = Math.min(pageStart + PAGE_SIZE, filtered.length);
  const paginationSlots = buildPaginationSlots(safePage, totalPages);

  return (
    <div className="space-y-4">
      {/* Page Section Header matching Design */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-emerald-500/14 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <MessageCircle className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <h3 className="text-lg sm:text-xl font-extrabold tracking-tight leading-tight">
              {isAr ? 'رسائل الطلبات' : 'Order Messaging'}
            </h3>
            <p className="text-xs opacity-70 mt-0.5">
              {isAr
                ? 'أدر طلباتك وأرسل رسائل واتساب جاهزة للعملاء.'
                : 'Manage your orders and send ready WhatsApp messages to customers.'}
            </p>
          </div>
        </div>

        {quickTestSlot ? (
          <button
            type="button"
            onClick={() => setShowQuickTest((v) => !v)}
            className={`px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              showQuickTest
                ? 'border-teal-500 bg-teal-500/12 text-teal-700 dark:text-teal-300'
                : 'hover:border-teal-500/45'
            }`}
            style={showQuickTest ? undefined : { borderColor: 'var(--border)' }}
          >
            <FlaskConical className="w-3.5 h-3.5" />
            <span>{isAr ? 'اختبار رسالة سريعة' : 'Quick Test Message'}</span>
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform ${showQuickTest ? 'rotate-180' : ''}`}
            />
          </button>
        ) : null}
      </div>

      {/* Collapsible Quick Real Order Test Card */}
      {showQuickTest && quickTestSlot ? <div>{quickTestSlot}</div> : null}

      {/* 7 Status Summary KPI Cards Row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-7 gap-2.5">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          const active = statusFilter === card.id;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => setStatusFilter(card.id)}
              className={`wac-order-kpi text-start rounded-2xl px-3.5 py-3 flex items-center gap-2.5 cursor-pointer transition-all ${
                active ? 'wac-kpi-primary shadow-sm' : 'wac-card hover:border-teal-500/40'
              }`}
            >
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                  active ? 'bg-white/15 text-white' : `bg-teal-500/8 ${card.iconColor}`
                }`}
              >
                <Icon className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p
                  className={`text-[11px] font-bold truncate ${
                    active ? 'text-white/90' : 'opacity-70'
                  }`}
                >
                  {card.label}
                </p>
                <p className="text-lg font-extrabold leading-tight tabular-nums">
                  {card.count.toLocaleString()}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Main 2-Column Layout: Left (Filters + Orders Table + Pagination) | Right (Quick Message Panel) */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_340px] gap-4 items-start">
        {/* LEFT COLUMN */}
        <div className="space-y-3 min-w-0">
          {/* Filter Toolbar */}
          <div className="wac-card p-3 space-y-3">
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Search */}
              <div className="relative flex-1 min-w-[210px]">
                <Search className="w-4 h-4 opacity-50 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={
                    isAr
                      ? 'ابحث برقم الطلب أو اسم العميل أو الجوال...'
                      : 'Search by order number, customer, or phone...'
                  }
                  className="wac-input !ps-9 !py-2 text-xs"
                />
              </div>

              {/* Period Filter */}
              <div className="relative">
                <Calendar className="w-3.5 h-3.5 opacity-60 absolute top-1/2 -translate-y-1/2 start-2.5 pointer-events-none" />
                <select
                  value={periodFilter}
                  onChange={(e) => setPeriodFilter(e.target.value as PeriodFilter)}
                  className="wac-input !w-auto !ps-8 !pe-7 !py-2 text-xs font-bold cursor-pointer"
                >
                  <option value="all">{isAr ? 'كل الفترات' : 'All Periods'}</option>
                  <option value="today">{isAr ? 'اليوم' : 'Today'}</option>
                  <option value="7d">{isAr ? 'آخر 7 أيام' : 'Last 7 Days'}</option>
                  <option value="30d">{isAr ? 'آخر 30 يوم' : 'Last 30 Days'}</option>
                  <option value="this_month">{isAr ? 'هذا الشهر' : 'This Month'}</option>
                </select>
              </div>

              {/* Status Filter */}
              <div className="relative">
                <Filter className="w-3.5 h-3.5 opacity-60 absolute top-1/2 -translate-y-1/2 start-2.5 pointer-events-none" />
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as StatusBucket)}
                  className="wac-input !w-auto !ps-8 !pe-7 !py-2 text-xs font-bold cursor-pointer"
                >
                  <option value="all">{isAr ? 'كل الحالات' : 'All Statuses'}</option>
                  <option value="new">{isAr ? 'جديد' : 'New'}</option>
                  <option value="processing">{isAr ? 'قيد التجهيز' : 'Processing'}</option>
                  <option value="shipped">{isAr ? 'تم الشحن' : 'Shipped'}</option>
                  <option value="delivered">{isAr ? 'تم التوصيل' : 'Delivered'}</option>
                  <option value="pending_payment">{isAr ? 'بانتظار الدفع' : 'Pending Payment'}</option>
                  <option value="cancelled">{isAr ? 'ملغي' : 'Cancelled'}</option>
                </select>
              </div>

              {/* More Filters Toggle */}
              <button
                type="button"
                onClick={() => setShowMoreFilters((v) => !v)}
                className={`px-3 py-2 rounded-[11px] border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  showMoreFilters || activeExtraFiltersCount > 0
                    ? 'border-teal-500 bg-teal-500/12 text-teal-700 dark:text-teal-300'
                    : 'hover:border-teal-500/45'
                }`}
                style={
                  showMoreFilters || activeExtraFiltersCount > 0
                    ? undefined
                    : { borderColor: 'var(--border)' }
                }
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>{isAr ? 'فلاتر إضافية' : 'More Filters'}</span>
                {activeExtraFiltersCount > 0 ? (
                  <span className="px-1.5 py-0.2 rounded-full bg-teal-600 text-white text-[10px] font-extrabold">
                    {activeExtraFiltersCount}
                  </span>
                ) : null}
              </button>
            </div>

            {/* Expandable More Filters Panel */}
            {showMoreFilters ? (
              <div
                className="pt-3 border-t grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 items-end"
                style={{ borderColor: 'var(--border)' }}
              >
                <div>
                  <label className="block text-[11px] font-bold opacity-70 mb-1">
                    {isAr ? 'جاهزية واتساب' : 'WhatsApp Readiness'}
                  </label>
                  <select
                    value={safetyFilter}
                    onChange={(e) => setSafetyFilter(e.target.value as SafetyFilter)}
                    className="wac-input !py-1.5 text-xs font-semibold"
                  >
                    <option value="all">{isAr ? 'الكل' : 'All'}</option>
                    <option value="ready">{isAr ? 'جاهز للإرسال' : 'Ready to Send'}</option>
                    <option value="valid_phone">{isAr ? 'رقم صالح فقط' : 'Valid Phone Only'}</option>
                    <option value="recent">{isAr ? 'تم التواصل مؤخراً' : 'Recently Contacted'}</option>
                    <option value="suppressed">{isAr ? 'قائمة عدم التواصل' : 'Do Not Contact'}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold opacity-70 mb-1">
                    {isAr ? 'حالة الدفع' : 'Payment Status'}
                  </label>
                  <select
                    value={paymentFilter}
                    onChange={(e) => setPaymentFilter(e.target.value as PaymentFilter)}
                    className="wac-input !py-1.5 text-xs font-semibold"
                  >
                    <option value="all">{isAr ? 'الكل' : 'All Payments'}</option>
                    <option value="paid">{isAr ? 'مدفوع' : 'Paid'}</option>
                    <option value="pending">{isAr ? 'معلق' : 'Pending'}</option>
                    <option value="failed">{isAr ? 'فشل / مسترد' : 'Failed / Refunded'}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold opacity-70 mb-1">
                    {isAr ? 'الحد الأدنى للمبلغ' : 'Min Amount'}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={minAmount}
                    onChange={(e) => setMinAmount(e.target.value)}
                    placeholder="0"
                    className="wac-input !py-1.5 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold opacity-70 mb-1">
                    {isAr ? 'الحد الأقصى للمبلغ' : 'Max Amount'}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={maxAmount}
                    onChange={(e) => setMaxAmount(e.target.value)}
                    placeholder="5000"
                    className="wac-input !py-1.5 text-xs"
                  />
                </div>

                <div className="flex items-end gap-2">
                  <div className="flex-1">
                    <label className="block text-[11px] font-bold opacity-70 mb-1">
                      {isAr ? 'ترتيب حسب' : 'Sort By'}
                    </label>
                    <select
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as SortOption)}
                      className="wac-input !py-1.5 text-xs font-semibold"
                    >
                      <option value="newest">{isAr ? 'الأحدث أولاً' : 'Newest First'}</option>
                      <option value="oldest">{isAr ? 'الأقدم أولاً' : 'Oldest First'}</option>
                      <option value="amount_desc">{isAr ? 'الأعلى قيمة' : 'Highest Amount'}</option>
                      <option value="amount_asc">{isAr ? 'الأقل قيمة' : 'Lowest Amount'}</option>
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    title={isAr ? 'إعادة ضبط الفلاتر' : 'Reset filters'}
                    className="p-2 rounded-lg border hover:border-teal-500/45 cursor-pointer shrink-0"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ) : null}

            {/* Active Selection Strip */}
            {checkedIds.size > 0 ? (
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-teal-500/10 text-teal-800 dark:text-teal-200 text-xs font-bold">
                <span>
                  {isAr
                    ? `تم تحديد ${checkedIds.size} طلبات`
                    : `${checkedIds.size} order${checkedIds.size > 1 ? 's' : ''} selected`}
                </span>
                <button
                  type="button"
                  onClick={() => setCheckedIds(new Set())}
                  className="inline-flex items-center gap-1 opacity-80 hover:opacity-100 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>{isAr ? 'إلغاء التحديد' : 'Clear'}</span>
                </button>
              </div>
            ) : null}
          </div>

          {/* Orders Table Card */}
          <div className="wac-card overflow-hidden">
            {filtered.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <ShoppingCart className="w-9 h-9 mx-auto text-teal-600 opacity-55" />
                <p className="text-sm font-extrabold">
                  {isAr ? 'لا توجد طلبات مطابقة في هذا المتجر' : 'No matching orders in this store'}
                </p>
                {(search || statusFilter !== 'all' || periodFilter !== 'all' || activeExtraFiltersCount > 0) ? (
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="mt-1 px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer hover:border-teal-500/50"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    {isAr ? 'مسح الفلاتر' : 'Clear Filters'}
                  </button>
                ) : null}
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr
                        className="border-b text-start opacity-75 bg-slate-50/70 dark:bg-white/[0.02]"
                        style={{ borderColor: 'var(--border)' }}
                      >
                        <th className="py-3 ps-4 pe-2 w-9">
                          <input
                            type="checkbox"
                            checked={allOnPageChecked}
                            onChange={toggleSelectAllOnPage}
                            aria-label={isAr ? 'تحديد الكل' : 'Select all orders on page'}
                            className="w-3.5 h-3.5 rounded accent-teal-600 cursor-pointer"
                          />
                        </th>
                        <th className="py-3 px-3 font-bold text-start">{isAr ? 'الطلب' : 'Order'}</th>
                        <th className="py-3 px-3 font-bold text-start">{isAr ? 'العميل' : 'Customer'}</th>
                        <th className="py-3 px-3 font-bold text-start">{isAr ? 'المبلغ' : 'Amount'}</th>
                        <th className="py-3 px-3 font-bold text-start">{isAr ? 'الحالة' : 'Status'}</th>
                        <th className="py-3 px-4 font-bold text-end">{isAr ? 'الإجراء' : 'Action'}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedOrders.map((ord) => {
                        const bucket = normalizeOrderBucket(ord);
                        const badge = getStatusBadgeStyle(bucket, isAr);
                        const isSelected = selectedOrder?.id === ord.id;
                        const isDisabled = isSuspended || Boolean(ord.is_suppressed) || !ord.phone_valid;
                        const isSendingThis = sendingOrderId === ord.id;
                        const menuOpen = openRowMenuId === ord.id;

                        return (
                          <tr
                            key={ord.id}
                            onClick={() => setSelectedOrderId(ord.id)}
                            className={`border-b last:border-b-0 transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-teal-500/[0.07] dark:bg-teal-500/[0.12]'
                                : 'hover:bg-slate-50/70 dark:hover:bg-white/[0.025]'
                            }`}
                            style={{ borderColor: 'var(--border)' }}
                          >
                            <td
                              className="py-3.5 ps-4 pe-2 align-middle"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <input
                                type="checkbox"
                                checked={checkedIds.has(ord.id)}
                                onChange={() => toggleRowCheck(ord.id)}
                                aria-label={`Select order #${ord.order_number}`}
                                className="w-3.5 h-3.5 rounded accent-teal-600 cursor-pointer"
                              />
                            </td>

                            {/* Order # + Date */}
                            <td className="py-3.5 px-3 align-middle whitespace-nowrap">
                              <p className="font-extrabold text-[13px]">#{ord.order_number}</p>
                              <p className="text-[11px] opacity-60 mt-0.5">
                                {formatOrderDate(ord.created_at, isAr)}
                              </p>
                            </td>

                            {/* Customer + WhatsApp Phone + Safety Flag */}
                            <td className="py-3.5 px-3 align-middle">
                              <p className="font-bold text-[12.5px] leading-snug">
                                {ord.customer_name || (isAr ? 'عميل' : 'Customer')}
                              </p>
                              <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                                <span className="inline-flex items-center gap-1 text-[11px] opacity-75" dir="ltr">
                                  <MessageCircle className="w-3 h-3 text-emerald-500 shrink-0" />
                                  <span>
                                    {ord.phone_formatted || ord.customer_phone || (isAr ? 'بدون رقم' : 'No phone')}
                                  </span>
                                </span>
                                {ord.is_suppressed ? (
                                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400 font-bold text-[10px]">
                                    <Ban className="w-2.5 h-2.5" />
                                    {isAr ? 'حظر' : 'DNC'}
                                  </span>
                                ) : !ord.phone_valid ? (
                                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 font-bold text-[10px]">
                                    <AlertTriangle className="w-2.5 h-2.5" />
                                    {isAr ? 'رقم غير صالح' : 'Invalid'}
                                  </span>
                                ) : (ord.recent_opens_in_window || 0) > 0 ? (
                                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 font-bold text-[10px]">
                                    {isAr
                                      ? `${ord.recent_opens_in_window}× مؤخراً`
                                      : `${ord.recent_opens_in_window}x recent`}
                                  </span>
                                ) : null}
                              </div>
                            </td>

                            {/* Amount */}
                            <td className="py-3.5 px-3 align-middle whitespace-nowrap font-extrabold tabular-nums">
                              {ord.currency || 'SAR'} {ord.total_amount.toFixed(2)}
                            </td>

                            {/* Status Pill */}
                            <td className="py-3.5 px-3 align-middle whitespace-nowrap">
                              <span
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-bold text-[11px] ${badge.pill}`}
                              >
                                <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`} />
                                <span>{badge.label}</span>
                              </span>
                            </td>

                            {/* Action Split Button */}
                            <td
                              className="py-3.5 px-4 align-middle text-end whitespace-nowrap"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div
                                className="inline-flex items-center gap-1 relative"
                                ref={menuOpen ? rowMenuRef : undefined}
                              >
                                <button
                                  type="button"
                                  disabled={isDisabled || isSendingThis}
                                  onClick={() => {
                                    setSelectedOrderId(ord.id);
                                    void handleOpenWhatsAppForOrder(ord);
                                  }}
                                  className="px-3 py-1.5 rounded-lg border border-teal-500/45 bg-teal-500/[0.06] hover:bg-teal-500/14 text-teal-700 dark:text-teal-300 font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                                >
                                  <MessageCircle className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                  <span>
                                    {isSendingThis
                                      ? isAr
                                        ? 'جاري الفتح...'
                                        : 'Opening...'
                                      : isAr
                                        ? 'إرسال واتساب'
                                        : 'Send WhatsApp'}
                                  </span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => setOpenRowMenuId(menuOpen ? null : ord.id)}
                                  aria-label={isAr ? 'خيارات إضافية' : 'More messaging options'}
                                  className="p-1.5 rounded-lg border hover:border-teal-500/45 opacity-75 hover:opacity-100 cursor-pointer"
                                  style={{ borderColor: 'var(--border)' }}
                                >
                                  <ChevronDown className="w-3.5 h-3.5" />
                                </button>

                                {menuOpen ? (
                                  <div
                                    className="absolute top-full end-0 mt-1.5 w-52 rounded-xl border p-1.5 shadow-lg z-30 text-start"
                                    style={{
                                      background: 'var(--wac-surface, #ffffff)',
                                      borderColor: 'var(--border)',
                                    }}
                                  >
                                    <p className="px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider opacity-55">
                                      {isAr ? 'إرسال بقالب سريع' : 'Quick Template'}
                                    </p>
                                    {BUILTIN_TEMPLATES.slice(0, 5).map((tpl) => (
                                      <button
                                        key={tpl.id}
                                        type="button"
                                        disabled={isDisabled}
                                        onClick={() => {
                                          setSelectedOrderId(ord.id);
                                          setSelectedTemplateId(tpl.id);
                                          setCustomMessage(null);
                                          setOpenRowMenuId(null);
                                          void handleOpenWhatsAppForOrder(ord, tpl.id);
                                        }}
                                        className="w-full text-start px-2.5 py-1.5 rounded-lg text-xs font-semibold hover:bg-teal-500/10 flex items-center justify-between gap-2 cursor-pointer disabled:opacity-40"
                                      >
                                        <span>{isAr ? tpl.labelAr : tpl.labelEn}</span>
                                        <ExternalLink className="w-3 h-3 opacity-50" />
                                      </button>
                                    ))}
                                    <div
                                      className="my-1 border-t"
                                      style={{ borderColor: 'var(--border)' }}
                                    />
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSelectedOrderId(ord.id);
                                        setOpenRowMenuId(null);
                                      }}
                                      className="w-full text-start px-2.5 py-1.5 rounded-lg text-xs font-semibold hover:bg-teal-500/10 cursor-pointer"
                                    >
                                      {isAr ? 'معاينة في الرسالة السريعة' : 'Preview in Quick Message'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenRowMenuId(null);
                                        onPrepareOrderMessage(ord);
                                      }}
                                      className="w-full text-start px-2.5 py-1.5 rounded-lg text-xs font-semibold hover:bg-teal-500/10 cursor-pointer"
                                    >
                                      {isAr ? 'فتح في منشئ الرسائل الكامل' : 'Open in Full Composer'}
                                    </button>
                                  </div>
                                ) : null}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Pagination Footer */}
                <div
                  className="px-4 py-3 border-t flex flex-wrap items-center justify-between gap-3 text-xs"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <p className="opacity-70 font-medium">
                    {isAr
                      ? `عرض ${showingFrom}–${showingTo} من أصل ${filtered.length.toLocaleString()} طلب`
                      : `Showing ${showingFrom}–${showingTo} of ${filtered.length.toLocaleString()} orders`}
                  </p>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      aria-label={isAr ? 'الصفحة السابقة' : 'Previous page'}
                      className="w-7 h-7 rounded-lg border flex items-center justify-center cursor-pointer disabled:opacity-35 hover:border-teal-500/45"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      <ChevronLeft className={`w-3.5 h-3.5 ${isAr ? 'rotate-180' : ''}`} />
                    </button>

                    {paginationSlots.map((slot, idx) =>
                      slot === 'ellipsis' ? (
                        <span key={`e-${idx}`} className="px-1.5 opacity-50 select-none">
                          …
                        </span>
                      ) : (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => setPage(slot)}
                          className={`min-w-7 h-7 px-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                            slot === safePage
                              ? 'wac-kpi-primary'
                              : 'border hover:border-teal-500/45'
                          }`}
                          style={slot === safePage ? undefined : { borderColor: 'var(--border)' }}
                        >
                          {slot}
                        </button>
                      ),
                    )}

                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      aria-label={isAr ? 'الصفحة التالية' : 'Next page'}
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
        </div>

        {/* RIGHT COLUMN: Sticky Quick Message Panel */}
        <aside className="wac-card p-4 sm:p-5 space-y-4 xl:sticky xl:top-4">
          <div>
            <div className="flex items-center gap-2">
              <Send className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
              <h4 className="text-base font-extrabold tracking-tight">
                {isAr ? 'رسالة سريعة' : 'Quick Message'}
              </h4>
            </div>
            <p className="text-xs opacity-65 mt-1">
              {isAr
                ? 'أرسل رسالة جاهزة للطلب المحدد.'
                : 'Send a pre-written message for the selected order.'}
            </p>
          </div>

          {!selectedOrder ? (
            <div
              className="rounded-xl border border-dashed p-6 text-center space-y-2 opacity-70"
              style={{ borderColor: 'var(--border)' }}
            >
              <Package className="w-7 h-7 mx-auto text-teal-600 opacity-60" />
              <p className="text-xs font-bold">
                {isAr
                  ? 'اختر طلباً من الجدول لمعاينة وإرسال رسالة واتساب.'
                  : 'Select an order from the list to preview and send a WhatsApp message.'}
              </p>
            </div>
          ) : (
            <>
              {/* Selected Order Summary Card */}
              {(() => {
                const selBucket = normalizeOrderBucket(selectedOrder);
                const selBadge = getStatusBadgeStyle(selBucket, isAr);
                return (
                  <div
                    className="rounded-xl border p-3.5 space-y-2 bg-slate-50/75 dark:bg-white/[0.025]"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Package className="w-4 h-4 opacity-70 shrink-0" />
                        <span className="font-extrabold text-sm truncate">
                          {isAr
                            ? `طلب #${selectedOrder.order_number}`
                            : `Order #${selectedOrder.order_number}`}
                        </span>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-bold text-[11px] shrink-0 ${selBadge.pill}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${selBadge.dot}`} />
                        <span>{selBadge.label}</span>
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-xs font-semibold opacity-85">
                      <User className="w-3.5 h-3.5 opacity-65 shrink-0" />
                      <span className="truncate">
                        {selectedOrder.customer_name || (isAr ? 'عميل' : 'Customer')}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs font-bold">
                      <div className="flex items-center gap-2">
                        <Layers className="w-3.5 h-3.5 opacity-65 shrink-0" />
                        <span className="tabular-nums">
                          {selectedOrder.currency || 'SAR'} {selectedOrder.total_amount.toFixed(2)}
                        </span>
                      </div>
                      <span className="text-[11px] opacity-65 font-medium" dir="ltr">
                        {selectedOrder.phone_formatted || selectedOrder.customer_phone || '—'}
                      </span>
                    </div>
                  </div>
                );
              })()}

              {/* Safety Warning Banner if Suppressed / Invalid Phone */}
              {selectedOrder.is_suppressed ? (
                <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-2.5 text-[11px] font-bold text-rose-700 dark:text-rose-300 flex items-center gap-2">
                  <Ban className="w-4 h-4 shrink-0" />
                  <span>
                    {isAr
                      ? 'هذا الرقم ضمن قائمة عدم التواصل ولا يمكن مراسلته.'
                      : 'This recipient is on the Do Not Contact list.'}
                  </span>
                </div>
              ) : !selectedOrder.phone_valid ? (
                <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-2.5 text-[11px] font-bold text-amber-800 dark:text-amber-300 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>
                    {isAr
                      ? 'رقم الجوال غير صالح لفتح رابط واتساب.'
                      : 'Phone number is missing or invalid for WhatsApp.'}
                  </span>
                </div>
              ) : null}

              {/* Choose a Template */}
              <div className="space-y-1.5">
                <label className="block text-xs font-extrabold">
                  {isAr ? 'اختر قالباً' : 'Choose a Template'}
                </label>
                <div className="relative">
                  <Truck className="w-4 h-4 opacity-60 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
                  <select
                    value={selectedTemplateId}
                    onChange={(e) => {
                      setSelectedTemplateId(e.target.value);
                      setCustomMessage(null);
                      setIsEditingMessage(false);
                    }}
                    className="wac-input !ps-9 !py-2.5 text-xs font-bold cursor-pointer"
                  >
                    <optgroup label={isAr ? 'قوالب الطلبات الجاهزة' : 'Ready Order Templates'}>
                      {BUILTIN_TEMPLATES.map((tpl) => (
                        <option key={tpl.id} value={tpl.id}>
                          {isAr ? tpl.labelAr : tpl.labelEn}
                        </option>
                      ))}
                    </optgroup>
                    {templates.length > 0 ? (
                      <optgroup label={isAr ? 'قوالب المتجر المحفوظة' : 'Saved Store Templates'}>
                        {templates.map((tpl) => (
                          <option key={tpl.id} value={`tpl:${tpl.id}`}>
                            {tpl.title}
                          </option>
                        ))}
                      </optgroup>
                    ) : null}
                  </select>
                </div>
              </div>

              {/* WhatsApp Green Message Preview / Inline Editor */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold opacity-65">
                    {isAr ? 'معاينة الرسالة' : 'Message Preview'}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setIsEditingMessage((v) => !v)}
                      className="text-[11px] font-bold text-teal-700 dark:text-teal-300 hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" />
                      <span>{isEditingMessage ? (isAr ? 'معاينة' : 'Preview') : (isAr ? 'تعديل' : 'Edit')}</span>
                    </button>
                    {customMessage !== null ? (
                      <button
                        type="button"
                        onClick={() => {
                          setCustomMessage(null);
                          setIsEditingMessage(false);
                        }}
                        className="text-[11px] font-bold opacity-65 hover:opacity-100 inline-flex items-center gap-0.5 cursor-pointer"
                        title={isAr ? 'استعادة النص الأصلي' : 'Reset to template'}
                      >
                        <RotateCcw className="w-3 h-3" />
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={handleCopyPreview}
                      className="text-[11px] font-bold opacity-70 hover:opacity-100 inline-flex items-center gap-1 cursor-pointer"
                      title={isAr ? 'نسخ النص' : 'Copy text'}
                    >
                      {copiedPreview ? (
                        <Check className="w-3 h-3 text-emerald-600" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                    </button>
                  </div>
                </div>

                {isEditingMessage ? (
                  <textarea
                    rows={6}
                    value={activeQuickMessageText}
                    onChange={(e) => setCustomMessage(e.target.value)}
                    className="wac-wa-preview-box w-full text-xs leading-relaxed outline-none resize-y"
                  />
                ) : (
                  <div className="wac-wa-preview-box text-xs leading-relaxed whitespace-pre-wrap break-words">
                    {activeQuickMessageText}
                  </div>
                )}
              </div>

              {/* Primary CTA: Open in WhatsApp */}
              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  disabled={
                    isSuspended ||
                    Boolean(selectedOrder.is_suppressed) ||
                    !selectedOrder.phone_valid ||
                    !activeQuickMessageText.trim() ||
                    sendingOrderId === selectedOrder.id
                  }
                  onClick={() =>
                    void handleOpenWhatsAppForOrder(
                      selectedOrder,
                      selectedTemplateId,
                      activeQuickMessageText,
                    )
                  }
                  className="wac-cta-wa w-full py-3 px-4 rounded-xl text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>
                    {sendingOrderId === selectedOrder.id
                      ? isAr
                        ? 'جاري فتح واتساب...'
                        : 'Opening WhatsApp...'
                      : isAr
                        ? 'فتح في واتساب'
                        : 'Open in WhatsApp'}
                  </span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => onPrepareOrderMessage(selectedOrder)}
                  className="w-full py-1.5 text-[11px] font-bold opacity-70 hover:opacity-100 hover:text-teal-600 dark:hover:text-teal-400 transition-colors cursor-pointer"
                >
                  {isAr ? 'تخصيص أكثر في منشئ الرسائل ←' : 'Customize further in Create Message →'}
                </button>
              </div>
            </>
          )}
        </aside>
      </div>
    </div>
  );
};
