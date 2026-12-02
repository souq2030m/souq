import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, Download, Eye, Plus } from 'lucide-react';
import { usePrefs } from '../../../i18n/PrefsContext';
import { useToast } from '../../common/ToastProvider';
import { GlobalModal } from '../../common/GlobalModal';
import { WindowedPagination } from '../../common/WindowedPagination';
import { useTenant } from '../../../context/TenantContext';
import { getProductDisplayName } from '../../../utils/storeLocalization';
import type { Product } from '../../../types';
import {
  createStockTransferApi,
  listStockTransfersApi,
  listWarehousesApi,
  updateStockTransferApi,
  type StockTransferProductLine,
  type StockTransferRow,
  type WarehouseRow,
} from '../../../services/inventoryWarehousesApi';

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

function productStock(p: Product): number {
  const row = p as Product & { inventory?: number };
  if (typeof row.stock === 'number' && Number.isFinite(row.stock)) return Math.max(0, row.stock);
  if (typeof row.inventory === 'number' && Number.isFinite(row.inventory)) return Math.max(0, row.inventory);
  return 0;
}

export const InventoryTransfersPanel: React.FC<{ storeId: string }> = ({ storeId }) => {
  const { locale } = usePrefs();
  const { toast } = useToast();
  const { currentProducts } = useTenant();
  const isAr = locale === 'ar';

  const [rows, setRows] = useState<StockTransferRow[]>([]);
  const [meta, setMeta] = useState({ total: 0, pending_approval: 0, in_progress: 0, completed: 0 });
  const [warehouses, setWarehouses] = useState<WarehouseRow[]>([]);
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
  const [saving, setSaving] = useState(false);
  const [formSource, setFormSource] = useState('');
  const [formDest, setFormDest] = useState('');
  const [formNotes, setFormNotes] = useState('');
  const [formExpected, setFormExpected] = useState('');
  const [formProductId, setFormProductId] = useState('');
  const [formQty, setFormQty] = useState(1);
  const [formLines, setFormLines] = useState<StockTransferProductLine[]>([]);

  const products = useMemo(() => (currentProducts || []) as Product[], [currentProducts]);
  const activeWarehouses = useMemo(
    () => warehouses.filter((w) => String(w.status).toLowerCase() === 'active'),
    [warehouses],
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

  const whName = (id: string) => {
    const w = warehouses.find((r) => r.id === id);
    if (!w) return id || '—';
    return isAr && w.name_ar ? w.name_ar : w.name;
  };

  const openCreate = () => {
    setFormSource(activeWarehouses[0]?.id || '');
    setFormDest(activeWarehouses[1]?.id || activeWarehouses[0]?.id || '');
    setFormNotes('');
    setFormExpected('');
    setFormProductId(products[0]?.id || '');
    setFormQty(1);
    setFormLines([]);
    setFormOpen(true);
  };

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
      await createStockTransferApi(storeId, {
        source_warehouse_id: formSource,
        source_warehouse_name: whName(formSource),
        dest_warehouse_id: formDest,
        dest_warehouse_name: whName(formDest),
        products: formLines,
        notes: formNotes || undefined,
        expected_arrival: formExpected || undefined,
        requested_by: 'merchant',
        submit,
        status: submit ? 'pending_approval' : 'draft',
      });
      toast(
        submit
          ? isAr
            ? 'تم إرسال طلب النقل'
            : 'Transfer request submitted'
          : isAr
            ? 'تم حفظ المسودة'
            : 'Draft saved',
        'success',
      );
      setFormOpen(false);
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
          `"${(r.source_warehouse_name || '').replace(/"/g, '""')}"`,
          `"${(r.dest_warehouse_name || '').replace(/"/g, '""')}"`,
          r.products_count,
          r.total_quantity,
          `"${statusLabel(String(r.status), isAr)}"`,
          `"${(r.requested_by || '').replace(/"/g, '""')}"`,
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
    <div className="space-y-4" data-inventory-module="c6">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-black text-[color:var(--text)] flex items-center gap-2">
            <ArrowLeftRight className="w-5 h-5" style={{ color: 'var(--accent)' }} />
            {isAr ? 'نقل المخزون' : 'Stock Transfers'}
          </h2>
          <p className="text-xs text-[color:var(--muted)] mt-1">
            {isAr
              ? 'نقل المنتجات والكميات بين المستودعات ومتابعة حالة الطلبات'
              : 'Transfer products and quantities between warehouses and monitor transfer statuses'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={openCreate}
            className="unity-btn-primary px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            {isAr ? 'إنشاء طلب نقل' : 'Create Transfer Request'}
          </button>
          <button
            type="button"
            onClick={exportCsv}
            className="px-3.5 py-2 rounded-xl text-xs font-bold border border-[color:var(--border)] bg-[color:var(--surface)] flex items-center gap-2 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            {isAr ? 'تصدير النقل' : 'Export Transfers'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: isAr ? 'إجمالي عمليات النقل' : 'Total Transfers', value: meta.total },
          { label: isAr ? 'بانتظار الموافقة' : 'Pending Approval', value: meta.pending_approval },
          { label: isAr ? 'قيد التنفيذ' : 'In Progress', value: meta.in_progress },
          { label: isAr ? 'مكتملة' : 'Completed Transfers', value: meta.completed },
        ].map((c) => (
          <div key={c.label} className="u-card p-4 rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)]">
            <span className="text-[11px] font-bold text-[color:var(--muted)] block">{c.label}</span>
            <span className="text-xl font-black text-[color:var(--text)] mt-1 block">{c.value.toLocaleString()}</span>
          </div>
        ))}
      </div>

      <div className="p-4 rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)] grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-xs rounded-xl border border-[color:var(--border)] bg-[color:var(--surface)] cursor-pointer"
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
          className="px-3 py-2 text-xs rounded-xl border border-[color:var(--border)] bg-[color:var(--surface)] cursor-pointer"
        >
          <option value="all">{isAr ? 'كل مصادر المستودع' : 'All Source Warehouses'}</option>
          {warehouses.map((w) => (
            <option key={w.id} value={w.id}>
              {isAr && w.name_ar ? w.name_ar : w.name}
            </option>
          ))}
        </select>
        <select
          value={destId}
          onChange={(e) => setDestId(e.target.value)}
          className="px-3 py-2 text-xs rounded-xl border border-[color:var(--border)] bg-[color:var(--surface)] cursor-pointer"
        >
          <option value="all">{isAr ? 'كل وجهات المستودع' : 'All Destination Warehouses'}</option>
          {warehouses.map((w) => (
            <option key={w.id} value={w.id}>
              {isAr && w.name_ar ? w.name_ar : w.name}
            </option>
          ))}
        </select>
        <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="px-3 py-2 text-xs rounded-xl border border-[color:var(--border)]" aria-label={isAr ? 'من تاريخ' : 'From date'} />
        <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="px-3 py-2 text-xs rounded-xl border border-[color:var(--border)]" aria-label={isAr ? 'إلى تاريخ' : 'To date'} />
      </div>

      <div className="rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)] overflow-hidden" data-inventory-table="1">
        <div className="w-full overflow-x-hidden">
          <table className="w-full max-w-full text-xs table-fixed">
            <thead className="border-b border-[color:var(--border)] text-[color:var(--muted)] font-bold uppercase">
              <tr>
                <th className="u-inv-th text-start">{isAr ? 'رقم الطلب' : 'ID'}</th>
                <th className="u-inv-th text-start">{isAr ? 'المصدر' : 'Source'}</th>
                <th className="u-inv-th text-start">{isAr ? 'الوجهة' : 'Destination'}</th>
                <th className="u-inv-th text-center">{isAr ? 'المنتجات' : 'Products'}</th>
                <th className="u-inv-th text-center">{isAr ? 'الكمية' : 'Qty'}</th>
                <th className="u-inv-th text-start">{isAr ? 'بواسطة' : 'By'}</th>
                <th className="u-inv-th text-start">{isAr ? 'التاريخ' : 'Date'}</th>
                <th className="u-inv-th text-start">{isAr ? 'الوصول' : 'ETA'}</th>
                <th className="u-inv-th text-start">{isAr ? 'الحالة' : 'Status'}</th>
                <th className="u-inv-th text-center">{isAr ? 'إجراء' : 'Action'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[color:var(--border)]">
              {busy ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-[color:var(--muted)]">
                    {isAr ? 'جاري التحميل…' : 'Loading…'}
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-[color:var(--muted)]">
                    {isAr ? 'لا توجد عمليات نقل — في انتظار البيانات' : 'No stock transfers — Waiting for Data'}
                  </td>
                </tr>
              ) : (
                paged.map((r) => (
                  <tr key={r.id}>
                    <td className="u-inv-td align-middle font-mono" title={r.id}>
                      <span className="u-inv-wrap">{r.id}</span>
                    </td>
                    <td className="u-inv-td align-middle font-bold">
                      <span className="u-inv-wrap">{r.source_warehouse_name || '—'}</span>
                    </td>
                    <td className="u-inv-td align-middle font-bold">
                      <span className="u-inv-wrap">{r.dest_warehouse_name || '—'}</span>
                    </td>
                    <td className="u-inv-td align-middle text-center">{r.products_count}</td>
                    <td className="u-inv-td align-middle text-center font-black">{r.total_quantity}</td>
                    <td className="u-inv-td align-middle">
                      <span className="u-inv-wrap">{r.requested_by || '—'}</span>
                    </td>
                    <td className="u-inv-td align-middle">
                      <span className="u-inv-wrap">{r.transfer_date || r.created_at || '—'}</span>
                    </td>
                    <td className="u-inv-td align-middle">
                      <span className="u-inv-wrap">{r.expected_arrival || '—'}</span>
                    </td>
                    <td className="u-inv-td align-middle whitespace-nowrap">{statusLabel(String(r.status), isAr)}</td>
                    <td className="u-inv-td align-middle text-center">
                      <div className="flex items-center justify-center">
                        <button
                          type="button"
                          onClick={() => setDetail(r)}
                          className="w-6 h-6 rounded-md border border-[color:var(--border)] inline-flex items-center justify-center cursor-pointer"
                          title={isAr ? 'التفاصيل' : 'View Details'}
                        >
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
          itemLabel={isAr ? 'طلب نقل' : 'transfers'}
          pageSizeOptions={[10, 25, 50, 100]}
        />
      </div>

      <GlobalModal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        aria-label={isAr ? 'إنشاء طلب نقل' : 'Create Transfer Request'}
        contentClassName="w-[min(640px,94vw)] rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)] p-4 shadow-xl"
      >
        <h3 className="text-sm font-black text-[color:var(--text)] mb-3">
          {isAr ? 'إنشاء طلب نقل' : 'Create Transfer Request'}
        </h3>
        {activeWarehouses.length < 2 ? (
          <p className="text-xs text-[color:var(--muted)] py-6 text-center">
            {isAr
              ? 'يلزم مستودعان نشطان على الأقل لإنشاء نقل'
              : 'At least two active warehouses are required to create a transfer'}
          </p>
        ) : (
          <div className="space-y-3 max-h-[65vh] overflow-y-auto p-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-[11px] font-bold text-[color:var(--muted)]">{isAr ? 'المستودع المصدر' : 'Source Warehouse'}</span>
                <select value={formSource} onChange={(e) => setFormSource(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-[color:var(--border)]">
                  {activeWarehouses.map((w) => (
                    <option key={w.id} value={w.id}>{isAr && w.name_ar ? w.name_ar : w.name}</option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-bold text-[color:var(--muted)]">{isAr ? 'المستودع الوجهة' : 'Destination Warehouse'}</span>
                <select value={formDest} onChange={(e) => setFormDest(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-[color:var(--border)]">
                  {activeWarehouses.map((w) => (
                    <option key={w.id} value={w.id}>{isAr && w.name_ar ? w.name_ar : w.name}</option>
                  ))}
                </select>
              </label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_100px_auto] gap-2 items-end">
              <label className="block space-y-1 min-w-0">
                <span className="text-[11px] font-bold text-[color:var(--muted)]">{isAr ? 'المنتج' : 'Product'}</span>
                <select value={formProductId} onChange={(e) => setFormProductId(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-[color:var(--border)]">
                  {products.length === 0 ? (
                    <option value="">{isAr ? 'لا توجد منتجات' : 'No products'}</option>
                  ) : (
                    products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {getProductDisplayName(p, locale)} ({productStock(p)})
                      </option>
                    ))
                  )}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-bold text-[color:var(--muted)]">{isAr ? 'الكمية' : 'Qty'}</span>
                <input type="number" min={1} value={formQty} onChange={(e) => setFormQty(Number(e.target.value || 1))} className="w-full px-3 py-2 text-xs rounded-xl border border-[color:var(--border)]" />
              </label>
              <button type="button" onClick={addLine} className="px-3 py-2 rounded-xl text-xs font-bold border border-[color:var(--border)] cursor-pointer">
                {isAr ? 'إضافة' : 'Add'}
              </button>
            </div>
            {formLines.length === 0 ? (
              <p className="text-xs text-[color:var(--muted)] text-center py-3">{isAr ? 'لا توجد منتجات في الطلب' : 'No products in request'}</p>
            ) : (
              <ul className="text-xs space-y-1 border border-[color:var(--border)] rounded-xl p-2">
                {formLines.map((l) => (
                  <li key={l.product_id} className="flex justify-between gap-2">
                    <span className="font-bold truncate">{l.product_name}</span>
                    <span className="font-mono shrink-0">{l.quantity}</span>
                  </li>
                ))}
              </ul>
            )}
            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-[color:var(--muted)]">{isAr ? 'الوصول المتوقع' : 'Expected Arrival'}</span>
              <input type="date" value={formExpected} onChange={(e) => setFormExpected(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-[color:var(--border)]" />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-[color:var(--muted)]">{isAr ? 'ملاحظات' : 'Notes'}</span>
              <textarea value={formNotes} onChange={(e) => setFormNotes(e.target.value)} rows={2} className="w-full px-3 py-2 text-xs rounded-xl border border-[color:var(--border)]" />
            </label>
          </div>
        )}
        <div className="flex justify-end gap-2 mt-4">
          <button type="button" onClick={() => setFormOpen(false)} className="px-4 py-2 text-xs font-bold rounded-xl border border-[color:var(--border)] cursor-pointer">
            {isAr ? 'إلغاء' : 'Cancel'}
          </button>
          <button type="button" disabled={saving || activeWarehouses.length < 2} onClick={() => void saveTransfer(false)} className="px-4 py-2 text-xs font-bold rounded-xl border border-[color:var(--border)] cursor-pointer" aria-busy={saving}>
            {isAr ? 'حفظ كمسودة' : 'Save as Draft'}
          </button>
          <button type="button" disabled={saving || activeWarehouses.length < 2} onClick={() => void saveTransfer(true)} className="unity-btn-primary px-4 py-2 text-xs font-bold rounded-xl cursor-pointer" aria-busy={saving}>
            {saving ? (isAr ? 'جاري الحفظ…' : 'Saving…') : isAr ? 'إرسال الطلب' : 'Submit Request'}
          </button>
        </div>
      </GlobalModal>

      <GlobalModal
        isOpen={Boolean(detail)}
        onClose={() => setDetail(null)}
        aria-label={isAr ? 'تفاصيل النقل' : 'Transfer details'}
        contentClassName="w-[min(520px,94vw)] rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)] p-4 shadow-xl"
      >
        {detail && (
          <div className="space-y-2 text-xs">
            <h3 className="text-sm font-black text-[color:var(--text)]">{isAr ? 'تفاصيل طلب النقل' : 'Transfer Details'}</h3>
            {(
              [
                [isAr ? 'المعرف' : 'ID', detail.id],
                [isAr ? 'المصدر' : 'Source', detail.source_warehouse_name || '—'],
                [isAr ? 'الوجهة' : 'Destination', detail.dest_warehouse_name || '—'],
                [isAr ? 'الحالة' : 'Status', statusLabel(String(detail.status), isAr)],
                [isAr ? 'الكمية' : 'Qty', String(detail.total_quantity)],
                [isAr ? 'ملاحظات' : 'Notes', detail.notes || '—'],
              ] as const
            ).map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3 border-b border-[color:var(--border)] py-1.5">
                <span className="text-[color:var(--muted)] font-bold">{k}</span>
                <span className="text-end break-all">{v}</span>
              </div>
            ))}
            <div className="flex flex-wrap justify-end gap-2 pt-3">
              {detail.status === 'draft' && (
                <button type="button" onClick={() => void runAction(detail, 'submit')} className="unity-btn-primary px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer">
                  {isAr ? 'إرسال' : 'Submit'}
                </button>
              )}
              {detail.status === 'pending_approval' && (
                <button type="button" onClick={() => void runAction(detail, 'approve')} className="unity-btn-primary px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer">
                  {isAr ? 'اعتماد' : 'Approve'}
                </button>
              )}
              {detail.status === 'approved' && (
                <button type="button" onClick={() => void runAction(detail, 'start')} className="unity-btn-primary px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer">
                  {isAr ? 'بدء النقل' : 'Start Transfer'}
                </button>
              )}
              {detail.status === 'in_transit' && (
                <button type="button" onClick={() => void runAction(detail, 'confirm')} className="unity-btn-primary px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer">
                  {isAr ? 'تأكيد الاستلام' : 'Confirm Receipt'}
                </button>
              )}
              {!['completed', 'cancelled'].includes(String(detail.status)) && (
                <button type="button" onClick={() => void runAction(detail, 'cancel')} className="px-3 py-1.5 rounded-xl text-xs font-bold border border-[color:var(--border)] text-rose-600 cursor-pointer">
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
              )}
              <button type="button" onClick={() => setDetail(null)} className="px-3 py-1.5 rounded-xl text-xs font-bold border border-[color:var(--border)] cursor-pointer">
                {isAr ? 'إغلاق' : 'Close'}
              </button>
            </div>
          </div>
        )}
      </GlobalModal>
    </div>
  );
};
