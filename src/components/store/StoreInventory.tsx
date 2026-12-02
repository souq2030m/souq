import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Boxes,
  Search,
  AlertTriangle,
  CheckCircle2,
  PackageX,
  Plus,
  Minus,
  Warehouse,
  ArrowLeftRight,
  SlidersHorizontal,
  Download,
  PackagePlus,
  Eye,
  History,
  LayoutDashboard,
  List,
  Settings,
} from 'lucide-react';
import { useTenant } from '../../context/TenantContext';
import { usePrefs } from '../../i18n/PrefsContext';
import { useToast } from '../common/ToastProvider';
import { WindowedPagination } from '../common/WindowedPagination';
import { handleImageError, FALLBACK_PRODUCT_IMAGE } from '../../utils/imageFallback';
import { getProductDisplayCategory, getProductDisplayName } from '../../utils/storeLocalization';
import type { Product } from '../../types';
import { createStockMovementApi, listWarehousesApi } from '../../services/inventoryWarehousesApi';
import { InventoryWarehousesPanel } from './inventory/InventoryWarehousesPanel';
import { InventoryMovementsPanel } from './inventory/InventoryMovementsPanel';
import { InventoryTransfersPanel } from './inventory/InventoryTransfersPanel';
import { InventoryAdjustmentsPanel } from './inventory/InventoryAdjustmentsPanel';
import { InventorySettingsPanel } from './inventory/InventorySettingsPanel';

export type InventoryView =
  | 'dashboard'
  | 'all'
  | 'warehouses'
  | 'movements'
  | 'transfers'
  | 'adjustments'
  | 'settings';

const VIEW_KEY = 'unityteck-inventory-view';
const VIEW_EVENT = 'unityteck-inventory-view';

const VALID_VIEWS: InventoryView[] = [
  'dashboard',
  'all',
  'warehouses',
  'movements',
  'transfers',
  'adjustments',
  'settings',
];

function readInventoryView(): InventoryView {
  try {
    const v = sessionStorage.getItem(VIEW_KEY);
    if (v && (VALID_VIEWS as string[]).includes(v)) return v as InventoryView;
  } catch {
    /* ignore */
  }
  return 'dashboard';
}

function productStock(p: Product | Record<string, unknown>): number {
  const row = p as Product & { inventory?: number };
  if (typeof row.stock === 'number' && Number.isFinite(row.stock)) return Math.max(0, row.stock);
  if (typeof row.inventory === 'number' && Number.isFinite(row.inventory)) return Math.max(0, row.inventory);
  return 0;
}

function reorderLevel(p: Product): number {
  if (typeof p.lowStockAlert === 'number' && Number.isFinite(p.lowStockAlert) && p.lowStockAlert >= 0) {
    return p.lowStockAlert;
  }
  return 5;
}

type StockTone = 'in' | 'low' | 'out';

function stockTone(p: Product, qty: number): StockTone {
  if (qty <= 0) return 'out';
  if (qty <= reorderLevel(p)) return 'low';
  return 'in';
}

