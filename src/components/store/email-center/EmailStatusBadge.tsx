import React from 'react';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Clock,
  Eye,
  MailCheck,
  MousePointerClick,
  Send,
  ShoppingCart,
  Calendar,
  XCircle,
} from 'lucide-react';
import { renderEmailPreviewText } from '../../../services/emailCenterService';
import { SOUQ_POINT_BRAND } from '../../../brand/souqPointBrand';

function merchantEmailLogo(logoUrl?: string): string {
  const url = (logoUrl || '').trim();
  if (!url) return '';
  const low = url.toLowerCase();
  if (low.includes('souq-point-logo') || low.includes('souq-placeholder')) return '';
  if (/hibrew_ksa_logo_(dark|light)/i.test(url)) return '';
  return url;
}

export const EmailStatusBadge: React.FC<{ status: string; isAr: boolean }> = ({ status, isAr }) => {
  const s = (status || '').toLowerCase();
  const map: Record<string, { bg: string; fg: string; en: string; ar: string; icon: React.ElementType }> = {
    completed: { bg: 'rgba(16,185,129,0.16)', fg: '#10b981', en: 'Completed', ar: 'مكتملة', icon: CheckCircle2 },
    delivered: { bg: 'rgba(16,185,129,0.16)', fg: '#10b981', en: 'Delivered', ar: 'تم التسليم', icon: MailCheck },
    sent: { bg: 'rgba(20,184,166,0.16)', fg: '#14b8a6', en: 'Sent', ar: 'مرسلة', icon: Send },
    opened: { bg: 'rgba(34,211,238,0.18)', fg: '#06b6d4', en: 'Opened', ar: 'مفتوحة', icon: Eye },
    clicked: { bg: 'rgba(245,195,91,0.2)', fg: '#d97706', en: 'Clicked', ar: 'تم النقر', icon: MousePointerClick },
    scheduled: { bg: 'rgba(59,130,246,0.16)', fg: '#3b82f6', en: 'Scheduled', ar: 'مجدولة', icon: Clock },
    queued: { bg: 'rgba(59,130,246,0.16)', fg: '#3b82f6', en: 'Queued', ar: 'في الانتظار', icon: Clock },
    sending: { bg: 'rgba(59,130,246,0.16)', fg: '#3b82f6', en: 'Sending', ar: 'جاري الإرسال', icon: Send },
    draft: { bg: 'rgba(148,163,184,0.18)', fg: '#64748b', en: 'Draft', ar: 'مسودة', icon: Clock },
    paused: { bg: 'rgba(245,158,11,0.18)', fg: '#d97706', en: 'Paused', ar: 'متوقفة', icon: Clock },
    bounced: { bg: 'rgba(168,85,247,0.16)', fg: '#9333ea', en: 'Bounced', ar: 'مرتدة', icon: AlertTriangle },
    failed: { bg: 'rgba(239,68,68,0.16)', fg: '#ef4444', en: 'Failed', ar: 'فشلت', icon: XCircle },
    blocked: { bg: 'rgba(245,158,11,0.18)', fg: '#d97706', en: 'Blocked', ar: 'محظورة', icon: Ban },
    not_configured: { bg: 'rgba(245,158,11,0.18)', fg: '#d97706', en: 'Not Configured', ar: 'غير مُعدّ', icon: AlertTriangle },
  };
  const cfg = map[s] || map.draft;
  const Icon = cfg.icon;
  return (
    <span className="emc-status-pill" style={{ background: cfg.bg, color: cfg.fg }}>
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{isAr ? cfg.ar : cfg.en}</span>
    </span>
  );
};

export const EmailTypePill: React.FC<{ type: string; isAr: boolean }> = ({ type, isAr }) => {
  const t = (type || '').toLowerCase();
  const labels: Record<string, { en: string; ar: string }> = {
    order: { en: 'Order', ar: 'طلب' },
    customer: { en: 'Customer', ar: 'عميل' },
    marketing: { en: 'Marketing', ar: 'تسويق' },
    campaign: { en: 'Campaign', ar: 'حملة' },
    automation: { en: 'Automation', ar: 'أتمتة' },
    test: { en: 'Test', ar: 'اختبار' },
  };
  const lbl = labels[t] || { en: t || 'Email', ar: 'بريد' };
  return (
    <span
      className="px-2 py-0.5 rounded-full text-[11px] font-bold"
      style={{ background: 'var(--emc-teal-soft)', color: 'var(--emc-brand)' }}
    >
      {isAr ? lbl.ar : lbl.en}
    </span>
  );
};

