import React, { memo, useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { BadgeCheck, ChevronLeft, ChevronRight, ShieldCheck, Star } from 'lucide-react';
import type {
  BrandsClientsBrandItem,
  BrandsClientsClientItem,
  Locale,
  ThemeConfig,
} from '../../types/theme';
import { localeText } from '../../utils/formatters';
import {
  applyMax,
  brandLabel,
  resolveBrandItems,
  resolveClientItems,
  shapeClass,
} from '../../utils/brandsClientsRail';
import { getStoreBrands } from '../../../../components/store/StoreBrandsView';

/* ============================================================================
 * 1. AUTHENTIC OFFICIAL WHATSAPP VECTOR BRAND ICON
 * ========================================================================== */
export const WhatsAppBrandIcon: React.FC<{ className?: string }> = ({ className = 'h-4 w-4' }) => (
  <svg
    viewBox="0 0 32 32"
    fill="currentColor"
    aria-hidden="true"
    className={className}
  >
    <path d="M16.01 3.2c-7.07 0-12.8 5.73-12.8 12.8 0 2.26.59 4.46 1.71 6.4L3.1 28.9l6.67-1.75a12.75 12.75 0 0 0 6.24 1.62h.01c7.06 0 12.8-5.73 12.8-12.8 0-3.42-1.33-6.64-3.75-9.05a12.72 12.72 0 0 0-9.06-3.72zm0 23.4h-.01a10.6 10.6 0 0 1-5.41-1.48l-.39-.23-3.96 1.04 1.06-3.86-.25-.4a10.62 10.62 0 0 1-1.63-5.67c0-5.86 4.77-10.63 10.64-10.63 2.84 0 5.51 1.11 7.52 3.12a10.56 10.56 0 0 1 3.11 7.52c0 5.87-4.77 10.6-10.68 10.6zm5.83-7.95c-.32-.16-1.89-.93-2.18-1.04-.29-.11-.5-.16-.72.16-.21.32-.82 1.04-1.01 1.25-.19.21-.37.24-.69.08-.32-.16-1.35-.5-2.57-1.58-.95-.85-1.59-1.89-1.78-2.21-.19-.32-.02-.49.14-.65.14-.14.32-.37.48-.56.16-.19.21-.32.32-.53.11-.21.05-.4-.03-.56-.08-.16-.72-1.73-.98-2.37-.26-.62-.52-.54-.72-.55h-.61c-.21 0-.56.08-.85.4-.29.32-1.12 1.09-1.12 2.66 0 1.57 1.14 3.09 1.3 3.3.16.21 2.25 3.43 5.45 4.81.76.33 1.36.53 1.82.67.76.24 1.46.21 2.01.13.61-.09 1.89-.77 2.15-1.52.27-.75.27-1.38.19-1.52-.08-.13-.29-.21-.61-.37z" />
  </svg>
);

/* ============================================================================
 * 2. AUTHENTIC SAUDI PAYMENT & SHIPPING CARRIER BRAND BADGES (CRISP SVGs)
 * ========================================================================== */
export const PaymentAndCarrierBadges: React.FC<{ locale: Locale; compact?: boolean }> = memo(
  function PaymentAndCarrierBadges({ locale, compact = false }) {
    const pad = compact ? 'px-2.5 py-1.5' : 'px-3.5 py-2';
    return (
      <div className="flex flex-wrap items-center gap-2">
        {/* Mada */}
        <span
          className={`inline-flex items-center gap-1.5 rounded-xl border border-[var(--theme-border)] bg-white dark:bg-[#1A1719] ${pad} shadow-2xs`}
          title="Mada Saudi Payment Network"
        >
          <span className="inline-flex h-4 w-4 items-center justify-center rounded-sm bg-[#0070BA] text-[9px] font-black text-white">
            m
          </span>
          <span className="text-[11px] font-extrabold tracking-tight text-[#004B87] dark:text-sky-300">
            mada مدى
          </span>
        </span>

        {/* Apple Pay */}
        <span
          className={`inline-flex items-center gap-1 rounded-xl border border-[var(--theme-border)] bg-black text-white ${pad} shadow-2xs`}
          title="Apple Pay"
        >
          <svg viewBox="0 0 16 18" fill="currentColor" className="h-3.5 w-3.5" aria-hidden="true">
            <path d="M12.9 9.5c0-2 1.6-3 1.7-3.1-.9-1.4-2.4-1.6-2.9-1.6-1.2-.1-2.4.7-3 .7-.6 0-1.6-.7-2.6-.7-1.3 0-2.6.8-3.2 2-1.4 2.4-.4 5.9 1 7.8.7.9 1.4 2 2.5 1.9 1 0 1.4-.6 2.6-.6 1.2 0 1.5.6 2.6.6 1.1 0 1.7-.9 2.4-1.9.8-1.1 1.1-2.2 1.1-2.2-.1 0-2.2-.8-2.2-2.9zM10.7 3.4c.6-.7 1-1.7.9-2.7-.8 0-1.9.6-2.5 1.3-.5.6-1 1.6-.9 2.6.9.1 1.9-.5 2.5-1.2z" />
          </svg>
          <span className="text-[11px] font-semibold tracking-tight">Pay</span>
        </span>

        {/* Visa */}
        <span
          className={`inline-flex items-center rounded-xl border border-[var(--theme-border)] bg-white dark:bg-[#1A1719] ${pad} shadow-2xs`}
          title="Visa"
        >
          <span className="text-[12px] font-black italic tracking-tighter text-[#1A1F71] dark:text-indigo-300">
            VISA
          </span>
        </span>

        {/* Mastercard */}
        <span
          className={`inline-flex items-center gap-1 rounded-xl border border-[var(--theme-border)] bg-white dark:bg-[#1A1719] ${pad} shadow-2xs`}
          title="Mastercard"
        >
          <span className="inline-flex items-center -space-x-1.5" aria-hidden="true">
            <span className="h-3.5 w-3.5 rounded-full bg-[#EB001B]" />
            <span className="h-3.5 w-3.5 rounded-full bg-[#F79E1B]/90" />
          </span>
          <span className="text-[10.5px] font-bold text-[var(--theme-text)]">Mastercard</span>
        </span>

        {/* Tabby */}
        <span
          className={`inline-flex items-center rounded-xl bg-[#3BFFC0] text-[#111827] ${pad} shadow-2xs`}
          title="Tabby 4x"
        >
          <span className="text-[11px] font-black tracking-tight">tabby</span>
        </span>

        {/* Tamara */}
        <span
          className={`inline-flex items-center rounded-xl bg-gradient-to-r from-[#FF9F7A] to-[#D977C4] text-white ${pad} shadow-2xs`}
          title="Tamara 4x"
        >
          <span className="text-[11px] font-extrabold tracking-tight">tamara</span>
        </span>

        {/* SMSA Express */}
        <span
          className={`inline-flex items-center gap-1 rounded-xl border border-[#FF6B00]/30 bg-[#FFF7F0] dark:bg-[#2B1A0D] ${pad} shadow-2xs`}
          title={locale === 'ar' ? 'سمسا إكسبرس' : 'SMSA Express'}
        >
          <span className="text-[11px] font-black tracking-wide text-[#E65100] dark:text-orange-300">
            SMSA
          </span>
          <span className="text-[9.5px] font-semibold text-[#6D28D9] dark:text-purple-300">
            EXPRESS
          </span>
        </span>

        {/* Aramex */}
        <span
          className={`inline-flex items-center rounded-xl border border-[#DC2626]/30 bg-[#FEF2F2] dark:bg-[#2B1012] ${pad} shadow-2xs`}
          title="Aramex"
        >
          <span className="text-[11px] font-black tracking-tight text-[#DC2626] dark:text-rose-400">
            aramex
          </span>
        </span>
      </div>
    );
  }
);

/* ============================================================================
 * 3. BRANDS + CLIENTS — dynamic · 4 layouts each · shapes · count · mobile carousel
 * ========================================================================== */

function BrandTile({
  item,
  locale,
  shape,
  compact,
  onSelect,
}: {
  item: BrandsClientsBrandItem;
  locale: Locale;
  shape: string;
  compact?: boolean;
  onSelect?: (item: BrandsClientsBrandItem) => void;
}) {
  const label = brandLabel(item, locale);
  const mono = label.slice(0, 2).toUpperCase() || '•';
  const img = String(item.image || '').trim();
  const size = compact ? 'h-12 w-12' : 'h-14 w-14 sm:h-16 sm:w-16';
  const inner = (
    <>
      <span
        className={`${size} ${shape} overflow-hidden border border-[var(--theme-border)] bg-[var(--theme-bg-secondary)] flex items-center justify-center shrink-0`}
      >
        {img ? (
          <img
            src={img}
            alt=""
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
        ) : (
          <span className="font-theme-display text-sm font-bold text-[var(--theme-primary)]">{mono}</span>
        )}
      </span>
      <span className="text-xs sm:text-sm font-semibold line-clamp-2 w-full text-[var(--theme-text)]">
        {label}
      </span>
    </>
  );
  if (onSelect) {
    return (
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onSelect(item);
        }}
        className="relative z-[2] flex flex-col items-center gap-2 text-center min-w-0 cursor-pointer hover:opacity-90 pointer-events-auto"
      >
        {inner}
      </button>
    );
  }
  return <div className="flex flex-col items-center gap-2 text-center min-w-0">{inner}</div>;
}

