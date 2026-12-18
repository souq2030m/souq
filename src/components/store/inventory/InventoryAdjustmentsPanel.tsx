import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ClipboardList, Download, Eye, Plus, SlidersHorizontal } from 'lucide-react';
import { usePrefs } from '../../../i18n/PrefsContext';
import { useToast } from '../../common/ToastProvider';
import { GlobalModal } from '../../common/GlobalModal';
import { WindowedPagination } from '../../common/WindowedPagination';
import { useTenant } from '../../../context/TenantContext';
import { fetchProducts } from '../../../api/tenantApi';
import { isApiEnabled } from '../../../api/client';
import { getProductDisplayName } from '../../../utils/storeLocalization';
import type { Product } from '../../../types';
import {
  createInventoryAdjustmentApi,
  inventoryActorLabel,
  listInventoryAdjustmentsApi,
  listWarehousesApi,
  resolveWarehouseDisplayName,
  updateInventoryAdjustmentApi,
  warehouseDisplayName,
  type InventoryAdjustmentRow,
  type InventoryAdjustmentType,
  type WarehouseRow,
} from '../../../services/inventoryWarehousesApi';

function typeLabel(type: string, isAr: boolean): string {
  const map: Record<string, [string, string]> = {
    increase: ['زيادة مخزون', 'Increase Stock'],
    stock_increase: ['زيادة مخزون', 'Increase Stock'],
    decrease: ['إنقاص مخزون', 'Decrease Stock'],
    stock_decrease: ['إنقاص مخزون', 'Decrease Stock'],
    damaged: ['تالف', 'Damaged Products'],
    missing: ['مفقود', 'Missing Products'],
    expired: ['منتهي الصلاحية', 'Expired Products'],
    correction: ['تصحيح بيانات', 'Inventory Data Correction'],
    manual: ['تعديل يدوي', 'Manual Adjustment'],
    stocktaking: ['جرد', 'Stocktaking'],
  };
  const pair = map[type.toLowerCase()];
  if (!pair) return type || '—';
  return isAr ? pair[0] : pair[1];
}

function statusLabel(status: string, isAr: boolean): string {
  const map: Record<string, [string, string]> = {
    draft: ['مسودة', 'Draft'],
    pending_approval: ['بانتظار الموافقة', 'Pending Approval'],
    approved: ['معتمد', 'Approved'],
    rejected: ['مرفوض', 'Rejected'],
    completed: ['مكتمل', 'Completed'],
  };
  const pair = map[status.toLowerCase()];
  if (!pair) return status || '—';
  return isAr ? pair[0] : pair[1];
}

function productStock(p: Product): number {
  const row = p as Product & { inventory?: number };
  if (typeof row.stock === 'number' && Number.isFinite(row.stock)) return Math.max(0, row.stock);
  if (typeof row.inventory === 'number' && Number.isFinite(row.inventory)) return Math.max(0, row.inventory);
  return 0;
}

/** Same catalog as Products page — skip drafts/archived only. */
function isAdjustableProduct(p: Product): boolean {
  if (!p?.id || String(p.id).startsWith('draft-')) return false;
  if (p.status === 'archived') return false;
  return true;
}

function mergeProductLists(...lists: Product[][]): Product[] {
  const seen = new Set<string>();
  const out: Product[] = [];
  for (const list of lists) {
    for (const p of list || []) {
      if (!p?.id || seen.has(p.id)) continue;
      seen.add(p.id);
      out.push(p);
    }
  }
  return out;
}

