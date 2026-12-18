import React, { memo, useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Sparkles,
  Tag,
} from 'lucide-react';
import {
  Locale,
  OfferBannerItem,
  OfferBannerTemplateId,
  ThemeConfig,
} from '../../types/theme';
import { formatNumerals } from '../../utils/formatters';
import {
  getActiveDeviceConfig,
  getHeadingScaleClass,
  getImageFitClass,
  getImagePositionClass,
} from '../../utils/responsiveStyles';
import { ShimmerImage } from './StorefrontSkeleton';

interface OfferBannersProps {
  config: ThemeConfig;
  locale: Locale;
  isMobilePreview: boolean;
  onSelectOffer: (offer: OfferBannerItem) => void;
  onSelectTemplate?: (template: OfferBannerTemplateId) => void;
  onApplyPromoCode?: (code: string) => void;
}

const LUXURY_EASE = [0.22, 1, 0.36, 1] as const;

/* Isolated 1s countdown clock — zero re-renders on surrounding campaign photography */
const OfferCountdown = memo(function OfferCountdown({
  endsAt,
  locale,
  useArabicNumerals,
  inverted = true,
}: {
  endsAt: string;
  locale: Locale;
  useArabicNumerals: boolean;
  inverted?: boolean;
}) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const diff = Math.max(0, new Date(endsAt).getTime() - nowMs);
  const days = String(Math.floor(diff / (1000 * 60 * 60 * 24))).padStart(2, '0');
  const hours = String(Math.floor((diff / (1000 * 60 * 60)) % 24)).padStart(2, '0');
  const mins = String(Math.floor((diff / (1000 * 60)) % 60)).padStart(2, '0');
  const secs = String(Math.floor((diff / 1000) % 60)).padStart(2, '0');

  const units = [
    { val: days, en: 'D', ar: 'ي' },
    { val: hours, en: 'H', ar: 'س' },
    { val: mins, en: 'M', ar: 'د' },
    { val: secs, en: 'S', ar: 'ث' },
  ];

  return (
    <div dir="ltr" className="inline-flex items-center gap-1.5">
      {units.map((u, idx) => (
        <React.Fragment key={u.en}>
          <div
            className={`flex flex-col items-center justify-center min-w-[40px] rounded-lg px-2 py-1 backdrop-blur-sm border ${
              inverted
                ? 'bg-black/35 border-white/20 text-white'
                : 'bg-[var(--theme-header-bg)] border-[var(--theme-border)] text-[var(--theme-text)]'
            }`}
          >
            <span className="font-theme-mono text-xs sm:text-sm font-bold leading-none tabular-nums">
              {formatNumerals(u.val, useArabicNumerals)}
            </span>
            <span className="text-[9px] uppercase tracking-wider opacity-75 mt-0.5">
              {locale === 'ar' ? u.ar : u.en}
            </span>
          </div>
          {idx < units.length - 1 && (
            <span
              className={`font-theme-mono text-xs font-bold ${
                inverted ? 'text-white/75' : 'text-[var(--theme-primary)]'
              }`}
            >
              :
            </span>
          )}
        </React.Fragment>
      ))}
    </div>
  );
});

