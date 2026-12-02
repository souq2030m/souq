import React, { memo, useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  CheckCircle2,
  MapPin,
  ShieldAlert,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react';
import { Locale, ProductItem, ThemeConfig } from '../../types/theme';

export type PopupAlertVariant = 'success' | 'error' | 'warning';

export interface PopupAlertItem {
  id: string;
  variant: PopupAlertVariant;
  title: string;
  message: string;
  durationMs?: number;
}

export interface RecentRealOrderNotice {
  orderId: string;
  firstName: string;
  city: { en: string; ar: string };
  productId: string;
  productTitle: { en: string; ar: string };
  productImage: string;
  createdAt: string;
}

/* ============================================================================
 * 1. COLOR-CODED ANIMATED POPUP ALERT STACK
 *    - Green Popup (Success)
 *    - Red Popup (Error / Security Block)
 *    - Orange Popup (Warning / API Notice)
 * ========================================================================== */
export const PopupAlertStack: React.FC<{
  alerts: PopupAlertItem[];
  onDismiss: (id: string) => void;
}> = memo(function PopupAlertStack({ alerts, onDismiss }) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <div
      aria-live="polite"
      className="fixed top-20 end-4 sm:end-6 z-[70] flex flex-col gap-2.5 w-[350px] max-w-[calc(100vw-2rem)] pointer-events-none"
    >
      <AnimatePresence initial={false}>
        {alerts.map((alert) => {
          const isSuccess = alert.variant === 'success';
          const isError = alert.variant === 'error';

          const styleMap = isSuccess
            ? {
                shell:
                  'border-emerald-500/45 bg-emerald-50/98 dark:bg-[#0D2218]/98 text-emerald-950 dark:text-emerald-50 shadow-[0_18px_40px_-14px_rgba(16,185,129,0.45)]',
                iconWrap: 'bg-emerald-600 text-white',
                bar: 'bg-emerald-500',
                Icon: CheckCircle2,
              }
            : isError
              ? {
                  shell:
                    'border-rose-500/50 bg-rose-50/98 dark:bg-[#2A0E14]/98 text-rose-950 dark:text-rose-50 shadow-[0_18px_40px_-14px_rgba(225,29,72,0.45)]',
                  iconWrap: 'bg-rose-600 text-white',
                  bar: 'bg-rose-500',
                  Icon: ShieldAlert,
                }
              : {
                  shell:
                    'border-orange-500/50 bg-orange-50/98 dark:bg-[#2A1908]/98 text-orange-950 dark:text-orange-50 shadow-[0_18px_40px_-14px_rgba(249,115,22,0.45)]',
                  iconWrap: 'bg-orange-500 text-white',
                  bar: 'bg-orange-500',
                  Icon: AlertTriangle,
                };

          const IconComp = styleMap.Icon;
          const durationSec = (alert.durationMs ?? 1800) / 1000;

          return (
            <motion.div
              key={alert.id}
              role={isError ? 'alert' : 'status'}
              initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, x: 18, scale: 0.97 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: 18, scale: 0.96 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              className={`pointer-events-auto relative overflow-hidden rounded-xl border-2 px-3.5 py-2.5 ${styleMap.shell}`}
            >
              <div className="flex items-start gap-3">
                <span
                  className={`mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl shadow-xs ${styleMap.iconWrap}`}
                >
                  <IconComp className="h-4.5 w-4.5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold leading-snug">{alert.title}</p>
                  <p className="mt-0.5 text-[11.5px] opacity-90 leading-relaxed">{alert.message}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onDismiss(alert.id)}
                  aria-label="Dismiss notification"
                  className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full opacity-70 hover:opacity-100 hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              {/* Animated Color Progress Strip */}
              {!prefersReducedMotion && (
                <motion.div
                  initial={{ scaleX: 1 }}
                  animate={{ scaleX: 0 }}
                  transition={{ duration: durationSec, ease: 'linear' }}
                  style={{ transformOrigin: 'left' }}
                  className={`absolute inset-x-0 bottom-0 h-1 ${styleMap.bar}`}
                />
              )}
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
});

/* ============================================================================
 * 2. LIVE RECENT ORDERS POPUP ON HOMEPAGE (Last 3 Real DB Orders ONLY — Zero Fake Data)
 *    Shows real product photo + verified first name + Saudi city + click-to-shop
 *    Fully customizable in Theme Customizer (Show/Hide, Position, Max 1-3, Interval)
 * ========================================================================== */
function formatRelativeAgo(iso: string, locale: Locale): string {
  const diffSec = Math.max(5, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return locale === 'ar' ? 'الآن' : 'Just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return locale === 'ar' ? `منذ ${mins} د` : `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return locale === 'ar' ? `منذ ${hrs} س` : `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return locale === 'ar' ? `منذ ${days} يوم` : `${days}d ago`;
}

export const RecentOrdersLivePopup: React.FC<{
  recentOrders: RecentRealOrderNotice[];
  config: ThemeConfig;
  locale: Locale;
  isHomePage: boolean;
  onOpenProduct: (product: ProductItem) => void;
}> = memo(function RecentOrdersLivePopup({
  recentOrders,
  config,
  locale,
  isHomePage,
  onOpenProduct,
}) {
  const settings = config.recentOrdersPopup ?? {
    enabled: true,
    position: 'start',
    maxVisible: 3,
    intervalSeconds: 6,
  };
  const [dismissed, setDismissed] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const prefersReducedMotion = useReducedMotion();

  const items = recentOrders.slice(0, Math.min(3, Math.max(1, settings.maxVisible)));

  useEffect(() => {
    if (!settings.enabled || !isHomePage || dismissed || items.length <= 1) return;
    const ms = Math.max(3500, (settings.intervalSeconds || 6) * 1000);
    const id = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % items.length);
    }, ms);
    return () => window.clearInterval(id);
  }, [dismissed, isHomePage, items.length, settings.enabled, settings.intervalSeconds]);

  // Never show fake/placeholder orders — only renders when real persisted orders exist!
  if (!settings.enabled || !isHomePage || dismissed || items.length === 0) {
    return null;
  }

  const current = items[activeIdx % items.length];
  if (!current) return null;

  const matchedProduct =
    config.catalog.find((p) => p.id === current.productId) ?? config.catalog[0];
  const imgSrc = current.productImage || matchedProduct?.primaryImage || '';
  const posClass = settings.position === 'end' ? 'end-5 bottom-24' : 'start-5 bottom-5';

  return (
    <div className={`fixed ${posClass} z-40 max-w-[330px] w-[calc(100vw-2.5rem)] sm:w-[325px]`}>
      <AnimatePresence mode="wait">
        <motion.div
          key={current.orderId}
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 18, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.96 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="relative overflow-hidden rounded-2xl border border-emerald-500/30 bg-[var(--theme-header-bg)]/98 p-3 shadow-[0_20px_48px_-16px_rgba(20,14,18,0.42)]"
        >
          <div className="flex items-center gap-3">
            {/* Real Product Image */}
            <button
              type="button"
              onClick={() => matchedProduct && onOpenProduct(matchedProduct)}
              className="relative h-16 w-14 shrink-0 overflow-hidden rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg-secondary)] cursor-pointer"
            >
              {imgSrc ? (
                <img
                  src={imgSrc}
                  alt={current.productTitle[locale]}
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover object-top"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-[var(--theme-primary)]">
                  <ShoppingBag className="h-5 w-5" />
                </div>
              )}
              <span className="absolute bottom-1 end-1 inline-flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-white shadow-xs">
                <CheckCircle2 className="h-2.5 w-2.5" aria-hidden="true" />
              </span>
            </button>

            {/* Real Verified Order Info */}
            <div className="min-w-0 flex-1 pe-4">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                <span>
                  {locale === 'ar' ? 'طلب حقيقي مؤكد للتو' : 'Verified Recent Order'}
                </span>
              </div>
              <p className="mt-0.5 text-xs font-semibold text-[var(--theme-text)] line-clamp-1">
                {current.firstName}{' '}
                <span className="font-normal text-[var(--theme-text-muted)]">
                  {locale === 'ar' ? 'اشترى' : 'ordered'}
                </span>{' '}
                {current.productTitle[locale]}
              </p>
              <div className="mt-1 flex items-center justify-between gap-2 text-[10.5px] text-[var(--theme-text-muted)]">
                <span className="inline-flex items-center gap-1 truncate">
                  <MapPin className="h-3 w-3 text-[var(--theme-primary)] shrink-0" aria-hidden="true" />
                  <span className="truncate">{current.city[locale]}</span>
                </span>
                <span className="font-theme-mono shrink-0">
                  {formatRelativeAgo(current.createdAt, locale)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setDismissed(true)}
              aria-label={locale === 'ar' ? 'إغلاق الإشعار' : 'Dismiss recent order alert'}
              className="absolute top-2 end-2 inline-flex h-6 w-6 items-center justify-center rounded-full text-[var(--theme-text-muted)] hover:bg-[var(--theme-bg-secondary)] hover:text-[var(--theme-text)] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {/* 3-Order Live Indicator Dots */}
          {items.length > 1 && (
            <div className="mt-2 flex items-center justify-between border-t border-[var(--theme-border)]/70 pt-1.5">
              <span className="text-[10px] text-[var(--theme-text-muted)]">
                {locale === 'ar'
                  ? `آخر ${items.length} طلبات مؤكدة`
                  : `Last ${items.length} verified orders`}
              </span>
              <div className="flex items-center gap-1">
                {items.map((o, i) => (
                  <button
                    key={o.orderId}
                    type="button"
                    onClick={() => setActiveIdx(i)}
                    aria-label={`Order ${i + 1}`}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      i === activeIdx % items.length
                        ? 'w-4 bg-emerald-500'
                        : 'w-1.5 bg-[var(--theme-border)]'
                    }`}
                  />
                ))}
              </div>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
});
