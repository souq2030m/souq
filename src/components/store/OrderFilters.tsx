import React from 'react';
import {
  Calendar,
  CreditCard,
  Truck,
  RotateCcw,
  SlidersHorizontal,
  Globe,
  Layers,
} from 'lucide-react';
import { usePrefs } from '../../i18n/PrefsContext';
import { PortalSelect } from '../common/PortalSelect';
import {
  localizePaymentStatus,
  localizeShippingCompany,
  localizeShippingStatus,
} from '../../utils/domainLabels';
import {
  ORDER_SOURCE_CATALOG,
  ORDER_STATUS_CATALOG,
  PAYMENT_METHOD_CATALOG,
  PAYMENT_STATUS_CATALOG,
  PAYMENT_STATUS_FILTER_ALL,
  SHIPPING_COMPANY_CATALOG,
  catalogLabel,
} from '../../utils/orderCatalogOptions';

export type DateRangePreset =
  | 'all'
  | 'today'
  | 'last_7_days'
  | 'last_30_days'
  | 'this_month'
  | 'custom';

export type FilterPaymentStatus =
  | 'all'
  | 'Paid'
  | 'Partially Paid'
  | 'Pending Payment'
  | 'Payment Failed'
  | 'Refunded'
  | 'Partially Refunded'
  | 'Unpaid';

export type FilterShippingStatus =
  | 'all'
  | 'Not Shipped'
  | 'Ready to Ship'
  | 'Handed to Carrier'
  | 'In Transit'
  | 'Delivered'
  | 'Delivery Failed'
  | 'Delayed';

export interface OrderFilterState {
  datePreset: DateRangePreset;
  startDate: string;
  endDate: string;
  paymentStatus: FilterPaymentStatus;
  shippingStatus: FilterShippingStatus;
  paymentMethod?: string;
  orderSource?: string;
  shippingCompany?: string;
  status?: string;
}

export interface OrderFiltersProps {
  filters: OrderFilterState;
  onChange: (filters: OrderFilterState) => void;
  onReset: () => void;
  isOpen?: boolean;
}

const triggerCls =
  'u-portal-select-trigger u-order-filter-select w-full px-3 py-2 rounded-xl border text-xs font-medium focus:outline-none';

