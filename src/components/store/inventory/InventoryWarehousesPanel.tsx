import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Warehouse,
  Plus,
  Search,
  Download,
  Eye,
  Pencil,
  Archive,
  ArrowLeft,
  Package,
  MapPin,
  Globe,
  Building2,
  Hash,
  User,
  Phone,
  Mail,
  NotebookPen,
  X,
} from 'lucide-react';
import { usePrefs } from '../../../i18n/PrefsContext';
import { useToast } from '../../common/ToastProvider';
import { GlobalModal } from '../../common/GlobalModal';
import { autoBilingualPair } from '../../../i18n/autoBilingual';
import {
  archiveWarehouseApi,
  createWarehouseApi,
  listWarehousesApi,
  updateWarehouseApi,
  warehouseDisplayName,
  WAREHOUSE_NAME_PAIRS,
  type WarehouseRow,
  type WarehouseWritePayload,
} from '../../../services/inventoryWarehousesApi';

type DetailTab = 'overview' | 'inventory' | 'movements' | 'transfers' | 'settings';

const INPUT_CLASS =
  'w-full min-h-[40px] px-3 py-2.5 text-xs rounded-xl border border-[color:var(--border)] bg-[color:var(--surface)] text-[color:var(--text)] outline-none focus:ring-2 focus:border-[color:var(--accent)] transition-shadow';
const LABEL_CLASS = 'text-[11px] font-bold text-[color:var(--muted)] inline-flex items-center gap-1.5';

const EMPTY_FORM: WarehouseWritePayload = {
  name: '',
  name_ar: '',
  code: '',
  warehouse_type: 'main',
  country: 'SA',
  city: '',
  address: '',
  postal_code: '',
  contact_name: '',
  phone: '',
  email: '',
  manager_name: '',
  storage_capacity: 0,
  notes: '',
  status: 'active',
};

