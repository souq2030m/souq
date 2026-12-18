import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import {
  CurrencyCode,
  FeaturedCategoryItem,
  Locale,
  ThemeConfig,
} from '../../types/theme';
import { formatCurrency, formatNumerals, localeText } from '../../utils/formatters';
import { filterFeaturedRailItems } from '../../utils/featuredCategoryRail';
import {
  getActiveDeviceConfig,
  getBodyScaleClass,
  getHeadingScaleClass,
  getImageFitClass,
  getImagePositionClass,
} from '../../utils/responsiveStyles';

interface FeaturedCategoriesProps {
  config: ThemeConfig;
  locale: Locale;
  currency: CurrencyCode;
  isMobilePreview: boolean;
  onSelectCategory: (category: FeaturedCategoryItem) => void;
}

const LUXURY_EASE = [0.22, 1, 0.36, 1] as const;

/**
 * Bespoke fine-line luxury fashion glyphs matching the editorial reference:
 * Abaya, Dress, Structured Handbag, Couture Stiletto Heel, Pearl Drop Earrings.
 */
const CategoryGlyph: React.FC<{
  iconKey?: FeaturedCategoryItem['iconKey'];
  slug: string;
  className?: string;
}> = ({ iconKey, slug, className = 'h-6 w-6' }) => {
  const key =
    iconKey ??
    (slug.includes('abaya')
      ? 'abaya'
      : slug.includes('dress')
        ? 'dress'
        : slug.includes('bag') || slug.includes('leather')
          ? 'bag'
          : slug.includes('shoe')
            ? 'shoes'
            : 'accessories');

  switch (key) {
    case 'dress':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M9 3.5L10.5 6h3L15 3.5" />
          <path d="M10.5 6L9 10.5h6L13.5 6" />
          <path d="M9 10.5L5.5 20.5h13L15 10.5" />
        </svg>
      );
    case 'abaya':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M9.5 4.5C10.5 6 13.5 6 14.5 4.5" />
          <path d="M9.5 4.5L5 9.5l2.5 2.5L9 10.5v10h6v-10l1.5 1.5L19 9.5l-4.5-5" />
          <path d="M12 6v14.5" />
        </svg>
      );
    case 'bag':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M8.5 8.5V6.5a3.5 3.5 0 0 1 7 0v2" />
          <path d="M5.5 8.5h13l1 11a1.5 1.5 0 0 1-1.5 1.5h-12A1.5 1.5 0 0 1 4.5 19.5l1-11Z" />
          <path d="M10.5 13h3" />
        </svg>
      );
    case 'shoes':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M4.5 17.5h15c1 0 1.5-.6 1.5-1.4 0-.9-.7-1.6-2-1.8-2.4-.4-4.2-1.9-5.8-4.8-.5-.9-1.4-1-2-.4l-1.7 1.7c-1.1 1.1-2.4 1.2-3.5.3L4.5 9.8v7.7Z" />
          <path d="M5.5 17.5v3" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <circle cx="8.5" cy="9" r="3" />
          <circle cx="8.5" cy="16.5" r="2.75" />
          <path d="M8.5 12v1.75" />
          <circle cx="15.5" cy="9" r="3" />
          <circle cx="15.5" cy="16.5" r="2.75" />
          <path d="M15.5 12v1.75" />
        </svg>
      );
  }
};

