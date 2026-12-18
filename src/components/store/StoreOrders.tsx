import React, { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAdminInnerLayer } from '../../hooks/useAdminInnerLayer';
import { useTenant } from '../../context/TenantContext';
import type { Order, OrderStatus } from '../../types';
import { usePrefs } from '../../i18n/PrefsContext';
import { commerceTerm } from '../../i18n/commerceTerms';
import { AdminPageShell } from '../common/AdminPageHeader';
import { FloatingPopover } from '../common/FloatingPopover';
import { displayOrderNumber } from '../../utils/orderNumber';
import { Skeleton, SkeletonTableRow } from '../common/skeleton';
import {
  fetchOrder,
  fetchOrders,
  fetchOrdersSummary,
  type OrderSummaryResult,
} from '../../api/tenantApi';
import {
  ShoppingCart,
  CheckCircle,
  Clock,
  Truck,
  Plus,
  Search,
  Filter,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  Printer,
  Edit,
  Trash2,
  Copy,
  Share2,
  Bot,
  CreditCard,
  Check,
  Phone,
  Mail,
  MapPin,
  Package,
  ShoppingBag,
  TrendingUp,
  TrendingDown,
  X,
  FileText,
  Calendar,
  User,
  ShieldCheck,
  Sparkles,
  AlertCircle,
  Archive,
  RotateCcw,
  ArchiveRestore,
  ExternalLink,
  UserCheck,
  Download,
  UploadCloud,
  Settings,
  ChevronDown,
  Layers,
  RefreshCw,
  Sliders,
} from 'lucide-react';
import { useToast } from '../common/ToastProvider';
import { invoiceService, getStoreInvoiceProfile } from '../../services/invoiceService';
import { getCustomerDisplayName, getLocalizedAddress, getStoreDisplayName } from '../../utils/storeLocalization';
import {
  findCatalogProduct,
  localizeOrderNotesText,
  localizeOrderOptionPair,
  localizeOrderPlaceText,
  resolveOrderProductImage,
  resolveOrderProductMeta,
  resolveOrderProductName,
} from '../../utils/orderProductDisplay';
import {
  localizeOrderStatus,
  localizePaymentMethod,
  localizePaymentStatus,
  localizeSalesChannel,
  localizeShippingCompany,
} from '../../utils/domainLabels';
import type { InvoiceDocument } from '../../types/invoices';
import {
  DEFAULT_ORDER_EXPORT_FIELDS,
  exportOrdersSpreadsheet,
} from '../../utils/orderExport';
import type { CourierCarrierCode } from '../../utils/courierBarcode';
import { generateZatcaTlvBase64, generateInvoiceHashSha256 } from '../../utils/zatca';
import { formatDisplayDate, formatDisplayTime } from '../../utils/dateLocale';
import { formatRelativeTime } from '../../notification-system/utils/dateFilters';
import { getOrderDate, orderStatusGrowth, parseOrderDate } from '../../utils/liveSeries';
import { OrderFilters, type OrderFilterState } from './OrderFilters';
import { WindowedPagination } from '../common/WindowedPagination';
import { OrderSourceIcon, ShippingCarrierIcon } from '../common/BrandIcons';
import { PaymentMethodMark } from '../../themes/coffeeRoasters/components/PaymentIcons';
import {
  ORDER_STATUS_CATALOG,
  PAYMENT_METHOD_CATALOG,
  PAYMENT_STATUS_CATALOG,
  catalogLabel,
  orderMatchesPaymentMethodFilter,
  paymentMethodPersistValue,
} from '../../utils/orderCatalogOptions';
import {
  isOrderDoneStatus,
  isSoftDeletedOrderStatus,
  orderMatchesPaymentStatusFilter,
  orderMatchesStatusFilter,
} from '../../utils/orderStatuses';

const ORDERS_PAGE_SIZE_KEY = 'unityteck_orders_page_size';
function readOrdersPageSize(): number {
  try {
    const raw = localStorage.getItem(ORDERS_PAGE_SIZE_KEY);
    const n = raw ? Number(raw) : 20;
    if ([10, 20, 50, 100].includes(n)) return n;
  } catch {}
  return 20;
}

const RetailInvoiceModal = lazy(() =>
  import('../common/RetailInvoiceModal').then((m) => ({ default: m.RetailInvoiceModal })),
);
const InvoicePreviewModal = lazy(() =>
  import('./invoices/InvoicePreviewModal').then((m) => ({ default: m.InvoicePreviewModal })),
);
const ReturnsManager = lazy(() =>
  import('./orders/ReturnsManager').then((m) => ({ default: m.ReturnsManager })),
);
const CodLedgerModal = lazy(() =>
  import('./orders/CodLedgerModal').then((m) => ({ default: m.CodLedgerModal })),
);
const OrderDetailsModal = lazy(() =>
  import('./orders/OrderDetailsModal').then((m) => ({ default: m.OrderDetailsModal })),
);
const CourierShippingLabelModal = lazy(() =>
  import('./orders/CourierShippingLabelModal').then((m) => ({ default: m.CourierShippingLabelModal })),
);
const ShippingOrderDetailsModal = lazy(() =>
  import('./shipping/ShippingOrderDetailsModal').then((m) => ({ default: m.ShippingOrderDetailsModal })),
);
const OrderStatusSettingsModal = lazy(() =>
  import('./orders/OrderStatusSettingsModal').then((m) => ({ default: m.OrderStatusSettingsModal })),
);
const ExportTemplateModal = lazy(() =>
  import('./orders/ExportTemplateModal').then((m) => ({ default: m.ExportTemplateModal })),
);
const AutomaticAssignmentModal = lazy(() =>
  import('./orders/AutomaticAssignmentModal').then((m) => ({ default: m.AutomaticAssignmentModal })),
);
const PaymentTransactionsModal = lazy(() =>
  import('./orders/PaymentTransactionsModal').then((m) => ({ default: m.PaymentTransactionsModal })),
);
const CreateStoreOrderModal = lazy(() =>
  import('./CreateStoreOrderModal').then((m) => ({ default: m.CreateStoreOrderModal })),
);

/**
 * StoreOrders — Store Admin Order Management (100% Pixel Perfect to Mockups 04 & 05)
 * Reference Mockup 04: designs/Master_Admin_UIUX/04_Orders_List/mockup_consistent/04_orders_list.png
 * Reference Mockup 05: designs/Master_Admin_UIUX/05_Order_Details/mockup_consistent/05_order_details.png
 * Strictly scoped to activeStore.id with identical Holst chrome & styling as Master.
 */
const OrderProductThumb: React.FC<{ src: string; alt: string; className?: string }> = ({
  src,
  alt,
  className = 'w-11 h-11',
}) => {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [src]);
  if (!src || failed) {
    return (
      <div
        className={`${className} rounded-xl border bg-slate-50 dark:bg-slate-900 text-slate-400 flex items-center justify-center shrink-0`}
        style={{ borderColor: 'var(--border)' }}
        aria-hidden
      >
        <Package className="w-4 h-4" />
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      onError={() => setFailed(true)}
      className={`${className} rounded-xl object-cover shrink-0 bg-slate-100 dark:bg-slate-900`}
      style={{ border: '1px solid var(--table-border, rgba(15,23,42,0.16))' }}
    />
  );
};