export const OrderFilters: React.FC<OrderFiltersProps> = ({
  filters,
  onChange,
  onReset,
  isOpen = true,
}) => {
  const { t, locale, dir } = usePrefs();
  const isAr = locale === 'ar';

  if (!isOpen) return null;

  const datePresetOptions = [
    { value: 'all', label: isAr ? 'جميع التواريخ' : 'All Dates' },
    { value: 'today', label: isAr ? 'اليوم' : 'Today' },
    { value: 'last_7_days', label: isAr ? 'آخر 7 أيام' : 'Last 7 Days' },
    { value: 'last_30_days', label: isAr ? 'آخر 30 يوماً' : 'Last 30 Days' },
    { value: 'this_month', label: isAr ? 'هذا الشهر' : 'This Month' },
    { value: 'custom', label: isAr ? 'فترة مخصصة' : 'Custom Date Range' },
  ];

  const paymentStatusOptions = [
    {
      value: PAYMENT_STATUS_FILTER_ALL.value,
      label: catalogLabel(PAYMENT_STATUS_FILTER_ALL, isAr),
    },
    ...PAYMENT_STATUS_CATALOG.map((opt) => ({
      value: opt.value,
      label: catalogLabel(opt, isAr) || localizePaymentStatus(opt.value, locale),
    })),
  ];

  const shippingStatusOptions = [
    { value: 'all', label: isAr ? 'جميع حالات الشحن والتوصيل' : 'All Shipping Statuses' },
    { value: 'Not Shipped', label: isAr ? 'لم يتم الشحن' : 'Not Shipped' },
    { value: 'Ready to Ship', label: isAr ? 'جاهز للشحن' : 'Ready to Ship' },
    { value: 'Handed to Carrier', label: isAr ? 'تم التسليم لشركة الشحن' : 'Handed to Carrier' },
    { value: 'In Transit', label: localizeShippingStatus('In Transit', locale) },
    { value: 'Delivered', label: localizeShippingStatus('Delivered', locale) },
    { value: 'Delivery Failed', label: isAr ? 'تعذر التوصيل' : 'Delivery Failed' },
    { value: 'Delayed', label: isAr ? 'متأخر' : 'Delayed' },
  ];

  const orderStatusOptions = [
    { value: 'all', label: isAr ? 'الكل' : 'All' },
    // KPI In Progress bucket (processing + shipped + out_for_delivery)
    { value: 'in_progress', label: isAr ? 'قيد التنفيذ' : 'In Progress' },
    ...ORDER_STATUS_CATALOG.map((opt) => ({
      value: opt.value,
      label: catalogLabel(opt, isAr),
    })),
    { value: 'archived', label: isAr ? 'الأرشيف' : 'Archived' },
  ];

  const handleUpdate = <K extends keyof OrderFilterState>(key: K, value: OrderFilterState[K]) => {
    onChange({ ...filters, [key]: value });
  };

  const activeFiltersCount = [
    filters.status && filters.status !== 'all',
    filters.datePreset !== 'all',
    filters.paymentStatus !== 'all',
    filters.shippingStatus !== 'all',
    filters.paymentMethod && filters.paymentMethod !== 'all',
    filters.orderSource && filters.orderSource !== 'all',
    filters.shippingCompany && filters.shippingCompany !== 'all',
  ].filter(Boolean).length;

  return (
    <div
      dir={dir}
      data-order-filters="1"
      className="u-order-filters p-4 sm:p-5 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs space-y-4 animate-in fade-in duration-150"
      style={{ color: 'var(--input-fg, #0f172a)', borderColor: 'var(--input-border, #cbd5e1)' }}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4" style={{ color: 'var(--accent)' }} />
          <span className="text-xs font-bold" style={{ color: 'var(--input-fg, #0f172a)' }}>
            {isAr ? 'فلاتر الطلبات' : 'Order Filters'}
          </span>
          {activeFiltersCount > 0 && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-teal-100 text-teal-800 dark:bg-teal-900/60 dark:text-teal-300">
              {activeFiltersCount} {isAr ? 'نشط' : 'active'}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onReset}
          className="text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          style={{ color: 'var(--muted)' }}
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>{t('resetFilters')}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        <div className="space-y-1.5 min-w-0">
          <label className="text-[11px] font-bold flex items-center gap-1.5" style={{ color: 'var(--muted)' }}>
            <Layers className="w-3.5 h-3.5" />
            <span>{isAr ? 'حالة الطلب' : 'Order Status'}</span>
          </label>
          <PortalSelect
            value={filters.status || 'all'}
            onChange={(v) => handleUpdate('status', v)}
            options={orderStatusOptions}
            preferBelow
            className={triggerCls}
            placeholder={isAr ? 'الكل' : 'All'}
          />
        </div>

        <div className="space-y-1.5 min-w-0">
          <label className="text-[11px] font-bold flex items-center gap-1.5" style={{ color: 'var(--muted)' }}>
            <Calendar className="w-3.5 h-3.5" />
            <span>{t('orderDate')}</span>
          </label>
          <PortalSelect
            value={filters.datePreset}
            onChange={(v) => handleUpdate('datePreset', v as DateRangePreset)}
            options={datePresetOptions}
            preferBelow
            className={triggerCls}
          />
          {filters.datePreset === 'custom' && (
            <div className="grid grid-cols-2 gap-2 pt-1 animate-in fade-in duration-100">
              <div>
                <label className="text-[10px] font-semibold block mb-1" style={{ color: 'var(--muted)' }}>
                  {isAr ? 'من تاريخ' : 'From Date'}
                </label>
                <input
                  type="date"
                  value={filters.startDate}
                  onChange={(e) => handleUpdate('startDate', e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border focus:outline-none focus:ring-1 focus:ring-teal-500"
                  style={{
                    borderColor: 'var(--input-border, #cbd5e1)',
                    background: 'var(--input-bg, #fff)',
                    color: 'var(--input-fg, #0f172a)',
                  }}
                />
              </div>
              <div>
                <label className="text-[10px] font-semibold block mb-1" style={{ color: 'var(--muted)' }}>
                  {isAr ? 'إلى تاريخ' : 'To Date'}
                </label>
                <input
                  type="date"
                  value={filters.endDate}
                  onChange={(e) => handleUpdate('endDate', e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border focus:outline-none focus:ring-1 focus:ring-teal-500"
                  style={{
                    borderColor: 'var(--input-border, #cbd5e1)',
                    background: 'var(--input-bg, #fff)',
                    color: 'var(--input-fg, #0f172a)',
                  }}
                />
              </div>
            </div>
          )}
        </div>

        <div className="space-y-1.5 min-w-0">
          <label className="text-[11px] font-bold flex items-center gap-1.5" style={{ color: 'var(--muted)' }}>
            <CreditCard className="w-3.5 h-3.5" />
            <span>{t('paymentStatus')}</span>
          </label>
          <PortalSelect
            value={filters.paymentStatus}
            onChange={(v) => handleUpdate('paymentStatus', v as FilterPaymentStatus)}
            options={paymentStatusOptions}
            preferBelow
            className={triggerCls}
          />
        </div>

        <div className="space-y-1.5 min-w-0">
          <label className="text-[11px] font-bold flex items-center gap-1.5" style={{ color: 'var(--muted)' }}>
            <Truck className="w-3.5 h-3.5" />
            <span>{t('shippingStatus')}</span>
          </label>
          <PortalSelect
            value={filters.shippingStatus}
            onChange={(v) => handleUpdate('shippingStatus', v as FilterShippingStatus)}
            options={shippingStatusOptions}
            preferBelow
            className={triggerCls}
          />
        </div>

        {filters.paymentMethod !== undefined && (
          <div className="space-y-1.5 min-w-0">
            <label className="text-[11px] font-bold flex items-center gap-1.5" style={{ color: 'var(--muted)' }}>
              <CreditCard className="w-3.5 h-3.5" />
              <span>{isAr ? 'حالة / طريقة الدفع' : 'Payment Status / Method'}</span>
            </label>
            <PortalSelect
              value={filters.paymentMethod}
              onChange={(v) => handleUpdate('paymentMethod', v)}
              options={[
                { value: 'all', label: isAr ? 'الكل' : 'All' },
                ...PAYMENT_METHOD_CATALOG.map((opt) => ({
                  value: opt.value,
                  label: catalogLabel(opt, isAr),
                })),
              ]}
              preferBelow
              className={triggerCls}
            />
          </div>
        )}

        {filters.orderSource !== undefined && (
          <div className="space-y-1.5 min-w-0">
            <label className="text-[11px] font-bold flex items-center gap-1.5" style={{ color: 'var(--muted)' }}>
              <Globe className="w-3.5 h-3.5" />
              <span>{isAr ? 'مصدر / قناة الطلب' : 'Order Source / Channel'}</span>
            </label>
            <PortalSelect
              value={filters.orderSource}
              onChange={(v) => handleUpdate('orderSource', v)}
              options={[
                { value: 'all', label: isAr ? 'الكل' : 'All' },
                ...ORDER_SOURCE_CATALOG.map((opt) => ({
                  value: opt.value,
                  label: catalogLabel(opt, isAr),
                })),
              ]}
              preferBelow
              className={triggerCls}
            />
          </div>
        )}

        {filters.shippingCompany !== undefined && (
          <div className="space-y-1.5 min-w-0">
            <label className="text-[11px] font-bold flex items-center gap-1.5" style={{ color: 'var(--muted)' }}>
              <Truck className="w-3.5 h-3.5" />
              <span>{isAr ? 'شركة الشحن' : 'Shipping Company'}</span>
            </label>
            <PortalSelect
              value={filters.shippingCompany}
              onChange={(v) => handleUpdate('shippingCompany', v)}
              options={[
                { value: 'all', label: isAr ? 'الكل' : 'All' },
                ...SHIPPING_COMPANY_CATALOG.map((opt) => ({
                  value: opt.value,
                  label: localizeShippingCompany(opt.value, locale) || catalogLabel(opt, isAr),
                })),
              ]}
              preferBelow
              className={triggerCls}
            />
          </div>
        )}
      </div>
    </div>
  );
};

export default OrderFilters;