export const InventoryAdjustmentsPanel: React.FC<{ storeId: string }> = ({ storeId }) => {
  const { locale } = usePrefs();
  const { toast } = useToast();
  const { currentProducts, updateProduct } = useTenant();
  const isAr = locale === 'ar';

  const [rows, setRows] = useState<InventoryAdjustmentRow[]>([]);
  const [meta, setMeta] = useState({ total: 0, pending_approval: 0, increases: 0, decreases: 0 });
  const [warehouses, setWarehouses] = useState<WarehouseRow[]>([]);
  const [busy, setBusy] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [warehouseId, setWarehouseId] = useState('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [detail, setDetail] = useState<InventoryAdjustmentRow | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [stocktakingOpen, setStocktakingOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [formProductId, setFormProductId] = useState('');
  const [formWarehouseId, setFormWarehouseId] = useState('');
  const [formType, setFormType] = useState<InventoryAdjustmentType>('manual');
  const [formAmount, setFormAmount] = useState(0);
  const [formReason, setFormReason] = useState('');
  const [formNotes, setFormNotes] = useState('');

  const [stWarehouseId, setStWarehouseId] = useState('');
  const [stLines, setStLines] = useState<Array<{ product: Product; systemQty: number; actualQty: number }>>([]);
  const [catalogProducts, setCatalogProducts] = useState<Product[]>([]);

  const products = useMemo(() => {
    const list = mergeProductLists(catalogProducts, (currentProducts || []) as Product[]).filter(
      isAdjustableProduct,
    );
    return [...list].sort((a, b) =>
      (getProductDisplayName(a, locale) || a.name || '').localeCompare(
        getProductDisplayName(b, locale) || b.name || '',
        locale === 'ar' ? 'ar' : 'en',
        { sensitivity: 'base' },
      ),
    );
  }, [catalogProducts, currentProducts, locale]);

  const loadCatalog = useCallback(async () => {
    if (!storeId) return;
    if (!isApiEnabled()) {
      setCatalogProducts((currentProducts || []) as Product[]);
      return;
    }
    try {
      const rows = await fetchProducts(storeId, { all: true, per_page: 200, sort: 'name', dir: 'asc' });
      setCatalogProducts(Array.isArray(rows) ? rows : []);
    } catch {
      setCatalogProducts((currentProducts || []) as Product[]);
    }
  }, [storeId, currentProducts]);

  useEffect(() => {
    void loadCatalog();
  }, [storeId]); // eslint-disable-line react-hooks/exhaustive-deps -- load once per store

  const load = useCallback(async () => {
    if (!storeId) return;
    setBusy(true);
    try {
      const [adj, wh] = await Promise.all([
        listInventoryAdjustmentsApi(storeId, {
          search: search.trim() || undefined,
          status: statusFilter === 'all' ? undefined : statusFilter,
          adjustment_type: typeFilter === 'all' ? undefined : typeFilter,
          warehouse_id: warehouseId === 'all' ? undefined : warehouseId,
        }),
        listWarehousesApi(storeId).catch(() => ({ data: [] as WarehouseRow[] })),
      ]);
      const data = Array.isArray(adj.data) ? adj.data : [];
      setRows(data);
      setMeta({
        total: adj.meta?.total ?? data.length,
        pending_approval: adj.meta?.pending_approval ?? 0,
        increases: adj.meta?.increases ?? 0,
        decreases: adj.meta?.decreases ?? 0,
      });
      setWarehouses(Array.isArray(wh.data) ? wh.data : []);
    } catch {
      setRows([]);
      setMeta({ total: 0, pending_approval: 0, increases: 0, decreases: 0 });
      toast(isAr ? 'تعذر تحميل التعديلات' : 'Failed to load adjustments', 'error');
    } finally {
      setBusy(false);
    }
  }, [storeId, search, statusFilter, typeFilter, warehouseId, toast, isAr]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, typeFilter, warehouseId]);

  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const paged = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return rows.slice(start, start + pageSize);
  }, [rows, safePage, pageSize]);

  const whName = (id: string, fallback?: string | null) =>
    resolveWarehouseDisplayName(warehouses, id, isAr, fallback);

  const selectedProduct = products.find((p) => p.id === formProductId);
  const currentQty = selectedProduct ? productStock(selectedProduct) : 0;

  const openCreate = () => {
    void loadCatalog();
    setFormProductId(products[0]?.id || '');
    setFormWarehouseId(warehouses.find((w) => w.status === 'active')?.id || '');
    setFormType('manual');
    setFormAmount(0);
    setFormReason('');
    setFormNotes('');
    setFormOpen(true);
  };

  const openStocktaking = () => {
    const wh = warehouses.find((w) => w.status === 'active')?.id || '';
    setStWarehouseId(wh);
    setStLines(
      products.slice(0, 50).map((p) => ({
        product: p,
        systemQty: productStock(p),
        actualQty: productStock(p),
      })),
    );
    setStocktakingOpen(true);
  };

  const applyProductStock = (productId: string, newQty: number) => {
    const qty = Math.max(0, Math.floor(newQty));
    updateProduct(
      productId,
      {
        stock: qty,
        badge: qty === 0 ? 'out_of_stock' : undefined,
        stockStatus: qty === 0 ? 'out_of_stock' : qty <= 5 ? 'low_stock' : 'in_stock',
      },
      storeId,
    );
  };

  const saveAdjustment = async (submit: boolean, approveNow = false) => {
    if (!formProductId || !selectedProduct) {
      toast(isAr ? 'اختر منتجاً' : 'Select a product', 'error');
      return;
    }
    if (!formReason.trim()) {
      toast(isAr ? 'سبب التعديل مطلوب' : 'Adjustment reason is required', 'error');
      return;
    }
    const amount = Math.trunc(formAmount);
    if (amount === 0) {
      toast(isAr ? 'مقدار التعديل لا يمكن أن يكون صفراً' : 'Adjustment amount cannot be zero', 'error');
      return;
    }
    const newQty = Math.max(0, currentQty + amount);
    setSaving(true);
    try {
      const res = await createInventoryAdjustmentApi(storeId, {
        product_id: selectedProduct.id,
        product_name: getProductDisplayName(selectedProduct, locale),
        product_sku: selectedProduct.sku || undefined,
        warehouse_id: formWarehouseId || undefined,
        warehouse_name: formWarehouseId
          ? resolveWarehouseDisplayName(warehouses, formWarehouseId, false)
          : undefined,
        previous_qty: currentQty,
        adjustment_amount: amount,
        new_qty: newQty,
        adjustment_type: formType,
        reason: formReason.trim(),
        notes: formNotes || undefined,
        performed_by: 'merchant',
        submit: submit && !approveNow,
        status: approveNow ? 'approved' : submit ? 'pending_approval' : 'draft',
      });
      if (approveNow || res.data.status === 'approved' || res.data.status === 'completed') {
        applyProductStock(selectedProduct.id, newQty);
      }
      toast(isAr ? 'تم حفظ التعديل' : 'Adjustment saved', 'success');
      setFormOpen(false);
      await load();
    } catch {
      toast(isAr ? 'فشل حفظ التعديل' : 'Failed to save adjustment', 'error');
    } finally {
      setSaving(false);
    }
  };

  const submitStocktaking = async () => {
    const diffs = stLines.filter((l) => l.actualQty !== l.systemQty);
    if (diffs.length === 0) {
      toast(isAr ? 'لا توجد فروقات للجرد' : 'No stocktaking discrepancies', 'info');
      return;
    }
    setSaving(true);
    try {
      for (const line of diffs) {
        const amount = line.actualQty - line.systemQty;
        await createInventoryAdjustmentApi(storeId, {
          product_id: line.product.id,
          product_name: getProductDisplayName(line.product, locale),
          product_sku: line.product.sku || undefined,
          warehouse_id: stWarehouseId || undefined,
          warehouse_name: stWarehouseId
            ? resolveWarehouseDisplayName(warehouses, stWarehouseId, false)
            : undefined,
          previous_qty: line.systemQty,
          adjustment_amount: amount,
          new_qty: Math.max(0, line.actualQty),
          adjustment_type: 'stocktaking',
          reason: isAr ? 'نتائج الجرد الفعلي' : 'Physical stocktaking results',
          performed_by: 'merchant',
          status: 'approved',
        });
        applyProductStock(line.product.id, line.actualQty);
      }
      toast(isAr ? 'تم اعتماد نتائج الجرد' : 'Stocktaking results approved', 'success');
      setStocktakingOpen(false);
      await load();
    } catch {
      toast(isAr ? 'فشل حفظ الجرد' : 'Failed to save stocktaking', 'error');
    } finally {
      setSaving(false);
    }
  };

  const runAction = async (row: InventoryAdjustmentRow, action: string) => {
    try {
      const res = await updateInventoryAdjustmentApi(storeId, row.id, { action });
      if ((action === 'approve' || action === 'complete') && row.product_id) {
        applyProductStock(row.product_id, res.data.new_qty);
      }
      toast(isAr ? 'تم تحديث حالة التعديل' : 'Adjustment status updated', 'success');
      setDetail(null);
      await load();
    } catch {
      toast(isAr ? 'فشل تحديث التعديل' : 'Failed to update adjustment', 'error');
    }
  };

  const exportCsv = () => {
    if (rows.length === 0) {
      toast(isAr ? 'لا توجد سجلات للتصدير' : 'No records to export', 'info');
      return;
    }
    const headers = isAr
      ? ['المعرف', 'المنتج', 'رمز المنتج', 'المستودع', 'قبل', 'التعديل', 'بعد', 'النوع', 'السبب', 'الحالة', 'التاريخ']
      : ['ID', 'Product', 'SKU', 'Warehouse', 'Before', 'Amount', 'After', 'Type', 'Reason', 'Status', 'Date'];
    const lines = [
      headers.join(','),
      ...rows.map((r) =>
        [
          r.id,
          `"${(r.product_name || '').replace(/"/g, '""')}"`,
          `"${(r.product_sku || '').replace(/"/g, '""')}"`,
          `"${whName(r.warehouse_id, r.warehouse_name).replace(/"/g, '""')}"`,
          r.previous_qty,
          r.adjustment_amount,
          r.new_qty,
          `"${typeLabel(String(r.adjustment_type), isAr)}"`,
          `"${(r.reason || '').replace(/"/g, '""')}"`,
          `"${statusLabel(String(r.status), isAr)}"`,
          `"${(r.created_at || '').replace(/"/g, '""')}"`,
        ].join(','),
      ),
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `inventory-adjustments-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4" data-inventory-module="c7">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-black text-[color:var(--text)] flex items-center gap-2">
            <SlidersHorizontal className="w-5 h-5" style={{ color: 'var(--accent)' }} />
            {isAr ? 'تعديل المخزون والجرد' : 'Inventory Adjustment & Stocktaking'}
          </h2>
          <p className="text-xs text-[color:var(--muted)] mt-1">
            {isAr
              ? 'تعديل الكميات وتسجيل الفروقات ومطابقة المخزون الفعلي مع النظام'
              : 'Adjust quantities, record discrepancies, and reconcile actual stock with system quantities'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={openCreate} className="unity-btn-primary px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer">
            <Plus className="w-3.5 h-3.5" />
            {isAr ? 'تعديل جديد' : 'Create New Adjustment'}
          </button>
          <button type="button" onClick={openStocktaking} className="px-3.5 py-2 rounded-xl text-xs font-bold border border-[color:var(--border)] flex items-center gap-2 cursor-pointer">
            <ClipboardList className="w-3.5 h-3.5" />
            {isAr ? 'بدء الجرد' : 'Start Stocktaking'}
          </button>
          <button type="button" onClick={exportCsv} className="px-3.5 py-2 rounded-xl text-xs font-bold border border-[color:var(--border)] flex items-center gap-2 cursor-pointer">
            <Download className="w-3.5 h-3.5" />
            {isAr ? 'تصدير التقرير' : 'Export Report'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: isAr ? 'إجمالي التعديلات' : 'Total Adjustments', value: meta.total },
          { label: isAr ? 'بانتظار الموافقة' : 'Pending Approval', value: meta.pending_approval },
          { label: isAr ? 'زيادات' : 'Stock Increases', value: meta.increases },
          { label: isAr ? 'إنقاصات' : 'Stock Decreases', value: meta.decreases },
        ].map((c) => (
          <div key={c.label} className="u-card p-4 rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)]">
            <span className="text-[11px] font-bold text-[color:var(--muted)] block">{c.label}</span>
            <span className="text-xl font-black text-[color:var(--text)] mt-1 block">{c.value.toLocaleString()}</span>
          </div>
        ))}
      </div>

      <div className="p-4 rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)] grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={isAr ? 'بحث بالاسم أو رمز المنتج...' : 'Search by product name or SKU...'}
          className="px-3 py-2 text-xs rounded-xl border border-[color:var(--border)]"
        />
        <select value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)} className="px-3 py-2 text-xs rounded-xl border border-[color:var(--border)] cursor-pointer">
          <option value="all">{isAr ? 'كل المستودعات' : 'All Warehouses'}</option>
          {warehouses.map((w) => (
            <option key={w.id} value={w.id}>{warehouseDisplayName(w, isAr)}</option>
          ))}
        </select>
        <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="px-3 py-2 text-xs rounded-xl border border-[color:var(--border)] cursor-pointer">
          <option value="all">{isAr ? 'كل الأنواع' : 'All Types'}</option>
          <option value="increase">{isAr ? 'زيادة مخزون' : 'Increase Stock'}</option>
          <option value="decrease">{isAr ? 'إنقاص مخزون' : 'Decrease Stock'}</option>
          <option value="damaged">{isAr ? 'تالف' : 'Damaged'}</option>
          <option value="missing">{isAr ? 'مفقود' : 'Missing'}</option>
          <option value="expired">{isAr ? 'منتهي الصلاحية' : 'Expired'}</option>
          <option value="correction">{isAr ? 'تصحيح' : 'Correction'}</option>
          <option value="manual">{isAr ? 'يدوي' : 'Manual'}</option>
          <option value="stocktaking">{isAr ? 'جرد' : 'Stocktaking'}</option>
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-2 text-xs rounded-xl border border-[color:var(--border)] cursor-pointer">
          <option value="all">{isAr ? 'كل الحالات' : 'All Statuses'}</option>
          <option value="draft">{isAr ? 'مسودة' : 'Draft'}</option>
          <option value="pending_approval">{isAr ? 'بانتظار الموافقة' : 'Pending Approval'}</option>
          <option value="approved">{isAr ? 'معتمد' : 'Approved'}</option>
          <option value="rejected">{isAr ? 'مرفوض' : 'Rejected'}</option>
          <option value="completed">{isAr ? 'مكتمل' : 'Completed'}</option>
        </select>
      </div>

      <div className="rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)] overflow-hidden" data-inventory-table="1">
        <div className="w-full overflow-x-hidden">
          <table className="w-full max-w-full text-xs table-fixed">
            <thead className="border-b border-[color:var(--border)] text-[color:var(--muted)] font-bold uppercase">
              <tr>
                <th className="u-inv-th text-start">{isAr ? 'المعرف' : 'ID'}</th>
                <th className="u-inv-th text-start">{isAr ? 'المنتج' : 'Product'}</th>
                <th className="u-inv-th text-start">{isAr ? 'الرمز' : 'SKU'}</th>
                <th className="u-inv-th text-start">{isAr ? 'المستودع' : 'Warehouse'}</th>
                <th className="u-inv-th text-center">{isAr ? 'السابق' : 'Prev'}</th>
                <th className="u-inv-th text-center">{isAr ? 'التعديل' : 'Amt'}</th>
                <th className="u-inv-th text-center">{isAr ? 'الجديد' : 'New'}</th>
                <th className="u-inv-th text-start">{isAr ? 'السبب' : 'Reason'}</th>
                <th className="u-inv-th text-start">{isAr ? 'بواسطة' : 'By'}</th>
                <th className="u-inv-th text-start">{isAr ? 'التاريخ' : 'Date'}</th>
                <th className="u-inv-th text-start">{isAr ? 'الحالة' : 'Status'}</th>
                <th className="u-inv-th text-center">{isAr ? 'إجراء' : 'Action'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[color:var(--border)]">
              {busy ? (
                <tr>
                  <td colSpan={12} className="py-12 text-center text-[color:var(--muted)]">{isAr ? 'جاري التحميل…' : 'Loading…'}</td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={12} className="py-12 text-center text-[color:var(--muted)]">
                    {isAr ? 'لا توجد تعديلات مخزون — في انتظار البيانات' : 'No inventory adjustments — Waiting for Data'}
                  </td>
                </tr>
              ) : (
                paged.map((r) => (
                  <tr key={r.id}>
                    <td className="u-inv-td align-middle font-mono" title={r.id}>
                      <span className="u-inv-wrap">{r.id}</span>
                    </td>
                    <td className="u-inv-td align-middle font-bold">
                      <span dir="auto" className="u-inv-wrap">{r.product_name || '—'}</span>
                    </td>
                    <td className="u-inv-td align-middle font-mono text-[color:var(--muted)]" title={r.product_sku || undefined}>
                      <span className="block truncate whitespace-nowrap">{r.product_sku || '—'}</span>
                    </td>
                    <td className="u-inv-td align-middle">
                      <span dir="auto" className="u-inv-wrap">{whName(r.warehouse_id, r.warehouse_name)}</span>
                    </td>
                    <td className="u-inv-td align-middle text-center">{r.previous_qty}</td>
                    <td className="u-inv-td align-middle text-center font-black">{r.adjustment_amount > 0 ? `+${r.adjustment_amount}` : r.adjustment_amount}</td>
                    <td className="u-inv-td align-middle text-center">{r.new_qty}</td>
                    <td className="u-inv-td align-middle" title={r.reason || typeLabel(String(r.adjustment_type), isAr)}>
                      <span className="u-inv-wrap">{r.reason || typeLabel(String(r.adjustment_type), isAr)}</span>
                    </td>
                    <td className="u-inv-td align-middle">
                      <span className="u-inv-wrap">{inventoryActorLabel(r.performed_by, isAr)}</span>
                    </td>
                    <td className="u-inv-td align-middle">
                      <span className="u-inv-wrap">{r.created_at || '—'}</span>
                    </td>
                    <td className="u-inv-td align-middle whitespace-nowrap">{statusLabel(String(r.status), isAr)}</td>
                    <td className="u-inv-td align-middle text-center">
                      <div className="flex items-center justify-center">
                        <button type="button" onClick={() => setDetail(r)} className="w-6 h-6 rounded-md border border-[color:var(--border)] inline-flex items-center justify-center cursor-pointer" title={isAr ? 'التفاصيل' : 'View Details'}>
                          <Eye className="w-3 h-3" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <WindowedPagination
          currentPage={safePage}
          totalPages={pageCount}
          totalCount={rows.length}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          isAr={isAr}
          itemLabel={isAr ? 'تعديل مخزون' : 'adjustments'}
          pageSizeOptions={[10, 25, 50, 100]}
        />
      </div>

      <GlobalModal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        aria-label={isAr ? 'تعديل مخزون' : 'Create Adjustment'}
        contentClassName="w-[min(560px,94vw)] rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)] p-4 shadow-xl"
      >
        <h3 className="text-sm font-black mb-3">{isAr ? 'إنشاء تعديل مخزون' : 'Create Adjustment'}</h3>
        <div className="space-y-3 max-h-[60vh] overflow-y-auto p-1 text-xs">
          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-[color:var(--muted)]">{isAr ? 'المستودع' : 'Warehouse'}</span>
            <select value={formWarehouseId} onChange={(e) => setFormWarehouseId(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[color:var(--border)]">
              <option value="">{isAr ? 'بدون مستودع محدد' : 'No specific warehouse'}</option>
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>{warehouseDisplayName(w, isAr)}</option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-[color:var(--muted)]">{isAr ? 'المنتج' : 'Product'}</span>
            <select value={formProductId} onChange={(e) => setFormProductId(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[color:var(--border)]">
              {products.length === 0 ? (
                <option value="">{isAr ? 'لا توجد منتجات' : 'No products'}</option>
              ) : (
                products.map((p) => (
                  <option key={p.id} value={p.id}>{getProductDisplayName(p, locale)}</option>
                ))
              )}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <span className="text-[11px] font-bold text-[color:var(--muted)]">{isAr ? 'الكمية الحالية' : 'Current Quantity'}</span>
              <p className="font-black text-lg mt-1">{currentQty}</p>
            </div>
            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-[color:var(--muted)]">{isAr ? 'مقدار التعديل' : 'Adjustment Amount'}</span>
              <input type="number" value={formAmount} onChange={(e) => setFormAmount(Number(e.target.value || 0))} className="w-full px-3 py-2 rounded-xl border border-[color:var(--border)]" />
            </label>
          </div>
          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-[color:var(--muted)]">{isAr ? 'نوع التعديل' : 'Adjustment Type'}</span>
            <select value={formType} onChange={(e) => setFormType(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[color:var(--border)]">
              <option value="increase">{isAr ? 'زيادة مخزون' : 'Increase Stock'}</option>
              <option value="decrease">{isAr ? 'إنقاص مخزون' : 'Decrease Stock'}</option>
              <option value="damaged">{isAr ? 'تالف' : 'Damaged'}</option>
              <option value="missing">{isAr ? 'مفقود' : 'Missing'}</option>
              <option value="expired">{isAr ? 'منتهي الصلاحية' : 'Expired'}</option>
              <option value="correction">{isAr ? 'تصحيح بيانات' : 'Correction'}</option>
              <option value="manual">{isAr ? 'تعديل يدوي' : 'Manual'}</option>
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-[color:var(--muted)]">{isAr ? 'سبب التعديل' : 'Adjustment Reason'}</span>
            <input value={formReason} onChange={(e) => setFormReason(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[color:var(--border)]" />
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-[color:var(--muted)]">{isAr ? 'ملاحظات' : 'Notes'}</span>
            <textarea value={formNotes} onChange={(e) => setFormNotes(e.target.value)} rows={2} className="w-full px-3 py-2 rounded-xl border border-[color:var(--border)]" />
          </label>
        </div>
        <div className="flex flex-wrap justify-end gap-2 mt-4">
          <button type="button" onClick={() => setFormOpen(false)} className="px-4 py-2 text-xs font-bold rounded-xl border border-[color:var(--border)] cursor-pointer">{isAr ? 'إلغاء' : 'Cancel'}</button>
          <button type="button" disabled={saving} onClick={() => void saveAdjustment(false)} className="px-4 py-2 text-xs font-bold rounded-xl border border-[color:var(--border)] cursor-pointer">{isAr ? 'حفظ كمسودة' : 'Save as Draft'}</button>
          <button type="button" disabled={saving} onClick={() => void saveAdjustment(true)} className="px-4 py-2 text-xs font-bold rounded-xl border border-[color:var(--border)] cursor-pointer">{isAr ? 'إرسال للموافقة' : 'Submit'}</button>
          <button type="button" disabled={saving} onClick={() => void saveAdjustment(false, true)} className="unity-btn-primary px-4 py-2 text-xs font-bold rounded-xl cursor-pointer" aria-busy={saving}>
            {saving ? (isAr ? 'جاري الحفظ…' : 'Saving…') : isAr ? 'اعتماد فوري' : 'Approve Now'}
          </button>
        </div>
      </GlobalModal>

      <GlobalModal
        isOpen={stocktakingOpen}
        onClose={() => setStocktakingOpen(false)}
        aria-label={isAr ? 'جرد المخزون' : 'Physical Stocktaking'}
        contentClassName="w-[min(720px,94vw)] rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)] p-4 shadow-xl"
      >
        <h3 className="text-sm font-black mb-3">{isAr ? 'جرد فعلي' : 'Physical Stocktaking'}</h3>
        <label className="block space-y-1 mb-3 text-xs">
          <span className="text-[11px] font-bold text-[color:var(--muted)]">{isAr ? 'المستودع' : 'Warehouse'}</span>
          <select value={stWarehouseId} onChange={(e) => setStWarehouseId(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[color:var(--border)]">
            <option value="">{isAr ? 'بدون مستودع محدد' : 'No specific warehouse'}</option>
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>{warehouseDisplayName(w, isAr)}</option>
            ))}
          </select>
        </label>
        {stLines.length === 0 ? (
          <p className="text-xs text-center text-[color:var(--muted)] py-8">{isAr ? 'لا توجد منتجات للجرد' : 'No products for stocktaking'}</p>
        ) : (
          <div className="max-h-[50vh] overflow-auto border border-[color:var(--border)] rounded-xl">
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-[color:var(--surface)] border-b border-[color:var(--border)]">
                <tr>
                  <th className="py-2 px-3 text-start">{isAr ? 'المنتج' : 'Product'}</th>
                  <th className="py-2 px-3 text-center">{isAr ? 'النظام' : 'System'}</th>
                  <th className="py-2 px-3 text-center">{isAr ? 'الفعلي' : 'Actual'}</th>
                  <th className="py-2 px-3 text-center">{isAr ? 'الفرق' : 'Diff'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[color:var(--border)]">
                {stLines.map((line, idx) => {
                  const diff = line.actualQty - line.systemQty;
                  return (
                    <tr key={line.product.id}>
                      <td className="py-2 px-3 font-bold">{getProductDisplayName(line.product, locale)}</td>
                      <td className="py-2 px-3 text-center">{line.systemQty}</td>
                      <td className="py-2 px-3 text-center">
                        <input
                          type="number"
                          min={0}
                          value={line.actualQty}
                          onChange={(e) => {
                            const v = Math.max(0, Number(e.target.value || 0));
                            setStLines((prev) => prev.map((r, i) => (i === idx ? { ...r, actualQty: v } : r)));
                          }}
                          className="w-20 px-2 py-1 text-center rounded-lg border border-[color:var(--border)]"
                        />
                      </td>
                      <td className={`py-2 px-3 text-center font-black ${diff === 0 ? '' : diff > 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                        {diff > 0 ? `+${diff}` : diff}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex justify-end gap-2 mt-4">
          <button type="button" onClick={() => setStocktakingOpen(false)} className="px-4 py-2 text-xs font-bold rounded-xl border border-[color:var(--border)] cursor-pointer">{isAr ? 'إلغاء' : 'Cancel'}</button>
          <button type="button" disabled={saving} onClick={() => void submitStocktaking()} className="unity-btn-primary px-4 py-2 text-xs font-bold rounded-xl cursor-pointer" aria-busy={saving}>
            {saving ? (isAr ? 'جاري الحفظ…' : 'Saving…') : isAr ? 'اعتماد نتائج الجرد' : 'Approve Stocktaking Results'}
          </button>
        </div>
      </GlobalModal>

      <GlobalModal
        isOpen={Boolean(detail)}
        onClose={() => setDetail(null)}
        aria-label={isAr ? 'تفاصيل التعديل' : 'Adjustment details'}
        contentClassName="w-[min(480px,94vw)] rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)] p-4 shadow-xl"
      >
        {detail && (
          <div className="space-y-2 text-xs">
            <h3 className="text-sm font-black">{isAr ? 'تفاصيل التعديل' : 'Adjustment Details'}</h3>
            {(
              [
                [isAr ? 'المعرف' : 'ID', detail.id],
                [isAr ? 'المنتج' : 'Product', detail.product_name || '—'],
                [isAr ? 'النوع' : 'Type', typeLabel(String(detail.adjustment_type), isAr)],
                [isAr ? 'السابق' : 'Previous', String(detail.previous_qty)],
                [isAr ? 'التعديل' : 'Amount', String(detail.adjustment_amount)],
                [isAr ? 'الجديد' : 'New', String(detail.new_qty)],
                [isAr ? 'السبب' : 'Reason', detail.reason || '—'],
                [isAr ? 'الحالة' : 'Status', statusLabel(String(detail.status), isAr)],
              ] as const
            ).map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3 border-b border-[color:var(--border)] py-1.5">
                <span className="text-[color:var(--muted)] font-bold">{k}</span>
                <span className="text-end break-all">{v}</span>
              </div>
            ))}
            <div className="flex flex-wrap justify-end gap-2 pt-3">
              {detail.status === 'draft' && (
                <button type="button" onClick={() => void runAction(detail, 'submit')} className="unity-btn-primary px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer">{isAr ? 'إرسال' : 'Submit'}</button>
              )}
              {detail.status === 'pending_approval' && (
                <>
                  <button type="button" onClick={() => void runAction(detail, 'approve')} className="unity-btn-primary px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer">{isAr ? 'اعتماد' : 'Approve'}</button>
                  <button type="button" onClick={() => void runAction(detail, 'reject')} className="px-3 py-1.5 rounded-xl text-xs font-bold border border-[color:var(--border)] text-rose-600 cursor-pointer">{isAr ? 'رفض' : 'Reject'}</button>
                </>
              )}
              <button type="button" onClick={() => setDetail(null)} className="px-3 py-1.5 rounded-xl text-xs font-bold border border-[color:var(--border)] cursor-pointer">{isAr ? 'إغلاق' : 'Close'}</button>
            </div>
          </div>
        )}
      </GlobalModal>
    </div>
  );
};
