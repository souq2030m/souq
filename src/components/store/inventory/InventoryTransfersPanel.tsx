import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Boxes, Download, Eye, Pencil, Plus, Trash2, X } from 'lucide-react';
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
  createStockTransferApi,
  inventoryActorLabel,
  listStockTransfersApi,
  listWarehousesApi,
  resolveWarehouseDisplayName,
  updateStockTransferApi,
  warehouseDisplayName,
  type StockTransferProductLine,
  type StockTransferRow,
  type WarehouseRow,
} from '../../../services/inventoryWarehousesApi';

const FIELD =
  'w-full min-h-[40px] px-3 py-2.5 text-xs rounded-xl border border-[color:var(--border)] bg-[color:var(--surface)] text-[color:var(--text)] outline-none focus:ring-2 focus:border-[color:var(--accent)] transition-shadow';
const LABEL = 'text-[11px] font-bold text-[color:var(--muted)] block mb-1.5';

function statusLabel(status: string, isAr: boolean): string {
  const map: Record<string, [string, string]> = {
    draft: ['مسودة', 'Draft'],
    pending_approval: ['بانتظار الموافقة', 'Pending Approval'],
    approved: ['معتمد', 'Approved'],
    in_transit: ['قيد النقل', 'In Transit'],
    completed: ['مكتمل', 'Completed'],
    cancelled: ['ملغى', 'Cancelled'],
  };
  const pair = map[status.toLowerCase()];
  if (!pair) return status || '—';
  return isAr ? pair[0] : pair[1];
}

function statusBadgeClass(status: string): string {
  switch (String(status || '').toLowerCase()) {
    case 'draft':
      return 'bg-[color-mix(in_srgb,var(--muted)_14%,transparent)] text-[color:var(--muted)] border-[color:var(--border)]';
    case 'pending_approval':
      return 'bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60';
    case 'approved':
      return 'bg-[color-mix(in_srgb,var(--accent)_12%,transparent)] text-[color:var(--accent)] border-[color-mix(in_srgb,var(--accent)_28%,transparent)]';
    case 'in_transit':
      return 'bg-sky-50 text-sky-700 border-sky-200/80 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/60';
    case 'completed':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60';
    case 'cancelled':
      return 'bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/60';
    default:
      return 'bg-[color-mix(in_srgb,var(--muted)_12%,transparent)] text-[color:var(--text)] border-[color:var(--border)]';
  }
}

function isTransferEditable(status: string): boolean {
  const s = String(status || '').toLowerCase();
  return s === 'draft' || s === 'pending_approval';
}

function formatTransferDate(value?: string | null): string {
  const raw = String(value || '').trim();
  if (!raw) return '—';
  // Keep readable: prefer date + short time when present
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) {
    const [datePart, timePart] = raw.split(/\s+/);
    if (timePart && timePart.length >= 5) return `${datePart} · ${timePart.slice(0, 5)}`;
    return datePart;
  }
  return raw;
}

function productStock(p: Product): number {
  const row = p as Product & { inventory?: number };
  if (typeof row.stock === 'number' && Number.isFinite(row.stock)) return Math.max(0, row.stock);
  if (typeof row.inventory === 'number' && Number.isFinite(row.inventory)) return Math.max(0, row.inventory);
  return 0;
}