export const StoreOrders: React.FC = () => {
  const {
    activeStore,
    currentOrders,
    currentProducts,
    updateOrderStatus,
    updateOrder,
    deleteOrder,
    archiveOrder,
    restoreOrder,
    permanentDeleteOrder,
    addOrder,
    createShipmentForOrder,
    currentShipments,
  } = useTenant();
  const { t, money, locale, dir } = usePrefs();
  const { toast, confirm, confirmWithReason } = useToast();

  /** Own lean list — do not wait on TenantContext catalog/customers core gate. */
  const [fastOrders, setFastOrders] = useState<Order[] | null>(null);
  const [ordersListBusy, setOrdersListBusy] = useState(true);
  const [ordersSummary, setOrdersSummary] = useState<OrderSummaryResult | null>(null);
  const ordersFetchGen = useRef(0);

  const [activeTab, setActiveTab] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [orderFilters, setOrderFilters] = useState<OrderFilterState>({
    datePreset: 'all',
    startDate: '',
    endDate: '',
    paymentStatus: 'all',
    shippingStatus: 'all',
    paymentMethod: 'all',
    orderSource: 'all',
    shippingCompany: 'all',
    status: 'all',
  });
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<string>('all');
  const [selectedSource, setSelectedSource] = useState<string>('all');
  const [selectedShippingCompany, setSelectedShippingCompany] = useState<string>('all');
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const closeOrderDetail = useCallback(() => setSelectedOrder(null), []);
  const { requestClose: requestCloseOrderDetail } = useAdminInnerLayer(
    Boolean(selectedOrder),
    closeOrderDetail,
  );
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(() => readOrdersPageSize());
  const handleOrdersPageSizeChange = useCallback((size: number) => {
    setPageSize(size);
    setPage(1);
    try {
      localStorage.setItem(ORDERS_PAGE_SIZE_KEY, String(size));
    } catch {}
  }, []);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showNewOrderModal, setShowNewOrderModal] = useState(false);
  const [headerActionsHost, setHeaderActionsHost] = useState<HTMLElement | null>(() => {
    if (typeof document === 'undefined') return null;
    const host = document.querySelector('[data-orders-header-actions="1"]');
    return host instanceof HTMLElement ? host : null;
  });
  useLayoutEffect(() => {
    const syncHost = () => {
      const host = document.querySelector('[data-orders-header-actions="1"]');
      setHeaderActionsHost(host instanceof HTMLElement ? host : null);
    };
    syncHost();
    const wrap = document.querySelector('[data-store-tab-header-wrap="1"]') || document.body;
    const obs = new MutationObserver(syncHost);
    obs.observe(wrap, { childList: true, subtree: true });
    return () => obs.disconnect();
  }, []);
  const [showMoreFilters, setShowMoreFilters] = useState(false);
  const [activeActionMenuId, setActiveActionMenuId] = useState<string | null>(null);
  const [actionMenuMode, setActionMenuMode] = useState<'main' | 'status'>('main');
  const actionMenuAnchorRef = useRef<HTMLElement | null>(null);

  // Modals state
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);
  const [invoiceConfig, setInvoiceConfig] = useState<any>(() => invoiceService.getTemplateConfig(activeStore.id));
  const orderDetailFetched = useRef(new Set<string>());
  useEffect(() => {
    const row = invoiceOrder && (!invoiceOrder.items || invoiceOrder.items.length === 0) ? invoiceOrder : null;
    if (!activeStore?.id || !row?.id || orderDetailFetched.current.has(row.id)) return;
    orderDetailFetched.current.add(row.id);
    const rowId = row.id;
    let cancelled = false;
    fetchOrder(activeStore.id, rowId)
      .then((full) => {
        if (cancelled || !full) return;
        setInvoiceOrder((prev) => (prev?.id === rowId ? full : prev));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeStore?.id, invoiceOrder]);
  const [showReturnsModal, setShowReturnsModal] = useState(false);
  const [returnsOrder, setReturnsOrder] = useState<Order | null>(null);
  const [showCodLedgerModal, setShowCodLedgerModal] = useState(false);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [detailsModalOrder, setDetailsModalOrder] = useState<Order | null>(null);
  const [showShippingLabelModal, setShowShippingLabelModal] = useState(false);
  const [shippingLabelOrder, setShippingLabelOrder] = useState<Order | null>(null);
  const [showOrderDetailsSheetModal, setShowOrderDetailsSheetModal] = useState(false);
  const [orderDetailsSheetOrder, setOrderDetailsSheetOrder] = useState<Order | null>(null);
  const [orderDetailsSheetLabelUrl, setOrderDetailsSheetLabelUrl] = useState<string | null>(null);

  // Tools & Settings Sub-Modals (Image 1)
  const [showOrderToolsMenu, setShowOrderToolsMenu] = useState(false);
  const [showOrderStatusSettings, setShowOrderStatusSettings] = useState(false);
  const [showExportTemplateModal, setShowExportTemplateModal] = useState(false);
  const [showAutoAssignmentModal, setShowAutoAssignmentModal] = useState(false);
  const [showPaymentTransactionsModal, setShowPaymentTransactionsModal] = useState(false);
  const [bulkStatusOpen, setBulkStatusOpen] = useState(false);
  const orderToolsBtnRef = useRef<HTMLButtonElement | null>(null);
  const bulkStatusBtnRef = useRef<HTMLButtonElement | null>(null);
  const columnsBtnRef = useRef<HTMLButtonElement | null>(null);
  const [showColumnsPopover, setShowColumnsPopover] = useState(false);
  const [columnSearch, setColumnSearch] = useState('');
  const [visibleColumns, setVisibleColumns] = useState<Record<string, boolean>>({
    orderNo: true,
    customer: true,
    products: true,
    total: true,
    cost: true,
    paymentMethod: true,
    orderStatus: true,
    orderSource: true,
    orderDate: true,
    actions: true,
  });

  const orderColVisible = useCallback(
    (id: string) => visibleColumns[id] !== false,
    [visibleColumns],
  );

  const orderTableColSpan = useMemo(() => {
    const keys = [
      'orderNo',
      'customer',
      'products',
      'total',
      'cost',
      'paymentMethod',
      'orderStatus',
      'orderSource',
      'orderDate',
      'actions',
    ];
    return 1 + keys.filter((k) => orderColVisible(k)).length;
  }, [orderColVisible]);

  const orderColumnDefs = useMemo(() => {
    const ar = locale === 'ar';
    return [
      { id: 'orderNo', label: ar ? 'رقم الطلب' : '# Order No.' },
      { id: 'customer', label: ar ? 'العميل' : 'Customer' },
      { id: 'products', label: ar ? 'المنتجات' : 'Products' },
      { id: 'total', label: ar ? 'المبلغ الإجمالي' : 'Total Amount' },
      { id: 'cost', label: commerceTerm('costPrice', ar) },
      { id: 'paymentMethod', label: ar ? 'طريقة الدفع' : 'Payment Method' },
      { id: 'orderStatus', label: ar ? 'حالة الطلب' : 'Order Status' },
      { id: 'orderSource', label: ar ? 'مصدر الطلب' : 'Order Source' },
      { id: 'orderDate', label: ar ? 'تاريخ الطلب' : 'Order Date' },
      { id: 'actions', label: ar ? 'الإجراءات' : 'Actions' },
    ];
  }, [locale]);

  const resetOrderVisibleColumns = () => {
    setVisibleColumns({
      orderNo: true,
      customer: true,
      products: true,
      total: true,
      cost: true,
      paymentMethod: true,
      orderStatus: true,
      orderSource: true,
      orderDate: true,
      actions: true,
    });
  };

  const resetOrderFilters = () => {
    setOrderFilters({
      datePreset: 'all',
      startDate: '',
      endDate: '',
      paymentStatus: 'all',
      shippingStatus: 'all',
      paymentMethod: 'all',
      orderSource: 'all',
      shippingCompany: 'all',
      status: 'all',
    });
    setSelectedSource('all');
    setSelectedShippingCompany('all');
    setSelectedPaymentMethod('all');
    setActiveTab('all');
    setPage(1);
  };

  const applyOrderFilters = (next: OrderFilterState) => {
    setOrderFilters(next);
    if (next.status) setActiveTab(next.status);
    if (next.paymentMethod) setSelectedPaymentMethod(next.paymentMethod);
    if (next.orderSource) setSelectedSource(next.orderSource);
    if (next.shippingCompany) setSelectedShippingCompany(next.shippingCompany);
    setPage(1);
  };

  const hasActiveOrderFilters =
    (orderFilters.status && orderFilters.status !== 'all') ||
    orderFilters.datePreset !== 'all' ||
    orderFilters.paymentStatus !== 'all' ||
    orderFilters.shippingStatus !== 'all' ||
    (orderFilters.paymentMethod && orderFilters.paymentMethod !== 'all') ||
    (orderFilters.orderSource && orderFilters.orderSource !== 'all') ||
    (orderFilters.shippingCompany && orderFilters.shippingCompany !== 'all') ||
    selectedSource !== 'all' ||
    selectedShippingCompany !== 'all' ||
    selectedPaymentMethod !== 'all' ||
    activeTab !== 'all';

  const isAr = locale === 'ar';

  // Instant paint from context if warm; always refresh lean list in parallel.
  useEffect(() => {
    const storeId = activeStore?.id;
    if (!storeId) {
      setFastOrders(null);
      setOrdersSummary(null);
      setOrdersListBusy(false);
      return;
    }
    const gen = ++ordersFetchGen.current;
    const warm = currentOrders;
    setFastOrders(warm.length > 0 ? warm : null);
    setOrdersSummary(null);
    setOrdersListBusy(warm.length === 0);
    let cancelled = false;
    void Promise.all([
      fetchOrders(storeId, { all: true, lean: true }),
      fetchOrdersSummary(storeId).catch(() => null),
    ])
      .then(([orders, summary]) => {
        if (cancelled || gen !== ordersFetchGen.current) return;
        setFastOrders(orders);
        if (summary) setOrdersSummary(summary);
        setOrdersListBusy(false);
      })
      .catch(() => {
        if (cancelled || gen !== ordersFetchGen.current) return;
        if (warm.length > 0) setFastOrders(warm);
        setOrdersListBusy(false);
      });
    return () => {
      cancelled = true;
    };
    // currentOrders read once per store switch for warm paint only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeStore?.id]);

  const orderStatusSignature = (fastOrders ?? currentOrders)
    .map((o) => `${o.id}:${o.status}`)
    .join('|');
  useEffect(() => {
    const storeId = activeStore?.id;
    if (!storeId || !orderStatusSignature) return;
    let cancelled = false;
    fetchOrdersSummary(storeId)
      .then((summary) => {
        if (!cancelled && summary) setOrdersSummary(summary);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeStore?.id, orderStatusSignature]);

  // Keep local list in sync after mutations that update TenantContext.
  useEffect(() => {
    if (!currentOrders.length) return;
    setFastOrders((prev) => {
      if (!prev || prev.length === 0) return currentOrders;
      const prevIds = new Set(prev.map((o) => o.id));
      const curIds = new Set(currentOrders.map((o) => o.id));
      if (prevIds.size !== curIds.size) return currentOrders;
      for (const id of curIds) {
        if (!prevIds.has(id)) return currentOrders;
      }
      // Prefer context row when status/payment changed locally.
      const byId = new Map(currentOrders.map((o) => [o.id, o]));
      return prev.map((o) => byId.get(o.id) || o);
    });
  }, [currentOrders]);

  // Refresh relative "untouched" timers every minute
  const [nowTick, setNowTick] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNowTick(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const isUntouchedOrderStatus = (order: Order): boolean => {
    const s = String(order.status || '').toLowerCase().replace(/[\s-]+/g, '_');
    if (s === 'pending' || s === 'awaiting_payment') return true;
    return (order as { customStatusId?: string }).customStatusId === 'under_review';
  };

  const resolveOrderCreatedAt = (order: Order): Date | null => {
    if (order.createdAt) {
      const fromCreated = parseOrderDate(order.createdAt);
      if (fromCreated) return fromCreated;
    }
    if (order.date && order.time) {
      const combined = parseOrderDate(`${order.date} ${order.time}`);
      if (combined) return combined;
    }
    return getOrderDate(order);
  };

  const formatUntouchedLabel = (order: Order): string | null => {
    void nowTick; // keep relative labels fresh on tick
    if (!isUntouchedOrderStatus(order)) return null;
    const created = resolveOrderCreatedAt(order);
    if (!created) return null;
    const relative = formatRelativeTime(created.toISOString(), locale);
    return isAr ? `بدون معالجة ·${relative}` : `Untouched · ${relative}`;
  };

  const productCostById = useMemo(() => {
    const map = new Map<string, number>();
    (currentProducts || []).forEach((p) => {
      if (!p?.id) return;
      if (typeof p.costPrice === 'number' && Number.isFinite(p.costPrice)) {
        map.set(String(p.id), Number(p.costPrice));
      }
    });
    return map;
  }, [currentProducts]);

  const resolveOrderCost = useCallback(
    (o: Order): number | null => {
      // API lean list attaches estimated `cost` (incl. archived catalog lines).
      const raw = o.cost as unknown;
      if (raw !== null && raw !== undefined && raw !== '') {
        const n = typeof raw === 'number' ? raw : Number(raw);
        if (Number.isFinite(n)) return n;
      }
      const items = o.items;
      if (!Array.isArray(items) || items.length === 0) return null;
      let sum = 0;
      let matched = 0;
      for (let i = 0; i < items.length; i++) {
        const it = items[i] as {
          productId?: string;
          id?: string;
          quantity?: number;
          costPrice?: number | null;
          cost_price?: number | null;
        };
        const pid = it.productId || it.id;
        const qty = Number(it.quantity) || 0;
        const lineRaw = it.costPrice ?? it.cost_price;
        if (lineRaw !== null && lineRaw !== undefined && lineRaw !== '') {
          const unit = typeof lineRaw === 'number' ? lineRaw : Number(lineRaw);
          if (Number.isFinite(unit)) {
            sum += unit * qty;
            matched += 1;
            continue;
          }
        }
        if (!pid) continue;
        const unit = productCostById.get(String(pid));
        if (typeof unit !== 'number') continue;
        sum += unit * qty;
        matched += 1;
      }
      return matched > 0 ? Math.round(sum * 100) / 100 : null;
    },
    [productCostById],
  );

  const resolveItemImage = (
    it?: { image?: string; id?: string; productId?: string; sku?: string; name?: string; nameAr?: string; nameEn?: string } | null,
    summary?: string | null,
  ) => resolveOrderProductImage(currentProducts, it, summary, activeStore?.id);

  const resolveItemName = (
    it?: { name?: string; nameAr?: string; nameEn?: string; sku?: string; productId?: string; id?: string } | null,
    summary?: string | null,
  ) => resolveOrderProductName(currentProducts, it, locale, summary);

  const previewInvoiceDoc = useMemo<InvoiceDocument | null>(() => {
    if (!invoiceOrder) return null;
    const existing = invoiceService.getDocuments(activeStore.id).find(
      (d) => d.orderNumber === invoiceOrder.orderNumber || d.orderId === invoiceOrder.id
    );
    if (existing) return existing;

    const now = new Date().toISOString();
    const items = (invoiceOrder.items || []).map((it, idx) => ({
      id: `it-${idx + 1}`,
      name: it.name,
      sku: it.sku || `SKU-${idx + 1}`,
      quantity: it.quantity || 1,
      unitPrice: it.price,
      discount: 0,
      taxRate: 15,
      taxAmount: it.price * (it.quantity || 1) * 0.15,
      total: (it.price * (it.quantity || 1)) * 1.15,
      image: it.image,
    }));
    const subtotal = invoiceOrder.subtotal || invoiceOrder.total / 1.15;
    const taxAmount = invoiceOrder.tax || subtotal * 0.15;
    const profile = getStoreInvoiceProfile(activeStore.id, activeStore);

    return {
      id: `doc-${invoiceOrder.id}`,
      storeId: activeStore.id,
      documentType: invoiceOrder.status === 'cancelled' ? 'cancelled_order_invoice' : 'order_invoice',
      documentNumber: `INV-2026-${invoiceOrder.orderNumber.replace(/[^0-9]/g, '') || '0100'}`,
      title: 'Commercial Sales Invoice',
      titleAr: 'فاتورة مبيعات تجارية',
      orderId: invoiceOrder.id,
      orderNumber: invoiceOrder.orderNumber,
      issueDate: invoiceOrder.date || now,
      seller: {
        name: profile.nameEn,
        nameAr: profile.nameAr,
        nameEn: profile.nameEn,
        companyName: profile.companyNameEn,
        companyNameAr: profile.companyNameAr,
        companyNameEn: profile.companyNameEn,
        email: profile.email,
        phone: profile.phone,
        address: profile.addressEn,
        addressAr: profile.addressAr,
        addressEn: profile.addressEn,
        city: profile.cityEn,
        cityAr: profile.cityAr,
        country: profile.countryEn,
        countryAr: profile.countryAr,
        vatNumber: profile.vatNumber,
        crNumber: profile.crNumber,
      },
      buyer: {
        name: invoiceOrder.customerName,
        nameAr: invoiceOrder.customerName,
        nameEn: getCustomerDisplayName(invoiceOrder.customerName, 'en'),
        email: invoiceOrder.customerEmail,
        phone: invoiceOrder.customerPhone,
        address: invoiceOrder.deliveryLocation,
        addressAr: invoiceOrder.deliveryLocation,
        addressEn: getLocalizedAddress(invoiceOrder.deliveryLocation, 'en'),
        city: profile.cityEn,
        cityAr: profile.cityAr,
        country: profile.countryEn,
      },
      items,
      subtotal,
      discountAmount: invoiceOrder.discountAmount || 0,
      shippingFee: invoiceOrder.shippingFee || 0,
      taxRate: 15,
      taxAmount,
      grandTotal: invoiceOrder.total,
      amountPaid: invoiceOrder.paymentStatus === 'Paid' ? invoiceOrder.total : 0,
      outstandingBalance: invoiceOrder.paymentStatus === 'Paid' ? 0 : invoiceOrder.total,
      currency: 'SAR',
      status: invoiceOrder.paymentStatus === 'Paid' ? 'paid' : 'issued',
      zatca: {
        invoiceCategory: 'simplified',
        invoiceType: '388',
        // Phase-1 preview until real Fatoora CSID/stamp is wired — QR encodes tags 1–5 only (scannable).
        complianceStatus: 'compliant_preview',
        vatCategoryCode: 'S',
        invoiceHash: generateInvoiceHashSha256(`${activeStore.id}-${invoiceOrder.orderNumber}-${invoiceOrder.total}`),
        qrPayloadBase64: generateZatcaTlvBase64({
          sellerName:
            (profile.nameAr || profile.companyNameAr || profile.nameEn || profile.companyNameEn || '').trim() ||
            activeStore.name ||
            'Store',
          vatNumber: (profile.vatNumber || '').replace(/\s+/g, ''),
          timestamp: (() => {
            const raw = invoiceOrder.date || now;
            const d = new Date(raw);
            return Number.isNaN(d.getTime()) ? now : d.toISOString();
          })(),
          invoiceTotal: invoiceOrder.total,
          vatTotal: taxAmount,
        }),
      },
      isLocked: true,
      auditTrail: [
        {
          id: `aud-${Date.now()}`,
          timestamp: now,
          action: 'issued',
          actorName: 'Store Administrator',
          actorRole: 'admin',
          details: 'Invoice rendered from live store order data.',
        },
      ],
      createdAt: now,
      updatedAt: now,
    };
  }, [invoiceOrder, activeStore]);

  // Editable notes state for Order Details
  const [isEditingCustomerNotes, setIsEditingCustomerNotes] = useState(false);
  const [customerNotesDraft, setCustomerNotesDraft] = useState('');
  const [isEditingInternalNotes, setIsEditingInternalNotes] = useState(false);
  const [internalNotesDraft, setInternalNotesDraft] = useState('');

  // Inline edit drafts for Customer / Shipping / Payment cards
  const [isEditingCustomerInfo, setIsEditingCustomerInfo] = useState(false);
  const [customerInfoDraft, setCustomerInfoDraft] = useState({
    customerName: '',
    customerPhone: '',
    customerEmail: '',
    deliveryLocation: '',
  });
  const [isEditingShippingInfo, setIsEditingShippingInfo] = useState(false);
  const [shippingInfoDraft, setShippingInfoDraft] = useState({
    shippingCompany: '',
    trackingNumber: '',
    shippingStatus: '',
    shippingAddress: '',
  });
  const [isEditingPaymentInfo, setIsEditingPaymentInfo] = useState(false);
  const [paymentInfoDraft, setPaymentInfoDraft] = useState({
    paymentMethod: '',
    paymentStatus: '',
    transactionId: '',
  });
  const [detailSaving, setDetailSaving] = useState(false);

  const detailFieldInputClass =
    'w-full min-w-0 px-2.5 py-1.5 rounded-lg border text-xs font-semibold focus:outline-hidden focus:border-teal-500';
  const detailFieldInputStyle: React.CSSProperties = {
    background: 'var(--input-bg)',
    borderColor: 'var(--border)',
    color: 'var(--input-fg)',
  };

  useEffect(() => {
    setIsEditingCustomerInfo(false);
    setIsEditingShippingInfo(false);
    setIsEditingPaymentInfo(false);
    setIsEditingCustomerNotes(false);
    setIsEditingInternalNotes(false);
  }, [selectedOrder?.id]);

  const storeOrders = fastOrders ?? currentOrders;

  // Active vs soft-deleted vs Archived — soft "Deleted" status leaves the main list
  const activeOrders = useMemo(
    () => storeOrders.filter((o) => !o.isArchived && !isSoftDeletedOrderStatus(o.status)),
    [storeOrders],
  );
  const softDeletedOrders = useMemo(
    () => storeOrders.filter((o) => !o.isArchived && isSoftDeletedOrderStatus(o.status)),
    [storeOrders],
  );
  const archivedOrders = useMemo(() => storeOrders.filter((o) => Boolean(o.isArchived)), [storeOrders]);

  const orderDetailHydrated = useRef(new Set<string>());
  useEffect(() => {
    const storeId = activeStore?.id;
    const rowId = selectedOrder?.id;
    const hasItems = Array.isArray(selectedOrder?.items) && selectedOrder.items.length > 0;
    if (!storeId || !rowId || (hasItems && orderDetailHydrated.current.has(rowId))) return;
    let cancelled = false;
    fetchOrder(storeId, rowId)
      .then((full) => {
        if (cancelled || !full) return;
        orderDetailHydrated.current.add(rowId);
        setSelectedOrder((prev) => (prev?.id === rowId ? { ...prev, ...full } : prev));
      })
      .catch(() => {
        orderDetailHydrated.current.delete(rowId);
      });
    return () => {
      cancelled = true;
    };
  }, [activeStore?.id, selectedOrder?.id, selectedOrder?.items?.length]);

  // Lean list rows omit line items. Keep the hydrated detail payload when the list row is thinner.
  const currentSelectedOrder = useMemo(() => {
    if (!selectedOrder) return null;
    const lean = storeOrders.find((o) => o.id === selectedOrder.id);
    if (!lean) return selectedOrder;
    const leanCount = Array.isArray(lean.items) ? lean.items.length : 0;
    const fullCount = Array.isArray(selectedOrder.items) ? selectedOrder.items.length : 0;
    if (fullCount > leanCount) {
      return {
        ...lean,
        ...selectedOrder,
        items: selectedOrder.items,
        status: lean.status || selectedOrder.status,
      };
    }
    return { ...selectedOrder, ...lean, items: fullCount ? selectedOrder.items : lean.items };
  }, [storeOrders, selectedOrder]);

  // ── 4 KPI Summary Cards matching Image 1 & Mockup 04 (Store Scoped) ──
  const kpi = useMemo(() => {
    const byStatus = ordersSummary?.by_status || {};
    const summaryTotal = ordersSummary?.total;
    const pendingOrders = activeOrders.filter((o) => isUntouchedOrderStatus(o));
    const pendingFromList = pendingOrders.length;
    const inProgressFromList = activeOrders.filter(
      (o) => o.status === 'processing' || o.status === 'shipped' || o.status === 'out_for_delivery'
    ).length;
    const deliveredFromList = activeOrders.filter((o) => isOrderDoneStatus(o.status)).length;
    const softDeletedFromSummary = Number(byStatus.deleted || 0);

    const pendingFromSummary =
      Number(byStatus.pending || 0) +
      Number(byStatus.awaiting_payment || 0) +
      Number(byStatus.pending_review || 0) +
      Number(byStatus.under_review || 0);
    const inProgressFromSummary =
      Number(byStatus.processing || 0) +
      Number(byStatus.shipped || 0) +
      Number(byStatus.out_for_delivery || 0) +
      Number(byStatus.preparing || 0);
    const deliveredFromSummary =
      Number(byStatus.completed || 0) + Number(byStatus.delivered || 0);

    // Total = active only (exclude soft-deleted + archived). Summary may still count deleted.
    const total =
      typeof summaryTotal === 'number'
        ? Math.max(0, summaryTotal - softDeletedFromSummary)
        : activeOrders.length;
    const pending = ordersSummary ? pendingFromSummary : pendingFromList;
    const inProgress = ordersSummary ? inProgressFromSummary : inProgressFromList;
    const delivered = ordersSummary ? deliveredFromSummary : deliveredFromList;

    const totalGrowth = orderStatusGrowth(activeOrders);
    const pendingGrowth = orderStatusGrowth(activeOrders, (o) => isUntouchedOrderStatus(o));
    const inProgressGrowth = orderStatusGrowth(
      activeOrders,
      (o) => o.status === 'processing' || o.status === 'shipped' || o.status === 'out_for_delivery',
    );
    const deliveredGrowth = orderStatusGrowth(activeOrders, (o) => isOrderDoneStatus(o.status));

    let oldestPendingLabel: string | null = null;
    if (pendingOrders.length > 0) {
      let oldest: Date | null = null;
      for (const o of pendingOrders) {
        const d = resolveOrderCreatedAt(o);
        if (!d) continue;
        if (!oldest || d.getTime() < oldest.getTime()) oldest = d;
      }
      if (oldest) {
        const relative = formatRelativeTime(oldest.toISOString(), locale);
        oldestPendingLabel = isAr
          ? `أقدم بدون معالجة ·${relative}`
          : `Oldest untouched · ${relative}`;
      }
    }

    return {
      total,
      pending,
      inProgress,
      delivered,
      oldestPendingLabel,
      totalGrowth,
      pendingGrowth,
      inProgressGrowth,
      deliveredGrowth,
    };
  }, [activeOrders, isAr, locale, nowTick, ordersSummary]);

  const renderKpiTrend = (
    growth: { pct: number; hasData: boolean },
    opts?: { preferDownWhenNegative?: boolean },
  ) => {
    const vsLabel = isAr ? 'مقارنة بآخر 30 يوم' : 'vs. last 30 days';
    if (!growth.hasData) {
      return (
        <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400 mt-1">
          {isAr ? 'لا بيانات مقارنة بعد' : 'No comparison data yet'}
        </div>
      );
    }
    const up = growth.pct >= 0;
    const Icon = up ? TrendingUp : TrendingDown;
    const tone =
      up
        ? 'text-emerald-700 dark:text-emerald-400'
        : 'text-rose-700 dark:text-rose-400';
    void opts;
    return (
      <div className={`text-[10px] font-bold mt-1 flex items-center gap-0.5 ${tone}`}>
        <Icon className="w-3 h-3" />
        <span>{Math.abs(growth.pct)}%</span>
        <span className="font-medium text-slate-500 dark:text-slate-400">{vsLabel}</span>
      </div>
    );
  };

  // ── Filtered & Paginated orders ──
  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    const sourceList =
      activeTab === 'archived'
        ? archivedOrders
        : activeTab === 'deleted'
          ? softDeletedOrders
          : activeOrders;

    return sourceList.filter((o) => {
      const matchesSearch =
        !q ||
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerPhone.includes(q);

      const effectivePaymentMethod = orderFilters.paymentMethod || selectedPaymentMethod;
      const matchesPayment = orderMatchesPaymentMethodFilter(o.paymentMethod, effectivePaymentMethod);

      const effectiveSource = orderFilters.orderSource || selectedSource;
      const matchesSource = (() => {
        if (effectiveSource === 'all') return true;
        const src = (o.source || '').toLowerCase();
        const target = String(effectiveSource).toLowerCase();
        if (!src || !target) return false;
        return src === target || src.includes(target) || target.includes(src);
      })();

      const effectiveShippingCompany = orderFilters.shippingCompany || selectedShippingCompany;
      const matchesShippingCompany = (() => {
        if (effectiveShippingCompany === 'all') return true;
        const company = String(o.shippingCompany || '').toLowerCase();
        const target = String(effectiveShippingCompany).toLowerCase();
        if (!company) return false;
        if (company === target || company.includes(target) || target.includes(company)) return true;
        if (target === 'smsa') return company.includes('smsa') || company.includes('سمسا');
        if (target === 'redbox') return company.includes('redbox') || company.includes('red box') || company.includes('ريدبوكس');
        if (target === 'aymakan') return company.includes('aymakan') || company.includes('أي مكان');
        if (target === 'j&t express') return company.includes('j&t') || company.includes('j and t') || company.includes('جي اند تي');
        if (target === 'free shipping') return company.includes('free') || company.includes('شحن مجاني');
        return false;
      })();

      // Payment Status — Paid aliases + amount_paid (real fields only)
      const matchesPaymentStatus = orderMatchesPaymentStatusFilter(o, orderFilters.paymentStatus);

      // Shipping Status filter
      const matchesShippingStatus = (() => {
        if (orderFilters.shippingStatus === 'all') return true;
        const ss = (o.shippingStatus || (o as any).fulfillmentStatus || '').toLowerCase();
        const target = orderFilters.shippingStatus.toLowerCase();
        if (ss === target) return true;
        if (target === 'not shipped') return !ss || ss.includes('not') || ss === 'pending';
        if (target === 'ready to ship') return ss.includes('ready') || o.status === 'processing';
        if (target === 'handed to carrier') return ss.includes('carrier') || ss.includes('dispatched');
        if (target === 'in transit') return ss.includes('transit') || o.status === 'shipped';
        if (target === 'delivered') return ss.includes('delivered') || isOrderDoneStatus(o.status);
        if (target === 'delivery failed') return ss.includes('fail');
        if (target === 'delayed') return ss.includes('delay');
        return false;
      })();

      // Date Range filter
      const matchesDate = (() => {
        if (orderFilters.datePreset === 'all') return true;
        const orderDate = new Date(o.date);
        const now = new Date();
        if (isNaN(orderDate.getTime())) return true;

        if (orderFilters.datePreset === 'today') {
          return orderDate.toDateString() === now.toDateString();
        }
        if (orderFilters.datePreset === 'last_7_days') {
          const past = new Date();
          past.setDate(now.getDate() - 7);
          return orderDate >= past && orderDate <= now;
        }
        if (orderFilters.datePreset === 'last_30_days') {
          const past = new Date();
          past.setDate(now.getDate() - 30);
          return orderDate >= past && orderDate <= now;
        }
        if (orderFilters.datePreset === 'this_month') {
          return (
            orderDate.getMonth() === now.getMonth() &&
            orderDate.getFullYear() === now.getFullYear()
          );
        }
        if (orderFilters.datePreset === 'custom') {
          if (!orderFilters.startDate && !orderFilters.endDate) return true;
          const from = orderFilters.startDate
            ? new Date(orderFilters.startDate)
            : new Date(0);
          const to = orderFilters.endDate
            ? new Date(new Date(orderFilters.endDate).setHours(23, 59, 59, 999))
            : new Date(8640000000000000);
          return orderDate >= from && orderDate <= to;
        }
        return true;
      })();

      if (
        !matchesSearch ||
        !matchesPayment ||
        !matchesSource ||
        !matchesShippingCompany ||
        !matchesPaymentStatus ||
        !matchesShippingStatus ||
        !matchesDate
      ) {
        return false;
      }

      // Order Status tab / filter — completed ↔ delivered = same KPI Delivered bucket
      // Soft-deleted list already scoped; "all" on that tab still shows every soft-deleted row.
      if (activeTab === 'deleted') return true;
      return orderMatchesStatusFilter(o.status, activeTab);
    });
  }, [activeOrders, archivedOrders, softDeletedOrders, search, selectedPaymentMethod, selectedSource, selectedShippingCompany, orderFilters, activeTab]);

  const handleArchiveSingleOrder = async (ord: Order) => {
    const ok = await confirm({
      title: t('archiveOrderConfirmTitle') || (isAr ? 'أرشفة الطلب' : 'Archive Order'),
      message: (t('archiveOrderConfirmMsg') || (isAr ? 'هل أنت متأكد من نقل الطلب {number} إلى الأرشيف؟ يمكنك استعادته في أي وقت من قسم الأرشيف.' : 'Are you sure you want to move order {number} to the archive? You can restore it anytime.')).replace('{number}', ord.orderNumber),
      confirmLabel: t('archiveOrder') || (isAr ? 'نقل إلى الأرشيف' : 'Move to Archive'),
      cancelLabel: isAr ? 'إلغاء' : 'Cancel',
      danger: false,
    });
    if (ok) {
      archiveOrder(ord.id, ord.storeId);
      if (selectedOrder?.id === ord.id) {
        setSelectedOrder(null);
      }
      toast(t('archiveOrderSuccess') || (isAr ? 'تم نقل الطلب إلى الأرشيف بنجاح' : 'Order moved to archive successfully'), 'success');
    }
  };

  const handleRestoreSingleOrder = async (ord: Order) => {
    const ok = await confirm({
      title: t('restoreOrderConfirmTitle') || (isAr ? 'استعادة الطلب' : 'Restore Order'),
      message: (t('restoreOrderConfirmMsg') || (isAr ? 'هل أنت متأكد من استعادة الطلب {number} إلى قائمة الطلبات النشطة؟' : 'Are you sure you want to restore order {number} back to active orders?')).replace('{number}', ord.orderNumber),
      confirmLabel: t('restoreOrder') || (isAr ? 'استعادة الطلب' : 'Restore Order'),
      cancelLabel: isAr ? 'إلغاء' : 'Cancel',
      danger: false,
    });
    if (ok) {
      restoreOrder(ord.id, ord.storeId);
      if (selectedOrder?.id === ord.id) {
        setSelectedOrder((prev) => (prev ? { ...prev, isArchived: false } : null));
      }
      toast(t('restoreOrderSuccess') || (isAr ? 'تمت استعادة الطلب بنجاح' : 'Order restored successfully'), 'success');
    }
  };

  const handlePermanentDeleteSingleOrder = async (ord: Order) => {
    const reason = await confirmWithReason({
      title: t('permanentDeleteOrderConfirmTitle') || (isAr ? 'حذف الطلب نهائياً' : 'Permanently Delete Order'),
      message: (t('permanentDeleteOrderConfirmMsg') || (isAr ? 'هل أنت متأكد من الحذف النهائي للطلب {number}؟ اكتب سبب الحذف للمتابعة. هذا الإجراء نهائي!' : 'Are you sure you want to permanently delete order {number}? Enter a reason to continue. This cannot be undone!')).replace('{number}', ord.orderNumber),
      confirmLabel: t('permanentDeleteOrder') || (isAr ? 'حذف نهائي' : 'Delete Permanently'),
      cancelLabel: isAr ? 'إلغاء' : 'Cancel',
      danger: true,
      reasonRequired: true,
      reasonLabel: isAr ? 'سبب الحذف' : 'Reason for deletion',
      reasonPlaceholder: isAr
        ? 'مثال: طلب مكرر، خطأ في البيانات، طلب تجريبي…'
        : 'e.g. Duplicate order, data error, test order…',
    });
    if (reason == null) return;
    const deleted = await permanentDeleteOrder(ord.id, ord.storeId, reason);
    if (!deleted) {
      toast(
        isAr ? 'تعذر حذف الطلب. تحقق من الصلاحيات أو حاول مرة أخرى.' : 'Could not delete the order. Check permissions or try again.',
        'error',
      );
      return;
    }
    if (selectedOrder?.id === ord.id) {
      setSelectedOrder(null);
    }
    toast(t('permanentDeleteOrderSuccess') || (isAr ? 'تم حذف الطلب نهائياً بنجاح' : 'Order permanently deleted'), 'success');
  };

  const handleBulkArchive = async () => {
    if (selectedOrderIds.length === 0) return;
    const count = selectedOrderIds.length;
    const ok = await confirm({
      title: t('archiveOrderConfirmTitle') || (isAr ? 'أرشفة الطلبات المحددة' : 'Archive Selected Orders'),
      message: isAr ? `هل أنت متأكد من نقل${count}طلبات محددة إلى الأرشيف؟` : `Are you sure you want to move ${count} selected orders to the archive?`,
      confirmLabel: t('bulkArchiveOrders') || (isAr ? 'أرشفة المحدد' : 'Archive Selected'),
      cancelLabel: isAr ? 'إلغاء' : 'Cancel',
      danger: false,
    });
    if (ok) {
      selectedOrderIds.forEach((id) => archiveOrder(id, activeStore.id));
      setSelectedOrderIds([]);
      toast(isAr ? `تم نقل${count}طلبات إلى الأرشيف بنجاح` : `${count} orders moved to archive`, 'success');
    }
  };

  const handleBulkRestore = async () => {
    if (selectedOrderIds.length === 0) return;
    const count = selectedOrderIds.length;
    const ok = await confirm({
      title: t('restoreOrderConfirmTitle') || (isAr ? 'استعادة الطلبات المحددة' : 'Restore Selected Orders'),
      message: isAr ? `هل أنت متأكد من استعادة${count}طلبات محددة إلى القائمة النشطة؟` : `Are you sure you want to restore ${count} selected orders?`,
      confirmLabel: t('bulkRestoreOrders') || (isAr ? 'استعادة المحدد' : 'Restore Selected'),
      cancelLabel: isAr ? 'إلغاء' : 'Cancel',
      danger: false,
    });
    if (ok) {
      selectedOrderIds.forEach((id) => restoreOrder(id, activeStore.id));
      setSelectedOrderIds([]);
      toast(isAr ? `تمت استعادة${count}طلبات بنجاح` : `${count} orders restored successfully`, 'success');
    }
  };

  const handleBulkPermanentDelete = async () => {
    if (selectedOrderIds.length === 0) return;
    const count = selectedOrderIds.length;
    const ok = await confirm({
      title: t('permanentDeleteOrderConfirmTitle') || (isAr ? 'حذف نهائي للطلبات المحددة' : 'Permanently Delete Selected Orders'),
      message: isAr ? `هل أنت متأكد من حذف${count}طلبات محددة نهائياً؟ هذا الإجراء لا يمكن التراجع عنه!` : `Are you sure you want to permanently delete ${count} selected orders? This cannot be undone!`,
      confirmLabel: t('bulkPermanentDeleteOrders') || (isAr ? 'حذف نهائي للمحدد' : 'Permanently Delete Selected'),
      cancelLabel: isAr ? 'إلغاء' : 'Cancel',
      danger: true,
    });
    if (ok) {
      const results = await Promise.all(
        selectedOrderIds.map((id) => permanentDeleteOrder(id, activeStore.id)),
      );
      const deletedCount = results.filter(Boolean).length;
      setSelectedOrderIds([]);
      if (deletedCount === 0) {
        toast(
          isAr ? 'تعذر حذف الطلبات المحددة.' : 'Could not delete the selected orders.',
          'error',
        );
        return;
      }
      toast(
        isAr ? `تم الحذف النهائي لـ${deletedCount}طلبات` : `${deletedCount} orders permanently deleted`,
        'success',
      );
    }
  };

  const handleBulkUpdateStatus = (newStatus: OrderStatus) => {
    if (selectedOrderIds.length === 0) return;
    const count = selectedOrderIds.length;
    selectedOrderIds.forEach((id) => updateOrderStatus(id, newStatus, activeStore.id));
    setSelectedOrderIds([]);
    if (isSoftDeletedOrderStatus(newStatus)) {
      toast(
        isAr
          ? `تم وضع علامة محذوف على ${count} طلبات (اختفت من القائمة النشطة). للحذف النهائي استخدم «حذف نهائي».`
          : `Marked ${count} orders as Deleted (hidden from active list). Use “Delete Permanently” to remove them.`,
        'success',
      );
      return;
    }
    toast(
      isAr
        ? `تم تحديث حالة ${count} طلبات إلى "${newStatus}" بنجاح`
        : `Updated status for ${count} orders to ${newStatus}`,
      'success',
    );
  };

  const handleExportOrders = (
    ordersToExport: Order[],
    format: 'xlsx' | 'csv' = 'csv',
    filename?: string,
    fieldIds: string[] = DEFAULT_ORDER_EXPORT_FIELDS,
  ) => {
    if (ordersToExport.length === 0) {
      toast(isAr ? 'لا توجد طلبات للتصدير' : 'No orders to export', 'error');
      return;
    }
    const stamp = Date.now();
    const resolvedName =
      filename ||
      (format === 'xlsx' ? `orders_${stamp}.xls` : `orders_${stamp}.csv`);
    exportOrdersSpreadsheet(ordersToExport, {
      format,
      filename: resolvedName,
      fieldIds,
      locale,
      sheetName: isAr ? 'الطلبات' : 'Orders',
    });
    toast(
      format === 'xlsx'
        ? isAr
          ? `تم تصدير ${ordersToExport.length} طلب إلى إكسل`
          : `Exported ${ordersToExport.length} orders to Excel`
        : isAr
          ? `تم تصدير ${ordersToExport.length} طلب إلى ملف نصي`
          : `Exported ${ordersToExport.length} orders to CSV`,
      'success',
    );
  };

  /** @deprecated use handleExportOrders — kept for bulk bar call sites during migration */
  const handleExportCsv = (ordersToExport: Order[], filename = 'orders_export.csv') => {
    const format = filename.toLowerCase().endsWith('.xlsx') ? 'xlsx' : 'csv';
    handleExportOrders(ordersToExport, format, filename);
  };

  /**
   * CSV import → real createOrder API (store_id isolated).
   * Columns: Customer Name, Phone, Email, City, Payment Method, SKU, Quantity
   * Skips rows missing name/phone/SKU — never invents products or totals.
   */
  const handleImportOrdersCsv = (file: File) => {
    const reader = new FileReader();
    reader.onload = async () => {
      const text = String(reader.result || '');
      const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      if (lines.length < 2) {
        toast(isAr ? 'الملف فارغ أو غير صالح' : 'File is empty or invalid', 'error');
        return;
      }
      const parseRow = (line: string): string[] => {
        const cells: string[] = [];
        let inside = false;
        let cur = '';
        for (let i = 0; i < line.length; i++) {
          const ch = line[i];
          if (ch === '"') inside = !inside;
          else if ((ch === ',' || ch === ';') && !inside) {
            cells.push(cur.trim().replace(/^"|"$/g, ''));
            cur = '';
          } else cur += ch;
        }
        cells.push(cur.trim().replace(/^"|"$/g, ''));
        return cells;
      };
      const header = parseRow(lines[0]).map((h) => h.toLowerCase().replace(/\s+/g, ''));
      const idx = (keys: string[]) => header.findIndex((h) => keys.includes(h));
      const nameI = idx(['customername', 'name', 'اسمالعميل', 'الاسم']);
      const phoneI = idx(['phone', 'customer', 'الجوال', 'الهاتف']);
      const emailI = idx(['email', 'البريد', 'البريدالإلكتروني']);
      const cityI = idx(['city', 'المدينة']);
      const payI = idx(['paymentmethod', 'payment', 'طريقةالدفع']);
      const skuI = idx(['sku', 'productsku', 'رمزالمنتج']);
      const qtyI = idx(['quantity', 'qty', 'الكمية']);

      let imported = 0;
      let skipped = 0;
      for (let i = 1; i < lines.length; i++) {
        const cols = parseRow(lines[i]);
        const name = (nameI >= 0 ? cols[nameI] : cols[0] || '').trim();
        const phone = (phoneI >= 0 ? cols[phoneI] : cols[1] || '').trim();
        const sku = (skuI >= 0 ? cols[skuI] : '').trim();
        const qty = Math.max(1, parseInt(qtyI >= 0 ? cols[qtyI] : '1', 10) || 1);
        if (!name || !phone || !sku) {
          skipped += 1;
          continue;
        }
        const product = currentProducts.find(
          (p) => String(p.sku || '').toLowerCase() === sku.toLowerCase() || p.id === sku,
        );
        if (!product) {
          skipped += 1;
          continue;
        }
        const unit = Number(product.discountedPrice ?? product.price ?? 0);
        const email = (emailI >= 0 ? cols[emailI] : '').trim();
        const city = (cityI >= 0 ? cols[cityI] : '').trim();
        const paymentMethod = (payI >= 0 ? cols[payI] : '').trim() || 'COD';
        try {
          await addOrder(
            {
              customerName: name,
              customerPhone: phone,
              customerEmail: email,
              deliveryLocation: city || undefined,
              shippingAddress: city || undefined,
              paymentMethod,
              paymentStatus: 'Pending',
              status: 'pending',
              source: 'Direct',
              items: [
                {
                  productId: product.id,
                  productName: product.name,
                  name: product.name,
                  quantity: qty,
                  unitPrice: unit,
                  price: unit,
                  subtotal: unit * qty,
                },
              ],
              itemsCount: qty,
              total: unit * qty,
              currency: 'SAR',
            } as any,
            activeStore.id,
          );
          imported += 1;
        } catch {
          skipped += 1;
        }
      }
      if (imported === 0) {
        toast(
          isAr
            ? 'لم يُستورد أي طلب (يتطلب الاسم والهاتف ورمز منتج موجود)'
            : 'No orders imported (name + phone + existing SKU required)',
          'warning',
        );
      } else {
        toast(
          isAr
            ? `تم استيراد ${imported} طلب${skipped ? ` · تخطي ${skipped}` : ''}`
            : `Imported ${imported} order(s)${skipped ? ` · skipped ${skipped}` : ''}`,
          'success',
        );
      }
    };
    reader.readAsText(file, 'utf-8');
  };

  const totalCount = filteredOrders.length;
  const pageCount = Math.max(1, Math.ceil(totalCount / pageSize));
  const safePage = Math.min(page, pageCount);
  const pagedOrders = filteredOrders.slice((safePage - 1) * pageSize, safePage * pageSize);

  const toggleSelectAll = () => {
    if (selectedOrderIds.length === pagedOrders.length && pagedOrders.length > 0) {
      setSelectedOrderIds([]);
    } else {
      setSelectedOrderIds(pagedOrders.map((o) => o.id));
    }
  };

  const toggleSelectOrder = (id: string) => {
    setSelectedOrderIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    toast(`${text} copied to clipboard!`, 'info');
    setTimeout(() => setCopiedId(null), 2000);
  };

  // ── Source Icon Renderer (real brand marks) ──
  const getSourceIcon = (source: string) => {
    if (source === 'AI Assistant') return <Bot className="w-4 h-4 text-cyan-600 shrink-0" />;
    if (source === 'Referral') return <Share2 className="w-4 h-4 text-purple-600 shrink-0" />;
    return <OrderSourceIcon source={source} className="w-4 h-4 shrink-0" />;
  };

  // ── Payment Badge Renderer (official PNG tiles — same as Create Order) ──
  const getPaymentBadge = (method: string) => {
    const label = localizePaymentMethod(method, locale);
    return (
      <span className="inline-flex items-center gap-1.5 font-bold text-xs max-w-full" style={{ color: 'var(--text)' }}>
        <PaymentMethodMark method={method} className="h-6 w-6" iconOnly />
        <span className="truncate">{label}</span>
      </span>
    );
  };

  // ── Status Chip Renderer (catalog labels — exact AR/EN) ──
  const getStatusBadge = (status: OrderStatus | string) => {
    const s = String(status || '').toLowerCase().replace(/[\s-]+/g, '_');
    const label = localizeOrderStatus(s === 'awaiting_payment' ? 'pending' : status, locale);
    const tone =
      s === 'delivered' || s === 'completed'
        ? 'bg-[#EBF8F2] text-[#059669] border-[#A7F3D0] dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800'
        : s === 'processing'
          ? 'bg-[#EBF4FE] text-[#2563EB] border-[#BFDBFE] dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-800'
          : s === 'pending' || s === 'awaiting_payment' || s === 'partially_paid'
            ? 'bg-[#FEF6EB] text-[#D97706] border-[#FDE68A] dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800'
            : s === 'pending_review'
              ? 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800'
              : s === 'approved'
                ? 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/40 dark:text-teal-300 dark:border-teal-800'
              : s === 'shipped'
                ? 'bg-[#F3EBFD] text-[#7C3AED] border-[#DDD6FE] dark:bg-purple-950/40 dark:text-purple-400 dark:border-purple-800'
                : s === 'out_for_delivery'
                  ? 'bg-[#FEF7EB] text-[#B45309] border-[#FDE68A] dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800'
                  : s === 'cancelled' || s === 'canceled' || s === 'deleted'
                    ? 'bg-[#FEEBEB] text-[#DC2626] border-[#FECACA] dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-800'
                    : s === 'returned' || s === 'return_in_progress'
                      ? 'bg-[#FFF1F2] text-[#E11D48] border-[#FFE4E6] dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-800'
                      : s === 'draft' || s === 'rfq'
                        ? 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
                        : s === 'cancellation_requested' || s === 'cancellation_pending'
                          ? 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700 animate-pulse'
                          : 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
    return (
      <span className={`px-3 py-1 rounded-full text-[11px] font-bold border whitespace-nowrap ${tone}`}>
        {label}
      </span>
    );
  };

  // ────────────────────────────────────────────────
  //  ORDER DETAILS VIEW (S4.orders · Mockup 05 Exact Match)
  // ────────────────────────────────────────────────
  if (currentSelectedOrder) {
    const o = currentSelectedOrder;
    // Real line items only — never invent flower SKUs / Unsplash placeholders
    const items = Array.isArray(o.items) ? o.items : [];

    const itemsSubtotal = items.reduce(
      (sum, it) => sum + (Number(it.price) || 0) * (Number(it.quantity) || 0),
      0,
    );
    const subtotal = typeof o.subtotal === 'number' && o.subtotal > 0 ? o.subtotal : itemsSubtotal;
    const shippingForGap =
      typeof o.shippingFee === 'number' && Number.isFinite(o.shippingFee) ? o.shippingFee : 0;
    const taxForGap = typeof o.tax === 'number' ? o.tax : 0;
    const storedGap =
      typeof o.total === 'number'
        ? Math.max(0, Math.round((subtotal + shippingForGap + taxForGap - o.total) * 100) / 100)
        : 0;
    const discount =
      typeof o.discountAmount === 'number' && o.discountAmount > 0 ? o.discountAmount : storedGap;
    const shipping =
      typeof o.shippingFee === 'number' && Number.isFinite(o.shippingFee) ? o.shippingFee : null;
    const tax = typeof o.tax === 'number' ? o.tax : 0;
    const grandTotal =
      typeof o.total === 'number'
        ? o.total
        : Math.max(0, subtotal - discount + (shipping ?? 0) + tax);
    const shippingFeeLabel =
      shipping == null
        ? '—'
        : shipping === 0
          ? isAr
            ? 'مجاني'
            : 'Free'
          : money(shipping);

    // Timeline: API timeline only, else a single real "placed" step — never invent full journey
    const timeline =
      o.timeline && o.timeline.length > 0
        ? o.timeline
        : o.date || o.createdAt
          ? [
              {
                date: o.date || (o.createdAt ? String(o.createdAt).slice(0, 10) : ''),
                time: o.time || '',
                title: t('orderPlaced'),
                description: t('orderPlacedDesc'),
                status: (String(o.status || 'pending').toLowerCase() as
                  | 'pending'
                  | 'processing'
                  | 'shipped'
                  | 'out_for_delivery'
                  | 'delivered'
                  | 'cancelled'),
              },
            ]
          : [];

    const saveOrderPatch = async (
      patch: Partial<Order>,
      onSuccess: () => void,
      successMsg: string,
    ) => {
      if (detailSaving) return;
      setDetailSaving(true);
      try {
        await updateOrder(o.id, patch, activeStore?.id);
        onSuccess();
        toast(successMsg, 'success');
      } catch (err: unknown) {
        const msg =
          err instanceof Error && err.message
            ? err.message
            : isAr
              ? 'تعذر حفظ التعديلات'
              : 'Could not save changes';
        toast(msg, 'error');
      } finally {
        setDetailSaving(false);
      }
    };

    const handleSaveCustomerNotes = () =>
      void saveOrderPatch(
        { customerNotes: customerNotesDraft },
        () => setIsEditingCustomerNotes(false),
        isAr ? 'تم حفظ ملاحظات العميل' : 'Customer notes saved',
      );

    const handleSaveInternalNotes = () =>
      void saveOrderPatch(
        { internalNotes: internalNotesDraft },
        () => setIsEditingInternalNotes(false),
        isAr ? 'تم حفظ الملاحظات الداخلية' : 'Internal notes saved',
      );

    const handleSaveCustomerInfo = () => {
      const name = customerInfoDraft.customerName.trim();
      const phone = customerInfoDraft.customerPhone.trim();
      void saveOrderPatch(
        {
          customerName: name || o.customerName,
          customerPhone: phone || o.customerPhone,
          customerEmail: customerInfoDraft.customerEmail.trim() || undefined,
          deliveryLocation: customerInfoDraft.deliveryLocation.trim(),
        },
        () => setIsEditingCustomerInfo(false),
        isAr ? 'تم تحديث بيانات العميل' : 'Customer information updated',
      );
    };

    const handleSaveShippingInfo = () => {
      const address = shippingInfoDraft.shippingAddress.trim();
      void saveOrderPatch(
        {
          shippingCompany: shippingInfoDraft.shippingCompany.trim() || undefined,
          trackingNumber: shippingInfoDraft.trackingNumber.trim() || undefined,
          shippingStatus: (shippingInfoDraft.shippingStatus.trim() || undefined) as Order['shippingStatus'],
          shippingAddress: address || undefined,
          deliveryLocation: address || o.deliveryLocation,
        },
        () => setIsEditingShippingInfo(false),
        isAr ? 'تم تحديث بيانات الشحن' : 'Shipping information updated',
      );
    };

    const handleSavePaymentInfo = () =>
      void saveOrderPatch(
        {
          paymentMethod: (paymentInfoDraft.paymentMethod.trim() || o.paymentMethod) as Order['paymentMethod'],
          paymentStatus: (paymentInfoDraft.paymentStatus.trim() || o.paymentStatus) as Order['paymentStatus'],
          transactionId: paymentInfoDraft.transactionId.trim() || undefined,
        },
        () => setIsEditingPaymentInfo(false),
        isAr ? 'تم تحديث بيانات الدفع' : 'Payment information updated',
      );

    return (
      <AdminPageShell className="pb-40 max-w-[1600px] mx-auto space-y-5">
        {/* ── BREADCRUMBS & TOP HEADER ROW ── */}
        <div className="relative z-0 flex flex-col sm:flex-row sm:items-start justify-between gap-3 sm:gap-4 min-w-0">
          <div className="min-w-0 flex-1">
            {/* Breadcrumb matching mockup: < Orders < #10284 */}
            <div className="flex items-center gap-2 text-xs mb-1 font-semibold min-w-0" style={{ color: 'var(--muted)' }}>
              <button
                type="button"
                onClick={() => requestCloseOrderDetail()}
                className="hover:underline flex items-center gap-1 cursor-pointer transition-colors shrink-0"
                style={{ color: 'var(--accent)' }}
              >
                <ChevronLeft className="w-3.5 h-3.5 rtl:rotate-180" />
                <span>{t('navOrders')}</span>
              </button>
              <span className="shrink-0">/</span>
              <span className="font-mono font-bold truncate" style={{ color: 'var(--text)' }}>
                {o.orderNumber}
              </span>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 flex-wrap min-w-0">
              <h1 className="text-xl sm:text-3xl font-black tracking-tight truncate" style={{ color: 'var(--text)' }}>
                {t('orderTitle')} {o.orderNumber}
              </h1>
              {getStatusBadge(o.status)}
              {o.isArchived && (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold inline-flex items-center gap-1 border border-amber-300 dark:border-amber-700 bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200">
                  <Archive className="w-3 h-3" />
                  {isAr ? 'مؤرشف' : 'Archived'}
                </span>
              )}
            </div>
            <p className="text-xs mt-1" style={{ color: 'var(--muted)' }}>
              {t('orderPlacedAt')
                .replace('{date}', formatDisplayDate(o.date || '', locale) || '—')
                .replace('{time}', formatDisplayTime(o.time || '', locale) || '—')
                .replace('{store}', getStoreDisplayName(activeStore, locale))}
            </p>
          </div>

          {/* Action buttons — wrap cleanly on mobile; never overlap topbar */}
          <div className="flex items-center gap-2 flex-wrap max-w-full sm:max-w-none">
            <button
              type="button"
              onClick={() => copyToClipboard(o.orderNumber, 'ord-top')}
              className="p-2.5 rounded-xl border hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shadow-xs transition-colors shrink-0"
              style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text)' }}
              title={isAr ? 'نسخ رقم الطلب' : 'Copy Order ID'}
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setInvoiceOrder(o);
                setShowInvoiceModal(true);
              }}
              className="px-3 sm:px-4 py-2.5 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 flex items-center gap-2 cursor-pointer shadow-xs transition-colors hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0"
            >
              <Printer className="w-4 h-4 text-slate-500 shrink-0" />
              <span className="truncate">{t('printInvoice')}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const ship = (currentShipments || []).find((s) => s.orderId === o.id);
                const labelUrl = String(ship?.labelUrl || '').trim() || null;
                setOrderDetailsSheetOrder(o);
                setOrderDetailsSheetLabelUrl(labelUrl);
                setShowOrderDetailsSheetModal(true);
              }}
              className="px-4 py-2.5 rounded-xl text-xs font-bold border border-sky-300 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-300 flex items-center gap-2 cursor-pointer shadow-xs transition-colors hover:bg-sky-100 dark:hover:bg-sky-900/50"
              title={isAr ? 'عرض تفاصيل الطلب وبوليصة الشحن' : 'View Order Details and shipping waybill'}
            >
              <Truck className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              <span>{isAr ? 'بوليصة الشحن' : 'Courier Waybill'}</span>
            </button>

            {o.isArchived ? (
              <>
                <button
                  type="button"
                  onClick={() => handleRestoreSingleOrder(o)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold border border-emerald-300 text-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-300 flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors hover:bg-emerald-100"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>{t('restoreOrder') || (isAr ? 'استعادة الطلب' : 'Restore Order')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handlePermanentDeleteSingleOrder(o)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold border border-rose-200 text-rose-600 bg-rose-50/60 dark:bg-rose-950/30 dark:border-rose-800 dark:text-rose-400 flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors hover:bg-rose-100"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{t('permanentDeleteOrder') || (isAr ? 'حذف نهائي' : 'Delete Permanently')}</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => handleArchiveSingleOrder(o)}
                className="px-4 py-2.5 rounded-xl text-xs font-bold border border-slate-300 text-slate-700 bg-slate-100 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors hover:bg-slate-200 dark:hover:bg-slate-700"
              >
                <Archive className="w-4 h-4 text-slate-500" />
                <span>{t('archiveOrder') || (isAr ? 'نقل إلى الأرشيف' : 'Move to Archive')}</span>
              </button>
            )}

            {/* Return / Refund button */}
            {o.status !== 'returned' && o.status !== 'cancelled' && (
              <button
                type="button"
                onClick={() => {
                  setReturnsOrder(o);
                  setShowReturnsModal(true);
                }}
                className="px-4 py-2.5 rounded-xl text-xs font-bold border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 bg-rose-50/50 dark:bg-rose-950/20 hover:bg-rose-100 flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isAr ? 'إرجاع واسترداد' : 'Return / Refund'}</span>
              </button>
            )}
          </div>
        </div>

        {/* ── Admin Cancellation & Refund Review Action Box ── */}
        {o.status === 'cancellation_requested' && (
          <div className="p-4 sm:p-5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border-2 border-amber-300 dark:border-amber-700 space-y-3 shadow-md animate-fadeIn">
            <div className="flex items-start gap-3 text-amber-900 dark:text-amber-200">
              <div className="w-10 h-10 rounded-xl bg-amber-200/80 dark:bg-amber-900/60 flex items-center justify-center shrink-0">
                <AlertCircle className="w-5 h-5 text-amber-700 dark:text-amber-300" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h4 className="text-sm font-black">
                    {isAr ? 'طلب إلغاء الطلب واسترداد المبلغ من العميل' : 'Customer Requested Order Cancellation & Refund'}
                  </h4>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-200 text-amber-900">
                    {isAr ? 'بانتظار قرار الإدارة' : 'Pending Admin Decision'}
                  </span>
                </div>
                <p className="text-xs text-amber-800 dark:text-amber-300 mt-1 leading-relaxed">
                    {isAr
                    ? `قام العميل (${getCustomerDisplayName(o.customerName, locale)}) بطلب إلغاء هذا الطلب (${o.orderNumber}) بمبلغ إجمالي (${money(o.total)}). يرجى مراجعة الطلب والموافقة على الإلغاء واعتماد استرداد المبلغ أو رفض الطلب ومواصلة التجهيز.`
                    : `Customer (${getCustomerDisplayName(o.customerName, locale)}) requested cancellation for order (${o.orderNumber}) total (${money(o.total)}). Please review and approve refund or reject to continue.`}
                </p>
                {o.cancelReason && (
                  <p className="text-[11px] font-mono text-amber-950 dark:text-amber-100 bg-amber-100/60 dark:bg-amber-900/40 px-3 py-1.5 rounded-lg mt-2 inline-block border border-amber-200">
                    {isAr ? 'سبب الإلغاء الموضح من العميل:' : 'Customer reason:'} "{o.cancelReason}"
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2 border-t border-amber-200 dark:border-amber-800 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  updateOrderStatus(o.id, 'cancelled', activeStore?.id);
                  updateOrder(o.id, { status: 'cancelled', paymentStatus: 'Refunded', refundStatus: 'refunded' } as any, activeStore?.id);
                  toast(isAr ? 'تمت الموافقة على إلغاء الطلب واعتماد استرداد المبلغ للعميل بنجاح ✓' : 'Cancellation approved & refund processed successfully ✓', 'success');
                }}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <CheckCircle className="w-4 h-4" />
                <span>{isAr ? 'الموافقة على الإلغاء واعتماد استرداد المبلغ' : 'Approve Cancellation & Refund'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  updateOrderStatus(o.id, 'processing', activeStore?.id);
                  updateOrder(o.id, { status: 'processing', refundStatus: 'rejected' } as any, activeStore?.id);
                  toast(isAr ? 'تم رفض طلب الإلغاء ومواصلة تجهيز وتوصيل الطلب' : 'Cancellation request rejected, order processing continued', 'info');
                }}
                className="px-4 py-2.5 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <X className="w-4 h-4" />
                <span>{isAr ? 'رفض طلب الإلغاء' : 'Reject Cancellation'}</span>
              </button>
            </div>
          </div>
        )}

        {/* ── 4 META CARDS GRID (Mockup 05) ── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: Order Number */}
          <div className="bg-white dark:bg-[#071E26] p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 flex items-center gap-3 shadow-xs">
            <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400 flex items-center justify-center font-black text-lg shrink-0">
              #
            </div>
            <div className="min-w-0">
              <span className="text-[11px] font-medium block" style={{ color: 'var(--muted)' }}>
                {t('orderNumber')}
              </span>
              <span className="text-sm sm:text-base font-bold font-mono truncate block" style={{ color: 'var(--text)' }}>
                {o.orderNumber}
              </span>
            </div>
          </div>

          {/* Card 2: Order Date */}
          <div className="bg-white dark:bg-[#071E26] p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 flex items-center gap-3 shadow-xs">
            <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Calendar className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span className="text-[11px] font-medium block" style={{ color: 'var(--muted)' }}>
                {t('orderDate')}
              </span>
              <span className="text-xs sm:text-sm font-bold truncate block" style={{ color: 'var(--text)' }}>
                {formatDisplayDate(o.date || '', locale) || '—'}
              </span>
              <span className="text-[10px] block" style={{ color: 'var(--muted)' }}>
                {formatDisplayTime(o.time || '', locale) || '—'}
              </span>
            </div>
          </div>

          {/* Card 3: Order Status */}
          <div className="bg-white dark:bg-[#071E26] p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 flex items-center gap-3 shadow-xs">
            <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <CheckCircle className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span className="text-[11px] font-medium block" style={{ color: 'var(--muted)' }}>
                {t('orderStatus')}
              </span>
              <div className="mt-0.5">
                {getStatusBadge(o.status)}
              </div>
            </div>
          </div>

          {/* Card 4: Order Source & Attribution */}
          <div className="bg-white dark:bg-[#071E26] p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 flex items-center gap-3 shadow-xs">
            <div className="w-11 h-11 rounded-xl bg-pink-50 text-pink-600 dark:bg-pink-950/50 dark:text-pink-400 flex items-center justify-center shrink-0">
              {getSourceIcon(o.source || 'Direct')}
            </div>
            <div className="min-w-0">
              <span className="text-[11px] font-medium block" style={{ color: 'var(--muted)' }}>
                {t('orderSource')}
              </span>
              <span className="text-xs sm:text-sm font-bold truncate block" style={{ color: 'var(--text)' }}>
                {localizeSalesChannel(o.source || 'Direct', locale)}
              </span>
              {(o.medium || o.campaign) && (
                <span className="text-[10px] text-teal-600 dark:text-teal-400 font-semibold truncate block">
                  {o.medium
                    ? `${isAr ? 'الوسيط' : 'Medium'}: ${localizeSalesChannel(o.medium, locale)}`
                    : ''}
                  {o.campaign
                    ? ` · ${isAr ? 'الحملة' : 'Campaign'}: ${o.campaign}`
                    : ''}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* ── Real Ecommerce Attribution Breadcrumb (Requirement 5) ── */}
        <div className="p-3.5 bg-gradient-to-r from-teal-50/80 via-blue-50/50 to-indigo-50/80 dark:from-teal-950/30 dark:via-blue-950/20 dark:to-indigo-950/30 rounded-2xl border border-teal-200/60 dark:border-teal-900/40 flex items-center gap-2 overflow-x-auto text-xs">
          <span className="font-black text-teal-800 dark:text-teal-300 shrink-0 text-[11px] uppercase tracking-wider">
            {isAr ? 'مسار التحويل الإسناد:' : 'Order Attribution:'}
          </span>
          <div className="flex items-center gap-1.5 shrink-0 font-medium">
            <span className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-800 shadow-2xs font-bold text-slate-900 dark:text-white">
              {o.orderNumber}
            </span>
            <span className="text-slate-400">→</span>
            <span className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-800 shadow-2xs text-slate-800 dark:text-slate-200">
              {getCustomerDisplayName(o.customerName, locale)}
            </span>
            <span className="text-slate-400">→</span>
            <span className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-800 shadow-2xs text-slate-800 dark:text-slate-200 truncate max-w-[140px]">
              {items[0] ? resolveItemName(items[0]) : (isAr ? 'منتجات' : 'Products')}
            </span>
            <span className="text-slate-400">→</span>
            <span className="px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 font-black">
              {money(grandTotal)}
            </span>
            <span className="text-slate-400">→</span>
            <span className="px-2 py-0.5 rounded-md bg-blue-100 dark:bg-blue-950/70 text-blue-800 dark:text-blue-300 font-bold">
              {localizeSalesChannel(o.source || 'Direct', locale)}
            </span>
            <span className="text-slate-400">→</span>
            <span className="px-2 py-0.5 rounded-md bg-indigo-100 dark:bg-indigo-950/70 text-indigo-800 dark:text-indigo-300 font-semibold">
              {o.medium
                ? localizeSalesChannel(o.medium, locale)
                : isAr
                  ? 'مباشر / ويب'
                  : 'Direct / Web'}
            </span>
            {o.campaign && (
              <>
                <span className="text-slate-400">→</span>
                <span className="px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 font-bold">
                  {o.campaign}
                </span>
              </>
            )}
          </div>
        </div>

        {/* ── 3 INFORMATION CARDS (Customer · Shipping · Payment) ── */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Card 1: Customer Information */}
          <div className="bg-white dark:bg-[#071E26] p-5 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-3 border-b mb-4" style={{ borderColor: 'var(--border)' }}>
                <div className="flex items-center gap-2 font-black text-sm text-slate-950 dark:text-white">
                  <User className="w-4 h-4 text-slate-700 dark:text-slate-300" />
                  <span>{t('customerInfo')}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (isEditingCustomerInfo) {
                      setIsEditingCustomerInfo(false);
                      return;
                    }
                    setCustomerInfoDraft({
                      customerName: o.customerName || '',
                      customerPhone: o.customerPhone || '',
                      customerEmail: o.customerEmail || '',
                      deliveryLocation: o.deliveryLocation || '',
                    });
                    setIsEditingShippingInfo(false);
                    setIsEditingPaymentInfo(false);
                    setIsEditingCustomerInfo(true);
                  }}
                  className="text-xs font-black text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white flex items-center gap-1 cursor-pointer"
                >
                  <Edit className="w-3 h-3" />
                  <span>{isEditingCustomerInfo ? (isAr ? 'إلغاء' : 'Cancel') : t('edit')}</span>
                </button>
              </div>

              <div className="flex items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="w-11 h-11 rounded-full bg-teal-100 text-teal-900 dark:bg-teal-950 dark:text-teal-200 font-black flex items-center justify-center text-sm border border-teal-200 shrink-0">
                    {o.customerAvatar ||
                      ((isEditingCustomerInfo ? customerInfoDraft.customerName : o.customerName)
                        ? (isEditingCustomerInfo ? customerInfoDraft.customerName : o.customerName).slice(0, 2).toUpperCase()
                        : '—')}
                  </div>
                  <div className="min-w-0 flex-1">
                    {isEditingCustomerInfo ? (
                      <input
                        type="text"
                        value={customerInfoDraft.customerName}
                        onChange={(e) =>
                          setCustomerInfoDraft((prev) => ({ ...prev, customerName: e.target.value }))
                        }
                        placeholder={isAr ? 'اسم العميل' : 'Customer name'}
                        className={detailFieldInputClass}
                        style={detailFieldInputStyle}
                      />
                    ) : (
                      <h3 className="font-black text-sm text-slate-950 dark:text-white leading-tight">
                        {getCustomerDisplayName(o.customerName, locale) || (isAr ? 'عميل' : 'Customer')}
                      </h3>
                    )}
                    {o.customerType ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-blue-100 text-blue-900 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 mt-1 inline-block">
                        {o.customerType.toLowerCase().includes('return')
                          ? t('returningCustomer')
                          : o.customerType}
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="text-end text-xs shrink-0">
                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 block">{t('totalOrders')}</span>
                  <span className="font-black font-mono text-sm text-slate-950 dark:text-white">
                    {typeof (o as { customerOrderCount?: number }).customerOrderCount === 'number'
                      ? (o as { customerOrderCount?: number }).customerOrderCount
                      : '—'}
                  </span>
                </div>
              </div>

              {isEditingCustomerInfo ? (
                <div className="space-y-2.5 text-xs">
                  <div className="flex items-center gap-2">
                    <Phone className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400 shrink-0" />
                    <input
                      type="tel"
                      value={customerInfoDraft.customerPhone}
                      onChange={(e) =>
                        setCustomerInfoDraft((prev) => ({ ...prev, customerPhone: e.target.value }))
                      }
                      placeholder={isAr ? 'رقم الجوال' : 'Phone'}
                      className={`${detailFieldInputClass} font-mono`}
                      style={detailFieldInputStyle}
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <Mail className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400 shrink-0" />
                    <input
                      type="email"
                      value={customerInfoDraft.customerEmail}
                      onChange={(e) =>
                        setCustomerInfoDraft((prev) => ({ ...prev, customerEmail: e.target.value }))
                      }
                      placeholder={isAr ? 'البريد الإلكتروني' : 'Email'}
                      className={detailFieldInputClass}
                      style={detailFieldInputStyle}
                    />
                  </div>
                  <div className="flex items-start gap-2 pt-1">
                    <MapPin className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400 shrink-0 mt-2" />
                    <textarea
                      value={customerInfoDraft.deliveryLocation}
                      onChange={(e) =>
                        setCustomerInfoDraft((prev) => ({ ...prev, deliveryLocation: e.target.value }))
                      }
                      placeholder={isAr ? 'الموقع / العنوان' : 'Location / address'}
                      rows={2}
                      className={detailFieldInputClass}
                      style={detailFieldInputStyle}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleSaveCustomerInfo}
                    disabled={detailSaving}
                    aria-busy={detailSaving}
                    className="mt-1 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer disabled:opacity-60"
                    style={{ background: 'var(--portal-cta)' }}
                  >
                    {detailSaving ? (isAr ? 'جاري الحفظ…' : 'Saving…') : isAr ? 'حفظ' : 'Save'}
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5 text-xs">
                  <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-slate-100">
                    <Phone className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400 shrink-0" />
                    <span className="font-mono">{o.customerPhone || '—'}</span>
                  </div>
                  <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-slate-100">
                    <Mail className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400 shrink-0" />
                    <span>{o.customerEmail || '—'}</span>
                  </div>
                  <div className="flex items-start gap-2 pt-1 font-semibold text-slate-800 dark:text-slate-200">
                    <MapPin className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400 shrink-0 mt-0.5" />
                    <span>{localizeOrderPlaceText(o.deliveryLocation, locale) || getLocalizedAddress(o.deliveryLocation, locale) || '—'}</span>
                  </div>
                </div>
              )}
            </div>

            <div className="pt-4 border-t mt-4 text-[11px] flex justify-between border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 font-bold">
              <span>{t('customerSince')}</span>
              <span className="font-black text-slate-950 dark:text-white">
                {o.customerSince ? formatDisplayDate(o.customerSince, locale) : '—'}
              </span>
            </div>
          </div>

          {/* Card 2: Shipping Information */}
          <div className="bg-white dark:bg-[#071E26] p-5 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-3 border-b mb-4" style={{ borderColor: 'var(--border)' }}>
                <div className="flex items-center gap-2 font-black text-sm text-slate-950 dark:text-white">
                  <Truck className="w-4 h-4 text-slate-700 dark:text-slate-300" />
                  <span>{t('shippingInfo')}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (isEditingShippingInfo) {
                      setIsEditingShippingInfo(false);
                      return;
                    }
                    setShippingInfoDraft({
                      shippingCompany: o.shippingCompany || '',
                      trackingNumber: o.trackingNumber || '',
                      shippingStatus: o.shippingStatus || '',
                      shippingAddress: o.shippingAddress || o.deliveryLocation || '',
                    });
                    setIsEditingCustomerInfo(false);
                    setIsEditingPaymentInfo(false);
                    setIsEditingShippingInfo(true);
                  }}
                  className="text-xs font-black text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white flex items-center gap-1 cursor-pointer"
                >
                  <Edit className="w-3 h-3" />
                  <span>{isEditingShippingInfo ? (isAr ? 'إلغاء' : 'Cancel') : t('edit')}</span>
                </button>
              </div>

              {isEditingShippingInfo ? (
                <div className="space-y-3 text-xs">
                  <div className="space-y-1">
                    <span className="font-bold text-slate-700 dark:text-slate-300">{t('shippingCompany')}</span>
                    <select
                      value={shippingInfoDraft.shippingCompany}
                      onChange={(e) =>
                        setShippingInfoDraft((prev) => ({ ...prev, shippingCompany: e.target.value }))
                      }
                      className={detailFieldInputClass}
                      style={detailFieldInputStyle}
                    >
                      <option value="">{isAr ? 'لم تحدد' : 'Not Assigned'}</option>
                      <option value="SMSA">{isAr ? 'سمسا' : 'SMSA'}</option>
                      <option value="Aramex">{isAr ? 'أرامكس' : 'Aramex'}</option>
                      <option value="Aymakan">{isAr ? 'أي مكان' : 'Aymakan'}</option>
                      <option value="J&T Express">{isAr ? 'جي اند تي اكسبريس' : 'J&T Express'}</option>
                      <option value="DHL Express">{isAr ? 'دي إتش إل إكسبريس' : 'DHL Express'}</option>
                      <option value="Redbox">{isAr ? 'ريدبوكس' : 'Redbox'}</option>
                      <option value="Free Shipping">{isAr ? 'شحن مجاني' : 'Free Shipping'}</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <span className="font-bold text-slate-700 dark:text-slate-300">{t('trackingNumber')}</span>
                    <input
                      type="text"
                      value={shippingInfoDraft.trackingNumber}
                      onChange={(e) =>
                        setShippingInfoDraft((prev) => ({ ...prev, trackingNumber: e.target.value }))
                      }
                      placeholder={isAr ? 'رقم التتبع' : 'Tracking number'}
                      className={`${detailFieldInputClass} font-mono`}
                      style={detailFieldInputStyle}
                    />
                  </div>
                  <div className="space-y-1">
                    <span className="font-bold text-slate-700 dark:text-slate-300">{t('shippingStatus')}</span>
                    <select
                      value={shippingInfoDraft.shippingStatus}
                      onChange={(e) =>
                        setShippingInfoDraft((prev) => ({ ...prev, shippingStatus: e.target.value }))
                      }
                      className={detailFieldInputClass}
                      style={detailFieldInputStyle}
                    >
                      <option value="">{isAr ? 'اختر الحالة' : 'Select status'}</option>
                      <option value="Pending">{isAr ? 'بانتظار الشحن' : 'Pending'}</option>
                      <option value="Ready to Ship">{isAr ? 'جاهز للشحن' : 'Ready to Ship'}</option>
                      <option value="Shipped">{isAr ? 'تم الشحن' : 'Shipped'}</option>
                      <option value="In Transit">{isAr ? 'قيد النقل' : 'In Transit'}</option>
                      <option value="Out for Delivery">{isAr ? 'جاري التوصيل' : 'Out for Delivery'}</option>
                      <option value="Delivered">{isAr ? 'تم التوصيل' : 'Delivered'}</option>
                      <option value="Delivery Failed">{isAr ? 'تعذر التوصيل' : 'Delivery Failed'}</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <span className="font-bold text-slate-700 dark:text-slate-300">{t('shippingAddress')}</span>
                    <textarea
                      value={shippingInfoDraft.shippingAddress}
                      onChange={(e) =>
                        setShippingInfoDraft((prev) => ({ ...prev, shippingAddress: e.target.value }))
                      }
                      placeholder={isAr ? 'عنوان الشحن' : 'Shipping address'}
                      rows={3}
                      className={detailFieldInputClass}
                      style={detailFieldInputStyle}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleSaveShippingInfo}
                    disabled={detailSaving}
                    aria-busy={detailSaving}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer disabled:opacity-60"
                    style={{ background: 'var(--portal-cta)' }}
                  >
                    {detailSaving ? (isAr ? 'جاري الحفظ…' : 'Saving…') : isAr ? 'حفظ' : 'Save'}
                  </button>
                </div>
              ) : (
                <div className="space-y-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-700 dark:text-slate-300">{t('shippingCompany')}</span>
                    <span className="font-black flex items-center gap-1.5 text-slate-950 dark:text-white text-end">
                      {o.shippingCompany ? (
                        <>
                          <ShippingCarrierIcon carrier={o.shippingCompany} />
                          <span>{localizeShippingCompany(o.shippingCompany, locale)}</span>
                        </>
                      ) : (
                        <span className="text-slate-600 dark:text-slate-400 font-bold italic">{isAr ? 'لم تحدد شركة الشحن' : 'Not Assigned'}</span>
                      )}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-700 dark:text-slate-300">{t('trackingNumber')}</span>
                    {o.trackingNumber ? (
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-black text-slate-950 dark:text-white">
                          {o.trackingNumber}
                        </span>
                        <button
                          type="button"
                          onClick={() => copyToClipboard(o.trackingNumber!, 'track-num-store')}
                          className="p-1 hover:opacity-75 cursor-pointer rounded"
                          title={isAr ? 'نسخ رقم التتبع' : 'Copy tracking number'}
                        >
                          {copiedId === 'track-num-store' ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400" />
                          )}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await createShipmentForOrder(o.id, 'spl');
                            toast(isAr ? 'تم إنشاء بوليصة الشحن بنجاح وإسناد رقم التتبع' : 'Shipment waybill created and assigned to order', 'success');
                          } catch {
                            toast(isAr ? 'تعذر إصدار بوليصة الشحن' : 'Failed to generate waybill', 'error');
                          }
                        }}
                        className="px-2.5 py-1 rounded-lg text-white font-black text-[11px] cursor-pointer shadow-2xs"
                        style={{ background: 'var(--portal-cta)' }}
                      >
                        {isAr ? 'إصدار بوليصة الشحن' : 'Dispatch / Create Waybill'}
                      </button>
                    )}
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-700 dark:text-slate-300">{t('shippingStatus')}</span>
                    {(() => {
                      const shipRaw = String(
                        o.shippingStatus || (o.trackingNumber ? 'in_transit' : 'pending'),
                      )
                        .toLowerCase()
                        .replace(/[\s-]+/g, '_');
                      // Do not reuse order "Pending Payment" label for shipping.
                      if (shipRaw === 'pending' || shipRaw === 'awaiting_payment' || shipRaw === 'pending_payment') {
                        return (
                          <span className="px-3 py-1 rounded-full text-[11px] font-bold border whitespace-nowrap bg-[#FEF6EB] text-[#D97706] border-[#FDE68A] dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800">
                            {isAr ? 'بانتظار الشحن' : 'Awaiting Shipment'}
                          </span>
                        );
                      }
                      return getStatusBadge(o.shippingStatus || (o.trackingNumber ? 'in_transit' : 'pending'));
                    })()}
                  </div>

                  <div className="pt-2">
                    <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 block mb-1">
                      {t('shippingAddress')}
                    </span>
                    <p className="leading-relaxed text-xs font-bold text-slate-950 dark:text-white">
                      {localizeOrderPlaceText(o.shippingAddress || o.deliveryLocation, locale) || getLocalizedAddress(o.shippingAddress || o.deliveryLocation, locale) || '—'}
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="pt-4 border-t mt-4 text-[11px] flex justify-between border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 font-bold">
              <span>{t('deliveryGuarantee')}</span>
              <span className="font-black text-emerald-700 dark:text-emerald-400">{t('onTimeGuaranteed')}</span>
            </div>
          </div>

          {/* Card 3: Payment Information */}
          <div className="bg-white dark:bg-[#071E26] p-5 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-3 border-b mb-4" style={{ borderColor: 'var(--border)' }}>
                <div className="flex items-center gap-2 font-black text-sm text-slate-950 dark:text-white">
                  <CreditCard className="w-4 h-4 text-slate-700 dark:text-slate-300" />
                  <span>{t('paymentInfo')}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (isEditingPaymentInfo) {
                      setIsEditingPaymentInfo(false);
                      return;
                    }
                    {
                      const rawPay = String(o.paymentStatus || 'Pending Payment').toLowerCase().replace(/_/g, ' ');
                      const normalizedPay =
                        rawPay === 'paid'
                          ? 'Paid'
                          : rawPay.includes('partial') && rawPay.includes('refund')
                            ? 'Partially Refunded'
                            : rawPay.includes('partial')
                              ? 'Partially Paid'
                              : rawPay.includes('fail')
                                ? 'Payment Failed'
                                : rawPay.includes('refund')
                                  ? 'Refunded'
                                  : rawPay === 'unpaid'
                                    ? 'Unpaid'
                                    : 'Pending Payment';
                      setPaymentInfoDraft({
                        paymentMethod: o.paymentMethod || '',
                        paymentStatus: normalizedPay,
                        transactionId: o.transactionId || '',
                      });
                    }
                    setIsEditingCustomerInfo(false);
                    setIsEditingShippingInfo(false);
                    setIsEditingPaymentInfo(true);
                  }}
                  className="text-xs font-black text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white flex items-center gap-1 cursor-pointer"
                >
                  <Edit className="w-3 h-3" />
                  <span>{isEditingPaymentInfo ? (isAr ? 'إلغاء' : 'Cancel') : t('edit')}</span>
                </button>
              </div>

              {isEditingPaymentInfo ? (
                <div className="space-y-3 text-xs">
                  <div className="space-y-1">
                    <span className="font-bold text-slate-700 dark:text-slate-300">{t('paymentMethod')}</span>
                    <select
                      value={paymentInfoDraft.paymentMethod}
                      onChange={(e) =>
                        setPaymentInfoDraft((prev) => ({ ...prev, paymentMethod: e.target.value }))
                      }
                      className={detailFieldInputClass}
                      style={detailFieldInputStyle}
                    >
                      {PAYMENT_METHOD_CATALOG.map((opt) => (
                        <option key={opt.value} value={paymentMethodPersistValue(opt)}>
                          {catalogLabel(opt, isAr)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <span className="font-bold text-slate-700 dark:text-slate-300">{t('paymentStatus')}</span>
                    <select
                      value={paymentInfoDraft.paymentStatus}
                      onChange={(e) =>
                        setPaymentInfoDraft((prev) => ({ ...prev, paymentStatus: e.target.value }))
                      }
                      className={detailFieldInputClass}
                      style={detailFieldInputStyle}
                    >
                      {PAYMENT_STATUS_CATALOG.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {catalogLabel(opt, isAr)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <span className="font-bold text-slate-700 dark:text-slate-300">{t('transactionId')}</span>
                    <input
                      type="text"
                      value={paymentInfoDraft.transactionId}
                      onChange={(e) =>
                        setPaymentInfoDraft((prev) => ({ ...prev, transactionId: e.target.value }))
                      }
                      placeholder={isAr ? 'رقم العملية' : 'Transaction ID'}
                      className={`${detailFieldInputClass} font-mono`}
                      style={detailFieldInputStyle}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleSavePaymentInfo}
                    disabled={detailSaving}
                    aria-busy={detailSaving}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer disabled:opacity-60"
                    style={{ background: 'var(--portal-cta)' }}
                  >
                    {detailSaving ? (isAr ? 'جاري الحفظ…' : 'Saving…') : isAr ? 'حفظ' : 'Save'}
                  </button>
                </div>
              ) : (
                <div className="space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-700 dark:text-slate-300">{t('paymentMethod')}</span>
                    {o.paymentMethod ? getPaymentBadge(o.paymentMethod) : <span className="font-bold text-slate-600 dark:text-slate-400">—</span>}
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-700 dark:text-slate-300">{t('paymentStatus')}</span>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-900 border border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300">
                      {localizePaymentStatus(o.paymentStatus, locale)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-700 dark:text-slate-300">{t('transactionId')}</span>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono font-black text-slate-950 dark:text-white">
                        {o.transactionId || '—'}
                      </span>
                      {o.transactionId ? (
                        <button
                          type="button"
                          onClick={() => copyToClipboard(o.transactionId!, 'tx-id-store')}
                          className="p-1 hover:opacity-75 cursor-pointer rounded"
                          title={isAr ? 'نسخ رقم العملية' : 'Copy transaction ID'}
                        >
                          {copiedId === 'tx-id-store' ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400" />
                          )}
                        </button>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="font-bold text-slate-700 dark:text-slate-300">{t('paymentDate')}</span>
                    <span className="font-black text-slate-950 dark:text-white">
                      {o.paymentDate || o.date
                        ? formatDisplayDate(o.paymentDate || o.date, locale)
                        : '—'}
                    </span>
                  </div>
                </div>
              )}
            </div>

            <div className="pt-4 border-t mt-4 text-[11px] flex justify-between border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 font-bold">
              <span>{t('gatewaySettlement')}</span>
              <span className="font-black flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                <ShieldCheck className="w-3.5 h-3.5" /> {t('directMerchantDeposit')}
              </span>
            </div>
          </div>
        </div>

        {/* ── 3-COLUMN MIDDLE SECTION (Items · Summary · History Timeline) ── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Column 1: Order Items Table (45% width approx -> 5 cols) */}
          <div className="lg:col-span-5 bg-white dark:bg-[#071E26] p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden flex flex-col justify-between">
            <div>
              <h3 className="font-bold text-sm mb-4" style={{ color: 'var(--text)' }}>
                {t('orderItems')} ({items.length})
              </h3>
              <div className="space-y-3">
                {items.length === 0 ? (
                  <div className="py-8 text-center text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                    {isAr ? 'لا توجد منتجات في هذا الطلب' : 'No line items on this order'}
                  </div>
                ) : (
                  items.map((it, idx) => {
                    const catalog = findCatalogProduct(currentProducts, it);
                    const itemName = resolveItemName(it);
                    const optionEntries = it.selectedOptions
                      ? Object.entries(it.selectedOptions).filter(([k]) => !String(k).startsWith('_'))
                      : [];
                    return (
                      <div
                        key={it.id || idx}
                        className="rounded-2xl border p-3 sm:p-3.5 grid grid-cols-1 sm:grid-cols-[auto_minmax(0,1fr)_auto] gap-3 items-start"
                        style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
                      >
                        <div className="flex items-start gap-3 min-w-0 sm:contents">
                          <OrderProductThumb src={resolveItemImage(it)} alt={itemName} className="w-16 h-16" />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-[10px] font-black tabular-nums text-slate-500 shrink-0">{idx + 1}</span>
                              <span className="font-black text-sm leading-snug text-slate-950 dark:text-white break-words">
                                {itemName}
                              </span>
                            </div>
                            <span className="text-[11px] font-mono font-bold block text-slate-600 dark:text-slate-300 mt-1">
                              {it.sku
                                ? isAr
                                  ? `رمز المنتج: ${it.sku}`
                                  : `SKU: ${it.sku}`
                                : isAr
                                  ? 'بدون رمز منتج'
                                  : 'No SKU'}
                            </span>
                            {resolveOrderProductMeta(currentProducts, it, locale) ? (
                              <span className="text-[11px] font-semibold block mt-0.5" style={{ color: 'var(--muted)' }}>
                                {resolveOrderProductMeta(currentProducts, it, locale)}
                              </span>
                            ) : null}
                            {optionEntries.length > 0 && (
                              <div className="mt-2 flex flex-wrap gap-1.5">
                                {optionEntries.map(([k, v]) => {
                                  const pair = localizeOrderOptionPair(catalog, k, v, locale);
                                  return (
                                    <span
                                      key={k}
                                      className="text-[10px] font-bold px-2 py-1 rounded-lg border max-w-full break-words"
                                      style={{ borderColor: 'var(--border)', color: 'var(--muted)', background: 'var(--input-bg)' }}
                                    >
                                      {pair.key}: {pair.value}
                                    </span>
                                  );
                                })}
                              </div>
                            )}
                            {it.selectedOptions?._purchase_notes ? (
                              <p className="mt-1.5 text-[11px] font-semibold leading-snug" style={{ color: 'var(--muted)' }}>
                                {localizeOrderNotesText(String(it.selectedOptions._purchase_notes), locale)}
                              </p>
                            ) : null}
                          </div>
                        </div>
                        <div className="grid grid-cols-3 sm:grid-cols-1 gap-2 sm:min-w-[108px] sm:text-end">
                          <div>
                            <div className="text-[10px] font-bold uppercase tracking-wide" style={{ color: 'var(--muted)' }}>
                              {t('price')}
                            </div>
                            <div className="text-xs font-bold tabular-nums" style={{ color: 'var(--text)' }}>
                              {money(it.price)}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] font-bold uppercase tracking-wide" style={{ color: 'var(--muted)' }}>
                              {t('quantity')}
                            </div>
                            <div className="text-xs font-black tabular-nums" style={{ color: 'var(--text)' }}>
                              {it.quantity}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] font-bold uppercase tracking-wide" style={{ color: 'var(--muted)' }}>
                              {t('total')}
                            </div>
                            <div className="text-xs font-black tabular-nums" style={{ color: 'var(--text)' }}>
                              {money(it.price * it.quantity)}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Column 2: Order Summary (30% approx -> 3 cols) */}
          <div className="lg:col-span-3 bg-white dark:bg-[#071E26] p-5 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs flex flex-col justify-between">
            <div>
              <h3 className="font-black text-sm mb-4 text-slate-950 dark:text-white">
                {t('orderSummary')}
              </h3>
              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 font-bold text-slate-700 dark:text-slate-300">
                  <span className="min-w-0">{t('subtotalLabel')} ({items.length} {t('items')})</span>
                  <span className="font-black tabular-nums text-end text-slate-950 dark:text-white whitespace-nowrap">
                    {money(subtotal)}
                  </span>
                </div>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 font-bold text-rose-600">
                  <span className="min-w-0">
                    {t('discountLabel')}
                    {o.discountCode ? ` (${o.discountCode})` : ''}
                  </span>
                  <span className="font-black tabular-nums text-end whitespace-nowrap">- {money(discount)}</span>
                </div>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 font-bold text-slate-700 dark:text-slate-300">
                  <span className="min-w-0">{t('shippingFeeLabel')}</span>
                  <span className="font-black tabular-nums text-end text-slate-950 dark:text-white whitespace-nowrap">
                    {shippingFeeLabel}
                  </span>
                </div>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 font-bold text-slate-700 dark:text-slate-300">
                  <span className="min-w-0">{t('taxVatLabel')}</span>
                  <span className="font-black tabular-nums text-end text-slate-950 dark:text-white whitespace-nowrap">
                    {money(tax)}
                  </span>
                </div>
              </div>
            </div>

            <div
              className="pt-4 border-t mt-4 flex items-center justify-between"
              style={{ borderColor: 'var(--border)' }}
            >
              <span className="text-sm font-black text-slate-950 dark:text-white">
                {t('grandTotalLabel')}
              </span>
              <span
                className="text-lg font-black px-3 py-1 rounded-xl tabular-nums whitespace-nowrap border"
                style={{ background: 'color-mix(in srgb, var(--portal-cta) 14%, white)', color: 'var(--text)', borderColor: 'var(--border)' }}
              >
                {money(grandTotal)}
              </span>
            </div>
          </div>

          {/* Column 3: Order History Vertical Stepper (Mockup 05 -> 4 cols) */}
          <div className="lg:col-span-4 bg-white dark:bg-[#071E26] p-5 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs">
            <h3 className="font-black text-sm mb-4 flex items-center gap-2 text-slate-950 dark:text-white">
              <Clock className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              <span>{t('orderHistory')}</span>
            </h3>

            <div className="space-y-1">
              {timeline.map((step, idx) => {
                const isLatest = idx === timeline.length - 1;
                const tLower = (step.title || '').toLowerCase();
                
                let IconComponent = Clock;
                let toneBg = 'bg-blue-50 dark:bg-blue-950/50';
                let toneColor = 'text-blue-600 dark:text-blue-400';
                let toneBorder = 'border-blue-200 dark:border-blue-800';

                if (tLower.includes('placed') || tLower.includes('created')) {
                  IconComponent = ShoppingBag;
                  toneBg = 'bg-blue-50 dark:bg-blue-950/50';
                  toneColor = 'text-blue-600 dark:text-blue-400';
                  toneBorder = 'border-blue-200 dark:border-blue-800';
                } else if (tLower.includes('payment') || tLower.includes('confirmed') || tLower.includes('paid')) {
                  IconComponent = CreditCard;
                  toneBg = 'bg-emerald-50 dark:bg-emerald-950/50';
                  toneColor = 'text-emerald-600 dark:text-emerald-400';
                  toneBorder = 'border-emerald-200 dark:border-emerald-800';
                } else if (tLower.includes('process') || tLower.includes('prepared')) {
                  IconComponent = Package;
                  toneBg = 'bg-amber-50 dark:bg-amber-950/50';
                  toneColor = 'text-amber-600 dark:text-amber-400';
                  toneBorder = 'border-amber-200 dark:border-amber-800';
                } else if (tLower.includes('ship')) {
                  IconComponent = Truck;
                  toneBg = 'bg-purple-50 dark:bg-purple-950/50';
                  toneColor = 'text-purple-600 dark:text-purple-400';
                  toneBorder = 'border-purple-200 dark:border-purple-800';
                } else if (tLower.includes('delivery') || tLower.includes('courier')) {
                  IconComponent = MapPin;
                  toneBg = 'bg-orange-50 dark:bg-orange-950/50';
                  toneColor = 'text-orange-600 dark:text-orange-400';
                  toneBorder = 'border-orange-200 dark:border-orange-800';
                } else if (tLower.includes('deliver') || tLower.includes('complete')) {
                  IconComponent = Sparkles;
                  toneBg = 'bg-emerald-50 dark:bg-emerald-950/50';
                  toneColor = 'text-emerald-600 dark:text-emerald-400';
                  toneBorder = 'border-emerald-200 dark:border-emerald-800';
                }

                return (
                  <div key={idx} className="flex items-start gap-3 sm:gap-4 text-xs relative group">
                    {/* Timestamp */}
                    <div className="w-[85px] sm:w-[95px] text-end shrink-0 pt-1" style={{ color: 'var(--muted)' }}>
                      <div className="font-bold text-[10px] leading-tight text-slate-700 dark:text-slate-300">
                        {formatDisplayDate(step.date, locale)}
                      </div>
                      <div className="text-[10px] opacity-80 mt-0.5 font-mono">
                        {formatDisplayTime(step.time, locale)}
                      </div>
                    </div>

                    {/* Step Icon Node with perfectly centered connecting track */}
                    <div className="relative flex flex-col items-center shrink-0 self-stretch">
                      <div
                        className={`relative z-10 w-7 h-7 sm:w-8 sm:h-8 rounded-xl flex items-center justify-center shrink-0 shadow-2xs transition-all ${
                          isLatest
                            ? 'text-white shadow-md ring-4 ring-teal-100 dark:ring-teal-950/80'
                            : `${toneBg} ${toneColor} border ${toneBorder} ring-4 ring-white dark:ring-[#071E26]`
                        }`}
                        style={isLatest ? { background: 'var(--portal-cta)' } : undefined}
                      >
                        <IconComponent className="w-3.5 h-3.5" />
                      </div>
                      {idx < timeline.length - 1 && (
                        <div className="w-[2px] grow min-h-[22px] my-1 bg-gradient-to-b from-blue-500/50 via-emerald-400/50 to-emerald-500/50 dark:from-blue-400/40 dark:to-emerald-400/40 rounded-full" />
                      )}
                    </div>

                    {/* Content */}
                    <div className="min-w-0 flex-1 pt-0.5 pb-3">
                      <div className="font-bold text-xs flex items-center gap-1.5 flex-wrap" style={{ color: 'var(--text)' }}>
                        <span>{step.title}</span>
                        {isLatest && (
                          <span className="inline-flex items-center px-1.5 py-0.2 rounded-full text-[9px] font-bold bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300">
                            {isAr ? 'الحالية' : 'Current'}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] mt-0.5 leading-snug" style={{ color: 'var(--muted)' }}>
                        {step.description}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* ── 2 BOTTOM NOTE CARDS (Customer Notes · Internal Notes) ── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Customer Notes */}
          <div className="bg-white dark:bg-[#071E26] p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
            <div className="flex items-center justify-between pb-3 border-b mb-3" style={{ borderColor: 'var(--border)' }}>
              <h3 className="font-bold text-sm flex items-center gap-2" style={{ color: 'var(--text)' }}>
                <FileText className="w-4 h-4 text-slate-400" />
                <span>{t('customerNotes')}</span>
              </h3>
              <button
                type="button"
                onClick={() => {
                  if (isEditingCustomerNotes) {
                    setIsEditingCustomerNotes(false);
                    return;
                  }
                  setCustomerNotesDraft(o.customerNotes || '');
                  setIsEditingCustomerNotes(true);
                }}
                className="text-xs font-bold text-slate-500 hover:text-slate-800 dark:hover:text-white flex items-center gap-1 cursor-pointer"
              >
                <Edit className="w-3 h-3" />
                <span>{isEditingCustomerNotes ? (isAr ? 'إلغاء' : 'Cancel') : (isAr ? 'تعديل' : 'Edit')}</span>
              </button>
            </div>

            {isEditingCustomerNotes ? (
              <div className="space-y-3">
                <textarea
                  value={customerNotesDraft}
                  onChange={(e) => setCustomerNotesDraft(e.target.value)}
                  className="w-full p-3 rounded-xl border text-xs"
                  style={{
                    background: 'var(--input-bg)',
                    borderColor: 'var(--border)',
                    color: 'var(--input-fg)',
                  }}
                  rows={3}
                />
                <button
                  type="button"
                  onClick={handleSaveCustomerNotes}
                  disabled={detailSaving}
                  aria-busy={detailSaving}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer disabled:opacity-60"
                  style={{ background: 'var(--portal-cta)' }}
                >
                  {detailSaving ? (isAr ? 'جاري الحفظ…' : 'Saving…') : t('saveNotes')}
                </button>
              </div>
            ) : (
              <div
                className="p-3.5 rounded-xl text-xs leading-relaxed bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-800"
                style={{ color: o.customerNotes ? 'var(--text)' : 'var(--muted)' }}
              >
                {o.customerNotes ? localizeOrderNotesText(o.customerNotes, locale) : (isAr ? 'لا توجد ملاحظات' : 'No notes yet')}
              </div>
            )}
          </div>

          {/* Internal Notes */}
          <div className="bg-white dark:bg-[#071E26] p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
            <div className="flex items-center justify-between pb-3 border-b mb-3" style={{ borderColor: 'var(--border)' }}>
              <h3 className="font-bold text-sm flex items-center gap-2" style={{ color: 'var(--text)' }}>
                <FileText className="w-4 h-4 text-slate-400" />
                <span>{t('internalNotes')}</span>
              </h3>
              <button
                type="button"
                onClick={() => {
                  if (isEditingInternalNotes) {
                    setIsEditingInternalNotes(false);
                    return;
                  }
                  setInternalNotesDraft(o.internalNotes || '');
                  setIsEditingInternalNotes(true);
                }}
                className="text-xs font-bold text-slate-500 hover:text-slate-800 dark:hover:text-white flex items-center gap-1 cursor-pointer"
              >
                <Edit className="w-3 h-3" />
                <span>{isEditingInternalNotes ? (isAr ? 'إلغاء' : 'Cancel') : (isAr ? 'تعديل' : 'Edit')}</span>
              </button>
            </div>

            {isEditingInternalNotes ? (
              <div className="space-y-3">
                <textarea
                  value={internalNotesDraft}
                  onChange={(e) => setInternalNotesDraft(e.target.value)}
                  className="w-full p-3 rounded-xl border text-xs"
                  style={{
                    background: 'var(--input-bg)',
                    borderColor: 'var(--border)',
                    color: 'var(--input-fg)',
                  }}
                  rows={3}
                />
                <button
                  type="button"
                  onClick={handleSaveInternalNotes}
                  disabled={detailSaving}
                  aria-busy={detailSaving}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer disabled:opacity-60"
                  style={{ background: 'var(--portal-cta)' }}
                >
                  {detailSaving ? (isAr ? 'جاري الحفظ…' : 'Saving…') : t('saveNotes')}
                </button>
              </div>
            ) : (
              <div
                className="p-3.5 rounded-xl text-xs leading-relaxed bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-800"
                style={{ color: o.internalNotes ? 'var(--text)' : 'var(--muted)' }}
              >
                {o.internalNotes || (isAr ? 'لا توجد ملاحظات' : 'No notes yet')}
              </div>
            )}
          </div>
        </div>

        {/* ── MODALS (Invoice Print & Edit Order) ── */}
        <Suspense fallback={null}>
          {showInvoiceModal && (
            <RetailInvoiceModal
              isOpen={showInvoiceModal}
              onClose={() => setShowInvoiceModal(false)}
              order={invoiceOrder}
              store={activeStore}
            />
          )}
          {showReturnsModal && (
            <ReturnsManager
              isOpen={showReturnsModal}
              onClose={() => setShowReturnsModal(false)}
              order={returnsOrder || currentSelectedOrder}
            />
          )}
        </Suspense>
      </AdminPageShell>
    );
  }

  // ────────────────────────────────────────────────
  //  ORDERS LIST VIEW (S4.orders · Mockup 04 Exact Match)
  // ────────────────────────────────────────────────
  return (
    <AdminPageShell className="pb-40 max-w-[1600px] mx-auto space-y-5">
      {ordersListBusy && storeOrders.length === 0 && (
        <div
          className="rounded-2xl border px-4 py-3 text-xs font-semibold flex items-center gap-2"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--muted)' }}
        >
          <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" style={{ color: 'var(--accent)' }} />
          {isAr ? 'جاري تحميل الطلبات…' : 'Loading orders…'}
        </div>
      )}

      {(() => {
        const newOrderBtn = (
          <button
            type="button"
            onClick={() => setShowNewOrderModal(true)}
            className="py-2.5 px-3 sm:px-4 rounded-xl text-xs font-bold text-white flex items-center gap-2 shadow-xs cursor-pointer transition-all hover:opacity-95 shrink-0"
            style={{ background: 'var(--portal-cta)' }}
            aria-label={isAr ? 'إنشاء طلب جديد' : 'Create new order'}
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>{t('newOrder')}</span>
          </button>
        );
        return headerActionsHost ? createPortal(newOrderBtn, headerActionsHost) : newOrderBtn;
      })()}

      {/* ── 4 KPI CARDS — click applies matching Order Status filter (same bucket as count) ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5 sm:gap-4 min-w-0">
        {/* Card 1: Total Orders */}
        <button
          type="button"
          onClick={() => {
            applyOrderFilters({
              ...orderFilters,
              status: 'all',
              paymentStatus: 'all',
              shippingStatus: 'all',
            });
            setShowMoreFilters(true);
          }}
          className="text-start bg-emerald-50/70 dark:bg-emerald-950/20 hover:bg-emerald-50/90 dark:hover:bg-emerald-950/30 p-3 sm:p-4 rounded-2xl border border-emerald-200/80 dark:border-emerald-900/40 flex items-center gap-2.5 sm:gap-3.5 shadow-xs transition-all min-w-0 min-h-[84px] cursor-pointer"
        >
          <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0 shadow-2xs">
            <ShoppingCart className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-bold block leading-tight truncate text-slate-700 dark:text-slate-300">
              {isAr ? 'إجمالي الطلبات' : 'Total Orders'}
            </span>
            <div className="text-xl sm:text-2xl font-black tabular-nums leading-none mt-1 text-slate-900 dark:text-white">
              {kpi.total.toLocaleString()}
            </div>
            {renderKpiTrend(kpi.totalGrowth)}
          </div>
        </button>

        {/* Card 2: Pending Payment (order status pending / untouched) */}
        <button
          type="button"
          onClick={() => {
            applyOrderFilters({
              ...orderFilters,
              status: 'pending',
              paymentStatus: 'all',
              shippingStatus: 'all',
            });
            setShowMoreFilters(true);
          }}
          className="text-start bg-amber-50/70 dark:bg-amber-950/20 hover:bg-amber-50/90 dark:hover:bg-amber-950/30 p-3 sm:p-4 rounded-2xl border border-amber-200/80 dark:border-amber-900/40 flex items-center gap-2.5 sm:gap-3.5 shadow-xs transition-all min-w-0 min-h-[84px] cursor-pointer"
        >
          <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-300 flex items-center justify-center shrink-0 shadow-2xs">
            <Clock className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-bold block leading-tight truncate text-slate-700 dark:text-slate-300">
              {isAr ? 'بانتظار الدفع' : 'Pending Payment'}
            </span>
            <div className="text-xl sm:text-2xl font-black tabular-nums leading-none mt-1 text-slate-900 dark:text-white">
              {kpi.pending.toLocaleString()}
            </div>
            {kpi.oldestPendingLabel ? (
              <div className="text-[10px] font-bold text-amber-800 dark:text-amber-300 mt-1 flex items-center gap-0.5 min-w-0">
                <Clock className="w-3 h-3 shrink-0" />
                <span className="truncate font-medium">{kpi.oldestPendingLabel}</span>
              </div>
            ) : (
              renderKpiTrend(kpi.pendingGrowth)
            )}
          </div>
        </button>

        {/* Card 3: In Progress */}
        <button
          type="button"
          onClick={() => {
            applyOrderFilters({
              ...orderFilters,
              status: 'in_progress',
              paymentStatus: 'all',
              shippingStatus: 'all',
            });
            setShowMoreFilters(true);
          }}
          className="text-start bg-sky-50/70 dark:bg-sky-950/20 hover:bg-sky-50/90 dark:hover:bg-sky-950/30 p-3 sm:p-4 rounded-2xl border border-sky-200/80 dark:border-sky-900/40 flex items-center gap-2.5 sm:gap-3.5 shadow-xs transition-all min-w-0 min-h-[84px] cursor-pointer"
        >
          <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-sky-100 dark:bg-sky-900/50 text-sky-700 dark:text-sky-300 flex items-center justify-center shrink-0 shadow-2xs">
            <Truck className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-bold block leading-tight truncate text-slate-700 dark:text-slate-300">
              {isAr ? 'قيد التنفيذ' : 'In Progress'}
            </span>
            <div className="text-xl sm:text-2xl font-black tabular-nums leading-none mt-1 text-slate-900 dark:text-white">
              {kpi.inProgress.toLocaleString()}
            </div>
            {renderKpiTrend(kpi.inProgressGrowth)}
          </div>
        </button>

        {/* Card 4: Delivered — status filter completed|delivered (not Payment Paid) */}
        <button
          type="button"
          onClick={() => {
            applyOrderFilters({
              ...orderFilters,
              status: 'delivered',
              paymentStatus: 'all',
              shippingStatus: 'all',
            });
            setShowMoreFilters(true);
          }}
          className="text-start bg-teal-50/70 dark:bg-teal-950/20 hover:bg-teal-50/90 dark:hover:bg-teal-950/30 p-3 sm:p-4 rounded-2xl border border-teal-200/80 dark:border-teal-900/40 flex items-center gap-2.5 sm:gap-3.5 shadow-xs transition-all min-w-0 min-h-[84px] cursor-pointer"
        >
          <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-teal-100 dark:bg-teal-900/50 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0 shadow-2xs">
            <CheckCircle className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-bold block leading-tight truncate text-slate-700 dark:text-slate-300">
              {isAr ? 'تم التوصيل' : 'Delivered'}
            </span>
            <div className="text-xl sm:text-2xl font-black tabular-nums leading-none mt-1 text-slate-900 dark:text-white">
              {kpi.delivered.toLocaleString()}
            </div>
            {renderKpiTrend(kpi.deliveredGrowth)}
          </div>
        </button>
      </div>

      {/* ── SEARCH, ORDER TOOLS & INLINE FILTERS (Matching Image 1 & Image 3) ── */}
      <div className="bg-white dark:bg-[#071E26] p-3 sm:p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3 sm:space-y-4 min-w-0">
        
        {/* Row 1: Search bar & Order Tools dropdown */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 min-w-0">
          <div className="relative flex-1 min-w-0 w-full">
            <Search
              className="w-4 h-4 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--muted)' }}
            />
            <input
              type="text"
              placeholder={isAr ? 'البحث برقم الطلب، اسم العميل، أو رقم الهاتف...' : 'Search order number, customer, or phone number...'}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="w-full ps-10 pe-4 py-2.5 text-xs rounded-xl border focus:outline-none transition-shadow"
              style={{
                background: 'var(--input-bg)',
                borderColor: 'var(--border)',
                color: 'var(--input-fg)',
              }}
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute end-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {/* Filters dropdown — status + date/payment/shipping/source live inside panel */}
            <button
              type="button"
              onClick={() => {
                setShowMoreFilters((v) => !v);
                setShowOrderToolsMenu(false);
                setShowColumnsPopover(false);
              }}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold border flex items-center gap-2 cursor-pointer shadow-xs transition-colors ${
                showMoreFilters || hasActiveOrderFilters
                  ? 'border-teal-500 text-teal-700 bg-teal-50/70 dark:bg-teal-950/40 dark:text-teal-300'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
              aria-expanded={showMoreFilters}
            >
              <Filter className="w-3.5 h-3.5 text-teal-600" />
              <span>{t('filters')}</span>
              {hasActiveOrderFilters && <span className="w-2 h-2 rounded-full bg-teal-500 shrink-0" />}
              <ChevronDown className={`w-3 h-3 text-slate-400 transition-transform ${showMoreFilters ? 'rotate-180' : ''}`} />
            </button>

            {/* Customize Columns — same pattern as Products */}
            <button
              type="button"
              ref={columnsBtnRef}
              onClick={() => {
                setShowColumnsPopover((v) => !v);
                setShowOrderToolsMenu(false);
                setShowMoreFilters(false);
              }}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold border flex items-center gap-2 cursor-pointer shadow-xs transition-colors whitespace-nowrap ${
                showColumnsPopover
                  ? 'border-teal-500 text-teal-700 bg-teal-50/70 dark:bg-teal-950/40 dark:text-teal-300'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
              aria-expanded={showColumnsPopover}
              aria-haspopup="dialog"
            >
              <Sliders className="w-3.5 h-3.5 text-teal-600 shrink-0" />
              <span>{t('customizeColumns')}</span>
            </button>

            {/* Order Tools — body portal (never clipped / overlapping table wrongly) */}
            <button
              type="button"
              ref={orderToolsBtnRef}
              onClick={() => {
                setShowOrderToolsMenu(!showOrderToolsMenu);
                setShowMoreFilters(false);
                setShowColumnsPopover(false);
              }}
              className="px-4 py-2.5 rounded-xl text-xs font-bold border flex items-center gap-2 cursor-pointer shadow-xs transition-colors bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              aria-expanded={showOrderToolsMenu}
            >
              <Settings className="w-3.5 h-3.5 text-teal-600" />
              <span>{isAr ? 'أدوات الطلبات' : 'Order Tools'}</span>
              <ChevronDown className="w-3 h-3 text-slate-400" />
            </button>

            <FloatingPopover
              open={showOrderToolsMenu}
              anchorRef={orderToolsBtnRef}
              onClose={() => setShowOrderToolsMenu(false)}
              width={240}
              align="end"
              estimatedHeight={280}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl p-1.5 text-xs font-medium"
            >
              <div className="px-3 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                {isAr ? 'تصدير الطلبات' : 'Export Orders'}
              </div>

              <button
                type="button"
                onClick={() => {
                    handleExportOrders(filteredOrders, 'xlsx', `orders_${Date.now()}.xls`);
                  setShowOrderToolsMenu(false);
                }}
                className="w-full text-start px-3 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2.5 text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{isAr ? 'ملف إكسل' : 'Excel'}</span>
              </button>

              <div className="h-[1px] my-1 bg-slate-100 dark:bg-slate-800" />

              <button
                type="button"
                onClick={() => {
                  setShowOrderStatusSettings(true);
                  setShowOrderToolsMenu(false);
                }}
                className="w-full text-start px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2.5 text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <Layers className="w-4 h-4 text-purple-600" />
                <span>{isAr ? 'تخصيص حالات الطلب' : 'Customize Statuses'}</span>
              </button>
            </FloatingPopover>

            <FloatingPopover
              open={showColumnsPopover}
              anchorRef={columnsBtnRef}
              onClose={() => setShowColumnsPopover(false)}
              width={280}
              align="end"
              estimatedHeight={420}
              preferBelow={false}
              className="rounded-2xl border shadow-xl p-3 space-y-2.5"
              style={{
                background: 'var(--surface)',
                borderColor: 'var(--border)',
                direction: dir === 'rtl' ? 'rtl' : 'ltr',
              }}
            >
              <div
                className="flex items-center justify-between pb-2 border-b"
                style={{ borderColor: 'var(--border)' }}
              >
                <span className="font-bold text-xs" style={{ color: 'var(--text)' }}>
                  {t('customizeColumns')}
                </span>
                <button
                  type="button"
                  onClick={() => setShowColumnsPopover(false)}
                  className="cursor-pointer"
                  style={{ color: 'var(--muted)' }}
                  aria-label={isAr ? 'إغلاق' : 'Close'}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="relative">
                <Search
                  className="w-3.5 h-3.5 absolute start-2.5 top-1/2 -translate-y-1/2"
                  style={{ color: 'var(--muted)' }}
                />
                <input
                  type="text"
                  placeholder={isAr ? 'بحث في الأعمدة...' : 'Search columns...'}
                  value={columnSearch}
                  onChange={(e) => setColumnSearch(e.target.value)}
                  className="w-full ps-8 pe-2.5 py-1.5 text-xs rounded-lg border focus:outline-none"
                  style={{
                    background: 'var(--surface)',
                    borderColor: 'var(--border)',
                    color: 'var(--text)',
                  }}
                />
              </div>

              <div className="max-h-80 overflow-y-auto space-y-1 pe-1">
                {orderColumnDefs
                  .filter((c) => c.label.toLowerCase().includes(columnSearch.toLowerCase()))
                  .map((col) => (
                    <label
                      key={col.id}
                      className="flex items-center justify-between gap-2 p-1.5 rounded-lg cursor-pointer text-xs"
                      style={{ color: 'var(--text)' }}
                    >
                      <span className="font-medium min-w-0 truncate">{col.label}</span>
                      <input
                        type="checkbox"
                        checked={orderColVisible(col.id)}
                        onChange={(e) =>
                          setVisibleColumns((prev) => ({
                            ...prev,
                            [col.id]: e.target.checked,
                          }))
                        }
                        className="rounded cursor-pointer shrink-0"
                      />
                    </label>
                  ))}
              </div>

              <div className="pt-2 border-t flex justify-end" style={{ borderColor: 'var(--border)' }}>
                <button
                  type="button"
                  onClick={resetOrderVisibleColumns}
                  className="text-xs font-bold cursor-pointer px-2 py-1 rounded-lg"
                  style={{ color: 'var(--accent)' }}
                >
                  {isAr ? 'إعادة الكل' : 'Reset all'}
                </button>
              </div>
            </FloatingPopover>
          </div>
        </div>

        <OrderFilters
          filters={{ ...orderFilters, status: activeTab }}
          onChange={applyOrderFilters}
          onReset={() => {
            resetOrderFilters();
            toast(isAr ? 'تمت استعادة الفلاتر الافتراضية' : 'Filters reset to default', 'info');
          }}
          isOpen={showMoreFilters}
        />

        {/* ── BULK ACTIONS BAR (Matching Image 1) ── */}
        {selectedOrderIds.length > 0 && (
          <div className="flex items-center justify-between gap-3 p-3 bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-900/50 rounded-xl text-xs shadow-xs animate-in fade-in flex-wrap">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="font-bold text-teal-900 dark:text-teal-200 flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-md bg-teal-600 text-white flex items-center justify-center text-[10px]">
                  {selectedOrderIds.length}
                </span>
                <span>{isAr ? `إجراءات جماعية (${selectedOrderIds.length}محدد)` : `Bulk Actions (${selectedOrderIds.length} selected)`}</span>
              </span>

              {/* Update Status Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setBulkStatusOpen(!bulkStatusOpen)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 font-bold flex items-center gap-1.5 hover:bg-slate-50 cursor-pointer shadow-2xs"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-teal-600" />
                  <span>{isAr ? 'تحديث الحالة' : 'Update Status'}</span>
                  <ChevronDown className="w-3 h-3 text-slate-400" />
                </button>
                {bulkStatusOpen && (
                  <div className="absolute start-0 top-full mt-1 w-52 u-dropdown-list rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl p-1 z-50">
                    {ORDER_STATUS_CATALOG.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => {
                          handleBulkUpdateStatus(opt.value as OrderStatus);
                          setBulkStatusOpen(false);
                        }}
                        className={`w-full text-start px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer ${
                          opt.value === 'cancelled' || opt.value === 'returned'
                            ? 'text-rose-600 dark:text-rose-400'
                            : ''
                        }`}
                      >
                        {catalogLabel(opt, isAr)}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Assign to Staff */}
              <button
                type="button"
                onClick={() => setShowAutoAssignmentModal(true)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 font-bold flex items-center gap-1.5 hover:bg-slate-50 cursor-pointer shadow-2xs"
              >
                <UserCheck className="w-3.5 h-3.5 text-teal-600" />
                <span>{isAr ? 'تعيين لموظف' : 'Assign to Staff'}</span>
              </button>

              {/* Print Invoices */}
              <button
                type="button"
                onClick={() => {
                  const first = currentOrders.find((o) => selectedOrderIds.includes(o.id));
                  if (first) {
                    setInvoiceOrder(first);
                    setShowInvoiceModal(true);
                  }
                }}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 font-bold flex items-center gap-1.5 hover:bg-slate-50 cursor-pointer shadow-2xs"
              >
                <Printer className="w-3.5 h-3.5 text-teal-600" />
                <span>{isAr ? 'طباعة الفواتير' : 'Print Invoices'}</span>
              </button>

              {/* Export Excel (styled columns — not plain CSV) */}
              <button
                type="button"
                onClick={() => {
                  const toExport = currentOrders.filter((o) => selectedOrderIds.includes(o.id));
                  handleExportOrders(toExport, 'xlsx', `selected_orders_${Date.now()}.xls`);
                }}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 font-bold flex items-center gap-1.5 hover:bg-slate-50 cursor-pointer shadow-2xs"
              >
                <Download className="w-3.5 h-3.5 text-teal-600" />
                <span>{isAr ? 'تصدير إكسل' : 'Export Excel'}</span>
              </button>

              {/* Archive / Restore */}
              {activeTab === 'archived' ? (
                <button
                  type="button"
                  onClick={handleBulkRestore}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 font-bold flex items-center gap-1.5 hover:bg-slate-50 cursor-pointer shadow-2xs"
                >
                  <ArchiveRestore className="w-3.5 h-3.5 text-teal-600" />
                  <span>{isAr ? 'استعادة' : 'Restore'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleBulkArchive}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 font-bold flex items-center gap-1.5 hover:bg-slate-50 cursor-pointer shadow-2xs"
                >
                  <Archive className="w-3.5 h-3.5 text-slate-500" />
                  <span>{isAr ? 'أرشفة' : 'Archive'}</span>
                </button>
              )}

              {/* Permanent delete — removes rows from DB (not just status Deleted) */}
              <button
                type="button"
                onClick={handleBulkPermanentDelete}
                className="px-3 py-1.5 rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 font-bold flex items-center gap-1.5 hover:bg-rose-100 dark:hover:bg-rose-900/50 cursor-pointer shadow-2xs"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isAr ? 'حذف نهائي' : 'Delete Permanently'}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setSelectedOrderIds([])}
              className="px-2.5 py-1 text-slate-500 hover:text-slate-700 dark:hover:text-white cursor-pointer font-semibold text-xs"
            >
              {isAr ? 'إلغاء التحديد' : 'Clear selection'}
            </button>
          </div>
        )}

        {/* ── ORDERS TABLE (Mockup 04) — lean min-widths; less H-scroll on laptop ── */}
        <div className={`${pagedOrders.length > 0 ? 'md:hidden' : 'hidden'} space-y-2.5 pt-1`}>
          {pagedOrders.map((ord) => {
            const itemsList = ord.items && ord.items.length > 0 ? ord.items : [];
            const itemSummary = String((ord as any).itemsSummary || '');
            const itemName = resolveItemName(itemsList[0] || null, itemSummary) || (isAr ? 'عنصر الطلب' : 'Order Item');
            return (
              <button
                key={`order-card-${ord.id}`}
                type="button"
                onClick={() => setSelectedOrder(ord)}
                className="w-full text-start rounded-2xl border p-3 flex items-start gap-3 cursor-pointer"
                style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
              >
                <OrderProductThumb src={resolveItemImage(itemsList[0] || null, itemSummary)} alt={itemName} className="w-14 h-14" />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-black text-sm tabular-nums" style={{ color: 'var(--text)' }}>{displayOrderNumber(ord.orderNumber)}</span>
                    {getStatusBadge(ord.status)}
                  </div>
                  <div className="text-xs font-bold truncate" style={{ color: 'var(--text)' }}>{getCustomerDisplayName(ord.customerName, locale)}</div>
                  <div className="text-xs leading-snug line-clamp-2" style={{ color: 'var(--muted)' }}>{itemName}</div>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    {getPaymentBadge(ord.paymentMethod)}
                    <span className="text-sm font-black tabular-nums whitespace-nowrap" style={{ color: 'var(--text)' }}>{money(ord.total)}</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <div className={`${pagedOrders.length > 0 ? 'hidden md:block' : ''} overflow-x-auto overflow-y-visible pt-1 w-full relative z-0`}>
          <table className="w-full min-w-[980px] text-start text-sm border-collapse u-data-table">
            <thead>
              <tr>
                <th className="w-8 text-start px-1.5 py-2">
                  <input
                    type="checkbox"
                    checked={pagedOrders.length > 0 && selectedOrderIds.length === pagedOrders.length}
                    onChange={toggleSelectAll}
                    className="rounded cursor-pointer"
                  />
                </th>
                {orderColVisible('orderNo') && (
                  <th className="text-start font-extrabold min-w-[72px] px-1.5 py-2 whitespace-nowrap">
                    {isAr ? 'رقم الطلب' : '# Order No.'}
                  </th>
                )}
                {orderColVisible('customer') && (
                  <th className="text-start font-extrabold min-w-[108px] px-1.5 py-2">
                    {isAr ? 'العميل' : 'Customer'}
                  </th>
                )}
                {orderColVisible('products') && (
                  <th className="text-start font-extrabold min-w-[220px] px-1.5 py-2">
                    {isAr ? 'المنتجات' : 'Products'}
                  </th>
                )}
                {orderColVisible('total') && (
                  <th className="text-start font-extrabold min-w-[72px] px-1.5 py-2 whitespace-nowrap">
                    {isAr ? 'المبلغ الإجمالي' : 'Total Amount'}
                  </th>
                )}
                {orderColVisible('cost') && (
                  <th className="text-start font-extrabold min-w-[72px] px-1.5 py-2 whitespace-nowrap">
                    {commerceTerm('costPrice', isAr)}
                  </th>
                )}
                {orderColVisible('paymentMethod') && (
                  <th className="text-start font-extrabold min-w-[88px] px-1.5 py-2">
                    {isAr ? 'طريقة الدفع' : 'Payment Method'}
                  </th>
                )}
                {orderColVisible('orderStatus') && (
                  <th className="text-start font-extrabold min-w-[84px] px-1.5 py-2 whitespace-nowrap">
                    {isAr ? 'حالة الطلب' : 'Order Status'}
                  </th>
                )}
                {orderColVisible('orderSource') && (
                  <th className="text-start font-extrabold min-w-[84px] px-1.5 py-2">
                    {isAr ? 'مصدر الطلب' : 'Order Source'}
                  </th>
                )}
                {orderColVisible('orderDate') && (
                  <th className="text-start font-extrabold min-w-[88px] px-1.5 py-2 whitespace-nowrap">
                    {isAr ? 'تاريخ الطلب ↓' : 'Order Date ↓'}
                  </th>
                )}
                {orderColVisible('actions') && (
                  <th className="text-center font-extrabold w-12 min-w-[48px] px-1 py-2">
                    {isAr ? 'الإجراءات' : 'Actions'}
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {ordersListBusy && pagedOrders.length === 0 ? (
                Array.from({ length: 6 }).map((_, rIdx) => (
                  <SkeletonTableRow key={`orders-skeleton-${rIdx}`} columns={orderTableColSpan} />
                ))
              ) : pagedOrders.length === 0 ? (
                <tr>
                  <td colSpan={orderTableColSpan} className="py-16 text-center">
                    <div className="max-w-sm mx-auto space-y-3">
                      <div className="w-14 h-14 rounded-2xl bg-teal-50 dark:bg-teal-950/40 text-teal-600 mx-auto flex items-center justify-center shadow-xs">
                        <ShoppingBag className="w-7 h-7 stroke-[1.5]" />
                      </div>
                      <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                        {isAr ? 'لم يتم العثور على أي طلبات' : 'No records found'}
                      </h3>
                      <p className="text-xs text-slate-400 dark:text-slate-500">
                        {isAr
                          ? 'لا توجد طلبات تطابق الفلاتر المحددة في هذا المتجر. يمكنك تجربة تعديل الفلاتر أو إنشاء طلب جديد.'
                          : 'No orders match your selected filters in this store. Try adjusting filters or create a new order.'}
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowNewOrderModal(true)}
                        className="px-4 py-2 rounded-xl text-xs font-bold text-white shadow-xs cursor-pointer inline-flex items-center gap-1.5 transition-all hover:opacity-90"
                        style={{ background: 'var(--portal-cta)' }}
                      >
                        <Plus className="w-4 h-4" />
                        <span>{isAr ? 'إنشاء طلب جديد' : 'Create Order'}</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                pagedOrders.map((ord, ordIdx) => {
                  const isChecked = selectedOrderIds.includes(ord.id);
                  const itemsList = ord.items && ord.items.length > 0 ? ord.items : [];
                  const extraCount = ord.itemsCount > 1 ? `+${ord.itemsCount - 1}` : null;
                  const itemSummary = String((ord as any).itemsSummary || '');
                  const itemThumb = resolveItemImage(itemsList[0] || null, itemSummary);
                  const itemName = resolveItemName(itemsList[0] || null, itemSummary) || (isAr ? 'عنصر الطلب' : 'Order Item');

                  return (
                    <tr
                      key={ord.id || ord.orderNumber || `order-${ordIdx}`}
                      className="hover:[background:var(--hover-bg)] transition-colors group"
                    >
                      {/* Checkbox */}
                      <td className="w-8 text-start px-1.5 py-2">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleSelectOrder(ord.id)}
                          className="rounded cursor-pointer"
                        />
                      </td>

                      {/* # Order No. */}
                      {orderColVisible('orderNo') && (
                      <td className="font-mono font-bold whitespace-nowrap px-1.5 py-2">
                        <button
                          type="button"
                          onClick={() => setSelectedOrder(ord)}
                          className="hover:underline cursor-pointer font-bold text-sm text-start leading-tight tabular-nums"
                          style={{ color: 'var(--glass-navy, #0f172a)' }}
                          title={ord.orderNumber}
                        >
                          {displayOrderNumber(ord.orderNumber)}
                        </button>
                      </td>
                      )}

                      {/* Customer */}
                      {orderColVisible('customer') && (
                      <td className="px-1.5 py-2">
                        <div className="font-bold text-sm max-w-[140px] truncate leading-snug" title={getCustomerDisplayName(ord.customerName, locale)} style={{ color: 'var(--text)' }}>
                          {getCustomerDisplayName(ord.customerName, locale)}
                        </div>
                        <div className="text-xs font-mono mt-0.5 whitespace-nowrap leading-tight" style={{ color: '#475569' }}>
                          {ord.customerPhone}
                        </div>
                      </td>
                      )}

                      {/* Products */}
                      {orderColVisible('products') && (
                      <td className="px-1.5 py-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <OrderProductThumb src={itemThumb} alt={itemName} className="w-11 h-11" />
                          <div className="min-w-0 flex-1">
                            <div className="font-bold text-sm leading-snug line-clamp-2" title={itemName} style={{ color: 'var(--text)' }}>
                              {itemName}
                            </div>
                            <div className="text-xs text-slate-600 font-mono mt-0.5 whitespace-nowrap">
                              {isAr ? 'الكمية' : 'Qty'} {itemsList[0]?.quantity || 1}
                              {extraCount && (
                                <span className="ms-1 px-1.5 py-0.2 rounded bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 font-bold text-[11px]">
                                   {extraCount}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      )}

                      {/* Total Amount */}
                      {orderColVisible('total') && (
                      <td
                        className="whitespace-nowrap font-black text-sm text-start px-1.5 py-2"
                        style={{ color: 'var(--text)' }}
                      >
                        {money(ord.total)}
                      </td>
                      )}

                      {/* Cost Price */}
                      {orderColVisible('cost') && (
                      <td
                        className="whitespace-nowrap font-bold text-sm text-start tabular-nums px-1.5 py-2"
                        style={{ color: 'var(--muted)' }}
                      >
                        {(() => {
                          const c = resolveOrderCost(ord);
                          return c != null ? money(c) : '—';
                        })()}
                      </td>
                      )}

                      {/* Payment Method */}
                      {orderColVisible('paymentMethod') && (
                      <td className="text-start px-1.5 py-2">
                        {getPaymentBadge(ord.paymentMethod)}
                      </td>
                      )}

                      {/* Order Status */}
                      {orderColVisible('orderStatus') && (
                      <td className="text-start px-1.5 py-2">
                        <div className="flex flex-col items-start gap-1">
                          {getStatusBadge(ord.status)}
                          {(() => {
                            const untouched = formatUntouchedLabel(ord);
                            if (!untouched) return null;
                            return (
                              <span
                                className="inline-flex items-center gap-0.5 text-xs font-bold text-amber-700 dark:text-amber-300 whitespace-nowrap"
                                title={untouched}
                              >
                                <Clock className="w-3 h-3 shrink-0" />
                                {untouched}
                              </span>
                            );
                          })()}
                        </div>
                      </td>
                      )}

                      {/* Order Source */}
                      {orderColVisible('orderSource') && (
                      <td className="whitespace-nowrap text-start px-1.5 py-2">
                        <div className="flex items-center gap-1 font-semibold text-xs whitespace-nowrap" style={{ color: 'var(--text)' }}>
                          {getSourceIcon(ord.source)}
                          <span className="truncate max-w-[72px]">{localizeSalesChannel(ord.source, locale)}</span>
                        </div>
                      </td>
                      )}

                      {/* Order Date */}
                      {orderColVisible('orderDate') && (
                      <td className="whitespace-nowrap text-xs text-start px-1.5 py-2" style={{ color: '#475569' }}>
                        <div className="font-semibold whitespace-nowrap text-sm" style={{ color: 'var(--text)' }}>
                          {ord.date || '—'}
                        </div>
                        <div className="text-xs whitespace-nowrap" style={{ color: '#64748b' }}>
                          {ord.time || '—'}
                        </div>
                      </td>
                      )}

                      {/* Actions */}
                      {orderColVisible('actions') && (
                      <td className="text-center whitespace-nowrap w-12 px-1 py-2">
                        <div className="inline-flex items-center justify-center gap-1 w-full">
                          <button
                            type="button"
                            onClick={() => setSelectedOrder(ord)}
                            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shadow-xs transition-colors shrink-0"
                            style={{
                              border: '1px solid var(--table-border, rgba(15,23,42,0.16))',
                              color: 'var(--glass-navy, #0f172a)',
                            }}
                            title={isAr ? 'تعديل الطلب' : 'Edit Order'}
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            data-order-actions-trigger
                            onClick={(e) => {
                              e.stopPropagation();
                              if (activeActionMenuId === ord.id) {
                                setActiveActionMenuId(null);
                                setActionMenuMode('main');
                                actionMenuAnchorRef.current = null;
                                return;
                              }
                              actionMenuAnchorRef.current = e.currentTarget;
                              setActionMenuMode('main');
                              setActiveActionMenuId(ord.id);
                            }}
                            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shadow-xs transition-colors shrink-0"
                            style={{
                              border: '1px solid var(--table-border, rgba(15,23,42,0.16))',
                              color: '#475569',
                            }}
                            title={isAr ? 'المزيد' : 'More Actions'}
                          >
                            <MoreHorizontal className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* ── PAGINATION CONTROLS (Mockup 04) ── */}
        <div className="pb-6">
          <WindowedPagination
            currentPage={safePage}
            totalPages={pageCount}
            totalCount={totalCount}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={handleOrdersPageSizeChange}
            isAr={isAr}
            itemLabel={isAr ? 'طلب' : 'orders'}
            pageSizeOptions={[10, 20, 50, 100]}
          />
        </div>
      </div>

      {/* Row actions — body portal, full height (no half-open clip) */}
      {(() => {
        const ord =
          (activeActionMenuId &&
            (pagedOrders.find((o) => o.id === activeActionMenuId) ||
              currentOrders.find((o) => o.id === activeActionMenuId))) ||
          null;
        const closeMenu = () => {
          setActiveActionMenuId(null);
          setActionMenuMode('main');
          actionMenuAnchorRef.current = null;
        };
        return (
          <FloatingPopover
            open={!!activeActionMenuId && !!ord}
            anchorRef={actionMenuAnchorRef}
            onClose={closeMenu}
            width={208}
            align="end"
            estimatedHeight={actionMenuMode === 'status' ? 560 : 420}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl p-1 text-xs font-semibold"
          >
            {!ord ? null : actionMenuMode === 'status' ? (
              <>
                <button
                  type="button"
                  onClick={() => setActionMenuMode('main')}
                  className="w-full text-start px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer text-slate-600 dark:text-slate-300"
                >
                  <ChevronLeft className="w-3.5 h-3.5 rtl:rotate-180" />
                  <span>{isAr ? 'رجوع' : 'Back'}</span>
                </button>
                <div className="px-3 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  {isAr ? 'تحديث حالة الطلب' : 'Update Order Status'}
                </div>
                {ORDER_STATUS_CATALOG.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      updateOrderStatus(ord.id, opt.value as OrderStatus, activeStore.id);
                      toast(
                        isAr
                          ? `تم تحديث الحالة إلى «${catalogLabel(opt, isAr)}»`
                          : `Status updated to “${catalogLabel(opt, isAr)}”`,
                        'success',
                      );
                      closeMenu();
                    }}
                    className="w-full text-start px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-200"
                  >
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        ord.status === opt.value ? 'bg-teal-500' : 'bg-slate-300 dark:bg-slate-600'
                      }`}
                    />
                    <span>{catalogLabel(opt, isAr)}</span>
                  </button>
                ))}
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedOrder(ord);
                    closeMenu();
                  }}
                  className="w-full text-start px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-200"
                >
                  <Edit className="w-3.5 h-3.5 text-teal-500" />
                  <span>{isAr ? 'تعديل الطلب' : 'Edit Order'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setInvoiceOrder(ord);
                    setShowInvoiceModal(true);
                    closeMenu();
                  }}
                  className="w-full text-start px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-200"
                >
                  <Printer className="w-3.5 h-3.5 text-emerald-500" />
                  <span>{isAr ? 'طباعة فاتورة' : 'Print Invoice'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    copyToClipboard(displayOrderNumber(ord.orderNumber), ord.id);
                    closeMenu();
                  }}
                  className="w-full text-start px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-200"
                >
                  <Copy className="w-3.5 h-3.5 text-slate-400" />
                  <span>{isAr ? 'نسخ رقم الطلب' : 'Copy Order Number'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActionMenuMode('status')}
                  className="w-full text-start px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-200"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-sky-500" />
                  <span>{isAr ? 'تحديث حالة الطلب' : 'Update Order Status'}</span>
                </button>
                <div className="h-[1px] my-1 bg-slate-100 dark:bg-slate-800" />
                {ord.isArchived ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        closeMenu();
                        handleRestoreSingleOrder(ord);
                      }}
                      className="w-full text-start px-3 py-2 rounded-lg text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 flex items-center gap-2 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{t('restoreOrder') || (isAr ? 'استعادة الطلب' : 'Restore Order')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        closeMenu();
                        handlePermanentDeleteSingleOrder(ord);
                      }}
                      className="w-full text-start px-3 py-2 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-2 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t('permanentDeleteOrder') || (isAr ? 'حذف نهائي' : 'Delete Permanently')}</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        closeMenu();
                        handleArchiveSingleOrder(ord);
                      }}
                      className="w-full text-start px-3 py-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                    >
                      <Archive className="w-3.5 h-3.5 text-slate-500" />
                      <span>{isAr ? 'أرشفة الطلب' : 'Archive Order'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        closeMenu();
                        void handlePermanentDeleteSingleOrder(ord);
                      }}
                      className="w-full text-start px-3 py-2 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-2 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t('permanentDeleteOrder') || (isAr ? 'حذف نهائي' : 'Delete Permanently')}</span>
                    </button>
                  </>
                )}
              </>
            )}
          </FloatingPopover>
        );
      })()}

      <Suspense fallback={null}>
        {/* ── NEW ORDER MODAL (Store scoped) ── */}
        {showNewOrderModal && (
          <CreateStoreOrderModal
            storeName={activeStore.name}
            storeId={activeStore.id}
            products={currentProducts}
            onClose={() => setShowNewOrderModal(false)}
            onCreate={async (orderData) => {
              const created = await addOrder(
                { ...orderData, storeId: activeStore.id } as any,
                activeStore.id,
              );
              setShowNewOrderModal(false);
              toast(t('orderCreatedSuccess'), 'success');
              return created;
            }}
          />
        )}

        {/* ── MODALS (Invoice Print & Edit Order) ── */}
        {showInvoiceModal && previewInvoiceDoc && (
          <InvoicePreviewModal
            isOpen={showInvoiceModal}
            onClose={() => setShowInvoiceModal(false)}
            document={previewInvoiceDoc}
            config={invoiceConfig}
            onConfigChange={(updated: any) => setInvoiceConfig(updated)}
          />
        )}

        {showReturnsModal && (
          <ReturnsManager
            isOpen={showReturnsModal}
            onClose={() => setShowReturnsModal(false)}
            order={returnsOrder}
          />
        )}

        {showCodLedgerModal && (
          <CodLedgerModal
            isOpen={showCodLedgerModal}
            onClose={() => setShowCodLedgerModal(false)}
            orders={activeOrders}
            onViewOrder={(ord) => {
              setShowCodLedgerModal(false);
              setDetailsModalOrder(ord);
              setShowDetailsModal(true);
            }}
          />
        )}

        {showDetailsModal && (
          <OrderDetailsModal
            isOpen={showDetailsModal}
            onClose={() => {
              setShowDetailsModal(false);
              setDetailsModalOrder(null);
            }}
            order={detailsModalOrder}
            onPrintInvoice={(ord) => {
              setInvoiceOrder(ord);
              setShowInvoiceModal(true);
            }}
            onEditOrder={(ord) => {
              setShowDetailsModal(false);
              setDetailsModalOrder(null);
              setSelectedOrder(ord);
            }}
          />
        )}

        {/* Order Details sheet (OTO-style) — real order API data */}
        {showOrderDetailsSheetModal && orderDetailsSheetOrder && (
          <ShippingOrderDetailsModal
            isOpen={showOrderDetailsSheetModal}
            onClose={() => {
              setShowOrderDetailsSheetModal(false);
              setOrderDetailsSheetOrder(null);
              setOrderDetailsSheetLabelUrl(null);
            }}
            order={orderDetailsSheetOrder}
            store={activeStore}
            locale={locale}
            labelUrl={orderDetailsSheetLabelUrl}
          />
        )}

        {/* Courier Shipping Label Printable Barcode Modal (thermal secondary) */}
        {showShippingLabelModal && shippingLabelOrder && (
          <CourierShippingLabelModal
            isOpen={showShippingLabelModal}
            onClose={() => {
              setShowShippingLabelModal(false);
              setShippingLabelOrder(null);
            }}
            labelData={{
              carrier: ((shippingLabelOrder.shippingCompany || '').toLowerCase().includes('spl') || (shippingLabelOrder.shippingCompany || '').toLowerCase().includes('post')
                ? 'spl'
                : (shippingLabelOrder.shippingCompany || '').toLowerCase().includes('aramex')
                ? 'aramex'
                : (shippingLabelOrder.shippingCompany || '').toLowerCase().includes('dhl')
                ? 'dhl'
                : (shippingLabelOrder.shippingCompany || '').toLowerCase().includes('smsa')
                ? 'smsa'
                : 'generic') as CourierCarrierCode,
              carrierName: shippingLabelOrder.shippingCompany || (isAr ? 'غير محدد' : 'Not set'),
              carrierNameAr: (shippingLabelOrder.shippingCompany || '').toLowerCase().includes('spl')
                ? 'البريد السعودي'
                : (shippingLabelOrder.shippingCompany || '').toLowerCase().includes('aramex')
                ? 'أرامكس'
                : (shippingLabelOrder.shippingCompany || '').toLowerCase().includes('smsa')
                ? 'سمسا'
                : (shippingLabelOrder.shippingCompany || 'غير محدد'),
              trackingNumber: shippingLabelOrder.trackingNumber || '',
              awbNumber: shippingLabelOrder.trackingNumber || '',
              orderNumber: shippingLabelOrder.orderNumber,
              orderDate: shippingLabelOrder.date || '',
              sender: {
                name: activeStore.name || '',
                nameAr: activeStore.nameAr || activeStore.name || '',
                phone: activeStore.contactPhone || activeStore.phone || '',
                address: '',
                city: '',
                country: isAr ? 'السعودية' : 'Saudi Arabia',
              },
              recipient: {
                name: shippingLabelOrder.customerName,
                phone: shippingLabelOrder.customerPhone,
                address: shippingLabelOrder.shippingAddress || shippingLabelOrder.deliveryLocation || '',
                city: '',
                country: isAr ? 'السعودية' : 'Saudi Arabia',
              },
              packageDetails: {
                weightKg: 0,
                pieces: shippingLabelOrder.items?.length || 1,
                contentDescription: isAr ? 'منتجات الطلب' : 'Order items',
                contentDescriptionAr: 'منتجات الطلب',
                declaredValueSar: Number(shippingLabelOrder.total) || 0,
              },
              payment: {
                method: (shippingLabelOrder.paymentMethod || '').toLowerCase().includes('cod') ||
                  (shippingLabelOrder.paymentMethod || '').toLowerCase().includes('cash') ||
                  (shippingLabelOrder.codStatus && shippingLabelOrder.codStatus !== 'not_cod')
                  ? 'cod'
                  : 'prepaid',
                codAmountSar: Number(shippingLabelOrder.total) || 0,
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

        {/* ── SUB-MODALS (Image 1 & Image 2) ── */}
        {showOrderStatusSettings && (
          <OrderStatusSettingsModal
            isOpen={showOrderStatusSettings}
            onClose={() => setShowOrderStatusSettings(false)}
            storeId={activeStore.id}
          />
        )}

        {showExportTemplateModal && (
          <ExportTemplateModal
            isOpen={showExportTemplateModal}
            onClose={() => setShowExportTemplateModal(false)}
            storeId={activeStore.id}
            onExport={(fields, format) => {
              handleExportOrders(
                filteredOrders,
                format,
                `orders_export_${Date.now()}.${format === 'xlsx' ? 'xls' : 'csv'}`,
                fields,
              );
            }}
          />
        )}

        {showAutoAssignmentModal && (
          <AutomaticAssignmentModal
            isOpen={showAutoAssignmentModal}
            onClose={() => setShowAutoAssignmentModal(false)}
            storeId={activeStore.id}
            orders={activeOrders}
          />
        )}

        {showPaymentTransactionsModal && (
          <PaymentTransactionsModal
            isOpen={showPaymentTransactionsModal}
            onClose={() => setShowPaymentTransactionsModal(false)}
          />
        )}
      </Suspense>
    </AdminPageShell>
  );
};

