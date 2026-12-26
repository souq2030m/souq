import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  Edit3,
  FileSpreadsheet,
  FileText,
  MailCheck,
  MailX,
  Package,
  RefreshCcw,
  Save,
  Send,
  ShoppingCart,
  Truck,
  XCircle,
} from 'lucide-react';
import {
  EMAIL_DYNAMIC_VARIABLES,
  saveEmailOrderRules,
  type EmailOrderRule,
  type EmailOrderRulesResponse,
  type EmailPublicSettings,
} from '../../../services/emailCenterService';
import { EmailBrandedPreview } from './EmailStatusBadge';

interface Props {
  storeId: string;
  storeName: string;
  orderRulesData: EmailOrderRulesResponse | null;
  settings: EmailPublicSettings | null;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
  isAr: boolean;
}

const EVENT_META: Record<
  string,
  { icon: React.ElementType; color: string; en: string; ar: string; descEn: string; descAr: string }
> = {
  new_order: {
    icon: ShoppingCart,
    color: '#22d3ee',
    en: 'New Order',
    ar: 'طلب جديد',
    descEn: 'Notify the merchant and customer about a new order.',
    descAr: 'إشعار التاجر والعميل فور إنشاء طلب جديد.',
  },
  payment_confirmation: {
    icon: CreditCard,
    color: '#14b8a6',
    en: 'Payment Confirmation',
    ar: 'تأكيد الدفع',
    descEn: 'Confirm that the order payment has been received.',
    descAr: 'تأكيد استلام مبلغ الدفع للطلب بنجاح.',
  },
  invoice_email: {
    icon: FileSpreadsheet,
    color: '#f5c35b',
    en: 'Invoice Email',
    ar: 'بريد الفاتورة',
    descEn: 'Send official invoice details directly to the customer.',
    descAr: 'إرسال تفاصيل الفاتورة الرسمية مباشرة إلى العميل.',
  },
  order_processing: {
    icon: Package,
    color: '#38bdf8',
    en: 'Order Processing',
    ar: 'جاري تجهيز الطلب',
    descEn: 'Inform the customer that the order is being prepared.',
    descAr: 'إبلاغ العميل أن طلبه قيد التجهيز والتغليف.',
  },
  order_shipped: {
    icon: Truck,
    color: '#2dd4bf',
    en: 'Order Shipped',
    ar: 'تم شحن الطلب',
    descEn: 'Notify the customer with courier name and tracking link.',
    descAr: 'إشعار العميل بشحن الطلب مع شركة الشحن ورابط التتبع.',
  },
  order_delivered: {
    icon: CheckCircle2,
    color: '#10b981',
    en: 'Order Delivered',
    ar: 'تم توصيل الطلب',
    descEn: 'Confirm that the order has been successfully delivered.',
    descAr: 'تأكيد استلام العميل للطلب بنجاح.',
  },
  order_cancelled: {
    icon: XCircle,
    color: '#ef4444',
    en: 'Order Cancelled',
    ar: 'إلغاء الطلب',
    descEn: 'Inform the customer and merchant that the order was cancelled.',
    descAr: 'إبلاغ العميل والتاجر بإلغاء الطلب.',
  },
  return_refund: {
    icon: RefreshCcw,
    color: '#a78bfa',
    en: 'Return / Refund',
    ar: 'الاسترجاع / الاسترداد',
    descEn: 'Update the customer about return or refund status.',
    descAr: 'تحديث العميل بحالة طلب الاسترجاع أو الاسترداد المالي.',
  },
};

