import React, { useCallback, useEffect, useState } from 'react';
import { Settings } from 'lucide-react';
import { usePrefs } from '../../../i18n/PrefsContext';
import { useToast } from '../../common/ToastProvider';
import {
  getInventorySettingsApi,
  listWarehousesApi,
  saveInventorySettingsApi,
  warehouseDisplayName,
  type InventorySettings,
  type WarehouseRow,
} from '../../../services/inventoryWarehousesApi';

type BoolKey = {
  [K in keyof InventorySettings]: InventorySettings[K] extends boolean ? K : never;
}[keyof InventorySettings];

export const InventorySettingsPanel: React.FC<{ storeId: string }> = ({ storeId }) => {
  const { locale } = usePrefs();
  const { toast } = useToast();
  const isAr = locale === 'ar';

  const [settings, setSettings] = useState<InventorySettings | null>(null);
  const [defaults, setDefaults] = useState<InventorySettings | null>(null);
  const [warehouses, setWarehouses] = useState<WarehouseRow[]>([]);
  const [busy, setBusy] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!storeId) return;
    setBusy(true);
    try {
      const [res, wh] = await Promise.all([
        getInventorySettingsApi(storeId),
        listWarehousesApi(storeId).catch(() => ({ data: [] as WarehouseRow[] })),
      ]);
      setSettings(res.data);
      setDefaults(res.defaults || res.data);
      setWarehouses(Array.isArray(wh.data) ? wh.data.filter((w) => w.status !== 'archived') : []);
    } catch {
      setSettings(null);
      toast(isAr ? 'تعذر تحميل إعدادات المخزون' : 'Failed to load inventory settings', 'error');
    } finally {
      setBusy(false);
    }
  }, [storeId, toast, isAr]);

  useEffect(() => {
    void load();
  }, [load]);

  const setBool = (key: BoolKey, value: boolean) => {
    setSettings((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  const setNum = (key: 'reservation_duration_minutes' | 'default_min_stock_level', value: number) => {
    setSettings((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  const save = async () => {
    if (!settings) return;
    setSaving(true);
    try {
      const res = await saveInventorySettingsApi(storeId, settings);
      setSettings(res.data);
      toast(isAr ? 'تم حفظ الإعدادات' : 'Settings saved', 'success');
    } catch {
      toast(isAr ? 'فشل حفظ الإعدادات' : 'Failed to save settings', 'error');
    } finally {
      setSaving(false);
    }
  };

  const restoreDefaults = async () => {
    setSaving(true);
    try {
      const res = await saveInventorySettingsApi(storeId, {}, { restore_defaults: true });
      setSettings(res.data);
      toast(isAr ? 'تمت استعادة الإعدادات الافتراضية' : 'Default settings restored', 'success');
    } catch {
      if (defaults) setSettings(defaults);
      toast(isAr ? 'فشل استعادة الافتراضي' : 'Failed to restore defaults', 'error');
    } finally {
      setSaving(false);
    }
  };

  const toggle = (key: BoolKey, labelAr: string, labelEn: string) => (
    <label className="flex items-center justify-between gap-3 py-2 border-b border-[color:var(--border)] last:border-0 cursor-pointer">
      <span className="text-xs font-bold text-[color:var(--text)]">{isAr ? labelAr : labelEn}</span>
      <input
        type="checkbox"
        checked={Boolean(settings?.[key])}
        onChange={(e) => setBool(key, e.target.checked)}
        className="w-4 h-4 rounded accent-[color:var(--accent)] cursor-pointer"
        style={{ accentColor: 'var(--accent)' }}
      />
    </label>
  );

  const section = (titleAr: string, titleEn: string, children: React.ReactNode) => (
    <div className="u-card p-4 rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)]">
      <h3 className="text-sm font-black text-[color:var(--text)] mb-2">{isAr ? titleAr : titleEn}</h3>
      <div className="space-y-0.5">{children}</div>
    </div>
  );

  if (busy) {
    return (
      <div className="py-16 text-center text-xs text-[color:var(--muted)]" data-inventory-module="c8">
        {isAr ? 'جاري التحميل…' : 'Loading…'}
      </div>
    );
  }

  if (!settings) {
    return (
      <div className="py-16 text-center text-xs text-[color:var(--muted)]" data-inventory-module="c8">
        {isAr ? 'لا توجد إعدادات — في انتظار البيانات' : 'No settings — Waiting for Data'}
      </div>
    );
  }

  return (
    <div className="space-y-4" data-inventory-module="c8">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-black text-[color:var(--text)] flex items-center gap-2">
            <Settings className="w-5 h-5" style={{ color: 'var(--accent)' }} />
            {isAr ? 'إعدادات المخزون والمستودعات' : 'Inventory & Warehouse Settings'}
          </h2>
          <p className="text-xs text-[color:var(--muted)] mt-1">
            {isAr
              ? 'ضبط تتبع المخزون وقواعد الإدارة وعمليات المستودعات والإشعارات'
              : 'Configure inventory tracking, stock rules, warehouse operations, and notifications'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void restoreDefaults()}
            disabled={saving}
            className="px-3.5 py-2 rounded-xl text-xs font-bold border border-[color:var(--border)] cursor-pointer"
          >
            {isAr ? 'استعادة الافتراضي' : 'Restore Default Settings'}
          </button>
          <button
            type="button"
            onClick={() => void save()}
            disabled={saving}
            className="unity-btn-primary px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer"
            aria-busy={saving}
          >
            {saving ? (isAr ? 'جاري الحفظ…' : 'Saving…') : isAr ? 'حفظ التغييرات' : 'Save Changes'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {section('إعدادات عامة', 'General Settings', (
          <>
            {toggle('enable_inventory_tracking', 'تفعيل تتبع المخزون', 'Enable Inventory Tracking')}
            {toggle('enable_multi_warehouse', 'تفعيل تعدد المستودعات', 'Enable Multi-Warehouse Management')}
            {toggle('allow_negative_stock', 'السماح بالمخزون السالب', 'Allow Negative Stock')}
            {toggle('auto_deduct_on_order_confirm', 'خصم تلقائي عند تأكيد الطلب', 'Automatically Deduct Stock When an Order Is Confirmed')}
            {toggle('restore_stock_on_cancel', 'استعادة المخزون عند إلغاء الطلب', 'Restore Stock When an Order Is Cancelled')}
            <label className="block space-y-1 py-2">
              <span className="text-xs font-bold text-[color:var(--muted)]">{isAr ? 'المستودع الافتراضي' : 'Default Warehouse'}</span>
              <select
                value={settings.default_warehouse_id || ''}
                onChange={(e) => setSettings((p) => (p ? { ...p, default_warehouse_id: e.target.value } : p))}
                className="w-full px-3 py-2 text-xs rounded-xl border border-[color:var(--border)] bg-[color:var(--surface)]"
              >
                <option value="">{isAr ? 'غير محدد' : 'Not set'}</option>
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>{warehouseDisplayName(w, isAr)}</option>
                ))}
              </select>
            </label>
          </>
        ))}

        {section('إعدادات حجز المخزون', 'Stock Reservation Settings', (
          <>
            {toggle('enable_stock_reservation', 'تفعيل حجز المخزون', 'Enable Stock Reservation')}
            {toggle('reserve_during_checkout', 'حجز أثناء إتمام الشراء', 'Reserve Stock During Checkout')}
            {toggle('release_reserved_on_cancel', 'تحرير المحجوز عند الإلغاء', 'Release Reserved Stock When an Order Is Cancelled')}
            {toggle('auto_release_expired_reservations', 'تحرير الحجوزات المنتهية تلقائياً', 'Automatically Release Expired Reservations')}
            <label className="block space-y-1 py-2">
              <span className="text-xs font-bold text-[color:var(--muted)]">{isAr ? 'مدة الحجز (دقيقة)' : 'Reservation Duration (minutes)'}</span>
              <input
                type="number"
                min={1}
                value={settings.reservation_duration_minutes}
                onChange={(e) => setNum('reservation_duration_minutes', Math.max(1, Number(e.target.value || 1)))}
                className="w-full px-3 py-2 text-xs rounded-xl border border-[color:var(--border)]"
              />
            </label>
          </>
        ))}

        {section('إشعارات المخزون', 'Inventory Notifications', (
          <>
            {toggle('enable_low_stock_alerts', 'تنبيهات المخزون المنخفض', 'Enable Low Stock Alerts')}
            {toggle('enable_out_of_stock_alerts', 'تنبيهات نفاد المخزون', 'Enable Out of Stock Alerts')}
            {toggle('email_notifications', 'إشعارات البريد الإلكتروني', 'Email Notifications')}
            {toggle('dashboard_notifications', 'إشعارات لوحة التحكم', 'Dashboard Notifications')}
            <label className="block space-y-1 py-2">
              <span className="text-xs font-bold text-[color:var(--muted)]">{isAr ? 'الحد الأدنى الافتراضي للمخزون' : 'Default Minimum Stock Level'}</span>
              <input
                type="number"
                min={0}
                value={settings.default_min_stock_level}
                onChange={(e) => setNum('default_min_stock_level', Math.max(0, Number(e.target.value || 0)))}
                className="w-full px-3 py-2 text-xs rounded-xl border border-[color:var(--border)]"
              />
            </label>
            <label className="block space-y-1 py-2">
              <span className="text-xs font-bold text-[color:var(--muted)]">{isAr ? 'مستلمو الإشعارات' : 'Notification Recipients'}</span>
              <input
                value={settings.notification_recipients || ''}
                onChange={(e) => setSettings((p) => (p ? { ...p, notification_recipients: e.target.value } : p))}
                placeholder={isAr ? 'البريد الإلكتروني مفصول بفاصلة' : 'Comma-separated emails'}
                className="w-full px-3 py-2 text-xs rounded-xl border border-[color:var(--border)]"
              />
            </label>
          </>
        ))}

        {section('إدارة المستودعات', 'Warehouse Management', (
          <>
            {toggle('enable_transfers_between_warehouses', 'تفعيل النقل بين المستودعات', 'Enable Transfers Between Warehouses')}
            {toggle('require_approval_for_transfers', 'طلب موافقة لنقل المخزون', 'Require Approval for Stock Transfers')}
            {toggle('enable_warehouse_manager_assignment', 'تعيين مدير المستودع', 'Enable Warehouse Manager Assignment')}
            {toggle('enable_storage_capacity_tracking', 'تتبع سعة التخزين', 'Enable Storage Capacity Tracking')}
            <label className="block space-y-1 py-2">
              <span className="text-xs font-bold text-[color:var(--muted)]">{isAr ? 'المستودع الافتراضي للمنتجات' : 'Default Warehouse for Products'}</span>
              <select
                value={settings.default_warehouse_for_products || ''}
                onChange={(e) => setSettings((p) => (p ? { ...p, default_warehouse_for_products: e.target.value } : p))}
                className="w-full px-3 py-2 text-xs rounded-xl border border-[color:var(--border)]"
              >
                <option value="">{isAr ? 'غير محدد' : 'Not set'}</option>
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>{warehouseDisplayName(w, isAr)}</option>
                ))}
              </select>
            </label>
          </>
        ))}

        {section('قواعد إدارة المخزون', 'Inventory Management Rules', (
          <>
            {toggle('allow_manual_adjustments', 'السماح بالتعديل اليدوي', 'Allow Manual Stock Adjustments')}
            {toggle('require_adjustment_reason', 'طلب سبب للتعديل', 'Require an Adjustment Reason')}
            {toggle('require_approval_for_adjustments', 'طلب موافقة لتعديلات المخزون', 'Require Approval for Stock Adjustments')}
            {toggle('record_movement_history', 'تسجيل سجل حركات المخزون', 'Record Inventory Movement History')}
            {toggle('enable_barcode_scanning', 'تفعيل مسح الباركود', 'Enable Barcode Scanning')}
            {toggle('enable_bulk_quantity_updates', 'تحديث الكميات بالجملة', 'Enable Bulk Quantity Updates')}
          </>
        ))}

        {section('عرض المخزون في الواجهة', 'Storefront Inventory Display', (
          <>
            {toggle('show_stock_to_customers', 'إظهار الكمية للعملاء', 'Show Stock Quantity to Customers')}
            {toggle('display_low_stock_notifications', 'إظهار تنبيهات المخزون المنخفض', 'Display Low Stock Notifications')}
            {toggle('hide_out_of_stock_products', 'إخفاء المنتجات النافدة', 'Hide Out of Stock Products')}
            {toggle('allow_preorders_oos', 'السماح بالطلب المسبق للمنتجات النافدة', 'Allow Pre-orders for Out of Stock Products')}
            {toggle('enable_notify_when_available', 'زر أعلمني عند التوفر', 'Enable Notify Me When Available Button')}
          </>
        ))}
      </div>
    </div>
  );
};