function exportInventoryCsv(
  rows: Array<{ product: Product; qty: number; tone: StockTone }>,
  isAr: boolean,
) {
  const headers = isAr
    ? ['الاسم', 'رمز المنتج', 'التصنيف', 'الكمية', 'حد إعادة الطلب', 'الحالة']
    : ['Name', 'SKU', 'Category', 'Qty', 'Reorder Level', 'Status'];
  const statusLabel = (t: StockTone) =>
    t === 'out'
      ? isAr
        ? 'نفد المخزون'
        : 'Out of Stock'
      : t === 'low'
        ? isAr
          ? 'مخزون منخفض'
          : 'Low Stock'
        : isAr
          ? 'متوفر'
          : 'In Stock';
  const lines = [
    headers.join(','),
    ...rows.map(({ product, qty, tone }) => {
      const name = getProductDisplayName(product, isAr ? 'ar' : 'en').replace(/"/g, '""');
      const sku = String(product.sku || '').replace(/"/g, '""');
      const cat = (getProductDisplayCategory(product, isAr ? 'ar' : 'en') || '').replace(/"/g, '""');
      return `"${name}","${sku}","${cat}",${qty},${reorderLevel(product)},"${statusLabel(tone)}"`;
    }),
  ];
  const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `inventory-${Date.now()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export const StoreInventory: React.FC = () => {
  const { activeStore, currentProducts, updateProduct } = useTenant();
  const { locale } = usePrefs();
  const { toast } = useToast();
  const isAr = locale === 'ar';

  const [view, setView] = useState<InventoryView>(() => readInventoryView());
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'low' | 'out' | 'in'>('all');
  const [filterCategory, setFilterCategory] = useState('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [warehouseCount, setWarehouseCount] = useState(0);

  const setInventoryView = useCallback((next: InventoryView) => {
    setView(next);
    try {
      sessionStorage.setItem(VIEW_KEY, next);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    const onView = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail;
      if (detail && (VALID_VIEWS as string[]).includes(detail)) {
        setInventoryView(detail as InventoryView);
      }
    };
    window.addEventListener(VIEW_EVENT, onView);
    return () => window.removeEventListener(VIEW_EVENT, onView);
  }, [setInventoryView]);

  useEffect(() => {
    const sid = activeStore?.id;
    if (!sid) {
      setWarehouseCount(0);
      return;
    }
    let cancelled = false;
    void listWarehousesApi(sid)
      .then((res) => {
        if (cancelled) return;
        const n = Array.isArray(res.data) ? res.data.filter((r) => r.status !== 'archived').length : 0;
        setWarehouseCount(n);
      })
      .catch(() => {
        if (!cancelled) setWarehouseCount(0);
      });
    return () => {
      cancelled = true;
    };
  }, [activeStore?.id, view]);

  const products = useMemo(() => (currentProducts || []) as Product[], [currentProducts]);

  const enriched = useMemo(
    () =>
      products.map((p) => {
        const qty = productStock(p);
        return { product: p, qty, tone: stockTone(p, qty), reorder: reorderLevel(p) };
      }),
    [products],
  );

  const stats = useMemo(() => {
    const totalProducts = enriched.length;
    const totalStockQty = enriched.reduce((sum, r) => sum + r.qty, 0);
    const lowStock = enriched.filter((r) => r.tone === 'low').length;
    const outOfStock = enriched.filter((r) => r.tone === 'out').length;
    const inStock = enriched.filter((r) => r.tone === 'in').length;
    return {
      totalProducts,
      totalStockQty,
      totalWarehouses: warehouseCount,
      lowStock,
      outOfStock,
      reserved: 0,
      inStock,
    };
  }, [enriched, warehouseCount]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const { product } of enriched) {
      const c = getProductDisplayCategory(product, locale) || '';
      if (c) set.add(c);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [enriched, locale]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enriched.filter(({ product, qty, tone }) => {
      if (filterStatus === 'low' && tone !== 'low') return false;
      if (filterStatus === 'out' && tone !== 'out') return false;
      if (filterStatus === 'in' && tone !== 'in') return false;
      if (filterCategory !== 'all') {
        const cat = getProductDisplayCategory(product, locale) || '';
        if (cat !== filterCategory) return false;
      }
      if (!q) return true;
      const name = getProductDisplayName(product, locale).toLowerCase();
      const sku = String(product.sku || '').toLowerCase();
      return name.includes(q) || sku.includes(q);
    });
  }, [enriched, search, filterStatus, filterCategory, locale]);

  useEffect(() => {
    setPage(1);
  }, [search, filterStatus, filterCategory, view]);

  const totalCount = filtered.length;
  const pageCount = Math.max(1, Math.ceil(totalCount / pageSize));
  const safePage = Math.min(page, pageCount);
  const paged = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, safePage, pageSize]);

  const lowAlerts = useMemo(
    () => enriched.filter((r) => r.tone === 'low' || r.tone === 'out').slice(0, 8),
    [enriched],
  );

  const persistStock = useCallback(
    (id: string, next: number, before: number) => {
      const qty = Math.max(0, Math.floor(next));
      const prev = Math.max(0, Math.floor(before));
      updateProduct(
        id,
        {
          stock: qty,
          badge: qty === 0 ? 'out_of_stock' : undefined,
          stockStatus: qty === 0 ? 'out_of_stock' : qty <= 5 ? 'low_stock' : 'in_stock',
        },
        activeStore?.id,
      );
      const sid = activeStore?.id;
      if (!sid || qty === prev) return;
      const product = products.find((p) => p.id === id);
      const changed = qty - prev;
      void createStockMovementApi(sid, {
        product_id: id,
        product_name: product ? getProductDisplayName(product, locale) : undefined,
        product_sku: product?.sku || undefined,
        movement_type: changed > 0 ? 'addition' : changed < 0 ? 'deduction' : 'adjustment',
        quantity_changed: changed,
        quantity_before: prev,
        quantity_after: qty,
        performed_by: 'merchant',
        notes: 'inventory_adjust',
      }).catch(() => {
        /* movement log optional — stock write already applied */
      });
    },
    [activeStore?.id, updateProduct, products, locale],
  );

  const handleStockDelta = (id: string, current: number, delta: number) => {
    persistStock(id, current + delta, current);
  };

  const handleStockInput = (id: string, val: string, current: number) => {
    const num = parseInt(val, 10);
    persistStock(id, Number.isFinite(num) ? num : 0, current);
  };

  const goWarehouses = () => setInventoryView('warehouses');

  const handleExport = () => {
    if (enriched.length === 0) {
      toast(isAr ? 'لا توجد سجلات للتصدير' : 'No records to export', 'info');
      return;
    }
    exportInventoryCsv(enriched, isAr);
    toast(isAr ? 'تم تصدير تقرير المخزون' : 'Inventory report exported', 'success');
  };

  const kpiCards = [
    {
      key: 'products',
      label: isAr ? 'إجمالي المنتجات' : 'Total Products',
      value: stats.totalProducts,
      tone: 'neutral' as const,
    },
    {
      key: 'qty',
      label: isAr ? 'إجمالي كمية المخزون' : 'Total Stock Quantity',
      value: stats.totalStockQty,
      tone: 'neutral' as const,
    },
    {
      key: 'wh',
      label: isAr ? 'إجمالي المستودعات' : 'Total Warehouses',
      value: stats.totalWarehouses,
      tone: 'neutral' as const,
    },
    {
      key: 'low',
      label: isAr ? 'منتجات منخفضة المخزون' : 'Low Stock Products',
      value: stats.lowStock,
      tone: 'amber' as const,
    },
    {
      key: 'out',
      label: isAr ? 'منتجات نفد مخزونها' : 'Out of Stock Products',
      value: stats.outOfStock,
      tone: 'rose' as const,
    },
    {
      key: 'reserved',
      label: isAr ? 'كميات محجوزة' : 'Reserved Quantities',
      value: stats.reserved,
      tone: 'neutral' as const,
    },
  ];

  const overviewCards = [
    { label: isAr ? 'منتجات متاحة' : 'Available Products', value: stats.inStock, tone: 'emerald' as const },
    { label: isAr ? 'مخزون منخفض' : 'Low Stock Products', value: stats.lowStock, tone: 'amber' as const },
    { label: isAr ? 'نفد المخزون' : 'Out of Stock Products', value: stats.outOfStock, tone: 'rose' as const },
    { label: isAr ? 'منتجات محجوزة' : 'Reserved Products', value: 0, tone: 'neutral' as const },
  ];

  const quickActions = [
    {
      id: 'add-stock',
      icon: PackagePlus,
      label: isAr ? 'إضافة مخزون' : 'Add Stock',
      onClick: () => setInventoryView('all'),
    },
    {
      id: 'add-wh',
      icon: Warehouse,
      label: isAr ? 'إضافة مستودع' : 'Add Warehouse',
      onClick: goWarehouses,
    },
    {
      id: 'transfer',
      icon: ArrowLeftRight,
      label: isAr ? 'نقل مخزون' : 'Transfer Stock',
      onClick: () => setInventoryView('transfers'),
    },
    {
      id: 'adjust',
      icon: SlidersHorizontal,
      label: isAr ? 'تعديل المخزون' : 'Adjust Inventory',
      onClick: () => setInventoryView('adjustments'),
    },
    {
      id: 'export',
      icon: Download,
      label: isAr ? 'تصدير تقرير' : 'Export Report',
      onClick: handleExport,
    },
  ];

  const statusBadge = (tone: StockTone) => {
    if (tone === 'out') {
      return (
        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400 border border-rose-200/80">
          <PackageX className="w-3 h-3 shrink-0" />
          {isAr ? 'نفد' : 'Out'}
        </span>
      );
    }
    if (tone === 'low') {
      return (
        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400 border border-amber-200/80">
          <AlertTriangle className="w-3 h-3 shrink-0" />
          {isAr ? 'منخفض' : 'Low'}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200/80">
        <CheckCircle2 className="w-3 h-3 shrink-0" />
        {isAr ? 'متوفر' : 'In Stock'}
      </span>
    );
  };

  const kpiToneClass = (tone: 'neutral' | 'amber' | 'rose' | 'emerald') => {
    if (tone === 'amber') return 'text-amber-600 dark:text-amber-400';
    if (tone === 'rose') return 'text-rose-600 dark:text-rose-400';
    if (tone === 'emerald') return 'text-emerald-600 dark:text-emerald-400';
    return 'text-[color:var(--text)]';
  };

  return (
    <div
      className="u-page p-4 md:p-8 space-y-6 max-w-7xl mx-auto w-full min-w-0"
      style={{ fontFamily: 'var(--font-ui)' }}
      data-inventory-module="c1-c2"
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-xl md:text-2xl font-black text-[color:var(--text)] flex items-center gap-2.5">
            <Boxes className="w-6 h-6 shrink-0" style={{ color: 'var(--accent)' }} />
            <span>
              {view === 'all'
                ? isAr
                  ? 'كل المخزون'
                  : 'All Inventory'
                : view === 'warehouses'
                  ? isAr
                    ? 'المستودعات'
                    : 'Warehouses'
                  : view === 'movements'
                    ? isAr
                      ? 'حركات المخزون'
                      : 'Stock Movements'
                    : view === 'transfers'
                      ? isAr
                        ? 'نقل المخزون'
                        : 'Stock Transfers'
                      : view === 'adjustments'
                        ? isAr
                          ? 'تعديل المخزون والجرد'
                          : 'Inventory Adjustment & Stocktaking'
                        : view === 'settings'
                          ? isAr
                            ? 'إعدادات المخزون والمستودعات'
                            : 'Inventory & Warehouse Settings'
                          : isAr
                            ? 'المخزون والمستودعات'
                            : 'Inventory & Warehouses'}
            </span>
          </h1>
          <p className="text-xs md:text-sm text-[color:var(--muted)] mt-1">
            {view === 'all'
              ? isAr
                ? 'عرض وإدارة كميات المنتجات ومراقبة مستويات المخزون'
                : 'View and manage product quantities and monitor inventory levels'
              : view === 'warehouses'
                ? isAr
                  ? 'إدارة مواقع التخزين ومتابعة المنتجات والكميات في كل مستودع'
                  : 'Manage storage locations and monitor products and quantities in each warehouse'
                : view === 'movements'
                  ? isAr
                    ? 'تتبع كل العمليات والتغييرات على كميات المنتجات'
                    : 'Track all operations and changes affecting product quantities'
                  : view === 'transfers'
                    ? isAr
                      ? 'نقل المنتجات والكميات بين المستودعات ومتابعة حالة الطلبات'
                      : 'Transfer products between warehouses and monitor request statuses'
                    : view === 'adjustments'
                      ? isAr
                        ? 'تعديل الكميات وتسجيل الفروقات ومطابقة الجرد'
                        : 'Adjust quantities, record discrepancies, and reconcile stocktaking'
                      : view === 'settings'
                        ? isAr
                          ? 'ضبط تتبع المخزون وقواعد المستودعات والإشعارات'
                          : 'Configure inventory tracking, warehouse rules, and notifications'
                        : isAr
                          ? 'إدارة مخزون المنتجات، مراقبة الكميات، والتحكم في عمليات التخزين من مكان واحد'
                          : 'Manage product inventory, monitor stock quantities, and handle storage operations from one place'}
          </p>
        </div>

        <div className="flex items-center gap-1.5 p-1 rounded-xl border border-[color:var(--border)] bg-[color:var(--surface)] shrink-0 flex-wrap">
          {(
            [
              { id: 'dashboard' as const, icon: LayoutDashboard, ar: 'لوحة المخزون', en: 'Dashboard' },
              { id: 'all' as const, icon: List, ar: 'كل المخزون', en: 'All Inventory' },
              { id: 'warehouses' as const, icon: Warehouse, ar: 'المستودعات', en: 'Warehouses' },
              { id: 'movements' as const, icon: History, ar: 'الحركات', en: 'Movements' },
              { id: 'transfers' as const, icon: ArrowLeftRight, ar: 'النقل', en: 'Transfers' },
              { id: 'adjustments' as const, icon: SlidersHorizontal, ar: 'التعديل', en: 'Adjust' },
              { id: 'settings' as const, icon: Settings, ar: 'الإعدادات', en: 'Settings' },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = view === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setInventoryView(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                  active ? 'text-white' : 'text-[color:var(--muted)] hover:text-[color:var(--text)]'
                }`}
                style={active ? { background: 'var(--portal-cta)' } : undefined}
              >
                <Icon className="w-3.5 h-3.5" />
                {isAr ? tab.ar : tab.en}
              </button>
            );
          })}
        </div>
      </div>

      {view === 'warehouses' && activeStore?.id && (
        <InventoryWarehousesPanel
          storeId={activeStore.id}
          onWarehouseCount={setWarehouseCount}
        />
      )}

      {view === 'movements' && activeStore?.id && <InventoryMovementsPanel storeId={activeStore.id} />}

      {view === 'transfers' && activeStore?.id && <InventoryTransfersPanel storeId={activeStore.id} />}

      {view === 'adjustments' && activeStore?.id && <InventoryAdjustmentsPanel storeId={activeStore.id} />}

      {view === 'settings' && activeStore?.id && <InventorySettingsPanel storeId={activeStore.id} />}

      {view === 'dashboard' && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
            {kpiCards.map((card) => (
              <div
                key={card.key}
                className="u-card p-4 rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)] shadow-xs"
              >
                <span className="text-[11px] font-bold uppercase tracking-wide text-[color:var(--muted)] block">
                  {card.label}
                </span>
                <span className={`text-2xl font-black mt-1 block ${kpiToneClass(card.tone)}`}>
                  {card.value.toLocaleString()}
                </span>
              </div>
            ))}
          </div>

          <div className="u-card p-4 rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)]">
            <h2 className="text-sm font-black text-[color:var(--text)] mb-3">
              {isAr ? 'إجراءات سريعة' : 'Quick Actions'}
            </h2>
            <div className="flex flex-wrap gap-2">
              {quickActions.map((action) => {
                const Icon = action.icon;
                return (
                  <button
                    key={action.id}
                    type="button"
                    onClick={action.onClick}
                    className="unity-btn-primary px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer"
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {action.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {overviewCards.map((card) => (
              <div
                key={card.label}
                className="u-card p-4 rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)] shadow-xs"
              >
                <span className="text-[11px] font-bold text-[color:var(--muted)] block">{card.label}</span>
                <span className={`text-xl font-black mt-1 block ${kpiToneClass(card.tone)}`}>
                  {card.value.toLocaleString()}
                </span>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <div className="u-card rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)] overflow-hidden shadow-xs">
              <div className="px-4 py-3 border-b border-[color:var(--border)] flex items-center justify-between gap-2">
                <h2 className="text-sm font-black text-[color:var(--text)]">
                  {isAr ? 'تنبيهات المخزون المنخفض' : 'Low Stock Alerts'}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setFilterStatus('low');
                    setInventoryView('all');
                  }}
                  className="text-[11px] font-bold cursor-pointer"
                  style={{ color: 'var(--accent)' }}
                >
                  {isAr ? 'عرض الكل' : 'View all'}
                </button>
              </div>
              {lowAlerts.length === 0 ? (
                <div className="py-10 text-center text-xs text-[color:var(--muted)]">
                  {isAr ? 'لا توجد تنبيهات مخزون' : 'No stock alerts'}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-[color:var(--surface)] text-[color:var(--muted)] font-bold uppercase border-b border-[color:var(--border)]">
                      <tr>
                        <th className="py-2.5 px-3 text-start">{isAr ? 'المنتج' : 'Product'}</th>
                        <th className="py-2.5 px-3 text-start">{isAr ? 'رمز المنتج' : 'SKU'}</th>
                        <th className="py-2.5 px-3 text-start">{isAr ? 'المتاح' : 'Available'}</th>
                        <th className="py-2.5 px-3 text-start">{isAr ? 'حد إعادة الطلب' : 'Reorder Level'}</th>
                        <th className="py-2.5 px-3 text-end">{isAr ? 'إجراء' : 'Action'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[color:var(--border)]">
                      {lowAlerts.map(({ product, qty, reorder }) => (
                        <tr key={product.id}>
                          <td className="py-2.5 px-3 font-bold text-[color:var(--text)]">
                            {getProductDisplayName(product, locale)}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[color:var(--muted)]">
                            {product.sku || '—'}
                          </td>
                          <td className="py-2.5 px-3 font-black">{qty}</td>
                          <td className="py-2.5 px-3">{reorder}</td>
                          <td className="py-2.5 px-3 text-end">
                            <button
                              type="button"
                              onClick={() => setInventoryView('all')}
                              className="text-[11px] font-bold cursor-pointer"
                              style={{ color: 'var(--accent)' }}
                            >
                              {isAr ? 'إعادة التخزين' : 'Restock'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="u-card rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)] overflow-hidden shadow-xs">
              <div className="px-4 py-3 border-b border-[color:var(--border)] flex items-center justify-between gap-2">
                <h2 className="text-sm font-black text-[color:var(--text)]">
                  {isAr ? 'أحدث حركات المخزون' : 'Recent Inventory Movements'}
                </h2>
                <button
                  type="button"
                  onClick={() => setInventoryView('movements')}
                  className="text-[11px] font-bold cursor-pointer"
                  style={{ color: 'var(--accent)' }}
                >
                  {isAr ? 'عرض الكل' : 'View all'}
                </button>
              </div>
              <div className="py-12 text-center text-xs text-[color:var(--muted)] px-4">
                {isAr
                  ? 'لا توجد حركات مخزون بعد — في انتظار البيانات'
                  : 'No inventory movements yet — Waiting for Data'}
              </div>
            </div>
          </div>
        </>
      )}

      {view === 'all' && (
        <>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setInventoryView('all')}
              className="unity-btn-primary px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer"
            >
              <PackagePlus className="w-3.5 h-3.5" />
              {isAr ? 'إضافة مخزون' : 'Add Stock'}
            </button>
            <button
              type="button"
              onClick={() =>
                toast(
                  isAr
                    ? 'حدّث الكميات مباشرة من عمود الكمية أدناه'
                    : 'Update quantities directly in the Qty column below',
                  'info',
                )
              }
              className="px-3.5 py-2 rounded-xl text-xs font-bold border border-[color:var(--border)] bg-[color:var(--surface)] text-[color:var(--text)] flex items-center gap-2 cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              {isAr ? 'تحديث كميات جماعي' : 'Bulk Update Quantities'}
            </button>
            <button
              type="button"
              onClick={goWarehouses}
              className="px-3.5 py-2 rounded-xl text-xs font-bold border border-[color:var(--border)] bg-[color:var(--surface)] text-[color:var(--text)] flex items-center gap-2 cursor-pointer"
            >
              <Warehouse className="w-3.5 h-3.5" />
              {isAr ? 'المستودعات' : 'Warehouses'}
            </button>
            <button
              type="button"
              onClick={handleExport}
              className="px-3.5 py-2 rounded-xl text-xs font-bold border border-[color:var(--border)] bg-[color:var(--surface)] text-[color:var(--text)] flex items-center gap-2 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {isAr ? 'تصدير المخزون' : 'Export Inventory'}
            </button>
          </div>

          <div className="p-3 rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)] flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[160px] max-w-md">
              <Search className="w-4 h-4 text-[color:var(--muted)] absolute start-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={isAr ? 'بحث بالاسم أو رمز المنتج...' : 'Search by product name or SKU...'}
                className="w-full ps-9 pe-3 py-2 text-xs rounded-xl border border-[color:var(--border)] bg-[color:var(--surface)] outline-none focus:ring-2"
                style={{ ['--tw-ring-color' as string]: 'var(--accent)' }}
              />
            </div>

            <select
              value="all"
              onChange={() => goWarehouses()}
              className="px-2.5 py-2 text-xs rounded-xl border border-[color:var(--border)] bg-[color:var(--surface)] text-[color:var(--text)] cursor-pointer shrink-0"
              aria-label={isAr ? 'المستودع' : 'Warehouse'}
            >
              <option value="all">{isAr ? 'كل المستودعات' : 'All Warehouses'}</option>
            </select>

            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="px-2.5 py-2 text-xs rounded-xl border border-[color:var(--border)] bg-[color:var(--surface)] text-[color:var(--text)] cursor-pointer shrink-0 max-w-[140px]"
            >
              <option value="all">{isAr ? 'كل التصنيفات' : 'All Categories'}</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1 flex-wrap">
              {(
                [
                  ['all', isAr ? 'الكل' : 'All'],
                  ['in', isAr ? 'متوفر' : 'In Stock'],
                  ['low', isAr ? 'منخفض' : 'Low Stock'],
                  ['out', isAr ? 'نفد' : 'Out of Stock'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setFilterStatus(id)}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
                    filterStatus === id
                      ? 'text-white'
                      : 'bg-[color:var(--surface)] text-[color:var(--muted)] border border-[color:var(--border)]'
                  }`}
                  style={filterStatus === id ? { background: 'var(--portal-cta)' } : undefined}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div
            className="rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)] overflow-hidden shadow-xs"
            data-inventory-all-table="1"
          >
            <div className="w-full overflow-x-hidden">
              <table className="w-full max-w-full text-xs table-fixed">
                <colgroup>
                  <col style={{ width: '22%' }} />
                  <col style={{ width: '12%' }} />
                  <col style={{ width: '10%' }} />
                  <col style={{ width: '8%' }} />
                  <col style={{ width: '8%' }} />
                  <col style={{ width: '6%' }} />
                  <col style={{ width: '6%' }} />
                  <col style={{ width: '7%' }} />
                  <col style={{ width: '9%' }} />
                  <col style={{ width: '12%' }} />
                </colgroup>
                <thead className="bg-[color:var(--surface)] border-b border-[color:var(--border)] text-[color:var(--muted)] font-bold uppercase">
                  <tr>
                    <th className="u-inv-th text-start">{isAr ? 'المنتج' : 'Product'}</th>
                    <th className="u-inv-th text-start">{isAr ? 'الرمز' : 'SKU'}</th>
                    <th className="u-inv-th text-start">{isAr ? 'التصنيف' : 'Category'}</th>
                    <th className="u-inv-th text-start">{isAr ? 'المستودع' : 'Warehouse'}</th>
                    <th className="u-inv-th text-center">{isAr ? 'المتاح' : 'Available'}</th>
                    <th className="u-inv-th text-center">{isAr ? 'محجوز' : 'Reserved'}</th>
                    <th className="u-inv-th text-center">{isAr ? 'وارد' : 'Incoming'}</th>
                    <th className="u-inv-th text-center">{isAr ? 'الحد' : 'Min'}</th>
                    <th className="u-inv-th text-center">{isAr ? 'الحالة' : 'Status'}</th>
                    <th className="u-inv-th text-center">{isAr ? 'إجراء' : 'Action'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[color:var(--border)]">
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-12 text-center text-[color:var(--muted)]">
                        {isAr ? 'لا توجد سجلات' : 'No records found'}
                      </td>
                    </tr>
                  ) : (
                    paged.map(({ product, qty, tone, reorder }) => {
                      const name = getProductDisplayName(product, locale);
                      const cat = getProductDisplayCategory(product, locale) || '—';
                      return (
                      <tr
                        key={product.id}
                        className="hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors"
                      >
                        <td className="u-inv-td align-middle">
                          <div className="flex items-center gap-2 min-w-0">
                            <img
                              src={product.image || product.images?.[0] || FALLBACK_PRODUCT_IMAGE}
                              alt={name}
                              onError={(e) => handleImageError(e, FALLBACK_PRODUCT_IMAGE)}
                              className="w-8 h-8 rounded-md object-cover border border-[color:var(--border)] shrink-0 bg-[color:var(--surface)]"
                            />
                            <span dir="auto" className="u-inv-wrap font-bold text-[color:var(--text)]" title={name}>
                              {name}
                            </span>
                          </div>
                        </td>
                        <td className="u-inv-td align-middle font-mono text-[color:var(--muted)]" title={product.sku || undefined}>
                          <span className="block truncate whitespace-nowrap">{product.sku || '—'}</span>
                        </td>
                        <td className="u-inv-td align-middle text-[color:var(--text)]" title={cat}>
                          <span dir="auto" className="u-inv-wrap">{cat}</span>
                        </td>
                        <td className="u-inv-td align-middle text-[color:var(--muted)] text-center">—</td>
                        <td className="u-inv-td align-middle text-center">
                          <input
                            type="number"
                            min={0}
                            value={qty}
                            onChange={(e) => handleStockInput(product.id, e.target.value, qty)}
                            className="w-12 px-1 py-1 text-center font-bold text-xs rounded-lg border border-[color:var(--border)] bg-[color:var(--surface)] text-[color:var(--text)] outline-none focus:ring-2 font-mono"
                            style={{ ['--tw-ring-color' as string]: 'var(--accent)' }}
                          />
                        </td>
                        <td className="u-inv-td align-middle text-center text-[color:var(--muted)]">0</td>
                        <td className="u-inv-td align-middle text-center text-[color:var(--muted)]">0</td>
                        <td className="u-inv-td align-middle text-center font-mono">{reorder}</td>
                        <td className="u-inv-td align-middle text-center">{statusBadge(tone)}</td>
                        <td className="u-inv-td align-middle text-center">
                          <div className="inline-flex items-center justify-center gap-0.5 flex-nowrap">
                            <button
                              type="button"
                              onClick={() => handleStockDelta(product.id, qty, -1)}
                              className="w-6 h-6 rounded-md border border-[color:var(--border)] text-[color:var(--text)] inline-flex items-center justify-center cursor-pointer shrink-0"
                              title={isAr ? 'إنقاص 1' : 'Decrease 1'}
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleStockDelta(product.id, qty, 1)}
                              className="w-6 h-6 rounded-md border border-[color:var(--border)] text-[color:var(--text)] inline-flex items-center justify-center cursor-pointer shrink-0"
                              title={isAr ? 'زيادة 1' : 'Increase 1'}
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                toast(
                                  isAr ? 'تفاصيل المنتج من صفحة المنتجات' : 'Open product details from Products',
                                  'info',
                                )
                              }
                              className="w-6 h-6 rounded-md border border-[color:var(--border)] text-[color:var(--text)] inline-flex items-center justify-center cursor-pointer shrink-0"
                              title={isAr ? 'عرض التفاصيل' : 'View Details'}
                            >
                              <Eye className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setInventoryView('transfers')}
                              className="w-6 h-6 rounded-md border border-[color:var(--border)] text-[color:var(--text)] inline-flex items-center justify-center cursor-pointer shrink-0"
                              title={isAr ? 'نقل مخزون' : 'Transfer Stock'}
                            >
                              <ArrowLeftRight className="w-3 h-3" />
                            </button>
                          </div>
                        </td>
                      </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <WindowedPagination
              currentPage={safePage}
              totalPages={pageCount}
              totalCount={totalCount}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
              isAr={isAr}
              itemLabel={isAr ? 'صنف بالمخزون' : 'inventory items'}
              pageSizeOptions={[10, 25, 50, 100]}
            />
          </div>
        </>
      )}
    </div>
  );
};