export const EmailOrderEmailsTab: React.FC<Props> = ({
  storeId,
  storeName,
  orderRulesData,
  settings,
  onRefresh,
  onToast,
  isAr,
}) => {
  const [rules, setRules] = useState<EmailOrderRule[]>([]);
  const [selectedKey, setSelectedKey] = useState<string>('new_order');
  const [editing, setEditing] = useState<boolean>(false);
  const [editLang, setEditLang] = useState<'ar' | 'en'>(isAr ? 'ar' : 'en');
  const [editAudience, setEditAudience] = useState<'customer' | 'merchant'>('customer');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const incoming = orderRulesData?.rules ?? [];
    setRules(incoming);
    if (incoming.length > 0 && !incoming.some((r) => r.event_key === selectedKey)) {
      setSelectedKey(incoming[0].event_key);
    }
  }, [orderRulesData, selectedKey]);

  const stats = orderRulesData?.stats ?? { sent: 0, delivered: 0, delivery_rate: 0, failed: 0, failure_rate: 0 };
  const activeRule = rules.find((r) => r.event_key === selectedKey) || rules[0] || null;
  const numFmt = isAr ? 'ar-SA' : 'en-US';

  const toggleRule = async (eventKey: string) => {
    const next = rules.map((r) => (r.event_key === eventKey ? { ...r, enabled: !r.enabled } : r));
    setRules(next);
    try {
      await saveEmailOrderRules(storeId, next);
      onToast(isAr ? 'تم تحديث حالة إشعار الطلب.' : 'Order email rule updated.', 'success');
      await onRefresh();
    } catch (err: any) {
      onToast(err?.message || (isAr ? 'فشل الحفظ.' : 'Failed to save.'), 'error');
    }
  };

  const updateActiveField = <K extends keyof EmailOrderRule>(field: K, value: EmailOrderRule[K]) => {
    if (!activeRule) return;
    setRules((prev) =>
      prev.map((r) => (r.event_key === activeRule.event_key ? { ...r, [field]: value } : r)),
    );
  };

  const insertVariable = (token: string) => {
    if (!activeRule) return;
    const field: keyof EmailOrderRule =
      editAudience === 'customer'
        ? editLang === 'ar'
          ? 'customer_body_ar'
          : 'customer_body_en'
        : editLang === 'ar'
          ? 'merchant_body_ar'
          : 'merchant_body_en';
    const cur = String(activeRule[field] || '');
    updateActiveField(field, `${cur}${cur && !cur.endsWith(' ') ? ' ' : ''}${token}` as never);
  };

  const handleSaveAll = async () => {
    setSaving(true);
    try {
      await saveEmailOrderRules(storeId, rules);
      onToast(isAr ? 'تم حفظ قوالب وقواعد رسائل الطلبات بنجاح.' : 'Order email templates and triggers saved.', 'success');
      setEditing(false);
      await onRefresh();
    } catch (err: any) {
      onToast(err?.message || (isAr ? 'تعذر حفظ القواعد.' : 'Failed to save rules.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const previewSubject = activeRule
    ? editAudience === 'customer'
      ? editLang === 'ar'
        ? activeRule.customer_subject_ar
        : activeRule.customer_subject_en
      : editLang === 'ar'
        ? activeRule.merchant_subject_ar
        : activeRule.merchant_subject_en
    : '';
  const previewBody = activeRule
    ? editAudience === 'customer'
      ? editLang === 'ar'
        ? activeRule.customer_body_ar
        : activeRule.customer_body_en
      : editLang === 'ar'
        ? activeRule.merchant_body_ar
        : activeRule.merchant_body_en
    : '';

  return (
    <div className="space-y-5">
      {/* 3 KPI Cards matching Order Emails mockup */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="emc-kpi-card">
          <div className="emc-kpi-icon bg-cyan-500/15 text-cyan-500">
            <Send className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-semibold" style={{ color: 'var(--emc-muted)' }}>
              {isAr ? 'رسائل الطلبات المرسلة' : 'Order Emails Sent'}
            </div>
            <div className="text-2xl font-black mt-1">{stats.sent.toLocaleString(numFmt)}</div>
          </div>
        </div>

        <div className="emc-kpi-card">
          <div className="emc-kpi-icon bg-teal-500/15 text-teal-500">
            <MailCheck className="w-5 h-5" />
          </div>
          <div className="flex-1">
            <div className="text-xs font-semibold" style={{ color: 'var(--emc-muted)' }}>
              {isAr ? 'تم تسليمها' : 'Delivered'}
            </div>
            <div className="flex items-baseline justify-between mt-1">
              <div className="text-2xl font-black">{stats.delivered.toLocaleString(numFmt)}</div>
              <span className="text-xs font-extrabold text-teal-500">{stats.delivery_rate}%</span>
            </div>
          </div>
        </div>

        <div className="emc-kpi-card">
          <div className="emc-kpi-icon bg-rose-500/15 text-rose-500">
            <MailX className="w-5 h-5" />
          </div>
          <div className="flex-1">
            <div className="text-xs font-semibold" style={{ color: 'var(--emc-muted)' }}>
              {isAr ? 'فشلت / ارتدت' : 'Failed'}
            </div>
            <div className="flex items-baseline justify-between mt-1">
              <div className="text-2xl font-black">{stats.failed.toLocaleString(numFmt)}</div>
              <span className="text-xs font-extrabold text-rose-500">{stats.failure_rate}%</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main 2-Column Layout: Order Email Events + Template Preview / Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Order Email Events */}
        <div className="emc-card p-5 lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: 'var(--emc-border)' }}>
            <div className="flex items-center gap-2">
              <ShoppingCart className="w-4 h-4 text-amber-400" />
              <div>
                <h2 className="text-sm font-black">{isAr ? 'أحداث رسائل الطلبات' : 'Order Email Events'}</h2>
                <p className="text-[11px]" style={{ color: 'var(--emc-muted)' }}>
                  {isAr
                    ? 'رسائل تلقائية تُرسل بناءً على حالة الطلب.'
                    : 'Automatic emails sent based on order status.'}
                </p>
              </div>
            </div>
          </div>

          <div className="divide-y" style={{ borderColor: 'var(--emc-border)' }}>
            {rules.map((rule) => {
              const meta = EVENT_META[rule.event_key] || {
                icon: FileText,
                color: '#14b8a6',
                en: rule.event_key,
                ar: rule.event_key,
                descEn: '',
                descAr: '',
              };
              const Icon = meta.icon;
              const isSelected = activeRule?.event_key === rule.event_key;
              return (
                <div
                  key={rule.event_key}
                  onClick={() => setSelectedKey(rule.event_key)}
                  className="py-3 px-2.5 rounded-xl flex items-center justify-between gap-3 cursor-pointer transition-colors"
                  style={{
                    background: isSelected ? 'var(--emc-teal-soft)' : 'transparent',
                  }}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                      style={{ background: `${meta.color}20`, color: meta.color }}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-extrabold truncate">
                        {isAr ? meta.ar : meta.en}
                      </div>
                      <div className="text-[11px] truncate" style={{ color: 'var(--emc-muted)' }}>
                        {isAr ? meta.descAr : meta.descEn}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={rule.enabled}
                      data-checked={rule.enabled}
                      onClick={() => void toggleRule(rule.event_key)}
                      className="emc-toggle"
                    >
                      <span className="emc-toggle-thumb" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedKey(rule.event_key);
                        setEditing(true);
                      }}
                      className="emc-btn-secondary px-3 py-1.5 rounded-lg text-xs inline-flex items-center gap-1.5"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>{isAr ? 'تعديل' : 'Edit'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Live Email Template Preview + Customization Panel */}
        <div className="emc-card p-5 lg:col-span-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-amber-400" />
              <h2 className="text-sm font-black">
                {editing
                  ? isAr
                    ? 'تعديل قالب الحدث'
                    : 'Customize Order Email'
                  : isAr
                    ? 'معاينة قالب البريد'
                    : 'Email Template Preview'}
              </h2>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setEditLang('en')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                  editLang === 'en' ? 'emc-btn-primary' : 'emc-btn-secondary'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setEditLang('ar')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                  editLang === 'ar' ? 'emc-btn-primary' : 'emc-btn-secondary'
                }`}
              >
                AR
              </button>
            </div>
          </div>

          {activeRule && editing ? (
            <div className="space-y-3.5">
              <div className="grid grid-cols-2 gap-2">
                <label className="flex items-center gap-2 text-xs font-bold p-2.5 rounded-xl border cursor-pointer" style={{ borderColor: 'var(--emc-border)' }}>
                  <input
                    type="checkbox"
                    checked={activeRule.notify_customer}
                    onChange={(e) => updateActiveField('notify_customer', e.target.checked)}
                  />
                  <span>{isAr ? 'إرسال للعميل' : 'Notify Customer'}</span>
                </label>
                <label className="flex items-center gap-2 text-xs font-bold p-2.5 rounded-xl border cursor-pointer" style={{ borderColor: 'var(--emc-border)' }}>
                  <input
                    type="checkbox"
                    checked={activeRule.notify_merchant}
                    onChange={(e) => updateActiveField('notify_merchant', e.target.checked)}
                  />
                  <span>{isAr ? 'إرسال للتاجر' : 'Notify Merchant'}</span>
                </label>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditAudience('customer')}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    editAudience === 'customer' ? 'emc-btn-primary' : 'emc-btn-secondary'
                  }`}
                >
                  {isAr ? 'قالب العميل' : 'Customer Template'}
                </button>
                <button
                  type="button"
                  onClick={() => setEditAudience('merchant')}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    editAudience === 'merchant' ? 'emc-btn-primary' : 'emc-btn-secondary'
                  }`}
                >
                  {isAr ? 'قالب التاجر' : 'Merchant Template'}
                </button>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">
                  {isAr ? 'عنوان البريد' : 'Email Subject'} ({editLang.toUpperCase()})
                </label>
                <input
                  type="text"
                  className="emc-input"
                  value={previewSubject}
                  onChange={(e) => {
                    const field: keyof EmailOrderRule =
                      editAudience === 'customer'
                        ? editLang === 'ar'
                          ? 'customer_subject_ar'
                          : 'customer_subject_en'
                        : editLang === 'ar'
                          ? 'merchant_subject_ar'
                          : 'merchant_subject_en';
                    updateActiveField(field, e.target.value as never);
                  }}
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">
                  {isAr ? 'نص البريد' : 'Email Content'} ({editLang.toUpperCase()})
                </label>
                <textarea
                  rows={5}
                  className="emc-input"
                  value={previewBody}
                  onChange={(e) => {
                    const field: keyof EmailOrderRule =
                      editAudience === 'customer'
                        ? editLang === 'ar'
                          ? 'customer_body_ar'
                          : 'customer_body_en'
                        : editLang === 'ar'
                          ? 'merchant_body_ar'
                          : 'merchant_body_en';
                    updateActiveField(field, e.target.value as never);
                  }}
                />
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {EMAIL_DYNAMIC_VARIABLES.slice(0, 8).map((v) => (
                    <button
                      key={v.token}
                      type="button"
                      onClick={() => insertVariable(v.token)}
                      className="emc-var-chip"
                    >
                      {v.token}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="emc-btn-secondary px-3.5 py-2 rounded-xl text-xs"
                >
                  {isAr ? 'معاينة' : 'Preview'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleSaveAll()}
                  disabled={saving}
                  className="emc-btn-primary px-4 py-2 rounded-xl text-xs inline-flex items-center gap-1.5"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{saving ? (isAr ? 'جاري الحفظ...' : 'Saving...') : isAr ? 'حفظ التغييرات' : 'Save Changes'}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <EmailBrandedPreview
                storeName={storeName}
                logoUrl={settings?.brand_logo_url}
                brandColor={settings?.brand_color || '#14b8a6'}
                subject={previewSubject}
                body={previewBody}
                ctaLabel={
                  activeRule
                    ? editLang === 'ar'
                      ? activeRule.cta_label_ar
                      : activeRule.cta_label_en
                    : isAr
                      ? 'عرض الطلب'
                      : 'View Order'
                }
                showOrderCard
                language={editLang}
                footerText={editLang === 'ar' ? settings?.footer_ar : settings?.footer_en}
              />
              {activeRule ? (
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className="emc-btn-secondary w-full py-2.5 rounded-xl text-xs inline-flex items-center justify-center gap-1.5"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>{isAr ? 'تخصيص محتوى هذا الإشعار' : 'Customize Content & Triggers'}</span>
                </button>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