export const OfferBanners: React.FC<OfferBannersProps> = memo(function OfferBanners({
  config,
  locale,
  isMobilePreview,
  onSelectOffer,
  onSelectTemplate,
  onApplyPromoCode,
}) {
  const { offerBanners, general } = config;
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const prefersReducedMotion = useReducedMotion();
  const motionEnabled = general.enableAnimations && !prefersReducedMotion;
  const isRtl = locale === 'ar';

  const activeItems = offerBanners.items.filter((i) => i.enabled);
  if (!offerBanners.enabled || activeItems.length === 0) return null;

  const deviceCfg = getActiveDeviceConfig(config, isMobilePreview);
  const offerImgClass = `${getImageFitClass(deviceCfg.imageFit)} ${getImagePositionClass(deviceCfg.imagePosition)}`;
  const headingScaleClass = getHeadingScaleClass(deviceCfg.textScale, isMobilePreview);
  const getOfferImg = (offer: OfferBannerItem) =>
    isMobilePreview && offer.mobileImage ? offer.mobileImage : offer.image;

  const CtaArrow = isRtl ? ArrowLeft : ArrowRight;
  const primaryOffer = activeItems[0];

  // Ensure 5 panels/arches cleanly by pulling extra store imagery if merchant enabled fewer than 5 offers
  const fivePanels: OfferBannerItem[] = (() => {
    const list = [...activeItems];
    let idx = 0;
    while (list.length < 5 && activeItems.length > 0) {
      const base = activeItems[idx % activeItems.length];
      const fallbackCat = config.featuredCategories.items[list.length % config.featuredCategories.items.length];
      list.push({
        ...base,
        id: `${base.id}_pad_${list.length}`,
        image: fallbackCat?.image || base.image,
        title: fallbackCat?.title || base.title,
        targetCategorySlug: fallbackCat?.slug || base.targetCategorySlug,
      });
      idx += 1;
    }
    return list.slice(0, 5);
  })();

  const activeTemplate: OfferBannerTemplateId =
    offerBanners.selectedTemplate === 'offers_capsule_arches' ||
    offerBanners.selectedTemplate === 'offers_countdown_cinema'
      ? offerBanners.selectedTemplate
      : 'offers_diagonal_panels';

  const handleCopyCode = (e: React.MouseEvent, code: string) => {
    e.stopPropagation();
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCode(code);
    onApplyPromoCode?.(code);
    window.setTimeout(() => setCopiedCode(null), 1800);
  };

  return (
    <section
      id="offers"
      aria-labelledby="offer-banners-heading"
      className="perf-section w-full bg-[var(--theme-bg)] py-12 sm:py-16 border-b border-[var(--theme-border)]"
    >
      <div className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8">
        {/* Ultra-Compact Minimal Switcher Bar (Zero Clutter Above Reference Banners) */}
        <div
          className={`mb-4 flex ${
            isMobilePreview ? 'flex-col items-start' : 'flex-wrap items-center justify-between'
          } gap-3`}
        >
          <p className="text-[11px] font-semibold tracking-[0.2em] uppercase text-[var(--theme-primary)]">
            {locale === 'ar' ? 'عروض الموسم المختارة' : 'Seasonal Offer Campaigns'}
          </p>

          {onSelectTemplate && (
            <div
              role="tablist"
              aria-label={locale === 'ar' ? 'تصميم بنرات العروض' : 'Offer banner layout'}
              className={`inline-flex flex-wrap items-center gap-1 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-header-bg)] p-1 ${
                isMobilePreview ? 'w-full justify-between' : ''
              }`}
            >
              {(
                [
                  { id: 'offers_diagonal_panels', en: '01 Diagonal Panels', ar: '01 بانل مائل' },
                  { id: 'offers_capsule_arches', en: '02 5-Arch Capsules', ar: '02 أقواس الكبسولة' },
                  { id: 'offers_countdown_cinema', en: '03 Cinema Flash', ar: '03 عرض سينمائي' },
                ] as const
              ).map((tpl) => {
                const active = activeTemplate === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => onSelectTemplate(tpl.id)}
                    className={`rounded-lg px-2.5 sm:px-3 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      isMobilePreview ? 'flex-1 text-center' : ''
                    } ${
                      active
                        ? 'bg-[var(--theme-primary)] text-white'
                        : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
                    }`}
                  >
                    {locale === 'ar' ? tpl.ar : tpl.en}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* ===================================================================
         * DESIGN 01: DIAGONAL SLANTED PHOTO PANELS + DEAD-CENTER MINIMAL HOOK
         * (Exact Match to Reference 3 · 100% Global Colors, Fonts & Images)
         * ================================================================= */}
        {activeTemplate === 'offers_diagonal_panels' && primaryOffer && (
          <div
            className={`relative w-full overflow-hidden rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-bg)] shadow-[0_24px_60px_-34px_rgba(36,22,26,0.38)] ${
              isMobilePreview ? 'h-[320px]' : 'h-[320px] sm:h-[440px] lg:h-[500px]'
            }`}
          >
            {/* Mobile (< sm): Full-bleed crisp campaign photo instead of squished thin vertical slivers */}
            <div className={isMobilePreview ? 'absolute inset-0 block' : 'absolute inset-0 block sm:hidden'}>
              <button
                type="button"
                onClick={() => onSelectOffer(primaryOffer)}
                aria-label={primaryOffer.title[locale]}
                className="relative h-full w-full overflow-hidden cursor-pointer focus:outline-none"
              >
                <ShimmerImage
                  src={getOfferImg(primaryOffer)}
                  alt={primaryOffer.title[locale]}
                  wrapperClassName="h-full w-full"
                  className="h-full w-full object-cover object-center"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-black/35 to-black/20" />
              </button>
            </div>

            {/* Tablet/Desktop (>= sm): 6 Edge-to-Edge Slanted Diagonal Photo Slices */}
            <div
              dir="ltr"
              className={
                isMobilePreview
                  ? 'hidden'
                  : 'hidden sm:flex absolute inset-y-0 -inset-x-[14%] gap-[4px] bg-[var(--theme-bg)]'
              }
            >
              {[...fivePanels, { ...fivePanels[0], id: `${fivePanels[0].id}_edge6` }].map((panel) => (
                <button
                  key={panel.id}
                  type="button"
                  onClick={() => onSelectOffer(panel)}
                  aria-label={panel.title[locale]}
                  className="group relative flex-1 overflow-hidden -skew-x-[16deg] bg-[var(--theme-bg-secondary)] cursor-pointer focus:outline-none"
                >
                  <div className="absolute inset-y-0 -inset-x-[32%] skew-x-[16deg] overflow-hidden">
                    <ShimmerImage
                      src={getOfferImg(panel)}
                      alt={panel.title[locale]}
                      wrapperClassName="h-full w-full"
                      className={`h-full w-full ${offerImgClass} transition-transform duration-700 ease-out group-hover:scale-[1.07]`}
                    />
                    <div className="pointer-events-none absolute inset-0 bg-black/14 transition-opacity duration-300 group-hover:bg-black/4" />
                  </div>
                </button>
              ))}
            </div>

            {/* Dead-Center Minimal Translucent Hook Box — mobile keeps compact title + CTA with zero promo overlap */}
            <div
              className={`pointer-events-none absolute inset-0 z-10 flex items-center justify-center ${
                isMobilePreview ? 'p-3.5 pb-12' : 'p-3.5 pb-12 sm:p-4 sm:pb-4'
              }`}
            >
              <motion.div
                initial={motionEnabled ? { opacity: 0, scale: 0.97 } : false}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.35, ease: LUXURY_EASE }}
                style={{ backgroundColor: 'rgba(18, 14, 16, 0.72)' }}
                className={`pointer-events-auto w-full border border-white/15 backdrop-blur-md text-center text-white shadow-2xl ${
                  isMobilePreview
                    ? 'max-w-[268px] rounded-xl px-4 py-4'
                    : 'max-w-[268px] sm:max-w-[390px] rounded-xl sm:rounded-none px-4 py-4 sm:px-9 sm:py-8'
                }`}
              >
                <h3
                  className={`font-theme-display font-semibold uppercase text-white ${
                    isMobilePreview
                      ? 'text-[18px] tracking-[0.06em] leading-[1.16]'
                      : 'text-[18px] sm:text-[34px] tracking-[0.06em] sm:tracking-[0.1em] leading-[1.16] sm:leading-[1.1]'
                  }`}
                  style={{ textWrap: 'balance' }}
                >
                  {primaryOffer.title[locale]}
                </h3>

                <p
                  className={`${
                    isMobilePreview ? 'mt-1.5 text-[9.5px] tracking-[0.16em]' : 'mt-1.5 sm:mt-2 text-[9.5px] sm:text-[11px] tracking-[0.16em] sm:tracking-[0.24em]'
                  } font-semibold uppercase text-white/85`}
                >
                  {formatNumerals(primaryOffer.kicker[locale], general.useArabicNumerals)}
                </p>

                <div className={isMobilePreview ? 'mt-3.5 flex items-center justify-center' : 'mt-3.5 sm:mt-5 flex items-center justify-center'}>
                  <button
                    type="button"
                    onClick={() => onSelectOffer(primaryOffer)}
                    className={`inline-flex items-center justify-center gap-1.5 bg-white font-bold uppercase text-[#171214] shadow-md transition-all hover:bg-[var(--theme-primary)] hover:text-white cursor-pointer ${
                      isMobilePreview
                        ? 'min-h-[34px] rounded-full px-4 text-[10.5px] tracking-[0.12em]'
                        : 'min-h-[34px] sm:min-h-[38px] rounded-full sm:rounded-xs px-4 sm:px-6 text-[10.5px] sm:text-[11px] tracking-[0.12em] sm:tracking-[0.14em]'
                    }`}
                  >
                    <span>{primaryOffer.ctaText[locale]}</span>
                    <CtaArrow className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </motion.div>
            </div>

            {/* Subtle Bottom Global Promo Hook Chip — centered on mobile for clean alignment */}
            {primaryOffer.promoCode && (
              <button
                type="button"
                onClick={(e) => handleCopyCode(e, primaryOffer.promoCode!)}
                className={`absolute z-20 inline-flex items-center gap-1.5 bg-[var(--theme-primary)] font-bold tracking-wider uppercase text-white shadow-lg hover:brightness-110 transition-all cursor-pointer whitespace-nowrap ${
                  isMobilePreview
                    ? 'bottom-3 left-1/2 -translate-x-1/2 rounded-full px-3 py-1 text-[10px]'
                    : 'bottom-3 left-1/2 -translate-x-1/2 sm:left-auto sm:translate-x-0 sm:bottom-3.5 sm:start-3.5 rounded-full sm:rounded-md px-3 sm:px-3.5 py-1 sm:py-1.5 text-[10px] sm:text-[11px]'
                }`}
              >
                <Tag className="h-3 w-3" aria-hidden="true" />
                <span>{formatNumerals(primaryOffer.badge[locale], general.useArabicNumerals)}</span>
                <span className="opacity-50">·</span>
                <span className="font-theme-mono">{primaryOffer.promoCode}</span>
                {copiedCode === primaryOffer.promoCode ? (
                  <Check className="h-3 w-3" aria-hidden="true" />
                ) : (
                  <Copy className="h-3 w-3 opacity-80" aria-hidden="true" />
                )}
              </button>
            )}
          </div>
        )}

        {/* ===================================================================
         * DESIGN 02: 5-ARCH CAPSULE LOOKBOOK SHOWCASE (MINIMAL HOOK)
         * (Exact Match to Reference 4 · 100% Global Colors, Fonts & Images)
         * ================================================================= */}
        {activeTemplate === 'offers_capsule_arches' && primaryOffer && (
          <div className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-header-bg)] px-5 py-9 sm:px-10 sm:py-12 shadow-[0_18px_50px_-34px_rgba(36,22,26,0.22)]">
            {/* Minimalist Centered Uppercase Editorial Header (Matches Reference 4) */}
            <div className="mx-auto max-w-2xl text-center mb-6 sm:mb-11">
              <h3
                className={`font-theme-display font-semibold uppercase text-[var(--theme-text)] leading-tight ${
                  isMobilePreview
                    ? 'text-[20px] tracking-[0.1em]'
                    : 'text-[20px] sm:text-4xl lg:text-5xl tracking-[0.1em] sm:tracking-[0.18em]'
                }`}
              >
                {primaryOffer.title[locale]}
              </h3>
              <div className="mx-auto my-3 h-px w-24 bg-[var(--theme-border)]" />
              <p className="text-[10.5px] sm:text-xs font-medium uppercase tracking-[0.24em] text-[var(--theme-text-muted)]">
                {formatNumerals(primaryOffer.kicker[locale], general.useArabicNumerals)}
                <span className="mx-2 opacity-40">·</span>
                <span className="text-[var(--theme-primary)] font-semibold">
                  {formatNumerals(primaryOffer.badge[locale], general.useArabicNumerals)}
                </span>
              </p>
            </div>

            {/* 5 Tall Vertical Stadium / Capsule Arch Cards (Global Palette Tints) */}
            <div
              className={
                isMobilePreview
                  ? 'flex gap-3.5 overflow-x-auto pb-2 snap-x snap-mandatory no-scrollbar'
                  : 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-6 items-end'
              }
              style={
                isMobilePreview
                  ? { WebkitOverflowScrolling: 'touch', touchAction: 'pan-x pan-y pinch-zoom' }
                  : undefined
              }
            >
              {fivePanels.map((panel, idx) => {
                const archMix = [16, 10, 22, 13, 18][idx % 5];
                return (
                  <motion.article
                    key={panel.id}
                    whileHover={motionEnabled ? { y: -5 } : undefined}
                    transition={{ duration: 0.28, ease: LUXURY_EASE }}
                    onClick={() => onSelectOffer(panel)}
                    className={`group flex flex-col items-center cursor-pointer ${
                      isMobilePreview ? 'w-[172px] shrink-0 snap-center' : ''
                    }`}
                  >
                    {/* Tall Full-Stadium Pill/Capsule Backdrop */}
                    <div
                      className="relative w-full aspect-[9/16] rounded-full p-2 sm:p-2.5 border border-[var(--theme-border)]/70 transition-all duration-300 group-hover:border-[var(--theme-primary)]/55 group-hover:shadow-[0_22px_44px_-24px_rgba(36,22,26,0.34)]"
                      style={{
                        backgroundColor: `color-mix(in srgb, var(--theme-primary) ${archMix}%, var(--theme-bg-secondary))`,
                      }}
                    >
                      <div className="h-full w-full overflow-hidden rounded-full bg-[var(--theme-bg-secondary)]">
                        <ShimmerImage
                          src={getOfferImg(panel)}
                          alt={panel.title[locale]}
                          wrapperClassName="h-full w-full"
                          className={`h-full w-full ${offerImgClass} transition-transform duration-700 ease-out group-hover:scale-[1.06]`}
                        />
                      </div>
                    </div>

                    {/* Minimal 1-Line Caption Hook Beneath Each Capsule */}
                    <div className="mt-3.5 text-center space-y-0.5 px-1">
                      <p className="font-theme-display text-sm sm:text-base font-semibold text-[var(--theme-text)] group-hover:text-[var(--theme-primary)] transition-colors line-clamp-1">
                        {panel.title[locale]}
                      </p>
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--theme-text-muted)] group-hover:text-[var(--theme-primary)] transition-colors">
                        <span>{panel.ctaText[locale]}</span>
                        <CtaArrow className="h-3 w-3" aria-hidden="true" />
                      </span>
                    </div>
                  </motion.article>
                );
              })}
            </div>

            {/* Minimal Bottom Action + Optional Promo Code */}
            <div className="mt-8 pt-6 border-t border-[var(--theme-border)] flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => onSelectOffer(primaryOffer)}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[var(--theme-primary)] px-7 text-xs font-semibold uppercase tracking-[0.14em] text-white hover:brightness-110 transition-all cursor-pointer"
              >
                <span>{primaryOffer.ctaText[locale]}</span>
                <CtaArrow className="h-3.5 w-3.5" aria-hidden="true" />
              </button>

              {primaryOffer.promoCode && (
                <button
                  type="button"
                  onClick={(e) => handleCopyCode(e, primaryOffer.promoCode!)}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-[var(--theme-border)] bg-[var(--theme-bg)] px-4 text-xs font-semibold text-[var(--theme-text)] hover:border-[var(--theme-primary)] transition-colors cursor-pointer"
                >
                  <Tag className="h-3.5 w-3.5 text-[var(--theme-primary)]" aria-hidden="true" />
                  <span className="font-theme-mono tracking-wider">{primaryOffer.promoCode}</span>
                  {copiedCode === primaryOffer.promoCode ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 opacity-60" aria-hidden="true" />
                  )}
                </button>
              )}
            </div>
          </div>
        )}

        {/* ===================================================================
         * DESIGN 03: CINEMA FLASH OFFER BANNER (Global-Theme Countdown Stage)
         * ================================================================= */}
        {activeTemplate === 'offers_countdown_cinema' && primaryOffer && (
          <div className="relative overflow-hidden rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-primary)] text-white shadow-[0_24px_60px_-28px_rgba(36,22,26,0.42)]">
            <div
              className={`grid grid-cols-1 ${
                isMobilePreview ? '' : 'lg:grid-cols-12 items-stretch'
              }`}
            >
              <div
                className={`${
                  isMobilePreview ? 'p-6' : 'lg:col-span-6 p-7 sm:p-11 lg:p-14'
                } flex flex-col justify-center relative z-10`}
              >
                <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/85 mb-3">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{formatNumerals(primaryOffer.badge[locale], general.useArabicNumerals)}</span>
                  <span className="opacity-50">·</span>
                  <span>{primaryOffer.kicker[locale]}</span>
                </p>

                <h3
                  className={`font-theme-display font-semibold mb-3 ${
                    isMobilePreview
                      ? 'text-[21px] leading-[1.14]'
                      : 'text-[21px] sm:text-4xl lg:text-[44px] leading-[1.14] sm:leading-[1.06]'
                  }`}
                  style={{ textWrap: 'balance' }}
                >
                  {primaryOffer.title[locale]}
                </h3>

                <p className="text-xs sm:text-sm text-white/82 leading-relaxed max-w-md mb-6">
                  {formatNumerals(primaryOffer.subtitle[locale], general.useArabicNumerals)}
                </p>

                {offerBanners.showCountdown && (
                  <div className="mb-6">
                    <OfferCountdown
                      endsAt={offerBanners.countdownEndsAt}
                      locale={locale}
                      useArabicNumerals={general.useArabicNumerals}
                    />
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onSelectOffer(primaryOffer)}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white px-7 text-xs font-semibold text-[#1E1418] shadow-md hover:brightness-95 transition-all cursor-pointer"
                  >
                    <span>{primaryOffer.ctaText[locale]}</span>
                    <CtaArrow className="h-4 w-4" aria-hidden="true" />
                  </button>

                  {primaryOffer.promoCode && (
                    <button
                      type="button"
                      onClick={(e) => handleCopyCode(e, primaryOffer.promoCode!)}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-white/35 bg-white/10 px-4 text-xs font-semibold text-white hover:bg-white/20 transition-colors cursor-pointer"
                    >
                      <span className="font-theme-mono tracking-wider">{primaryOffer.promoCode}</span>
                      {copiedCode === primaryOffer.promoCode ? (
                        <Check className="h-3.5 w-3.5 text-emerald-300" />
                      ) : (
                        <Copy className="h-3.5 w-3.5 opacity-80" />
                      )}
                    </button>
                  )}
                </div>
              </div>

              <div
                className={`${
                  isMobilePreview ? 'h-[260px]' : 'lg:col-span-6 min-h-[320px] lg:min-h-[420px]'
                } relative overflow-hidden`}
              >
                <ShimmerImage
                  src={getOfferImg(primaryOffer)}
                  alt={primaryOffer.title[locale]}
                  wrapperClassName="h-full w-full"
                  className={`h-full w-full ${offerImgClass}`}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
});
