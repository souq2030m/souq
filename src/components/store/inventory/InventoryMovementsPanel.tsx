import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { History, Search, Download, Eye } from 'lucide-react';
import { usePrefs } from '../../../i18n/PrefsContext';
import { useTenant } from '../../../context/TenantContext';
import { getProductDisplayName } from '../../../utils/storeLocalization';
import { useToast } from '../../common/ToastProvider';
import { GlobalModal } from '../../common/GlobalModal';
import {
  listStockMovementsApi,
  listWarehousesApi,
  type StockMovementRow,
  type WarehouseRow,
} from '../../../services/inventoryWarehousesApi';
import { WindowedPagination } from '../../common/WindowedPagination';
import type { Product } from '../../../types';

function typeLabel(type: string, isAr: boolean): string {
  const t = String(type || '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
  const map: Record<string, [string, string]> = {
    addition: ['إضافة مخزون', 'Stock Addition'],
    stock_addition: ['إضافة مخزون', 'Stock Addition'],
    deduction: ['خصم مخزون', 'Stock Deduction'],
    stock_deduction: ['خصم مخزون', 'Stock Deduction'],
    transfer: ['نقل مخزون', 'Stock Transfer'],
    stock_transfer: ['نقل مخزون', 'Stock Transfer'],
    adjustment: ['تعديل مخزون', 'Stock Adjustment'],
    stock_adjustment: ['تعديل مخزون', 'Stock Adjustment'],
    stocktaking: ['جرد', 'Stocktaking'],
    reserved: ['محجوز للطلب', 'Reserved for Order'],
    reserved_for_order: ['محجوز للطلب', 'Reserved for Order'],
    fulfilled: ['تنفيذ الطلب', 'Fulfilled for Order'],
    fulfilled_for_order: ['تنفيذ الطلب', 'Fulfilled for Order'],
    return: ['مرتجع عميل', 'Customer Return'],
    customer_return: ['مرتجع عميل', 'Customer Return'],
  };
  const pair = map[t];
  if (!pair) return type || '—';
  return isAr ? pair[0] : pair[1];
}

function performedByLabel(raw: string | null | undefined, isAr: boolean): string {
  const key = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
  if (!key) return '—';
  const map: Record<string, [string, string]> = {
    merchant: ['التاجر', 'Merchant'],
    store: ['المتجر', 'Store'],
    admin: ['المسؤول', 'Admin'],
    system: ['النظام', 'System'],
    staff: ['الموظف', 'Staff'],
    customer: ['العميل', 'Customer'],
  };
  const pair = map[key];
  if (pair) return isAr ? pair[0] : pair[1];
  // Unknown actor — show as typed; do not invent translation
  return String(raw).trim();
}

function movementProductLabel(
  row: StockMovementRow,
  products: Product[],
  locale: string,
): string {
  const byId = row.product_id ? products.find((p) => p.id === row.product_id) : undefined;
  const sku = String(row.product_sku || '').trim().toLowerCase();
  const bySku = !byId && sku ? products.find((p) => String(p.sku || '').trim().toLowerCase() === sku) : undefined;
  const hit = byId || bySku;
  if (hit) {
    const label = getProductDisplayName(hit, locale).trim();
    if (label) return label;
  }
  return String(row.product_name || '').trim() || '—';
}

/** Split date/time onto 2 lines so column stays narrow without cutting text. */
function splitDateTime(raw: string | null | undefined): { date: string; time: string } | null {
  const s = String(raw || '').trim();
  if (!s) return null;
  const m = s.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})/);
  if (m) return { date: m[1], time: m[2] };
  return { date: s, time: '' };
}