/** Tiny KSA flag mark (emoji) — value stays ISO `SA` in API. */
function KsaFlagMark({ className = '' }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center justify-center leading-none select-none ${className}`}
      aria-hidden
      title="KSA"
    >
      🇸🇦
    </span>
  );
}

function locName(row: WarehouseRow, isAr: boolean): string {
  return warehouseDisplayName(row, isAr);
}

function statusLabel(status: string, isAr: boolean): string {
  const s = status.toLowerCase();
  if (s === 'active') return isAr ? 'نشط' : 'Active';
  if (s === 'inactive') return isAr ? 'غير نشط' : 'Inactive';
  if (s === 'archived') return isAr ? 'مؤرشف' : 'Archived';
  return status || '—';
}

export const InventoryWarehousesPanel: React.FC<{
  storeId: string;
  initialWarehouseId?: string | null;
  onWarehouseCount?: (n: number) => void;
}> = ({ storeId, initialWarehouseId = null, onWarehouseCount }) => {
  const { locale } = usePrefs();
  const { toast } = useToast();
  const isAr = locale === 'ar';

  const [rows, setRows] = useState<WarehouseRow[]>([]);
  const [meta, setMeta] = useState({ total: 0, active: 0, total_stored_products: 0, total_storage_capacity: 0 });
  const [busy, setBusy] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [detailId, setDetailId] = useState<string | null>(initialWarehouseId);
  const [detailTab, setDetailTab] = useState<DetailTab>('overview');
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<WarehouseWritePayload>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!storeId) return;
    setBusy(true);
    try {
      const res = await listWarehousesApi(storeId, {
        search: search.trim() || undefined,
        status: statusFilter === 'all' ? undefined : statusFilter,
      });
      const data = Array.isArray(res.data) ? res.data : [];
      setRows(data);
      setMeta({
        total: res.meta?.total ?? data.length,
        active: res.meta?.active ?? data.filter((r) => r.status === 'active').length,
        total_stored_products: res.meta?.total_stored_products ?? 0,
        total_storage_capacity: res.meta?.total_storage_capacity ?? 0,
      });
      onWarehouseCount?.(data.filter((r) => r.status !== 'archived').length);
    } catch {
      setRows([]);
      setMeta({ total: 0, active: 0, total_stored_products: 0, total_storage_capacity: 0 });
      onWarehouseCount?.(0);
      toast(isAr ? 'تعذر تحميل المستودعات' : 'Failed to load warehouses', 'error');
    } finally {
      setBusy(false);
    }
  }, [storeId, search, statusFilter, onWarehouseCount, toast, isAr]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (initialWarehouseId) setDetailId(initialWarehouseId);
  }, [initialWarehouseId]);

  const selected = useMemo(() => rows.find((r) => r.id === detailId) || null, [rows, detailId]);

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM });
    setFormOpen(true);
  };

  const openEdit = (row: WarehouseRow) => {
    setEditingId(row.id);
    setForm({
      name: row.name || '',
      name_ar: row.name_ar || '',
      code: row.code || '',
      warehouse_type: row.warehouse_type || 'main',
      country: row.country || 'SA',
      city: row.city || '',
      address: row.address || '',
      postal_code: row.postal_code || '',
      contact_name: row.contact_name || '',
      phone: row.phone || '',
      email: row.email || '',
      manager_name: row.manager_name || '',
      storage_capacity: row.storage_capacity || 0,
      notes: row.notes || '',
      status: (row.status as WarehouseWritePayload['status']) || 'active',
    });
    setFormOpen(true);
  };

  const saveForm = async () => {
    if (!form.name.trim()) {
      toast(isAr ? 'اسم المستودع مطلوب' : 'Warehouse name is required', 'error');
      return;
    }
    setSaving(true);
    const payload: WarehouseWritePayload = { ...form, country: 'SA' };
    try {
      if (editingId) {
        await updateWarehouseApi(storeId, editingId, payload);
        toast(isAr ? 'تم تحديث المستودع' : 'Warehouse updated', 'success');
      } else {
        await createWarehouseApi(storeId, payload);
        toast(isAr ? 'تم إضافة المستودع' : 'Warehouse created', 'success');
      }
      setFormOpen(false);
      await load();
    } catch {
      toast(isAr ? 'فشل حفظ المستودع' : 'Failed to save warehouse', 'error');
    } finally {
      setSaving(false);
    }
  };

  const doArchive = async (row: WarehouseRow) => {
    try {
      await archiveWarehouseApi(storeId, row.id);
      toast(isAr ? 'تم أرشفة المستودع' : 'Warehouse archived', 'success');
      if (detailId === row.id) setDetailId(null);
      await load();
    } catch {
      toast(isAr ? 'فشل أرشفة المستودع' : 'Failed to archive warehouse', 'error');
    }
  };

  const exportCsv = () => {
    if (rows.length === 0) {
      toast(isAr ? 'لا توجد سجلات للتصدير' : 'No records to export', 'info');
      return;
    }
    const headers = isAr
      ? ['الاسم', 'الرمز', 'المدينة', 'المدير', 'السعة', 'الحالة']
      : ['Name', 'Code', 'City', 'Manager', 'Capacity', 'Status'];
    const lines = [
      headers.join(','),
      ...rows.map((r) =>
        [
          `"${locName(r, isAr).replace(/"/g, '""')}"`,
          `"${(r.code || '').replace(/"/g, '""')}"`,
          `"${(r.city || '').replace(/"/g, '""')}"`,
          `"${(r.manager_name || '').replace(/"/g, '""')}"`,
          String(r.storage_capacity || 0),
          `"${statusLabel(String(r.status), isAr)}"`,
        ].join(','),
      ),
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `warehouses-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const setField = (key: keyof WarehouseWritePayload, value: string | number) => {
    setForm((p) => ({ ...p, [key]: value }));
  };

  const field = (
    label: string,
    key: keyof WarehouseWritePayload,
    opts?: {
      type?: string;
      multiline?: boolean;
      icon?: React.ReactNode;
      placeholder?: string;
      className?: string;
    },
  ) => (
    <label className={`block space-y-1.5 min-w-0 ${opts?.className || ''}`}>
      <span className={LABEL_CLASS}>
        {opts?.icon}
        {label}
      </span>
      {opts?.multiline ? (
        <textarea
          value={String(form[key] ?? '')}
          onChange={(e) => setField(key, e.target.value)}
          rows={3}
          placeholder={opts.placeholder}
          className={`${INPUT_CLASS} resize-y min-h-[88px]`}
          style={{ ['--tw-ring-color' as string]: 'var(--accent)' }}
        />
      ) : (
        <input
          type={opts?.type || 'text'}
          value={String(form[key] ?? '')}
          onChange={(e) =>
            setField(key, opts?.type === 'number' ? Number(e.target.value || 0) : e.target.value)
          }
          placeholder={opts?.placeholder}
          className={INPUT_CLASS}
          style={{ ['--tw-ring-color' as string]: 'var(--accent)' }}
        />
      )}
    </label>
  );

  const warehouseTypeOptions = [
    { value: 'main', label: isAr ? 'رئيسي' : 'Main' },
    { value: 'branch', label: isAr ? 'فرع' : 'Branch' },
    { value: 'returns', label: isAr ? 'مرتجعات' : 'Returns' },
    { value: 'fulfillment', label: isAr ? 'تنفيذ الطلبات' : 'Fulfillment' },
  ];

  const renderWarehouseForm = () => (
    <>
      <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3 border-b border-[color:var(--border)]">
        <div className="min-w-0">
          <h3 className="text-sm font-black text-[color:var(--text)] flex items-center gap-2">
            <span
              className="inline-flex w-8 h-8 rounded-xl items-center justify-center shrink-0"
              style={{ background: 'color-mix(in srgb, var(--accent) 14%, transparent)', color: 'var(--accent)' }}
            >
              <Warehouse className="w-4 h-4" />
            </span>
            {editingId ? (isAr ? 'تعديل المستودع' : 'Edit Warehouse') : isAr ? 'إضافة مستودع' : 'Add Warehouse'}
          </h3>
          <p className="text-[11px] text-[color:var(--muted)] mt-1 ps-10">
            {isAr ? 'بيانات الموقع والتخزين لهذا المتجر فقط' : 'Location & storage details for this store only'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setFormOpen(false)}
          className="w-8 h-8 rounded-xl border border-[color:var(--border)] inline-flex items-center justify-center cursor-pointer shrink-0 text-[color:var(--muted)] hover:text-[color:var(--text)]"
          aria-label={isAr ? 'إغلاق' : 'Close'}
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-3.5 px-5 py-4 max-h-[min(62vh,520px)] overflow-y-auto">
        <label className="block space-y-1.5 min-w-0 sm:col-span-2">
          <span className={LABEL_CLASS}>
            <Building2 className="w-3 h-3" style={{ color: 'var(--accent)' }} />
            {isAr ? 'اسم المستودع' : 'Warehouse Name'}
          </span>
          <input
            value={isAr ? form.name_ar || form.name || '' : form.name || form.name_ar || ''}
            onChange={(e) => {
              const pair = autoBilingualPair(e.target.value, WAREHOUSE_NAME_PAIRS);
              setForm((p) => ({ ...p, name: pair.en, name_ar: pair.ar }));
            }}
            placeholder={isAr ? 'مثال: المستودع الرئيسي' : 'e.g. Main Warehouse'}
            className={INPUT_CLASS}
            style={{ ['--tw-ring-color' as string]: 'var(--accent)' }}
            dir="auto"
          />
          <span className="text-[10px] text-[color:var(--muted)]">
            {isAr
              ? 'حقل واحد — يُحفظ الاسم بالإنجليزية والعربية تلقائياً'
              : 'One field — English and Arabic names are saved automatically'}
          </span>
        </label>
        {field(isAr ? 'رمز المستودع' : 'Warehouse Code', 'code', {
          icon: <Hash className="w-3 h-3" style={{ color: 'var(--accent)' }} />,
          placeholder: 'WH-001',
        })}

        <label className="block space-y-1.5 min-w-0">
          <span className={LABEL_CLASS}>
            <Building2 className="w-3 h-3" style={{ color: 'var(--accent)' }} />
            {isAr ? 'نوع المستودع' : 'Warehouse Type'}
          </span>
          <select
            value={String(form.warehouse_type || 'main')}
            onChange={(e) => setField('warehouse_type', e.target.value)}
            className={`${INPUT_CLASS} cursor-pointer`}
            style={{ ['--tw-ring-color' as string]: 'var(--accent)' }}
          >
            {warehouseTypeOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        {/* Country — KSA flag + globe (API value stays SA) */}
        <label className="block space-y-1.5 min-w-0">
          <span className={LABEL_CLASS}>
            <Globe className="w-3 h-3" style={{ color: 'var(--accent)' }} />
            {isAr ? 'الدولة' : 'Country'}
          </span>
          <div
            className={`${INPUT_CLASS} flex items-center gap-2.5 cursor-default`}
            style={{ ['--tw-ring-color' as string]: 'var(--accent)' }}
          >
            <KsaFlagMark className="text-base shrink-0" />
            <span className="font-bold text-[color:var(--text)] truncate">
              {isAr ? 'المملكة العربية السعودية' : 'Saudi Arabia'}
            </span>
            <span className="ms-auto text-[10px] font-bold uppercase tracking-wide text-[color:var(--muted)] shrink-0">
              KSA
            </span>
          </div>
        </label>

        {field(isAr ? 'المدينة' : 'City', 'city', {
          icon: <MapPin className="w-3 h-3" style={{ color: 'var(--accent)' }} />,
          placeholder: isAr ? 'مكة المكرمة' : 'Makkah',
        })}

        {/* Address full-width — postal on own row for modern alignment */}
        {field(isAr ? 'العنوان' : 'Address', 'address', {
          multiline: true,
          className: 'sm:col-span-2',
          icon: <MapPin className="w-3 h-3" style={{ color: 'var(--accent)' }} />,
          placeholder: isAr ? 'الشارع، الحي، المعلم' : 'Street, district, landmark',
        })}

        {field(isAr ? 'الرمز البريدي' : 'Postal Code', 'postal_code', {
          icon: <Hash className="w-3 h-3" style={{ color: 'var(--accent)' }} />,
          placeholder: '24231',
        })}
        {field(isAr ? 'اسم جهة الاتصال' : 'Contact Person', 'contact_name', {
          icon: <User className="w-3 h-3" style={{ color: 'var(--accent)' }} />,
        })}

        <label className="block space-y-1.5 min-w-0">
          <span className={LABEL_CLASS}>
            <Phone className="w-3 h-3" style={{ color: 'var(--accent)' }} />
            {isAr ? 'رقم الجوال' : 'Phone'}
          </span>
          <div className="relative">
            <span className="absolute start-3 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 pointer-events-none">
              <KsaFlagMark className="text-sm" />
              <span className="text-[10px] font-bold text-[color:var(--muted)]">+966</span>
            </span>
            <input
              type="tel"
              value={String(form.phone ?? '')}
              onChange={(e) => setField('phone', e.target.value)}
              placeholder="5xxxxxxxx"
              className={`${INPUT_CLASS} ps-[4.75rem]`}
              style={{ ['--tw-ring-color' as string]: 'var(--accent)' }}
            />
          </div>
        </label>

        {field(isAr ? 'البريد الإلكتروني' : 'Email', 'email', {
          type: 'email',
          icon: <Mail className="w-3 h-3" style={{ color: 'var(--accent)' }} />,
        })}
        {field(isAr ? 'مدير المستودع' : 'Warehouse Manager', 'manager_name', {
          icon: <User className="w-3 h-3" style={{ color: 'var(--accent)' }} />,
        })}
        {field(isAr ? 'سعة التخزين' : 'Storage Capacity', 'storage_capacity', {
          type: 'number',
          icon: <Package className="w-3 h-3" style={{ color: 'var(--accent)' }} />,
        })}

        <label className="block space-y-1.5 min-w-0">
          <span className={LABEL_CLASS}>{isAr ? 'الحالة' : 'Status'}</span>
          <select
            value={String(form.status || 'active')}
            onChange={(e) => setField('status', e.target.value)}
            className={`${INPUT_CLASS} cursor-pointer`}
            style={{ ['--tw-ring-color' as string]: 'var(--accent)' }}
          >
            <option value="active">{isAr ? 'نشط' : 'Active'}</option>
            <option value="inactive">{isAr ? 'غير نشط' : 'Inactive'}</option>
            <option value="archived">{isAr ? 'مؤرشف' : 'Archived'}</option>
          </select>
        </label>

        {field(isAr ? 'ملاحظات' : 'Notes', 'notes', {
          multiline: true,
          className: 'sm:col-span-2',
          icon: <NotebookPen className="w-3 h-3" style={{ color: 'var(--accent)' }} />,
        })}
      </div>

      <div className="flex flex-row flex-wrap justify-end gap-2 px-5 py-4 border-t border-[color:var(--border)] shrink-0">
        <button
          type="button"
          onClick={() => setFormOpen(false)}
          className="px-4 py-2.5 text-xs font-bold rounded-xl border border-[color:var(--border)] bg-[color:var(--surface)] cursor-pointer shrink-0 whitespace-nowrap"
        >
          {isAr ? 'إلغاء' : 'Cancel'}
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={() => void saveForm()}
          className="unity-btn-primary px-5 py-2.5 text-xs font-bold rounded-xl cursor-pointer shrink-0 whitespace-nowrap"
          aria-busy={saving}
        >
          {saving ? (isAr ? 'جاري الحفظ…' : 'Saving…') : isAr ? 'حفظ' : 'Save'}
        </button>
      </div>
    </>
  );

  const formModalShell = (
    <GlobalModal
      isOpen={formOpen}
      onClose={() => setFormOpen(false)}
      aria-label={editingId ? (isAr ? 'تعديل المستودع' : 'Edit Warehouse') : isAr ? 'إضافة مستودع' : 'Add Warehouse'}
      contentClassName="w-[min(600px,94vw)] rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)] p-0 shadow-xl overflow-hidden"
    >
      {renderWarehouseForm()}
    </GlobalModal>
  );

  if (selected) {
    const tabs: Array<{ id: DetailTab; label: string }> = [
      { id: 'overview', label: isAr ? 'نظرة عامة' : 'Overview' },
      { id: 'inventory', label: isAr ? 'المخزون' : 'Inventory' },
      { id: 'movements', label: isAr ? 'حركات المخزون' : 'Stock Movements' },
      { id: 'transfers', label: isAr ? 'عمليات النقل' : 'Transfers' },
      { id: 'settings', label: isAr ? 'إعدادات المستودع' : 'Warehouse Settings' },
    ];
    return (
      <div className="space-y-4" data-inventory-module="c4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setDetailId(null)}
            className="text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            style={{ color: 'var(--accent)' }}
          >
            <ArrowLeft className="w-3.5 h-3.5 rtl:rotate-180" />
            {isAr ? 'العودة للمستودعات' : 'Back to Warehouses'}
          </button>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => openEdit(selected)}
              className="px-3 py-2 rounded-xl text-xs font-bold border border-[color:var(--border)] cursor-pointer flex items-center gap-1.5"
            >
              <Pencil className="w-3.5 h-3.5" />
              {isAr ? 'تعديل' : 'Edit'}
            </button>
            <button
              type="button"
              onClick={() => void doArchive(selected)}
              className="px-3 py-2 rounded-xl text-xs font-bold border border-[color:var(--border)] cursor-pointer flex items-center gap-1.5 text-rose-600"
            >
              <Archive className="w-3.5 h-3.5" />
              {isAr ? 'أرشفة' : 'Archive'}
            </button>
          </div>
        </div>

        <div className="u-card p-4 rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)]">
          <h2 className="text-lg font-black text-[color:var(--text)]">{locName(selected, isAr)}</h2>
          <p className="text-xs text-[color:var(--muted)] mt-1 flex flex-wrap gap-x-4 gap-y-1">
            <span>
              {isAr ? 'الرمز' : 'Code'}: {selected.code || '—'}
            </span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3 h-3" />
              {(selected.country === 'SA' || !selected.country) && <KsaFlagMark className="text-sm" />}
              {[selected.city, selected.country === 'SA' || !selected.country ? (isAr ? 'السعودية' : 'KSA') : selected.country]
                .filter(Boolean)
                .join(', ') || '—'}
            </span>
            <span>
              {isAr ? 'المدير' : 'Manager'}: {selected.manager_name || '—'}
            </span>
            <span>{statusLabel(String(selected.status), isAr)}</span>
          </p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { label: isAr ? 'إجمالي المنتجات' : 'Total Products', value: selected.products_count ?? 0 },
            { label: isAr ? 'إجمالي الكمية' : 'Total Stock Quantity', value: selected.stock_quantity ?? 0 },
            { label: isAr ? 'كميات محجوزة' : 'Reserved Quantities', value: 0 },
            { label: isAr ? 'مخزون منخفض' : 'Low Stock Products', value: 0 },
          ].map((c) => (
            <div
              key={c.label}
              className="u-card p-4 rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)]"
            >
              <span className="text-[11px] font-bold text-[color:var(--muted)] block">{c.label}</span>
              <span className="text-xl font-black text-[color:var(--text)] mt-1 block">{c.value}</span>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-1.5 p-1 rounded-xl border border-[color:var(--border)] bg-[color:var(--surface)] w-fit">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setDetailTab(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                detailTab === t.id ? 'text-white' : 'text-[color:var(--muted)]'
              }`}
              style={detailTab === t.id ? { background: 'var(--portal-cta)' } : undefined}
            >
              {t.label}
            </button>
          ))}
        </div>

        {detailTab === 'overview' && (
          <div className="u-card p-4 rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)] grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div>
              <span className="text-[color:var(--muted)] font-bold">{isAr ? 'معلومات الاتصال' : 'Contact'}</span>
              <p className="mt-1 text-[color:var(--text)]">
                {selected.contact_name || '—'}
                <br />
                {selected.phone || '—'}
                <br />
                {selected.email || '—'}
              </p>
            </div>
            <div>
              <span className="text-[color:var(--muted)] font-bold">{isAr ? 'العنوان' : 'Address'}</span>
              <p className="mt-1 text-[color:var(--text)] whitespace-pre-wrap">{selected.address || '—'}</p>
            </div>
            <div className="md:col-span-2">
              <span className="text-[color:var(--muted)] font-bold">{isAr ? 'ملاحظات' : 'Notes'}</span>
              <p className="mt-1 text-[color:var(--text)]">{selected.notes || (isAr ? 'لا توجد ملاحظات' : 'No notes')}</p>
            </div>
          </div>
        )}

        {detailTab === 'inventory' && (
          <div className="u-card py-12 text-center text-xs text-[color:var(--muted)] rounded-2xl border border-[color:var(--border)]">
            {isAr ? 'لا توجد منتجات مربوطة بهذا المستودع بعد' : 'No products linked to this warehouse yet'}
          </div>
        )}

        {(detailTab === 'movements' || detailTab === 'transfers') && (
          <div className="u-card py-12 text-center text-xs text-[color:var(--muted)] rounded-2xl border border-[color:var(--border)]">
            {isAr ? 'في انتظار البيانات' : 'Waiting for Data'}
          </div>
        )}

        {detailTab === 'settings' && (
          <div className="u-card p-4 rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)] space-y-3">
            <p className="text-xs text-[color:var(--muted)]">
              {isAr ? 'عدّل بيانات المستودع من زر التعديل أعلاه.' : 'Edit warehouse fields via the Edit button above.'}
            </p>
            <button type="button" onClick={() => openEdit(selected)} className="unity-btn-primary px-4 py-2 rounded-xl text-xs font-bold cursor-pointer">
              {isAr ? 'فتح نموذج التعديل' : 'Open edit form'}
            </button>
          </div>
        )}

        {formModalShell}
      </div>
    );
  }

  return (
    <div className="space-y-4" data-inventory-module="c3">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-black text-[color:var(--text)] flex items-center gap-2">
            <Warehouse className="w-5 h-5" style={{ color: 'var(--accent)' }} />
            {isAr ? 'المستودعات' : 'Warehouses'}
          </h2>
          <p className="text-xs text-[color:var(--muted)] mt-1">
            {isAr
              ? 'إدارة مواقع التخزين ومتابعة المنتجات والكميات في كل مستودع'
              : 'Manage storage locations and monitor products and quantities in each warehouse'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={openCreate} className="unity-btn-primary px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer">
            <Plus className="w-3.5 h-3.5" />
            {isAr ? 'إضافة مستودع' : 'Add Warehouse'}
          </button>
          <button
            type="button"
            onClick={exportCsv}
            className="px-3.5 py-2 rounded-xl text-xs font-bold border border-[color:var(--border)] bg-[color:var(--surface)] flex items-center gap-2 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            {isAr ? 'تصدير القائمة' : 'Export Warehouse List'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: isAr ? 'إجمالي المستودعات' : 'Total Warehouses', value: meta.total },
          { label: isAr ? 'مستودعات نشطة' : 'Active Warehouses', value: meta.active },
          { label: isAr ? 'منتجات مخزّنة' : 'Total Stored Products', value: meta.total_stored_products },
          { label: isAr ? 'سعة التخزين' : 'Total Storage Capacity', value: meta.total_storage_capacity },
        ].map((c) => (
          <div key={c.label} className="u-card p-4 rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)]">
            <span className="text-[11px] font-bold text-[color:var(--muted)] block">{c.label}</span>
            <span className="text-xl font-black text-[color:var(--text)] mt-1 block">{c.value.toLocaleString()}</span>
          </div>
        ))}
      </div>

      <div className="p-4 rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)] flex flex-col md:flex-row gap-3">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-[color:var(--muted)] absolute start-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isAr ? 'بحث في المستودعات...' : 'Search warehouses...'}
            className="w-full ps-9 pe-4 py-2 text-xs rounded-xl border border-[color:var(--border)] outline-none focus:ring-2"
            style={{ ['--tw-ring-color' as string]: 'var(--accent)' }}
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-xs rounded-xl border border-[color:var(--border)] bg-[color:var(--surface)] cursor-pointer"
        >
          <option value="all">{isAr ? 'كل الحالات' : 'All Statuses'}</option>
          <option value="active">{isAr ? 'نشط' : 'Active'}</option>
          <option value="inactive">{isAr ? 'غير نشط' : 'Inactive'}</option>
          <option value="archived">{isAr ? 'مؤرشف' : 'Archived'}</option>
        </select>
      </div>

      <div className="rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)] overflow-hidden" data-inventory-table="1">
        <div className="w-full overflow-x-hidden">
          <table className="w-full max-w-full text-xs table-fixed">
            <thead className="border-b border-[color:var(--border)] text-[color:var(--muted)] font-bold uppercase">
              <tr>
                <th className="u-inv-th text-start">{isAr ? 'المستودع' : 'Warehouse'}</th>
                <th className="u-inv-th text-start">{isAr ? 'الرمز' : 'Code'}</th>
                <th className="u-inv-th text-start">{isAr ? 'الموقع' : 'Location'}</th>
                <th className="u-inv-th text-start">{isAr ? 'المدير' : 'Manager'}</th>
                <th className="u-inv-th text-center">{isAr ? 'المنتجات' : 'Products'}</th>
                <th className="u-inv-th text-center">{isAr ? 'الكمية' : 'Stock Qty'}</th>
                <th className="u-inv-th text-center">{isAr ? 'السعة' : 'Capacity'}</th>
                <th className="u-inv-th text-start">{isAr ? 'الحالة' : 'Status'}</th>
                <th className="u-inv-th text-center">{isAr ? 'إجراء' : 'Action'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[color:var(--border)]">
              {busy ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-[color:var(--muted)]">
                    {isAr ? 'جاري التحميل…' : 'Loading…'}
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-[color:var(--muted)]">
                    {isAr ? 'لا توجد مستودعات' : 'No records found'}
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id}>
                    <td className="u-inv-td align-middle font-bold text-[color:var(--text)]">
                      <span dir="auto" className="u-inv-wrap">{locName(row, isAr)}</span>
                    </td>
                    <td className="u-inv-td align-middle font-mono text-[color:var(--muted)]">
                      <span className="block truncate whitespace-nowrap">{row.code || '—'}</span>
                    </td>
                    <td className="u-inv-td align-middle">
                      <span className="u-inv-wrap inline-flex items-center gap-1.5">
                        {(row.country === 'SA' || !row.country) && <KsaFlagMark className="text-sm" />}
                        <span>{[row.city, row.country === 'SA' || !row.country ? (isAr ? 'السعودية' : 'KSA') : row.country].filter(Boolean).join(', ') || '—'}</span>
                      </span>
                    </td>
                    <td className="u-inv-td align-middle">
                      <span className="u-inv-wrap">{row.manager_name || '—'}</span>
                    </td>
                    <td className="u-inv-td align-middle text-center">{row.products_count ?? 0}</td>
                    <td className="u-inv-td align-middle text-center">{row.stock_quantity ?? 0}</td>
                    <td className="u-inv-td align-middle text-center">{row.storage_capacity ?? 0}</td>
                    <td className="u-inv-td align-middle whitespace-nowrap">{statusLabel(String(row.status), isAr)}</td>
                    <td className="u-inv-td align-middle text-center">
                      <div className="inline-flex items-center justify-center gap-0.5 flex-nowrap">
                        <button type="button" className="w-6 h-6 rounded-md border border-[color:var(--border)] inline-flex items-center justify-center cursor-pointer shrink-0" onClick={() => setDetailId(row.id)} title={isAr ? 'التفاصيل' : 'View Details'}>
                          <Eye className="w-3 h-3" />
                        </button>
                        <button type="button" className="w-6 h-6 rounded-md border border-[color:var(--border)] inline-flex items-center justify-center cursor-pointer shrink-0" onClick={() => openEdit(row)} title={isAr ? 'تعديل' : 'Edit'}>
                          <Pencil className="w-3 h-3" />
                        </button>
                        <button type="button" className="w-6 h-6 rounded-md border border-[color:var(--border)] inline-flex items-center justify-center cursor-pointer shrink-0" onClick={() => setDetailId(row.id)} title={isAr ? 'إدارة المخزون' : 'Manage Inventory'}>
                          <Package className="w-3 h-3" />
                        </button>
                        <button type="button" className="w-6 h-6 rounded-md border border-[color:var(--border)] inline-flex items-center justify-center cursor-pointer shrink-0 text-rose-600" onClick={() => void doArchive(row)} title={isAr ? 'أرشفة' : 'Archive'}>
                          <Archive className="w-3 h-3" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {formModalShell}
    </div>
  );
};
