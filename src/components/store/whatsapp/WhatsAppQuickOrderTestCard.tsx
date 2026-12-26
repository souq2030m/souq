import React, { useEffect, useMemo, useState } from 'react';
import {
  MessageCircle,
  ExternalLink,
  Copy,
  Check,
  ShoppingBag,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { usePrefs } from '../../../i18n/PrefsContext';
import { useTenant } from '../../../context/TenantContext';
import { useToast } from '../../common/ToastProvider';
import { prepareProtectedWhatsAppLinkApi } from '../../../services/whatsappManagerService';
import {
  WHATSAPP_LAUNCH_MODE_EVENT,
  getStoredWhatsAppLaunchMode,
  openOfficialWhatsAppUrl,
  type WhatsAppLaunchMode,
} from '../../../utils/whatsappLink';
import type { WhatsAppStoreProtectionStatus } from '../../../types/whatsapp';

interface Props {
  onProtectionUpdated?: (status: WhatsAppStoreProtectionStatus) => void;
  onBlockedOrSuspended?: () => void;
}

type OrderPreset = 'confirmed' | 'preparing' | 'shipped' | 'delivered';

export const WhatsAppQuickOrderTestCard: React.FC<Props> = ({
  onProtectionUpdated,
  onBlockedOrSuspended,
}) => {
  const { locale } = usePrefs();
  const isAr = locale === 'ar';
  const { activeStore } = useTenant();
  const { toast } = useToast();

  const storeName =
    (isAr ? activeStore?.nameAr || activeStore?.name : activeStore?.name || activeStore?.nameAr) ||
    (isAr ? 'سوق بوينت' : 'Souq Point');

  const [phone, setPhone] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [orderNumber, setOrderNumber] = useState('SP-1001');
  const [orderTotal, setOrderTotal] = useState('249');
  const [preset, setPreset] = useState<OrderPreset>('confirmed');
  const [customBody, setCustomBody] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [lastOpenedUrl, setLastOpenedUrl] = useState<string | null>(null);
  const [launchMode, setLaunchMode] = useState<WhatsAppLaunchMode>(() =>
    getStoredWhatsAppLaunchMode(activeStore?.id),
  );

  useEffect(() => {
    setLaunchMode(getStoredWhatsAppLaunchMode(activeStore?.id));
  }, [activeStore?.id]);

  useEffect(() => {
    const onModeChange = (e: Event) => {
      const detail = (e as CustomEvent<{ mode?: WhatsAppLaunchMode; storeId?: string }>).detail;
      if (detail?.mode && (!detail.storeId || detail.storeId === (activeStore?.id || 'default'))) {
        setLaunchMode(detail.mode);
      }
    };
    window.addEventListener(WHATSAPP_LAUNCH_MODE_EVENT, onModeChange);
    return () => window.removeEventListener(WHATSAPP_LAUNCH_MODE_EVENT, onModeChange);
  }, [activeStore?.id]);

  const generatedMessage = useMemo(() => {
    const name = customerName.trim() || (isAr ? 'عميلنا العزيز' : 'Valued Customer');
    const ord = orderNumber.trim() || 'SP-1001';
    const total = orderTotal.trim() || '249';

    if (isAr) {
      const statusLine: Record<OrderPreset, string> = {
        confirmed: 'تم تأكيد طلبك بنجاح وجارٍ العمل على تجهيزه.',
        preparing: 'طلبك حالياً قيد التجهيز والتغليف في متجرنا.',
        shipped: 'تم شحن طلبك وهو الآن في طريقه إليك.',
        delivered: 'تم تسليم طلبك بنجاح. نتمنى لك تجربة رائعة!',
      };
      return (
        `مرحباً ${name} 👋\n\n` +
        `شكراً لطلبك من *${storeName}*!\n` +
        `رقم الطلب: #${ord}\n` +
        `إجمالي الطلب: ${total} ر.س\n` +
        `الحالة: ${statusLine[preset]}\n\n` +
        `يسعدنا تواصلك معنا لأي استفسار.`
      );
    }

    const statusLineEn: Record<OrderPreset, string> = {
      confirmed: 'Your order has been confirmed and is now being processed.',
      preparing: 'Your order is currently being prepared and packed.',
      shipped: 'Your order has been shipped and is on its way to you.',
      delivered: 'Your order has been delivered. Thank you for shopping with us!',
    };
    return (
      `Hello ${name} 👋\n\n` +
      `Thank you for your order from *${storeName}*!\n` +
      `Order Number: #${ord}\n` +
      `Order Total: ${total} SAR\n` +
      `Status: ${statusLineEn[preset]}\n\n` +
      `Reply anytime if you need assistance.`
    );
  }, [customerName, orderNumber, orderTotal, preset, storeName, isAr]);

  const finalMessage = customBody !== null ? customBody : generatedMessage;

  const handleOpenWhatsApp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStore?.id) return;

    if (!phone.trim() || phone.replace(/[^\d]/g, '').length < 8) {
      toast(
        isAr
          ? 'يرجى إدخال رقم واتساب حقيقي صحيح (مثال: 05XXXXXXXX أو +9665XXXXXXXX)'
          : 'Please enter a valid real WhatsApp number (e.g. +9665XXXXXXXX or 05XXXXXXXX)',
        'error',
      );
      return;
    }

    if (!finalMessage.trim()) {
      toast(isAr ? 'نص الرسالة مطلوب' : 'Message text is required', 'error');
      return;
    }

    try {
      setBusy(true);
      const res = await prepareProtectedWhatsAppLinkApi(activeStore.id, {
        phone_number: phone.trim(),
        message_content: finalMessage,
        source_screen: 'quick_order_test',
        metadata: {
          order_number: orderNumber.trim(),
          order_total: orderTotal.trim(),
          preset,
        },
      });

      if (res.data?.usage && res.data?.thresholds) {
        onProtectionUpdated?.(res.data);
      }
      if (res.warning) {
        toast(res.warning, 'warning');
      }
      if (res.direct_url) {
        setLastOpenedUrl(res.direct_url);
        openOfficialWhatsAppUrl(res.direct_url, launchMode);
        toast(
          launchMode === 'desktop_app'
            ? isAr
              ? 'تم فتح تطبيق واتساب مباشرة (بدون إعادة تحميل) — اضغط إرسال داخل واتساب.'
              : 'Opened in WhatsApp App directly (no reload) — press Send inside WhatsApp.'
            : isAr
              ? 'تم فتح واتساب برسالة الطلب الحقيقية — اضغط إرسال داخل واتساب لإتمام الاختبار.'
              : 'WhatsApp opened with your real order message — press Send inside WhatsApp to complete the test.',
          'success',
        );
      }
    } catch (err: any) {
      onBlockedOrSuspended?.();
      toast(
        err?.message ||
          (isAr
            ? 'تعذر فتح رابط واتساب (تحقق من الرقم أو حالة تعليق الخدمة).'
            : 'Could not open WhatsApp link (check phone number or suspension status).'),
        'error',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(finalMessage);
      setCopied(true);
      toast(isAr ? 'تم نسخ نص رسالة الطلب' : 'Order message copied', 'success');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* ignore */
    }
  };

  return (
    <form
      onSubmit={handleOpenWhatsApp}
      dir={isAr ? 'rtl' : 'ltr'}
      className="rounded-2xl border p-5 space-y-4 shadow-xs"
      style={{
        background: 'var(--surface)',
        borderColor: 'var(--border)',
        color: 'var(--text)',
        fontFamily: 'var(--font-ui)',
      }}
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-start gap-3">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            style={{
              background: 'color-mix(in srgb, var(--accent) 14%, transparent)',
              color: 'var(--accent)',
            }}
          >
            <ShoppingBag className="w-5 h-5" aria-hidden />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-bold" style={{ color: 'var(--text)' }}>
                {isAr
                  ? 'اختبار إرسال رسالة طلب حقيقية عبر واتساب'
                  : 'Quick Test: Real Order Message on WhatsApp'}
              </h3>
              <span
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold"
                style={{
                  background: 'color-mix(in srgb, var(--tone-success) 14%, transparent)',
                  color: 'var(--tone-success)',
                }}
              >
                <ShieldCheck className="w-3 h-3" aria-hidden />
                {isAr ? 'رابط رسمي + إرسال يدوي' : 'Official wa.me · Manual Send'}
              </span>
            </div>
            <p className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
              {isAr
                ? 'أدخل رقم واتساب الحقيقي وبيانات الطلب لفتح محادثة واتساب فوراً وتجربة نظام الحماية والعداد مباشرة.'
                : 'Enter a real WhatsApp number and order details to open WhatsApp immediately and test live usage protection.'}
            </p>
          </div>
        </div>
      </div>

      {/* Form Inputs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="space-y-1">
          <label className="block text-[11px] font-bold" style={{ color: 'var(--text)' }}>
            <span className="inline-flex items-center gap-1">
              <Phone className="w-3 h-3" aria-hidden />
              {isAr ? 'رقم واتساب المستلم (مطلوب)' : 'Recipient WhatsApp Number *'}
            </span>
          </label>
          <input
            type="tel"
            dir="ltr"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+966501234567"
            className="w-full rounded-xl border px-3 py-2 text-xs font-mono outline-none"
            style={{
              background: 'var(--input-bg)',
              color: 'var(--input-fg)',
              borderColor: 'var(--input-border)',
            }}
          />
        </div>

        <div className="space-y-1">
          <label className="block text-[11px] font-bold" style={{ color: 'var(--text)' }}>
            {isAr ? 'اسم العميل' : 'Customer Name'}
          </label>
          <input
            type="text"
            value={customerName}
            onChange={(e) => {
              setCustomerName(e.target.value);
              setCustomBody(null);
            }}
            placeholder={isAr ? 'مثال: سعد' : 'e.g. Saad'}
            className="w-full rounded-xl border px-3 py-2 text-xs outline-none"
            style={{
              background: 'var(--input-bg)',
              color: 'var(--input-fg)',
              borderColor: 'var(--input-border)',
            }}
          />
        </div>

        <div className="space-y-1">
          <label className="block text-[11px] font-bold" style={{ color: 'var(--text)' }}>
            {isAr ? 'رقم الطلب' : 'Order Number'}
          </label>
          <input
            type="text"
            dir="ltr"
            value={orderNumber}
            onChange={(e) => {
              setOrderNumber(e.target.value);
              setCustomBody(null);
            }}
            placeholder="SP-1001"
            className="w-full rounded-xl border px-3 py-2 text-xs font-mono outline-none"
            style={{
              background: 'var(--input-bg)',
              color: 'var(--input-fg)',
              borderColor: 'var(--input-border)',
            }}
          />
        </div>

        <div className="space-y-1">
          <label className="block text-[11px] font-bold" style={{ color: 'var(--text)' }}>
            {isAr ? 'إجمالي الطلب (ر.س)' : 'Order Total (SAR)'}
          </label>
          <input
            type="text"
            dir="ltr"
            value={orderTotal}
            onChange={(e) => {
              setOrderTotal(e.target.value);
              setCustomBody(null);
            }}
            placeholder="249"
            className="w-full rounded-xl border px-3 py-2 text-xs font-mono outline-none"
            style={{
              background: 'var(--input-bg)',
              color: 'var(--input-fg)',
              borderColor: 'var(--input-border)',
            }}
          />
        </div>
      </div>

      {/* Order Status Presets */}
      <div className="flex items-center gap-2 flex-wrap">
        {(
          [
            { id: 'confirmed', en: 'Order Confirmed', ar: 'تأكيد الطلب' },
            { id: 'preparing', en: 'Preparing', ar: 'قيد التجهيز' },
            { id: 'shipped', en: 'Shipped', ar: 'تم الشحن' },
            { id: 'delivered', en: 'Delivered', ar: 'تم التسليم' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setPreset(item.id);
              setCustomBody(null);
            }}
            className="px-3 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer"
            style={
              preset === item.id
                ? {
                    background: 'var(--active-bg)',
                    color: 'var(--active-fg)',
                    borderColor: 'var(--active-bg)',
                  }
                : {
                    background: 'var(--surface)',
                    color: 'var(--text)',
                    borderColor: 'var(--border)',
                  }
            }
          >
            {isAr ? item.ar : item.en}
          </button>
        ))}
      </div>

      {/* Editable Preview */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label className="text-[11px] font-bold" style={{ color: 'var(--text)' }}>
            {isAr ? 'معاينة رسالة الطلب (قابلة للتعديل)' : 'Order Message Preview (Editable)'}
          </label>
          <button
            type="button"
            onClick={() => void handleCopyMessage()}
            className="inline-flex items-center gap-1 text-[11px] font-bold cursor-pointer"
            style={{ color: 'var(--accent)' }}
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{isAr ? 'نسخ النص' : 'Copy text'}</span>
          </button>
        </div>
        <textarea
          rows={5}
          value={finalMessage}
          onChange={(e) => setCustomBody(e.target.value)}
          className="w-full rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed outline-none"
          style={{
            background: 'var(--input-bg)',
            color: 'var(--input-fg)',
            borderColor: 'var(--input-border)',
          }}
        />
      </div>

      {/* Action Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
        <span className="text-[11px]" style={{ color: 'var(--muted)' }}>
          {lastOpenedUrl
            ? isAr
              ? 'تم تجهيز الرابط الرسمي بنجاح — إذا لم يفتح تلقائياً اضغط الزر مرة أخرى.'
              : 'Official link prepared — click again if your browser blocked the popup.'
            : isAr
              ? 'يفتح تطبيق واتساب أو واتساب ويب بالرسالة جاهزة، ثم تضغط إرسال يدوياً.'
              : 'Opens WhatsApp App / Web with the order message pre-filled; press Send manually.'}
        </span>

        <button
          type="submit"
          disabled={busy}
          className="px-5 py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer shadow-sm disabled:opacity-60 shrink-0"
          style={{
            background: 'var(--portal-cta)',
            color: '#ffffff',
          }}
        >
          <MessageCircle className="w-4 h-4" aria-hidden />
          <span>
            {busy
              ? isAr
                ? 'جارٍ تجهيز الرابط…'
                : 'Preparing link…'
              : isAr
                ? 'إرسال رسالة الطلب عبر واتساب'
                : 'Send Real Order Message on WhatsApp'}
          </span>
          <ExternalLink className="w-3.5 h-3.5" aria-hidden />
        </button>
      </div>
    </form>
  );
};
