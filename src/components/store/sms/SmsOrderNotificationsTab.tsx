import React, { useEffect, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  CreditCard,
  Package,
  RefreshCw,
  Save,
  ShoppingCart,
  Store,
  Truck,
  User,
  XCircle,
} from 'lucide-react';
import {
  measureSmsSegments,
  saveSmsOrderRules,
  type SmsOrderRule,
} from '../../../services/smsCenterService';

interface Props {
  storeId: string;
  storeName: string;
  rules: SmsOrderRule[];
  providerReady: boolean;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
  isAr: boolean;
}

const EVENT_META: Record<
  string,
  { icon: React.ElementType; titleEn: string; titleAr: string; descEn: string; descAr: string }
> = {
  order_placed: {
    icon: ShoppingCart,
    titleEn: 'New Order Received',
    titleAr: 'طلب جديد',
    descEn: 'Sent automatically when a customer places a new order.',
    descAr: 'يُرسل تلقائياً عند إنشاء طلب جديد في المتجر.',
  },
  payment_received: {
    icon: CreditCard,
    titleEn: 'Payment Confirmed',
    titleAr: 'تأكيد الدفع',
    descEn: 'Sent when order payment is captured or confirmed.',
    descAr: 'يُرسل عند تأكيد استلام مبلغ الطلب.',
  },
  payment_pending: {
    icon: Bell,
    titleEn: 'Payment Pending Reminder',
    titleAr: 'تذكير الدفع المعلّق',
    descEn: 'Reminds the customer to complete an unpaid order.',
    descAr: 'تذكير للعميل لإتمام دفع الطلب غير المدفوع.',
  },
  order_processing: {
    icon: Package,
    titleEn: 'Order Processing / Preparing',
    titleAr: 'جاري تجهيز الطلب',
    descEn: 'Notifies customer when the store begins preparing the order.',
    descAr: 'يُشعر العميل ببدء تجهيز وتغليف طلبه.',
  },
  order_shipped: {
    icon: Truck,
    titleEn: 'Order Shipped & Tracking',
    titleAr: 'شحن الطلب والتتبع',
    descEn: 'Sends courier name, tracking number, and tracking URL.',
    descAr: 'يرسل اسم شركة الشحن ورقم ورابط التتبع.',
  },
  order_delivered: {
    icon: CheckCircle2,
    titleEn: 'Order Delivered',
    titleAr: 'تم تسليم الطلب',
    descEn: 'Confirms delivery to the customer and alerts the merchant.',
    descAr: 'يؤكد تسليم الطلب للعميل وينبّه التاجر.',
  },
  order_cancelled: {
    icon: XCircle,
    titleEn: 'Order Cancelled',
    titleAr: 'إلغاء الطلب',
    descEn: 'Alerts customer and merchant when an order is cancelled.',
    descAr: 'يُشعر العميل والتاجر عند إلغاء الطلب.',
  },
  order_refunded: {
    icon: RefreshCw,
    titleEn: 'Order Refunded',
    titleAr: 'استرداد المبلغ',
    descEn: 'Confirms refund processing to the customer.',
    descAr: 'يؤكد معالجة استرداد المبلغ للعميل.',
  },
};

const ORDER_VARS = [
  '{Customer Name}',
  '{Store Name}',
  '{Order Number}',
  '{Order Total}',
  '{Courier Name}',
  '{Tracking Number}',
  '{Tracking URL}',
];