function ClientCard({
  client,
  locale,
  shape,
  motionEnabled,
  idx,
}: {
  client: BrandsClientsClientItem;
  locale: Locale;
  shape: string;
  motionEnabled: boolean;
  idx: number;
}) {
  const name = localeText(client.name, locale);
  const city = localeText(client.city, locale);
  const quote = localeText(client.quote, locale);
  const piece = localeText(client.productTitle, locale);
  return (
    <motion.article
      initial={motionEnabled ? { opacity: 0, y: 16 } : false}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.4, delay: idx * 0.06 }}
      className="flex flex-col justify-between overflow-hidden rounded-[22px] border border-[var(--theme-border)] bg-[var(--theme-header-bg)] p-5 shadow-[0_14px_34px_-24px_rgba(36,22,26,0.25)] h-full min-w-[240px]"
    >
      <div>
        <div className="flex items-center gap-3.5 mb-4">
          {client.image ? (
            <img
              src={client.image}
              alt=""
              referrerPolicy="no-referrer"
              loading="lazy"
              decoding="async"
              className={`h-14 w-14 ${shape} object-cover border border-[var(--theme-border)] shrink-0`}
            />
          ) : (
            <span
              className={`h-14 w-14 ${shape} bg-[var(--theme-bg-secondary)] border border-[var(--theme-border)] shrink-0`}
            />
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <p className="text-sm font-bold text-[var(--theme-text)] truncate">{name}</p>
              <BadgeCheck className="h-4 w-4 text-emerald-500 shrink-0" aria-hidden="true" />
            </div>
            {city ? <p className="text-[11px] text-[var(--theme-text-muted)]">{city}</p> : null}
            <div className="mt-1 flex items-center gap-0.5 text-amber-400" aria-hidden="true">
              {[0, 1, 2, 3, 4].map((s) => (
                <Star key={s} className="h-3 w-3 fill-current" />
              ))}
            </div>
          </div>
        </div>
        {quote ? (
          <p className="text-xs sm:text-[13px] leading-relaxed text-[var(--theme-text-muted)]">
            “{quote}”
          </p>
        ) : null}
      </div>
      <div className="mt-4 pt-3 border-t border-[var(--theme-border)] flex items-center justify-between text-[11px]">
        <span className="font-semibold text-[var(--theme-primary)] truncate">{piece}</span>
        <span className="text-emerald-600 dark:text-emerald-400 font-semibold shrink-0 ms-2">
          {locale === 'ar' ? 'مشتري موثق' : 'Verified'}
        </span>
      </div>
    </motion.article>
  );
}

