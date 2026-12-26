import React, { useState } from 'react';
import {
  ShieldAlert,
  Headphones,
  CheckCircle2,
  Clock,
  Activity,
  X,
  Send,
  RefreshCw,
} from 'lucide-react';
import { usePrefs } from '../../../i18n/PrefsContext';
import { useToast } from '../../common/ToastProvider';
import { GlobalModal } from '../../common/GlobalModal';
import { submitWhatsAppSupportRequestApi } from '../../../services/whatsappManagerService';
import type {
  WhatsAppStoreProtectionStatus,
  WhatsAppSupportRequestItem,
} from '../../../types/whatsapp';

interface Props {
  protection: WhatsAppStoreProtectionStatus;
  storeName?: string;
  onRefreshStatus?: () => void;
  onSupportSubmitted?: (ticket: WhatsAppSupportRequestItem) => void;
}

export const WhatsAppSuspensionNotice: React.FC<Props> = ({
  protection,
  storeName,
  onRefreshStatus,
  onSupportSubmitted,
}) => {
  const { locale } = usePrefs();
  const isAr = locale === 'ar';
  const { toast } = useToast();

  const [modalOpen, setModalOpen] = useState(false);
  const [merchantNote, setMerchantNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedTicket, setSubmittedTicket] = useState<WhatsAppSupportRequestItem | null>(
    protection.latest_support_request || null,
  );

  const formattedSuspensionDate = protection.suspended_at
    ? new Date(protection.suspended_at).toLocaleString(isAr ? 'ar-SA' : 'en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : isAr
      ? 'الآن'
      : 'Just now';

  const handleSubmitSupport = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      const res = await submitWhatsAppSupportRequestApi(protection.store_id, {
        merchant_note: merchantNote.trim() || undefined,
      });
      setSubmittedTicket(res.data);
      onSupportSubmitted?.(res.data);
      setMerchantNote('');
      setModalOpen(false);
      toast(
        isAr
          ? 'تم إرسال طلب الدعم الفني وإشعار إدارة منصة سوق بوينت بنجاح'
          : 'Support request submitted and Souq Point administration has been notified.',
        'success',
      );
    } catch (err: any) {
      toast(
        err?.message ||
          (isAr ? 'تعذر إرسال طلب الدعم الفني' : 'Failed to submit support request'),
        'error',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div
        role="alert"
        dir={isAr ? 'rtl' : 'ltr'}
        className="rounded-2xl border p-5 sm:p-6 space-y-5 shadow-sm"
        style={{
          background: 'color-mix(in srgb, var(--tone-danger) 7%, var(--surface))',
          borderColor: 'color-mix(in srgb, var(--tone-danger) 35%, var(--border))',
          color: 'var(--text)',
          fontFamily: 'var(--font-ui)',
        }}
      >
        {/* Top Banner Header */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div
              className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
              style={{
                background: 'color-mix(in srgb, var(--tone-danger) 16%, transparent)',
                color: 'var(--tone-danger)',
              }}
            >
              <ShieldAlert className="w-6 h-6" aria-hidden />
            </div>
            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-bold" style={{ color: 'var(--text)' }}>
                  {isAr
                    ? 'تم تعليق خدمة واتساب مؤقتاً'
                    : 'WhatsApp Service Temporarily Suspended'}
                </h2>
                <span
                  className="px-2.5 py-0.5 rounded-full text-[11px] font-bold"
                  style={{
                    background: 'color-mix(in srgb, var(--tone-danger) 16%, transparent)',
                    color: 'var(--tone-danger)',
                  }}
                >
                  {isAr ? 'متوقف لهذا المتجر فقط' : 'Suspended (Store Only)'}
                </span>
              </div>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--text)' }}>
                {isAr
                  ? 'تم تعليق خدمة واتساب لمتجرك مؤقتاً بسبب تجاوز حدود الاستخدام المسموح بها.'
                  : 'Your WhatsApp service has been temporarily suspended due to exceeding the permitted usage limits.'}
              </p>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
                {isAr
                  ? 'يرجى التواصل مع دعم سوق بوينت لمراجعة الاستخدام وطلب إعادة تفعيل الخدمة.'
                  : 'Please contact Souq Point Support to review your usage and request service reactivation.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {onRefreshStatus ? (
              <button
                type="button"
                onClick={onRefreshStatus}
                className="px-3.5 py-2.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                style={{
                  background: 'var(--surface)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                }}
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden />
                <span>{isAr ? 'تحديث الحالة' : 'Refresh Status'}</span>
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer shadow-sm"
              style={{
                background: 'var(--portal-cta)',
                color: '#ffffff',
              }}
            >
              <Headphones className="w-4 h-4" aria-hidden />
              <span>{isAr ? 'التواصل مع الدعم الفني' : 'Contact Technical Support'}</span>
            </button>
          </div>
        </div>

        {/* Store Details & Usage Snapshot */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div
            className="rounded-xl border p-3.5 space-y-1"
            style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <span className="text-[11px] font-semibold block" style={{ color: 'var(--muted)' }}>
              {isAr ? 'معرّف المتجر' : 'Store ID'}
            </span>
            <p className="text-xs font-bold font-mono truncate" style={{ color: 'var(--text)' }}>
              {protection.store_id}
            </p>
          </div>

          <div
            className="rounded-xl border p-3.5 space-y-1"
            style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <span className="text-[11px] font-semibold flex items-center gap-1" style={{ color: 'var(--muted)' }}>
              <Clock className="w-3.5 h-3.5" aria-hidden />
              {isAr ? 'تاريخ التعليق' : 'Suspension Date'}
            </span>
            <p className="text-xs font-bold" style={{ color: 'var(--text)' }}>
              {formattedSuspensionDate}
            </p>
          </div>

          <div
            className="rounded-xl border p-3.5 space-y-1"
            style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <span className="text-[11px] font-semibold flex items-center gap-1" style={{ color: 'var(--muted)' }}>
              <Activity className="w-3.5 h-3.5" aria-hidden />
              {isAr ? 'إحصائيات الاستخدام اليومي' : 'Daily Usage Statistics'}
            </span>
            <p className="text-xs font-bold tabular-nums" style={{ color: 'var(--text)' }}>
              {isAr
                ? `الروابط: ${protection.usage.daily_link_opens}/${protection.thresholds.daily_link_limit} · التحضير: ${protection.usage.daily_message_preps}/${protection.thresholds.daily_prep_limit}`
                : `Links: ${protection.usage.daily_link_opens}/${protection.thresholds.daily_link_limit} · Preps: ${protection.usage.daily_message_preps}/${protection.thresholds.daily_prep_limit}`}
            </p>
          </div>

          <div
            className="rounded-xl border p-3.5 space-y-1"
            style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <span className="text-[11px] font-semibold block" style={{ color: 'var(--muted)' }}>
              {isAr ? 'سبب التعليق' : 'Suspension Reason'}
            </span>
            <p className="text-xs font-semibold line-clamp-2" style={{ color: 'var(--tone-danger)' }}>
              {protection.suspension_reason ||
                (isAr ? 'تجاوز حدود الاستخدام المسموح بها' : 'Exceeded permitted usage limits')}
            </p>
          </div>
        </div>

        {/* Other Services Unaffected Note + Existing Support Ticket Status */}
        <div
          className="rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
          style={{
            background: 'var(--surface)',
            borderColor: 'var(--border)',
            color: 'var(--muted)',
          }}
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--tone-success)' }} aria-hidden />
            <span>
              {isAr
                ? 'جميع خدمات متجرك الأخرى (الطلبات، المنتجات، الدفع، الشحن، والبيانات) تعمل بشكل طبيعي دون أي تأثر.'
                : 'All other store services (orders, products, checkout, shipping, and store data) remain fully operational and unaffected.'}
            </span>
          </div>

          {submittedTicket ? (
            <span
              className="px-2.5 py-1 rounded-lg font-bold text-[11px] shrink-0"
              style={{
                background: 'color-mix(in srgb, var(--accent) 14%, transparent)',
                color: 'var(--accent)',
              }}
            >
              {isAr
                ? `طلب دعم مسجل (${submittedTicket.id}) · ${submittedTicket.status === 'open' ? 'مفتوح' : submittedTicket.status === 'in_review' ? 'قيد المراجعة' : 'مغلق'}`
                : `Support Ticket (${submittedTicket.id}) · ${submittedTicket.status}`}
            </span>
          ) : null}
        </div>
      </div>

      {/* Technical Support Request Modal */}
      {modalOpen ? (
        <GlobalModal
          isOpen
          onClose={() => setModalOpen(false)}
          dir={isAr ? 'rtl' : 'ltr'}
          aria-label={isAr ? 'التواصل مع الدعم الفني' : 'Contact Technical Support'}
        >
          <div
            className="rounded-2xl border shadow-2xl max-w-xl w-full overflow-hidden flex flex-col max-h-[90vh]"
            style={{
              background: 'var(--surface)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
              fontFamily: 'var(--font-ui)',
            }}
          >
            <div
              className="p-5 border-b flex items-center justify-between gap-3"
              style={{
                borderColor: 'var(--border)',
                background: 'var(--portal-cta)',
                color: '#ffffff',
              }}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                  style={{ background: 'rgba(255,255,255,0.16)' }}
                >
                  <Headphones className="w-5 h-5" aria-hidden />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-bold truncate">
                    {isAr ? 'طلب مراجعة وإعادة تفعيل واتساب' : 'WhatsApp Reactivation Support Request'}
                  </h3>
                  <p className="text-xs opacity-90 truncate">
                    {isAr
                      ? 'سيتم إشعار إدارة منصة سوق بوينت ببيانات المتجر والاستخدام تلقائياً'
                      : 'Souq Point platform administration will be notified with your store diagnostics'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg cursor-pointer"
                style={{ color: '#ffffff' }}
                aria-label={isAr ? 'إغلاق' : 'Close'}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitSupport} className="p-5 space-y-4 overflow-y-auto">
              {/* Auto-attached details */}
              <div
                className="rounded-xl border p-4 space-y-2.5 text-xs"
                style={{
                  background: 'color-mix(in srgb, var(--accent) 6%, var(--surface))',
                  borderColor: 'var(--border)',
                }}
              >
                <p className="font-bold text-xs" style={{ color: 'var(--text)' }}>
                  {isAr ? 'البيانات المرفقة تلقائياً مع الطلب:' : 'Automatically Included Request Details:'}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <span style={{ color: 'var(--muted)' }}>{isAr ? 'معرّف المتجر: ' : 'Store ID: '}</span>
                    <strong className="font-mono">{protection.store_id}</strong>
                  </div>
                  {storeName ? (
                    <div>
                      <span style={{ color: 'var(--muted)' }}>{isAr ? 'المتجر: ' : 'Store: '}</span>
                      <strong>{storeName}</strong>
                    </div>
                  ) : null}
                  <div>
                    <span style={{ color: 'var(--muted)' }}>{isAr ? 'تاريخ التعليق: ' : 'Suspension Date: '}</span>
                    <strong>{formattedSuspensionDate}</strong>
                  </div>
                  <div>
                    <span style={{ color: 'var(--muted)' }}>{isAr ? 'الاستخدام اليومي: ' : 'Daily Usage: '}</span>
                    <strong>
                      {protection.usage.daily_link_opens}/{protection.thresholds.daily_link_limit} (
                      {isAr ? 'روابط' : 'links'}) · {protection.usage.daily_message_preps}/
                      {protection.thresholds.daily_prep_limit} ({isAr ? 'تحضير' : 'preps'})
                    </strong>
                  </div>
                </div>
                <div>
                  <span style={{ color: 'var(--muted)' }}>{isAr ? 'سبب التعليق: ' : 'Suspension Reason: '}</span>
                  <strong style={{ color: 'var(--tone-danger)' }}>
                    {protection.suspension_reason ||
                      (isAr ? 'تجاوز حدود الاستخدام المسموح بها' : 'Exceeded permitted usage limits')}
                  </strong>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold" style={{ color: 'var(--text)' }}>
                  {isAr ? 'ملاحظات إضافية لفريق الدعم (اختياري)' : 'Additional details for Technical Support (optional)'}
                </label>
                <textarea
                  rows={4}
                  value={merchantNote}
                  onChange={(e) => setMerchantNote(e.target.value)}
                  placeholder={
                    isAr
                      ? 'اشرح طبيعة استخدامك لخدمة واتساب أو طلبك لرفع الحدود وإعادة التفعيل…'
                      : 'Explain your WhatsApp usage context or request a threshold review and service reactivation…'
                  }
                  className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none"
                  style={{
                    background: 'var(--input-bg)',
                    color: 'var(--input-fg)',
                    borderColor: 'var(--input-border)',
                  }}
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border text-xs font-bold cursor-pointer"
                  style={{
                    background: 'var(--surface)',
                    borderColor: 'var(--border)',
                    color: 'var(--text)',
                  }}
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                  style={{
                    background: 'var(--portal-cta)',
                    color: '#ffffff',
                  }}
                >
                  <Send className="w-3.5 h-3.5" aria-hidden />
                  <span>
                    {submitting
                      ? isAr
                        ? 'جارٍ الإرسال…'
                        : 'Submitting…'
                      : isAr
                        ? 'إرسال طلب الدعم الفني'
                        : 'Submit Support Request'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </GlobalModal>
      ) : null}
    </>
  );
};
