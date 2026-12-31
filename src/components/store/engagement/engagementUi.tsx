import React from 'react';
import { MessageCircle, Star } from 'lucide-react';
import { handleImageError } from '../../../utils/imageFallback';

export function engagementWhen(iso: string, isAr: boolean): string {
  const t = Date.parse(iso);
  if (!t) return iso || '—';
  const diff = Date.now() - t;
  const mins = Math.round(diff / 60000);
  if (mins < 1) return isAr ? 'الآن' : 'Just now';
  if (mins < 60) return isAr ? `منذ ${mins} دقيقة` : `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return isAr ? `منذ ${hours} ساعة` : `${hours} hours ago`;
  const days = Math.round(hours / 24);
  return isAr ? `منذ ${days} يوم` : `${days} day${days === 1 ? '' : 's'} ago`;
}

export function EngagementTabs({
  active,
  isAr,
  onChange,
}: {
  active: 'questions' | 'reviews';
  isAr: boolean;
  onChange: (tab: 'questions' | 'reviews') => void;
}) {
  const items = [
    { id: 'questions' as const, label: isAr ? 'الأسئلة' : 'Questions' },
    { id: 'reviews' as const, label: isAr ? 'التقييمات' : 'Reviews' },
  ];
  return (
    <div className="inline-flex rounded-full p-1 gap-1" style={{ background: 'color-mix(in srgb, var(--accent) 10%, var(--surface))' }}>
      {items.map((item) => {
        const on = item.id === active;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onChange(item.id)}
            className="px-4 py-1.5 rounded-full text-sm font-bold"
            style={{
              background: on ? 'var(--portal-cta)' : 'transparent',
              color: on ? '#fff' : 'var(--text)',
            }}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

export function EngagementKpi({
  label,
  value,
  hint,
  tone = 'plain',
  icon,
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: 'plain' | 'warn';
  icon?: React.ReactNode;
}) {
  return (
    <div
      className="rounded-2xl border p-4 min-w-0"
      style={{
        background: tone === 'warn' ? 'color-mix(in srgb, #f59e0b 12%, var(--surface))' : 'var(--surface)',
        borderColor: tone === 'warn' ? 'color-mix(in srgb, #f59e0b 35%, var(--border))' : 'var(--border)',
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>{label}</div>
          <div className="text-2xl font-black mt-1 truncate" style={{ color: 'var(--text)' }}>{value}</div>
          {hint ? <div className="text-[11px] mt-1" style={{ color: 'var(--muted)' }}>{hint}</div> : null}
        </div>
        <div className="shrink-0" style={{ color: 'var(--accent)' }}>{icon}</div>
      </div>
    </div>
  );
}

export function EngagementStatus({
  kind,
  isAr,
  pendingLabel,
}: {
  kind: 'pending' | 'answered' | 'published' | 'hidden';
  isAr: boolean;
  pendingLabel?: string;
}) {
  const map = {
    pending: { bg: 'rgba(245,158,11,0.14)', fg: '#b45309', en: 'Pending Reply', ar: 'بانتظار الرد' },
    answered: { bg: 'rgba(16,185,129,0.14)', fg: '#047857', en: 'Answered', ar: 'تم الرد' },
    published: { bg: 'rgba(16,185,129,0.14)', fg: '#047857', en: 'Published', ar: 'منشور' },
    hidden: { bg: 'rgba(100,116,139,0.14)', fg: '#334155', en: 'Hidden', ar: 'مخفي' },
  }[kind];
  const label = kind === 'pending' && pendingLabel ? pendingLabel : isAr ? map.ar : map.en;
  return (
    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold" style={{ background: map.bg, color: map.fg }}>
      {label}
    </span>
  );
}

export function ProductThumb({ src, alt }: { src: string; alt: string }) {
  if (!src) {
    return <div className="w-10 h-10 rounded-lg" style={{ background: 'color-mix(in srgb, var(--accent) 12%, var(--surface))' }} />;
  }
  return (
    <img
      src={src}
      alt={alt}
      width={40}
      height={40}
      loading="lazy"
      onError={handleImageError}
      className="w-10 h-10 rounded-lg object-cover"
    />
  );
}

export function Stars({ rating }: { rating: number }) {
  const n = Math.round(rating);
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${rating}`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} className="w-3.5 h-3.5" fill={i <= n ? '#f5b942' : 'none'} color={i <= n ? '#f5b942' : 'var(--muted)'} />
      ))}
      <span className="ms-1 text-xs font-bold" style={{ color: 'var(--text)' }}>{rating.toFixed(1)}</span>
    </span>
  );
}

export function EngagementTitle({
  isAr,
  title,
  subtitle,
}: {
  isAr: boolean;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="flex items-start gap-3 min-w-0">
      <span className="w-11 h-11 rounded-2xl inline-flex items-center justify-center shrink-0" style={{ background: 'color-mix(in srgb, var(--accent) 14%, var(--surface))', color: 'var(--accent)' }}>
        <MessageCircle className="w-5 h-5" />
      </span>
      <div className="min-w-0">
        <h1 className="text-xl sm:text-2xl font-black" style={{ color: 'var(--text)', fontFamily: 'var(--font-ui)' }}>{title}</h1>
        <p className="text-sm mt-0.5" style={{ color: 'var(--muted)' }}>{subtitle}</p>
        <span className="sr-only">{isAr ? 'تفاعل العملاء' : 'Customer Engagement'}</span>
      </div>
    </div>
  );
}