const FeaturedCategoriesInner: React.FC<FeaturedCategoriesProps> = ({
  config,
  locale,
  currency,
  isMobilePreview,
  onSelectCategory,
}) => {
  const { featuredCategories, general } = config;
  const maxDesktopRaw = Number(featuredCategories.maxDisplayCount);
  const maxMobileRaw = Number(
    featuredCategories.maxDisplayCountMobile ?? featuredCategories.maxDisplayCount,
  );
  const clampCap = (n: number, fallback: number) =>
    Number.isFinite(n) && n >= 1 && n <= 50 ? Math.round(n) : fallback;
  const maxDisplayCount = isMobilePreview
    ? clampCap(maxMobileRaw, 12)
    : clampCap(maxDesktopRaw, 20);
  const desktopCols =
    featuredCategories.desktopColumns === 1 ||
    featuredCategories.desktopColumns === 2 ||
    featuredCategories.desktopColumns === 3 ||
    featuredCategories.desktopColumns === 4
      ? featuredCategories.desktopColumns
      : 4;
  const mobileCols =
    featuredCategories.mobileColumns === 1 ||
    featuredCategories.mobileColumns === 2 ||
    featuredCategories.mobileColumns === 3 ||
    featuredCategories.mobileColumns === 4
      ? featuredCategories.mobileColumns
      : 2;
  /** Merchant railMode + enabled + cap (custom 1–50). */
  const activeItems = filterFeaturedRailItems(
    featuredCategories.items,
    featuredCategories.railMode || 'categories',
  ).slice(0, maxDisplayCount);
  const count = activeItems.length;
  const categoryImageSrc = (item: FeaturedCategoryItem) =>
    isMobilePreview && item.mobileImage ? item.mobileImage : item.image;

  // Default centered card in Rolling 3D is Dresses (index 1 when 5 items exist, matching reference)
  const [activeRollIndex, setActiveRollIndex] = useState(count >= 3 ? 1 : 0);
  const [hoveredSliceId, setHoveredSliceId] = useState<string | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [narrowPhone, setNarrowPhone] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(max-width: 767px)');
    const sync = () => setNarrowPhone(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  const isMobileUi = isMobilePreview || narrowPhone;
  const motionEnabled = general.enableAnimations && !prefersReducedMotion;
  const isRtl = locale === 'ar';

  const safeRollIndex = count > 0 ? ((activeRollIndex % count) + count) % count : 0;

  const goRollNext = useCallback(() => {
    if (count <= 1) return;
    setActiveRollIndex((prev) => (prev + 1) % count);
  }, [count]);

  const goRollPrev = useCallback(() => {
    if (count <= 1) return;
    setActiveRollIndex((prev) => (prev - 1 + count) % count);
  }, [count]);

  if (!featuredCategories.enabled || count === 0) return null;

  /** 40–50 categories on diagonal banner = unreadable overlap → use circle rail. */
  const selectedTemplate =
    featuredCategories.selectedTemplate === 'categories_lifestyle_banner' && count > 8
      ? 'categories_circle_carousel'
      : featuredCategories.selectedTemplate;

  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;
  const PrevChevron = isRtl ? ChevronRight : ChevronLeft;
  const NextChevron = isRtl ? ChevronLeft : ChevronRight;
  const deviceCfg = getActiveDeviceConfig(config, isMobilePreview);
  const effectiveFit =
    featuredCategories.imageFit === 'contain' || deviceCfg.imageFit === 'contain'
      ? 'contain'
      : 'cover';
  const imgFitClass = `${getImageFitClass(effectiveFit)} ${getImagePositionClass(deviceCfg.imagePosition)}`;
  const headingScaleClass = getHeadingScaleClass(deviceCfg.textScale, isMobilePreview);
  const bodyScaleClass = getBodyScaleClass(deviceCfg.textScale);

  const markBroken = (id: string) =>
    setBrokenImages((prev) => ({ ...prev, [id]: true }));

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const delta = e.changedTouches[0].clientX - touchStartX.current;
    if (Math.abs(delta) > 36) {
      if (delta < 0) {
        isRtl ? goRollPrev() : goRollNext();
      } else {
        isRtl ? goRollNext() : goRollPrev();
      }
    }
    touchStartX.current = null;
  };

  const t = (v: FeaturedCategoryItem['title'] | FeaturedCategoryItem['subtitle'] | FeaturedCategoryItem['ctaText'] | undefined, fb = '') =>
    localeText(v, locale, fb);

  const sectionKicker = localeText(featuredCategories.sectionKicker, locale);
  const sectionTitle = localeText(featuredCategories.sectionTitle, locale, locale === 'ar' ? 'التصنيفات' : 'Categories');
  const sectionSubtitle = localeText(featuredCategories.sectionSubtitle, locale);

  const metaLine = (item: FeaturedCategoryItem) => {
    const count = Number(item.itemCount);
    const price = Number(item.startingPriceSar);
    const hasCount = Number.isFinite(count) && count > 0;
    const hasPrice = Number.isFinite(price) && price > 0;
    if (!hasCount && !hasPrice) return null;
    const pieces = hasCount
      ? `${formatNumerals(count, general.useArabicNumerals)} ${locale === 'ar' ? 'قطعة' : 'Pieces'}`
      : '';
    const priceTxt = hasPrice
      ? formatCurrency(price, currency, locale, general.useArabicNumerals)
      : '';
    if (pieces && priceTxt) return `${pieces} · ${priceTxt}`;
    return pieces || priceTxt;
  };

  const renderFallback = (item: FeaturedCategoryItem) => (
    <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#2B2024] to-[#141214] text-white/45">
      <Sparkles className="h-6 w-6 mb-2" aria-hidden="true" />
      <span className="font-theme-display text-base">{t(item.title)}</span>
    </div>
  );

  /** Diagonal banner breaks with 40+ panels — keep a clean 5-slice stage. */
  const lifestyleItems = activeItems.slice(0, 5);

  // Shortest signed circular distance in [-floor(count/2), +floor(count/2)]
  const getRelativeOffset = (idx: number) => {
    let diff = idx - safeRollIndex;
    if (diff > count / 2) diff -= count;
    if (diff < -count / 2) diff += count;
    return diff;
  };

  return (
    <section
      id="categories"
      aria-labelledby="featured-categories-heading"
      className="perf-section w-full bg-[var(--theme-bg)] py-5 sm:py-8 border-b border-[var(--theme-border)] overflow-x-clip"
    >
      <div
        className={`mx-auto max-w-[1380px] ${
          isMobileUi ? 'px-1.5' : 'px-4 sm:px-6 lg:px-8'
        }`}
      >
        {/* Shared Editorial Section Header (Hidden on Desktop for Design 03 since it has its own integrated left editorial column) */}
        {selectedTemplate !== 'categories_vertical_explore' && (
          <div
            className={`flex ${
              isMobileUi ? 'flex-col items-start px-2.5' : 'flex-col md:flex-row md:items-end'
            } justify-between gap-3 sm:gap-4 mb-8 sm:mb-12`}
          >
            <div className="max-w-2xl">
              <div className="flex items-center gap-3 mb-2">
                <span className="h-px w-7 bg-[var(--theme-primary)]" aria-hidden="true" />
                <p className="text-[11px] sm:text-xs font-medium tracking-[0.14em] uppercase text-[var(--theme-text-muted)]">
                  {formatNumerals(sectionKicker, general.useArabicNumerals)}
                </p>
              </div>
              <h2
                id="featured-categories-heading"
                className={`font-theme-display ${headingScaleClass} font-medium tracking-tight text-[var(--theme-text)]`}
              >
                {sectionTitle}
              </h2>
            </div>
            <p className={`${bodyScaleClass} text-[var(--theme-text-muted)] max-w-md leading-relaxed`}>
              {sectionSubtitle}
            </p>
          </div>
        )}

        {/* ===================================================================
         * DESIGN 01: INTERACTIVE ROLLING CATEGORIES (3D Curved Stage)
         * Matches Reference #01 — 5-card 3D rotating showcase + luminous ring
         * ================================================================= */}
        {selectedTemplate === 'categories_rolling_3d' && (
          <div
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="relative rounded-[28px] border border-[var(--theme-border)] bg-gradient-to-b from-[var(--theme-bg-secondary)]/85 via-[var(--theme-bg)] to-[var(--theme-bg-secondary)]/90 px-2 sm:px-5 pt-3 sm:pt-4 pb-3 sm:pb-4 overflow-hidden"
          >
            {/* Subtle Architectural Warm Stage Halo (Pure CSS gradient — zero GPU blur stall) */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-6 mx-auto h-14 w-[78%] max-w-[780px] rounded-full border border-[var(--theme-primary)]/20 dark:border-white/15"
              style={{
                background:
                  'radial-gradient(ellipse at center, rgba(236, 219, 198, 0.55) 0%, rgba(236, 219, 198, 0.14) 52%, transparent 76%)',
              }}
            />

            {/* 3D Perspective Stage */}
            <div
              className={`relative mx-auto flex items-center justify-center ${
                isMobilePreview
                  ? 'h-[320px] w-full'
                  : 'h-[340px] sm:h-[400px] lg:h-[430px] w-full'
              }`}
              style={{ perspective: '1150px' }}
            >
              {activeItems.map((item, idx) => {
                const offset = getRelativeOffset(idx);
                const absOffset = Math.abs(offset);
                const isCenter = offset === 0;
                const isVisible = isMobilePreview ? absOffset <= 1 : absOffset <= 2;
                const dirSign = isRtl ? -1 : 1;

                // Pixel-tuned curved arc coordinates (compositor-only transforms)
                const xPos = isMobilePreview
                  ? offset * 142 * dirSign
                  : offset === 0
                    ? 0
                    : absOffset === 1
                      ? offset * 215 * dirSign
                      : offset * 195 * dirSign;

                const scaleVal = isCenter
                  ? 1
                  : absOffset === 1
                    ? isMobilePreview
                      ? 0.8
                      : 0.83
                    : 0.68;

                const rotateYVal = isCenter
                  ? 0
                  : absOffset === 1
                    ? -offset * 18 * dirSign
                    : -offset * 28 * dirSign;

                const yVal = isCenter ? -6 : absOffset === 1 ? 8 : 20;
                const opacityVal = !isVisible
                  ? 0
                  : isCenter
                    ? 1
                    : absOffset === 1
                      ? 0.92
                      : 0.78;

                return (
                  <motion.article
                    key={item.id}
                    initial={false}
                    animate={{
                      x: xPos,
                      y: yVal,
                      scale: scaleVal,
                      rotateY: rotateYVal,
                      opacity: opacityVal,
                      zIndex: 30 - absOffset * 8,
                    }}
                    transition={
                      motionEnabled
                        ? { type: 'spring', stiffness: 260, damping: 28, mass: 0.85 }
                        : { duration: 0 }
                    }
                    onClick={() => {
                      if (isCenter) {
                        onSelectCategory(item);
                      } else {
                        setActiveRollIndex(idx);
                      }
                    }}
                    role="button"
                    tabIndex={isVisible ? 0 : -1}
                    aria-label={
                      isCenter
                        ? `${t(item.ctaText, locale === 'ar' ? 'استكشف' : 'Explore')} ${t(item.title)}`
                        : `${locale === 'ar' ? 'عرض قسم' : 'Focus'} ${t(item.title)}`
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        if (isCenter) onSelectCategory(item);
                        else setActiveRollIndex(idx);
                      }
                    }}
                    className={`group absolute overflow-hidden rounded-[24px] bg-[#1D1619] select-none cursor-pointer will-change-transform ${
                      isMobilePreview
                        ? 'w-[228px] h-[320px]'
                        : 'w-[235px] sm:w-[270px] lg:w-[295px] h-[335px] sm:h-[390px] lg:h-[425px]'
                    } ${
                      isCenter
                        ? 'ring-2 ring-white/95 dark:ring-white/30 shadow-[0_28px_60px_-18px_rgba(45,25,33,0.45)]'
                        : 'ring-1 ring-white/60 dark:ring-white/15 shadow-[0_18px_36px_-18px_rgba(36,24,29,0.28)]'
                    }`}
                    style={{
                      pointerEvents: isVisible ? 'auto' : 'none',
                    }}
                  >
                    {!brokenImages[item.id] && categoryImageSrc(item) ? (
                      <img
                        src={categoryImageSrc(item)}
                        alt={t(item.title)}
                        referrerPolicy="no-referrer"
                        loading="eager"
                        decoding="async"
                        onError={() => markBroken(item.id)}
                        className={`h-full w-full ${imgFitClass} object-top ${
                          featuredCategories.hoverZoom && motionEnabled && isCenter
                            ? 'transition-transform duration-700 ease-out group-hover:scale-[1.05]'
                            : ''
                        }`}
                      />
                    ) : (
                      renderFallback(item)
                    )}

                    {/* Balanced Bottom Scrim for High-Contrast Luxury Typography */}
                    <div
                      className={`pointer-events-none absolute inset-0 ${
                        isCenter
                          ? 'bg-gradient-to-t from-black/82 via-black/22 to-transparent'
                          : 'bg-gradient-to-t from-black/75 via-black/15 to-black/10'
                      }`}
                    />

                    {/* Card Content Overlay */}
                    <div className="absolute inset-x-0 bottom-0 flex flex-col items-center justify-end p-5 text-center text-white">
                      <CategoryGlyph
                        iconKey={item.iconKey}
                        slug={item.slug}
                        className={`mb-2 transition-transform duration-300 ${
                          isCenter ? 'h-7 w-7 text-white/95' : 'h-5 w-5 text-white/85'
                        }`}
                      />
                      <h3
                        className={`font-theme-display font-semibold tracking-tight text-white ${
                          isCenter ? 'text-2xl sm:text-[28px]' : 'text-lg sm:text-xl'
                        }`}
                      >
                        {t(item.title)}
                      </h3>

                      {isCenter && metaLine(item) && (
                        <p className="font-theme-mono text-[11px] text-white/80 tabular-nums mt-0.5 mb-3">
                          {metaLine(item)}
                        </p>
                      )}

                      {isCenter && !featuredCategories.hideButtonsFullClickable && (
                        <span className="inline-flex min-h-[38px] items-center justify-center gap-2 rounded-full bg-white px-5 py-1.5 text-xs font-semibold text-[#24181D] shadow-md transition-colors duration-200 group-hover:bg-[var(--theme-primary)] group-hover:text-white">
                          <span>{t(item.ctaText, locale === 'ar' ? 'استكشف' : 'Explore')}</span>
                          <ArrowIcon className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                      )}
                    </div>
                  </motion.article>
                );
              })}

              {/* Crisp Circular Navigation Arrows */}
              {count > 1 && (
                <>
                  <button
                    type="button"
                    onClick={goRollPrev}
                    aria-label={locale === 'ar' ? 'القسم السابق' : 'Previous category'}
                    className="absolute start-1 sm:start-3 top-1/2 -translate-y-1/2 z-40 inline-flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-full bg-white/95 dark:bg-[#1E191D]/95 text-[#24181D] dark:text-white border border-black/10 dark:border-white/15 shadow-lg transition-colors hover:bg-[var(--theme-primary)] hover:text-white cursor-pointer"
                  >
                    <PrevChevron className="h-5 w-5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={goRollNext}
                    aria-label={locale === 'ar' ? 'القسم التالي' : 'Next category'}
                    className="absolute end-1 sm:end-3 top-1/2 -translate-y-1/2 z-40 inline-flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-full bg-white/95 dark:bg-[#1E191D]/95 text-[#24181D] dark:text-white border border-black/10 dark:border-white/15 shadow-lg transition-colors hover:bg-[var(--theme-primary)] hover:text-white cursor-pointer"
                  >
                    <NextChevron className="h-5 w-5" aria-hidden="true" />
                  </button>
                </>
              )}
            </div>

            {/* Bottom Progress Dots — cap visual noise for 40–50 categories */}
            {count > 1 && count <= 24 && (
              <div className="mt-5 flex items-center justify-center gap-2">
                {activeItems.map((item, idx) => {
                  const isActive = idx === safeRollIndex;
                  return (
                    <button
                      key={`roll_dot_${item.id}`}
                      type="button"
                      onClick={() => setActiveRollIndex(idx)}
                      aria-label={t(item.title)}
                      className="p-1 cursor-pointer"
                    >
                      <span
                        className={`block h-2 rounded-full transition-all duration-300 ${
                          isActive
                            ? 'w-7 bg-[var(--theme-primary)]'
                            : 'w-2 bg-[var(--theme-text)]/22 hover:bg-[var(--theme-text)]/45'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ===================================================================
         * DESIGN 02: LIFESTYLE CATEGORY BANNER (Diagonal 5-Panel Strip)
         * Matches Reference #02 — Angled panels that smoothly expand on hover
         * ================================================================= */}
        {selectedTemplate === 'categories_lifestyle_banner' && (
          <>
            {/* Desktop & Tablet Diagonal-Sliced Expandable Banner */}
            <div className={isMobilePreview ? 'hidden' : 'hidden md:block'}>
              <div
                onMouseLeave={() => setHoveredSliceId(null)}
                className="relative flex h-[430px] lg:h-[470px] w-full overflow-hidden rounded-[24px] border border-[var(--theme-border)] bg-[#191416] shadow-[0_24px_60px_-28px_rgba(36,24,29,0.38)]"
              >
                {lifestyleItems.map((item, idx) => {
                  const isHovered = hoveredSliceId === item.id;
                  const skewVal = isRtl ? 7 : -7;
                  const lifeCount = lifestyleItems.length;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => setHoveredSliceId(item.id)}
                      onFocus={() => setHoveredSliceId(item.id)}
                      onClick={() => onSelectCategory(item)}
                      style={{
                        transform: `skewX(${skewVal}deg)`,
                        marginInlineStart: idx === 0 ? '-28px' : undefined,
                        marginInlineEnd: idx === lifeCount - 1 ? '-28px' : undefined,
                      }}
                      className={`group relative overflow-hidden border-e-[3px] last:border-e-0 border-[var(--theme-bg)] transition-[flex-grow] duration-500 ease-out cursor-pointer focus:outline-none ${
                        isHovered ? 'flex-[1.65]' : hoveredSliceId ? 'flex-[0.88]' : 'flex-1'
                      }`}
                    >
                      {/* Counter-Skewed Upright Luxury Photography */}
                      <div
                        className="absolute inset-0 scale-[1.24] will-change-transform"
                        style={{ transform: `skewX(${-skewVal}deg) scale(1.24)` }}
                      >
                        {!brokenImages[item.id] && categoryImageSrc(item) ? (
                          <img
                            src={categoryImageSrc(item)}
                            alt={t(item.title)}
                            referrerPolicy="no-referrer"
                            loading="eager"
                            decoding="async"
                            onError={() => markBroken(item.id)}
                            className={`h-full w-full ${imgFitClass} object-top ${
                              featuredCategories.hoverZoom && motionEnabled
                                ? 'transition-transform duration-700 ease-out group-hover:scale-[1.06]'
                                : ''
                            }`}
                          />
                        ) : (
                          renderFallback(item)
                        )}
                      </div>

                      {/* Scrim */}
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/82 via-black/18 to-black/10 transition-opacity duration-300 group-hover:from-black/72" />

                      {/* Counter-Skewed Upright Bottom Title + Arrow */}
                      <div
                        className="absolute inset-x-0 bottom-0 flex flex-col items-center justify-end pb-7 px-5 text-center text-white"
                        style={{ transform: `skewX(${-skewVal}deg)` }}
                      >
                        <h3 className="font-theme-display text-2xl lg:text-[26px] font-semibold tracking-tight text-white drop-shadow-sm">
                          {t(item.title)}
                        </h3>
                        {metaLine(item) && (
                          <p
                            className={`text-[11px] text-white/80 mt-0.5 transition-opacity duration-300 ${
                              isHovered ? 'opacity-100' : 'opacity-0'
                            }`}
                          >
                            {metaLine(item)}
                          </p>
                        )}
                        {!featuredCategories.hideButtonsFullClickable && (
                          <span className="mt-2 inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/40 bg-black/25 text-white transition-all duration-300 group-hover:bg-[var(--theme-primary)] group-hover:border-[var(--theme-primary)] group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5">
                            <ArrowIcon className="h-3.5 w-3.5" aria-hidden="true" />
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Mobile Responsive Lifestyle Snap Carousel */}
            <div className={isMobilePreview ? 'block' : 'block md:hidden'}>
              <div className="flex gap-3.5 overflow-x-auto overflow-y-hidden no-scrollbar pb-3 snap-x snap-mandatory scroll-smooth">
                {lifestyleItems.map((item) => (
                  <button
                    key={`mob_slice_${item.id}`}
                    type="button"
                    onClick={() => onSelectCategory(item)}
                    className="group relative aspect-[3/4] w-[225px] shrink-0 snap-start overflow-hidden rounded-[20px] bg-[#191416] border border-[var(--theme-border)] shadow-md text-center cursor-pointer"
                  >
                    {!brokenImages[item.id] && categoryImageSrc(item) ? (
                      <img
                        src={categoryImageSrc(item)}
                        alt={t(item.title)}
                        referrerPolicy="no-referrer"
                        loading="eager"
                        decoding="async"
                        onError={() => markBroken(item.id)}
                        className={`h-full w-full ${imgFitClass} object-top`}
                      />
                    ) : (
                      renderFallback(item)
                    )}
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/82 via-black/18 to-transparent" />
                    <div className="absolute inset-x-0 bottom-0 p-4 text-white flex flex-col items-center">
                      <h3 className="font-theme-display text-xl font-semibold text-white">
                        {t(item.title)}
                      </h3>
                      <span className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-medium text-white/85">
                        <span>{t(item.ctaText, locale === 'ar' ? 'استكشف' : 'Explore')}</span>
                        <ArrowIcon className="h-3 w-3" aria-hidden="true" />
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {/* ===================================================================
         * DESIGN 03: VERTICAL EXPLORE CATEGORIES (Editorial Split + Photo Pills)
         * Matches Reference #04 — Left Luxury Title + CTA, Right Stacked Pill Bars
         * ================================================================= */}
        {selectedTemplate === 'categories_vertical_explore' && (
          <div className="rounded-[26px] border border-[var(--theme-border)] bg-gradient-to-br from-[var(--theme-bg)] via-[var(--theme-bg)] to-[var(--theme-bg-secondary)]/80 p-5 sm:p-8 lg:p-11 shadow-[0_22px_55px_-34px_rgba(36,24,29,0.22)]">
            <div
              className={`grid grid-cols-1 ${
                isMobilePreview ? 'gap-6' : 'lg:grid-cols-12 items-center gap-8 lg:gap-12'
              }`}
            >
              {/* Left Editorial Heading + Solid Primary CTA */}
              <div className={isMobilePreview ? '' : 'lg:col-span-4'}>
                <p className="text-[11px] font-medium tracking-[0.14em] uppercase text-[var(--theme-text-muted)] mb-2.5">
                  {formatNumerals(sectionKicker, general.useArabicNumerals)}
                </p>
                <h2
                  id="featured-categories-heading"
                  className="font-theme-display text-[20px] sm:text-3xl lg:text-[46px] font-semibold leading-snug sm:leading-[1.08] tracking-tight text-[var(--theme-text)] mb-4"
                >
                  {sectionTitle}
                </h2>
                <span
                  aria-hidden="true"
                  className="block h-[2px] w-10 bg-[var(--theme-primary)] mb-4"
                />
                <p className="text-xs sm:text-sm text-[var(--theme-text-muted)] leading-relaxed mb-6 max-w-xs">
                  {sectionSubtitle}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    document.getElementById('products')?.scrollIntoView({
                      behavior: 'smooth',
                      block: 'start',
                    })
                  }
                  className="inline-flex min-h-[46px] items-center justify-center gap-2.5 rounded-full bg-[var(--theme-primary)] px-6 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-[0_12px_26px_-10px_rgba(89,51,66,0.55)] transition-all duration-200 hover:brightness-110 hover:-translate-y-0.5 cursor-pointer"
                >
                  <span>
                    {locale === 'ar' ? 'عرض جميع الأقسام' : 'View All Categories'}
                  </span>
                  <ArrowIcon className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {/* Right Stacked Photo-Pill Bars — fixed height + fixed image box (cover) so 10–40 rows stay consistent */}
              <div className={`${isMobilePreview ? '' : 'lg:col-span-8'} space-y-3`}>
                {activeItems.map((item, idx) => {
                  const titleTxt = t(item.title);
                  return (
                  <motion.button
                    key={`vert_${item.id}`}
                    type="button"
                    title={titleTxt}
                    initial={motionEnabled ? { opacity: 0, y: 12 } : false}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{ duration: 0.45, delay: Math.min(idx, 12) * 0.05, ease: LUXURY_EASE }}
                    whileHover={motionEnabled ? { x: isRtl ? -4 : 4 } : undefined}
                    onClick={() => onSelectCategory(item)}
                    className="group relative flex w-full items-center justify-between overflow-hidden rounded-full border border-[var(--theme-border)] bg-[var(--theme-bg-secondary)]/85 hover:bg-[var(--theme-bg-secondary)] hover:border-[var(--theme-primary)]/40 transition-[border-color,background-color,box-shadow] duration-300 hover:shadow-[0_12px_28px_-16px_rgba(36,24,29,0.22)] ps-4 sm:ps-6 pe-0 h-[72px] sm:h-[82px] text-start cursor-pointer"
                  >
                    {/* Start: Icon + Title + Subtitle */}
                    <div className="relative z-10 flex items-center gap-3.5 sm:gap-5 min-w-0 flex-1 pe-3">
                      <span className="inline-flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-full bg-[var(--theme-bg)] border border-[var(--theme-border)] text-[var(--theme-primary)] transition-colors duration-300 group-hover:bg-[var(--theme-primary)] group-hover:text-white">
                        <CategoryGlyph
                          iconKey={item.iconKey}
                          slug={item.slug}
                          className="h-5 w-5"
                        />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline gap-2 min-w-0">
                          <h3 className="font-theme-display text-base sm:text-[20px] lg:text-[22px] font-semibold text-[var(--theme-text)] truncate">
                            {titleTxt}
                          </h3>
                          {Number(item.itemCount) > 0 && (
                            <span className="hidden sm:inline font-theme-mono text-[11px] text-[var(--theme-text-muted)] tabular-nums shrink-0">
                              ({formatNumerals(item.itemCount, general.useArabicNumerals)})
                            </span>
                          )}
                        </div>
                        {t(item.subtitle) ? (
                          <p className="text-[11px] sm:text-xs text-[var(--theme-text-muted)] truncate">
                            {t(item.subtitle)}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    {/* End: Fixed-size category photo (always cover — consistent across all rows) */}
                    <div className="relative h-full w-[96px] sm:w-[168px] lg:w-[200px] shrink-0 overflow-hidden rounded-e-full bg-[var(--theme-bg-secondary)]">
                      {!brokenImages[item.id] && categoryImageSrc(item) ? (
                        <img
                          src={categoryImageSrc(item)}
                          alt={titleTxt}
                          referrerPolicy="no-referrer"
                          loading={idx < 8 ? 'eager' : 'lazy'}
                          decoding="async"
                          onError={() => markBroken(item.id)}
                          className={`absolute inset-0 h-full w-full object-cover object-center ${
                            featuredCategories.hoverZoom && motionEnabled
                              ? 'transition-transform duration-700 ease-out group-hover:scale-108'
                              : ''
                          }`}
                        />
                      ) : (
                        renderFallback(item)
                      )}
                      <div
                        aria-hidden="true"
                        className={`pointer-events-none absolute inset-y-0 start-0 w-8 sm:w-12 ${
                          isRtl
                            ? 'bg-gradient-to-l from-[var(--theme-bg-secondary)] to-transparent'
                            : 'bg-gradient-to-r from-[var(--theme-bg-secondary)] to-transparent'
                        }`}
                      />
                    </div>
                  </motion.button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ===================================================================
         * DESIGN 04: CIRCLE CATEGORY CAROUSEL (Flowers / 40–50 categories)
         * Soft horizontal rail — circular photos + labels + smooth scroll
         * ================================================================= */}
        {selectedTemplate === 'categories_circle_carousel' && (
          <CircleCategoryCarousel
            items={activeItems}
            locale={locale}
            isRtl={isRtl}
            isMobilePreview={isMobileUi}
            mobileColumns={mobileCols}
            desktopColumns={desktopCols}
            motionEnabled={motionEnabled}
            hoverZoom={featuredCategories.hoverZoom}
            iconSize={featuredCategories.railIconSize || 'lg'}
            iconShape={featuredCategories.railIconShape || 'circle'}
            imgFitClass={imgFitClass}
            brokenImages={brokenImages}
            onBroken={markBroken}
            onSelect={onSelectCategory}
            titleOf={t}
            imageSrc={categoryImageSrc}
            PrevChevron={PrevChevron}
            NextChevron={NextChevron}
            renderFallback={renderFallback}
          />
        )}
      </div>
    </section>
  );
};

const RAIL_SIZE_CLASSES: Record<
  'sm' | 'md' | 'lg' | 'xl',
  { col: string; icon: string; label: string; gap: string }
> = {
  sm: {
    col: 'w-[88px] sm:w-[100px]',
    icon: 'h-[76px] w-[76px] sm:h-[88px] sm:w-[88px]',
    label: 'text-[11px] sm:text-[12px]',
    gap: 'gap-3.5 sm:gap-4',
  },
  md: {
    col: 'w-[100px] sm:w-[112px]',
    icon: 'h-[92px] w-[92px] sm:h-[104px] sm:w-[104px]',
    label: 'text-[12px] sm:text-[13px]',
    gap: 'gap-4 sm:gap-5',
  },
  /** Default — slightly larger than old fixed circles. */
  lg: {
    col: 'w-[116px] sm:w-[132px]',
    icon: 'h-[108px] w-[108px] sm:h-[124px] sm:w-[124px]',
    label: 'text-[12px] sm:text-[13px]',
    gap: 'gap-4 sm:gap-5',
  },
  xl: {
    col: 'w-[132px] sm:w-[152px]',
    icon: 'h-[124px] w-[124px] sm:h-[144px] sm:w-[144px]',
    label: 'text-[13px] sm:text-[14px]',
    gap: 'gap-5 sm:gap-6',
  },
};

const RAIL_SHAPE_CLASS: Record<'circle' | 'rounded' | 'soft' | 'square', string> = {
  circle: 'rounded-full',
  rounded: 'rounded-[1.65rem] sm:rounded-[1.85rem]',
  soft: 'rounded-[32%]',
  square: 'rounded-xl',
};

/** Flowers-friendly category rail — size + shape + mobile columns from merchant settings. */
const CircleCategoryCarousel: React.FC<{
  items: FeaturedCategoryItem[];
  locale: Locale;
  isRtl: boolean;
  isMobilePreview: boolean;
  mobileColumns: 1 | 2 | 3 | 4;
  desktopColumns: 1 | 2 | 3 | 4;
  motionEnabled: boolean;
  hoverZoom: boolean;
  iconSize: 'sm' | 'md' | 'lg' | 'xl';
  iconShape: 'circle' | 'rounded' | 'soft' | 'square';
  imgFitClass: string;
  brokenImages: Record<string, boolean>;
  onBroken: (id: string) => void;
  onSelect: (item: FeaturedCategoryItem) => void;
  titleOf: (v: FeaturedCategoryItem['title'] | undefined, fb?: string) => string;
  imageSrc: (item: FeaturedCategoryItem) => string;
  PrevChevron: LucideIcon;
  NextChevron: LucideIcon;
  renderFallback: (item: FeaturedCategoryItem) => React.ReactNode;
}> = ({
  items,
  locale,
  isRtl,
  isMobilePreview,
  mobileColumns,
  desktopColumns,
  motionEnabled,
  hoverZoom,
  iconSize,
  iconShape,
  imgFitClass,
  brokenImages,
  onBroken,
  onSelect,
  titleOf,
  imageSrc,
  PrevChevron,
  NextChevron,
  renderFallback,
}) => {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const [paused, setPaused] = useState(false);
  const [narrowPhone, setNarrowPhone] = useState(false);
  const [activeDot, setActiveDot] = useState(0);
  const sizeKey =
    iconSize === 'sm' || iconSize === 'md' || iconSize === 'lg' || iconSize === 'xl'
      ? iconSize
      : 'lg';
  const shapeKey =
    iconShape === 'circle' ||
    iconShape === 'rounded' ||
    iconShape === 'soft' ||
    iconShape === 'square'
      ? iconShape
      : 'circle';
  const sizeCls = RAIL_SIZE_CLASSES[sizeKey];
  const shapeCls = RAIL_SHAPE_CLASS[shapeKey];

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(max-width: 767px)');
    const sync = () => setNarrowPhone(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  const isMobileUi = isMobilePreview || narrowPhone;
  /** Mobile = horizontal carousel · ~2 visible + peek of next (never static grid). */
  const visibleCols = Math.min(4, Math.max(1, mobileColumns || 2));
  const gapPx = isMobileUi ? 10 : 16;
  /** Slightly under 50% so 3rd card peeks — proves carousel, not 2-col grid */
  const mobileFlexBasis =
    visibleCols <= 1
      ? 'calc(100% - 8px)'
      : `calc((100% - ${gapPx}px) / ${visibleCols + 0.18})`;

  const scrollByDir = useCallback(
    (dir: 1 | -1) => {
      const el = scrollerRef.current;
      if (!el) return;
      const step = isMobileUi
        ? Math.max(140, Math.floor(el.clientWidth * 0.82))
        : Math.max(220, Math.floor(el.clientWidth * 0.72));
      el.scrollBy({ left: step * dir * (isRtl ? -1 : 1), behavior: 'smooth' });
    },
    [isMobileUi, isRtl],
  );

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el || !isMobileUi) return;
    const onScroll = () => {
      const w = Math.max(1, el.clientWidth);
      const idx = Math.round(Math.abs(el.scrollLeft) / Math.max(1, w * 0.82));
      setActiveDot(Math.max(0, Math.min(items.length - 1, idx)));
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, [isMobileUi, items.length]);

  // Soft auto-drift only on desktop rail when many categories — never mobile carousel spam
  useEffect(() => {
    if (isMobileUi || !motionEnabled || paused || items.length < 8) return;
    const el = scrollerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    let timer: number | null = null;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (timer) {
          window.clearInterval(timer);
          timer = null;
        }
        if (!entry?.isIntersecting) return;
        timer = window.setInterval(() => {
          if (!el || paused || document.hidden) return;
          const max = el.scrollWidth - el.clientWidth;
          if (max <= 8) return;
          const step = isRtl ? -1 : 1;
          const next = el.scrollLeft + step * 2.2;
          if ((!isRtl && next >= max - 2) || (isRtl && next <= 2)) {
            el.scrollTo({ left: isRtl ? max : 0, behavior: 'smooth' });
          } else {
            el.scrollLeft = next;
          }
        }, 48);
      },
      { threshold: 0.12 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      if (timer) window.clearInterval(timer);
    };
  }, [motionEnabled, paused, items.length, isRtl, isMobileUi]);

  const renderItem = (item: FeaturedCategoryItem, idx: number) => {
    const src = imageSrc(item);
    return (
      <motion.button
        key={`circ_${item.id}`}
        type="button"
        role="listitem"
        title={titleOf(item.title)}
        initial={motionEnabled ? { opacity: 1, y: 6 } : false}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.05, margin: '80px 0px' }}
        transition={{ duration: 0.25, delay: Math.min(idx, 8) * 0.02, ease: LUXURY_EASE }}
        whileHover={motionEnabled && !isMobileUi ? { y: -4 } : undefined}
        onClick={() => onSelect(item)}
        style={
          isMobileUi
            ? { flex: `0 0 ${mobileFlexBasis}`, width: mobileFlexBasis, minWidth: mobileFlexBasis }
            : undefined
        }
        className={`group flex ${
          isMobileUi ? '' : sizeCls.col
        } shrink-0 snap-start flex-col items-center ${isMobileUi ? 'gap-2' : 'gap-2.5'} text-center cursor-pointer`}
      >
        <span
          className={`relative inline-flex ${
            isMobileUi ? 'aspect-square w-[92%] max-w-full' : sizeCls.icon
          } items-center justify-center overflow-hidden ${
            isMobileUi && (shapeKey === 'circle' || shapeKey === 'soft')
              ? 'rounded-[1.15rem]'
              : shapeCls
          } border-2 border-[var(--theme-border)] bg-[var(--theme-bg-secondary)] shadow-[0_10px_24px_-16px_rgba(36,24,29,0.35)] ring-2 ring-white/70 dark:ring-white/10 transition-transform duration-300 group-hover:border-[var(--theme-primary)] group-hover:scale-[1.04]`}
        >
          {!brokenImages[item.id] && src ? (
            <img
              src={src}
              alt={titleOf(item.title)}
              referrerPolicy="no-referrer"
              loading={idx < 10 ? 'eager' : 'lazy'}
              decoding="async"
              onError={() => onBroken(item.id)}
              className={`h-full w-full ${imgFitClass} ${
                hoverZoom && motionEnabled
                  ? 'transition-transform duration-500 ease-out group-hover:scale-110'
                  : ''
              }`}
            />
          ) : (
            <span className="h-full w-full">{renderFallback(item)}</span>
          )}
        </span>
        <span
          className={`${
            isMobileUi ? 'text-[12px] sm:text-[13px]' : sizeCls.label
          } font-medium leading-snug text-[var(--theme-text)] line-clamp-2 px-0.5`}
        >
          {titleOf(item.title)}
        </span>
      </motion.button>
    );
  };

  const showArrows = items.length > visibleCols;

  return (
    <div
      className="relative"
      data-desktop-cols={desktopColumns}
      data-cat-carousel={isMobileUi ? 'mobile' : 'rail'}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      {showArrows && (
        <>
          <button
            type="button"
            onClick={() => scrollByDir(-1)}
            aria-label={locale === 'ar' ? 'السابق' : 'Previous'}
            className={`absolute start-0 z-20 -translate-y-1/2 inline-flex items-center justify-center rounded-full bg-white/95 dark:bg-[#1E191D]/95 border border-[var(--theme-border)] text-[var(--theme-text)] shadow-md hover:bg-[var(--theme-primary)] hover:text-white cursor-pointer ${
              isMobileUi
                ? 'top-[38%] h-8 w-8'
                : 'top-[42%] h-9 w-9 sm:h-10 sm:w-10'
            }`}
          >
            <PrevChevron className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => scrollByDir(1)}
            aria-label={locale === 'ar' ? 'التالي' : 'Next'}
            className={`absolute end-0 z-20 -translate-y-1/2 inline-flex items-center justify-center rounded-full bg-white/95 dark:bg-[#1E191D]/95 border border-[var(--theme-border)] text-[var(--theme-text)] shadow-md hover:bg-[var(--theme-primary)] hover:text-white cursor-pointer ${
              isMobileUi
                ? 'top-[38%] h-8 w-8'
                : 'top-[42%] h-9 w-9 sm:h-10 sm:w-10'
            }`}
          >
            <NextChevron className="h-4 w-4" aria-hidden="true" />
          </button>
        </>
      )}

      <div
        ref={scrollerRef}
        className={`flex overflow-x-auto overflow-y-hidden no-scrollbar scroll-smooth snap-x snap-mandatory ${
          isMobileUi ? 'gap-2.5 px-1 py-2' : `${sizeCls.gap} px-1 py-2`
        }`}
        style={{
          WebkitOverflowScrolling: 'touch',
          touchAction: 'pan-x pan-y pinch-zoom',
          gap: isMobileUi ? gapPx : undefined,
          scrollPaddingInline: isMobileUi ? 4 : undefined,
        }}
        role="list"
        aria-label={locale === 'ar' ? 'التصنيفات' : 'Categories'}
      >
        {items.map((item, idx) => renderItem(item, idx))}
      </div>

      {isMobileUi && items.length > visibleCols && (
        <div className="mt-2.5 flex items-center justify-center gap-1.5" role="tablist">
          {items.map((item, idx) => {
            const isOn = idx === activeDot;
            return (
              <button
                key={`cat_dot_${item.id}`}
                type="button"
                aria-label={titleOf(item.title)}
                onClick={() => {
                  const el = scrollerRef.current;
                  if (!el) return;
                  const child = el.children[idx] as HTMLElement | undefined;
                  child?.scrollIntoView({ behavior: 'smooth', inline: 'start', block: 'nearest' });
                }}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  isOn ? 'w-5 bg-[var(--theme-primary)]' : 'w-1.5 bg-[var(--theme-primary)]/25'
                }`}
              />
            );
          })}
        </div>
      )}
    </div>
  );
};

export const FeaturedCategories = React.memo(FeaturedCategoriesInner);