export const LuxuryBrandsAndClientsSection: React.FC<{
  config: ThemeConfig;
  locale: Locale;
  isMobilePreview: boolean;
  showDesignSwitchers?: boolean;
  onSelectBrand?: (item: BrandsClientsBrandItem) => void;
}> = memo(function LuxuryBrandsAndClientsSection({
  config,
  locale,
  isMobilePreview,
  showDesignSwitchers = false,
  onSelectBrand,
}) {
  const prefersReducedMotion = useReducedMotion();
  const motionEnabled = config.general.enableAnimations && !prefersReducedMotion;
  const bc = config.brandsClients;
  const [spotIdx, setSpotIdx] = useState(0);
  const [adminBrands, setAdminBrands] = useState(() =>
    getStoreBrands(String(config.identity?.tenantId || '')),
  );
  const isRtl = locale === 'ar';

  useEffect(() => {
    const sid = String(config.identity?.tenantId || '');
    setAdminBrands(getStoreBrands(sid));
    const onUp = (e: Event) => {
      const d = (e as CustomEvent).detail;
      if (d?.storeId && d.storeId !== sid) return;
      setAdminBrands(getStoreBrands(sid));
    };
    window.addEventListener('unityteck-brands-updated', onUp as EventListener);
    return () => window.removeEventListener('unityteck-brands-updated', onUp as EventListener);
  }, [config.identity?.tenantId]);

  const brandShape = shapeClass(bc?.brandShape || 'circle');
  const clientShape = shapeClass(bc?.clientShape || 'rounded');
  const brandsTpl = bc?.brandsTemplate || 'brands_marquee';
  const clientsTpl = bc?.clientsTemplate || 'clients_cards';
  const mobileCarousel = bc?.mobileCarousel !== false;

  const brands = useMemo(
    () => applyMax(resolveBrandItems(config, adminBrands), bc?.maxBrands ?? 8),
    [config, adminBrands, bc?.maxBrands],
  );
  const clients = useMemo(
    () => applyMax(resolveClientItems(config), bc?.maxClients ?? 4),
    [config, bc?.maxClients],
  );

  if (bc?.enabled === false) return null;

  const brandsKicker = localeText(bc?.brandsKicker, locale, locale === 'ar' ? 'شركاؤنا' : 'Partners');
  const brandsTitle = localeText(
    bc?.brandsTitle,
    locale,
    locale === 'ar' ? 'العلامات التجارية' : 'Brands & Partners',
  );
  const clientsKicker = localeText(bc?.clientsKicker, locale, locale === 'ar' ? 'عملاؤنا' : 'Clients');
  const clientsTitle = localeText(
    bc?.clientsTitle,
    locale,
    locale === 'ar' ? 'آراء عملائنا' : 'Trusted by Our Customers',
  );

  const doubled = brands.length > 0 ? [...brands, ...brands] : [];
  const useMobileBrandCarousel =
    mobileCarousel && (isMobilePreview || brandsTpl === 'brands_marquee' || brandsTpl === 'brands_spotlight');

  return (
    <section
      id="clients-brands"
      aria-labelledby="clients-brands-heading"
      className="perf-section w-full bg-[var(--theme-bg)] py-14 sm:py-18 border-b border-[var(--theme-border)] overflow-x-clip"
    >
      <div className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8 space-y-12">
        {/* —— Brands —— */}
        <div className="rounded-[20px] sm:rounded-[26px] border border-[var(--theme-border)] bg-[var(--theme-header-bg)] p-4 sm:p-8 shadow-[0_18px_46px_-28px_rgba(36,22,26,0.2)]">
          <div className="flex flex-col gap-3 sm:gap-5 pb-5 sm:pb-6 border-b border-[var(--theme-border)]">
            <div className="min-w-0 w-full">
              <div className="flex items-center gap-2 text-[10px] sm:text-xs font-semibold tracking-[0.12em] uppercase text-[var(--theme-primary)] mb-1">
                <ShieldCheck className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" aria-hidden="true" />
                <span className="min-w-0 leading-snug">{brandsKicker}</span>
              </div>
              <h2
                id="clients-brands-heading"
                className="font-theme-display w-full text-[20px] sm:text-2xl lg:text-3xl font-semibold leading-snug tracking-tight text-[var(--theme-text)]"
              >
                {brandsTitle}
              </h2>
            </div>
            {showDesignSwitchers ? (
              <p className="text-[10px] text-[var(--theme-text-muted)]">
                {locale === 'ar'
                  ? 'التصميم والشكل والعدد من تخصيص الثيم'
                  : 'Layout · shape · count — Theme Customize'}
              </p>
            ) : null}
          </div>

          {brands.length === 0 ? (
            <p className="mt-6 text-sm text-[var(--theme-text-muted)] text-center py-8 border border-dashed border-[var(--theme-border)] rounded-2xl">
              {locale === 'ar' ? 'لا توجد علامات تجارية بعد' : 'No brands yet'}
            </p>
          ) : brandsTpl === 'brands_marquee' || (useMobileBrandCarousel && isMobilePreview && brandsTpl !== 'brands_grid') ? (
            <div className="relative mt-6 overflow-hidden pause-on-hover">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 start-0 z-10 w-10 bg-gradient-to-r rtl:bg-gradient-to-l from-[var(--theme-header-bg)] to-transparent"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 end-0 z-10 w-10 bg-gradient-to-l rtl:bg-gradient-to-r from-[var(--theme-header-bg)] to-transparent"
              />
              <div
                className={`flex w-max gap-5 pointer-events-auto ${
                  motionEnabled ? (isRtl ? 'animate-marquee-rtl' : 'animate-marquee-ltr') : ''
                }`}
                style={{ ['--marquee-duration' as string]: '28s' }}
              >
                {doubled.map((b, i) => (
                  <div
                    key={`${b.id}_${i}`}
                    className="min-w-[120px] sm:min-w-[140px] flex justify-center pointer-events-auto"
                  >
                    <BrandTile item={b} locale={locale} shape={brandShape} onSelect={onSelectBrand} />
                  </div>
                ))}
              </div>
            </div>
          ) : brandsTpl === 'brands_spotlight' ? (
            <div className="mt-6">
              <div className="flex items-center justify-end gap-1.5 mb-3">
                <button
                  type="button"
                  onClick={() => setSpotIdx((p) => (p - 1 + brands.length) % brands.length)}
                  aria-label={locale === 'ar' ? 'السابق' : 'Previous'}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--theme-border)] cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setSpotIdx((p) => (p + 1) % brands.length)}
                  aria-label={locale === 'ar' ? 'التالي' : 'Next'}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--theme-primary)] text-white cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[0, 1, 2, 3].map((offset) => {
                  const b = brands[(spotIdx + offset) % brands.length];
                  if (!b) return null;
                  return (
                    <div
                      key={`${b.id}_${offset}`}
                      className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-bg-secondary)]/55 px-3 py-5"
                    >
                      <BrandTile item={b} locale={locale} shape={brandShape} onSelect={onSelectBrand} />
                    </div>
                  );
                })}
              </div>
            </div>
          ) : brandsTpl === 'brands_pills' ? (
            <div
              className={`mt-6 flex gap-4 pb-2 ${
                mobileCarousel || isMobilePreview
                  ? 'overflow-x-auto snap-x snap-mandatory'
                  : 'flex-wrap justify-center'
              }`}
              style={
                mobileCarousel || isMobilePreview
                  ? { WebkitOverflowScrolling: 'touch', touchAction: 'pan-x pan-y pinch-zoom' }
                  : undefined
              }
            >
              {brands.map((b) => (
                <div key={b.id} className="snap-start shrink-0 w-[100px]">
                  <BrandTile
                    item={b}
                    locale={locale}
                    shape={brandShape}
                    compact
                    onSelect={onSelectBrand}
                  />
                </div>
              ))}
            </div>
          ) : (
            <div
              className={`mt-6 grid gap-4 ${
                isMobilePreview || mobileCarousel
                  ? 'grid-cols-2'
                  : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4'
              }`}
            >
              {brands.map((b) => (
                <div
                  key={b.id}
                  className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-bg-secondary)]/40 p-4"
                >
                  <BrandTile item={b} locale={locale} shape={brandShape} onSelect={onSelectBrand} />
                </div>
              ))}
            </div>
          )}

          {bc?.showPaymentBadges !== false ? (
            <div className="mt-6 pt-5 border-t border-[var(--theme-border)] flex flex-wrap items-center justify-between gap-3">
              <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--theme-text-muted)]">
                {locale === 'ar' ? 'بوابات الدفع والشحن' : 'Payment & Shipping'}
              </span>
              <PaymentAndCarrierBadges locale={locale} />
            </div>
          ) : null}
        </div>

        {/* —— Clients —— */}
        <div>
          <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
            <div>
              <span className="text-xs font-semibold tracking-[0.14em] uppercase text-[var(--theme-primary)]">
                {clientsKicker}
              </span>
              <h3 className="font-theme-display text-[20px] sm:text-3xl lg:text-4xl font-semibold leading-snug text-[var(--theme-text)] mt-1">
                {clientsTitle}
              </h3>
            </div>
          </div>

          {clients.length === 0 ? (
            <p className="text-sm text-[var(--theme-text-muted)] text-center py-10 border border-dashed border-[var(--theme-border)] rounded-2xl">
              {locale === 'ar' ? 'لا توجد آراء عملاء بعد' : 'No client reviews yet'}
            </p>
          ) : clientsTpl === 'clients_carousel' ||
            clientsTpl === 'clients_avatars' ||
            ((mobileCarousel || isMobilePreview) && clientsTpl !== 'clients_quotes') ? (
            <div
              className="flex gap-4 overflow-x-auto snap-x snap-mandatory pb-2"
              style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-x pan-y pinch-zoom' }}
            >
              {clients.map((c, idx) =>
                clientsTpl === 'clients_avatars' ? (
                  <div
                    key={c.id}
                    className="snap-start shrink-0 w-[140px] flex flex-col items-center gap-2 text-center"
                  >
                    {c.image ? (
                      <img
                        src={c.image}
                        alt=""
                        className={`h-16 w-16 ${clientShape} object-cover border border-[var(--theme-border)]`}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <span className={`h-16 w-16 ${clientShape} bg-[var(--theme-bg-secondary)]`} />
                    )}
                    <p className="text-xs font-semibold line-clamp-2">
                      {localeText(c.name, locale)}
                    </p>
                  </div>
                ) : (
                  <div key={c.id} className="snap-start shrink-0 w-[280px] sm:w-[320px]">
                    <ClientCard
                      client={c}
                      locale={locale}
                      shape={clientShape}
                      motionEnabled={!!motionEnabled}
                      idx={idx}
                    />
                  </div>
                ),
              )}
            </div>
          ) : clientsTpl === 'clients_quotes' ? (
            <div className="space-y-4">
              {clients.map((c, idx) => (
                <ClientCard
                  key={c.id}
                  client={c}
                  locale={locale}
                  shape={clientShape}
                  motionEnabled={!!motionEnabled}
                  idx={idx}
                />
              ))}
            </div>
          ) : (
            <div
              className={`grid grid-cols-1 gap-4 ${
                isMobilePreview ? '' : 'md:grid-cols-2 lg:grid-cols-3 md:gap-6'
              }`}
            >
              {clients.map((c, idx) => (
                <ClientCard
                  key={c.id}
                  client={c}
                  locale={locale}
                  shape={clientShape}
                  motionEnabled={!!motionEnabled}
                  idx={idx}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
});