interface BrandedPreviewProps {
  storeName: string;
  logoUrl?: string;
  brandColor?: string;
  subject: string;
  body: string;
  ctaLabel?: string;
  showOrderCard?: boolean;
  showUnsubscribe?: boolean;
  language: 'ar' | 'en';
  footerText?: string;
}

export const EmailBrandedPreview: React.FC<BrandedPreviewProps> = ({
  storeName,
  logoUrl,
  brandColor = '#14b8a6',
  subject,
  body,
  ctaLabel,
  showOrderCard = false,
  showUnsubscribe = false,
  language,
  footerText,
}) => {
  const isRtl = language === 'ar';
  const sample = {
    customerName: isRtl ? 'سارة أحمد' : 'Sara Ahmed',
    storeName,
    orderNumber: 'SP-10456',
    orderTotal: '345.00',
    orderDate: isRtl ? '20 ديسمبر 2026' : 'Dec 20, 2026',
    courierName: isRtl ? 'سمسا إكسبرس' : 'SMSA Express',
    trackingNumber: 'TRK-882491',
    couponCode: 'SAVE15',
    productName: isRtl ? 'المجموعة المميزة' : 'Signature Collection',
  };

  const renderedSubject = renderEmailPreviewText(subject || '', sample);
  const renderedBody = renderEmailPreviewText(body || '', sample);
  const merchantLogo = merchantEmailLogo(logoUrl);

  return (
    <div
      className="rounded-2xl overflow-hidden border shadow-md bg-white text-slate-900"
      style={{ borderColor: 'var(--emc-border)' }}
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      <div className="px-5 py-4 text-center" style={{ background: SOUQ_POINT_BRAND.logoNavy }}>
        <span className="inline-flex items-center justify-center rounded-xl bg-white px-3 py-2">
          <img
            src={SOUQ_POINT_BRAND.logoUrl}
            alt={isRtl ? SOUQ_POINT_BRAND.nameAr : SOUQ_POINT_BRAND.nameEn}
            className="h-12 max-w-[200px] object-contain"
          />
        </span>
      </div>
      <div className="px-5 pt-4 pb-2 text-center bg-white">
        {merchantLogo ? (
          <img
            src={merchantLogo}
            alt={storeName}
            className="h-12 max-w-[180px] object-contain mx-auto"
          />
        ) : (
          <div className="text-lg font-black tracking-tight" style={{ color: SOUQ_POINT_BRAND.logoNavy }}>
            {storeName}
          </div>
        )}
        <div className="mt-2 text-sm font-bold" style={{ color: '#8a7040' }}>
          {isRtl ? 'منصة المتاجر السعودية' : 'Saudi Stores Platform'}
        </div>
      </div>

      {/* Email Body */}
      <div className="p-5 space-y-4">
        <h3 className="text-base sm:text-lg font-extrabold text-slate-900 leading-snug">
          {renderedSubject || (isRtl ? 'عنوان البريد الإلكتروني' : 'Email Subject Line')}
        </h3>

        <div className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line">
          {renderedBody || (isRtl ? 'محتوى الرسالة سيظهر هنا...' : 'Your email content will appear here...')}
        </div>

        {showOrderCard ? (
          <div className="rounded-xl bg-slate-100 border border-slate-200 p-3.5 space-y-2 text-xs text-slate-800">
            <div className="flex items-center gap-2 font-bold">
              <ShoppingCart className="w-3.5 h-3.5 text-teal-600 shrink-0" />
              <span>
                {isRtl ? 'رقم الطلب:' : 'Order Number:'} #{sample.orderNumber}
              </span>
            </div>
            <div className="flex items-center gap-2 font-semibold text-slate-600">
              <Calendar className="w-3.5 h-3.5 text-teal-600 shrink-0" />
              <span>
                {isRtl ? 'تاريخ الطلب:' : 'Order Date:'} {sample.orderDate}
              </span>
            </div>
          </div>
        ) : null}

        {ctaLabel ? (
          <div className="pt-1 text-center">
            <span
              className="inline-block px-6 py-2.5 rounded-xl text-white text-xs font-extrabold shadow-sm"
              style={{ background: brandColor }}
            >
              {ctaLabel}
            </span>
          </div>
        ) : null}
      </div>

      {/* Footer */}
      <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 text-center space-y-1">
        <p className="text-[11px] text-slate-500">
          {footerText ||
            (isRtl
              ? `هذه الرسالة مرسلة من ${storeName} عبر سوق بوينت.`
              : `This email was sent by ${storeName} via Souq Point.`)}
        </p>
        {showUnsubscribe ? (
          <p className="text-[11px] text-slate-400 underline">
            {isRtl ? 'إلغاء الاشتراك في الرسائل التسويقية' : 'Unsubscribe from marketing emails'}
          </p>
        ) : null}
      </div>
    </div>
  );
};