export const SmsOrderNotificationsTab: React.FC<Props> = ({
  storeId,
  storeName,
  rules,
  providerReady,
  onRefresh,
  onToast,
  isAr,
}) => {
  const [drafts, setDrafts] = useState<SmsOrderRule[]>(rules);
  const [selectedEvent, setSelectedEvent] = useState<string>(rules[0]?.event_key || 'order_placed');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDrafts(rules);
    if (rules.length > 0 && !rules.some((r) => r.event_key === selectedEvent)) {
      setSelectedEvent(rules[0].event_key);
    }
  }, [rules, selectedEvent]);

  const current = drafts.find((r) => r.event_key === selectedEvent) || drafts[0];

  const updateRule = (eventKey: string, patch: Partial<SmsOrderRule>) => {
    setDrafts((prev) => prev.map((r) => (r.event_key === eventKey ? { ...r, ...patch } : r)));
  };

  const insertVar = (field: 'customer_body_ar' | 'customer_body_en' | 'merchant_body_ar' | 'merchant_body_en', v: string) => {
    if (!current) return;
    updateRule(current.event_key, { [field]: `${current[field]}${current[field] ? ' ' : ''}${v}` });
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveSmsOrderRules(storeId, drafts);
      await onRefresh();
      onToast(
        isAr ? 'تم حفظ إعدادات إشعارات الطلبات بنجاح.' : 'Order notification rules saved.',
        'success',
      );
    } catch (err: any) {
      onToast(err?.message || (isAr ? 'فشل حفظ القواعد.' : 'Failed to save rules.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const renderPreview = (tpl: string) =>
    tpl
      .replace(/\{Customer Name\}/g, isAr ? 'أحمد العتيبي' : 'Ahmed Al-Otaibi')
      .replace(/\{Store Name\}/g, storeName)
      .replace(/\{Order Number\}/g, '1258')
      .replace(/\{Order Total\}/g, '245.00')
      .replace(/\{Courier Name\}/g, isAr ? 'سمسا' : 'SMSA')
      .replace(/\{Tracking Number\}/g, '290481920')
      .replace(/\{Tracking URL\}/g, 'https://track.example/290481920');

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-black">
            {isAr ? 'إشعارات الطلبات التلقائية عبر SMS' : 'Automatic Order SMS Notifications'}
          </h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--smsc-muted)' }}>
            {isAr
              ? 'مربوطة مباشرة بنظام الطلبات لإشعار العميل والتاجر عند كل حالة طلب.'
              : 'Integrated directly with your order system to notify both customers and merchants on every lifecycle event.'}
          </p>
        </div>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="smsc-btn-gold px-4 py-2.5 rounded-xl text-xs inline-flex items-center gap-2"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? (isAr ? 'جاري الحفظ...' : 'Saving...') : isAr ? 'حفظ التغييرات' : 'Save Rules'}</span>
        </button>
      </div>

      {!providerReady ? (
        <div className="smsc-card p-3.5 text-xs border-amber-500/40 bg-amber-500/8">
          {isAr
            ? 'ملاحظة: يمكنك تجهيز وحفظ القواعد الآن، ولن يتم إرسال أي رسالة حقيقية حتى يتم ربط مزود SMS وتفعيله من الإعدادات.'
            : 'Note: You can configure and save rules now; real SMS sending activates once an SMS provider is connected and enabled in Settings.'}
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Events List */}
        <div className="lg:col-span-5 space-y-2.5">
          {drafts.map((rule) => {
            const meta = EVENT_META[rule.event_key] || {
              icon: Bell,
              titleEn: rule.event_key,
              titleAr: rule.event_key,
              descEn: '',
              descAr: '',
            };
            const Icon = meta.icon;
            const active = current?.event_key === rule.event_key;
            return (
              <div
                key={rule.event_key}
                onClick={() => setSelectedEvent(rule.event_key)}
                className={`smsc-card p-3.5 cursor-pointer transition-all ${
                  active ? 'ring-2 ring-[var(--accent,#1d8b94)]' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-teal-500/12 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-black truncate">
                        {isAr ? meta.titleAr : meta.titleEn}
                      </p>
                      <p className="text-[11px] mt-0.5 line-clamp-2" style={{ color: 'var(--smsc-muted)' }}>
                        {isAr ? meta.descAr : meta.descEn}
                      </p>
                      <div className="flex items-center gap-2 mt-2">
                        {rule.notify_customer ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/15 text-sky-600 dark:text-sky-400 inline-flex items-center gap-1">
                            <User className="w-3 h-3" />
                            {isAr ? 'العميل' : 'Customer'}
                          </span>
                        ) : null}
                        {rule.notify_merchant ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400 inline-flex items-center gap-1">
                            <Store className="w-3 h-3" />
                            {isAr ? 'التاجر' : 'Merchant'}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>
                  <label
                    className="inline-flex items-center cursor-pointer shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      type="checkbox"
                      checked={rule.enabled}
                      onChange={(e) => updateRule(rule.event_key, { enabled: e.target.checked })}
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 rounded-full bg-slate-300 dark:bg-slate-700 peer-checked:bg-teal-500 relative transition-colors after:content-[''] after:absolute after:top-0.5 after:start-0.5 after:w-4 after:h-4 after:rounded-full after:bg-white after:transition-all peer-checked:after:translate-x-4 rtl:peer-checked:after:-translate-x-4" />
                  </label>
                </div>
              </div>
            );
          })}
        </div>

        {/* Rule Editor */}
        {current ? (
          <div className="lg:col-span-7 smsc-card p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3.5" style={{ borderColor: 'var(--smsc-border)' }}>
              <div>
                <h3 className="text-sm font-black">
                  {isAr
                    ? EVENT_META[current.event_key]?.titleAr || current.event_key
                    : EVENT_META[current.event_key]?.titleEn || current.event_key}
                </h3>
                <p className="text-xs mt-0.5" style={{ color: 'var(--smsc-muted)' }}>
                  {isAr ? 'خصّص المستلمين ونص الرسالة بالعربية والإنجليزية' : 'Configure recipients and bilingual Arabic/English SMS copy'}
                </p>
              </div>
              <select
                value={current.language_mode}
                onChange={(e) =>
                  updateRule(current.event_key, {
                    language_mode: e.target.value as 'auto' | 'ar' | 'en',
                  })
                }
                className="smsc-input !w-auto !py-1.5 text-xs font-bold"
              >
                <option value="auto">{isAr ? 'لغة المتجر الافتراضية' : 'Store Default Language'}</option>
                <option value="ar">{isAr ? 'العربية دائماً' : 'Always Arabic'}</option>
                <option value="en">{isAr ? 'الإنجليزية دائماً' : 'Always English'}</option>
              </select>
            </div>

            {/* Audience toggles */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="smsc-quick-tile justify-between">
                <div className="flex items-center gap-2.5">
                  <User className="w-4 h-4 text-sky-500" />
                  <span className="text-xs font-bold">
                    {isAr ? 'إرسال إشعار للعميل' : 'Notify Customer'}
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={current.notify_customer}
                  onChange={(e) =>
                    updateRule(current.event_key, { notify_customer: e.target.checked })
                  }
                  className="accent-teal-600 w-4 h-4"
                />
              </label>

              <label className="smsc-quick-tile justify-between">
                <div className="flex items-center gap-2.5">
                  <Store className="w-4 h-4 text-amber-500" />
                  <span className="text-xs font-bold">
                    {isAr ? 'إرسال تنبيه للتاجر' : 'Notify Merchant'}
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={current.notify_merchant}
                  onChange={(e) =>
                    updateRule(current.event_key, { notify_merchant: e.target.checked })
                  }
                  className="accent-teal-600 w-4 h-4"
                />
              </label>
            </div>

            {/* Variable chips */}
            <div>
              <p className="text-[11px] font-bold mb-2" style={{ color: 'var(--smsc-muted)' }}>
                {isAr ? 'إدراج متغير ديناميكي في رسالة العميل:' : 'Insert dynamic variable into customer template:'}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {ORDER_VARS.map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => insertVar(isAr ? 'customer_body_ar' : 'customer_body_en', v)}
                    className="smsc-var-chip"
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>

            {/* Customer templates */}
            <div className="grid grid-cols-1 gap-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold">
                    {isAr ? 'نص رسالة العميل (العربية)' : 'Customer SMS Template (Arabic)'}
                  </label>
                  <span className="text-[11px]" style={{ color: 'var(--smsc-muted)' }}>
                    {measureSmsSegments(current.customer_body_ar).characters} /{' '}
                    {measureSmsSegments(current.customer_body_ar).limitForCurrent} (
                    {measureSmsSegments(current.customer_body_ar).segments} SMS)
                  </span>
                </div>
                <textarea
                  rows={2}
                  dir="rtl"
                  value={current.customer_body_ar}
                  onChange={(e) =>
                    updateRule(current.event_key, { customer_body_ar: e.target.value })
                  }
                  className="smsc-input text-xs"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold">
                    {isAr ? 'نص رسالة العميل (الإنجليزية)' : 'Customer SMS Template (English)'}
                  </label>
                  <span className="text-[11px]" style={{ color: 'var(--smsc-muted)' }}>
                    {measureSmsSegments(current.customer_body_en).characters} /{' '}
                    {measureSmsSegments(current.customer_body_en).limitForCurrent} (
                    {measureSmsSegments(current.customer_body_en).segments} SMS)
                  </span>
                </div>
                <textarea
                  rows={2}
                  dir="ltr"
                  value={current.customer_body_en}
                  onChange={(e) =>
                    updateRule(current.event_key, { customer_body_en: e.target.value })
                  }
                  className="smsc-input text-xs"
                />
              </div>
            </div>

            {/* Merchant alert templates */}
            {current.notify_merchant ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t" style={{ borderColor: 'var(--smsc-border)' }}>
                <div>
                  <label className="text-xs font-bold block mb-1.5">
                    {isAr ? 'تنبيه التاجر (عربي)' : 'Merchant Alert (Arabic)'}
                  </label>
                  <textarea
                    rows={2}
                    dir="rtl"
                    value={current.merchant_body_ar}
                    onChange={(e) =>
                      updateRule(current.event_key, { merchant_body_ar: e.target.value })
                    }
                    className="smsc-input text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold block mb-1.5">
                    {isAr ? 'تنبيه التاجر (إنجليزي)' : 'Merchant Alert (English)'}
                  </label>
                  <textarea
                    rows={2}
                    dir="ltr"
                    value={current.merchant_body_en}
                    onChange={(e) =>
                      updateRule(current.event_key, { merchant_body_en: e.target.value })
                    }
                    className="smsc-input text-xs"
                  />
                </div>
              </div>
            ) : null}

            {/* Live rendered preview */}
            <div
              className="rounded-xl p-3.5"
              style={{ background: 'var(--smsc-surface-2)', border: '1px solid var(--smsc-border)' }}
            >
              <p className="text-[11px] font-bold mb-1.5" style={{ color: 'var(--smsc-muted)' }}>
                {isAr ? 'معاينة الرسالة الفعلية:' : 'Live Message Preview:'}
              </p>
              <p className="text-xs leading-relaxed">
                {renderPreview(isAr ? current.customer_body_ar : current.customer_body_en)}
              </p>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};