/** Same catalog as Products page — skip drafts/archived only (not categories). */
function isTransferableProduct(p: Product): boolean {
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

function transferProductOptionLabel(p: Product, locale: string, isAr: boolean): string {
  const name = getProductDisplayName(p, locale) || p.name || p.id;
  const sku = String(p.sku || '').trim();
  const stock = productStock(p);
  const stockBit = isAr ? `مخزون ${stock}` : `stock ${stock}`;
  return sku ? `${name} · ${sku} · ${stockBit}` : `${name} · ${stockBit}`;
}

function shortId(id: string): string {
  const s = String(id || '');
  if (s.length <= 14) return s;
  return `${s.slice(0, 6)}…${s.slice(-4)}`;
}

export const InventoryTransfersPanel: React.FC<{ storeId: string }> = ({ storeId }) => {
  const { locale } = usePrefs();
  const { toast } = useToast();
  const { currentProducts } = useTenant();
  const isAr = locale === 'ar';

  const [rows, setRows] = useState<StockTransferRow[]>([]);
  const [meta, setMeta] = useState({ total: 0, pending_approval: 0, in_progress: 0, completed: 0 });
  const [warehouses, setWarehouses] = useState<WarehouseRow[]>([]);
  const [catalogProducts, setCatalogProducts] = useState<Product[]>([]);
  const [busy, setBusy] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [sourceId, setSourceId] = useState('all');
  const [destId, setDestId] = useState('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [detail, setDetail] = useState<StockTransferRow | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [formSource, setFormSource] = useState('');
  const [formDest, setFormDest] = useState('');
  const [formNotes, setFormNotes] = useState('');
  const [formExpected, setFormExpected] = useState('');
  const [formProductId, setFormProductId] = useState('');
  const [formQty, setFormQty] = useState(1);
  const [formLines, setFormLines] = useState<StockTransferProductLine[]>([]);

  const products = useMemo(() => {
    const list = mergeProductLists(catalogProducts, (currentProducts || []) as Product[]).filter(
      isTransferableProduct,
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
  const activeWarehouses = useMemo(
    () => warehouses.filter((w) => String(w.status).toLowerCase() === 'active'),
    [warehouses],
  );

  const whLabel = useCallback(
    (id: string, fallback?: string | null) => resolveWarehouseDisplayName(warehouses, id, isAr, fallback),
    [warehouses, isAr],
  );

  const load = useCallback(async () => {
    if (!storeId) return;
    setBusy(true);
    try {
      const [tr, wh] = await Promise.all([
        listStockTransfersApi(storeId, {
          status: statusFilter === 'all' ? undefined : statusFilter,
          source_warehouse_id: sourceId === 'all' ? undefined : sourceId,
          dest_warehouse_id: destId === 'all' ? undefined : destId,
          from: from || undefined,
          to: to || undefined,
        }),
        listWarehousesApi(storeId).catch(() => ({ data: [] as WarehouseRow[] })),
      ]);
      const data = Array.isArray(tr.data) ? tr.data : [];
      setRows(data);
      setMeta({
        total: tr.meta?.total ?? data.length,
        pending_approval: tr.meta?.pending_approval ?? 0,
        in_progress: tr.meta?.in_progress ?? 0,
        completed: tr.meta?.completed ?? 0,
      });
      setWarehouses(Array.isArray(wh.data) ? wh.data : []);
    } catch {
      setRows([]);
      setMeta({ total: 0, pending_approval: 0, in_progress: 0, completed: 0 });
      toast(isAr ? 'تعذر تحميل عمليات النقل' : 'Failed to load stock transfers', 'error');
    } finally {
      setBusy(false);
    }
  }, [storeId, statusFilter, sourceId, destId, from, to, toast, isAr]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    setPage(1);
  }, [statusFilter, sourceId, destId, from, to]);

  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const paged = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return rows.slice(start, start + pageSize);
  }, [rows, safePage, pageSize]);

  const openCreate = () => {
    void loadCatalog();
    setEditingId(null);
    setFormSource(activeWarehouses[0]?.id || '');
    setFormDest(activeWarehouses[1]?.id || activeWarehouses[0]?.id || '');
    setFormNotes('');
    setFormExpected('');
    setFormProductId(products[0]?.id || '');
    setFormQty(1);
    setFormLines([]);
    setFormOpen(true);
  };

  const openEdit = (row: StockTransferRow) => {
    if (!isTransferEditable(String(row.status))) {
      toast(
        isAr ? 'لا يمكن تعديل هذا الطلب بعد اكتماله أو إلغائه' : 'This transfer can no longer be edited',
        'info',
      );
      setDetail(row);
      return;
    }
    void loadCatalog();
    setEditingId(row.id);
    setFormSource(row.source_warehouse_id || '');
    setFormDest(row.dest_warehouse_id || '');
    setFormNotes(row.notes || '');
    setFormExpected(String(row.expected_arrival || '').slice(0, 10));
    setFormProductId(products[0]?.id || '');
    setFormQty(1);
    setFormLines(Array.isArray(row.products) ? row.products.map((l) => ({ ...l })) : []);
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditingId(null);
  };

  useEffect(() => {
    if (!formOpen || products.length === 0) return;
    if (!formProductId || !products.some((p) => p.id === formProductId)) {
      setFormProductId(products[0].id);
    }
  }, [formOpen, products, formProductId]);

  const addLine = () => {
    const product = products.find((p) => p.id === formProductId);
    if (!product) {
      toast(isAr ? 'اختر منتجاً' : 'Select a product', 'error');
      return;
    }
    const qty = Math.max(1, Math.floor(formQty));
    const avail = productStock(product);
    setFormLines((prev) => [
      ...prev.filter((l) => l.product_id !== product.id),
      {
        product_id: product.id,
        product_name: getProductDisplayName(product, locale),
        product_sku: product.sku || '',
        available_qty: avail,
        quantity: qty,
      },
    ]);
  };

  const removeLine = (productId: string) => {
    setFormLines((prev) => prev.filter((l) => l.product_id !== productId));
  };

  const saveTransfer = async (submit: boolean) => {
    if (!formSource || !formDest) {
      toast(isAr ? 'المستودع المصدر والوجهة مطلوبان' : 'Source and destination warehouses are required', 'error');
      return;
    }
    if (formSource === formDest) {
      toast(isAr ? 'يجب أن يختلف مستودع المصدر عن الوجهة' : 'Source and destination must differ', 'error');
      return;
    }
    if (formLines.length === 0) {
      toast(isAr ? 'أضف منتجاً واحداً على الأقل' : 'Add at least one product', 'error');
      return;
    }
    setSaving(true);
    try {
      const srcWh = warehouses.find((w) => w.id === formSource);
      const dstWh = warehouses.find((w) => w.id === formDest);
      const sourceName = srcWh?.name || warehouseDisplayName(srcWh, false) || formSource;
      const destName = dstWh?.name || warehouseDisplayName(dstWh, false) || formDest;
      if (editingId) {
        await updateStockTransferApi(storeId, editingId, {
          source_warehouse_id: formSource,
          source_warehouse_name: sourceName,
          dest_warehouse_id: formDest,
          dest_warehouse_name: destName,
          products: formLines,
          notes: formNotes || '',
          expected_arrival: formExpected || '',
          ...(submit
            ? { action: 'submit', status: 'pending_approval' as const }
            : { status: 'draft' as const }),
        });
      } else {
        await createStockTransferApi(storeId, {
          source_warehouse_id: formSource,
          // Persist English snapshot when available so exports stay locale-stable
          source_warehouse_name: sourceName,
          dest_warehouse_id: formDest,
          dest_warehouse_name: destName,
          products: formLines,
          notes: formNotes || undefined,
          expected_arrival: formExpected || undefined,
          requested_by: 'merchant',
          submit,
          status: submit ? 'pending_approval' : 'draft',
        });
      }
      toast(
        submit
          ? isAr
            ? 'تم إرسال طلب النقل'
            : 'Transfer request submitted'
          : isAr
            ? editingId
              ? 'تم تحديث المسودة'
              : 'تم حفظ المسودة'
            : editingId
              ? 'Draft updated'
              : 'Draft saved',
        'success',
      );
      closeForm();
      await load();
    } catch {
      toast(isAr ? 'فشل حفظ طلب النقل' : 'Failed to save transfer', 'error');
    } finally {
      setSaving(false);
    }
  };

  const runAction = async (row: StockTransferRow, action: string) => {
    try {
      await updateStockTransferApi(storeId, row.id, { action });
      toast(isAr ? 'تم تحديث حالة النقل' : 'Transfer status updated', 'success');
      await load();
      setDetail(null);
    } catch {
      toast(isAr ? 'فشل تحديث النقل' : 'Failed to update transfer', 'error');
    }
  };

  const exportCsv = () => {
    if (rows.length === 0) {
      toast(isAr ? 'لا توجد سجلات للتصدير' : 'No records to export', 'info');
      return;
    }
    const headers = isAr
      ? ['المعرف', 'المصدر', 'الوجهة', 'المنتجات', 'الكمية', 'الحالة', 'بواسطة', 'التاريخ']
      : ['ID', 'Source', 'Destination', 'Products', 'Qty', 'Status', 'By', 'Date'];
    const lines = [
      headers.join(','),
      ...rows.map((r) =>
        [
          r.id,
          `"${whLabel(r.source_warehouse_id, r.source_warehouse_name).replace(/"/g, '""')}"`,
          `"${whLabel(r.dest_warehouse_id, r.dest_warehouse_name).replace(/"/g, '""')}"`,
          r.products_count,
          r.total_quantity,
          `"${statusLabel(String(r.status), isAr)}"`,
          `"${inventoryActorLabel(r.requested_by, isAr).replace(/"/g, '""')}"`,
          `"${(r.transfer_date || r.created_at || '').replace(/"/g, '""')}"`,
        ].join(','),
      ),
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `stock-transfers-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5" data-inventory-module="c6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 text-start">
          <h1 className="text-xl md:text-2xl font-black text-[color:var(--text)] flex items-center gap-2.5">
            <Boxes className="w-6 h-6 shrink-0" style={{ color: 'var(--accent)' }} />
            <span>{isAr ? 'نقل المخزون' : 'Stock Transfers'}</span>
          </h1>
          <p className="text-xs md:text-sm text-[color:var(--muted)] mt-1">
            {isAr
              ? 'نقل المنتجات والكميات بين المستودعات ومتابعة حالة الطلبات'
              : 'Transfer products between warehouses and monitor request statuses'}
          </p>
        </div>
        <div className="flex w-full flex-wrap justify-end gap-2 sm:w-auto sm:justify-start">
          <button
            type="button"
            onClick={openCreate}
            className="unity-btn-primary px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer min-h-[40px]"
          >
            <Plus className="w-3.5 h-3.5" />
            {isAr ? 'إنشاء طلب نقل' : 'Create Transfer Request'}
          </button>
          <button
            type="button"
            onClick={exportCsv}
            className="px-3.5 py-2.5 rounded-xl text-xs font-bold border border-[color:var(--border)] bg-[color:var(--surface)] text-[color:var(--text)] flex items-center justify-center gap-2 cursor-pointer min-h-[40px]"
          >
            <Download className="w-3.5 h-3.5" />
            {isAr ? 'تصدير النقل' : 'Export Transfers'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        {[
          { label: isAr ? 'إجمالي عمليات النقل' : 'Total Transfers', value: meta.total },
          { label: isAr ? 'بانتظار الموافقة' : 'Pending Approval', value: meta.pending_approval },
          { label: isAr ? 'قيد التنفيذ' : 'In Progress', value: meta.in_progress },
          { label: isAr ? 'مكتملة' : 'Completed Transfers', value: meta.completed },
        ].map((c) => (
          <div
            key={c.label}
            className="u-card p-4 md:p-5 rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)] shadow-xs"
          >
            <span className="text-[11px] font-bold text-[color:var(--muted)] block leading-snug">{c.label}</span>
            <span className="text-xl md:text-2xl font-black text-[color:var(--text)] mt-1.5 block">
              {c.value.toLocaleString()}
            </span>
          </div>
        ))}
      </div>

      <div className="p-3.5 md:p-4 rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)] grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className={`${FIELD} cursor-pointer`}
          style={{ ['--tw-ring-color' as string]: 'var(--accent)' }}
        >
          <option value="all">{isAr ? 'كل الحالات' : 'All Statuses'}</option>
          <option value="draft">{isAr ? 'مسودة' : 'Draft'}</option>
          <option value="pending_approval">{isAr ? 'بانتظار الموافقة' : 'Pending Approval'}</option>
          <option value="approved">{isAr ? 'معتمد' : 'Approved'}</option>
          <option value="in_transit">{isAr ? 'قيد النقل' : 'In Transit'}</option>
          <option value="completed">{isAr ? 'مكتمل' : 'Completed'}</option>
          <option value="cancelled">{isAr ? 'ملغى' : 'Cancelled'}</option>
        </select>
        <select
          value={sourceId}
          onChange={(e) => setSourceId(e.target.value)}
          className={`${FIELD} cursor-pointer`}
          style={{ ['--tw-ring-color' as string]: 'var(--accent)' }}
        >
          <option value="all">{isAr ? 'كل مصادر المستودع' : 'All Source Warehouses'}</option>
          {warehouses.map((w) => (
            <option key={w.id} value={w.id}>
              {warehouseDisplayName(w, isAr)}
            </option>
          ))}
        </select>
        <select
          value={destId}
          onChange={(e) => setDestId(e.target.value)}
          className={`${FIELD} cursor-pointer`}
          style={{ ['--tw-ring-color' as string]: 'var(--accent)' }}
        >
          <option value="all">{isAr ? 'كل وجهات المستودع' : 'All Destination Warehouses'}</option>
          {warehouses.map((w) => (
            <option key={w.id} value={w.id}>
              {warehouseDisplayName(w, isAr)}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
          className={FIELD}
          style={{ ['--tw-ring-color' as string]: 'var(--accent)' }}
          aria-label={isAr ? 'من تاريخ' : 'From date'}
        />
        <input
          type="date"
          value={to}
          onChange={(e) => setTo(e.target.value)}
          className={FIELD}
          style={{ ['--tw-ring-color' as string]: 'var(--accent)' }}
          aria-label={isAr ? 'إلى تاريخ' : 'To date'}
        />
      </div>

      <div
        className="rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)] overflow-hidden shadow-xs"
        data-inventory-table="1"
        data-inventory-transfers-table="1"
      >
        {/* Desktop / tablet table */}
        <div className="hidden md:block w-full overflow-x-auto">
          <table className="w-full min-w-[880px] text-xs">
            <thead className="border-b border-[color:var(--border)] text-[color:var(--muted)] font-bold uppercase tracking-wide bg-[color-mix(in_srgb,var(--surface)_88%,var(--accent)_6%)]">
              <tr>
                <th className="u-inv-th text-start px-3 py-3 w-[11%]">{isAr ? 'رقم الطلب' : 'ID'}</th>
                <th className="u-inv-th text-start px-3 py-3 w-[14%]">{isAr ? 'المصدر' : 'Source'}</th>
                <th className="u-inv-th text-start px-3 py-3 w-[14%]">{isAr ? 'الوجهة' : 'Destination'}</th>
                <th className="u-inv-th text-end px-3 py-3 w-[8%]">{isAr ? 'المنتجات' : 'Products'}</th>
                <th className="u-inv-th text-end px-3 py-3 w-[7%]">{isAr ? 'الكمية' : 'Qty'}</th>
                <th className="u-inv-th text-start px-3 py-3 w-[10%]">{isAr ? 'بواسطة' : 'By'}</th>
                <th className="u-inv-th text-start px-3 py-3 w-[12%]">{isAr ? 'التاريخ' : 'Date'}</th>
                <th className="u-inv-th text-start px-3 py-3 w-[8%]">{isAr ? 'الوصول' : 'ETA'}</th>
                <th className="u-inv-th text-start px-3 py-3 w-[10%]">{isAr ? 'الحالة' : 'Status'}</th>
                <th className="u-inv-th text-end px-3 py-3 w-[10%]">{isAr ? 'إجراء' : 'Action'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[color:var(--border)]">
              {busy ? (
                <tr>
                  <td colSpan={10} className="py-14 text-center text-[color:var(--muted)]">
                    {isAr ? 'جاري التحميل…' : 'Loading…'}
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-14 text-center text-[color:var(--muted)]">
                    {isAr ? 'لا توجد عمليات نقل — في انتظار البيانات' : 'No stock transfers — Waiting for Data'}
                  </td>
                </tr>
              ) : (
                paged.map((r) => (
                  <tr
                    key={r.id}
                    className="hover:bg-[color-mix(in_srgb,var(--accent)_4%,transparent)] transition-colors"
                  >
                    <td className="u-inv-td align-middle text-start px-3 py-3 font-mono text-[color:var(--muted)]" title={r.id}>
                      <span className="u-inv-wrap">{shortId(r.id)}</span>
                    </td>
                    <td className="u-inv-td align-middle text-start px-3 py-3 font-bold text-[color:var(--text)]">
                      <span dir="auto" className="u-inv-wrap">
                        {whLabel(r.source_warehouse_id, r.source_warehouse_name)}
                      </span>
                    </td>
                    <td className="u-inv-td align-middle text-start px-3 py-3 font-bold text-[color:var(--text)]">
                      <span dir="auto" className="u-inv-wrap">
                        {whLabel(r.dest_warehouse_id, r.dest_warehouse_name)}
                      </span>
                    </td>
                    <td className="u-inv-td align-middle text-end px-3 py-3 tabular-nums text-[color:var(--text)]">
                      {r.products_count}
                    </td>
                    <td className="u-inv-td align-middle text-end px-3 py-3 font-black tabular-nums text-[color:var(--text)]">
                      {r.total_quantity}
                    </td>
                    <td className="u-inv-td align-middle text-start px-3 py-3 text-[color:var(--text)]">
                      <span className="u-inv-wrap">{inventoryActorLabel(r.requested_by, isAr)}</span>
                    </td>
                    <td className="u-inv-td align-middle text-start px-3 py-3 text-[color:var(--muted)]">
                      <span className="u-inv-wrap">{formatTransferDate(r.transfer_date || r.created_at)}</span>
                    </td>
                    <td className="u-inv-td align-middle text-start px-3 py-3 text-[color:var(--muted)]">
                      <span className="u-inv-wrap">{formatTransferDate(r.expected_arrival)}</span>
                    </td>
                    <td className="u-inv-td align-middle text-start px-3 py-3">
                      <span
                        className={`inline-flex items-center max-w-full px-2 py-0.5 rounded-full text-[10px] font-bold border whitespace-nowrap ${statusBadgeClass(String(r.status))}`}
                      >
                        {statusLabel(String(r.status), isAr)}
                      </span>
                    </td>
                    <td className="u-inv-td align-middle text-end px-3 py-3">
                      <div className="inline-flex items-center justify-end gap-1.5 flex-nowrap">
                        <button
                          type="button"
                          onClick={() => setDetail(r)}
                          className="w-8 h-8 rounded-xl border border-[color:var(--border)] inline-flex items-center justify-center cursor-pointer hover:border-[color:var(--accent)] bg-[color:var(--surface)]"
                          title={isAr ? 'عرض' : 'View'}
                          aria-label={isAr ? 'عرض' : 'View'}
                        >
                          <Eye className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(r)}
                          className="w-8 h-8 rounded-xl border border-[color:var(--border)] inline-flex items-center justify-center cursor-pointer hover:border-[color:var(--accent)] bg-[color:var(--surface)]"
                          title={isAr ? 'تعديل' : 'Edit'}
                          aria-label={isAr ? 'تعديل' : 'Edit'}
                        >
                          <Pencil className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile cards */}
        <div className="md:hidden">
          {busy ? (
            <p className="py-12 text-center text-xs text-[color:var(--muted)]">
              {isAr ? 'جاري التحميل…' : 'Loading…'}
            </p>
          ) : rows.length === 0 ? (
            <p className="py-12 text-center text-xs text-[color:var(--muted)] px-4">
              {isAr ? 'لا توجد عمليات نقل — في انتظار البيانات' : 'No stock transfers — Waiting for Data'}
            </p>
          ) : (
            <ul className="divide-y divide-[color:var(--border)]">
              {paged.map((r) => (
                <li key={r.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="font-mono text-[11px] text-[color:var(--muted)] truncate" title={r.id}>
                        {shortId(r.id)}
                      </p>
                      <p dir="auto" className="text-sm font-black text-[color:var(--text)] leading-snug">
                        {whLabel(r.source_warehouse_id, r.source_warehouse_name)}
                        <span className="mx-1.5 font-bold text-[color:var(--muted)]" aria-hidden>
                          {isAr ? '←' : '→'}
                        </span>
                        {whLabel(r.dest_warehouse_id, r.dest_warehouse_name)}
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold border whitespace-nowrap ${statusBadgeClass(String(r.status))}`}
                    >
                      {statusLabel(String(r.status), isAr)}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-[11px]">
                    <div className="min-w-0">
                      <span className="block text-[color:var(--muted)] font-bold mb-0.5">
                        {isAr ? 'المنتجات' : 'Products'}
                      </span>
                      <span className="font-black tabular-nums text-[color:var(--text)]">{r.products_count}</span>
                    </div>
                    <div className="min-w-0">
                      <span className="block text-[color:var(--muted)] font-bold mb-0.5">
                        {isAr ? 'الكمية' : 'Qty'}
                      </span>
                      <span className="font-black tabular-nums text-[color:var(--text)]">{r.total_quantity}</span>
                    </div>
                    <div className="min-w-0">
                      <span className="block text-[color:var(--muted)] font-bold mb-0.5">
                        {isAr ? 'بواسطة' : 'By'}
                      </span>
                      <span className="text-[color:var(--text)]">{inventoryActorLabel(r.requested_by, isAr)}</span>
                    </div>
                    <div className="min-w-0">
                      <span className="block text-[color:var(--muted)] font-bold mb-0.5">
                        {isAr ? 'التاريخ' : 'Date'}
                      </span>
                      <span className="text-[color:var(--text)]">
                        {formatTransferDate(r.transfer_date || r.created_at)}
                      </span>
                    </div>
                    <div className="min-w-0 col-span-2">
                      <span className="block text-[color:var(--muted)] font-bold mb-0.5">
                        {isAr ? 'الوصول المتوقع' : 'ETA'}
                      </span>
                      <span className="text-[color:var(--text)]">{formatTransferDate(r.expected_arrival)}</span>
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setDetail(r)}
                      className="min-h-[36px] px-3 rounded-xl border border-[color:var(--border)] inline-flex items-center gap-1.5 text-[11px] font-bold cursor-pointer hover:border-[color:var(--accent)]"
                    >
                      <Eye className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                      {isAr ? 'عرض' : 'View'}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(r)}
                      className="min-h-[36px] px-3 rounded-xl border border-[color:var(--border)] inline-flex items-center gap-1.5 text-[11px] font-bold cursor-pointer hover:border-[color:var(--accent)]"
                    >
                      <Pencil className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                      {isAr ? 'تعديل' : 'Edit'}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <WindowedPagination
          currentPage={safePage}
          totalPages={pageCount}
          totalCount={rows.length}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          isAr={isAr}
          itemLabel={isAr ? 'طلب نقل' : 'transfers'}
          pageSizeOptions={[10, 25, 50, 100]}
        />
      </div>

      <GlobalModal
        isOpen={formOpen}
        onClose={closeForm}
        aria-label={
          editingId
            ? isAr
              ? 'تعديل طلب النقل'
              : 'Edit Transfer Request'
            : isAr
              ? 'إنشاء طلب نقل'
              : 'Create Transfer Request'
        }
        contentClassName="w-[min(680px,94vw)] rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)] shadow-xl overflow-hidden"
      >
        <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3 border-b border-[color:var(--border)]">
          <div className="min-w-0">
            <h3 className="text-sm font-black text-[color:var(--text)]">
              {editingId
                ? isAr
                  ? 'تعديل طلب النقل'
                  : 'Edit Transfer Request'
                : isAr
                  ? 'إنشاء طلب نقل'
                  : 'Create Transfer Request'}
            </h3>
            <p className="text-[11px] text-[color:var(--muted)] mt-1">
              {isAr
                ? 'اختر المستودعات وأضف المنتجات والكميات'
                : 'Choose warehouses and add products with quantities'}
            </p>
          </div>
          <button
            type="button"
            onClick={closeForm}
            className="w-8 h-8 rounded-xl border border-[color:var(--border)] inline-flex items-center justify-center cursor-pointer shrink-0 text-[color:var(--muted)] hover:text-[color:var(--text)]"
            aria-label={isAr ? 'إغلاق' : 'Close'}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {activeWarehouses.length < 2 ? (
          <p className="text-xs text-[color:var(--muted)] py-10 px-5 text-center">
            {isAr
              ? 'يلزم مستودعان نشطان على الأقل لإنشاء نقل'
              : 'At least two active warehouses are required to create a transfer'}
          </p>
        ) : (
          <div className="px-5 py-4 space-y-4 max-h-[min(62vh,560px)] overflow-y-auto">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <label className="block min-w-0">
                <span className={LABEL}>{isAr ? 'المستودع المصدر' : 'Source Warehouse'}</span>
                <select
                  value={formSource}
                  onChange={(e) => setFormSource(e.target.value)}
                  className={`${FIELD} cursor-pointer`}
                  style={{ ['--tw-ring-color' as string]: 'var(--accent)' }}
                  dir={isAr ? 'rtl' : 'ltr'}
                >
                  {activeWarehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {warehouseDisplayName(w, isAr)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block min-w-0">
                <span className={LABEL}>{isAr ? 'المستودع الوجهة' : 'Destination Warehouse'}</span>
                <select
                  value={formDest}
                  onChange={(e) => setFormDest(e.target.value)}
                  className={`${FIELD} cursor-pointer`}
                  style={{ ['--tw-ring-color' as string]: 'var(--accent)' }}
                  dir={isAr ? 'rtl' : 'ltr'}
                >
                  {activeWarehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {warehouseDisplayName(w, isAr)}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_88px_auto] gap-3 items-end">
              <label className="block min-w-0">
                <span className={LABEL}>{isAr ? 'المنتج' : 'Product'}</span>
                <select
                  value={formProductId}
                  onChange={(e) => setFormProductId(e.target.value)}
                  className={`${FIELD} cursor-pointer`}
                  style={{ ['--tw-ring-color' as string]: 'var(--accent)' }}
                >
                  {products.length === 0 ? (
                    <option value="">{isAr ? 'لا توجد منتجات' : 'No products'}</option>
                  ) : (
                    products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {transferProductOptionLabel(p, locale, isAr)}
                      </option>
                    ))
                  )}
                </select>
              </label>
              <label className="block">
                <span className={LABEL}>{isAr ? 'الكمية' : 'Qty'}</span>
                <input
                  type="number"
                  min={1}
                  value={formQty}
                  onChange={(e) => setFormQty(Number(e.target.value || 1))}
                  className={FIELD}
                  style={{ ['--tw-ring-color' as string]: 'var(--accent)' }}
                />
              </label>
              <button
                type="button"
                onClick={addLine}
                className="min-h-[40px] px-4 rounded-xl text-xs font-bold border border-[color:var(--border)] bg-[color:var(--surface)] text-[color:var(--text)] cursor-pointer hover:border-[color:var(--accent)] inline-flex items-center justify-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                {isAr ? 'إضافة' : 'Add'}
              </button>
            </div>

            <div className="rounded-xl border border-[color:var(--border)] overflow-hidden">
              {formLines.length === 0 ? (
                <p className="text-xs text-[color:var(--muted)] text-center py-5 px-3">
                  {isAr ? 'لا توجد منتجات في الطلب' : 'No products in request'}
                </p>
              ) : (
                <ul className="divide-y divide-[color:var(--border)]">
                  {formLines.map((l) => (
                    <li key={l.product_id} className="flex items-center gap-3 px-3 py-2.5 text-xs">
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-[color:var(--text)] truncate">{l.product_name}</p>
                        {l.product_sku ? (
                          <p className="text-[10px] text-[color:var(--muted)] font-mono mt-0.5">{l.product_sku}</p>
                        ) : null}
                      </div>
                      <span className="font-black tabular-nums shrink-0 text-[color:var(--text)]">
                        ×{l.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeLine(String(l.product_id))}
                        className="w-7 h-7 rounded-lg border border-[color:var(--border)] inline-flex items-center justify-center cursor-pointer text-rose-600 shrink-0"
                        aria-label={isAr ? 'إزالة' : 'Remove'}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <label className="block">
              <span className={LABEL}>{isAr ? 'الوصول المتوقع' : 'Expected Arrival'}</span>
              <input
                type="date"
                value={formExpected}
                onChange={(e) => setFormExpected(e.target.value)}
                className={FIELD}
                style={{ ['--tw-ring-color' as string]: 'var(--accent)' }}
              />
            </label>
            <label className="block">
              <span className={LABEL}>{isAr ? 'ملاحظات' : 'Notes'}</span>
              <textarea
                value={formNotes}
                onChange={(e) => setFormNotes(e.target.value)}
                rows={2}
                className={`${FIELD} min-h-[72px] resize-y`}
                style={{ ['--tw-ring-color' as string]: 'var(--accent)' }}
              />
            </label>
          </div>
        )}

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 px-5 py-4 border-t border-[color:var(--border)] bg-[color-mix(in_srgb,var(--surface)_92%,var(--muted)_4%)]">
          <button
            type="button"
            onClick={closeForm}
            className="min-h-[40px] px-4 text-xs font-bold rounded-xl border border-[color:var(--border)] bg-[color:var(--surface)] cursor-pointer"
          >
            {isAr ? 'إلغاء' : 'Cancel'}
          </button>
          <button
            type="button"
            disabled={saving || activeWarehouses.length < 2}
            onClick={() => void saveTransfer(false)}
            className="min-h-[40px] px-4 text-xs font-bold rounded-xl border border-[color:var(--border)] bg-[color:var(--surface)] cursor-pointer disabled:opacity-50"
            aria-busy={saving}
          >
            {isAr ? (editingId ? 'حفظ التغييرات' : 'حفظ كمسودة') : editingId ? 'Save Changes' : 'Save as Draft'}
          </button>
          <button
            type="button"
            disabled={saving || activeWarehouses.length < 2}
            onClick={() => void saveTransfer(true)}
            className="unity-btn-primary min-h-[40px] px-4 text-xs font-bold rounded-xl cursor-pointer disabled:opacity-50"
            aria-busy={saving}
          >
            {saving ? (isAr ? 'جاري الحفظ…' : 'Saving…') : isAr ? 'إرسال الطلب' : 'Submit Request'}
          </button>
        </div>
      </GlobalModal>

      <GlobalModal
        isOpen={Boolean(detail)}
        onClose={() => setDetail(null)}
        aria-label={isAr ? 'تفاصيل النقل' : 'Transfer details'}
        contentClassName="w-[min(520px,94vw)] rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)] shadow-xl overflow-hidden"
      >
        {detail && (
          <div className="text-xs">
            <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3 border-b border-[color:var(--border)]">
              <h3 className="text-sm font-black text-[color:var(--text)]">
                {isAr ? 'تفاصيل طلب النقل' : 'Transfer Details'}
              </h3>
              <button
                type="button"
                onClick={() => setDetail(null)}
                className="w-8 h-8 rounded-xl border border-[color:var(--border)] inline-flex items-center justify-center cursor-pointer shrink-0"
                aria-label={isAr ? 'إغلاق' : 'Close'}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="px-5 py-3 space-y-0">
              {(
                [
                  [isAr ? 'المعرف' : 'ID', detail.id],
                  [
                    isAr ? 'المصدر' : 'Source',
                    whLabel(detail.source_warehouse_id, detail.source_warehouse_name),
                  ],
                  [
                    isAr ? 'الوجهة' : 'Destination',
                    whLabel(detail.dest_warehouse_id, detail.dest_warehouse_name),
                  ],
                  [isAr ? 'الحالة' : 'Status', statusLabel(String(detail.status), isAr)],
                  [isAr ? 'بواسطة' : 'By', inventoryActorLabel(detail.requested_by, isAr)],
                  [isAr ? 'الكمية' : 'Qty', String(detail.total_quantity)],
                  [isAr ? 'ملاحظات' : 'Notes', detail.notes || '—'],
                ] as const
              ).map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3 border-b border-[color:var(--border)] py-2.5">
                  <span className="text-[color:var(--muted)] font-bold shrink-0">{k}</span>
                  <span dir="auto" className="text-end break-all font-medium text-[color:var(--text)]">
                    {v}
                  </span>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap justify-end gap-2 px-5 py-4 border-t border-[color:var(--border)]">
              {isTransferEditable(String(detail.status)) && (
                <button
                  type="button"
                  onClick={() => {
                    const row = detail;
                    setDetail(null);
                    openEdit(row);
                  }}
                  className="px-3 py-2 rounded-xl text-xs font-bold border border-[color:var(--border)] cursor-pointer min-h-[36px] inline-flex items-center gap-1.5"
                >
                  <Pencil className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                  {isAr ? 'تعديل' : 'Edit'}
                </button>
              )}
              {detail.status === 'draft' && (
                <button
                  type="button"
                  onClick={() => void runAction(detail, 'submit')}
                  className="unity-btn-primary px-3 py-2 rounded-xl text-xs font-bold cursor-pointer min-h-[36px]"
                >
                  {isAr ? 'إرسال' : 'Submit'}
                </button>
              )}
              {detail.status === 'pending_approval' && (
                <button
                  type="button"
                  onClick={() => void runAction(detail, 'approve')}
                  className="unity-btn-primary px-3 py-2 rounded-xl text-xs font-bold cursor-pointer min-h-[36px]"
                >
                  {isAr ? 'اعتماد' : 'Approve'}
                </button>
              )}
              {detail.status === 'approved' && (
                <button
                  type="button"
                  onClick={() => void runAction(detail, 'start')}
                  className="unity-btn-primary px-3 py-2 rounded-xl text-xs font-bold cursor-pointer min-h-[36px]"
                >
                  {isAr ? 'بدء النقل' : 'Start Transfer'}
                </button>
              )}
              {detail.status === 'in_transit' && (
                <button
                  type="button"
                  onClick={() => void runAction(detail, 'confirm')}
                  className="unity-btn-primary px-3 py-2 rounded-xl text-xs font-bold cursor-pointer min-h-[36px]"
                >
                  {isAr ? 'تأكيد الاستلام' : 'Confirm Receipt'}
                </button>
              )}
              {!['completed', 'cancelled'].includes(String(detail.status)) && (
                <button
                  type="button"
                  onClick={() => void runAction(detail, 'cancel')}
                  className="px-3 py-2 rounded-xl text-xs font-bold border border-[color:var(--border)] text-rose-600 cursor-pointer min-h-[36px]"
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setDetail(null)}
                className="px-3 py-2 rounded-xl text-xs font-bold border border-[color:var(--border)] cursor-pointer min-h-[36px]"
              >
                {isAr ? 'إغلاق' : 'Close'}
              </button>
            </div>
          </div>
        )}
      </GlobalModal>
    </div>
  );
};
