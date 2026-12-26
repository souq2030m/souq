import React from 'react';
import { ShieldCheck, AlertTriangle } from 'lucide-react';
import { usePrefs } from '../../../i18n/PrefsContext';
import type { WhatsAppStoreProtectionStatus } from '../../../types/whatsapp';

interface Props {
  protection: WhatsAppStoreProtectionStatus;
}

export const WhatsAppUsageMeterBanner: React.FC<Props> = ({ protection }) => {
  const { locale } = usePrefs();
  const isAr = locale === 'ar';

  const usage = protection?.usage;
  const thresholds = protection?.thresholds;
  if (!usage || !thresholds) {
    return null;
  }

  const highUsage =
    usage.daily_link_utilization_pct >= 80 ||
    usage.hourly_link_utilization_pct >= 80 ||
    usage.daily_prep_utilization_pct >= 80;

  const toneColor = highUsage ? 'var(--tone-warn)' : 'var(--tone-success)';

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="rounded-2xl border p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
      style={{
        background: 'var(--surface)',
        borderColor: highUsage
          ? 'color-mix(in srgb, var(--tone-warn) 40%, var(--border))'
          : 'var(--border)',
        color: 'var(--text)',
        fontFamily: 'var(--font-ui)',
      }}
    >
      <div className="flex items-start gap-3 min-w-0">
        <div
          className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
          style={{
            background: `color-mix(in srgb, ${toneColor} 14%, transparent)`,
            color: toneColor,
          }}
        >
          {highUsage ? (
            <AlertTriangle className="w-4 h-4" aria-hidden />
          ) : (
            <ShieldCheck className="w-4 h-4" aria-hidden />
          )}
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold" style={{ color: 'var(--text)' }}>
              {isAr ? 'حماية استخدام واتساب — نشط' : 'WhatsApp Usage Protection — Active'}
            </span>
            {highUsage ? (
              <span
                className="px-2 py-0.5 rounded-full text-[10px] font-bold"
                style={{
                  background: 'color-mix(in srgb, var(--tone-warn) 16%, transparent)',
                  color: 'var(--tone-warn)',
                }}
              >
                {isAr ? 'قريب من الحد المسموح' : 'Approaching Limit'}
              </span>
            ) : null}
          </div>
          <p className="text-[11px] mt-0.5" style={{ color: 'var(--muted)' }}>
            {isAr
              ? 'يتم فتح الروابط الرسمية عبر واتساب مع إرسال يدوي من التاجر. تجاوز الحدود يؤدي لتعليق الخدمة تلقائياً لحماية المتجر.'
              : 'Official WhatsApp links require manual Send. Exceeding configured thresholds automatically suspends WhatsApp for this store only.'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2.5 shrink-0">
        <div
          className="rounded-xl border px-3 py-2 text-center"
          style={{
            background: 'color-mix(in srgb, var(--accent) 6%, var(--surface))',
            borderColor: 'var(--border)',
          }}
        >
          <div className="text-[10px] font-semibold" style={{ color: 'var(--muted)' }}>
            {isAr ? 'روابط الساعة' : 'Hourly Links'}
          </div>
          <div className="text-xs font-bold tabular-nums mt-0.5" style={{ color: 'var(--text)' }}>
            {usage.hourly_link_opens} / {thresholds.hourly_link_limit}
          </div>
        </div>
        <div
          className="rounded-xl border px-3 py-2 text-center"
          style={{
            background: 'color-mix(in srgb, var(--accent) 6%, var(--surface))',
            borderColor: 'var(--border)',
          }}
        >
          <div className="text-[10px] font-semibold" style={{ color: 'var(--muted)' }}>
            {isAr ? 'روابط اليوم' : 'Daily Links'}
          </div>
          <div className="text-xs font-bold tabular-nums mt-0.5" style={{ color: 'var(--text)' }}>
            {usage.daily_link_opens} / {thresholds.daily_link_limit}
          </div>
        </div>
        <div
          className="rounded-xl border px-3 py-2 text-center"
          style={{
            background: 'color-mix(in srgb, var(--accent) 6%, var(--surface))',
            borderColor: 'var(--border)',
          }}
        >
          <div className="text-[10px] font-semibold" style={{ color: 'var(--muted)' }}>
            {isAr ? 'تحضير اليوم' : 'Daily Preps'}
          </div>
          <div className="text-xs font-bold tabular-nums mt-0.5" style={{ color: 'var(--text)' }}>
            {usage.daily_message_preps} / {thresholds.daily_prep_limit}
          </div>
        </div>
      </div>
    </div>
  );
};