export const InventoryMovementsPanel: React.FC<{ storeId: string }> = ({ storeId }) => {
  const { locale } = usePrefs();
  const { toast } = useToast();
  const { currentProducts } = useTenant();
  const isAr = locale === 'ar';
  const products = useMemo(() => (currentProducts || []) as Product[], [currentProducts]);

  const [rows, setRows] = useState<StockMovementRow[]>([]);
  const [meta, setMeta] = useState({ total: 0, additions: 0, deductions: 0, adjustments: 0, transfers: 0 });
  const [warehouses, setWarehouses] = useState<WarehouseRow[]>([]);
  const [busy, setBusy] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [warehouseId, setWarehouseId] = useState('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [performedBy, setPerformedBy] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [detail, setDetail] = useState<StockMovementRow | null>(null);

  const load = useCallback(async () => {
    if (!storeId) return;
    setBusy(true);
    try {
      const [mov, wh] = await Promise.all([
        listStockMovementsApi(storeId, {
          search: search.trim() || undefined,
          movement_type: typeFilter === 'all' ? undefined : typeFilter,
          warehouse_id: warehouseId === 'all' ? undefined : warehouseId,
          from: from || undefined,
          to: to || undefined,
          performed_by: performedBy.trim() || undefined,
        }),
        listWarehousesApi(storeId).catch(() => ({ data: [] as WarehouseRow[] })),
      ]);
      const data = Array.isArray(mov.data) ? mov.data : [];
      setRows(data);
      setMeta({
        total: mov.meta?.total ?? data.length,
        additions: mov.meta?.additions ?? 0,
        deductions: mov.meta?.deductions ?? 0,
        adjustments: mov.meta?.adjustments ?? 0,
        transfers: mov.meta?.transfers ?? 0,
      });
      setWarehouses(Array.isArray(wh.data) ? wh.data : []);
    } catch {
      setRows([]);
      setMeta({ total: 0, additions: 0, deductions: 0, adjustments: 0, transfers: 0 });
      toast(isAr ? 'تعذر تحميل حركات المخزون' : 'Failed to load stock movements', 'error');
    } finally {
      setBusy(false);
    }
  }, [storeId, search, typeFilter, warehouseId, from, to, performedBy, toast, isAr]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    setPage(1);
  }, [search, typeFilter, warehouseId, from, to, performedBy]);

  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const paged = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return rows.slice(start, start + pageSize);
  }, [rows, safePage, pageSize]);

  const exportCsv = () => {
    if (rows.length === 0) {
      toast(isAr ? 'لا توجد سجلات للتصدير' : 'No records to export', 'info');
      return;
    }
    const headers = isAr
      ? ['المعرف', 'المنتج', 'رمز المنتج', 'النوع', 'التغيير', 'قبل', 'بعد', 'المستودع', 'المرجع', 'بواسطة', 'التاريخ']
      : ['ID', 'Product', 'SKU', 'Type', 'Changed', 'Before', 'After', 'Warehouse', 'Reference', 'By', 'Date'];
    const lines = [
      headers.join(','),
      ...rows.map((r) =>
        [
          r.id,
          `"${movementProductLabel(r, products, locale).replace(/"/g, '""')}"`,
          `"${(r.product_sku || '').replace(/"/g, '""')}"`,
          `"${typeLabel(String(r.movement_type), isAr)}"`,
          r.quantity_changed,
          r.quantity_before,
          r.quantity_after,
          `"${(r.warehouse_name || '').replace(/"/g, '""')}"`,
          `"${(r.reference || '').replace(/"/g, '""')}"`,
          `"${performedByLabel(r.performed_by, isAr).replace(/"/g, '""')}"`,
          `"${(r.created_at || '').replace(/"/g, '""')}"`,
        ].join(','),
      ),
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `stock-movements-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4" data-inventory-module="c5">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-black text-[color:var(--text)] flex items-center gap-2">
            <History className="w-5 h-5" style={{ color: 'var(--accent)' }} />
            {isAr ? 'حركات المخزون' : 'Stock Movements'}
          </h2>
          <p className="text-xs text-[color:var(--muted)] mt-1">
            {isAr
              ? 'تتبع كل العمليات والتغييرات على كميات المنتجات عبر المستودعات'
              : 'Track all operations and changes affecting product quantities across warehouses'}
          </p>
        </div>
        <button
          type="button"
          onClick={exportCsv}
          className="px-3.5 py-2 rounded-xl text-xs font-bold border border-[color:var(--border)] bg-[color:var(--surface)] flex items-center gap-2 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          {isAr ? 'تصدير السجل' : 'Export Movement History'}
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          { label: isAr ? 'إجمالي العمليات' : 'Total Operations', value: meta.total },
          { label: isAr ? 'إضافات' : 'Stock Additions', value: meta.additions },
          { label: isAr ? 'خصومات' : 'Stock Deductions', value: meta.deductions },
          { label: isAr ? 'تعديلات' : 'Stock Adjustments', value: meta.adjustments },
          { label: isAr ? 'عمليات نقل' : 'Stock Transfers', value: meta.transfers },
        ].map((c) => (
          <div key={c.label} className="u-card p-4 rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)]">
            <span className="text-[11px] font-bold text-[color:var(--muted)] block">{c.label}</span>
            <span className="text-xl font-black text-[color:var(--text)] mt-1 block">{c.value.toLocaleString()}</span>
          </div>
        ))}
      </div>

      <div className="p-4 rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)] grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[color:var(--muted)] absolute start-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isAr ? 'بحث بالاسم أو رمز المنتج...' : 'Search by product name or SKU...'}
            className="w-full ps-9 pe-3 py-2 text-xs rounded-xl border border-[color:var(--border)] outline-none focus:ring-2"
            style={{ ['--tw-ring-color' as string]: 'var(--accent)' }}
          />
        </div>
        <select
          value={warehouseId}
          onChange={(e) => setWarehouseId(e.target.value)}
          className="px-3 py-2 text-xs rounded-xl border border-[color:var(--border)] bg-[color:var(--surface)] cursor-pointer"
        >
          <option value="all">{isAr ? 'كل المستودعات' : 'All Warehouses'}</option>
          {warehouses.map((w) => (
            <option key={w.id} value={w.id}>
              {isAr && w.name_ar ? w.name_ar : w.name}
            </option>
          ))}
        </select>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="px-3 py-2 text-xs rounded-xl border border-[color:var(--border)] bg-[color:var(--surface)] cursor-pointer"
        >
          <option value="all">{isAr ? 'كل الأنواع' : 'All Types'}</option>
          <option value="addition">{isAr ? 'إضافة مخزون' : 'Stock Addition'}</option>
          <option value="deduction">{isAr ? 'خصم مخزون' : 'Stock Deduction'}</option>
          <option value="transfer">{isAr ? 'نقل مخزون' : 'Stock Transfer'}</option>
          <option value="adjustment">{isAr ? 'تعديل مخزون' : 'Stock Adjustment'}</option>
          <option value="reserved">{isAr ? 'محجوز للطلب' : 'Reserved for Order'}</option>
          <option value="fulfilled">{isAr ? 'تنفيذ الطلب' : 'Fulfilled for Order'}</option>
          <option value="return">{isAr ? 'مرتجع عميل' : 'Customer Return'}</option>
        </select>
        <input
          type="date"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
          className="px-3 py-2 text-xs rounded-xl border border-[color:var(--border)] bg-[color:var(--surface)]"
          aria-label={isAr ? 'من تاريخ' : 'From date'}
        />
        <input
          type="date"
          value={to}
          onChange={(e) => setTo(e.target.value)}
          className="px-3 py-2 text-xs rounded-xl border border-[color:var(--border)] bg-[color:var(--surface)]"
          aria-label={isAr ? 'إلى تاريخ' : 'To date'}
        />
        <input
          value={performedBy}
          onChange={(e) => setPerformedBy(e.target.value)}
          placeholder={isAr ? 'نفّذ بواسطة...' : 'Performed by...'}
          className="px-3 py-2 text-xs rounded-xl border border-[color:var(--border)] md:col-span-2 xl:col-span-5"
        />
      </div>

      <div className="rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)] overflow-hidden" data-inventory-movements-table="1">
        {/* Fit admin width — no horizontal scroll; wrap long text to 2 lines */}
        <div className="w-full overflow-x-hidden">
          <table className="w-full max-w-full text-xs table-fixed">
            <colgroup>
              <col style={{ width: '15%' }} />
              <col style={{ width: '18%' }} />
              <col style={{ width: '11%' }} />
              <col style={{ width: '11%' }} />
              <col style={{ width: '6%' }} />
              <col style={{ width: '6%' }} />
              <col style={{ width: '6%' }} />
              <col style={{ width: '8%' }} />
              <col style={{ width: '11%' }} />
              <col style={{ width: '8%' }} />
            </colgroup>
            <thead className="border-b border-[color:var(--border)] text-[color:var(--muted)] font-bold uppercase">
              <tr>
                <th className="u-inv-th text-start">{isAr ? 'المعرف' : 'ID'}</th>
                <th className="u-inv-th text-start">{isAr ? 'المنتج' : 'Product'}</th>
                <th className="u-inv-th text-start">{isAr ? 'الرمز' : 'SKU'}</th>
                <th className="u-inv-th text-start">{isAr ? 'النوع' : 'Type'}</th>
                <th className="u-inv-th text-center">{isAr ? 'التغيير' : 'Chg'}</th>
                <th className="u-inv-th text-center">{isAr ? 'قبل' : 'Before'}</th>
                <th className="u-inv-th text-center">{isAr ? 'بعد' : 'After'}</th>
                <th className="u-inv-th text-start">{isAr ? 'بواسطة' : 'By'}</th>
                <th className="u-inv-th text-start">{isAr ? 'التاريخ' : 'Date'}</th>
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
                    {isAr ? 'لا توجد حركات مخزون — في انتظار البيانات' : 'No inventory movements — Waiting for Data'}
                  </td>
                </tr>
              ) : (
                paged.map((r) => {
                  const productLabel = movementProductLabel(r, products, locale);
                  const typeText = typeLabel(String(r.movement_type), isAr);
                  const dt = splitDateTime(r.created_at);
                  return (
                  <tr key={r.id}>
                    <td className="u-inv-td align-middle" title={r.id}>
                      <span className="u-inv-wrap font-mono text-[color:var(--text)]">{r.id}</span>
                    </td>
                    <td className="u-inv-td align-middle text-start font-bold text-[color:var(--text)]">
                      <span dir="auto" className="u-inv-wrap" title={productLabel}>
                        {productLabel}
                      </span>
                    </td>
                    <td className="u-inv-td align-middle font-mono text-[color:var(--muted)]" title={r.product_sku || undefined}>
                      <span className="u-inv-wrap">{r.product_sku || '—'}</span>
                    </td>
                    <td className="u-inv-td align-middle" title={typeText}>
                      <span className="u-inv-wrap">{typeText}</span>
                    </td>
                    <td className="u-inv-td align-middle text-center font-black whitespace-nowrap">
                      {r.quantity_changed > 0 ? `+${r.quantity_changed}` : r.quantity_changed}
                    </td>
                    <td className="u-inv-td align-middle text-center whitespace-nowrap">{r.quantity_before}</td>
                    <td className="u-inv-td align-middle text-center whitespace-nowrap">{r.quantity_after}</td>
                    <td className="u-inv-td align-middle">
                      <span className="u-inv-wrap">{performedByLabel(r.performed_by, isAr)}</span>
                    </td>
                    <td className="u-inv-td align-middle" title={r.created_at || undefined}>
                      {dt ? (
                        <span className="u-inv-wrap leading-tight">
                          <span className="block">{dt.date}</span>
                          {dt.time ? <span className="block text-[color:var(--muted)]">{dt.time}</span> : null}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="u-inv-td align-middle text-center">
                      <div className="flex items-center justify-center">
                        <button
                          type="button"
                          onClick={() => setDetail(r)}
                          className="w-7 h-7 rounded-lg border border-[color:var(--border)] inline-flex items-center justify-center cursor-pointer"
                          title={isAr ? 'تفاصيل العملية' : 'View Transaction Details'}
                        >
                          <Eye className="w-3.5 h-3.5" />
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
          totalCount={rows.length}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          isAr={isAr}
          itemLabel={isAr ? 'حركة مخزون' : 'movements'}
          pageSizeOptions={[10, 25, 50, 100]}
        />
      </div>

      <GlobalModal
        isOpen={Boolean(detail)}
        onClose={() => setDetail(null)}
        aria-label={isAr ? 'تفاصيل حركة المخزون' : 'Stock movement details'}
        contentClassName="w-[min(480px,94vw)] rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)] p-4 shadow-xl"
      >
        {detail && (
          <div className="space-y-2 text-xs">
            <h3 className="text-sm font-black text-[color:var(--text)]">
              {isAr ? 'تفاصيل العملية' : 'Transaction Details'}
            </h3>
            {(
              [
                [isAr ? 'المعرف' : 'ID', detail.id],
                [isAr ? 'المنتج' : 'Product', movementProductLabel(detail, products, locale)],
                [isAr ? 'رمز المنتج' : 'SKU', detail.product_sku || '—'],
                [isAr ? 'النوع' : 'Type', typeLabel(String(detail.movement_type), isAr)],
                [isAr ? 'التغيير' : 'Changed', String(detail.quantity_changed)],
                [isAr ? 'قبل' : 'Before', String(detail.quantity_before)],
                [isAr ? 'بعد' : 'After', String(detail.quantity_after)],
                [isAr ? 'المستودع' : 'Warehouse', detail.warehouse_name || '—'],
                [isAr ? 'المرجع' : 'Reference', detail.reference || '—'],
                [isAr ? 'بواسطة' : 'Performed By', performedByLabel(detail.performed_by, isAr)],
                [isAr ? 'التاريخ' : 'Date', detail.created_at || '—'],
                [isAr ? 'ملاحظات' : 'Notes', detail.notes || '—'],
              ] as const
            ).map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3 border-b border-[color:var(--border)] py-1.5">
                <span className="text-[color:var(--muted)] font-bold shrink-0">{k}</span>
                <span dir="auto" className="text-[color:var(--text)] text-end break-words min-w-0">
                  {v}
                </span>
              </div>
            ))}
            <div className="flex justify-end pt-2">
              <button type="button" onClick={() => setDetail(null)} className="unity-btn-primary px-4 py-2 rounded-xl text-xs font-bold cursor-pointer">
                {isAr ? 'إغلاق' : 'Close'}
              </button>
            </div>
          </div>
        )}
      </GlobalModal>
    </div>
  );
};
